defmodule ClippsterServerWeb.AuditAccessTest do
  use ClippsterServerWeb.ConnCase
  import ClippsterServer.AccountsFixtures
  alias ClippsterServer.{Organizations, Repo}
  alias ClippsterServer.Auth.TokenGenerator
  alias ClippsterServer.Campaigns.Campaign

  defp signed(user) do
    {:ok, token} = TokenGenerator.generate_token(%{"user_id" => user.id})
    build_conn() |> put_req_header("authorization", "Bearer " <> token)
  end

  test "pack checkout requires signed authentication" do
    for action <- ["quote", "confirm"] do
      assert post(build_conn(), "/api/payments/" <> action, %{}).status == 401
    end
  end

  test "account restrictions apply before writes" do
    user = google_user_fixture() |> Ecto.Changeset.change(is_restricted: true) |> Repo.update!()

    assert post(signed(user), "/api/bug-reports", %{
             title: "Test",
             description: "Enough text here"
           }).status == 403
  end

  test "directory and leaderboard accept a signed user" do
    user = google_user_fixture()

    for path <- ["/api/clippers", "/api/clippers/leaderboard"] do
      assert get(signed(user), path).status == 200
    end
  end

  test "creator assignments only restrict the relevant membership" do
    owner = google_user_fixture()
    viewer = google_user_fixture()
    {:ok, org} = Organizations.create_organization(owner, %{name: "Assigned team"})
    {:ok, other} = Organizations.create_organization(viewer, %{name: "Personal team"})

    {:ok, _} =
      ClippsterServer.OrganizationSubscriptions.create_crypto_subscription(
        org.id,
        "enterprise_ai",
        "audit-creators"
      )

    {:ok, _} = Organizations.add_member(org.id, viewer.id)

    Organizations.get_member(org.id, viewer.id)
    |> Ecto.Changeset.change(is_restricted: true)
    |> Repo.update!()

    {:ok, visible} = Organizations.create_creator_profile(org.id, %{name: "Assigned"}, owner)
    {:ok, hidden} = Organizations.create_creator_profile(org.id, %{name: "Other"}, owner)
    Organizations.assign_creator_profile(org.id, visible.id, [viewer.id], owner)
    path = "/api/organizations/#{org.id}/creator-profiles"
    assert [%{"name" => "Assigned"}] = json_response(get(signed(viewer), path), 200)["profiles"]
    assert get(signed(viewer), path <> "/#{hidden.id}").status == 403
    assert get(signed(viewer), path <> "/#{visible.id}").status == 200
    assert Organizations.get_allowed_creators_for_user(viewer.id, other.id) == :all
  end

  test "reopening a generating session leaves its state and balance untouched" do
    user =
      active_creator_fixture()
      |> Ecto.Changeset.change(subscription_tier: "pro", ai_editor_enabled: true)
      |> Repo.update!()

    {:ok, session} =
      ClippsterServer.AI.ThumbnailSessions.create_session(user.id, %{status: "generating"})

    before = ClippsterServer.Credits.get_user_balance(user.id)

    for _ <- 1..2 do
      json_response(get(signed(user), "/api/ai/thumbnail/sessions/#{session.id}"), 200)
    end

    assert Repo.reload!(session).status == "generating"
    assert ClippsterServer.Credits.get_user_balance(user.id) == before
  end

  test "mobile immediate and scheduled personal posts enter the publish queue" do
    user = active_creator_fixture()

    account =
      Repo.insert!(%ClippsterServer.Campaigns.ClipperSocialAccount{
        user_id: user.id,
        platform: "instagram",
        provider: "post_for_me",
        username: "audit",
        platform_user_id: "audit",
        provider_account_id: "audit"
      })

    for immediate <- [true, false] do
      time = DateTime.add(DateTime.utc_now(), if(immediate, do: 0, else: 900))

      conn =
        post(signed(user), "/api/social/schedule", %{
          immediate: immediate,
          user_social_account_id: account.id,
          platform: "instagram",
          media_url: "https://example.com/audit.mp4",
          scheduled_at: DateTime.to_iso8601(time)
        })

      json_response(conn, 201)
    end

    posts =
      Repo.all(ClippsterServer.Social.PostSubmission)
      |> Enum.filter(&(&1.submitted_by_user_id == user.id))

    assert length(posts) == 2
    assert Enum.all?(posts, &(&1.status == "scheduled"))
    assert Enum.count(posts, &(DateTime.diff(&1.scheduled_at, DateTime.utc_now()) <= 0)) == 1
  end

  test "business confirmation requires an admin and a valid plan before settlement" do
    owner = google_user_fixture()
    member = google_user_fixture()
    {:ok, org} = Organizations.create_organization(owner, %{name: "Crypto team"})
    {:ok, _} = Organizations.add_member(org.id, member.id)
    path = "/api/organizations/#{org.id}/subscription/crypto-confirm"
    params = %{tier: "invalid", type: "base", tx_signature: "fixture"}
    assert post(signed(member), path, params).status == 403
    assert post(signed(owner), path, params).status == 400
    assert Repo.reload!(org).subscription_status == org.subscription_status
  end

  test "walletless accounts submit reports" do
    for user <- [google_user_fixture(), email_user_fixture()] do
      assert post(signed(user), "/api/bug-reports", %{
               title: "Test",
               description: "Enough text here"
             }).status == 201
    end
  end

  test "organization routes authorize each campaign id in its own scope" do
    user = google_user_fixture()
    {:ok, org} = Organizations.create_organization(user, %{name: "First team"})
    {:ok, other} = Organizations.create_organization(google_user_fixture(), %{name: "Other team"})

    campaign =
      Campaign.create_changeset(%Campaign{}, %{title: "Scoped test", organization_id: other.id})
      |> Repo.insert!()

    for resource <- ["participants", "submissions", "payments", "resources"] do
      assert get(
               signed(user),
               "/api/organizations/#{org.id}/campaigns/#{campaign.id}/#{resource}"
             ).status == 404
    end
  end

  test "signed sockets only receive progress scoped to their user" do
    user = google_user_fixture()
    {:ok, token} = TokenGenerator.generate_token(%{"user_id" => user.id})

    assert {:ok, socket} =
             ClippsterServerWeb.ProgressSocket.connect(
               %{"token" => token},
               %Phoenix.Socket{},
               nil
             )

    assert {:ok, _} = ClippsterServerWeb.ProgressChannel.join("progress:proj", %{}, socket)
    ClippsterServerWeb.ProgressChannel.broadcast_progress(user.id + 1, "proj", "test", 10)
    refute_receive %Phoenix.Socket.Broadcast{}
    ClippsterServerWeb.ProgressChannel.broadcast_progress(user.id, "proj", "test", 20)
    assert_receive %Phoenix.Socket.Broadcast{payload: %{progress: 20}}
  end

  test "reset emails open the website" do
    email = ClippsterServer.Emails.password_reset_email("audit@example.com", "audit-token")
    assert email.html_body =~ "/reset-password/audit-token"
    refute email.html_body =~ "/api/auth/email/reset-password"
  end
end
