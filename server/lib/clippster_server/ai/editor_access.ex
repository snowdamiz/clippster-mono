defmodule ClippsterServer.AI.EditorAccess do
  @moduledoc "Subscription access for creation tools. Video credit checks happen at job submission."
  alias ClippsterServer.AppSettings

  def can_access_video_editor?(%{is_admin: true}), do: true

  def can_access_video_editor?(%{
        subscription_tier: tier,
        subscription_status: status,
        subscription_end_date: %DateTime{} = ends
      })
      when tier in ["basic", "starter", "creator", "pro"] and status in ["active", "cancelled"],
      do: DateTime.compare(ends, DateTime.utc_now()) == :gt

  def can_access_video_editor?(_), do: false

  def can_access_creator_tools?(%{is_admin: true}), do: true

  def can_access_creator_tools?(%{subscription_tier: tier} = user)
      when tier in ["creator", "pro"],
      do: can_access_video_editor?(user)

  def can_access_creator_tools?(_), do: false

  def can_access_image_editor?(nil), do: false

  def can_access_image_editor?(user),
    do: AppSettings.is_image_editor_enabled?() || individual_access?(user)

  defp individual_access?(user) do
    user.is_admin || (user.ai_editor_enabled && user.subscription_tier in ["creator", "pro"])
  end
end
