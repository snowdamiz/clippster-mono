defmodule ClippsterServerWeb.ProgressChannel do
  use ClippsterServerWeb, :channel

  @impl true
  def join("progress:" <> project_id, _payload, socket) do
    :ok = ClippsterServerWeb.Endpoint.subscribe(topic(socket.assigns.user_id, project_id))
    {:ok, socket}
  end

  @impl true
  def handle_in("ping", _payload, socket) do
    {:reply, {:ok, %{pong: true}}, socket}
  end

  @impl true
  def handle_info(%Phoenix.Socket.Broadcast{event: "progress_update", payload: data}, socket) do
    push(socket, "progress_update", data)
    {:noreply, socket}
  end

  defp topic(user_id, project_id), do: "private_progress:#{user_id}:#{project_id}"

  def broadcast_progress(user_id, project_id, stage, progress, message \\ nil) do
    payload = %{
      stage: stage,
      progress: progress,
      message: message,
      timestamp: DateTime.utc_now() |> DateTime.to_iso8601()
    }

    IO.puts(
      "[ProgressChannel] Broadcasting progress for project #{project_id}: #{stage} - #{progress}% - #{message || "No message"}"
    )

    case ClippsterServerWeb.Endpoint.broadcast(
           topic(user_id, project_id),
           "progress_update",
           payload
         ) do
      :ok ->
        IO.puts("[ProgressChannel] ✅ Successfully broadcasted progress update")
        :ok

      {:error, reason} ->
        IO.puts("[ProgressChannel] ❌ Failed to broadcast progress: #{inspect(reason)}")
        {:error, reason}
    end
  end
end
