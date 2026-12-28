defmodule ClippsterServer.Repo.Migrations.CreateOverlayProjects do
  use Ecto.Migration

  def change do
    create table(:overlay_projects) do
      add :user_id, references(:users, on_delete: :delete_all), null: false
      add :name, :string, null: false
      add :kit, :boolean, null: false, default: false
      add :thumbnail, :text
      add :document, :map, null: false
      add :revision, :integer, null: false, default: 1
      timestamps(type: :utc_datetime_usec)
    end

    create index(:overlay_projects, [:user_id, :kit, :updated_at])
  end
end
