defmodule ClippsterServer.Social.XConnection do
  @moduledoc "Fresh X OAuth with PKCE before mapping a shared Post For Me account to a user."
  alias ClippsterServer.Social.{
    PostForMeConnectionSessions,
    PostForMeConnectionSync,
    SharedProviderAccounts
  }

  alias ClippsterServer.Social.Providers.PostForMe
  alias ClippsterServerWeb.Endpoint

  @salt "shared-x-connection-v1"
  @max_age 900

  def enabled?, do: Keyword.get(config(), :shared_connections_enabled, false)

  def auth_url(session, payload) do
    if session.platform == "x" and enabled?() do
      with {:ok, settings} <- settings() do
        verifier = :crypto.strong_rand_bytes(32) |> Base.url_encode64(padding: false)
        state = Phoenix.Token.encrypt(Endpoint, @salt, {session.id, verifier})

        url =
          callback_base(settings) <>
            "/api/auth/twitter/start?" <> URI.encode_query(%{state: state})

        {:ok, %PostForMe.AuthUrlResponse{url: url, platform: "x"}}
      end
    else
      PostForMe.create_social_account_auth_url(payload)
    end
  end

  def decode_state(state) when is_binary(state) do
    with {:ok, {id, verifier}} <- Phoenix.Token.decrypt(Endpoint, @salt, state, max_age: @max_age),
         session when not is_nil(session) <- PostForMeConnectionSessions.get_session(id),
         true <- session.platform == "x" and session.status == "pending",
         false <- PostForMeConnectionSessions.expired?(session) do
      {:ok, session, verifier}
    else
      _ -> {:error, "X connection expired or was already used. Please connect again."}
    end
  end

  def decode_state(_), do: {:error, "Invalid X connection state."}

  def authorization_url(state, verifier) do
    with {:ok, settings} <- settings() do
      {:ok,
       "https://x.com/i/oauth2/authorize?" <>
         URI.encode_query(%{
           response_type: "code",
           client_id: settings.client_id,
           redirect_uri: settings.redirect_uri,
           scope: "tweet.read tweet.write users.read media.write offline.access",
           state: state,
           code_challenge: :crypto.hash(:sha256, verifier) |> Base.url_encode64(padding: false),
           code_challenge_method: "S256"
         })}
    end
  end

  def cookie_name(session), do: "clippster_x_" <> session.id
  def cookie_value(state), do: :crypto.hash(:sha256, state) |> Base.url_encode64(padding: false)

  def complete(session, code, verifier) do
    with {:ok, settings} <- settings(),
         {:ok, tokens} <- exchange_code(code, verifier, settings),
         {:ok, profile} <- fetch_profile(tokens["access_token"]),
         {:ok, result} <-
           SharedProviderAccounts.transaction("x:" <> profile["id"], fn ->
             with {:ok, claimed} <- PostForMeConnectionSessions.claim_pending(session),
                  {:ok, existing} <- find_existing(profile["id"]),
                  :ok <- validate_reconnect(session, existing),
                  :ok <- lock_existing(existing),
                  {:ok, provider_account} <-
                    save_provider_account(profile, tokens, existing, session),
                  :ok <- SharedProviderAccounts.lock(provider_account.id),
                  {:ok, result} <-
                    PostForMeConnectionSync.complete_verified_x_connect(claimed, provider_account),
                  {:ok, synced} <-
                    PostForMeConnectionSessions.mark_synced(claimed, %{
                      account_ids: result.account_ids
                    }) do
               {:ok, synced}
             end
           end) do
      {:ok, result}
    end
  end

  defp lock_existing(nil), do: :ok
  defp lock_existing(account), do: SharedProviderAccounts.lock(account.id)

  defp exchange_code(code, verifier, settings) do
    request(
      :post,
      "https://api.x.com/2/oauth2/token",
      URI.encode_query(%{
        grant_type: "authorization_code",
        code: code,
        redirect_uri: settings.redirect_uri,
        code_verifier: verifier
      }),
      [
        {"Content-Type", "application/x-www-form-urlencoded"},
        {"Authorization",
         "Basic " <> Base.encode64(settings.client_id <> ":" <> settings.client_secret)}
      ]
    )
    |> case do
      {:ok,
       %{"access_token" => token, "refresh_token" => refresh, "expires_in" => seconds} = tokens}
      when is_binary(token) and token != "" and is_binary(refresh) and refresh != "" and
             is_integer(seconds) and seconds > 0 ->
        {:ok, tokens}

      _ ->
        {:error, "X authorization failed. Please approve access and try again."}
    end
  end

  defp fetch_profile(token) do
    case request(:get, "https://api.x.com/2/users/me?user.fields=profile_image_url", "", [
           {"Authorization", "Bearer " <> token}
         ]) do
      {:ok, %{"data" => %{"id" => id, "username" => username} = profile}}
      when is_binary(id) and id != "" and is_binary(username) and username != "" ->
        {:ok, profile}

      _ ->
        {:error, "Could not verify the signed-in X account. Please try again."}
    end
  end

  defp request(method, url, body, headers) do
    client =
      Application.get_env(:clippster_server, :x_connection_http_client, &HTTPoison.request/5)

    with {:ok, %HTTPoison.Response{status_code: status, body: response}} when status in 200..299 <-
           client.(method, url, body, headers, timeout: 15_000, recv_timeout: 15_000),
         {:ok, decoded} <- Jason.decode(response) do
      {:ok, decoded}
    else
      _ -> {:error, "Could not contact X. Please try again."}
    end
  end

  defp find_existing(user_id, offset \\ 0) do
    with {:ok, listing} <-
           PostForMe.list_social_accounts(%{platform: "x", limit: 100, offset: offset}) do
      case Enum.find(listing.data, &(&1.platform in ["x", "twitter"] and &1.user_id == user_id)) do
        nil ->
          if listing.meta["next"] && listing.data != [],
            do: find_existing(user_id, offset + length(listing.data)),
            else: {:ok, nil}

        account ->
          {:ok, account}
      end
    end
  end

  defp validate_reconnect(%{account_ids: ids}, existing) when is_list(ids) and ids != [] do
    if existing && existing.id in ids,
      do: :ok,
      else: {:error, "Sign in to the same X account you selected to reconnect."}
  end

  defp validate_reconnect(_, _), do: :ok

  defp save_provider_account(profile, tokens, existing, session) do
    PostForMe.create_social_account(%{
      platform: "x",
      user_id: profile["id"],
      username: profile["username"],
      external_id: (existing && existing.external_id) || session.external_id,
      access_token: tokens["access_token"],
      refresh_token: tokens["refresh_token"],
      access_token_expires_at:
        DateTime.utc_now() |> DateTime.add(tokens["expires_in"], :second) |> DateTime.to_iso8601(),
      metadata:
        Map.merge((existing && existing.metadata) || %{}, %{
          display_name: profile["name"],
          profile_image_url: profile["profile_image_url"],
          connection_type: "oauth2"
        })
    })
    |> case do
      {:ok, %{platform: platform, user_id: id, id: provider_id, status: "connected"} = account}
      when platform in ["x", "twitter"] and is_binary(provider_id) and provider_id != "" ->
        if id == profile["id"],
          do: {:ok, account},
          else: {:error, "X account verification failed."}

      {:error, _} = error ->
        error

      _ ->
        {:error, "The posting provider returned an invalid X account."}
    end
  end

  defp settings do
    settings = Map.new(config())

    if Enum.all?(
         [:client_id, :client_secret, :redirect_uri],
         &(is_binary(settings[&1]) and settings[&1] != "")
       ) do
      uri = URI.parse(settings.redirect_uri)

      if uri.scheme in ["http", "https"] and is_binary(uri.host) and
           uri.path == "/api/auth/twitter/callback",
         do: {:ok, settings},
         else: {:error, "X OAuth callback URL is not configured correctly."}
    else
      {:error, "Shared X connections require X OAuth credentials to be configured."}
    end
  end

  defp callback_base(settings) do
    %{URI.parse(settings.redirect_uri) | path: nil, query: nil, fragment: nil} |> URI.to_string()
  end

  defp config, do: Application.get_env(:clippster_server, :twitter_oauth, [])
end
