defmodule ClippsterServer.Repo.Migrations.AddNewsRequestBudget do
  use Ecto.Migration

  def change do
    create table(:news_api_budgets, primary_key: false) do
      add :scope, :string, primary_key: true
      add :next_request_at, :utc_datetime_usec
      add :cursor, :bigint, null: false, default: 0
    end

    create table(:news_api_requests) do
      add :scope, :string, null: false
      add :requested_at, :utc_datetime_usec, null: false
    end

    create index(:news_api_requests, [:scope, :requested_at])
  end
end
