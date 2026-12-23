defmodule ClippsterServer.Repo.Migrations.TrackCampaignEmailEvents do
  use Ecto.Migration

  def change do
    alter table(:admin_email_campaign_recipients) do
      add :resend_id, :string
    end

    create unique_index(:admin_email_campaign_recipients, [:resend_id])

    create table(:campaign_email_events, primary_key: false) do
      add :event_id, :string, primary_key: true
      add :resend_id, :string, null: false
      add :kind, :string, null: false
      add :occurred_at, :utc_datetime_usec, null: false
      add :destination, :string
    end

    create index(:campaign_email_events, [:resend_id])
  end
end
