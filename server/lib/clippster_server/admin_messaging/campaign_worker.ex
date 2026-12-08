defmodule ClippsterServer.AdminMessaging.CampaignWorker do
  @moduledoc false
  use GenServer
  require Logger

  def start_link(_opts), do: GenServer.start_link(__MODULE__, nil, name: __MODULE__)

  @impl true
  def init(state) do
    schedule()
    {:ok, state}
  end

  @impl true
  def handle_info(:send_campaigns, state) do
    try do
      ClippsterServer.AdminMessaging.process_queued_campaigns()
    rescue
      error -> Logger.error(Exception.format(:error, error, __STACKTRACE__))
    after
      schedule()
    end

    {:noreply, state}
  end

  defp schedule, do: Process.send_after(self(), :send_campaigns, 5_000)
end
