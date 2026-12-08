defmodule ClippsterServer.Repo.Migrations.AddComposeMusicToAiChatSessions do
  use Ecto.Migration

  def change do
    alter table(:ai_chat_sessions) do
      add :compose_music, :boolean, null: false, default: false
    end
  end
end
