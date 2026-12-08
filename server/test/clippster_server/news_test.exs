defmodule ClippsterServer.NewsTest do
  use ClippsterServer.DataCase, async: false

  alias ClippsterServer.News
  alias ClippsterServer.News.{Coverage, RequestBudget, TheNewsAPIClient}
  alias ClippsterServer.News.RequestBudget.{Request, State}

  setup do
    previous = Application.get_env(:clippster_server, :thenewsapi)
    key = "news-test-#{System.unique_integer([:positive])}"

    Application.put_env(:clippster_server, :thenewsapi,
      api_key: key,
      daily_request_limit: 25,
      http_client: fn _, _, _ -> flunk("Unexpected provider request") end
    )

    on_exit(fn ->
      if previous,
        do: Application.put_env(:clippster_server, :thenewsapi, previous),
        else: Application.delete_env(:clippster_server, :thenewsapi)
    end)

    %{key: key, now: DateTime.utc_now()}
  end

  test "repeated attempts and replicas cannot reserve the same time slot", %{key: key, now: now} do
    assert {:ok, 0} = RequestBudget.reserve(key, now)
    assert {:error, {:not_due, 3_601_000}} = RequestBudget.reserve(key, now)

    assert {:error, {:not_due, _}} =
             RequestBudget.reserve(key, DateTime.add(now, 25 * 60, :second))

    assert Repo.aggregate(Request, :count) == 1
    assert {:ok, 1} = RequestBudget.reserve(key, DateTime.add(now, 3_601, :second))
  end

  test "usage is durable and does not depend on the collector process", %{key: key, now: now} do
    parent = self()

    assert {:ok, 0} =
             Task.async(fn ->
               Ecto.Adapters.SQL.Sandbox.allow(Repo, parent, self())
               RequestBudget.reserve(key, now)
             end)
             |> Task.await()

    assert {:error, {:not_due, _}} = RequestBudget.reserve(key, now)
  end

  test "24 attempted requests exhaust the rolling daily budget even if pacing state is reset", %{
    key: key,
    now: now
  } do
    assert {:ok, 0} = RequestBudget.reserve(key, now)
    state = Repo.one!(State)
    Repo.insert_all(Request, for(_ <- 1..23, do: %{scope: state.scope, requested_at: now}))
    Repo.update_all(State, set: [next_request_at: nil])
    assert {:error, :daily_budget_exhausted} = RequestBudget.reserve(key, now)
    assert Repo.aggregate(Request, :count) == 24
    assert {:ok, 1} = RequestBudget.reserve(key, DateTime.add(now, 86_401, :second))
  end

  test "provider failures consume a slot and do not retry", %{now: now} do
    parent = self()

    configure(
      http_client: fn _, _, _ ->
        send(parent, :provider_attempt)
        {:error, :timeout}
      end
    )

    assert {:error, :request_failed} = TheNewsAPIClient.fetch_next()
    assert {:error, {:not_due, _}} = TheNewsAPIClient.fetch_next()
    assert_received :provider_attempt
    refute_received :provider_attempt
    assert Repo.aggregate(Request, :count) == 1
    assert DateTime.compare(Repo.one!(Request).requested_at, now) in [:eq, :gt]
  end

  test "missing keys and disabled budgets never call the provider", %{key: key, now: now} do
    configure(api_key: nil)
    assert {:error, :api_key_not_configured} = TheNewsAPIClient.fetch_next()
    configure(daily_request_limit: 1)
    assert {:error, :budget_disabled} = RequestBudget.reserve(key, now)
    assert Repo.aggregate(Request, :count) == 0
  end

  test "quota errors pause future attempts while cached reads still work", %{key: key, now: now} do
    configure(http_client: fn _, _, _ -> {:ok, %{status_code: 402}} end)
    article = article!("Cached finance story", now)
    assert {:error, {:provider_unavailable, 402}} = TheNewsAPIClient.fetch_next()

    assert {:error, {:not_due, remaining}} =
             RequestBudget.reserve(key, DateTime.add(now, 3_700, :second))

    assert remaining > 80_000_000
    assert [found] = News.search_news("finance")
    assert found.id == article.id
    assert Repo.aggregate(Request, :count) == 1
  end

  test "cache search is case-insensitive, escapes wildcards, and excludes expired articles", %{
    now: now
  } do
    article!("Stocks rise 5%", now)
    article!("Stocks fall", now)
    article!("Expired stocks", DateTime.add(now, -25, :hour))
    assert length(News.search_news("STOCKS")) == 2
    assert [%{title: "Stocks rise 5%"}] = News.search_news("5%")
    assert News.search_news("_") == []
    assert Repo.aggregate(Request, :count) == 0
  end

  test "provider-reported remaining quota preserves one spare request", %{key: key, now: now} do
    configure(
      http_client: fn _, _, _ ->
        {:ok,
         %{status_code: 200, body: "{\"data\":[]}", headers: [{"X-UsageLimit-Remaining", "1"}]}}
      end
    )

    assert {:ok, []} = TheNewsAPIClient.fetch_next()

    assert {:error, {:not_due, remaining}} =
             RequestBudget.reserve(key, DateTime.add(now, 3_700, :second))

    assert remaining > 80_000_000
    assert Repo.aggregate(Request, :count) == 1
  end

  test "reads can return more than the old 50-article candidate cap", %{now: now} do
    for index <- 1..60, do: article!("Story #{index}", now)
    assert length(News.list_news_articles(limit: 100)) == 60
    assert Repo.aggregate(Request, :count) == 0
  end

  test "ingestion requests the plan maximum and deduplicates without spending a second slot", %{
    now: now
  } do
    uuid = Ecto.UUID.generate()
    parent = self()

    article = %{
      "uuid" => uuid,
      "title" => "Company earnings",
      "url" => "https://example.com/earnings",
      "published_at" => DateTime.to_iso8601(now),
      "categories" => ["business"]
    }

    configure(
      http_client: fn url, _, _ ->
        send(parent, {:provider_query, URI.decode_query(URI.parse(url).query)})
        {:ok, %{status_code: 200, body: Jason.encode!(%{"data" => [article, article]})}}
      end
    )

    assert {:ok, 2} = News.ingest_next_feed()
    assert_received {:provider_query, params}
    refute Map.has_key?(params, "limit")
    assert params["categories"] == Enum.join(Coverage.categories(), ",")
    assert params["published_after"] =~ ~r/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/
    assert [%{uuid: ^uuid}] = News.list_news_articles()
    assert Repo.aggregate(Request, :count) == 1
  end

  defp configure(changes) do
    config = Application.get_env(:clippster_server, :thenewsapi)
    Application.put_env(:clippster_server, :thenewsapi, Keyword.merge(config, changes))
  end

  defp article!(title, now) do
    {:ok, article} =
      News.create_news_article(%{
        uuid: Ecto.UUID.generate(),
        title: title,
        url: "https://example.com/news",
        published_at: DateTime.truncate(now, :second),
        categories: ["business"]
      })

    article
  end
end
