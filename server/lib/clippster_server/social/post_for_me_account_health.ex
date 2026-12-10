defmodule ClippsterServer.Social.PostForMeAccountHealth do
  @moduledoc """
  Post For Me account connection health: sync provider status, validate publish readiness,
  and normalize reconnect messaging.
  """

  alias ClippsterServer.Social.Providers.PostForMe

  @reconnect_suffix "Reconnect in Account Connections, then try again."

  def reconnect_suffix, do: @reconnect_suffix

  def token_expired_message(platform_label) do
    "Your #{platform_label} connection has expired. #{@reconnect_suffix}"
  end

  def disconnected_message(platform_label) do
    "Your #{platform_label} connection is disconnected. #{@reconnect_suffix}"
  end

  def provider_connected?(%{status: "connected"}), do: true
  def provider_connected?(%{status: :connected}), do: true
  def provider_connected?(%{status: "disconnected"}), do: false
  def provider_connected?(%{status: :disconnected}), do: false
  def provider_connected?(_), do: true

  def provider_disconnected?(provider_account), do: not provider_connected?(provider_account)

  def provider_status_attrs(provider_account) do
    %{
      is_active: provider_connected?(provider_account),
      token_expires_at:
        ClippsterServer.Social.PostForMeConnectionSync.extract_token_expires_at(provider_account)
    }
  end

  # Post For Me owns access-token renewal. A past expiry is not a disconnect.
  def validate_publishable(account, platform_label) do
    if Map.get(account, :is_active, true) do
      :ok
    else
      {:error, :token_expired, disconnected_message(platform_label)}
    end
  end

  def social_token_expired_error?(%{message: message}) when is_binary(message) do
    social_token_expired_error?(message)
  end

  def social_token_expired_error?(message) when is_binary(message) do
    normalized = String.downcase(message)

    Enum.any?(
      [
        "access token expired",
        "access token has expired",
        "refresh token expired",
        "refresh token has expired",
        "invalid access token",
        "invalid refresh token",
        "invalid_grant",
        "account is disconnected",
        "account disconnected",
        "account is not connected",
        "reconnect your account",
        "needs to be reconnected",
        "social_token_expired"
      ],
      &String.contains?(normalized, &1)
    )
  end

  def social_token_expired_error?(_), do: false

  def fetch_provider_account(provider_account_id) when is_binary(provider_account_id) do
    case PostForMe.list_social_accounts(%{id: [provider_account_id]}) do
      {:ok, %{data: [provider_account | _]}} ->
        {:ok, provider_account}

      {:ok, %{data: []}} ->
        {:error, :provider_account_not_found}

      {:ok, _} ->
        {:error, :provider_account_not_found}

      {:error, reason} ->
        {:error, reason}
    end
  end

  def fetch_provider_account(_), do: {:error, :missing_provider_account_id}
end
