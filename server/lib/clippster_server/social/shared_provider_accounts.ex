defmodule ClippsterServer.Social.SharedProviderAccounts do
  @moduledoc "Serializes changes to shared posting connections and preserves other users' access."
  import Ecto.Query
  alias ClippsterServer.Repo
  alias ClippsterServer.Campaigns.ClipperSocialAccount
  alias ClippsterServer.Social.SocialAccount
  alias ClippsterServer.Social.Providers.PostForMe

  def transaction(provider_account_id, fun) do
    Repo.transaction(
      fn ->
        lock(provider_account_id)

        case fun.() do
          {:ok, result} -> result
          {:error, reason} -> Repo.rollback(reason)
        end
      end,
      timeout: 120_000
    )
  end

  def lock(id) do
    Repo.query!("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", ["post_for_me:#{id}"])
    :ok
  end

  def delete(account) do
    transaction(account.provider_account_id, fn ->
      with {:ok, deleted} <- Repo.delete(account) do
        unless referenced?(account.provider_account_id) do
          # The local unlink succeeds even if the provider is temporarily unavailable.
          PostForMe.disconnect_social_account(account.provider_account_id)
        end

        {:ok, deleted}
      end
    end)
  end

  defp referenced?(id) do
    Enum.any?([ClipperSocialAccount, SocialAccount], fn schema ->
      Repo.exists?(
        from a in schema,
          where: a.provider == "post_for_me" and a.provider_account_id == ^id
      )
    end)
  end
end
