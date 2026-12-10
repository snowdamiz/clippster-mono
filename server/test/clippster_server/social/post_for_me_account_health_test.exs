defmodule ClippsterServer.Social.PostForMeAccountHealthTest do
  use ExUnit.Case, async: true

  alias ClippsterServer.Social.PostForMeAccountHealth, as: Health

  test "connected accounts remain publishable after access-token expiry" do
    for platform <- ["instagram", "x", "tiktok", "youtube"] do
      assert :ok =
               Health.validate_publishable(
                 %{
                   platform: platform,
                   is_active: true,
                   token_expires_at: ~U[2020-01-01 00:00:00Z]
                 },
                 platform
               )
    end
  end

  test "disconnected accounts require reconnect even with a future token expiry" do
    assert {:error, :token_expired, message} =
             Health.validate_publishable(
               %{
                 is_active: false,
                 token_expires_at: ~U[2099-01-01 00:00:00Z]
               },
               "TikTok"
             )

    assert message =~ "disconnected"
  end

  test "generic provider errors are not mistaken for account authentication failures" do
    for message <- [
          "Invalid API token",
          "Unauthorized API key",
          "Upload URL expired",
          "Author name is required",
          "Token budget exceeded"
        ] do
      refute Health.social_token_expired_error?(message)
    end

    for message <- [
          "Invalid refresh token",
          "Access token has expired",
          "invalid_grant",
          "The connected social account needs to be reconnected."
        ] do
      assert Health.social_token_expired_error?(%{message: message})
    end
  end
end
