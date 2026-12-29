defmodule ClippsterServer.Repo.Migrations.AddVideoProduction do
  use Ecto.Migration

  def change do
    alter table(:ai_chat_sessions) do
      add :production, :map, null: false, default: %{}
    end
  end
end
