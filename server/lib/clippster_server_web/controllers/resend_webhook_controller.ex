defmodule ClippsterServerWeb.ResendWebhookController do
  use ClippsterServerWeb, :controller
  alias ClippsterServer.AdminMessaging.Analytics

  def create(conn, _) do
    raw = conn.assigns[:raw_body]
    id = header(conn, "svix-id")
    timestamp = header(conn, "svix-timestamp")
    signature = header(conn, "svix-signature")

    with "whsec_" <> encoded <- System.get_env("RESEND_WEBHOOK_SECRET"),
         {:ok, key} when byte_size(key) > 0 <- Base.decode64(encoded, padding: false),
         true <- is_binary(raw) and id != "",
         {seconds, ""} <- Integer.parse(timestamp),
         true <- abs(System.system_time(:second) - seconds) <= 300,
         true <- valid?(signature, key, [id, ".", timestamp, ".", raw]),
         {:ok, event} <- Jason.decode(raw) do
      Analytics.record(id, event)
      send_resp(conn, 204, "")
    else
      _ -> send_resp(conn, 401, "Invalid webhook")
    end
  end

  defp header(conn, name), do: List.first(get_req_header(conn, name)) || ""

  defp valid?(header, key, payload) do
    expected = :crypto.mac(:hmac, :sha256, key, payload) |> Base.encode64()

    Enum.any?(String.split(header), fn
      "v1," <> signature -> Plug.Crypto.secure_compare(expected, signature)
      _ -> false
    end)
  end
end
