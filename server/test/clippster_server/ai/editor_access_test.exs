defmodule ClippsterServer.AI.EditorAccessTest do
  use ExUnit.Case, async: true
  alias ClippsterServer.AI.EditorAccess

  test "video requires a paid plan, image and overlay require Creator" do
    for tier <- ["basic", "starter", "creator", "pro"], status <- ["active", "cancelled"] do
      user = %{
        subscription_tier: tier,
        subscription_status: status,
        subscription_end_date: DateTime.add(DateTime.utc_now(), 3600)
      }

      assert EditorAccess.can_access_video_editor?(user)
      assert EditorAccess.can_access_creator_tools?(user) == tier in ["creator", "pro"]
      refute EditorAccess.can_access_video_editor?(%{user | subscription_status: "expired"})

      refute EditorAccess.can_access_video_editor?(%{
               user
               | subscription_end_date: DateTime.add(DateTime.utc_now(), -10)
             })
    end

    refute EditorAccess.can_access_creator_tools?(nil)
    refute EditorAccess.can_access_video_editor?(%{subscription_tier: "free"})
  end

  test "admins can open all creation tools without a paid plan" do
    admin = %{subscription_tier: "free", is_admin: true}
    assert EditorAccess.can_access_video_editor?(admin)
    assert EditorAccess.can_access_creator_tools?(admin)
  end
end
