defmodule ClippsterServer.AdminMessaging.CampaignWorker do
  @moduledoc false
  use GenServer
  require Logger

  def start_link(_opts), do: GenServer.start_link(__MODULE__, nil, name: __MODULE__)

  @impl true
  def init(state) do
    schedule(5_000)
    {:ok, state}
  end

  @impl true
  def handle_info(:send_campaigns, state) do
    delay =
      try do
        ClippsterServer.AdminMessaging.process_queued_campaigns()
      rescue
        error ->
          Logger.error(Exception.format(:error, error, __STACKTRACE__))
          5_000
      end

    schedule(delay)

    {:noreply, state}
  end

  defp schedule(delay), do: Process.send_after(self(), :send_campaigns, delay)
end
