defmodule ClippsterServer.Repo.Migrations.TrackJobFunding do
  use Ecto.Migration

  def change do
    alter table(:processing_jobs) do
      add :pool_funded, :boolean, default: false, null: false
    end
  end
end
