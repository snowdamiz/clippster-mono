defmodule ClippsterServer.News.TheNewsAPIClient do
  @moduledoc "Server-only, budgeted ingestion. Client searches never call this module."
  alias ClippsterServer.News.{Coverage, RequestBudget}

  @base_url "https://api.thenewsapi.com/v1/news/all"

  def fetch_next do
    config = Application.get_env(:clippster_server, :thenewsapi, [])
    api_key = Keyword.get(config, :api_key)

    if is_binary(api_key) and api_key != "" do
      with {:ok, cursor} <- RequestBudget.reserve(api_key) do
        fetch(api_key, Coverage.feed(cursor), config)
      end
    else
      {:error, :api_key_not_configured}
    end
  end

  defp fetch(api_key, feed, config) do
    # Omitting limit requests the plan's maximum response size.
    params = %{
      "api_token" => api_key,
      "language" => "en",
      "published_after" =>
        DateTime.utc_now() |> DateTime.add(-6, :hour) |> Calendar.strftime("%Y-%m-%dT%H:%M:%S"),
      "sort" => "published_at"
    }

    params =
      Enum.reduce(feed, params, fn {key, value}, acc ->
        Map.put(acc, Atom.to_string(key), value)
      end)

    params =
      case Keyword.get(config, :articles_per_request) do
        limit when is_integer(limit) and limit > 0 -> Map.put(params, "limit", limit)
        _ -> params
      end

    # URLs and transport errors may contain the token. Never log them.
    http_client = Keyword.get(config, :http_client, &HTTPoison.get/3)

    case http_client.(
           @base_url <> "?" <> URI.encode_query(params),
           [{"Accept", "application/json"}],
           timeout: 30_000,
           recv_timeout: 30_000
         ) do
      {:ok, %{status_code: 200, body: body} = response} ->
        respect_remaining_budget(api_key, Map.get(response, :headers, []))
        decode_articles(body)

      {:ok, %{status_code: status}} when status in [401, 402, 403] ->
        RequestBudget.block(api_key, 86_400)
        {:error, {:provider_unavailable, status}}

      {:ok, %{status_code: 429}} ->
        RequestBudget.block(api_key, 25 * 60)
        {:error, :rate_limited}

      {:ok, %{status_code: status}} ->
        {:error, {:http_error, status}}

      {:error, _} ->
        {:error, :request_failed}
    end
  end

  defp respect_remaining_budget(api_key, headers) do
    # Honor the provider's remaining quota when supplied, including usage made
    # before this collector was deployed. Reserve one request as headroom.
    remaining =
      Enum.find_value(headers, fn {name, value} ->
        if String.downcase(name) == "x-usagelimit-remaining", do: value
      end)

    case remaining && Integer.parse(remaining) do
      {count, ""} when count <= 1 -> RequestBudget.block(api_key, 86_400)
      _ -> :ok
    end
  end

  defp decode_articles(body) do
    case Jason.decode(body) do
      {:ok, %{"data" => articles}} when is_list(articles) ->
        {:ok, Enum.map(articles, &parse_article/1)}

      _ ->
        {:error, :invalid_response}
    end
  end

  defp parse_article(article) do
    %{
      uuid: article["uuid"],
      title: article["title"],
      description: article["description"],
      snippet: article["snippet"],
      url: article["url"],
      image_url: article["image_url"],
      published_at: parse_datetime(article["published_at"]),
      source: article["source"],
      categories: article["categories"] || [],
      locale: article["locale"]
    }
  end

  defp parse_datetime(value) when is_binary(value) do
    case DateTime.from_iso8601(value) do
      {:ok, datetime, _} -> DateTime.truncate(datetime, :second)
      _ -> nil
    end
  end

  defp parse_datetime(_), do: nil
end
