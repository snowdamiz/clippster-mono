defmodule ClippsterServerWeb.OverlayControllerTest do
  use ClippsterServerWeb.ConnCase, async: true
  import ClippsterServer.AccountsFixtures
  alias ClippsterServerWeb.OverlayController
  alias ClippsterServer.AI.{VideoRuns, VideoSessions}

  defp subscriber(tier) do
    %{
      google_user_fixture()
      | subscription_tier: tier,
        subscription_status: "active",
        subscription_end_date: DateTime.add(DateTime.utc_now(), 86400)
    }
  end

  defp request(user, action, params, expected) do
    conn = build_conn() |> assign(:current_user, user) |> Map.put(:params, params)
    conn |> OverlayController.call(action) |> json_response(expected)
  end

  @payload %{
    "name" => "Podcast",
    "document" => %{
      "version" => 1,
      "k" => 0,
      "idx" => 0,
      "scenes" => [%{"name" => "Live", "layers" => []}]
    }
  }
  test "overlays belong to the creator and stale updates do not overwrite changes" do
    owner = subscriber("creator")
    other = subscriber("creator")
    %{"id" => id, "revision" => 1} = request(owner, :create, @payload, 200)
    params = %{"id" => to_string(id), "revision" => 1, "name" => "Live"}
    assert %{"items" => []} = request(other, :index, %{}, 200)
    for action <- [:show, :update, :delete], do: request(other, action, params, 404)
    assert %{"revision" => 2} = request(owner, :update, params, 200)
    request(owner, :update, params, 409)
    assert %{"name" => "Live"} = request(owner, :show, params, 200)
    request(owner, :delete, params, 200)
    request(owner, :show, params, 404)
  end

  test "saved kits are immutable and invalid projects are rejected" do
    user = subscriber("creator")
    %{"id" => id} = request(user, :create, Map.put(@payload, "kit", true), 200)
    request(user, :update, %{"id" => id, "revision" => 1, "name" => "X"}, 409)
    request(user, :create, %{"name" => "", "document" => %{}}, 422)
  end

  test "Basic has no access to overlays and a zero balance cannot fund AI Video" do
    basic = subscriber("basic") |> with_credits!(0)
    for action <- [:index, :create, :chat], do: request(basic, action, @payload, 403)
    {:ok, session} = VideoSessions.create_session(basic.id, %{})
    assert {:error, :insufficient_credits, +0.0} = VideoRuns.open_plan_run(basic.id, session)

    assert {:error, :insufficient_credits, +0.0} =
             VideoRuns.start_agent_run(basic.id, session, "generate", "test")
  end

  test "rejects malformed scene indexes and invalid raster references" do
    user = subscriber("creator")
    request(user, :create, put_in(@payload, ["document", "idx"], 3), 422)
    scene = %{"name" => "Live", "layers" => [], "bg" => %{"asset" => 0}}
    params = put_in(@payload, ["document", "scenes"], [scene])
    request(user, :create, params, 422)

    request(
      user,
      :create,
      put_in(params, ["document", "assets"], ["data:image/png;base64,YWJj"]),
      200
    )
  end

  test "AI Image project access is independent of the balance and available to Creator and Pro" do
    for {tier, status} <- [{"creator", 200}, {"pro", 200}, {"basic", 403}] do
      user = subscriber(tier) |> with_credits!(0)
      conn = build_conn() |> assign(:current_user, user) |> Map.put(:params, %{"name" => "Logo"})
      conn |> ClippsterServerWeb.AIImageController.call(:create_session) |> json_response(status)
    end
  end
end
