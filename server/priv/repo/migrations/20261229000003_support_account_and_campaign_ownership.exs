defmodule ClippsterServer.Repo.Migrations.SupportAccountAndCampaignOwnership do
  use Ecto.Migration

  def change do
    alter table(:bug_reports) do
      add :user_id, references(:users, on_delete: :nilify_all)
      modify :user_wallet_address, :string, null: true, from: {:string, null: false}
    end

    execute "ALTER TABLE clipping_campaigns ALTER COLUMN organization_id DROP NOT NULL",
            "ALTER TABLE clipping_campaigns ALTER COLUMN organization_id SET NOT NULL"

    create constraint(:clipping_campaigns, :campaign_owner,
             check: "organization_id IS NOT NULL OR is_platform_campaign"
           )
  end
end
