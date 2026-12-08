defmodule ClippsterServer.News.RequestBudget.State do
  use Ecto.Schema
  @primary_key {:scope, :string, autogenerate: false}
  schema "news_api_budgets" do
    field :next_request_at, :utc_datetime_usec
    field :cursor, :integer, default: 0
  end
end

defmodule ClippsterServer.News.RequestBudget.Request do
  use Ecto.Schema

  schema "news_api_requests" do
    field :scope, :string
    field :requested_at, :utc_datetime_usec
  end
end

defmodule ClippsterServer.News.RequestBudget do
  @moduledoc """
  Durable, shared request reservations for TheNewsAPI. Attempts consume budget even
  if HTTP fails. Row locking serializes replicas; restarts do not reset usage.
  """
  import Ecto.Query
  alias ClippsterServer.Repo
  alias __MODULE__.{Request, State}

  @day_seconds 86_400

  def reserve(api_key, now \\ DateTime.utc_now()) do
    scope = scope(api_key)
    daily_budget = daily_budget()
    cutoff = DateTime.add(now, -@day_seconds, :second)

    Repo.transaction(fn ->
      Repo.insert_all(State, [%{scope: scope, cursor: 0}], on_conflict: :nothing)
      state = Repo.one!(from s in State, where: s.scope == ^scope, lock: "FOR UPDATE")

      used =
        Repo.aggregate(
          from(r in Request, where: r.scope == ^scope and r.requested_at > ^cutoff),
          :count
        )

      cond do
        daily_budget <= 0 ->
          Repo.rollback(:budget_disabled)

        used >= daily_budget ->
          Repo.rollback(:daily_budget_exhausted)

        state.next_request_at && DateTime.compare(now, state.next_request_at) == :lt ->
          Repo.rollback({:not_due, DateTime.diff(state.next_request_at, now, :millisecond)})

        true ->
          # Spread the allowance over the day instead of exhausting it in the morning.
          interval = max(25 * 60, div(@day_seconds + daily_budget - 1, daily_budget) + 1)
          Repo.insert!(%Request{scope: scope, requested_at: now})

          state
          |> Ecto.Changeset.change(
            next_request_at: DateTime.add(now, interval, :second),
            cursor: state.cursor + 1
          )
          |> Repo.update!()

          Repo.delete_all(
            from r in Request,
              where:
                r.scope == ^scope and
                  r.requested_at < ^DateTime.add(now, -2 * @day_seconds, :second)
          )

          state.cursor
      end
    end)
  end

  def block(api_key, seconds) do
    next = DateTime.add(DateTime.utc_now(), seconds, :second)
    scope = scope(api_key)

    Repo.update_all(from(s in State, where: s.scope == ^scope and s.next_request_at < ^next),
      set: [next_request_at: next]
    )

    :ok
  end

  # One request is deliberately left unused. Set the allowance to the actual plan,
  # not to the desired fetch frequency. The default matches the user's 25/day plan.
  def daily_budget do
    config = Application.get_env(:clippster_server, :thenewsapi, [])
    max(Keyword.get(config, :daily_request_limit, 25) - 1, 0)
  end

  defp scope(api_key), do: :crypto.hash(:sha256, api_key) |> Base.encode16(case: :lower)
end
