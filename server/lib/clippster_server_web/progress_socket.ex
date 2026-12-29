defmodule ClippsterServerWeb.ProgressSocket do
  use Phoenix.Socket

  ## Channels
  channel "progress:*", ClippsterServerWeb.ProgressChannel

  @impl true
  def connect(%{"token" => token}, socket, _) when is_binary(token) do
    with {:ok, %{"user_id" => id}} <- ClippsterServer.Auth.TokenGenerator.verify_token(token),
         %{is_restricted: false, id: user_id} <- ClippsterServer.Accounts.get_user(id) do
      {:ok, assign(socket, :user_id, user_id)}
    else
      _ -> :error
    end
  end

  def connect(_, _, _), do: :error

  @impl true
  def id(socket), do: "progress_user:#{socket.assigns.user_id}"
end
