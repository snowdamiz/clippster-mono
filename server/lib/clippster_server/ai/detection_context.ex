defmodule ClippsterServer.AI.DetectionContext do
  @moduledoc """
  Builds concise context appendices for single-model clip detection.
  """

  alias ClippsterServer.AI.StreamerReach
  alias ClippsterServer.News

  @doc """
  Builds a prompt appendix from user prompt category, transcript terms, news, and streamer metadata.
  """
  @spec build(String.t(), map() | nil, map() | nil) :: String.t()
  def build(user_prompt, transcript \\ nil, streamer_metadata \\ nil) do
    category = infer_category(user_prompt)
    keywords = extract_keywords(transcript)
    news_context = maybe_news_context(category, keywords)
    streamer_context = StreamerReach.format_for_prompt(streamer_metadata)

    """
    ---

    **DETECTION CONTEXT LAYER:**
    - Prompt category: #{category}
    - Transcript keywords: #{format_keywords(keywords)}
    - Use category and keywords as clues. Follow explicit user targeting restrictions.
    - News and creator information provide context only. Require a direct event match.

    #{streamer_context}

    #{news_context}
    """
    |> String.trim()
  end

  defp infer_category(prompt) when is_binary(prompt) do
    prompt = String.downcase(prompt)

    cond do
      prompt =~ "gambl" or prompt =~ "casino" or prompt =~ "slot" or
          prompt =~ ~r/\bbet(s|ting|tor|tors)?\b/ ->
        "gambling"

      prompt =~ "gaming" or prompt =~ "gameplay" or prompt =~ "clutch" or prompt =~ "ranked" ->
        "gaming"

      prompt =~ "breaking news" or prompt =~ "current event" or prompt =~ "trending" ->
        "breaking_news"

      prompt =~ "irl" or prompt =~ "just chatting" or prompt =~ "street" ->
        "irl"

      prompt =~ "music" or prompt =~ "song" or prompt =~ "performance" or prompt =~ "concert" ->
        "music"

      true ->
        "general"
    end
  end

  defp infer_category(_), do: "general"

  defp maybe_news_context(category, keywords) do
    limit =
      case category do
        "breaking_news" -> 10
        kind when kind in ["general", "irl"] -> 6
        _ -> 4
      end

    "Current news references\n" <> News.get_ai_context(limit, keywords: keywords, categories: nil)
  end

  defp extract_keywords(nil), do: []

  defp extract_keywords(transcript) when is_map(transcript) do
    text =
      [
        Map.get(transcript, "text"),
        transcript
        |> Map.get("segments", [])
        |> Enum.take(80)
        |> Enum.map_join(" ", &Map.get(&1, "text", ""))
      ]
      |> Enum.filter(&is_binary/1)
      |> Enum.join(" ")

    text
    |> String.downcase()
    |> String.replace(~r/[^a-z0-9\s]/, " ")
    |> String.split(~r/\s+/, trim: true)
    |> Enum.reject(&(String.length(&1) < 4))
    |> Enum.reject(&(&1 in stop_words()))
    |> Enum.frequencies()
    |> Enum.sort_by(fn {_word, count} -> -count end)
    |> Enum.take(16)
    |> Enum.map(fn {word, _count} -> word end)
  end

  defp extract_keywords(_), do: []

  defp format_keywords([]), do: "none extracted"
  defp format_keywords(keywords), do: Enum.join(keywords, ", ")

  defp stop_words do
    ~w(about after also because been from have just like more that this they what when with your youre there their them then really going gonna wanna were)
  end
end
