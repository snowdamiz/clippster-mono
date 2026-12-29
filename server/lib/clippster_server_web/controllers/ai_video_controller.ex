defmodule ClippsterServerWeb.AIVideoController do
  @moduledoc """
  AI video editor API: projects, optional example analysis, clip labelling, the free planning
  chat, and the paid agent runs that the desktop client drives turn by turn.
  """

  use ClippsterServerWeb, :controller
  import Ecto.Query, warn: false

  require Logger
  alias ClippsterServer.{Repo, Credits.ProcessingJob}
  alias ClippsterServer.AI.VideoSession

  alias ClippsterServer.AI.{
    EditorAccess,
    VideoAgent,
    VideoBlueprint,
    VideoGenerationPolicy,
    VideoLabeler,
    VideoPlanner,
    VideoRun,
    VideoRuns,
    VideoSessions
  }

  plug :require_video_editor_access

  @media_item_keys ~w(id name kind path duration width height hasAudio contentHash generated)
  @media_kinds ~w(video photo audio)
  @max_media_items 60
  @max_document_bytes 1_000_000
  @max_composition_bytes 2_000_000
  @composition_path ~r/\Acompositions\/[A-Za-z0-9_-]{1,64}\.html\z/
  @reference_keys ~w(path displayName sourceUrl sourceType duration width height fps)
  @max_plan_message_chars 2_000

  # -- Projects ----------------------------------------------------------------

  def policy(conn, _params) do
    json(conn, %{
      credits: %{
        generate: VideoGenerationPolicy.credit_cost("generate"),
        revise: VideoGenerationPolicy.credit_cost("revise"),
        reference: VideoGenerationPolicy.credit_cost("reference")
      },
      max_output_seconds: VideoGenerationPolicy.max_output_seconds(),
      max_label_calls: VideoGenerationPolicy.max_label_calls(),
      max_reference_chunks: VideoGenerationPolicy.max_reference_chunks()
    })
  end

  def index(conn, _params) do
    sessions = VideoSessions.list_user_sessions(user_id(conn), limit: 30)

    json(conn, %{
      sessions:
        Enum.map(sessions, fn session ->
          Map.take(session, [:id, :name, :status, :thumbnail_url, :inserted_at, :updated_at])
        end)
    })
  end

  def create(conn, params) do
    with {:ok, attrs} <- session_attrs(params),
         :ok <- valid_creator_profile(user_id(conn), attrs),
         {:ok, session} <- create_session_with_entitlement(user_id(conn), params, attrs) do
      json(conn, serialize_session(VideoSessions.with_messages(session)))
    else
      error -> render_error(conn, error)
    end
  end

  defp create_session_with_entitlement(user_id, %{"creator_skill_job_id" => job_id}, attrs)
       when is_integer(job_id) and job_id > 0 do
    Repo.transaction(fn ->
      job = Repo.one(from j in ProcessingJob, where: j.id == ^job_id and j.user_id == ^user_id, lock: "FOR UPDATE")
      count = if job, do: Repo.aggregate(from(s in VideoSession, where: s.creator_skill_job_id == ^job_id), :count, :id), else: 0
      limit = get_in(job && job.result_data, ["clip_count"])

      if job && job.job_type == "clip_detection_creator_skill" && job.status == "completed" &&
           attrs[:playbook_enabled] == true && is_integer(limit) && count < limit do
        case VideoSessions.create_session(user_id, Map.merge(attrs, %{creator_skill_job_id: job_id, creator_skill_prepaid: true})) do
          {:ok, session} -> session
          {:error, changeset} -> Repo.rollback(changeset)
        end
      else
        Repo.rollback({:error, "This detection job has no available Clippster Skill edits."})
      end
    end)
    |> case do
      {:ok, session} -> {:ok, session}
      {:error, {:error, message}} -> {:error, message}
      {:error, other} -> {:error, other}
    end
  end

  defp create_session_with_entitlement(_user_id, %{"creator_skill_job_id" => _}, _attrs),
    do: {:error, "Invalid Clippster Skill detection job."}

  defp create_session_with_entitlement(user_id, _params, attrs), do: VideoSessions.create_session(user_id, attrs)

  def show(conn, %{"id" => id}) do
    with {:ok, session} <- fetch_video_session(conn, id) do
      VideoRuns.expire_stale_runs(session.id)
      session = reset_status_if_idle(session)
      json(conn, serialize_session(VideoSessions.with_messages(session)))
    end
    |> respond(conn)
  end

  def update(conn, %{"id" => id} = params) do
    with {:ok, session} <- fetch_video_session(conn, id),
         {:ok, attrs} <- session_attrs(params),
         :ok <- valid_creator_profile(user_id(conn), attrs),
         :ok <- ensure_no_run_for_edit(session, attrs),
         {:ok, session} <-
           VideoSessions.update_session(session, forget_replaced_example(session, attrs)) do
      json(conn, serialize_session(VideoSessions.with_messages(session)))
    end
    |> respond(conn)
  end

  def delete(conn, %{"id" => id}) do
    with {:ok, session} <- fetch_video_session(conn, id),
         {:ok, _} <- VideoSessions.delete_session(session) do
      json(conn, %{ok: true})
    end
    |> respond(conn)
  end

  # -- Example analysis ----------------------------------------------------------

  def start_reference(conn, %{"id" => id}) do
    with {:ok, session} <- fetch_video_session(conn, id),
         {:ok, run} <- VideoRuns.start_reference_run(user_id(conn), session),
         {:ok, _} <-
           VideoSessions.update_session(session, %{
             reference_labels: %{},
             reference_blueprint: nil
           }) do
      json(conn, %{run_id: run.id})
    end
    |> respond(conn)
  end

  def reference_chunk(conn, %{
        "id" => id,
        "run_id" => run_id,
        "chunk_index" => chunk_index,
        "video" => video,
        "shots" => shots
      })
      when is_integer(chunk_index) and is_list(shots) do
    with {:ok, session} <- fetch_video_session(conn, id),
         {:ok, run} <- fetch_run(conn, run_id, "reference", session.id),
         :ok <- VideoRuns.reserve_label_call(run, VideoGenerationPolicy.max_reference_chunks()),
         {:ok, labels} <- VideoLabeler.label_reference_chunk(run, video, shots) do
      :ok = VideoSessions.put_reference_labels(session, chunk_index, labels)
      json(conn, %{labels: labels})
    end
    |> respond(conn)
  end

  def reference_chunk(conn, _params), do: render_error(conn, {:error, "Missing chunk fields."})

  def finish_reference(
        conn,
        %{"id" => id, "run_id" => run_id, "measurement" => %{"shots" => [_ | _]} = measurement} =
          params
      ) do
    with {:ok, session} <- fetch_video_session(conn, id),
         {:ok, run} <- fetch_run(conn, run_id, "reference", session.id) do
      blueprint = VideoBlueprint.build(measurement, session.reference_labels, params["beats"])

      with {:ok, summary} <- VideoLabeler.summarize_reference(run, blueprint),
           blueprint = Map.merge(blueprint, summary),
           {:ok, _} <- VideoRuns.charge_reference_run(run),
           {:ok, session} <-
             VideoSessions.update_session(session, %{reference_blueprint: blueprint}) do
        json(conn, %{blueprint: session.reference_blueprint})
      else
        error ->
          VideoRuns.fail(run, inspect(error))
          error
      end
    end
    |> respond(conn)
  end

  def finish_reference(conn, _params),
    do: render_error(conn, {:error, "The example measurement has no shots."})

  # -- Clips and planning ------------------------------------------------------------

  # Label one chunk of the user's footage, paid by the running build or, before one, the free planning run.
  def label_source(
        conn,
        %{
          "id" => id,
          "content_hash" => hash,
          "chunk_key" => chunk_key,
          "chunk_start" => chunk_start,
          "kind" => kind,
          "media" => media,
          "segments" => segments
        }
      )
      when is_binary(hash) and is_binary(chunk_key) and is_number(chunk_start) and
             is_list(segments) do
    with {:ok, session} <- fetch_video_session(conn, id),
         {:ok, run} <- label_run(conn, session),
         :ok <- VideoRuns.reserve_label_call(run, VideoGenerationPolicy.max_label_calls()),
         {:ok, labelled} <- VideoLabeler.label_source(run, kind, media, segments, chunk_start) do
      :ok = VideoSessions.put_source_labels(session, hash, chunk_key, %{"segments" => labelled})
      json(conn, %{segments: labelled})
    end
    |> respond(conn)
  end

  def label_source(conn, _params),
    do: render_error(conn, {:error, "Missing source label fields."})

  # One message in the free planning chat: the AI's reply, with the updated plan when it changed.
  def plan(conn, %{"id" => id, "message" => message}) when is_binary(message) do
    message = String.trim(message)

    with {:ok, session} <- fetch_video_session(conn, id),
         :ok <- ensure_can_plan(session, message),
         {:ok, run} <- VideoRuns.open_plan_run(user_id(conn), session),
         session = VideoSessions.with_messages(session),
         {:ok, reply} <- planner_reply(run, session, message) do
      phase = %{"phase" => VideoPlanner.phase()}
      {:ok, _} = VideoSessions.create_message(session.id, "user", message, phase)

      {:ok, _} =
        VideoSessions.create_message(
          session.id,
          "assistant",
          reply.message,
          if(reply.plan, do: Map.put(phase, "plan", reply.plan), else: phase)
        )

      {:ok, session} = apply_plan_shape(session, reply.plan)
      json(conn, serialize_session(VideoSessions.with_messages(session)))
    end
    |> respond(conn)
  end

  def plan(conn, _params), do: render_error(conn, {:error, "Write a message."})

  # -- Agent runs ------------------------------------------------------------------

  def start_run(conn, %{"id" => id, "kind" => kind, "request" => request} = params)
      when kind in ~w(generate revise) and is_binary(request) do
    request = String.trim(request)
    max_credits = Map.get(params, "max_credits")

    with :ok <- validate_max_credits(max_credits),
         {:ok, session} <- fetch_video_session(conn, id),
         :ok <- ensure_can_run(session, kind, request),
         {:ok, run} <- VideoRuns.start_agent_run(user_id(conn), session, kind, request, max_credits) do
      if kind == "generate", do: :ok = VideoRuns.close_plan_run(session.id)
      {:ok, _} = VideoSessions.create_message(session.id, "user", request, %{"run_id" => run.id})
      {:ok, _} = VideoSessions.update_session(session, %{status: "working"})
      json(conn, %{run: serialize_run(run)})
    end
    |> respond(conn)
  end

  def start_run(conn, _params),
    do: render_error(conn, {:error, "Choose generate or revise and include a request."})

  defp validate_max_credits(nil), do: :ok
  defp validate_max_credits(value) when is_integer(value) and value >= 0, do: :ok
  defp validate_max_credits(_), do: {:error, "Confirm a valid maximum credit cost."}

  def turn(conn, %{"run_id" => run_id} = params) do
    with {:ok, run} <- fetch_agent_run(conn, run_id),
         {:ok, session} <- fetch_video_session(conn, run.session_id) do
      session = VideoSessions.with_messages(session)
      input = %{brief: params["brief"], results: params["results"]}

      case VideoAgent.turn(run, session, input) do
        {:tools, calls, text, _run} ->
          json(conn, %{
            type: "tools",
            calls: calls,
            text: text,
            research_fetches: research_fetches(run, conn)
          })

        {:finish, message, _run} ->
          json(conn, %{
            type: "finish",
            message: message,
            research_fetches: research_fetches(run, conn)
          })

        {:limit, _run} ->
          json(conn, %{type: "limit", research_fetches: research_fetches(run, conn)})

        {:error, :invalid, reason} ->
          {:error, reason}

        {:error, reason} ->
          {:error, :bad_gateway, reason}
      end
    end
    |> respond(conn)
  end

  defp research_fetches(run, conn) do
    VideoRuns.get_user_run(run.id, user_id(conn)).research_fetches
  end

  def complete_run(
        conn,
        %{
          "run_id" => run_id,
          "document" => document,
          "composition_files" => files
        } = params
      ) do
    # A run may add media (music it composed); the client sends the project's media with the edit.
    finished =
      Map.merge(
        %{"document" => document, "composition_files" => files},
        Map.take(params, ["media_items"])
      )

    with {:ok, run} <- fetch_agent_run(conn, run_id),
         {:ok, session} <- fetch_video_session(conn, run.session_id),
         {:ok, attrs} <- session_attrs(finished) do
      unchanged? =
        attrs.document == session.document and
          attrs.composition_files == session.composition_files

      refund? = run.kind == "revise" and unchanged?
      message = (run.finish || %{})["message"] || default_finish_message(run.kind, refund?)

      {:ok, session} = VideoSessions.update_session(session, Map.put(attrs, :status, "ready"))

      {:ok, _} =
        VideoSessions.create_message(session.id, "assistant", message, %{
          "run_id" => run.id,
          "refunded" => refund?
        })

      {:ok, run} = VideoRuns.complete(run, refund?)

      json(conn, %{
        run: serialize_run(run),
        session: serialize_session(VideoSessions.with_messages(session))
      })
    end
    |> respond(conn)
  end

  def complete_run(conn, _params),
    do: render_error(conn, {:error, "The finished edit is missing."})

  def fail_run(conn, %{"run_id" => run_id} = params) do
    with {:ok, run} <- fetch_user_run(conn, run_id) do
      reason = params["reason"] |> to_string() |> String.slice(0, 500)
      {:ok, run} = VideoRuns.fail(run, if(reason == "", do: "Cancelled", else: reason))

      if run.session_id && run.kind != "reference" do
        run.session_id |> VideoSessions.get_session!() |> reset_status_if_idle()
      end

      json(conn, %{run: serialize_run(run)})
    end
    |> respond(conn)
  end

  # -- Helpers ---------------------------------------------------------------------

  defp require_video_editor_access(conn, _opts) do
    if EditorAccess.can_access_video_editor?(conn.assigns.current_user) do
      conn
    else
      conn
      |> put_status(:forbidden)
      |> json(%{error: "AI Video requires an active paid plan."})
      |> halt()
    end
  end

  defp user_id(conn), do: conn.assigns.current_user.id

  defp fetch_video_session(conn, id) do
    case VideoSessions.get_user_session(id, user_id(conn)) do
      nil -> {:error, :not_found}
      session -> {:ok, session}
    end
  end

  defp fetch_user_run(conn, run_id) do
    case VideoRuns.get_user_run(run_id, user_id(conn)) do
      nil -> {:error, :not_found}
      run -> {:ok, run}
    end
  end

  defp fetch_run(conn, run_id, kind, session_id) do
    case fetch_user_run(conn, run_id) do
      {:ok, %VideoRun{kind: ^kind, session_id: ^session_id, status: "running"} = run} ->
        {:ok, run}

      {:ok, %VideoRun{status: "running"}} ->
        {:error, :not_found}

      {:ok, %VideoRun{error: error}} ->
        {:error, :conflict, error || "This run has already ended."}

      error ->
        error
    end
  end

  defp fetch_agent_run(conn, run_id) do
    case fetch_user_run(conn, run_id) do
      {:ok, %VideoRun{kind: kind, status: "running"} = run} when kind in ~w(generate revise) ->
        {:ok, run}

      {:ok, %VideoRun{kind: "reference"}} ->
        {:error, :not_found}

      {:ok, %VideoRun{error: error}} ->
        {:error, :conflict, error || "This run has already ended."}

      error ->
        error
    end
  end

  defp label_run(conn, session) do
    case VideoRuns.running_agent_run(session.id) do
      %VideoRun{kind: "generate"} = run -> {:ok, run}
      %VideoRun{} -> {:error, :run_in_progress}
      nil -> VideoRuns.open_plan_run(user_id(conn), session)
    end
  end

  defp ensure_can_plan(session, message) do
    cond do
      message == "" ->
        {:error, "Write a message."}

      String.length(message) > @max_plan_message_chars ->
        {:error, "Keep messages under #{@max_plan_message_chars} characters."}

      VideoRuns.running_agent_run(session.id) ->
        {:error, :run_in_progress}

      session.reference && is_nil(session.reference_blueprint) ->
        {:error, "The example video hasn't been analyzed yet."}

      true ->
        :ok
    end
  end

  defp planner_reply(run, session, message) do
    case VideoPlanner.reply(run, session, message) do
      {:ok, reply} -> {:ok, reply}
      {:error, :invalid, reason} -> {:error, reason}
      {:error, reason} -> {:error, :bad_gateway, reason}
    end
  end

  # Without an example, the plan decides the shape (for example 9:16 once the user says TikTok).
  defp apply_plan_shape(%{reference: nil, aspect_ratio: current} = session, %{"aspect" => aspect})
       when aspect != current,
       do: VideoSessions.update_session(session, %{aspect_ratio: aspect})

  defp apply_plan_shape(session, _plan), do: {:ok, session}

  defp ensure_can_run(_session, _kind, ""), do: {:error, "Describe what you want."}

  # The example and media are optional; a description alone makes a motion graphics video.
  defp ensure_can_run(session, "generate", _request) do
    if session.reference && is_nil(session.reference_blueprint),
      do: {:error, "The example video hasn't been analyzed yet."},
      else: :ok
  end

  defp ensure_can_run(session, "revise", _request) do
    if is_map(session.document),
      do: :ok,
      else: {:error, "There's no video to change yet. Press Go first."}
  end

  defp ensure_no_run_for_edit(session, attrs) do
    editing? =
      Map.has_key?(attrs, :production) or Map.has_key?(attrs, :document) or Map.has_key?(attrs, :composition_files) or
        Map.has_key?(attrs, :media_items)

    if editing? and VideoRuns.running_agent_run(session.id),
      do: {:error, :conflict, "Wait for the AI to finish before editing."},
      else: :ok
  end

  defp reset_status_if_idle(%{status: "working"} = session) do
    if VideoRuns.running_agent_run(session.id) do
      session
    else
      {:ok, session} =
        VideoSessions.update_session(session, %{
          status: if(session.document, do: "ready", else: "draft")
        })

      session
    end
  end

  defp reset_status_if_idle(session), do: session

  # What the AI learned from an example belongs to that example; a removed or replaced one takes it along.
  defp forget_replaced_example(session, %{reference: reference} = attrs)
       when reference != session.reference,
       do: Map.merge(attrs, %{reference_blueprint: nil, reference_labels: %{}})

  defp forget_replaced_example(_session, attrs), do: attrs

  defp session_attrs(params) do
    Enum.reduce_while(
      ~w(name aspect_ratio motion_graphics production compose_music playbook_enabled creator_profile_id media_items reference speech_index document composition_files),
      {:ok, %{}},
      fn key, {:ok, acc} ->
        if Map.has_key?(params, key) do
          case cast_attr(key, params[key]) do
            {:ok, value} -> {:cont, {:ok, Map.put(acc, String.to_existing_atom(key), value)}}
            {:error, _} = error -> {:halt, error}
          end
        else
          {:cont, {:ok, acc}}
        end
      end
    )
  end

  defp valid_creator_profile(_user_id, %{creator_profile_id: nil}), do: :ok

  defp valid_creator_profile(user_id, %{creator_profile_id: id}) do
    if ClippsterServer.UserBranding.get_user_creator_profile(user_id, id),
      do: :ok,
      else: {:error, "Creator profile not found."}
  end

  defp valid_creator_profile(_user_id, _attrs), do: :ok

  defp cast_attr(key, value)
       when key in ~w(name aspect_ratio) and (is_binary(value) or is_nil(value)), do: {:ok, value}

  defp cast_attr("production", value), do: ClippsterServer.AI.VideoDirection.validate(value)
  defp cast_attr("motion_graphics", value) when value in ~w(none light full), do: {:ok, value}
  defp cast_attr("playbook_enabled", value) when is_boolean(value), do: {:ok, value}
  defp cast_attr("compose_music", value) when is_boolean(value), do: {:ok, value}

  defp cast_attr("creator_profile_id", value) when is_integer(value) and value > 0,
    do: {:ok, value}

  defp cast_attr("creator_profile_id", nil), do: {:ok, nil}

  defp cast_attr("media_items", items)
       when is_list(items) and length(items) <= @max_media_items do
    if Enum.all?(items, &(is_map(&1) and is_binary(&1["id"]) and &1["kind"] in @media_kinds)),
      do: {:ok, Enum.map(items, &Map.take(&1, @media_item_keys))},
      else: {:error, "Each media item needs an id and a kind (video, photo or audio)."}
  end

  defp cast_attr("reference", reference) when is_map(reference),
    do: {:ok, Map.take(reference, @reference_keys)}

  defp cast_attr("reference", nil), do: {:ok, nil}

  defp cast_attr("speech_index", index) when is_map(index) do
    valid? =
      map_size(index) <= @max_media_items and
        Enum.all?(index, fn {hash, segments} ->
          is_binary(hash) and byte_size(hash) <= 128 and is_list(segments) and
            length(segments) <= 5_000 and
            Enum.all?(segments, fn segment ->
              is_map(segment) and is_number(segment["start"]) and
                is_number(segment["end"]) and segment["start"] >= 0 and
                segment["end"] > segment["start"] and is_binary(segment["text"]) and
                byte_size(segment["text"]) <= 2_000 and
                (is_nil(segment["speakerId"]) or
                   (is_binary(segment["speakerId"]) and byte_size(segment["speakerId"]) <= 100)) and
                (is_nil(segment["speakerName"]) or
                   (is_binary(segment["speakerName"]) and byte_size(segment["speakerName"]) <= 100)) and
                (is_nil(segment["speakerPosition"]) or
                   segment["speakerPosition"] in ~w(left center right wide))
            end)
        end)

    if valid? and byte_size(Jason.encode!(index)) <= 3_000_000,
      do: {:ok, index},
      else: {:error, "The speech analysis is too large or invalid."}
  end

  defp cast_attr("document", document) when is_map(document) do
    if byte_size(Jason.encode!(document)) <= @max_document_bytes,
      do: {:ok, document},
      else: {:error, "The edit is too large."}
  end

  defp cast_attr("composition_files", files) when is_map(files) do
    valid? =
      Enum.all?(files, fn {path, content} ->
        is_binary(content) and Regex.match?(@composition_path, path)
      end)

    size = files |> Map.values() |> Enum.map(&byte_size(to_string(&1))) |> Enum.sum()

    cond do
      not valid? -> {:error, "Composition files must be compositions/<name>.html."}
      size > @max_composition_bytes -> {:error, "The composition files are too large."}
      true -> {:ok, files}
    end
  end

  defp cast_attr(key, _value), do: {:error, "Invalid #{key}."}

  defp default_finish_message("revise", true),
    do: "I couldn't make that change, so you weren't charged. Try describing it another way."

  defp default_finish_message(_kind, _refunded),
    do: "Here's your video. Tell me anything you'd like changed."

  defp serialize_session(session) do
    running = VideoRuns.running_agent_run(session.id)

    %{
      id: session.id,
      name: session.name,
      status: session.status,
      aspect_ratio: session.aspect_ratio,
      motion_graphics: session.motion_graphics,
      production: session.production,
      compose_music: session.compose_music,
      playbook_enabled: session.playbook_enabled,
      creator_profile_id: session.creator_profile_id,
      media_items: session.media_items,
      reference: session.reference,
      reference_blueprint: session.reference_blueprint,
      source_index: session.source_index,
      speech_index: session.speech_index,
      document: session.document,
      composition_files: session.composition_files,
      thumbnail_url: session.thumbnail_url,
      running_run: running && serialize_run(running),
      messages:
        if(Ecto.assoc_loaded?(session.messages),
          do:
            Enum.map(
              session.messages,
              &Map.take(&1, [:id, :role, :content, :metadata, :inserted_at])
            ),
          else: []
        ),
      inserted_at: session.inserted_at,
      updated_at: session.updated_at
    }
  end

  defp serialize_run(run) do
    Map.take(run, [:id, :kind, :status, :credits_charged, :refunded, :turns, :label_calls, :error])
  end

  defp respond({:error, _} = error, conn), do: render_error(conn, error)
  defp respond({:error, _, _} = error, conn), do: render_error(conn, error)
  defp respond(%Plug.Conn{} = conn, _conn), do: conn

  defp render_error(conn, {:error, :not_found}),
    do: conn |> put_status(:not_found) |> json(%{error: "Not found"})

  defp render_error(conn, {:error, :insufficient_credits, balance}),
    do:
      conn
      |> put_status(:payment_required)
      |> json(%{error: "Not enough credits", remaining: balance})

  defp render_error(conn, {:error, :run_in_progress}),
    do:
      conn |> put_status(:conflict) |> json(%{error: "The AI is already working on this video."})

  defp render_error(conn, {:error, :price_increased, cost}),
    do: conn |> put_status(:conflict) |> json(%{error: "The AI edit price is now #{cost} credits. Review the new cost before starting."})

  defp render_error(conn, {:error, :label_limit}),
    do:
      conn
      |> put_status(:too_many_requests)
      |> json(%{error: "The AI has looked at as much footage as it can for now."})

  defp render_error(conn, {:error, :plan_limit}),
    do:
      conn
      |> put_status(:too_many_requests)
      |> json(%{
        error: "You've reached today's limit for free planning. Press Build to make the video."
      })

  defp render_error(conn, {:error, :conflict, message}),
    do: conn |> put_status(:conflict) |> json(%{error: message})

  defp render_error(conn, {:error, :bad_gateway, message}) do
    Logger.warning("[AIVideo] agent turn failed: #{message}")

    conn
    |> put_status(:bad_gateway)
    |> json(%{error: "The AI service had a problem. Try again in a moment."})
  end

  defp render_error(conn, {:error, %Ecto.Changeset{} = changeset}) do
    errors = Ecto.Changeset.traverse_errors(changeset, fn {message, _} -> message end)
    conn |> put_status(:unprocessable_entity) |> json(%{error: "Invalid data", details: errors})
  end

  defp render_error(conn, {:error, message}) when is_binary(message),
    do: conn |> put_status(:unprocessable_entity) |> json(%{error: message})

  defp render_error(conn, error) do
    Logger.error("[AIVideo] unexpected error: #{inspect(error)}")
    conn |> put_status(:internal_server_error) |> json(%{error: "Something went wrong."})
  end
end
