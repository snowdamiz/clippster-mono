defmodule ClippsterServer.News.NewsPoller do
  @moduledoc "Checks eligibility every 25 minutes or when the shared budget next permits a request."
  use GenServer
  require Logger
  alias ClippsterServer.News

  @poll_interval :timer.minutes(25)

  def start_link(opts \\ []), do: GenServer.start_link(__MODULE__, opts, name: __MODULE__)

  @impl true
  def init(_opts) do
    Process.send_after(self(), :fetch_news, :timer.seconds(10))
    Process.send_after(self(), :cleanup_old_articles, :timer.hours(1))
    {:ok, %{last_fetch: nil, fetch_count: 0}}
  end

  @impl true
  def handle_info(:fetch_news, state) do
    {state, delay} =
      case News.ingest_next_feed() do
        {:ok, count} ->
          Logger.info("News ingestion stored #{count} articles")

          {%{state | last_fetch: DateTime.utc_now(), fetch_count: state.fetch_count + 1},
           @poll_interval}

        {:error, {:not_due, remaining}} ->
          {state, min(@poll_interval, max(remaining, 1_000))}

        {:error, reason} ->
          Logger.info("News ingestion skipped: #{inspect(reason)}")
          {state, @poll_interval}
      end

    Process.send_after(self(), :fetch_news, delay)
    {:noreply, state}
  end

  def handle_info(:cleanup_old_articles, state) do
    News.delete_old_articles(24)
    Process.send_after(self(), :cleanup_old_articles, :timer.hours(1))
    {:noreply, state}
  end
end
