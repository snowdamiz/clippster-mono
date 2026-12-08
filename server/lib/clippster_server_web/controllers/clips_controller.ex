defmodule ClippsterServerWeb.ClipsController do
  use ClippsterServerWeb, :controller
  alias ClippsterServer.AI
  alias ClippsterServer.AI.WhisperAPI
  alias ClippsterServer.AI.OpenRouterAPI
  alias ClippsterServer.AI.StreamerReach
  alias ClippsterServer.AI.SystemPrompt
  alias ClippsterServer.AI.EnhancedClipDetection
  alias ClippsterServer.AI.PromptRulesParser
  alias ClippsterServer.Analytics
  alias ClippsterServer.ClipValidation
  alias ClippsterServer.Credits
  alias ClippsterServerWeb.ProgressChannel

  require Logger

  @max_parallel_chunks 10
  # 10 minutes per chunk for fallback time-split detection
  @chunk_timeout_normal 600_000
  # 15 minutes per chunk for enhanced video mode
  @chunk_timeout_enhanced 900_000
  # Enhanced VOD video chunks align with client audio chunk duration (15 min)
  @enhanced_vod_chunk_duration_seconds 900
  # Standard VOD transcript-only: above this duration, run parallel 15m AI passes (single full-VOD calls miss most clips)
  @vod_force_chunking_above_minutes 15
  # Gemini 3.1 Flash Lite supports 1M tokens — also split when heuristic approaches that limit
  @vod_model_context_tokens 1_000_000
  @vod_context_safety_margin_tokens 100_000
  @vod_tokens_per_minute_estimate 700

  # Helper to parse numeric strings that may be integers or floats
  defp parse_numeric_string(nil), do: nil
  defp parse_numeric_string(""), do: nil

  defp parse_numeric_string(val) when is_binary(val) do
    # Try to parse as integer first, then as float
    case Integer.parse(val) do
      {int_val, ""} ->
        int_val * 1.0

      _ ->
        case Float.parse(val) do
          {float_val, _} -> float_val
          :error -> nil
        end
    end
  end

  defp parse_numeric_string(val) when is_number(val), do: val * 1.0

  defp parse_enhanced_param(params) do
    case Map.get(params, "enhanced", "false") do
      true -> true
      "true" -> true
      _ -> false
    end
  end

  # Free single-clip transcription (POI generate-subtitles). Caps abuse at 30 minutes.
  @free_single_clip_max_seconds 30 * 60

  defp parse_free_single_clip_param(params) do
    case Map.get(params, "free_single_clip", "false") do
      true -> true
      "true" -> true
      "1" -> true
      1 -> true
      _ -> false
    end
  end

  defp audio_duration_seconds_from_params(params) when is_map(params) do
    case Map.get(params, "duration") do
      nil -> nil
      val ->
        case Float.parse(to_string(val)) do
          {seconds, _} -> seconds
          :error -> nil
        end
    end
  end

  defp free_single_clip_total_duration_seconds(params) when is_map(params) do
    case Map.get(params, "free_single_clip_total_duration") do
      nil -> nil
      val ->
        case Float.parse(to_string(val)) do
          {seconds, _} -> seconds
          :error -> nil
        end
    end
  end

  defp parse_video_chunk_uploads(params) do
    params
    |> Enum.reduce(%{}, fn
      {"video_chunk_" <> index_str, %Plug.Upload{} = upload}, acc ->
        case Integer.parse(index_str) do
          {index, ""} -> Map.put(acc, index, upload)
          _ -> acc
        end

      _, acc ->
        acc
    end)
  end

  defp read_upload_base64(%Plug.Upload{path: path}) do
    case File.read(path) do
      {:ok, bytes} -> {:ok, Base.encode64(bytes)}
      {:error, reason} -> {:error, reason}
    end
  end

  def detect_chunked(
        conn,
        %{"project_id" => project_id, "prompt" => user_prompt, "chunks" => chunks_json} = params
      ) do
    # Get user ID and admin status from token
    case get_user_id_from_token(conn) do
      {:ok, user_id, is_admin} ->
        IO.puts("[ClipsController] User authenticated: #{user_id}, Admin: #{is_admin}")

        # Check if AI is allowed for this user (skip for admins)
        ai_check = if is_admin, do: :ok, else: check_ai_allowed(user_id)

        case ai_check do
          {:error, message} ->
            IO.puts("[ClipsController] AI blocked for user #{user_id}: #{message}")

            conn
            |> put_status(403)
            |> json(%{
              success: false,
              error: "AI disabled",
              details: message
            })

          :ok ->
            # Parse chunks JSON since FormData sends it as a string
            chunks_metadata =
              case Jason.decode(chunks_json) do
                {:ok, parsed_chunks} when is_list(parsed_chunks) ->
                  parsed_chunks

                {:ok, _} ->
                  throw({:error, "chunks must be a list"})

                {:error, _} ->
                  throw({:error, "chunks must be valid JSON"})
              end

            enhanced = parse_enhanced_param(params)
            creator_skill = Map.get(params, "creator_skill_enabled") == "true"
            video_chunk_uploads = if enhanced, do: parse_video_chunk_uploads(params), else: %{}

            IO.puts("[ClipsController] Enhanced model: #{enhanced}")

            if enhanced and map_size(video_chunk_uploads) == 0 do
              throw({:error, "Enhanced detection requires video chunks (video_chunk_N uploads)"})
            end

            # Extract optional time range parameters
            start_time = parse_numeric_string(Map.get(params, "start_time")) || 0.0
            end_time = parse_numeric_string(Map.get(params, "end_time"))

            IO.puts("[ClipsController] Starting chunked clip detection for project #{project_id}")
            IO.puts("[ClipsController] Processing #{length(chunks_metadata)} chunks")
            IO.puts("[ClipsController] User prompt: #{String.slice(user_prompt, 0, 100)}...")

            if start_time > 0 or end_time != nil do
              IO.puts(
                "[ClipsController] Time range filter: #{start_time}s - #{inspect(end_time)}s"
              )
            end

            # Check if chunks array is empty
            if length(chunks_metadata) == 0 do
              IO.puts(
                "[ClipsController] No chunks provided - this indicates incomplete chunked transcript data"
              )

              throw(
                {:error,
                 "No chunks available for processing. The chunked transcript may be incomplete or not yet generated."}
              )
            end

            # Filter chunks by time range if specified
            filtered_chunks =
              if start_time > 0 or end_time != nil do
                chunks_metadata
                |> Enum.filter(fn chunk ->
                  chunk_start = Map.get(chunk, "start_time", 0)
                  chunk_end = Map.get(chunk, "end_time", 0)

                  # Include chunk if it overlaps with the requested time range
                  chunk_overlaps =
                    chunk_end > start_time and (end_time == nil or chunk_start < end_time)

                  if not chunk_overlaps do
                    IO.puts(
                      "[ClipsController] Filtering out chunk #{chunk_start}s-#{chunk_end}s (outside range)"
                    )
                  end

                  chunk_overlaps
                end)
              else
                chunks_metadata
              end

            if length(filtered_chunks) == 0 do
              IO.puts("[ClipsController] No chunks in specified time range")

              throw(
                {:error,
                 "No chunks available in the specified time range (#{start_time}s - #{inspect(end_time)}s)"}
              )
            end

            if length(filtered_chunks) < length(chunks_metadata) do
              IO.puts(
                "[ClipsController] Filtered to #{length(filtered_chunks)} chunks in time range"
              )
            end

            # Use filtered chunks for processing
            chunks_metadata = filtered_chunks

            # Determine processing mode based on chunk content
            processing_mode = determine_chunk_processing_mode(chunks_metadata)
            IO.puts("[ClipsController] Using processing mode: #{processing_mode}")

            # Determine if this is a first run (raw audio) or followup run (pre-transcribed)
            is_first_run = processing_mode == :raw_audio
            IO.puts("[ClipsController] First run: #{is_first_run}")

            # Calculate audio duration from FILTERED chunks (not total)
            duration_hours = calculate_duration_from_filtered_chunks(chunks_metadata)

            IO.puts(
              "[ClipsController] Audio duration (filtered): #{Float.round(duration_hours, 3)} hours"
            )

            # Extract optional organization_id for org credit deduction
            organization_id = Map.get(params, "organization_id") |> parse_org_id()

            # Bypass credit deduction for admin users
            credit_result =
              if is_admin do
                IO.puts("[ClipsController] Admin user detected - bypassing credit charges")
                {:ok, %{credits: 0.0, job_id: nil, credit_source: :unlimited}}
              else
                # Deduct credits and create job record for regular users
                # Apply 2x multiplier for enhanced mode
                case deduct_credits_and_create_job(user_id, duration_hours, is_first_run,
                       project_id: project_id,
                       organization_id: organization_id,
                       enhanced: enhanced,
                       creator_skill: creator_skill,
                       job_type: if(creator_skill, do: "clip_detection_creator_skill", else: "clip_detection")
                     ) do
                  {:ok, result} ->
                    {:ok, result}

                  {:error, :insufficient_credits, remaining, needed} ->
                    IO.puts(
                      "[ClipsController] Insufficient credits: have #{Float.round(remaining, 3)}, need #{Float.round(needed, 3)}"
                    )

                    # Refund any transcription credits already charged for this project
                    # so the user is not billed for transcription when detection cannot proceed
                    {:ok, refunded} =
                      Credits.cancel_jobs_by_project_and_type(
                        project_id,
                        user_id,
                        "transcription",
                        "Detection step had insufficient credits"
                      )

                    IO.puts(
                      "[ClipsController] Refunded #{Float.round(refunded, 3)} transcription credits for project #{project_id}"
                    )

                    details_msg =
                      if refunded > 0 do
                        "You have #{Float.round(remaining + refunded, 3)} credits remaining (#{Float.round(refunded, 3)} transcription credits refunded), but #{Float.round(needed, 3)} credits are required for detection."
                      else
                        "You have #{Float.round(remaining, 3)} credits remaining, but #{Float.round(needed, 3)} credits are required for this operation."
                      end

                    {:halt,
                     conn
                     |> put_status(402)
                     |> json(%{
                       success: false,
                       error: "Insufficient credits",
                       details: details_msg,
                       credits_required: needed,
                       credits_remaining: remaining + refunded,
                       credits_refunded: refunded
                     })}

                  {:error, :not_a_member, details} ->
                    IO.puts("[ClipsController] User not a member of organization")

                    {:halt,
                     conn
                     |> put_status(403)
                     |> json(%{
                       success: false,
                       error: "Not authorized",
                       details: details
                     })}

                  {:error, reason, details} ->
                    IO.puts(
                      "[ClipsController] Credit deduction failed: #{inspect(reason)} - #{inspect(details)}"
                    )

                    {:halt,
                     conn
                     |> put_status(500)
                     |> json(%{
                       success: false,
                       error: "Credit deduction failed",
                       details: "Unable to process credits: #{inspect(details)}"
                     })}
                end
              end

            # Continue with processing if not halted
            case credit_result do
              {:halt, response} ->
                response

              {:ok, %{credits: credits, job_id: job_id, credit_source: credit_source}} ->
                IO.puts(
                  "[ClipsController] Processing with credits deducted: #{Float.round(credits, 3)}, job_id: #{inspect(job_id)}, source: #{credit_source}"
                )

                process_chunked_clip_detection(
                  conn,
                  project_id,
                  user_prompt,
                  chunks_metadata,
                  processing_mode,
                  user_id,
                  credits,
                  is_admin,
                  job_id,
                  enhanced,
                  video_chunk_uploads,
                  parse_streamer_metadata(params)
                )
            end
        end

      {:error, reason} ->
        IO.puts("[ClipsController] Authentication failed: #{inspect(reason)}")

        conn
        |> put_status(401)
        |> json(%{
          success: false,
          error: "Authentication required",
          details: "Please authenticate to use this service"
        })
    end
  end

  # Separate function to handle the actual chunked clip detection process
  defp process_chunked_clip_detection(
         conn,
         project_id,
         user_prompt,
         chunks_metadata,
         processing_mode,
         user_id,
         credits_deducted,
         is_admin,
         job_id,
         enhanced,
         video_chunk_uploads,
         streamer_metadata
       ) do
    operation = fn ->
      execute_chunked_clip_detection(
        project_id,
        user_prompt,
        chunks_metadata,
        processing_mode,
        user_id,
        enhanced,
        video_chunk_uploads,
        streamer_metadata
      )
    end

    case retry_with_backoff(operation, 3, project_id) do
      {:ok, result_map} ->
        # Mark job as completed
        complete_job(job_id, %{clip_count: length(result_map.clips || [])})

        # Get updated user balance after credit deduction (or show unlimited for admins)
        remaining_credits =
          if is_admin do
            %{
              hours_remaining: :unlimited,
              hours_used: 0.0
            }
          else
            {:ok, updated_balance} = Credits.get_user_balance(user_id)

            %{
              hours_remaining: Decimal.to_float(updated_balance.hours_remaining),
              hours_used: Decimal.to_float(updated_balance.hours_used)
            }
          end

        # Add credit info and job_id to result map
        final_result =
          result_map
          |> put_in([:processing_info, :credits_charged], credits_deducted)
          |> put_in([:processing_info, :remaining_credits], remaining_credits)
          |> put_in([:processing_info, :job_id], job_id)

        json(conn, final_result)

      {:error, reason} ->
        # Mark job as failed (but don't auto-refund - user must explicitly cancel)
        error_msg =
          case reason do
            %RuntimeError{message: msg} -> msg
            s when is_binary(s) -> s
            _ -> inspect(reason)
          end

        fail_job(job_id, error_msg)

        # Still refund credits on server errors (legacy behavior)
        refund_credits(user_id, credits_deducted, is_admin)

        ProgressChannel.broadcast_progress(
          project_id,
          "error",
          0,
          "Failed after retries: #{error_msg}. Credits have been refunded."
        )

        conn
        |> put_status(500)
        |> json(%{
          success: false,
          error: "Clip detection failed",
          details: error_msg,
          job_id: job_id,
          creditsRefunded: true
        })
    end
  end

  defp execute_chunked_clip_detection(
         project_id,
         user_prompt,
         chunks_metadata,
         processing_mode,
         user_id,
         enhanced,
         video_chunk_uploads,
         streamer_metadata
       ) do
    # Broadcast initial progress
    mode_label = if enhanced, do: "enhanced", else: "chunked"

    ProgressChannel.broadcast_progress(
      project_id,
      "starting",
      0,
      "Initializing #{mode_label} clip detection..."
    )

    # Process chunks based on their content type
    {chunk_transcripts, successful_chunks, failed_chunks} =
      case processing_mode do
        :pre_transcribed ->
          process_pre_transcribed_chunks(chunks_metadata, project_id)

        :raw_audio ->
          process_raw_audio_chunks(chunks_metadata, project_id, user_id)
      end

    IO.puts(
      "[ClipsController] All chunks processed. #{length(chunk_transcripts)} results received"
    )

    if length(failed_chunks) > 0 do
      IO.puts("[ClipsController] Warning: #{length(failed_chunks)} chunks failed to process")

      failed_chunks
      |> Enum.each(fn {:error, reason} ->
        IO.puts("[ClipsController] Failed chunk: #{inspect(reason)}")
      end)
    end

    if length(successful_chunks) == 0 do
      raise "All chunks failed to process"
    end

    # Sort chunks by start_time to ensure proper order
    sorted_chunks = chunk_transcripts |> Enum.sort_by(&Map.get(&1, :start_time, 0))

    # Reconstruct timeline from chunks (needed for validation and final output)
    IO.puts(
      "[ClipsController] Reconstructing timeline from #{length(sorted_chunks)} successful chunks..."
    )

    ProgressChannel.broadcast_progress(project_id, "analyzing", 30, "Reconstructing timeline...")

    reconstructed_transcript = reconstruct_timeline_from_chunks(sorted_chunks)

    full_enhanced_transcript = process_whisper_response_enhanced(reconstructed_transcript)
    ai_transcript = process_whisper_response_for_ai(full_enhanced_transcript)

    system_prompt =
      if enhanced do
        SystemPrompt.get_with_enhanced_detection_context(
          user_prompt,
          ai_transcript,
          streamer_metadata
        )
      else
        SystemPrompt.get_with_detection_context(
          user_prompt,
          ai_transcript,
          streamer_metadata
        )
      end

    IO.puts(
      "[ClipsController] Reconstructed #{length(sorted_chunks)} transcription chunks into a single #{Float.round((ai_transcript["duration"] || 0) / 60, 1)} min timeline for AI detection"
    )

    ProgressChannel.broadcast_progress(
      project_id,
      "analyzing",
      35,
      if(enhanced,
        do: "AI watching video and analyzing transcript...",
        else: "Analyzing full transcript for clip-worthy moments..."
      )
    )

    {all_clips, total_usage_tokens} =
      if enhanced do
        total_chunks = length(sorted_chunks)

        IO.puts("[ClipsController] Starting ENHANCED detection with #{total_chunks} chunks...")

        ProgressChannel.broadcast_progress(
          project_id,
          "analyzing",
          35,
          "Starting enhanced detection (video + transcript)..."
        )

        process_chunks_parallel_enhanced(
          sorted_chunks,
          video_chunk_uploads,
          system_prompt,
          user_prompt,
          project_id,
          user_id
        )
      else
        run_vod_clip_detection(ai_transcript, system_prompt, user_prompt, project_id, user_id)
      end

    IO.puts("[ClipsController] All chunks processed. Total clips found: #{length(all_clips)}")
    IO.puts("[ClipsController] Total AI tokens used: #{total_usage_tokens}")

    merged_clips =
      if enhanced or used_time_split_detection?(ai_transcript) do
        IO.puts("[ClipsController] Merging overlapping clips from chunk boundaries...")

        ProgressChannel.broadcast_progress(
          project_id,
          "merging",
          92,
          "Merging overlapping clips..."
        )

        merge_overlapping_clips(all_clips)
      else
        all_clips
      end

    if merged_clips != all_clips do
      IO.puts(
        "[ClipsController] After merge: #{length(merged_clips)} clips (was #{length(all_clips)})"
      )
    end

    # Advanced deduplication - catches 2-3 second variations and content duplicates
    IO.puts("[ClipsController] Running advanced duplicate detection...")

    ProgressChannel.broadcast_progress(
      project_id,
      "deduplicating",
      93,
      "Removing duplicate clips..."
    )

    deduplicated_clips = deduplicate_clips_advanced(merged_clips)

    # Quality filtering - remove clips below minimum virality threshold
    IO.puts("[ClipsController] Filtering clips by quality threshold...")

    ProgressChannel.broadcast_progress(
      project_id,
      "filtering",
      94,
      "Filtering low-quality clips..."
    )

    quality_filtered_clips = filter_by_minimum_virality(deduplicated_clips)

    IO.puts(
      "[ClipsController] After deduplication and quality filtering: #{length(quality_filtered_clips)} clips " <>
        "(removed #{length(merged_clips) - length(quality_filtered_clips)} clips)"
    )

    # Validation step - using the filtered clips and the reconstructed full transcript
    IO.puts("[ClipsController] Starting enhanced clip validation with full timeline data...")

    ProgressChannel.broadcast_progress(
      project_id,
      "validating",
      95,
      "Validating clips with timeline data..."
    )

    # Validate all clips against the reconstructed transcript
    case ClipValidation.validate_and_correct_clips(
           quality_filtered_clips,
           reconstructed_transcript,
           true
         ) do
      {:ok, validation_result} ->
        IO.puts("[ClipsController] Enhanced validation completed")
        IO.puts("[ClipsController] Quality score: #{validation_result.qualityScore}")

        final_clips =
          apply_duration_and_shape_policy(validation_result.validatedClips, user_prompt)

        # Prepare final response
        total_processed = length(successful_chunks) + length(failed_chunks)

        ProgressChannel.broadcast_progress(
          project_id,
          "completed",
          100,
          "Chunked clip detection completed! Found #{length(final_clips)} clips."
        )

        {:ok,
         %{
           success: true,
           clips: final_clips,
           transcript: reconstructed_transcript,
           processing_info: %{
             used_chunked_processing: true,
             total_chunks: total_processed,
             successful_chunks: length(successful_chunks),
             failed_chunks: length(failed_chunks),
             completion_message: "Clip detection completed using chunked AI processing!"
           },
           validation: %{
             qualityScore: validation_result.qualityScore,
             issues: validation_result.issues,
             corrections: validation_result.corrections,
             clipsProcessed: length(final_clips)
           }
         }}

      _ ->
        IO.puts("[ClipsController] Enhanced validation failed, using original clips")

        total_processed = length(successful_chunks) + length(failed_chunks)

        ProgressChannel.broadcast_progress(
          project_id,
          "completed",
          100,
          "Chunked clip detection completed! Found #{length(all_clips)} clips."
        )

        {:ok,
         %{
           success: true,
           clips: all_clips,
           transcript: reconstructed_transcript,
           processing_info: %{
             used_chunked_processing: true,
             total_chunks: total_processed,
             successful_chunks: length(successful_chunks),
             failed_chunks: length(failed_chunks),
             completion_message: "Clip detection completed using chunked AI processing!"
           },
           validation: %{
             qualityScore: 0.0,
             issues: ["Enhanced validation failed"],
             corrections: []
           }
         }}
    end
  end

  defp run_vod_clip_detection(ai_transcript, system_prompt, user_prompt, project_id, user_id) do
    if vod_uses_parallel_transcript_chunks?(ai_transcript) do
      run_vod_clip_detection_chunked(
        ai_transcript,
        system_prompt,
        user_prompt,
        project_id,
        user_id
      )
    else
      run_vod_clip_detection_single(
        ai_transcript,
        system_prompt,
        user_prompt,
        project_id,
        user_id
      )
    end
  end

  defp vod_uses_parallel_transcript_chunks?(ai_transcript) do
    transcript_exceeds_context_limit?(ai_transcript) or
      vod_duration_minutes(ai_transcript) > @vod_force_chunking_above_minutes
  end

  defp vod_duration_minutes(ai_transcript) do
    (ai_transcript["duration"] || 0) / 60.0
  end

  defp run_vod_clip_detection_result(
         ai_transcript,
         system_prompt,
         user_prompt,
         project_id,
         user_id
       ) do
    chunked? = vod_uses_parallel_transcript_chunks?(ai_transcript)

    {clips, total_tokens} =
      run_vod_clip_detection(ai_transcript, system_prompt, user_prompt, project_id, user_id)

    clips =
      if chunked? do
        clips
        |> merge_overlapping_clips()
        |> deduplicate_clips_advanced()
      else
        clips
      end

    {:ok, %{"clips" => clips}, %{"total_tokens" => total_tokens}}
  end

  defp run_vod_clip_detection_single(
         ai_transcript,
         system_prompt,
         user_prompt,
         project_id,
         user_id
       ) do
    duration_minutes = Float.round((ai_transcript["duration"] || 0) / 60, 1)

    IO.puts(
      "[ClipsController] Running single-pass detection on full #{duration_minutes} min transcript"
    )

    ProgressChannel.broadcast_progress(
      project_id,
      "analyzing",
      50,
      "Analyzing full #{duration_minutes} min transcript..."
    )

    case OpenRouterAPI.generate_clips(ai_transcript, system_prompt, user_prompt, project_id) do
      {:ok, ai_response, usage} ->
        clips = ai_response["clips"] || []
        log_openrouter_clip_usage(user_id, project_id, usage, "clip_generation")
        {clips, Map.get(usage, "total_tokens", 0)}

      {:error, reason} ->
        raise "AI clip detection failed: #{inspect(reason)}"
    end
  end

  defp run_vod_clip_detection_chunked(
         ai_transcript,
         system_prompt,
         user_prompt,
         project_id,
         user_id
       ) do
    chunk_secs = @enhanced_vod_chunk_duration_seconds

    transcript_chunks =
      split_transcript_into_chunks(ai_transcript, chunk_secs)

    total_chunks = length(transcript_chunks)

    IO.puts(
      "[ClipsController] Parallel transcript clip detection: #{total_chunks} chunk(s) of ~#{Float.round(chunk_secs / 60, 0)} min (duration #{Float.round(vod_duration_minutes(ai_transcript), 1)} min, or context limit)"
    )

    ProgressChannel.broadcast_progress(
      project_id,
      "analyzing",
      50,
      "Analyzing #{total_chunks} transcript sections (~#{trunc(chunk_secs / 60)} min each)..."
    )

    whisper_style_chunks =
      Enum.map(transcript_chunks, fn chunk ->
        %{adjusted_whisper_response: chunk, start_time: chunk["chunk_start_time"] || 0}
      end)

    process_chunks_parallel_normal(
      whisper_style_chunks,
      system_prompt,
      user_prompt,
      project_id,
      user_id
    )
  end

  defp transcript_exceeds_context_limit?(ai_transcript) do
    estimate_transcript_tokens(ai_transcript) >
      @vod_model_context_tokens - @vod_context_safety_margin_tokens
  end

  defp used_time_split_detection?(ai_transcript) do
    vod_uses_parallel_transcript_chunks?(ai_transcript)
  end

  defp estimate_transcript_tokens(ai_transcript) do
    duration_minutes = (ai_transcript["duration"] || 0) / 60
    segment_count = ai_transcript["segments"] |> List.wrap() |> length()

    base_tokens = trunc(duration_minutes * @vod_tokens_per_minute_estimate)
    segment_overhead = segment_count * 50
    prompt_overhead = 10_000

    base_tokens + segment_overhead + prompt_overhead
  end

  defp log_openrouter_clip_usage(user_id, project_id, usage, operation_type) do
    AI.log_usage(%{
      user_id: user_id,
      project_id: project_id,
      provider: "openrouter",
      model: Map.get(usage, "model") || OpenRouterAPI.clip_detection_model(),
      input_tokens: Map.get(usage, "prompt_tokens"),
      output_tokens: Map.get(usage, "completion_tokens"),
      total_tokens: Map.get(usage, "total_tokens"),
      operation_type: operation_type
    })
  end

  # Process all chunks in parallel using a single model (normal mode)
  defp process_chunks_parallel_normal(
         sorted_chunks,
         system_prompt,
         user_prompt,
         project_id,
         user_id
       ) do
    total_chunks = length(sorted_chunks)

    Logger.info("[ClipsController] Starting parallel normal processing of #{total_chunks} chunks")

    results =
      sorted_chunks
      |> Enum.with_index()
      |> Task.async_stream(
        fn {chunk, index} ->
          Logger.info(
            "[ClipsController] Processing chunk #{index + 1}/#{total_chunks} in parallel..."
          )

          # Prepare optimized transcript for this chunk (same enhancement as full-VOD /detect path)
          full_enhanced =
            process_whisper_response_enhanced(chunk.adjusted_whisper_response)

          ai_transcript = process_whisper_response_for_ai(full_enhanced)

          # Call AI for this chunk
          case OpenRouterAPI.generate_clips(ai_transcript, system_prompt, user_prompt, project_id) do
            {:ok, ai_response, usage} ->
              clips = ai_response["clips"] || []
              Logger.info("[ClipsController] Chunk #{index + 1}: Found #{length(clips)} clips")

              log_openrouter_clip_usage(user_id, project_id, usage, "clip_generation_chunk")

              {:ok, clips, Map.get(usage, "total_tokens", 0)}

            {:error, reason} ->
              Logger.warning(
                "[ClipsController] Error processing chunk #{index + 1}: #{inspect(reason)}"
              )

              {:error, reason}
          end
        end,
        max_concurrency: @max_parallel_chunks,
        timeout: @chunk_timeout_normal,
        on_timeout: :kill_task
      )
      |> Enum.reduce({[], 0}, fn result, {acc_clips, acc_tokens} ->
        case result do
          {:ok, {:ok, clips, tokens}} ->
            {acc_clips ++ clips, acc_tokens + tokens}

          {:ok, {:error, _reason}} ->
            {acc_clips, acc_tokens}

          {:exit, :timeout} ->
            Logger.warning("[ClipsController] Chunk processing timed out")
            {acc_clips, acc_tokens}

          {:exit, reason} ->
            Logger.warning("[ClipsController] Chunk processing exited: #{inspect(reason)}")
            {acc_clips, acc_tokens}
        end
      end)

    # Update progress after parallel processing completes
    ProgressChannel.broadcast_progress(
      project_id,
      "analyzing",
      90,
      "Parallel processing complete. Aggregating results..."
    )

    results
  end

  # Process all chunks in parallel using enhanced video + transcript detection
  defp process_chunks_parallel_enhanced(
         sorted_chunks,
         video_chunk_uploads,
         system_prompt,
         user_prompt,
         project_id,
         user_id
       ) do
    total_chunks = length(sorted_chunks)

    Logger.info(
      "[ClipsController] Starting parallel ENHANCED processing of #{total_chunks} chunks"
    )

    results =
      sorted_chunks
      |> Enum.with_index()
      |> Task.async_stream(
        fn {chunk, index} ->
          Logger.info(
            "[ClipsController] Enhanced processing chunk #{index + 1}/#{total_chunks}..."
          )

          chunk_start = Map.get(chunk, :start_time, 0)
          chunk_end = Map.get(chunk, :end_time, chunk_start)

          full_enhanced =
            process_whisper_response_enhanced(chunk.adjusted_whisper_response)

          ai_transcript = process_whisper_response_for_ai(full_enhanced)

          case Map.get(video_chunk_uploads, index) do
            nil ->
              Logger.warning(
                "[ClipsController] Missing video upload for enhanced chunk #{index + 1}"
              )

              {:error, "missing video chunk #{index}"}

            upload ->
              case read_upload_base64(upload) do
                {:ok, video_base64} ->
                  case EnhancedClipDetection.process_chunk_enhanced(
                         ai_transcript,
                         video_base64,
                         system_prompt,
                         user_prompt,
                         project_id,
                         index,
                         total_chunks,
                         chunk_start,
                         chunk_end
                       ) do
                    {:ok, ai_response, usage} ->
                      clips_list =
                        case ai_response do
                          %{"clips" => clips} when is_list(clips) -> clips
                          clips when is_list(clips) -> clips
                          _ -> []
                        end

                      Logger.info(
                        "[ClipsController] Enhanced chunk #{index + 1}: Found #{length(clips_list)} clips"
                      )

                      log_openrouter_clip_usage(
                        user_id,
                        project_id,
                        usage,
                        "clip_generation_enhanced"
                      )

                      {:ok, clips_list, Map.get(usage, "total_tokens", 0)}

                    {:error, reason} ->
                      Logger.warning(
                        "[ClipsController] Enhanced error on chunk #{index + 1}: #{inspect(reason)}"
                      )

                      {:error, reason}
                  end

                {:error, reason} ->
                  {:error, "failed to read video chunk: #{inspect(reason)}"}
              end
          end
        end,
        max_concurrency: min(4, @max_parallel_chunks),
        timeout: @chunk_timeout_enhanced,
        on_timeout: :kill_task
      )
      |> Enum.reduce({[], 0}, fn result, {acc_clips, acc_tokens} ->
        case result do
          {:ok, {:ok, clips, tokens}} ->
            {acc_clips ++ clips, acc_tokens + tokens}

          {:ok, {:error, _reason}} ->
            {acc_clips, acc_tokens}

          {:exit, :timeout} ->
            Logger.warning("[ClipsController] Enhanced chunk processing timed out")
            {acc_clips, acc_tokens}

          {:exit, reason} ->
            Logger.warning(
              "[ClipsController] Enhanced chunk processing exited: #{inspect(reason)}"
            )

            {acc_clips, acc_tokens}
        end
      end)

    ProgressChannel.broadcast_progress(
      project_id,
      "analyzing",
      90,
      "Enhanced processing complete. Aggregating results..."
    )

    results
  end

  # Split a transcript into time-based chunks for processing with overlap
  # Overlap ensures clips spanning chunk boundaries are properly detected
  # 90 seconds of overlap between chunks
  @chunk_overlap_seconds 90

  defp split_transcript_into_chunks(transcript, chunk_duration_seconds) do
    segments = transcript["segments"] || []
    total_duration = transcript["duration"] || 0

    # Calculate effective chunk boundaries with overlap
    # Each chunk covers: [chunk_start, chunk_start + chunk_duration + overlap]
    # Next chunk starts at: chunk_start + chunk_duration (so overlap region is shared)
    effective_chunk_duration = chunk_duration_seconds

    # Build chunks with overlap - use sliding window approach
    chunk_boundaries =
      build_chunk_boundaries(total_duration, effective_chunk_duration, @chunk_overlap_seconds)

    Logger.info(
      "[ClipsController] Building #{length(chunk_boundaries)} chunks with #{@chunk_overlap_seconds}s overlap"
    )

    # Assign segments to chunks (segments can belong to multiple chunks due to overlap)
    chunk_boundaries
    |> Enum.with_index()
    |> Enum.map(fn {{chunk_start, chunk_end}, index} ->
      # Get all segments that fall within this chunk's time range
      chunk_segments =
        Enum.filter(segments, fn segment ->
          seg_start = segment["start"] || 0
          seg_end = segment["end"] || seg_start
          # Include segment if it overlaps with chunk time range
          seg_start < chunk_end and seg_end > chunk_start
        end)

      chunk_text =
        chunk_segments
        |> Enum.map(&Map.get(&1, "text", ""))
        |> Enum.join(" ")

      actual_chunk_end =
        case List.last(chunk_segments) do
          nil -> chunk_end
          last_seg -> Map.get(last_seg, "end", chunk_end)
        end

      %{
        "segments" => chunk_segments,
        "text" => chunk_text,
        "duration" => actual_chunk_end - chunk_start,
        "language" => transcript["language"],
        "chunk_index" => index,
        "chunk_start_time" => chunk_start,
        "chunk_end_time" => actual_chunk_end,
        "has_overlap_before" => index > 0,
        "has_overlap_after" => index < length(chunk_boundaries) - 1,
        "overlap_seconds" => @chunk_overlap_seconds
      }
    end)
    |> Enum.filter(fn chunk -> length(chunk["segments"]) > 0 end)
  end

  # Build chunk boundary tuples with overlap
  defp build_chunk_boundaries(total_duration, chunk_duration, overlap) do
    # First chunk starts at 0
    # Each subsequent chunk starts at previous_start + chunk_duration - overlap
    # This creates overlapping regions between chunks
    build_chunk_boundaries_recursive(0, total_duration, chunk_duration, overlap, [])
    |> Enum.reverse()
  end

  defp build_chunk_boundaries_recursive(
         current_start,
         total_duration,
         chunk_duration,
         overlap,
         acc
       ) do
    if current_start >= total_duration do
      acc
    else
      chunk_end = min(current_start + chunk_duration + overlap, total_duration)
      next_start = current_start + chunk_duration

      # Only add chunk if it has meaningful duration
      if chunk_end - current_start > 10 do
        build_chunk_boundaries_recursive(
          next_start,
          total_duration,
          chunk_duration,
          overlap,
          [{current_start, chunk_end} | acc]
        )
      else
        acc
      end
    end
  end

  defp process_transcript_chunks_enhanced(
         transcript_chunks,
         video_chunk_uploads,
         system_prompt,
         user_prompt,
         project_id,
         user_id
       ) do
    total_chunks = length(transcript_chunks)

    Logger.info(
      "[ClipsController] Starting parallel ENHANCED processing of #{total_chunks} transcript chunks"
    )

    transcript_chunks
    |> Enum.with_index()
    |> Task.async_stream(
      fn {chunk_transcript, index} ->
        chunk_start = Map.get(chunk_transcript, "chunk_start_time", 0)
        chunk_end = Map.get(chunk_transcript, "chunk_end_time", chunk_start)

        case Map.get(video_chunk_uploads, index) do
          nil ->
            {:error, "missing video chunk #{index}"}

          upload ->
            case read_upload_base64(upload) do
              {:ok, video_base64} ->
                case EnhancedClipDetection.process_chunk_enhanced(
                       chunk_transcript,
                       video_base64,
                       system_prompt,
                       user_prompt,
                       project_id,
                       index,
                       total_chunks,
                       chunk_start,
                       chunk_end
                     ) do
                  {:ok, ai_response, usage} ->
                    clips_list =
                      case ai_response do
                        %{"clips" => clips} when is_list(clips) -> clips
                        _ -> []
                      end

                    log_openrouter_clip_usage(
                      user_id,
                      project_id,
                      usage,
                      "clip_generation_enhanced"
                    )

                    {:ok, clips_list, Map.get(usage, "total_tokens", 0)}

                  {:error, reason} ->
                    {:error, reason}
                end

              {:error, reason} ->
                {:error, reason}
            end
        end
      end,
      max_concurrency: min(4, @max_parallel_chunks),
      timeout: @chunk_timeout_enhanced,
      on_timeout: :kill_task
    )
    |> Enum.reduce({[], 0}, fn result, {acc_clips, acc_tokens} ->
      case result do
        {:ok, {:ok, clips, tokens}} ->
          {acc_clips ++ clips, acc_tokens + tokens}

        {:ok, {:error, _reason}} ->
          {acc_clips, acc_tokens}

        {:exit, :timeout} ->
          {acc_clips, acc_tokens}

        {:exit, _reason} ->
          {acc_clips, acc_tokens}
      end
    end)
  end

  def transcribe(conn, %{"project_id" => project_id} = params) do
    IO.puts("[ClipsController] Starting transcription only for project #{project_id}")

    case get_user_id_from_token(conn) do
      {:ok, user_id, is_admin} ->
        if Map.has_key?(params, "audio") do
          audio_upload = params["audio"]

          duration_hours = calculate_audio_duration_hours(params)
          duration_seconds = audio_duration_seconds_from_params(params)
          total_clip_seconds = free_single_clip_total_duration_seconds(params)
          organization_id = Map.get(params, "organization_id") |> parse_org_id()
          enhanced = parse_enhanced_param(params)
          free_single_clip = parse_free_single_clip_param(params)

          # Require the full clip duration (not just this chunk) to be within the free cap.
          free_single_clip_eligible =
            free_single_clip and
              is_number(duration_seconds) and
              duration_seconds > 0 and
              duration_seconds <= @free_single_clip_max_seconds and
              is_number(total_clip_seconds) and
              total_clip_seconds > 0 and
              total_clip_seconds <= @free_single_clip_max_seconds

          # Deduct credits and create job for tracking/refunds
          credit_result =
            cond do
              is_admin ->
                {:ok, %{credits: 0.0, job_id: nil, credit_source: :unlimited}}

              free_single_clip and not free_single_clip_eligible ->
                {:halt,
                 conn
                 |> put_status(400)
                 |> json(%{
                   success: false,
                   error: "Free single-clip transcription is limited to 30 minutes",
                   details:
                     "This clip is too long for free transcription. Use project transcription instead."
                 })}

              free_single_clip_eligible ->
                IO.puts(
                  "[ClipsController] Free single-clip transcription (#{Float.round(duration_seconds, 1)}s) — skipping credit deduction"
                )

                {:ok, %{credits: 0.0, job_id: nil, credit_source: :free_single_clip}}

              true ->
                case deduct_credits_for_transcription(
                       user_id,
                       duration_hours,
                       organization_id,
                       enhanced
                     ) do
                  {:ok, credits, credit_source} ->
                    # Create job record for refund tracking
                    job_opts = [
                      project_id: project_id,
                      job_type: "transcription"
                    ]

                    job_opts =
                      if credit_source == :organization and organization_id,
                        do: [{:organization_id, organization_id} | job_opts],
                        else: job_opts

                    case Credits.create_processing_job(user_id, credits, duration_hours, job_opts) do
                      {:ok, job} ->
                        IO.puts(
                          "[ClipsController] Created transcription job #{job.id} for tracking (#{Float.round(credits, 3)} credits from #{credit_source})"
                        )

                        {:ok, %{credits: credits, job_id: job.id, credit_source: credit_source}}

                      {:error, _} ->
                        {:ok, %{credits: credits, job_id: nil, credit_source: credit_source}}
                    end

                  {:error, :insufficient_credits, remaining, needed} ->
                    {:halt,
                     conn
                     |> put_status(402)
                     |> json(%{
                       success: false,
                       error: "Insufficient credits",
                       details:
                         "Need #{Float.round(needed, 3)} credits, have #{Float.round(remaining, 3)}",
                       credits_required: needed,
                       credits_remaining: remaining
                     })}

                  {:error, :not_a_member, details} ->
                    {:halt,
                     conn
                     |> put_status(403)
                     |> json(%{success: false, error: "Not authorized", details: details})}

                  {:error, _reason, _} ->
                    {:halt,
                     conn
                     |> put_status(500)
                     |> json(%{success: false, error: "Credit deduction failed"})}
                end
            end

          case credit_result do
            {:halt, response} ->
              response

            {:ok, %{credits: credits, job_id: job_id}} ->
              IO.puts(
                "[ClipsController] Processing transcription with credits: #{Float.round(credits, 3)}, job_id: #{inspect(job_id)}"
              )

              case WhisperAPI.transcribe(audio_upload) do
                {:ok, response} ->
                  # Mark job as completed
                  complete_job(job_id)

                  duration = Map.get(response, "duration", 0)

                  AI.log_usage(%{
                    user_id: user_id,
                    project_id: project_id,
                    provider: "whisper",
                    model: "whisper-1",
                    duration_seconds: Decimal.new(to_string(duration)),
                    operation_type: "transcription_only"
                  })

                  json(conn, %{success: true, transcript: response, job_id: job_id})

                {:error, reason} ->
                  # Mark job as failed and refund
                  fail_job(job_id, inspect(reason))
                  refund_credits(user_id, credits, is_admin)

                  conn
                  |> put_status(500)
                  |> json(%{
                    success: false,
                    error: "Transcription failed: #{inspect(reason)}",
                    job_id: job_id
                  })
              end
          end
        else
          conn |> put_status(400) |> json(%{success: false, error: "No audio file provided"})
        end

      {:error, _} ->
        conn |> put_status(401) |> json(%{success: false, error: "Unauthorized"})
    end
  end

  def detect(conn, %{"project_id" => project_id, "prompt" => user_prompt} = params) do
    IO.puts("[ClipsController] Starting clip detection for project #{project_id}")
    IO.puts("[ClipsController] User prompt: #{String.slice(user_prompt, 0, 100)}...")

    # Get user ID and admin status from token
    case get_user_id_from_token(conn) do
      {:ok, user_id, is_admin} ->
        IO.puts("[ClipsController] User authenticated: #{user_id}, Admin: #{is_admin}")

        # Check if AI is allowed for this user (skip for admins)
        ai_check = if is_admin, do: :ok, else: check_ai_allowed(user_id)

        case ai_check do
          {:error, message} ->
            IO.puts("[ClipsController] AI blocked for user #{user_id}: #{message}")

            conn
            |> put_status(403)
            |> json(%{
              success: false,
              error: "AI disabled",
              details: message
            })

          :ok ->
            # Check if we're using a cached transcript or fresh audio
            using_cached_transcript =
              Map.get(params, "using_cached_transcript", "false") == "true"

            is_first_run = not using_cached_transcript and Map.has_key?(params, "audio")

            enhanced = parse_enhanced_param(params)
            creator_skill = Map.get(params, "creator_skill_enabled") == "true"
            video_chunk_uploads = if enhanced, do: parse_video_chunk_uploads(params), else: %{}

            IO.puts("[ClipsController] Using cached transcript: #{using_cached_transcript}")
            IO.puts("[ClipsController] First run: #{is_first_run}")
            IO.puts("[ClipsController] Enhanced model: #{enhanced}")

            if enhanced and map_size(video_chunk_uploads) == 0 do
              throw({:error, "Enhanced detection requires video chunks (video_chunk_N uploads)"})
            end

            # Calculate audio duration
            duration_hours = calculate_audio_duration_hours(params)
            IO.puts("[ClipsController] Audio duration: #{Float.round(duration_hours, 3)} hours")

            # Extract optional organization_id for org credit deduction
            organization_id = Map.get(params, "organization_id") |> parse_org_id()

            # Bypass credit deduction for admin users
            credit_result =
              if is_admin do
                IO.puts("[ClipsController] Admin user detected - bypassing credit charges")
                {:ok, %{credits: 0.0, job_id: nil, credit_source: :unlimited}}
              else
                # Deduct credits and create job record for regular users
                # Apply 2x multiplier for enhanced mode
                case deduct_credits_and_create_job(user_id, duration_hours, is_first_run,
                       project_id: project_id,
                       organization_id: organization_id,
                       enhanced: enhanced,
                       creator_skill: creator_skill,
                       job_type: if(creator_skill, do: "clip_detection_creator_skill", else: "clip_detection")
                     ) do
                  {:ok, result} ->
                    {:ok, result}

                  {:error, :insufficient_credits, remaining, needed} ->
                    IO.puts(
                      "[ClipsController] Insufficient credits: have #{Float.round(remaining, 3)}, need #{Float.round(needed, 3)}"
                    )

                    {:halt,
                     conn
                     |> put_status(402)
                     |> json(%{
                       success: false,
                       error: "Insufficient credits",
                       details:
                         "You have #{Float.round(remaining, 3)} credits remaining, but #{Float.round(needed, 3)} credits are required for this operation.",
                       credits_required: needed,
                       credits_remaining: remaining
                     })}

                  {:error, :not_a_member, details} ->
                    IO.puts("[ClipsController] User not a member of organization")

                    {:halt,
                     conn
                     |> put_status(403)
                     |> json(%{
                       success: false,
                       error: "Not authorized",
                       details: details
                     })}

                  {:error, reason, details} ->
                    IO.puts(
                      "[ClipsController] Credit deduction failed: #{inspect(reason)} - #{inspect(details)}"
                    )

                    {:halt,
                     conn
                     |> put_status(500)
                     |> json(%{
                       success: false,
                       error: "Credit deduction failed",
                       details: "Unable to process credits: #{inspect(details)}"
                     })}
                end
              end

            # Continue with processing if not halted
            case credit_result do
              {:halt, response} ->
                response

              {:ok, %{credits: credits, job_id: job_id, credit_source: credit_source}} ->
                IO.puts(
                  "[ClipsController] Processing with credits deducted: #{Float.round(credits, 3)}, job_id: #{inspect(job_id)}, source: #{credit_source}"
                )

                process_clip_detection(
                  conn,
                  params,
                  user_id,
                  credits,
                  is_admin,
                  job_id,
                  enhanced,
                  video_chunk_uploads
                )
            end
        end

      {:error, reason} ->
        IO.puts("[ClipsController] Authentication failed: #{inspect(reason)}")

        conn
        |> put_status(401)
        |> json(%{
          success: false,
          error: "Authentication required",
          details: "Please authenticate to use this service"
        })
    end
  end

  # Separate function to handle the actual clip detection process
  defp process_clip_detection(
         conn,
         params,
         user_id,
         credits_deducted,
         is_admin,
         job_id,
         enhanced,
         video_chunk_uploads
       ) do
    %{"project_id" => project_id} = params

    operation = fn ->
      execute_clip_detection(params, user_id, is_admin, enhanced, video_chunk_uploads)
    end

    case retry_with_backoff(operation, 3, project_id) do
      {:ok, result_map} ->
        # Mark job as completed
        complete_job(job_id, %{clip_count: length(result_map.clips || [])})

        # Track analytics
        Analytics.track_event("clip_detection", user_id, %{
          project_id: project_id,
          credits_deducted: credits_deducted
        })

        Appsignal.increment_counter("clips.created", 1, %{project_id: to_string(project_id)})

        # Get updated user balance after credit deduction (or show unlimited for admins)
        remaining_credits =
          if is_admin do
            %{
              hours_remaining: :unlimited,
              hours_used: 0.0
            }
          else
            {:ok, updated_balance} = Credits.get_user_balance(user_id)

            %{
              hours_remaining: Decimal.to_float(updated_balance.hours_remaining),
              hours_used: Decimal.to_float(updated_balance.hours_used)
            }
          end

        # Add credit info and job_id to result map
        final_result =
          result_map
          |> put_in([:processing_info, :credits_charged], credits_deducted)
          |> put_in([:processing_info, :remaining_credits], remaining_credits)
          |> put_in([:processing_info, :job_id], job_id)

        json(conn, final_result)

      {:error, reason} ->
        # Mark job as failed
        error_msg =
          case reason do
            %RuntimeError{message: msg} -> msg
            s when is_binary(s) -> s
            _ -> inspect(reason)
          end

        fail_job(job_id, error_msg)

        # Refund credits on server error
        refund_credits(user_id, credits_deducted, is_admin)

        ProgressChannel.broadcast_progress(
          project_id,
          "error",
          0,
          "Failed after retries: #{error_msg}. Credits have been refunded."
        )

        conn
        |> put_status(500)
        |> json(%{
          success: false,
          error: "Clip detection failed",
          details: error_msg,
          job_id: job_id,
          creditsRefunded: true
        })
    end
  end

  defp execute_clip_detection(params, user_id, _is_admin, enhanced, video_chunk_uploads) do
    %{"project_id" => project_id, "prompt" => user_prompt} = params
    using_cached_transcript = Map.get(params, "using_cached_transcript", "false") == "true"

    # Broadcast initial progress
    mode_label = if enhanced, do: "enhanced", else: "standard"

    ProgressChannel.broadcast_progress(
      project_id,
      "starting",
      0,
      "Initializing #{mode_label} clip detection..."
    )

    # Step 1: Get transcript data (either from cache or transcribe fresh audio)
    {whisper_result, processing_type} =
      cond do
        using_cached_transcript and Map.has_key?(params, "transcript") ->
          IO.puts("[ClipsController] Using cached transcript data...")

          ProgressChannel.broadcast_progress(
            project_id,
            "transcribing",
            40,
            "Using cached transcript..."
          )

          # Parse cached transcript data
          transcript_data = Jason.decode!(params["transcript"])
          # raw_response is already a JSON string from the database
          cached_whisper_response = Jason.decode!(transcript_data["raw_response"])
          IO.puts("[ClipsController] Cached transcript parsed successfully")
          {{:ok, cached_whisper_response}, "cached"}

        Map.has_key?(params, "audio") ->
          audio_upload = params["audio"]
          IO.puts("[ClipsController] Audio filename: #{audio_upload.filename}")
          IO.puts("[ClipsController] Audio content type: #{audio_upload.content_type}")

          # Forward audio to Whisper API
          IO.puts("[ClipsController] Sending audio to Whisper API...")

          ProgressChannel.broadcast_progress(
            project_id,
            "transcribing",
            10,
            "Transcribing audio with Whisper..."
          )

          whisper_result = WhisperAPI.transcribe(audio_upload)

          # Log Whisper usage if successful
          case whisper_result do
            {:ok, response} ->
              duration = Map.get(response, "duration")

              AI.log_usage(%{
                user_id: user_id,
                project_id: project_id,
                provider: "whisper",
                model: "whisper-1",
                duration_seconds: Decimal.new(to_string(duration)),
                operation_type: "transcription"
              })

            _ ->
              :ok
          end

          IO.puts("[ClipsController] WhisperAPI call completed")

          ProgressChannel.broadcast_progress(
            project_id,
            "transcribing",
            40,
            "Audio transcription completed"
          )

          {whisper_result, "fresh"}

        true ->
          raise "Either audio file or transcript data must be provided"
      end

    case whisper_result do
      {:ok, whisper_response} ->
        IO.puts("[ClipsController] Whisper response received")
        IO.puts("[ClipsController] Whisper response keys: #{inspect(Map.keys(whisper_response))}")

        # Debug: Check if word-level data is available
        words_available =
          try do
            words = extract_words_from_response(whisper_response)

            case words do
              nil ->
                IO.puts("[ClipsController] extract_words_from_response returned nil")
                false

              [] ->
                IO.puts("[ClipsController] No words found in response")
                false

              words when is_list(words) ->
                IO.puts("[ClipsController] Word-level data available: #{length(words)} words")

                if length(words) > 0 do
                  first_word = hd(words)
                  IO.puts("[ClipsController] First word sample: #{inspect(first_word)}")
                end

                true

              _ ->
                IO.puts(
                  "[ClipsController] extract_words_from_response returned unexpected type: #{inspect(words)}"
                )

                false
            end
          rescue
            error ->
              IO.puts("[ClipsController] Error during word extraction: #{inspect(error)}")

              IO.puts(
                "[ClipsController] Error type: #{inspect(Exception.format(:error, error, []))}"
              )

              false
          end

        IO.puts("[ClipsController] Word-level timestamps available: #{words_available}")

        # Step 2: Process verbose_json response - create optimized version for AI, keep full data for validation
        IO.puts("[ClipsController] Processing Whisper response with enhanced timing...")
        # Keep full enhanced response for validation
        full_enhanced_transcript = process_whisper_response_enhanced(whisper_response)
        # Create optimized version for AI (words stripped)
        ai_transcript = process_whisper_response_for_ai(full_enhanced_transcript)

        IO.puts(
          "[ClipsController] Full enhanced transcript keys: #{inspect(Map.keys(full_enhanced_transcript))}"
        )

        if full_enhanced_transcript["segments"] do
          IO.puts(
            "[ClipsController] First segment keys: #{inspect(Map.keys(hd(full_enhanced_transcript["segments"])))}"
          )
        end

        IO.puts("[ClipsController] AI transcript keys: #{inspect(Map.keys(ai_transcript))}")

        if ai_transcript["segments"] do
          IO.puts(
            "[ClipsController] AI first segment keys: #{inspect(Map.keys(hd(ai_transcript["segments"])))}"
          )
        end

        # Step 3: Send to OpenRouter API with conditional news/streamer context.
        streamer_metadata = parse_streamer_metadata(params)

        system_prompt =
          if enhanced do
            SystemPrompt.get_with_enhanced_detection_context(
              user_prompt,
              ai_transcript,
              streamer_metadata
            )
          else
            SystemPrompt.get_with_detection_context(user_prompt, ai_transcript, streamer_metadata)
          end

        ai_result =
          if enhanced do
            total_duration = ai_transcript["duration"] || 0

            chunk_duration_seconds =
              if total_duration > @enhanced_vod_chunk_duration_seconds do
                @enhanced_vod_chunk_duration_seconds
              else
                max(trunc(total_duration), 1)
              end

            transcript_chunks =
              split_transcript_into_chunks(ai_transcript, chunk_duration_seconds)

            total_chunks = length(transcript_chunks)

            IO.puts(
              "[ClipsController] Enhanced detection: #{total_chunks} video+transcript chunk(s)"
            )

            ProgressChannel.broadcast_progress(
              project_id,
              "analyzing",
              50,
              "Running enhanced detection on #{total_chunks} chunk(s)..."
            )

            {all_clips, total_tokens} =
              process_transcript_chunks_enhanced(
                transcript_chunks,
                video_chunk_uploads,
                system_prompt,
                user_prompt,
                project_id,
                user_id
              )

            {:ok, %{"clips" => all_clips}, %{"total_tokens" => total_tokens}}
          else
            run_vod_clip_detection_result(
              ai_transcript,
              system_prompt,
              user_prompt,
              project_id,
              user_id
            )
          end

        IO.puts("[ClipsController] AI detection completed")
        ProgressChannel.broadcast_progress(project_id, "analyzing", 80, "AI analysis completed")

        case ai_result do
          {:ok, ai_response, usage} ->
            IO.puts("[ClipsController] AI response received from OpenRouter")
            IO.puts("[ClipsController] AI response structure: #{inspect(Map.keys(ai_response))}")

            if enhanced do
              log_openrouter_clip_usage(user_id, project_id, usage, "clip_generation_enhanced")
            end

            # Step 4: Validate AI response structure
            case validate_ai_response(ai_response) do
              :ok ->
                IO.puts("[ClipsController] AI response validation successful")

                # Handle empty clips array - no clip-worthy content found
                clips_list = ai_response["clips"] || []

                if length(clips_list) == 0 do
                  IO.puts(
                    "[ClipsController] No clips found in transcript - returning empty result"
                  )

                  ProgressChannel.broadcast_progress(
                    project_id,
                    "completed",
                    100,
                    "Analysis complete - no clip-worthy moments found in this segment"
                  )

                  {:ok,
                   %{
                     success: true,
                     clips: %{"clips" => []},
                     transcript: whisper_response,
                     processing_info: %{
                       used_cached_transcript: processing_type == "cached",
                       processing_type: processing_type,
                       completion_message: "No clip-worthy moments found in this segment"
                     },
                     validation: %{
                       qualityScore: 0.0,
                       issues: [],
                       corrections: [],
                       clipsProcessed: 0
                     }
                   }}
                else
                  # Step 5: Enhanced validation and correction using original Whisper response with word-level data
                  IO.puts("[ClipsController] Starting enhanced clip validation...")
                  IO.puts("[ClipsController] Using original Whisper response for validation...")

                  ProgressChannel.broadcast_progress(
                    project_id,
                    "validating",
                    85,
                    "Validating and correcting clip timestamps..."
                  )

                  case ClipValidation.validate_and_correct_clips(
                         clips_list,
                         whisper_response,
                         false
                       ) do
                    {:ok, validation_result} ->
                      IO.puts("[ClipsController] Enhanced validation completed")

                      IO.puts(
                        "[ClipsController] Quality score: #{validation_result.qualityScore}"
                      )

                      final_clips =
                        apply_duration_and_shape_policy(
                          validation_result.validatedClips,
                          user_prompt
                        )

                      # Replace clips with validated and corrected versions
                      enhanced_response =
                        ai_response
                        |> Map.put("clips", final_clips)
                        |> Map.put("validation_metadata", %{
                          "qualityScore" => validation_result.qualityScore,
                          "issuesCount" => length(validation_result.issues),
                          "correctionsCount" => length(validation_result.corrections),
                          "validatedAt" => DateTime.utc_now() |> DateTime.to_iso8601()
                        })

                      # Step 6: Return enhanced response with validation data
                      ProgressChannel.broadcast_progress(
                        project_id,
                        "completed",
                        100,
                        "Clip detection completed successfully!"
                      )

                      completion_message =
                        if processing_type == "cached" do
                          "Clip detection completed using cached transcript!"
                        else
                          "Clip detection completed successfully!"
                        end

                      {:ok,
                       %{
                         success: true,
                         clips: enhanced_response,
                         transcript: whisper_response,
                         processing_info: %{
                           used_cached_transcript: processing_type == "cached",
                           processing_type: processing_type,
                           completion_message: completion_message
                         },
                         validation: %{
                           qualityScore: validation_result.qualityScore,
                           issues: validation_result.issues,
                           corrections: validation_result.corrections,
                           clipsProcessed: length(final_clips)
                         }
                       }}

                    _ ->
                      IO.puts(
                        "[ClipsController] Enhanced validation failed, using original clips"
                      )

                      # Fall back to original clips if enhanced validation fails
                      completion_message =
                        if processing_type == "cached" do
                          "Clip detection completed using cached transcript!"
                        else
                          "Clip detection completed successfully!"
                        end

                      {:ok,
                       %{
                         success: true,
                         clips: ai_response,
                         transcript: whisper_response,
                         processing_info: %{
                           used_cached_transcript: processing_type == "cached",
                           processing_type: processing_type,
                           completion_message: completion_message
                         },
                         validation: %{
                           qualityScore: 0.0,
                           issues: ["Enhanced validation failed"],
                           corrections: []
                         }
                       }}
                  end
                end

              {:error, reason} ->
                IO.puts("[ClipsController] AI response validation failed: #{reason}")
                raise "Invalid AI response structure: #{reason}"
            end
        end

      {:error, reason} ->
        IO.puts("[ClipsController] Whisper API failed: #{inspect(reason)}")
        raise "Whisper transcription failed: #{inspect(reason)}"
    end
  end

  # Determine chunk processing mode based on chunk content
  defp determine_chunk_processing_mode(chunks_metadata) do
    # Check the first chunk to determine the processing mode
    case chunks_metadata do
      [first_chunk | _] ->
        cond do
          # Check if chunks contain raw audio data (original design)
          Map.has_key?(first_chunk, "base64_data") ->
            :raw_audio

          # Check if chunks contain pre-transcribed data (current frontend behavior)
          Map.has_key?(first_chunk, "raw_json") ->
            :pre_transcribed

          # Default to raw audio if unsure
          true ->
            IO.puts(
              "[ClipsController] Warning: Could not determine chunk type, defaulting to raw audio"
            )

            :raw_audio
        end

      [] ->
        throw({:error, "No chunks provided"})
    end
  end

  # Process pre-transcribed chunks (contains raw_json, no transcription needed)
  defp process_pre_transcribed_chunks(chunks_metadata, project_id) do
    total_chunks = length(chunks_metadata)
    IO.puts("[ClipsController] Processing #{total_chunks} pre-transcribed chunks")

    ProgressChannel.broadcast_progress(
      project_id,
      "transcribing",
      10,
      "Processing #{total_chunks} cached transcript chunks..."
    )

    # Process chunks in parallel
    all_chunk_results =
      chunks_metadata
      |> Enum.with_index()
      |> Enum.map(fn {chunk_metadata, chunk_index} ->
        chunk_progress = 10 + (chunk_index + 1) * 80 / total_chunks

        ProgressChannel.broadcast_progress(
          project_id,
          "transcribing",
          trunc(chunk_progress),
          "Processing chunk #{chunk_index + 1}/#{total_chunks}..."
        )

        process_pre_transcribed_chunk(chunk_metadata, chunk_index, project_id)
      end)

    # Separate successful and failed chunks
    {successful_chunks, failed_chunks} = Enum.split_with(all_chunk_results, &match?({:ok, _}, &1))

    # Extract successful results
    chunk_transcripts = successful_chunks |> Enum.map(fn {:ok, result} -> result end)

    {chunk_transcripts, successful_chunks, failed_chunks}
  end

  # Process raw audio chunks (contains base64_data, needs transcription)
  defp process_raw_audio_chunks(chunks_metadata, project_id, user_id) do
    total_chunks = length(chunks_metadata)
    IO.puts("[ClipsController] Processing #{total_chunks} raw audio chunks")

    ProgressChannel.broadcast_progress(
      project_id,
      "transcribing",
      10,
      "Transcribing #{total_chunks} audio chunks..."
    )

    # Process chunks in batches of 2 to manage API limits
    batch_size = 2
    chunks_with_index = chunks_metadata |> Enum.with_index()
    batches = chunks_with_index |> Enum.chunk_every(batch_size)

    all_chunk_results =
      batches
      |> Enum.with_index()
      |> Enum.flat_map(fn {batch, batch_index} ->
        IO.puts(
          "[ClipsController] Processing batch #{batch_index + 1}/#{length(batches)} (#{length(batch)} chunks)"
        )

        # Update progress for batch start
        batch_progress = 10 + batch_index * 70 / length(batches)

        ProgressChannel.broadcast_progress(
          project_id,
          "transcribing",
          trunc(batch_progress),
          "Transcribing batch #{batch_index + 1}/#{length(batches)}..."
        )

        # Process chunks in this batch in parallel
        batch
        |> Enum.map(fn {chunk_metadata, chunk_index} ->
          chunk_progress =
            batch_progress + (chunk_index + 1) * (70 / length(batches)) / length(batch)

          ProgressChannel.broadcast_progress(
            project_id,
            "transcribing",
            trunc(chunk_progress),
            "Transcribing chunk #{chunk_index + 1}/#{total_chunks}..."
          )

          process_single_chunk(chunk_metadata, chunk_index, project_id, user_id)
        end)
      end)

    # Separate successful and failed chunks
    {successful_chunks, failed_chunks} = Enum.split_with(all_chunk_results, &match?({:ok, _}, &1))

    # Extract successful results
    chunk_transcripts = successful_chunks |> Enum.map(fn {:ok, result} -> result end)

    {chunk_transcripts, successful_chunks, failed_chunks}
  end

  # Process a single pre-transcribed chunk
  defp process_pre_transcribed_chunk(chunk_metadata, chunk_index, _project_id) do
    try do
      chunk_id = Map.get(chunk_metadata, "chunk_id")
      raw_json = Map.get(chunk_metadata, "raw_json")
      start_time = Map.get(chunk_metadata, "start_time")
      end_time = Map.get(chunk_metadata, "end_time")

      IO.puts(
        "[ClipsController] Processing pre-transcribed chunk #{chunk_index}: #{chunk_id} (#{start_time}s - #{end_time}s)"
      )

      # Parse the pre-transcribed JSON data
      case Jason.decode(raw_json) do
        {:ok, whisper_response} ->
          IO.puts("[ClipsController] Chunk #{chunk_index} JSON parsed successfully")

          # Adjust timestamps in the Whisper response by the chunk's start_time
          # Whisper returns timestamps relative to chunk start (0-based), but we need
          # absolute video timestamps for clip detection to work correctly
          adjusted_response = adjust_timestamps_for_chunk(whisper_response, start_time)

          # Create result structure consistent with raw audio processing
          chunk_result = %{
            chunk_id: chunk_id,
            chunk_index: chunk_index,
            start_time: start_time,
            end_time: end_time,
            adjusted_whisper_response: adjusted_response,
            original_whisper_response: whisper_response,
            transcription: adjusted_response
          }

          {:ok, chunk_result}

        {:error, reason} ->
          IO.puts(
            "[ClipsController] Chunk #{chunk_index} JSON parsing failed: #{inspect(reason)}"
          )

          {:error,
           %{
             chunk_id: chunk_id,
             chunk_index: chunk_index,
             reason: "JSON parsing failed: #{inspect(reason)}"
           }}
      end
    rescue
      error ->
        IO.puts(
          "[ClipsController] Error processing pre-transcribed chunk #{chunk_index}: #{inspect(error)}"
        )

        {:error,
         %{chunk_id: "unknown", chunk_index: chunk_index, reason: Exception.message(error)}}
    end
  end

  # Process Whisper response with enhanced word timing analysis for AI
  defp process_whisper_response_enhanced(whisper_response) do
    IO.puts("[ClipsController] Processing response with enhanced timing analysis...")

    # Extract word-level data for validation
    words = extract_words_from_response(whisper_response)
    IO.puts("[ClipsController] Extracted #{length(words)} words for validation")

    # Enhance segments with word-level timing analysis
    enhanced_segments = enhance_segments_with_word_timing(whisper_response["segments"] || [])

    IO.puts(
      "[ClipsController] Enhanced #{length(enhanced_segments)} segments with timing analysis"
    )

    processed_response =
      whisper_response
      |> Map.put("segments", enhanced_segments)
      # Preserve words at top level for validation
      |> Map.put("words", words)

    IO.puts("[ClipsController] Enhanced processing complete")
    processed_response
  end

  # Extract word-level timestamps from Whisper response
  defp extract_words_from_response(whisper_response) do
    IO.puts(
      "[ClipsController] extract_words_from_response called with keys: #{inspect(Map.keys(whisper_response))}"
    )

    words =
      case whisper_response do
        %{"words" => words} when is_list(words) and length(words) > 0 ->
          IO.puts("[ClipsController] Found top-level words: #{length(words)}")
          Enum.filter(words, &valid_word?/1)

        %{"verbose_json" => %{"words" => words}} when is_list(words) and length(words) > 0 ->
          IO.puts("[ClipsController] Found verbose_json words: #{length(words)}")
          Enum.filter(words, &valid_word?/1)

        %{"segments" => segments} when is_list(segments) ->
          extract_words_from_segments(segments)

        _ ->
          IO.puts("[ClipsController] No word data found in response")
          []
      end

    IO.puts("[ClipsController] extract_words_from_response returning #{length(words)} words")
    words
  end

  defp reconstructed_language(chunks) do
    languages =
      chunks
      |> Enum.map(&Map.get(&1.adjusted_whisper_response, "language"))
      |> Enum.filter(&(is_binary(&1) and &1 != ""))
      |> Enum.uniq()

    case languages do
      [language] -> language
      [] -> nil
      _ -> "mul"
    end
  end

  defp extract_words_from_segments(segments) when is_list(segments) do
    if length(segments) > 0 do
      IO.puts("[ClipsController] Checking #{length(segments)} segments for word data")
      first_segment = hd(segments)
      IO.puts("[ClipsController] First segment keys: #{inspect(Map.keys(first_segment))}")
    end

    extracted_words =
      segments
      |> Enum.flat_map(fn segment ->
        case Map.get(segment, "words") do
          words when is_list(words) -> Enum.filter(words, &valid_word?/1)
          _ -> []
        end
      end)

    IO.puts("[ClipsController] Extracted #{length(extracted_words)} words from segments")
    extracted_words
  end

  defp extract_words_from_segments(_), do: []

  defp valid_word?(word) when is_map(word) do
    is_number(Map.get(word, "start")) and is_number(Map.get(word, "end")) and
      is_binary(Map.get(word, "word"))
  end

  defp valid_word?(_), do: false

  # Validate AI response structure matches system prompt specifications
  defp validate_ai_response(response) do
    required_fields = ["clips"]

    # Check top-level required fields
    case validate_required_fields(response, required_fields) do
      :ok ->
        # Validate clips array
        clips = response["clips"]

        cond do
          # Empty clips array is valid - means no clip-worthy content found
          is_list(clips) and length(clips) == 0 ->
            IO.puts(
              "[ClipsController] AI returned empty clips array - no clip-worthy content found"
            )

            :ok

          # Non-empty clips array - validate each clip structure
          is_list(clips) and length(clips) > 0 ->
            case validate_clips_structure(clips) do
              :ok -> :ok
              error -> error
            end

          # Not a list
          true ->
            {:error, "clips must be an array"}
        end

      error ->
        error
    end
  end

  defp validate_required_fields(map, required_fields) do
    missing_fields =
      Enum.filter(required_fields, fn field ->
        not Map.has_key?(map, field)
      end)

    if length(missing_fields) == 0 do
      :ok
    else
      {:error, "Missing required fields: #{Enum.join(missing_fields, ", ")}"}
    end
  end

  defp validate_clips_structure(clips) do
    required_clip_fields = [
      "id",
      "title",
      "filename",
      "type",
      "segments",
      "total_duration",
      "combined_transcript",
      "virality_score",
      "reason",
      "socialMediaPost"
    ]

    clips
    |> Enum.with_index()
    |> Enum.each(fn {clip, index} ->
      # Check required fields for this clip
      case validate_required_fields(clip, required_clip_fields) do
        :ok ->
          # Validate segments array
          segments = clip["segments"]

          if is_list(segments) and length(segments) > 0 do
            validate_segments_structure(segments, index)
          else
            throw({:error, "Clip #{index} segments must be a non-empty array"})
          end

        error ->
          throw(error)
      end
    end)

    :ok
  catch
    {:error, reason} -> {:error, reason}
  end

  defp validate_segments_structure(segments, clip_index) do
    required_segment_fields = ["start_time", "end_time", "duration", "transcript"]

    segments
    |> Enum.with_index()
    |> Enum.each(fn {segment, segment_index} ->
      case validate_required_fields(segment, required_segment_fields) do
        :ok ->
          # Validate timestamp fields are numbers
          validate_timestamp_fields(segment, clip_index, segment_index)

        error ->
          throw(error)
      end
    end)

    :ok
  catch
    {:error, reason} -> {:error, reason}
  end

  defp validate_timestamp_fields(segment, clip_index, segment_index) do
    timestamp_fields = ["start_time", "end_time", "duration"]

    Enum.each(timestamp_fields, fn field ->
      value = segment[field]

      if not is_number(value) do
        throw({:error, "Clip #{clip_index} segment #{segment_index} #{field} must be a number"})
      end
    end)

    # Validate type field is either "continuous" or "spliced"
    # This will be checked at the clip level in the calling function
    :ok
  catch
    {:error, reason} -> {:error, reason}
  end

  # Enhance segments with word-level timing analysis for AI processing
  defp enhance_segments_with_word_timing(segments) do
    IO.puts("[ClipsController] Enhancing #{length(segments)} segments with word timing analysis")

    segments
    |> Enum.with_index()
    |> Enum.map(fn {segment, index} ->
      try do
        enhance_single_segment(segment, index)
      rescue
        error ->
          IO.puts("[ClipsController] Error enhancing segment #{index}: #{inspect(error)}")
          # Return original segment if enhancement fails
          segment
      end
    end)
  end

  # Enhance a single segment with timing analysis
  defp enhance_single_segment(segment, index) do
    words =
      segment
      |> Map.get("words", [])
      |> Enum.filter(&valid_word?/1)

    if length(words) > 0 do
      # Calculate word gaps and timing analysis
      words_with_gaps = calculate_word_gaps(words)

      # Identify internal dead space candidates
      internal_gaps = identify_internal_gaps(words_with_gaps)

      # Calculate content density score
      density_score = calculate_content_density(words_with_gaps, segment)

      # Calculate speaking rate
      speaking_rate = calculate_speaking_rate(words_with_gaps, segment)

      # Identify filler words
      filler_words = identify_filler_words(words_with_gaps)

      enhanced_segment =
        segment
        |> Map.put("words", words_with_gaps)
        |> Map.put("internal_gaps", internal_gaps)
        |> Map.put("content_density_score", density_score)
        |> Map.put("speaking_rate", speaking_rate)
        |> Map.put("filler_word_count", length(filler_words))
        |> Map.put("total_word_count", length(words_with_gaps))
        |> Map.put("has_internal_dead_space", length(internal_gaps) > 0)

      IO.puts(
        "[ClipsController] Segment #{index}: density=#{Float.round(density_score, 2)}, rate=#{Float.round(speaking_rate, 1)}wpm, gaps=#{length(internal_gaps)}"
      )

      enhanced_segment
    else
      IO.puts("[ClipsController] Segment #{index}: No words available for enhancement")
      segment
    end
  end

  # Calculate gaps between consecutive words
  defp calculate_word_gaps(words) do
    words
    |> Enum.with_index()
    |> Enum.map(fn {word, index} ->
      gap_after =
        if index < length(words) - 1 do
          next_word = Enum.at(words, index + 1)
          Kernel.max(0.0, Map.get(next_word, "start", 0.0) - Map.get(word, "end", 0.0))
        else
          0.0
        end

      word_duration = Kernel.max(0.0, Map.get(word, "end", 0.0) - Map.get(word, "start", 0.0))

      word
      |> Map.put("gap_after", Float.round(gap_after, 3))
      |> Map.put("word_duration", Float.round(word_duration, 3))
    end)
  end

  # Identify internal gaps that are candidates for splicing
  defp identify_internal_gaps(words_with_gaps) do
    # Define thresholds for different types of gaps
    # >1.5s is significant dead space
    extended_pause_threshold = 1.5
    # 0.8-1.5s are natural break points
    natural_break_threshold = 0.8

    words_with_gaps
    |> Enum.map(fn word ->
      gap = Map.get(word, "gap_after", 0.0)
      word_text = Map.get(word, "word", "")

      cond do
        gap > extended_pause_threshold ->
          severity =
            cond do
              gap > 3.0 -> "severe"
              true -> "moderate"
            end

          %{
            "type" => "extended_pause",
            "duration" => gap,
            "position" => word["end"],
            "before_word" => word_text,
            "splice_candidate" => true,
            "severity" => severity
          }

        gap >= natural_break_threshold ->
          %{
            "type" => "natural_break",
            "duration" => gap,
            "position" => word["end"],
            "before_word" => word_text,
            "splice_candidate" => false,
            "severity" => "mild"
          }

        true ->
          nil
      end
    end)
    |> Enum.filter(&(&1 != nil))
  end

  # Calculate content density score based on speaking rate and information value
  defp calculate_content_density(words_with_gaps, segment) do
    segment_duration = Map.get(segment, "end", 0.0) - Map.get(segment, "start", 0.0)
    word_count = length(words_with_gaps)

    if segment_duration > 0 and word_count > 0 do
      # Base density: words per minute
      words_per_minute = word_count / segment_duration * 60.0

      # Penalty for extended pauses
      total_pause_time =
        words_with_gaps
        |> Enum.map(&Map.get(&1, "gap_after", 0.0))
        # Only count pauses > 0.5s
        |> Enum.filter(&(&1 > 0.5))
        |> Enum.sum()

      pause_ratio = total_pause_time / segment_duration

      # Information value indicators (questions, exclamations, key terms)
      information_indicators = count_information_indicators(words_with_gaps)
      information_ratio = information_indicators / word_count

      # Calculate final density score (0.0 to 1.0)
      density_score =
        cond do
          # Very dense
          words_per_minute > 180 and pause_ratio < 0.2 -> 1.0
          # Dense
          words_per_minute > 150 and pause_ratio < 0.3 -> 0.9
          # Above average
          words_per_minute > 120 and pause_ratio < 0.4 -> 0.8
          # Average
          words_per_minute > 100 and pause_ratio < 0.5 -> 0.7
          # Below average
          words_per_minute > 80 and pause_ratio < 0.6 -> 0.6
          # Low density
          true -> 0.5
        end

      # Boost score for high information value
      final_score = min(1.0, density_score + information_ratio * 0.2)

      Float.round(final_score, 3)
    else
      0.0
    end
  end

  # Calculate speaking rate in words per minute
  defp calculate_speaking_rate(words_with_gaps, segment) do
    segment_duration = Map.get(segment, "end", 0.0) - Map.get(segment, "start", 0.0)
    word_count = length(words_with_gaps)

    if segment_duration > 0 do
      Float.round(word_count / segment_duration * 60.0, 1)
    else
      0.0
    end
  end

  # Count information value indicators in words
  defp count_information_indicators(words) do
    information_words = [
      # Questions
      "what",
      "why",
      "how",
      "when",
      "where",
      "who",
      # Strong adjectives
      "amazing",
      "incredible",
      "unbelievable",
      "perfect",
      "excellent",
      # Intensifiers
      "absolutely",
      "definitely",
      "literally",
      "actually",
      "basically",
      # Importance markers
      "important",
      "critical",
      "essential",
      "significant",
      "major"
    ]

    words
    |> Enum.map(&String.downcase(Map.get(&1, "word", "")))
    |> Enum.count(fn word ->
      # Question marks in transcripts
      String.contains?(word, "?") or
        Enum.any?(information_words, &String.contains?(word, &1))
    end)
  end

  # Identify filler words and hesitation markers
  defp identify_filler_words(words_with_gaps) do
    filler_patterns = [
      "um",
      "uh",
      "er",
      "ah",
      "like",
      "you know",
      "i mean",
      "sort of",
      "kind of",
      "actually",
      "basically",
      "literally"
    ]

    words_with_gaps
    |> Enum.map(&String.downcase(Map.get(&1, "word", "")))
    |> Enum.filter(fn word ->
      Enum.any?(filler_patterns, &String.contains?(word, &1))
    end)
  end

  # Process Whisper response for AI - strip words array to reduce payload size
  # Keep enhanced analysis metrics but remove the massive words array
  defp process_whisper_response_for_ai(full_enhanced_transcript) do
    IO.puts("[ClipsController] Creating optimized transcript for AI...")

    # Process segments to strip words but keep enhanced metrics
    optimized_segments =
      case full_enhanced_transcript["segments"] do
        segments when is_list(segments) ->
          segments
          |> Enum.map(fn segment ->
            # Strip the words array but keep all enhanced analysis
            segment
            |> Map.delete("words")
            # Remove any nested verbose data
            |> Map.delete("verbose_json")
          end)

        _ ->
          IO.puts("[ClipsController] No segments found in enhanced transcript")
          []
      end

    # Create optimized transcript structure
    optimized_transcript = %{
      "duration" => Map.get(full_enhanced_transcript, "duration"),
      "language" => Map.get(full_enhanced_transcript, "language"),
      "text" => Map.get(full_enhanced_transcript, "text"),
      "segments" => optimized_segments,
      # Keep metadata about processing but not the heavy data
      "processing_info" => %{
        "segments_processed" => length(optimized_segments),
        "words_stripped" => true,
        "enhanced_metrics_preserved" => true
      }
    }

    IO.puts(
      "[ClipsController] Optimized transcript created with #{length(optimized_segments)} segments"
    )

    IO.puts("[ClipsController] Words array stripped to reduce AI payload size")

    optimized_transcript
  end

  # Process a single chunk and return transcribed result with timing adjustment
  defp process_single_chunk(chunk_metadata, chunk_index, project_id, user_id) do
    try do
      chunk_id = Map.get(chunk_metadata, "chunk_id")
      base64_data = Map.get(chunk_metadata, "base64_data")
      start_time = Map.get(chunk_metadata, "start_time")
      end_time = Map.get(chunk_metadata, "end_time")

      IO.puts(
        "[ClipsController] Processing chunk #{chunk_index}: #{chunk_id} (#{start_time}s - #{end_time}s)"
      )

      # Decode base64 audio data
      audio_data = Base.decode64!(base64_data)

      # Create a temporary upload structure for WhisperAPI
      chunk_upload = %{
        filename: Map.get(chunk_metadata, "filename"),
        content_type: "audio/ogg",
        path: "/tmp/chunk_#{chunk_id}.mp3"
      }

      # Transcribe chunk using Whisper API
      case WhisperAPI.transcribe_binary(audio_data, chunk_upload) do
        {:ok, whisper_response} ->
          IO.puts("[ClipsController] Chunk #{chunk_index} transcription successful")

          # Log Whisper usage
          duration = Map.get(whisper_response, "duration")

          AI.log_usage(%{
            user_id: user_id,
            project_id: project_id,
            provider: "whisper",
            model: "whisper-1",
            duration_seconds: Decimal.new(to_string(duration)),
            operation_type: "transcription_chunk"
          })

          # Adjust timestamps in the response by chunk start_time
          adjusted_response = adjust_timestamps_for_chunk(whisper_response, start_time)

          # Return result with original response for validation
          {:ok,
           %{
             chunk_id: chunk_id,
             chunk_index: chunk_index,
             start_time: start_time,
             end_time: end_time,
             adjusted_whisper_response: adjusted_response,
             original_whisper_response: whisper_response,
             transcription: adjusted_response
           }}

        {:error, reason} ->
          IO.puts(
            "[ClipsController] Chunk #{chunk_index} transcription failed: #{inspect(reason)}"
          )

          {:error, %{chunk_id: chunk_id, chunk_index: chunk_index, reason: reason}}
      end
    rescue
      error ->
        IO.puts("[ClipsController] Error processing chunk #{chunk_index}: #{inspect(error)}")

        {:error,
         %{chunk_id: "unknown", chunk_index: chunk_index, reason: Exception.message(error)}}
    end
  end

  # Adjust timestamps in Whisper response by chunk offset
  defp adjust_timestamps_for_chunk(whisper_response, chunk_start_time) do
    IO.puts("[ClipsController] Adjusting timestamps for chunk starting at #{chunk_start_time}s")

    # Adjust segments
    adjusted_segments =
      case Map.get(whisper_response, "segments") do
        segments when is_list(segments) ->
          segments
          |> Enum.map(fn segment ->
            adjusted_words =
              segment
              |> Map.get("words", [])
              |> Enum.filter(&valid_word?/1)
              |> Enum.map(fn word ->
                word
                |> Map.put("start", Map.get(word, "start", 0) + chunk_start_time)
                |> Map.put("end", Map.get(word, "end", 0) + chunk_start_time)
              end)

            segment
            |> Map.put("start", Map.get(segment, "start", 0) + chunk_start_time)
            |> Map.put("end", Map.get(segment, "end", 0) + chunk_start_time)
            |> Map.put("words", adjusted_words)
          end)

        _ ->
          []
      end

    # Adjust words if available
    adjusted_words =
      case Map.get(whisper_response, "words") do
        words when is_list(words) and length(words) > 0 ->
          words
          |> Enum.filter(&valid_word?/1)
          |> Enum.map(fn word ->
            word
            |> Map.put("start", Map.get(word, "start", 0) + chunk_start_time)
            |> Map.put("end", Map.get(word, "end", 0) + chunk_start_time)
          end)

        _ ->
          extract_words_from_segments(adjusted_segments)
      end

    # Update duration to reflect the full timeline position
    original_duration = Map.get(whisper_response, "duration", 0)
    adjusted_duration = original_duration + chunk_start_time

    # Return adjusted response
    whisper_response
    |> Map.put("segments", adjusted_segments)
    |> Map.put("words", adjusted_words)
    |> Map.put("duration", adjusted_duration)
    |> Map.put("chunk_processing_metadata", %{
      "original_start_time" => chunk_start_time,
      "original_duration" => original_duration,
      "adjusted_duration" => adjusted_duration,
      "adjusted_at" => DateTime.utc_now() |> DateTime.to_iso8601()
    })
  end

  # Calculate audio duration in hours from various sources
  defp calculate_audio_duration_hours(source) when is_map(source) do
    cond do
      # For explicit duration passed from frontend (most accurate for uploads)
      Map.has_key?(source, "duration") ->
        case Float.parse(to_string(source["duration"])) do
          {duration_seconds, _} ->
            duration_minutes = duration_seconds / 60.0
            duration_hours = duration_seconds / 3600.0

            IO.puts(
              "[ClipsController] Duration from params: #{Float.round(duration_minutes, 3)} minutes (#{duration_seconds}s) => #{Float.round(duration_hours, 4)} h for billing"
            )

            duration_hours

          :error ->
            IO.puts("[ClipsController] Warning: Could not parse duration param")
            # Fallback to other methods if parsing fails
            estimate_duration_from_other_sources(source)
        end

      true ->
        estimate_duration_from_other_sources(source)
    end
  end

  defp estimate_duration_from_other_sources(source) do
    cond do
      # For audio uploads, extract duration from the filename or use default estimation
      Map.has_key?(source, "audio") ->
        audio_upload = source["audio"]
        estimate_duration_from_audio_upload(audio_upload)

      # For cached transcript, extract duration from transcript data
      Map.has_key?(source, "transcript") ->
        transcript_data = Jason.decode!(source["transcript"])
        get_duration_from_transcript_data(transcript_data)

      # For chunked processing, calculate from chunk metadata
      Map.has_key?(source, "chunks") ->
        calculate_duration_from_chunks(source["chunks"])

      true ->
        IO.puts(
          "[ClipsController] Warning: Could not determine audio source for duration calculation"
        )

        0.0
    end
  end

  # Estimate duration from audio upload (basic estimation based on file size)
  defp estimate_duration_from_audio_upload(audio_upload) do
    # For now, we'll use a simple estimation based on typical audio compression
    # In a production environment, you might want to use a library to get actual duration
    case audio_upload do
      %{path: path} when is_binary(path) ->
        # Basic estimation: assume 1MB = 1 minute of audio (rough approximation)
        file_size_mb = get_file_size_mb(path)
        estimated_minutes = file_size_mb * 1.0
        estimated_hours = estimated_minutes / 60.0

        IO.puts(
          "[ClipsController] Estimated duration from file size: #{Float.round(estimated_minutes, 3)} minutes (#{Float.round(estimated_hours, 4)} h)"
        )

        estimated_hours

      _ ->
        IO.puts("[ClipsController] Warning: Could not estimate duration from audio upload")
        0.0
    end
  end

  # Get duration from transcript data (most accurate)
  defp get_duration_from_transcript_data(transcript_data) do
    case transcript_data do
      %{"raw_response" => raw_response_str} ->
        case Jason.decode(raw_response_str) do
          {:ok, raw_response} ->
            duration_seconds = Map.get(raw_response, "duration", 0.0)
            duration_minutes = duration_seconds / 60.0
            duration_hours = duration_seconds / 3600.0

            IO.puts(
              "[ClipsController] Duration from transcript: #{Float.round(duration_minutes, 3)} minutes (#{duration_seconds}s) => #{Float.round(duration_hours, 4)} h for billing"
            )

            duration_hours

          _ ->
            IO.puts("[ClipsController] Warning: Could not parse raw_response from transcript")
            0.0
        end

      %{"duration" => duration_seconds} when is_number(duration_seconds) ->
        duration_minutes = duration_seconds / 60.0
        duration_hours = duration_seconds / 3600.0

        IO.puts(
          "[ClipsController] Duration from transcript: #{Float.round(duration_minutes, 3)} minutes (#{duration_seconds}s) => #{Float.round(duration_hours, 4)} h for billing"
        )

        duration_hours

      _ ->
        IO.puts("[ClipsController] Warning: No duration found in transcript data")
        0.0
    end
  end

  # Calculate duration from chunk metadata
  defp calculate_duration_from_chunks(chunks_json) when is_binary(chunks_json) do
    case Jason.decode(chunks_json) do
      {:ok, chunks} when is_list(chunks) ->
        # Find the maximum end_time across all chunks
        max_end_time =
          chunks
          |> Enum.map(fn chunk -> Map.get(chunk, "end_time", 0.0) end)
          |> Enum.max()
          |> Kernel.||(0.0)

        duration_minutes = max_end_time / 60.0
        duration_hours = max_end_time / 3600.0

        IO.puts(
          "[ClipsController] Duration from chunks: #{Float.round(duration_minutes, 3)} minutes (#{max_end_time}s) => #{Float.round(duration_hours, 4)} h for billing"
        )

        duration_hours

      _ ->
        IO.puts("[ClipsController] Warning: Could not parse chunks for duration calculation")
        0.0
    end
  end

  defp calculate_duration_from_chunks(_), do: 0.0

  # Calculate duration from filtered chunks (already parsed list)
  # NOTE: This function is NO LONGER USED after the time-range-based chunking fix.
  # Chunks are now created ONLY for the selected time range, so their total duration
  # equals the selected duration. Keeping this for backward compatibility.
  defp calculate_duration_from_filtered_chunks(chunks) when is_list(chunks) do
    # Sum the duration of all chunks in the filtered list
    total_seconds =
      chunks
      |> Enum.reduce(0.0, fn chunk, acc ->
        chunk_start = Map.get(chunk, "start_time", 0.0)
        chunk_end = Map.get(chunk, "end_time", 0.0)
        chunk_duration = chunk_end - chunk_start
        acc + chunk_duration
      end)

    duration_minutes = total_seconds / 60.0
    duration_hours = total_seconds / 3600.0

    IO.puts(
      "[ClipsController] Duration from filtered chunks: #{Float.round(duration_minutes, 3)} minutes (#{Float.round(total_seconds, 1)}s) => #{Float.round(duration_hours, 4)} h for billing"
    )

    duration_hours
  end

  defp calculate_duration_from_filtered_chunks(_), do: 0.0

  # Get file size in MB (simplified version)
  defp get_file_size_mb(file_path) do
    case File.stat(file_path) do
      {:ok, stat} ->
        bytes = stat.size
        mb = bytes / (1024 * 1024)
        IO.puts("[ClipsController] File size: #{Float.round(mb, 2)} MB")
        mb

      _ ->
        IO.puts("[ClipsController] Warning: Could not get file size")
        0.0
    end
  end

  # Deduct credits for transcription only (0.3 rate, 0.6 when enhanced)
  # Credits are rounded up to whole minutes
  defp deduct_credits_for_transcription(user_id, duration_minutes, organization_id, enhanced) do
    credit_rate = if enhanced, do: 0.6, else: 0.3
    credits_to_deduct = Float.ceil(duration_minutes * credit_rate)

    case Credits.deduct_credits_with_org_context(user_id, credits_to_deduct, organization_id) do
      {:ok, %{source: source}} ->
        {:ok, credits_to_deduct, source}

      {:error, :insufficient_credits, remaining, needed} ->
        {:error, :insufficient_credits, remaining, needed}

      {:error, :not_a_member} ->
        {:error, :not_a_member, "User is not a member of the specified organization"}

      {:error, reason} ->
        {:error, :deduction_failed, reason}
    end
  end

  # Deduct credits based on processing type and duration
  # Now supports optional organization_id for org credit deduction
  # Credits are rounded up to whole minutes
  # Enhanced and creator pre-editing are additive against the standard VOD cost.
  defp deduct_credits_for_processing(
         user_id,
         duration_minutes,
         is_first_run,
         organization_id,
         enhanced,
         creator_skill
       ) do
    # Determine base credit rate based on processing type
    base_rate = if is_first_run, do: 1.0, else: 0.7

    multiplier =
      cond do
        enhanced and creator_skill -> 5.0
        creator_skill -> 3.0
        enhanced -> 2.0
        true -> 1.0
      end
    credit_rate = base_rate * multiplier
    credits_to_deduct = Float.ceil(duration_minutes * base_rate) * multiplier

    IO.puts("[ClipsController] Credit deduction calculation:")
    IO.puts("[ClipsController]   Duration: #{Float.round(duration_minutes, 3)} minutes")

    IO.puts(
      "[ClipsController]   Processing type: #{if is_first_run, do: "First run", else: "Followup run"}"
    )

    IO.puts("[ClipsController]   Enhanced mode: #{enhanced}")

    IO.puts(
      "[ClipsController]   Credit rate: #{credit_rate} credits/minute (#{multiplier}x detection total)"
    )

    IO.puts("[ClipsController]   Credits to deduct: #{Float.round(credits_to_deduct, 3)}")
    IO.puts("[ClipsController]   Organization context: #{inspect(organization_id)}")

    # First check if using org context
    if organization_id do
      # Use organization credits
      case Credits.deduct_credits_with_org_context(user_id, credits_to_deduct, organization_id) do
        {:ok, %{source: :organization, org_id: org_id}} ->
          IO.puts(
            "[ClipsController] Successfully deducted #{Float.round(credits_to_deduct, 3)} credits from org #{org_id}"
          )

          {:ok, credits_to_deduct, :organization}

        {:error, :insufficient_credits, remaining, needed} ->
          IO.puts("[ClipsController] Insufficient org credits: have #{remaining}, need #{needed}")
          {:error, :insufficient_credits, remaining, needed}

        {:error, :not_a_member} ->
          IO.puts("[ClipsController] User is not a member of organization #{organization_id}")
          {:error, :not_a_member, "User is not a member of the specified organization"}

        {:error, reason} ->
          IO.puts("[ClipsController] Failed to deduct org credits: #{inspect(reason)}")
          {:error, :deduction_failed, reason}
      end
    else
      # Use personal credits (original flow)
      case Credits.get_user_balance(user_id) do
        {:ok, %{hours_remaining: remaining}} when remaining != :unlimited ->
          remaining_hours = Decimal.to_float(remaining)

          if remaining_hours < credits_to_deduct do
            {:error, :insufficient_credits, remaining_hours, credits_to_deduct}
          else
            # Deduct credits
            case Credits.deduct_credits(user_id, credits_to_deduct) do
              {:ok, _updated_credit} ->
                IO.puts(
                  "[ClipsController] Successfully deducted #{Float.round(credits_to_deduct, 3)} personal credits"
                )

                {:ok, credits_to_deduct, :personal}

              {:error, reason} ->
                IO.puts("[ClipsController] Failed to deduct credits: #{inspect(reason)}")
                {:error, :deduction_failed, reason}
            end
          end

        {:ok, %{hours_remaining: :unlimited}} ->
          IO.puts("[ClipsController] User has unlimited credits, no deduction needed")
          {:ok, 0.0, :unlimited}
      end
    end
  end

  # Deducts credits and creates a processing job record for tracking.
  # Returns {:ok, %{credits: amount, job_id: id, credit_source: source}} on success.
  # The job_id can be used by the client to cancel and get a refund.
  # Supports optional organization_id for org credit deduction.
  # Supports enhanced mode with 2x credit multiplier.
  defp deduct_credits_and_create_job(user_id, duration_hours, is_first_run, opts) do
    project_id = Keyword.get(opts, :project_id)
    video_url = Keyword.get(opts, :video_url)
    job_type = Keyword.get(opts, :job_type, "clip_detection")
    organization_id = Keyword.get(opts, :organization_id)
    enhanced = Keyword.get(opts, :enhanced, false)
    creator_skill = Keyword.get(opts, :creator_skill, false)

    # First deduct credits (with optional org context and enhanced multiplier)
    case deduct_credits_for_processing(
           user_id,
           duration_hours,
           is_first_run,
           organization_id,
           enhanced,
           creator_skill
         ) do
      {:ok, credits_deducted, credit_source}
      when is_number(credits_deducted) and credits_deducted > 0 ->
        # Create a processing job record for refund tracking
        job_opts = [
          project_id: project_id,
          video_url: video_url,
          job_type: job_type
        ]

        # Add organization_id to job if using org credits
        job_opts =
          if organization_id, do: [{:organization_id, organization_id} | job_opts], else: job_opts

        case Credits.create_processing_job(user_id, credits_deducted, duration_hours, job_opts) do
          {:ok, job} ->
            IO.puts(
              "[ClipsController] Created processing job #{job.id} for tracking (#{Float.round(credits_deducted, 3)} credits from #{credit_source})"
            )

            {:ok, %{credits: credits_deducted, job_id: job.id, credit_source: credit_source}}

          {:error, reason} ->
            IO.puts("[ClipsController] Warning: Failed to create job record: #{inspect(reason)}")
            # Still return success - job tracking is not critical
            {:ok, %{credits: credits_deducted, job_id: nil, credit_source: credit_source}}
        end

      {:ok, credits_deducted, credit_source}
      when credits_deducted == 0 or credits_deducted == 0.0 ->
        if creator_skill do
          job_opts = [project_id: project_id, video_url: video_url, job_type: job_type]
          job_opts = if organization_id, do: [{:organization_id, organization_id} | job_opts], else: job_opts
          case Credits.create_processing_job(user_id, 0, duration_hours, job_opts) do
            {:ok, job} -> {:ok, %{credits: 0.0, job_id: job.id, credit_source: credit_source}}
            {:error, reason} -> {:error, :deduction_failed, reason}
          end
        else
          {:ok, %{credits: 0.0, job_id: nil, credit_source: credit_source}}
        end

      error ->
        error
    end
  end

  # Marks a processing job as completed.
  defp complete_job(job_id, result_data \\ nil)
  defp complete_job(nil, _result_data), do: :ok

  defp complete_job(job_id, result_data) do
    case Credits.complete_processing_job(job_id, result_data) do
      {:ok, _job} ->
        IO.puts("[ClipsController] Marked job #{job_id} as completed")
        :ok

      {:error, reason} ->
        IO.puts("[ClipsController] Warning: Failed to mark job as completed: #{inspect(reason)}")
        # Non-critical error
        :ok
    end
  end

  # Marks a processing job as failed.
  defp fail_job(nil, _error), do: :ok

  defp fail_job(job_id, error) do
    case Credits.fail_processing_job(job_id, %{error: error}) do
      {:ok, _job} ->
        IO.puts("[ClipsController] Marked job #{job_id} as failed")
        :ok

      {:error, reason} ->
        IO.puts("[ClipsController] Warning: Failed to mark job as failed: #{inspect(reason)}")
        # Non-critical error
        :ok
    end
  end

  # Get user ID and admin status from JWT token
  defp get_user_id_from_token(conn) do
    case get_req_header(conn, "authorization") do
      ["Bearer " <> token] ->
        # Simple JWT decode without verification (for development)
        # In production, use proper JWT verification
        case Jason.decode(
               Base.url_decode64!(String.split(token, ".") |> Enum.at(1), padding: false)
             ) do
          {:ok, claims} ->
            {:ok, claims["user_id"], claims["is_admin"] || false}

          _ ->
            {:error, :invalid_token}
        end

      _ ->
        {:error, :no_token}
    end
  end

  # Merge overlapping clips that were detected in adjacent chunks due to chunk overlap
  # This prevents duplicate clips and ensures clips spanning chunk boundaries are properly merged
  defp merge_overlapping_clips(clips) do
    Logger.info("[ClipsController] Merging overlapping clips from #{length(clips)} total clips")

    # Sort clips by start time
    sorted_clips =
      Enum.sort_by(clips, fn clip ->
        get_clip_start_time(clip)
      end)

    # Merge clips that have significant overlap (>50% of shorter clip's duration)
    merged =
      Enum.reduce(sorted_clips, [], fn clip, acc ->
        case find_overlapping_clip(clip, acc) do
          nil ->
            # No overlap, add clip to list
            [clip | acc]

          {overlapping_clip, rest} ->
            # Found overlap, merge clips (keep the longer one with expanded boundaries)
            merged_clip = merge_two_clips(overlapping_clip, clip)
            [merged_clip | rest]
        end
      end)
      |> Enum.reverse()

    Logger.info("[ClipsController] After merging: #{length(merged)} clips")
    merged
  end

  # Get the start time of a clip from its segments
  defp get_clip_start_time(clip) do
    segments = Map.get(clip, "segments", [])

    case segments do
      [first | _] -> Map.get(first, "start_time", 0)
      [] -> 0
    end
  end

  # Get the end time of a clip from its segments
  defp get_clip_end_time(clip) do
    segments = Map.get(clip, "segments", [])

    case List.last(segments) do
      nil -> 0
      last -> Map.get(last, "end_time", 0)
    end
  end

  # Find a clip in the accumulator that overlaps significantly with the given clip
  defp find_overlapping_clip(clip, acc) do
    clip_start = get_clip_start_time(clip)
    clip_end = get_clip_end_time(clip)
    clip_duration = clip_end - clip_start

    Enum.reduce_while(acc, nil, fn existing_clip, _result ->
      existing_start = get_clip_start_time(existing_clip)
      existing_end = get_clip_end_time(existing_clip)
      existing_duration = existing_end - existing_start

      # Calculate overlap
      overlap_start = max(clip_start, existing_start)
      overlap_end = min(clip_end, existing_end)
      overlap_duration = max(0, overlap_end - overlap_start)

      # Check if overlap is significant (>50% of shorter clip)
      shorter_duration = min(clip_duration, existing_duration)
      overlap_ratio = if shorter_duration > 0, do: overlap_duration / shorter_duration, else: 0

      if overlap_ratio > 0.5 do
        # Found significant overlap
        rest = Enum.filter(acc, fn c -> c != existing_clip end)
        {:halt, {existing_clip, rest}}
      else
        {:cont, nil}
      end
    end)
  end

  # Merge two overlapping clips by keeping the tighter, higher-value candidate.
  # Only widen when a candidate explicitly says it needs complete context.
  defp merge_two_clips(clip1, clip2) do
    clip1_start = get_clip_start_time(clip1)
    clip1_end = get_clip_end_time(clip1)
    clip2_start = get_clip_start_time(clip2)
    clip2_end = get_clip_end_time(clip2)

    clip1_score = Map.get(clip1, "virality_score", 0) || 0
    clip2_score = Map.get(clip2, "virality_score", 0) || 0
    clip1_duration = clip1_end - clip1_start
    clip2_duration = clip2_end - clip2_start

    base_clip =
      cond do
        clip1_score > clip2_score -> clip1
        clip2_score > clip1_score -> clip2
        clip1_duration <= clip2_duration -> clip1
        true -> clip2
      end

    should_widen = needs_merged_context?(clip1) or needs_merged_context?(clip2)

    {final_clip, final_start, final_end} =
      if should_widen do
        merged_start = min(clip1_start, clip2_start)
        merged_end = max(clip1_end, clip2_end)
        merged_duration = merged_end - merged_start
        combined_transcript = get_merged_transcript(clip1, clip2)

        merged_segments = [
          %{
            "start_time" => merged_start,
            "end_time" => merged_end,
            "duration" => merged_duration,
            "transcript" => combined_transcript
          }
        ]

        {
          base_clip
          |> Map.put("segments", merged_segments)
          |> Map.put("total_duration", merged_duration)
          |> Map.put("combined_transcript", combined_transcript)
          |> Map.put("type", "continuous")
          |> Map.put("merged_from_chunks", true)
          |> Map.put("merge_policy", "widened_for_context"),
          merged_start,
          merged_end
        }
      else
        {Map.put(base_clip, "merge_policy", "kept_tighter_candidate"),
         get_clip_start_time(base_clip), get_clip_end_time(base_clip)}
      end

    Logger.info(
      "[ClipsController] Resolved overlapping clips: #{clip1_start}-#{clip1_end} + #{clip2_start}-#{clip2_end} -> #{final_start}-#{final_end}"
    )

    final_clip
  end

  defp needs_merged_context?(clip) do
    text =
      "#{Map.get(clip, "duration_policy", "")} #{Map.get(clip, "exception_reason", "")} #{Map.get(clip, "reason", "")}"
      |> String.downcase()

    String.contains?(text, "context") or String.contains?(text, "complete") or
      String.contains?(text, "full arc")
  end

  # Get merged transcript from two clips, preferring the longer one
  defp get_merged_transcript(clip1, clip2) do
    t1 = Map.get(clip1, "combined_transcript", "")
    t2 = Map.get(clip2, "combined_transcript", "")

    if String.length(t1) >= String.length(t2), do: t1, else: t2
  end

  # Advanced duplicate detection using content similarity
  # Catches duplicates that time-overlap logic misses (2-3 second variations, shifted boundaries)
  defp deduplicate_clips_advanced(clips) do
    Logger.info("[ClipsController] Running advanced deduplication on #{length(clips)} clips")

    _tier1_removed = 0
    _tier2_removed = 0
    _tier3_removed = 0

    # Process clips in order, removing duplicates as we find them
    {deduplicated, stats} =
      Enum.reduce(clips, {[], %{tier1: 0, tier2: 0, tier3: 0}}, fn clip, {acc, stats} ->
        # Check if this clip is a duplicate of any clip already in the accumulator
        case find_duplicate_clip(clip, acc) do
          nil ->
            # No duplicate found, add to accumulator
            {[clip | acc], stats}

          {duplicate_of, tier} ->
            # Found duplicate, log it and skip this clip
            clip_start = get_clip_start_time(clip)
            clip_end = get_clip_end_time(clip)
            dup_start = get_clip_start_time(duplicate_of)
            dup_end = get_clip_end_time(duplicate_of)
            clip_score = Map.get(clip, "virality_score", 0) || 0
            dup_score = Map.get(duplicate_of, "virality_score", 0) || 0

            Logger.info(
              "[ClipsController] Tier #{tier} duplicate detected: " <>
                "Clip #{clip_start}-#{clip_end} (score: #{clip_score}) is duplicate of " <>
                "#{dup_start}-#{dup_end} (score: #{dup_score}). Keeping higher score."
            )

            # Update stats
            new_stats = Map.update!(stats, String.to_atom("tier#{tier}"), &(&1 + 1))
            {acc, new_stats}
        end
      end)

    total_removed = stats.tier1 + stats.tier2 + stats.tier3

    Logger.info(
      "[ClipsController] Advanced deduplication complete: " <>
        "Removed #{total_removed} duplicates " <>
        "(Tier 1: #{stats.tier1}, Tier 2: #{stats.tier2}, Tier 3: #{stats.tier3}). " <>
        "#{length(deduplicated)} clips remaining."
    )

    Enum.reverse(deduplicated)
  end

  # Find if a clip is a duplicate of any clip in the accumulator
  # Returns {duplicate_clip, tier} or nil
  defp find_duplicate_clip(clip, acc) do
    clip_start = get_clip_start_time(clip)
    clip_end = get_clip_end_time(clip)
    clip_duration = clip_end - clip_start
    clip_transcript = Map.get(clip, "combined_transcript", "")
    clip_title = get_clip_title(clip)
    clip_score = Map.get(clip, "virality_score", 0) || 0

    Enum.reduce_while(acc, nil, fn existing_clip, _result ->
      existing_start = get_clip_start_time(existing_clip)
      existing_end = get_clip_end_time(existing_clip)
      existing_duration = existing_end - existing_start
      existing_transcript = Map.get(existing_clip, "combined_transcript", "")
      existing_title = get_clip_title(existing_clip)
      existing_score = Map.get(existing_clip, "virality_score", 0) || 0

      # Tier 1: Exact duplicate detection (±3s start/end, >90% transcript similarity)
      start_diff = abs(clip_start - existing_start)
      end_diff = abs(clip_end - existing_end)
      transcript_sim = calculate_transcript_similarity(clip_transcript, existing_transcript)

      if start_diff <= 3.0 and end_diff <= 3.0 and transcript_sim > 0.90 do
        # Keep the clip with higher virality score
        if clip_score > existing_score do
          # Current clip is better, but we can't replace in accumulator
          # So we skip this duplicate (the lower-scored one stays)
          {:cont, nil}
        else
          # Existing clip is better, skip current clip
          {:halt, {existing_clip, 1}}
        end
      else
        # Tier 2: Near-duplicate detection (>30% overlap, >75% transcript similarity, <30% duration diff)
        overlap_start = max(clip_start, existing_start)
        overlap_end = min(clip_end, existing_end)
        overlap_duration = max(0, overlap_end - overlap_start)
        shorter_duration = min(clip_duration, existing_duration)
        overlap_ratio = if shorter_duration > 0, do: overlap_duration / shorter_duration, else: 0

        duration_diff_ratio =
          abs(clip_duration - existing_duration) / max(clip_duration, existing_duration)

        if overlap_ratio > 0.30 and transcript_sim > 0.75 and duration_diff_ratio < 0.30 do
          # Keep the clip with higher virality score
          if clip_score > existing_score do
            {:cont, nil}
          else
            {:halt, {existing_clip, 2}}
          end
        else
          # Tier 3: Content-based duplicate detection (>85% transcript similarity, >70% title similarity)
          title_sim = calculate_transcript_similarity(clip_title, existing_title)

          if transcript_sim > 0.85 and title_sim > 0.70 do
            # Keep the clip with higher virality score
            if clip_score > existing_score do
              {:cont, nil}
            else
              {:halt, {existing_clip, 3}}
            end
          else
            # Not a duplicate
            {:cont, nil}
          end
        end
      end
    end)
  end

  # Calculate transcript similarity using Jaro distance
  # Returns a value between 0.0 (completely different) and 1.0 (identical)
  defp calculate_transcript_similarity(text1, text2) do
    # Normalize texts for comparison
    norm1 = normalize_text_for_comparison(text1)
    norm2 = normalize_text_for_comparison(text2)

    # Handle empty strings
    if norm1 == "" or norm2 == "" do
      0.0
    else
      # Use Jaro distance (built into Elixir String module)
      String.jaro_distance(norm1, norm2)
    end
  end

  # Normalize text for comparison (lowercase, remove punctuation, trim whitespace)
  defp normalize_text_for_comparison(text) when is_binary(text) do
    text
    |> String.downcase()
    |> String.replace(~r/[^\w\s]/, "")
    |> String.replace(~r/\s+/, " ")
    |> String.trim()
  end

  defp normalize_text_for_comparison(_), do: ""

  # Get clip title from clip map
  defp get_clip_title(clip) do
    Map.get(clip, "title", "") || ""
  end

  # Filter clips by minimum virality score
  # Removes clips below the quality threshold
  defp filter_by_minimum_virality(clips) do
    minimum_score = 50

    filtered =
      Enum.filter(clips, fn clip ->
        virality_score = Map.get(clip, "virality_score", 0) || 0
        virality_score >= minimum_score
      end)

    removed_count = length(clips) - length(filtered)

    if removed_count > 0 do
      Logger.info(
        "[ClipsController] Quality filter: Removed #{removed_count} clips below minimum virality score (#{minimum_score}). " <>
          "#{length(filtered)} clips remaining."
      )

      # Log examples of removed clips for debugging
      removed_clips = clips -- filtered

      Enum.take(removed_clips, 3)
      |> Enum.each(fn clip ->
        score = Map.get(clip, "virality_score", 0) || 0
        title = get_clip_title(clip)
        Logger.info("[ClipsController] Removed low-quality clip: \"#{title}\" (score: #{score})")
      end)
    end

    filtered
  end

  defp apply_duration_and_shape_policy(clips, user_prompt) do
    rules = PromptRulesParser.parse_duration_rules(user_prompt)

    filtered = ClipValidation.apply_clip_shape_policy(clips, rules)
    removed_count = length(clips) - length(filtered)

    IO.puts(
      "[ClipsController] Clip shape policy applied: #{length(filtered)} kept, #{removed_count} removed, ideal #{rules.ideal_min}-#{rules.ideal_max}s"
    )

    filtered
  end

  defp parse_streamer_metadata(params) when is_map(params) do
    case Map.get(params, "streamer_metadata") do
      nil ->
        nil

      "" ->
        nil

      metadata when is_map(metadata) ->
        metadata

      metadata when is_binary(metadata) ->
        case Jason.decode(metadata) do
          {:ok, decoded} when is_map(decoded) -> decoded
          _ -> nil
        end

      _ ->
        nil
    end
  end

  defp parse_streamer_metadata(_), do: nil

  # Reconstruct timeline from multiple chunk transcripts
  defp reconstruct_timeline_from_chunks(chunk_transcripts) do
    IO.puts("[ClipsController] Reconstructing timeline from #{length(chunk_transcripts)} chunks")

    # Sort chunks by start_time to ensure proper order
    sorted_chunks =
      chunk_transcripts
      |> Enum.sort_by(&Map.get(&1, :start_time, 0))

    # Combine all segments from all chunks
    all_segments =
      sorted_chunks
      |> Enum.flat_map(fn chunk ->
        Map.get(chunk.adjusted_whisper_response, "segments", [])
      end)

    # Combine all words from all chunks
    all_words =
      sorted_chunks
      |> Enum.flat_map(fn chunk ->
        case Map.get(chunk.adjusted_whisper_response, "words", []) do
          words when is_list(words) and length(words) > 0 ->
            Enum.filter(words, &valid_word?/1)

          _ ->
            chunk.adjusted_whisper_response
            |> Map.get("segments", [])
            |> extract_words_from_segments()
        end
      end)

    # Calculate total duration
    total_duration =
      sorted_chunks
      |> Enum.map(fn chunk -> Map.get(chunk, :end_time, 0) end)
      |> Enum.max()
      |> Kernel.||(0)

    # Combine text from all chunks
    combined_text =
      sorted_chunks
      |> Enum.map_join(" ", fn chunk ->
        Map.get(chunk.adjusted_whisper_response, "text", "")
      end)

    # Create reconstructed transcript
    reconstructed_transcript = %{
      "duration" => total_duration,
      "text" => combined_text,
      "segments" => all_segments,
      "words" => all_words,
      "language" => reconstructed_language(sorted_chunks),
      "chunk_reconstruction_metadata" => %{
        "chunks_processed" => length(chunk_transcripts),
        "total_segments" => length(all_segments),
        "total_words" => length(all_words),
        "reconstructed_at" => DateTime.utc_now() |> DateTime.to_iso8601(),
        "chunk_ids" => Enum.map(sorted_chunks, &Map.get(&1, :chunk_id))
      }
    }

    IO.puts("[ClipsController] Timeline reconstruction completed:")
    IO.puts("[ClipsController]   Total duration: #{total_duration}s")
    IO.puts("[ClipsController]   Total segments: #{length(all_segments)}")
    IO.puts("[ClipsController]   Total words: #{length(all_words)}")

    reconstructed_transcript
  end

  # Helper functions for retry and refund

  defp retry_with_backoff(fun, retries, project_id) do
    try do
      fun.()
    rescue
      e ->
        handle_retry(e, fun, retries, project_id)
    catch
      :throw, {:error, reason} ->
        handle_retry(reason, fun, retries, project_id)

      kind, reason ->
        handle_retry("#{inspect(kind)}: #{inspect(reason)}", fun, retries, project_id)
    end
  end

  defp handle_retry(reason, fun, retries, project_id) do
    error_msg =
      case reason do
        %RuntimeError{message: msg} -> msg
        s when is_binary(s) -> s
        _ -> inspect(reason)
      end

    if retries > 0 do
      IO.puts("[ClipsController] Error: #{error_msg}. Retrying... (#{retries} attempts left)")

      ProgressChannel.broadcast_progress(
        project_id,
        "retrying",
        0,
        "Error: #{error_msg}. Auto-retrying in 2s... (#{retries} attempts left)"
      )

      Process.sleep(2000)
      retry_with_backoff(fun, retries - 1, project_id)
    else
      # Failed after all retries
      {:error, reason}
    end
  end

  defp refund_credits(user_id, amount, is_admin) do
    if !is_admin and amount > 0 do
      IO.puts("[ClipsController] Refunding #{amount} credits to user #{user_id}")

      case Credits.add_credits(user_id, amount) do
        {:ok, _} -> IO.puts("[ClipsController] Refund successful")
        {:error, e} -> IO.puts("[ClipsController] Refund failed: #{inspect(e)}")
      end
    end
  end

  # Parse organization_id from params, handling nil, empty string, and integers
  defp parse_org_id(nil), do: nil
  defp parse_org_id(""), do: nil
  defp parse_org_id(id) when is_integer(id), do: id

  defp parse_org_id(id) when is_binary(id) do
    case Integer.parse(id) do
      {int_id, ""} -> int_id
      _ -> nil
    end
  end

  defp parse_org_id(_), do: nil

  # Deduct credits for real-time detection
  def deduct_realtime_credits(conn, %{"amount" => amount, "reason" => reason}) do
    case get_user_id_from_token(conn) do
      {:ok, user_id, is_admin} ->
        # Skip deduction for admins
        if is_admin do
          Logger.info("[ClipsController] Admin user - skipping credit deduction")
          json(conn, %{success: true, credits_deducted: 0})
        else
          case Credits.deduct_credits(user_id, amount) do
            {:ok, _} ->
              Logger.info("[ClipsController] Deducted #{amount} credits for: #{reason}")
              json(conn, %{success: true, credits_deducted: amount})

            {:error, :insufficient_credits} ->
              Logger.warning("[ClipsController] Insufficient credits for user #{user_id}")

              conn
              |> put_status(402)
              |> json(%{
                success: false,
                error: "Insufficient credits",
                details: "Not enough credits to continue real-time detection"
              })

            {:error, reason} ->
              Logger.error("[ClipsController] Credit deduction failed: #{inspect(reason)}")

              conn
              |> put_status(500)
              |> json(%{
                success: false,
                error: "Credit deduction failed",
                details: inspect(reason)
              })
          end
        end

      {:error, reason} ->
        Logger.warning("[ClipsController] Authentication failed: #{reason}")

        conn
        |> put_status(401)
        |> json(%{success: false, error: "Unauthorized"})
    end
  end

  # Real-time clip detection endpoint
  # Analyzes a rolling transcript buffer and returns detected clips
  def detect_realtime(conn, params) do
    %{
      "transcript" => transcript,
      "transcript_start" => transcript_start,
      "transcript_end" => transcript_end,
      "prompt" => user_prompt,
      "virality_threshold" => requested_virality_threshold
    } = params

    audio_context = Map.get(params, "audio_context", "")
    pending_clip = Map.get(params, "pending_clip", nil)
    pending_clip_transcript = Map.get(params, "pending_clip_transcript", "")
    transcript_segments = Map.get(params, "transcript_segments", [])
    transcript_stats = Map.get(params, "transcript_stats", %{})
    streamer_metadata = parse_streamer_metadata(params)

    # Resolve the streamer reach tier and derive softer thresholds for famous /
    # top-tier creators. The user's curated list (StreamerReach @curated_tiers)
    # is the source of truth — streamers on it are known to produce viral
    # content, so we lower the bar on virality, duration, density, and word
    # count. We do NOT lower the catastrophic scorecard floors (hook/payoff/
    # shareability ≥ 35) — fame must not rescue truly bad clips.
    reach_settings =
      StreamerReach.realtime_settings(streamer_metadata, requested_virality_threshold)

    virality_threshold = reach_settings.virality_threshold

    if reach_settings.tier in [:famous, :top_tier, :established] do
      Logger.info(
        "[ClipsController] Realtime detection — streamer tier=#{reach_settings.tier} (#{reach_settings.tier_label}, matched=#{inspect(reach_settings.matched_name)}), threshold #{requested_virality_threshold} -> #{virality_threshold}, min_duration=#{reach_settings.min_duration}s"
      )
    end

    case get_user_id_from_token(conn) do
      {:ok, user_id, is_admin} ->
        Logger.info("[ClipsController] Real-time detection for user: #{user_id}")

        # Check if AI is allowed for this user (skip for admins)
        ai_check = if is_admin, do: :ok, else: check_ai_allowed(user_id)

        case ai_check do
          {:error, message} ->
            Logger.warning("[ClipsController] AI blocked for user #{user_id}: #{message}")

            conn
            |> put_status(403)
            |> json(%{
              success: false,
              error: "AI disabled",
              details: message
            })

          :ok ->
            Logger.info(
              "[ClipsController] Analyzing transcript: #{String.slice(transcript, 0, 100)}..."
            )

            # Build prompt for AI using existing system prompt
            # Use news + trends enriched system prompt for better context awareness
            system_prompt = SystemPrompt.get_with_full_context()

            # Format pending clip context for AI
            pending_clip_context =
              if pending_clip do
                pending_transcript_block =
                  case pending_clip_transcript do
                    text when is_binary(text) and byte_size(text) > 0 ->
                      "\nPENDING CLIP TRANSCRIPT SO FAR:\n#{text}\n"

                    _ ->
                      ""
                  end

                """

                PENDING CLIP (a moment is currently being tracked across windows):
                Title: "#{pending_clip["title"]}"
                Time Range: #{pending_clip["start_time"]}s - #{pending_clip["end_time"]}s
                Description: #{pending_clip["description"]}
                Context: #{pending_clip["context_summary"]}
                #{pending_transcript_block}
                """
              else
                """

                NO PENDING CLIP. This window is evaluated standalone — if you detect a clip-worthy moment, return a new pending_clip with context_change=false.
                """
              end

            # Format transcript for AI analysis
            audio_info = if audio_context != "", do: "\n\n#{audio_context}\n", else: ""
            timing_info = format_realtime_timing_summary(transcript_stats, transcript_segments)
            segment_timeline = format_realtime_segment_timeline(transcript_segments)
            reach_context = format_realtime_reach_context(reach_settings)

            formatted_transcript = """
            TASK
            ====
            Inside this 30-second window of livestream transcript, find the EXACT start and end of the clip-worthy moment — or return null if no such moment exists in this window. The clip-worthy moment is a SUBSET of the window. It can start anywhere (beginning, middle, or near the end) and end anywhere (mid-window, or still going at the window edge). Pick start_time and end_time from the PER-SEGMENT TIMELINE timestamps, NEVER from the window edges.

            REQUIRED RESPONSE FORMAT
            ========================
            Return ONLY this JSON. The response is INVALID and will be rejected if any field below is missing.

            {
              "context_change": true | false,
              "clip_state": "open" | "closed" | null,
              "pending_clip": null  OR  {
                "title": "<short title>",
                "description": "<one-sentence description>",
                "start_time": <number, absolute stream seconds, anchored on first impactful word from PER-SEGMENT TIMELINE>,
                "end_time": <number, absolute stream seconds, anchored on last impactful word from PER-SEGMENT TIMELINE>,
                "virality_score": <integer 0-100; must be >= #{virality_threshold} to auto-save>,
                "detection_reason": "<why this is clip-worthy>",
                "context_summary": "<brief scene context>",
                "hook_score": <integer 0-100>,
                "payoff_score": <integer 0-100>,
                "emotion_score": <integer 0-100>,
                "shareability_score": <integer 0-100>,
                "density_score": <integer 0-100>,
                "signal_score": <integer 0-100>,
                "boundary_score": <integer 0-100>
              }
            }

            clip_state is MANDATORY:
            - "open" when pending_clip is non-null AND the clip-worthy moment is still actively continuing at/near the end of this 30s window.
            - "closed" when pending_clip is non-null AND the clip-worthy moment has ended inside this 30s window. This tells the client to create the clip immediately.
            - null when pending_clip is null.

            ALL 7 SCORECARD FIELDS (hook_score, payoff_score, emotion_score, shareability_score, density_score, signal_score, boundary_score) ARE MANDATORY whenever pending_clip is non-null. If you cannot supply all 7, return pending_clip: null and clip_state: null. Responses that omit any scorecard field are auto-rejected by the server.

            Scorecard meanings (0-100 each):
            - hook_score: stop-scroll strength of the first 1-3 seconds
            - payoff_score: clear resolution, punchline, reveal, escalation, or result
            - emotion_score: high-arousal emotion (shock, awe, anger, humor, hype, cringe)
            - shareability_score: would someone send/post this because it is funny, shocking, debatable, or meme-worthy?
            - density_score: useful/funny/action content vs silence, filler, or waiting
            - signal_score: live evidence strength from trigger phrase, audio spike, dense speech, etc.
            - boundary_score: clean start/end with no dead-air intro or trailing silence

            HOW TO PICK start_time / end_time
            =================================
            Look at the PER-SEGMENT TIMELINE in the WINDOW DATA below. Each numbered line shows absolute first_word and last_word timestamps for that Whisper segment.

            - start_time = absolute timestamp of the FIRST impactful word of the moment (from the timeline). Up to 0.6s of lead-in is allowed; more is forbidden.
            - end_time = absolute timestamp of the LAST impactful word of the moment (from the timeline). Up to 1.5s of tail is allowed; more is forbidden.
            - The window edges (#{transcript_start}s and #{transcript_end}s) are buffer boundaries, NOT clip boundaries. NEVER use them as start_time / end_time unless they happen to coincide with the first or last impactful word of the moment.
            - If the window is mostly silence/filler with no clear hook word, return pending_clip: null. Do NOT pad with silence to manufacture a clip.

            CONTINUATION RULES (apply only when a PENDING CLIP exists below)
            ================================================================
            1. SAME scene continues into this window:
               - context_change = false
               - clip_state = "open" only if the same scene is still active at/near the window edge; otherwise clip_state = "closed"
               - KEEP pending_clip.start_time exactly as it was (do NOT change it)
               - Set end_time = absolute timestamp of the LAST impactful word in this window's timeline (+ ≤1.5s tail)
               - DO NOT push end_time to #{transcript_end} unless the last impactful word IS at the window edge. If the last 5+ seconds of the window are silence/filler, end_time MUST stop at the last impactful word.

            2. Topic CHANGED mid-window (old scene ended, NEW scene started in the same window):
               - context_change = true
               - Emit a NEW pending_clip for the NEW scene with timeline-anchored start_time AND end_time
               - clip_state describes the NEW scene: "open" if it continues at/near the window edge, "closed" if it also ended inside this window.

            3. Pending moment ENDED mid-window and nothing new is clip-worthy:
               - context_change = false
               - Set pending_clip.end_time to the LAST impactful word of the OLD scene
               - Set clip_state = "closed" so the client creates the clip immediately. Do NOT wait for another window.

            CLIP LENGTH GUIDANCE
            ====================
            - Most viral clips are 30-60 seconds: punchy, immediate payoff. Do NOT pad clips to fill the window.
            - Extend beyond 90s only when the content REQUIRES the full arc (complete story, sustained rant, dramatic reveal needing buildup).
            - A tight 13-second clip is correct if the moment is only 13 seconds long. Trust the timeline.
            - Prefer SHORTER over longer when uncertain.

            WHAT QUALIFIES AS 85+ (CLIP-WORTHY)
            ====================================
            - Strong emotional reactions (genuine laughter, shock, anger, crying, hype)
            - Drama / confrontation / call-outs / hot takes / relationship stuff
            - Impressive plays (clutch wins, comebacks, skill moments) AND rage / fail moments
            - Surprising reveals, leaks, weird IRL encounters, unexpected confrontations
            - Meme-worthy / quotable / "send this in Discord" moments

            NOT CLIP-WORTHY (return null)
            =============================
            - Normal conversation with chat (even if topically interesting)
            - Regular gameplay without standout moments
            - Mild reactions, generic excitement, mundane IRL activities
            - Filler content between highlights

            QUALITY GATES (auto-rejected if violated — re-anchor or return null)
            ====================================================================
            - Leading silence (start_time → first impactful word) MUST be ≤ 1s
            - Trailing silence (last impactful word → end_time) MUST be ≤ 2s
            - CATASTROPHIC FLOORS: if hook_score < 35, OR payoff_score < 35, OR shareability_score < 35 → pending_clip MUST be null
            - virality_score MUST be ≥ #{virality_threshold} to auto-save. Score honestly; do not inflate weak moments.

            WINDOW DATA
            ===========
            #{reach_context}
            LATEST 30s WINDOW (#{transcript_start}s - #{transcript_end}s):
            #{transcript}#{audio_info}
            #{timing_info}

            #{segment_timeline}
            #{pending_clip_context}

            EXAMPLES (study the timestamps — none of them are window edges)
            ==============================================================

            Example A — No clip detected (window is filler / no hook):
            {"context_change": false, "clip_state": null, "pending_clip": null}

            Example B — Moment starts MID-window, still going at window edge:
            (window 900s-930s; PER-SEGMENT TIMELINE shows first impactful word at 917.4s, last at 929.6s, energy still high)
            {
              "context_change": false,
              "clip_state": "open",
              "pending_clip": {
                "title": "Airport Lady Freakout Begins",
                "description": "Woman starts yelling at airport staff",
                "start_time": 916.8,
                "end_time": 930.0,
                "virality_score": 88,
                "detection_reason": "Confrontation with volume spikes",
                "context_summary": "Airport freakout",
                "hook_score": 88,
                "payoff_score": 78,
                "emotion_score": 90,
                "shareability_score": 86,
                "density_score": 82,
                "signal_score": 84,
                "boundary_score": 88
              }
            }
            // start_time = 916.8 (first_word 917.4 − 0.6s lead-in). end_time = 930.0 because the moment is still going at the window edge. 13.2-second clip — NOT 30 seconds.

            Example C — Continuation; SAME scene continues but ENDS mid-window:
            (pending clip currently 800s-930s. New window 930s-960s. PER-SEGMENT TIMELINE: same scene continues until 942.5s, then 17s of silence/dead air through window end.)
            {
              "context_change": false,
              "clip_state": "closed",
              "pending_clip": {
                "title": "Airport Lady Freakout Begins",
                "description": "Woman yells at airport staff, security arrives",
                "start_time": 800,
                "end_time": 944.0,
                "virality_score": 90,
                "detection_reason": "Escalation with security arrival",
                "context_summary": "Airport freakout",
                "hook_score": 88,
                "payoff_score": 86,
                "emotion_score": 92,
                "shareability_score": 88,
                "density_score": 80,
                "signal_score": 84,
                "boundary_score": 88
              }
            }
            // KEPT start_time = 800 (original pending). end_time = 944.0 (last impactful word 942.5 + 1.5s tail). NOT 960 — the trailing 17s of silence is excluded. clip_state="closed" means save immediately.

            Example D — Continuation; topic CHANGED mid-window (save old, start new):
            (pending clip currently 800s-930s. New window 930s-960s. PER-SEGMENT TIMELINE: old scene's last impactful word at 933.2s, then 4s pause, then NEW scene first impactful word at 937.8s, last at 957.1s.)
            {
              "context_change": true,
              "clip_state": "closed",
              "pending_clip": {
                "title": "Gambling Hot Streak",
                "description": "Streamer hits a huge multiplier",
                "start_time": 937.2,
                "end_time": 958.4,
                "virality_score": 86,
                "detection_reason": "Big win reaction",
                "context_summary": "Gambling session",
                "hook_score": 86,
                "payoff_score": 84,
                "emotion_score": 88,
                "shareability_score": 85,
                "density_score": 82,
                "signal_score": 80,
                "boundary_score": 88
              }
            }
            // context_change=true triggers the client to save the OLD pending clip. NEW pending starts at 937.2 (first_word 937.8 − 0.6s) and ends at 958.4 (last_word 957.1 + 1.3s tail). clip_state="closed" means the NEW clip should also save immediately.

            Example E — Last 13 seconds of window are clip-worthy, rest is filler:
            (window 1200s-1230s; first 17s mundane chat, then PER-SEGMENT TIMELINE shows hook word at 1217.0s, last word at 1229.5s, still going)
            {
              "context_change": false,
              "clip_state": "open",
              "pending_clip": {
                "title": "Streamer Spills Tea",
                "description": "Reveals dating drama",
                "start_time": 1216.4,
                "end_time": 1230.0,
                "virality_score": 87,
                "detection_reason": "Surprise reveal",
                "context_summary": "Personal drama",
                "hook_score": 90,
                "payoff_score": 80,
                "emotion_score": 84,
                "shareability_score": 88,
                "density_score": 82,
                "signal_score": 76,
                "boundary_score": 86
              }
            }
            // 13.6-second clip. start_time = 1216.4 (NOT 1200) skips the 17s of pre-hook filler. end_time = 1230.0 because the moment is still going at the window edge (the next window will extend it).

            HARD RULES (output is rejected if violated)
            ============================================
            1. start_time and end_time MUST come from the PER-SEGMENT TIMELINE timestamps. NEVER copy #{transcript_start} or #{transcript_end} unless they happen to coincide with the first/last impactful word of the moment.
            2. ALL 7 scorecard fields are MANDATORY whenever pending_clip is non-null. If you cannot supply all 7, return pending_clip: null.
            3. Leading silence ≤ 1s, trailing silence ≤ 2s.
            4. Continuation: KEEP existing start_time, push end_time only to the LAST impactful word (+ ≤1.5s tail). NEVER set end_time = #{transcript_end} unless that IS the last impactful word.
            5. If hook_score < 35 OR payoff_score < 35 OR shareability_score < 35: pending_clip MUST be null.
            6. virality_score must be ≥ #{virality_threshold} for auto-save. Score honestly.
            7. Old response formats {"clips": [...]} and {"clips": [], "extensions": []} are DEPRECATED and forbidden.
            8. clip_state MUST be "closed" whenever pending_clip.end_time is more than 3 seconds before #{transcript_end}. clip_state MUST be "open" only when the clip-worthy moment reaches the window edge.
            """

            # Livestream realtime: same pinned OpenRouter model as VOD (`clip_detection_model/0`).
            case OpenRouterAPI.generate_clips(formatted_transcript, system_prompt, user_prompt) do
              {:ok, ai_response, _usage} ->
                # Log the full AI response for debugging
                Logger.info("[ClipsController] Full AI response: #{inspect(ai_response)}")

                # Parse AI response - extract the new pending clip data and transition signal.
                # The server still validates/merges below, but an explicit AI context change
                # should be honored so unrelated live topics do not get stitched together.
                {ai_context_change, ai_clip_state, ai_pending_clip} =
                  case ai_response do
                    # New format
                    %{"context_change" => change, "pending_clip" => clip} ->
                      {change == true,
                       normalize_realtime_clip_state(Map.get(ai_response, "clip_state")), clip}

                    # Old format fallback - convert to new format
                    %{"clips" => clips} when is_list(clips) and length(clips) > 0 ->
                      first_clip = List.first(clips)

                      {false, "open",
                       %{
                         "title" => Map.get(first_clip, "title", "Untitled"),
                         "description" => Map.get(first_clip, "description", ""),
                         "start_time" => get_clip_start_time(first_clip, transcript_start),
                         "end_time" =>
                           get_clip_end_time(first_clip, transcript_start, transcript_end),
                         "virality_score" => Map.get(first_clip, "virality_score", 85),
                         "detection_reason" =>
                           Map.get(first_clip, "reason", "") ||
                             Map.get(first_clip, "detection_reason", ""),
                         "context_summary" =>
                           String.slice(Map.get(first_clip, "title", ""), 0, 50)
                       }}

                    # No clips detected
                    _ ->
                      {false, nil, nil}
                  end

                ai_pending_clip = normalize_realtime_scorecard(ai_pending_clip)

                # Server-side context change detection.
                # Honor explicit AI transitions first, then fall back to similarity/overlap merging.
                # Max clip duration: 180 seconds (3 minutes) - force save if exceeded
                max_clip_duration = 180

                # If the AI returns no new pending clip while the client already has
                # one, that is an "idle/no continuation" tick, not a quality rejection.
                # Return pending_clip: nil so the client can count consecutive nulls
                # and finalize the existing pending clip.
                no_new_pending_detection = is_nil(ai_pending_clip) and not is_nil(pending_clip)

                {context_change, final_pending_clip} =
                  cond do
                    # No new clip detected by AI
                    is_nil(ai_pending_clip) ->
                      {false, nil}

                    # No existing pending clip - this is a new detection
                    is_nil(pending_clip) ->
                      Logger.info(
                        "[ClipsController] First clip detected: #{ai_pending_clip["title"]}"
                      )

                      {false, ai_pending_clip}

                    # AI explicitly identified a new topic/scene. Honor it before applying
                    # overlap-based merge heuristics, because rolling transcript windows often
                    # contain both the old and new topics and otherwise bias toward merging.
                    ai_context_change ->
                      Logger.info(
                        "[ClipsController] AI context change! Saving: '#{pending_clip["title"]}' -> Starting: '#{ai_pending_clip["title"]}'"
                      )

                      {true, ai_pending_clip}

                    # Both exist - compare them
                    true ->
                      # FIRST check if clips should merge (check duration AFTER merge, not before)
                      case should_merge_clips?(pending_clip, ai_pending_clip) do
                        {:merge, reason} ->
                          # Similar enough - merge/extend the pending clip
                          merged = merge_pending_clips(pending_clip, ai_pending_clip)

                          merged_duration =
                            Map.get(merged, "end_time", 0) - Map.get(merged, "start_time", 0)

                          # THEN check duration AFTER merge - cap at max_clip_duration
                          if merged_duration >= max_clip_duration do
                            # Cap the clip at max duration and force save
                            Logger.info(
                              "[ClipsController] Merged clip exceeded max duration (#{merged_duration}s >= #{max_clip_duration}s), capping at #{max_clip_duration}s"
                            )

                            capped_clip =
                              Map.put(
                                merged,
                                "end_time",
                                Map.get(merged, "start_time", 0) + max_clip_duration
                              )

                            {true, capped_clip}
                          else
                            Logger.info(
                              "[ClipsController] Merging clips (#{reason}): #{merged["start_time"]}s - #{merged["end_time"]}s"
                            )

                            {false, merged}
                          end

                        {:different, reason} ->
                          # Truly different context - save existing, start new
                          Logger.info(
                            "[ClipsController] Context change (#{reason})! Saving: '#{pending_clip["title"]}' -> Starting: '#{ai_pending_clip["title"]}'"
                          )

                          {true, ai_pending_clip}
                      end
                  end

                candidate_before_quality_gate = final_pending_clip

                {final_pending_clip, pending_clip_rejection_reason} =
                  apply_realtime_quality_gate(
                    final_pending_clip,
                    transcript,
                    virality_threshold,
                    transcript_segments,
                    reach_settings
                  )

                clip_state =
                  infer_realtime_clip_state(ai_clip_state, final_pending_clip, transcript_end)

                Logger.info(
                  "[ClipsController] Context change: #{context_change}, Clip state: #{inspect(clip_state)}, Pending clip: #{if final_pending_clip, do: "#{final_pending_clip["title"]} (#{final_pending_clip["start_time"]}s - #{final_pending_clip["end_time"]}s)", else: "none"}"
                )

                json(conn, %{
                  success: true,
                  context_change: context_change,
                  clip_state: clip_state,
                  pending_clip: final_pending_clip,
                  no_new_pending_detection: no_new_pending_detection,
                  pending_clip_rejected:
                    is_nil(final_pending_clip) and not is_nil(pending_clip) and not context_change and
                      not no_new_pending_detection,
                  candidate_rejected:
                    is_nil(final_pending_clip) and not is_nil(candidate_before_quality_gate),
                  pending_clip_rejection_reason: pending_clip_rejection_reason,
                  reach_settings: %{
                    tier: reach_settings.tier,
                    tier_label: reach_settings.tier_label,
                    matched_name: reach_settings.matched_name,
                    virality_threshold: reach_settings.virality_threshold,
                    min_duration: reach_settings.min_duration,
                    min_words_short: reach_settings.min_words_short,
                    min_words_medium: reach_settings.min_words_medium,
                    min_words_long: reach_settings.min_words_long,
                    min_density_short: reach_settings.min_density_short,
                    min_density_long: reach_settings.min_density_long
                  }
                })

              {:error, reason} ->
                Logger.error("[ClipsController] AI detection failed: #{inspect(reason)}")

                # Realtime detection is a long-running live loop. A single
                # transient model/provider failure should not make the client
                # treat detection as broken or clear a pending clip. Return a
                # successful no-op tick and let the next interval continue.
                json(conn, %{
                  success: true,
                  context_change: false,
                  clip_state: "open",
                  pending_clip: pending_clip,
                  pending_clip_rejected: false,
                  candidate_rejected: false,
                  pending_clip_rejection_reason: nil,
                  ai_error: inspect(reason),
                  reach_settings: %{
                    tier: reach_settings.tier,
                    tier_label: reach_settings.tier_label,
                    matched_name: reach_settings.matched_name,
                    virality_threshold: reach_settings.virality_threshold,
                    min_duration: reach_settings.min_duration,
                    min_words_short: reach_settings.min_words_short,
                    min_words_medium: reach_settings.min_words_medium,
                    min_words_long: reach_settings.min_words_long,
                    min_density_short: reach_settings.min_density_short,
                    min_density_long: reach_settings.min_density_long
                  }
                })
            end
        end

      {:error, reason} ->
        Logger.warning("[ClipsController] Authentication failed: #{reason}")

        conn
        |> put_status(401)
        |> json(%{success: false, error: "Unauthorized"})
    end
  end

  defp normalize_realtime_clip_state("open"), do: "open"
  defp normalize_realtime_clip_state("closed"), do: "closed"
  defp normalize_realtime_clip_state(:open), do: "open"
  defp normalize_realtime_clip_state(:closed), do: "closed"
  defp normalize_realtime_clip_state(_), do: nil

  defp infer_realtime_clip_state(_requested_state, nil, _transcript_end), do: nil

  defp infer_realtime_clip_state(requested_state, clip, transcript_end) do
    requested_state =
      requested_state
      |> normalize_realtime_clip_state()

    cond do
      requested_state in ["open", "closed"] ->
        requested_state

      number_or_default(Map.get(clip, "end_time"), 0) <=
          number_or_default(transcript_end, 0) - 3 ->
        "closed"

      true ->
        "open"
    end
  end

  defp apply_realtime_quality_gate(
         nil,
         _transcript,
         _virality_threshold,
         _segments,
         _reach_settings
       ),
       do: {nil, nil}

  defp apply_realtime_quality_gate(
         clip,
         transcript,
         virality_threshold,
         segments,
         reach_settings
       ) do
    start_time = number_or_default(Map.get(clip, "start_time"), 0)
    end_time = number_or_default(Map.get(clip, "end_time"), start_time)

    if is_list(segments) and segments != [] and
         not realtime_segments_cover_range?(segments, start_time, end_time) do
      Logger.info(
        "[ClipsController] Skipping realtime quality gate for #{inspect(Map.get(clip, "title"))}: clip range #{Float.round(start_time, 1)}s-#{Float.round(end_time, 1)}s is not covered by current #{length(segments)} segment window"
      )

      {clip, nil}
    else
      apply_realtime_quality_gate_for_covered_range(
        clip,
        transcript,
        virality_threshold,
        segments,
        reach_settings,
        start_time,
        end_time
      )
    end
  end

  defp apply_realtime_quality_gate_for_covered_range(
         clip,
         transcript,
         virality_threshold,
         segments,
         reach_settings,
         start_time,
         end_time
       ) do
    initial_stats = realtime_range_stats(segments, transcript, start_time, end_time)

    {clip, trim_reasons} = trim_realtime_clip_boundaries(clip, initial_stats)
    clip = apply_realtime_scorecard_policy(clip)

    start_time = number_or_default(Map.get(clip, "start_time"), 0)
    end_time = number_or_default(Map.get(clip, "end_time"), start_time)
    stats = realtime_range_stats(segments, transcript, start_time, end_time)
    duration = stats.duration

    # Tier-aware floors. For unknown streamers these match the original values
    # (4s, 4/8/12 words, 0.35/0.45 density). For famous/top-tier creators we
    # soften the bar — they reliably produce viral content even at lower
    # density, so a 13s tight clip with 5 words on Kai Cenat is still a save.
    min_duration =
      if reach_settings, do: reach_settings.min_duration, else: 4.0

    min_words =
      cond do
        duration <= 12 ->
          if reach_settings, do: reach_settings.min_words_short, else: 4

        duration <= 20 ->
          if reach_settings, do: reach_settings.min_words_medium, else: 8

        true ->
          if reach_settings, do: reach_settings.min_words_long, else: 12
      end

    min_density =
      cond do
        duration <= 12 ->
          if reach_settings, do: reach_settings.min_density_short, else: 0.35

        true ->
          if reach_settings, do: reach_settings.min_density_long, else: 0.45
      end

    rejection_reasons =
      []
      |> maybe_add_reason(duration < min_duration, "too_short")
      |> maybe_add_reason(stats.word_count < min_words, "too_few_words")
      |> maybe_add_reason(stats.speech_density < min_density, "low_speech_density")
      |> maybe_add_reason(stats.longest_gap > 14 and duration > 25, "internal_dead_air")
      |> maybe_add_reason(stats.leading_silence > 3, "leading_dead_air")
      |> maybe_add_reason(stats.trailing_silence > 5, "trailing_dead_air")

    cond do
      Map.get(clip, "_realtime_scorecard_rejected") == true ->
        reason =
          "scorecard:#{Map.get(clip, "_realtime_scorecard_rejection_reason")}"

        Logger.info(
          "[ClipsController] Realtime scorecard rejected #{inspect(Map.get(clip, "title"))}: #{reason}"
        )

        {nil, reason}

      rejection_reasons != [] ->
        reason = "quality:#{Enum.join(rejection_reasons, ",")}"

        Logger.info(
          "[ClipsController] Realtime quality gate rejected #{inspect(Map.get(clip, "title"))}: #{Enum.join(rejection_reasons, ", ")} (duration=#{Float.round(duration, 1)}s, words=#{stats.word_count}, density=#{Float.round(stats.speech_density, 2)}wps)"
        )

        {nil, reason}

      number_or_default(Map.get(clip, "virality_score"), 0) <
          number_or_default(virality_threshold, 85) ->
        {nil, "below_virality_threshold"}

      true ->
        gated_clip =
          clip
          |> maybe_append_realtime_scorecard_reason()
          |> maybe_append_realtime_gate_reason(trim_reasons)

        {gated_clip, nil}
    end
  end

  defp normalize_realtime_scorecard(nil), do: nil

  defp normalize_realtime_scorecard(clip) when is_map(clip) do
    default_score = realtime_scorecard_default(clip)

    Enum.reduce(realtime_scorecard_fields(), clip, fn {field, camel_field}, acc ->
      value = Map.get(acc, field) || Map.get(acc, camel_field) || default_score
      Map.put(acc, field, clamp_score(value))
    end)
  end

  defp normalize_realtime_scorecard(clip), do: clip

  defp realtime_scorecard_default(clip) do
    Map.get(clip, "virality_score") ||
      Map.get(clip, "viralityScore") ||
      Map.get(clip, "score") ||
      75
  end

  # Realtime scorecard policy: only catastrophic floors reject; the multi-component
  # hard score caps were removed because they consistently capped clips below the
  # 85 virality threshold and starved auto-detection of any saves.
  defp apply_realtime_scorecard_policy(clip) do
    scorecard = realtime_scorecard(clip)

    cond do
      not realtime_scorecard_complete?(scorecard) ->
        reject_realtime_scorecard(clip, "missing_scorecard_fields")

      scorecard[:hook_score] < 35 ->
        reject_realtime_scorecard(clip, "catastrophic_hook_score")

      scorecard[:payoff_score] < 35 ->
        reject_realtime_scorecard(clip, "catastrophic_payoff_score")

      scorecard[:shareability_score] < 35 ->
        reject_realtime_scorecard(clip, "catastrophic_shareability_score")

      true ->
        clip
    end
  end

  defp reject_realtime_scorecard(clip, reason) do
    clip
    |> Map.put("_realtime_scorecard_rejected", true)
    |> Map.put("_realtime_scorecard_rejection_reason", reason)
  end

  defp realtime_scorecard(clip) do
    Enum.reduce(realtime_scorecard_fields(), %{}, fn {field, _camel_field}, acc ->
      case Map.get(clip, field) do
        value when is_number(value) -> Map.put(acc, String.to_atom(field), value)
        _ -> acc
      end
    end)
  end

  defp realtime_scorecard_complete?(scorecard) do
    Enum.all?(realtime_scorecard_fields(), fn {field, _camel_field} ->
      Map.has_key?(scorecard, String.to_atom(field))
    end)
  end

  defp realtime_scorecard_fields do
    [
      {"hook_score", "hookScore"},
      {"payoff_score", "payoffScore"},
      {"emotion_score", "emotionScore"},
      {"shareability_score", "shareabilityScore"},
      {"density_score", "densityScore"},
      {"signal_score", "signalScore"},
      {"boundary_score", "boundaryScore"}
    ]
  end

  defp clamp_score(value) do
    value
    |> number_or_default(0)
    |> max(0)
    |> min(100)
  end

  defp format_realtime_timing_summary(stats, segments) do
    word_count = number_or_default(Map.get(stats, "wordCount") || Map.get(stats, "word_count"), 0)

    density =
      number_or_default(Map.get(stats, "speechDensity") || Map.get(stats, "speech_density"), 0)

    first_speech =
      case Map.get(stats, "firstSpeechTime") || Map.get(stats, "first_speech_time") do
        nil -> "n/a"
        value -> "#{Float.round(number_or_default(value, 0), 2)}s"
      end

    last_speech =
      case Map.get(stats, "lastSpeechTime") || Map.get(stats, "last_speech_time") do
        nil -> "n/a"
        value -> "#{Float.round(number_or_default(value, 0), 2)}s"
      end

    """
    REALTIME TIMING SUMMARY:
    - Timed transcript segments available: #{if is_list(segments), do: length(segments), else: 0}
    - First spoken word at: #{first_speech}  (use as start_time floor)
    - Last spoken word at: #{last_speech}    (use as end_time ceiling)
    - Rolling word count: #{round(word_count)}
    - Rolling speech density: #{Float.round(density, 2)} words/sec
    - Leading silence: #{Float.round(number_or_default(Map.get(stats, "leadingSilence") || Map.get(stats, "leading_silence"), 0), 1)}s
    - Trailing silence: #{Float.round(number_or_default(Map.get(stats, "trailingSilence") || Map.get(stats, "trailing_silence"), 0), 1)}s
    - Longest internal gap: #{Float.round(number_or_default(Map.get(stats, "longestGap") || Map.get(stats, "longest_gap"), 0), 1)}s
    """
    |> String.trim()
  end

  # Format the per-segment Whisper transcription as a numbered list with absolute
  # timestamps so the LLM can anchor start_time / end_time on actual word boundaries
  # instead of copying the rolling-window edges.
  defp format_realtime_segment_timeline(segments) when is_list(segments) and segments != [] do
    lines =
      segments
      |> Enum.with_index(1)
      |> Enum.map(fn {segment, idx} ->
        seg_start = number_or_default(Map.get(segment, "start"), 0)
        seg_end = number_or_default(Map.get(segment, "end"), seg_start)
        text = Map.get(segment, "text", "") |> to_string() |> String.trim()
        words = Map.get(segment, "words", [])

        first_word_ts =
          case words do
            [first | _] when is_map(first) ->
              first_start = number_or_default(Map.get(first, "start"), seg_start)
              "first_word=#{Float.round(first_start, 2)}s"

            _ ->
              "first_word=#{Float.round(seg_start, 2)}s"
          end

        last_word_ts =
          case Enum.reverse(words) do
            [last | _] when is_map(last) ->
              last_end = number_or_default(Map.get(last, "end"), seg_end)
              "last_word=#{Float.round(last_end, 2)}s"

            _ ->
              "last_word=#{Float.round(seg_end, 2)}s"
          end

        "##{idx} [#{Float.round(seg_start, 2)}s - #{Float.round(seg_end, 2)}s | #{first_word_ts}, #{last_word_ts}] #{text}"
      end)

    """
    PER-SEGMENT TIMELINE (absolute stream seconds — use these to set start_time / end_time):
    #{Enum.join(lines, "\n")}
    """
    |> String.trim()
  end

  defp format_realtime_segment_timeline(_segments),
    do:
      "PER-SEGMENT TIMELINE: (no timed segments available — DO NOT guess timestamps; if no usable timing, return pending_clip: null)"

  defp trim_realtime_clip_boundaries(clip, stats) do
    clip = Map.put(clip, "start_time", number_or_default(Map.get(clip, "start_time"), 0))
    clip = Map.put(clip, "end_time", number_or_default(Map.get(clip, "end_time"), 0))
    reasons = []

    {clip, reasons} =
      if stats.first_speech_time != nil and stats.leading_silence > 3 do
        {
          Map.put(
            clip,
            "start_time",
            max(Map.get(clip, "start_time"), stats.first_speech_time - 0.75)
          ),
          ["trimmed_leading_silence" | reasons]
        }
      else
        {clip, reasons}
      end

    if stats.last_speech_time != nil and stats.trailing_silence > 5 do
      {
        Map.put(clip, "end_time", min(Map.get(clip, "end_time"), stats.last_speech_time + 2.0)),
        ["trimmed_trailing_silence" | reasons]
      }
    else
      {clip, reasons}
    end
  end

  defp maybe_append_realtime_gate_reason(clip, []), do: clip

  defp maybe_append_realtime_gate_reason(clip, reasons) do
    existing_reason =
      Map.get(clip, "detection_reason") || Map.get(clip, "reason") || ""

    Map.put(
      clip,
      "detection_reason",
      String.trim("#{existing_reason} | Quality gates: #{Enum.join(Enum.reverse(reasons), ", ")}")
    )
  end

  defp maybe_append_realtime_scorecard_reason(clip) do
    scorecard = realtime_scorecard(clip)

    if realtime_scorecard_complete?(scorecard) do
      existing_reason =
        Map.get(clip, "detection_reason") || Map.get(clip, "reason") || ""

      scorecard_summary =
        "Scorecard: hook=#{round(scorecard[:hook_score])}, payoff=#{round(scorecard[:payoff_score])}, emotion=#{round(scorecard[:emotion_score])}, share=#{round(scorecard[:shareability_score])}, density=#{round(scorecard[:density_score])}, signal=#{round(scorecard[:signal_score])}, boundary=#{round(scorecard[:boundary_score])}"

      clip
      |> Map.put("detection_reason", String.trim("#{existing_reason} | #{scorecard_summary}"))
      |> strip_realtime_private_fields()
    else
      strip_realtime_private_fields(clip)
    end
  end

  defp strip_realtime_private_fields(clip) do
    clip
    |> Map.delete("_realtime_scorecard_rejected")
    |> Map.delete("_realtime_scorecard_rejection_reason")
  end

  defp realtime_range_stats(segments, fallback_text, range_start, range_end)
       when is_list(segments) do
    duration = max(range_end - range_start, 0.0)

    events =
      segments
      |> Enum.flat_map(&realtime_speech_events(&1, range_start, range_end))
      |> Enum.sort_by(& &1.start)

    if events == [] do
      fallback_word_count = if segments == [], do: realtime_word_count(fallback_text), else: 0

      %{
        duration: duration,
        word_count: fallback_word_count,
        spoken_duration: duration,
        speech_density: if(duration > 0, do: fallback_word_count / duration, else: 0.0),
        first_speech_time: nil,
        last_speech_time: nil,
        leading_silence: 0.0,
        trailing_silence: 0.0,
        longest_gap: 0.0
      }
    else
      word_count = Enum.reduce(events, 0, &(&1.words + &2))
      first_speech_time = List.first(events).start
      last_speech_time = List.last(events).end
      spoken_duration = Enum.reduce(events, 0.0, &(max(&1.end - &1.start, 0.0) + &2))
      longest_gap = realtime_longest_gap(events)

      %{
        duration: duration,
        word_count: word_count,
        spoken_duration: spoken_duration,
        speech_density: if(duration > 0, do: word_count / duration, else: 0.0),
        first_speech_time: first_speech_time,
        last_speech_time: last_speech_time,
        leading_silence: max(first_speech_time - range_start, 0.0),
        trailing_silence: max(range_end - last_speech_time, 0.0),
        longest_gap: longest_gap
      }
    end
  end

  defp realtime_range_stats(_segments, fallback_text, range_start, range_end) do
    duration = max(range_end - range_start, 0.0)
    word_count = realtime_word_count(fallback_text)

    %{
      duration: duration,
      word_count: word_count,
      spoken_duration: duration,
      speech_density: if(duration > 0, do: word_count / duration, else: 0.0),
      first_speech_time: nil,
      last_speech_time: nil,
      leading_silence: 0.0,
      trailing_silence: 0.0,
      longest_gap: 0.0
    }
  end

  defp realtime_segments_cover_range?(segments, range_start, range_end)
       when is_list(segments) and segments != [] do
    segment_bounds =
      segments
      |> Enum.filter(&is_map/1)
      |> Enum.map(fn segment ->
        start_time = number_or_default(Map.get(segment, "start"), 0)
        end_time = number_or_default(Map.get(segment, "end"), start_time)
        {start_time, end_time}
      end)

    case segment_bounds do
      [] ->
        false

      bounds ->
        earliest_start =
          bounds
          |> Enum.map(fn {start_time, _end_time} -> start_time end)
          |> Enum.min()

        latest_end =
          bounds
          |> Enum.map(fn {_start_time, end_time} -> end_time end)
          |> Enum.max()

        # The client sends only the active 30s window. A pending clip can span
        # previous windows, so server-side quality checks are only meaningful
        # when this request's timed segments cover the entire clip range.
        range_start >= earliest_start - 0.75 and range_end <= latest_end + 0.75
    end
  end

  defp realtime_segments_cover_range?(_segments, _range_start, _range_end), do: false

  defp realtime_speech_events(segment, range_start, range_end) when is_map(segment) do
    start_time = number_or_default(Map.get(segment, "start"), 0)
    end_time = number_or_default(Map.get(segment, "end"), start_time)
    words = Map.get(segment, "words", [])

    cond do
      end_time < range_start or start_time > range_end ->
        []

      is_list(words) and words != [] ->
        words
        |> Enum.filter(&valid_realtime_word?(&1, range_start, range_end))
        |> Enum.map(fn word ->
          %{
            start: max(number_or_default(Map.get(word, "start"), range_start), range_start),
            end: min(number_or_default(Map.get(word, "end"), range_end), range_end),
            words: 1
          }
        end)

      true ->
        overlap_start = max(start_time, range_start)
        overlap_end = min(end_time, range_end)
        word_count = realtime_word_count(Map.get(segment, "text", ""))

        if overlap_end > overlap_start and word_count > 0 do
          [%{start: overlap_start, end: overlap_end, words: word_count}]
        else
          []
        end
    end
  end

  defp realtime_speech_events(_segment, _range_start, _range_end), do: []

  defp valid_realtime_word?(word, range_start, range_end) when is_map(word) do
    word_start = number_or_default(Map.get(word, "start"), -1)
    word_end = number_or_default(Map.get(word, "end"), -1)

    is_binary(Map.get(word, "word")) and String.trim(Map.get(word, "word")) != "" and
      word_end >= range_start and word_start <= range_end
  end

  defp valid_realtime_word?(_word, _range_start, _range_end), do: false

  defp realtime_longest_gap([_event]), do: 0.0

  defp realtime_longest_gap(events) do
    events
    |> Enum.chunk_every(2, 1, :discard)
    |> Enum.reduce(0.0, fn [previous, current], longest ->
      max(longest, current.start - previous.end)
    end)
  end

  defp realtime_word_count(text) when is_binary(text) do
    text
    |> String.replace(~r/[^[:alnum:]\s']/u, " ")
    |> String.split(~r/\s+/, trim: true)
    |> Enum.count(&(String.length(&1) > 1))
  end

  defp realtime_word_count(_), do: 0

  defp format_realtime_reach_context(reach_settings) do
    note =
      case reach_settings.tier do
        :top_tier ->
          "This is a TOP-TIER VIRAL CREATOR. Their average moments outperform peak moments from unknown streamers — be more willing to flag mid-strength hooks as clip-worthy."

        :famous ->
          "This is a FAMOUS CREATOR known for viral content. Loyal fanbase amplifies even average moments. Lower the bar slightly for hook strength."

        :established ->
          "This is an ESTABLISHED CREATOR with a meaningful audience. Solid moments are worth saving."

        :niche ->
          "Niche creator. Use standard thresholds."

        _ ->
          "Unknown creator. Use standard thresholds — only save genuinely viral moments."
      end

    """
    STREAMER REACH
    --------------
    Tier: #{reach_settings.tier_label}#{if reach_settings.matched_name, do: " (matched: #{reach_settings.matched_name})", else: ""}
    Auto-save virality threshold for this streamer: #{reach_settings.virality_threshold}
    Note: #{note}
    """
    |> String.trim()
  end

  defp maybe_add_reason(reasons, true, reason), do: [reason | reasons]
  defp maybe_add_reason(reasons, false, _reason), do: reasons

  defp number_or_default(value, _default) when is_integer(value), do: value * 1.0
  defp number_or_default(value, _default) when is_float(value), do: value

  defp number_or_default(value, default) when is_binary(value) do
    case Float.parse(value) do
      {number, _} -> number
      :error -> default
    end
  end

  defp number_or_default(_value, default), do: default

  # Helper functions for converting old clip format to new pending_clip format
  defp get_clip_start_time(clip, transcript_start) do
    # Old format had relative start_time, convert to absolute
    case Map.get(clip, "segments") do
      [first_segment | _] -> Map.get(first_segment, "start_time", transcript_start)
      _ -> Map.get(clip, "start_time", transcript_start)
    end
  end

  defp get_clip_end_time(clip, transcript_start, transcript_end) do
    # Old format had duration, calculate end_time
    case Map.get(clip, "segments") do
      segments when is_list(segments) and length(segments) > 0 ->
        last_segment = List.last(segments)
        Map.get(last_segment, "end_time", transcript_end)

      _ ->
        start_time = get_clip_start_time(clip, transcript_start)
        duration = Map.get(clip, "total_duration") || Map.get(clip, "duration", 30)
        start_time + duration
    end
  end

  # Calculate time overlap ratio between two clips
  # Returns a value between 0.0 (no overlap) and 1.0 (complete overlap)
  defp calculate_time_overlap(existing_clip, new_clip) do
    existing_start = Map.get(existing_clip, "start_time", 0)
    existing_end = Map.get(existing_clip, "end_time", 0)
    new_start = Map.get(new_clip, "start_time", 0)
    new_end = Map.get(new_clip, "end_time", 0)

    # Calculate overlap
    overlap_start = max(existing_start, new_start)
    overlap_end = min(existing_end, new_end)
    overlap_duration = max(0, overlap_end - overlap_start)

    # Calculate the smaller clip's duration (use smaller to be more lenient)
    existing_duration = max(1, existing_end - existing_start)
    new_duration = max(1, new_end - new_start)
    smaller_duration = min(existing_duration, new_duration)

    # Return overlap as ratio of smaller clip
    overlap_duration / smaller_duration
  end

  # Calculate word-based similarity between two strings
  # Returns a value between 0.0 (no similarity) and 1.0 (identical)
  defp calculate_word_similarity(str1, str2) when is_binary(str1) and is_binary(str2) do
    words1 = str1 |> String.downcase() |> String.split(~r/\s+/, trim: true) |> MapSet.new()
    words2 = str2 |> String.downcase() |> String.split(~r/\s+/, trim: true) |> MapSet.new()

    if MapSet.size(words1) == 0 or MapSet.size(words2) == 0 do
      0.0
    else
      intersection = MapSet.intersection(words1, words2) |> MapSet.size()
      union = MapSet.union(words1, words2) |> MapSet.size()
      intersection / union
    end
  end

  defp calculate_word_similarity(_, _), do: 0.0

  # Determine if two clips should be MERGED (extended) vs saved separately
  # Returns {:merge, reason} if clips should be merged, {:different, reason} if truly different
  defp should_merge_clips?(existing_clip, new_clip)
       when is_map(existing_clip) and is_map(new_clip) do
    # Check title similarity
    existing_title = Map.get(existing_clip, "title", "") || ""
    new_title = Map.get(new_clip, "title", "") || ""
    title_similarity = calculate_word_similarity(existing_title, new_title)

    # Check context summary similarity
    existing_summary = Map.get(existing_clip, "context_summary", "") || ""
    new_summary = Map.get(new_clip, "context_summary", "") || ""
    context_similarity = calculate_word_similarity(existing_summary, new_summary)

    # Calculate time overlap
    time_overlap = calculate_time_overlap(existing_clip, new_clip)

    Logger.info(
      "[ClipsController] Merge check: time_overlap=#{Float.round(time_overlap, 2)}, context_sim=#{Float.round(context_similarity, 2)}, title_sim=#{Float.round(title_similarity, 2)}"
    )

    # MERGE if:
    # 1. Very high title similarity (>70%) - clearly same moment
    # 2. OR moderate title similarity (>30%) WITH significant time overlap (>40%) - related content, extend it
    # 3. OR any title similarity (>20%) WITH very high time overlap (>50%) - clearly same time period
    # 4. OR high context similarity (>50%) WITH any overlap - same broader topic
    cond do
      title_similarity > 0.7 ->
        {:merge, "high title similarity (#{Float.round(title_similarity, 2)})"}

      title_similarity > 0.3 and time_overlap > 0.4 ->
        {:merge,
         "moderate title similarity (#{Float.round(title_similarity, 2)}) with significant overlap (#{Float.round(time_overlap, 2)})"}

      title_similarity > 0.2 and time_overlap > 0.5 ->
        {:merge,
         "some title similarity (#{Float.round(title_similarity, 2)}) with very high overlap (#{Float.round(time_overlap, 2)})"}

      context_similarity > 0.5 and time_overlap > 0.1 ->
        {:merge, "context similarity (#{Float.round(context_similarity, 2)}) with overlap"}

      true ->
        {:different,
         "low similarity (title=#{Float.round(title_similarity, 2)}, context=#{Float.round(context_similarity, 2)}, overlap=#{Float.round(time_overlap, 2)})"}
    end
  end

  defp should_merge_clips?(_, _), do: {:different, "invalid clips"}

  # Merge two clips that represent the same context
  # Keeps earliest start_time, latest end_time, and best metadata
  defp merge_pending_clips(existing_clip, new_clip) do
    existing_start = Map.get(existing_clip, "start_time", 0)
    existing_end = Map.get(existing_clip, "end_time", 0)
    new_start = Map.get(new_clip, "start_time", 0)
    new_end = Map.get(new_clip, "end_time", 0)

    existing_score = Map.get(existing_clip, "virality_score", 0)
    new_score = Map.get(new_clip, "virality_score", 0)

    # Use metadata from whichever has higher virality score
    base_clip = if new_score > existing_score, do: new_clip, else: existing_clip

    %{
      "title" => Map.get(base_clip, "title"),
      "description" => Map.get(base_clip, "description"),
      "start_time" => min(existing_start, new_start),
      "end_time" => max(existing_end, new_end),
      "virality_score" => max(existing_score, new_score),
      "detection_reason" => Map.get(base_clip, "detection_reason"),
      "context_summary" => Map.get(base_clip, "context_summary")
    }
  end

  # Check if AI clip detection is allowed for a user
  # Returns :ok if allowed, or {:error, message} if blocked
  defp check_ai_allowed(user_id) do
    alias ClippsterServer.Accounts
    alias ClippsterServer.Organizations

    case Accounts.get_user(user_id) do
      nil ->
        {:error, "User not found"}

      user ->
        # Check if user was created by an organization
        case user.created_by_organization_id do
          nil ->
            # User was not created by an org, AI is allowed
            :ok

          org_id ->
            # User was created by an org, check org settings
            case Organizations.get_organization(org_id) do
              nil ->
                # Org doesn't exist anymore, allow AI
                :ok

              organization ->
                # Check if allow_ai is explicitly set to false
                settings = organization.settings || %{}
                allow_ai = Map.get(settings, "allow_ai", true)

                if allow_ai == false do
                  {:error, "AI clip detection has been disabled by your organization"}
                else
                  :ok
                end
            end
        end
    end
  end
end
