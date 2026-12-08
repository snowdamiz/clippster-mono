defmodule ClippsterServer.Social.XConnectionTest do
  use ClippsterServer.DataCase, async: false
  import ClippsterServer.AccountsFixtures
  import Plug.Test
  alias ClippsterServer.{Campaigns, Organizations, Social}
  alias ClippsterServer.Social.{PostForMeConnectionSessions, PostForMeConnectionSync, XConnection}
  alias ClippsterServerWeb.PostForMeAuthController

  setup do
    keys = [:twitter_oauth, :post_for_me, :post_for_me_http_client, :x_connection_http_client]
    previous = Map.new(keys, &{&1, Application.fetch_env(:clippster_server, &1)})

    on_exit(fn ->
      Enum.each(previous, fn
        {key, {:ok, value}} -> Application.put_env(:clippster_server, key, value)
        {key, :error} -> Application.delete_env(:clippster_server, key)
      end)
    end)

    Application.put_env(:clippster_server, :twitter_oauth,
      shared_connections_enabled: true,
      client_id: "test-client",
      client_secret: "test-secret",
      redirect_uri: "https://api.clippster.app/api/auth/twitter/callback"
    )

    Application.put_env(:clippster_server, :post_for_me,
      api_key: "test-provider-key",
      max_retries: 1
    )

    parent = self()

    Application.put_env(:clippster_server, :x_connection_http_client, fn method,
                                                                         url,
                                                                         body,
                                                                         headers,
                                                                         _opts ->
      send(parent, {:x_request, method, url, body, headers})

      case method do
        :post ->
          response(%{
            access_token: "fresh-access",
            refresh_token: "fresh-refresh",
            expires_in: 7200
          })

        :get ->
          response(%{data: %{id: "x-user-42", username: "shared_account", name: "Shared X"}})
      end
    end)

    mock_provider(parent, [provider_account()])
    %{user: google_user_fixture()}
  end

  test "a fresh X login links the existing provider account to a second user", %{user: first} do
    second = google_user_fixture()
    {:ok, original} = Campaigns.create_social_account(first, account_attrs())
    session = session(second)
    {:ok, state, verifier} = state(session)
    assert byte_size(state) <= 500
    assert {:ok, synced} = XConnection.complete(session, "authorization-code", verifier)
    assert synced.status == "synced"
    linked = Campaigns.get_social_account_by_provider(second.id, "post_for_me", "spc_shared")
    assert linked.platform_user_id == "x-user-42"
    assert linked.display_name == "Shared X"
    refute Map.has_key?(linked.provider_payload, "access_token")
    refute Map.has_key?(linked.provider_payload, "refresh_token")
    assert Repo.get!(original.__struct__, original.id).user_id == first.id
    assert_receive {:provider_save, payload}
    assert payload["external_id"] == "original-owner-id"
    assert payload["access_token"] == "fresh-access"
    assert payload["refresh_token"] == "fresh-refresh"
    assert_receive {:x_request, :post, _, body, _}
    assert URI.decode_query(body)["code_verifier"] == verifier
    assert {:error, _} = XConnection.decode_state(state)

    assert {:ok, result} =
             PostForMeConnectionSync.complete_user_connect(
               second,
               synced.account_ids,
               session.external_id,
               "x"
             )

    assert Enum.map(result.accounts, & &1.id) == [linked.id]
  end

  test "a new X account can connect without an existing provider record", %{user: user} do
    mock_provider(self(), [])
    session = session(user)
    assert {:ok, _} = XConnection.complete(session, "code", "verifier")
    assert_receive {:provider_save, payload}
    assert payload["external_id"] == session.external_id
  end

  test "reconnect refuses a different X identity", %{user: user} do
    session = session(user, %{account_ids: ["spc_different"]})
    assert {:error, message} = XConnection.complete(session, "code", "verifier")
    assert message =~ "same X account"
    refute_receive {:provider_save, _}
    assert Campaigns.list_user_social_accounts(user.id) == []
  end

  test "reconnect preserves the row and does not delete another user's session", %{user: user} do
    {:ok, original} = Campaigns.create_social_account(user, account_attrs())
    other = session(google_user_fixture(), %{external_id: "original-owner-id"})

    assert {:ok, attrs} =
             PostForMeConnectionSync.build_user_connect_session_attrs(
               user,
               "x",
               %{"social_account_id" => original.id},
               "tauri",
               nil
             )

    {:ok, session} = PostForMeConnectionSessions.create_session(attrs)
    refute session.external_id == other.external_id
    assert {:ok, _} = XConnection.complete(session, "code", "verifier")

    assert Campaigns.get_social_account_by_provider(user.id, "post_for_me", "spc_shared").id ==
             original.id

    assert PostForMeConnectionSessions.get_session(other.id)
  end

  test "expired or tampered state cannot start a connection", %{user: user} do
    expired =
      session(user, %{
        expires_at: DateTime.utc_now() |> DateTime.add(-60, :second) |> DateTime.truncate(:second)
      })

    {:ok, auth} = XConnection.auth_url(expired, %{})
    token = URI.decode_query(URI.parse(auth.url).query)["state"]
    assert {:error, _} = XConnection.decode_state(token)
    assert {:error, _} = XConnection.decode_state(token <> "tampered")
  end

  test "callback requires the browser cookie and consumes the session once", %{user: user} do
    session = session(user)
    {:ok, state, _} = state(session)

    rejected =
      PostForMeAuthController.x_callback(conn(:get, "/"), %{"state" => state, "code" => "code"})

    assert rejected.resp_body =~ "same browser"
    refute_receive {:x_request, _, _, _, _}
    started = PostForMeAuthController.x_start(conn(:get, "/"), %{"state" => state})
    [url] = Plug.Conn.get_resp_header(started, "location")
    query = URI.decode_query(URI.parse(url).query)
    assert query["code_challenge_method"] == "S256"
    assert query["scope"] =~ "offline.access"
    cookie = XConnection.cookie_name(session)
    callback = conn(:get, "/") |> put_req_cookie(cookie, started.resp_cookies[cookie].value)
    result = PostForMeAuthController.x_callback(callback, %{"state" => state, "code" => "code"})
    assert result.resp_body =~ "Account Connected"
    assert PostForMeConnectionSessions.get_session(session.id).status == "synced"
    replay = PostForMeAuthController.x_callback(callback, %{"state" => state, "code" => "code"})
    assert replay.resp_body =~ "expired"
    assert PostForMeConnectionSessions.get_session(session.id).status == "synced"
  end

  test "cancelling X authorization clears the pending session", %{user: user} do
    session = session(user)
    {:ok, state, _} = state(session)

    callback =
      conn(:get, "/")
      |> put_req_cookie(XConnection.cookie_name(session), XConnection.cookie_value(state))

    result =
      PostForMeAuthController.x_callback(callback, %{"state" => state, "error" => "access_denied"})

    assert result.resp_body =~ "cancelled"
    assert PostForMeConnectionSessions.get_session(session.id).status == "failed"
  end

  test "knowing another user's provider ID cannot link it without X login", %{user: user} do
    assert {:error, _} =
             PostForMeConnectionSync.complete_user_connect(
               user,
               ["spc_shared"],
               "original-owner-id",
               "x"
             )

    assert {:error, _} =
             PostForMeConnectionSync.complete_user_connect(
               user,
               ["spc_shared"],
               "original-owner-id",
               "instagram"
             )

    assert Campaigns.list_user_social_accounts(user.id) == []
  end

  test "unlinking one user preserves the provider until the final user unlinks", %{user: first} do
    second = google_user_fixture()
    {:ok, a} = Campaigns.create_social_account(first, account_attrs())
    {:ok, b} = Campaigns.create_social_account(second, account_attrs())
    assert {:error, :unauthorized} = Campaigns.delete_social_account(a, second)
    assert {:ok, _} = Campaigns.delete_social_account(a, first)
    refute_receive :provider_disconnect
    assert Repo.get!(b.__struct__, b.id)
    assert {:ok, _} = Campaigns.delete_social_account(b, second)
    assert_receive :provider_disconnect
  end

  test "organization and personal users can share without disconnecting each other", %{
    user: owner
  } do
    {:ok, org} = Organizations.create_organization(owner, %{name: "Shared X Org"})
    session = session(owner, %{scope: "org", organization_id: org.id})
    assert {:ok, _} = XConnection.complete(session, "code", "verifier")
    org_account = Social.get_social_account_by_provider(org.id, "post_for_me", "spc_shared")
    personal = google_user_fixture()
    {:ok, account} = Campaigns.create_social_account(personal, account_attrs())
    assert {:ok, _} = Social.delete_social_account(org_account, owner)
    refute_receive :provider_disconnect
    assert {:ok, _} = Campaigns.delete_social_account(account, personal)
    assert_receive :provider_disconnect
  end

  test "missing credentials return an actionable error", %{user: user} do
    Application.put_env(:clippster_server, :twitter_oauth, shared_connections_enabled: true)
    assert {:error, message} = XConnection.auth_url(session(user), %{})
    assert message =~ "credentials"
  end

  test "failed X token exchange cannot attach a provider account", %{user: user} do
    Application.put_env(:clippster_server, :x_connection_http_client, fn _, _, _, _, _ ->
      {:ok, %HTTPoison.Response{status_code: 400, body: "invalid_grant"}}
    end)

    assert {:error, message} = XConnection.complete(session(user), "bad-code", "verifier")
    assert message =~ "authorization failed"
    refute_receive {:provider_save, _}
    assert Campaigns.list_user_social_accounts(user.id) == []
  end

  test "provider failure rolls back both the local link and the session claim", %{user: user} do
    Application.put_env(:clippster_server, :post_for_me_http_client, fn method, _, _, _, _ ->
      case method do
        :get ->
          response(%{data: [provider_account()], meta: %{next: nil}})

        :post ->
          {:ok,
           %HTTPoison.Response{status_code: 400, body: Jason.encode!(%{message: "save failed"})}}
      end
    end)

    session = session(user)
    assert {:error, _} = XConnection.complete(session, "code", "verifier")
    assert PostForMeConnectionSessions.get_session(session.id).status == "pending"
    assert Campaigns.list_user_social_accounts(user.id) == []
  end

  test "existing X identities are matched across provider pages", %{user: user} do
    parent = self()

    Application.put_env(:clippster_server, :post_for_me_http_client, fn method, url, body, _, _ ->
      case method do
        :get ->
          case URI.decode_query(URI.parse(url).query)["offset"] do
            "0" ->
              response(%{
                data: [%{provider_account() | id: "unrelated", user_id: "other-user"}],
                meta: %{next: "next-page"}
              })

            "1" ->
              response(%{data: [provider_account()], meta: %{next: nil}})
          end

        :post ->
          send(parent, {:provider_save, Jason.decode!(body)})
          response(provider_account())
      end
    end)

    assert {:ok, _} = XConnection.complete(session(user), "code", "verifier")
    assert_receive {:provider_save, payload}
    assert payload["external_id"] == "original-owner-id"
  end

  test "a late failure cannot overwrite an already successful session", %{user: user} do
    session = session(user)
    assert {:ok, synced} = XConnection.complete(session, "code", "verifier")
    assert {:ok, preserved} = PostForMeConnectionSessions.fail_pending_x(session, "late failure")
    assert preserved.status == "synced"
    assert preserved.account_ids == synced.account_ids
  end

  defp session(user, attrs \\ %{}) do
    {:ok, session} =
      PostForMeConnectionSessions.create_session(
        Map.merge(
          %{
            scope: "user",
            user_id: user.id,
            platform: "x",
            return_mode: "tauri"
          },
          attrs
        )
      )

    session
  end

  defp state(session) do
    {:ok, auth} = XConnection.auth_url(session, %{})
    state = URI.decode_query(URI.parse(auth.url).query)["state"]
    {:ok, _, verifier} = XConnection.decode_state(state)
    {:ok, state, verifier}
  end

  defp account_attrs,
    do: %{
      platform: "x",
      platform_user_id: "x-user-42",
      username: "shared_account",
      provider: "post_for_me",
      provider_account_id: "spc_shared"
    }

  defp provider_account do
    %{
      id: "spc_shared",
      platform: "x",
      user_id: "x-user-42",
      username: "shared_account",
      status: "connected",
      external_id: "original-owner-id",
      metadata: %{display_name: "Shared X"},
      access_token: "must-not-persist",
      refresh_token: "must-not-persist"
    }
  end

  defp mock_provider(parent, accounts) do
    Application.put_env(:clippster_server, :post_for_me_http_client, fn method, url, body, _, _ ->
      case {method, URI.parse(url).path} do
        {:get, "/v1/social-accounts"} ->
          response(%{data: accounts, meta: %{next: nil}})

        {:post, "/v1/social-accounts"} ->
          send(parent, {:provider_save, Jason.decode!(body)})
          response(provider_account())

        {:post, "/v1/social-accounts/spc_shared/disconnect"} ->
          send(parent, :provider_disconnect)
          response(provider_account())
      end
    end)
  end

  defp response(body), do: {:ok, %HTTPoison.Response{status_code: 200, body: Jason.encode!(body)}}
end
