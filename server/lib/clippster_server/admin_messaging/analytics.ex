defmodule ClippsterServer.AdminMessaging.Analytics do
  @moduledoc "Campaign delivery events and post-send account activity."
  import Ecto.Query
  alias ClippsterServer.Accounts.User
  alias ClippsterServer.AdminMessaging.EmailCampaignRecipient
  alias ClippsterServer.PromoCodes.{PromoCode, PromoRedemption}
  alias ClippsterServer.Credits.CreditTransaction
  alias ClippsterServer.Subscriptions.Subscription
  alias ClippsterServer.Repo

  @events ~w(delivered opened clicked bounced complained)
  @window_days 30

  def record(event_id, %{
        "type" => "email." <> kind,
        "created_at" => time,
        "data" => %{"email_id" => id} = data
      })
      when kind in @events and is_binary(id) and is_binary(time) do
    # A webhook can arrive before the send worker commits the provider ID.
    # Never persist message bodies, email addresses, IPs or token-bearing URLs.
    with {:ok, at, _} <- DateTime.from_iso8601(time) do
      Repo.insert_all(
        "campaign_email_events",
        [
          %{
            event_id: event_id,
            resend_id: id,
            kind: kind,
            occurred_at: at,
            destination: destination(get_in(data, ["click", "link"]))
          }
        ], on_conflict: :nothing)
    end
  end

  def record(_, _), do: :ignored

  defp destination(link) when is_binary(link) do
    case URI.parse(link) do
      %URI{host: host, path: path} when is_binary(host) ->
        route = if path in ["/", "/signup", "/login", "/account/billing"], do: path, else: ""
        String.slice(host <> route, 0, 255)

      _ ->
        nil
    end
  end

  defp destination(_), do: nil

  def report(campaign_id) do
    events =
      Repo.all(
        from e in "campaign_email_events",
          join: r in EmailCampaignRecipient,
          on: r.resend_id == e.resend_id,
          where: r.campaign_id == ^campaign_id,
          order_by: e.occurred_at,
          select: {r.id, e.kind, type(e.occurred_at, :utc_datetime_usec), e.destination}
      )
      |> Enum.group_by(&elem(&1, 0))

    # Group separately so repeated events and purchases cannot multiply revenue.
    audience =
      from r in EmailCampaignRecipient,
        left_join: u in User,
        on: fragment("lower(?)", u.email) == r.email,
        where: r.campaign_id == ^campaign_id

    subscriptions =
      from s in Subscription,
        where: s.payment_method in ["stripe", "crypto", "promo_bundle"] and s.amount_usd > 0,
        select: %{user_id: s.user_id, paid_at: s.inserted_at, amount: s.amount_usd}

    credits =
      from c in CreditTransaction,
        where: c.status == "confirmed" and c.amount_usd > 0,
        select: %{user_id: c.user_id, paid_at: c.inserted_at, amount: c.amount_usd}

    payments = union_all(subscriptions, ^credits)

    purchases =
      Repo.all(
        from [r, u] in audience,
          join: p in subquery(payments),
          on: p.user_id == u.id,
          where:
            r.status == "sent" and p.paid_at >= r.sent_at and
              p.paid_at < datetime_add(r.sent_at, @window_days, "day"),
          group_by: r.id,
          select: {r.id, {min(p.paid_at), sum(p.amount)}}
      )
      |> Map.new()

    rows =
      Repo.all(
        from [r, u] in audience,
          left_join: p in PromoCode,
          on: p.campaign_recipient_id == r.id,
          left_join: d in PromoRedemption,
          on: d.promo_code_id == p.id and d.user_id == r.user_id and is_nil(d.organization_id),
          group_by: [r.id, p.code],
          order_by: r.id,
          select: %{
            id: r.id,
            email: r.email,
            status: r.status,
            sent_at: r.sent_at,
            tracked: not is_nil(r.resend_id),
            code: coalesce(p.code, r.offer_code),
            redeemed_at: min(d.redeemed_at),
            error: r.error,
            registered: min(u.inserted_at)
          }
      )
      |> Enum.map(fn row ->
        {paid_at, amount} = Map.get(purchases, row.id, {nil, nil})
        history = Map.get(events, row.id, [])
        opens = for {_, "opened", at, _} <- history, do: at
        clicks = for {_, "clicked", at, url} <- history, do: %{at: at, destination: url}

        row
        |> Map.drop([:id, :registered])
        |> Map.merge(%{
          signed_up_at: signup(row),
          purchased_at: paid_at,
          revenue_usd: amount,
          delivered_at: first_event(history, "delivered"),
          bounced_at: first_event(history, "bounced"),
          complained_at: first_event(history, "complained"),
          open_count: length(opens),
          first_opened_at: List.first(opens),
          last_opened_at: List.last(opens),
          clicks: clicks
        })
      end)

    %{
      recipients: rows,
      redeemed_count: Enum.count(rows, & &1.redeemed_at),
      window_days: @window_days
    }
  end

  defp first_event(history, kind),
    do: Enum.find_value(history, fn {_, k, at, _} -> if k == kind, do: at end)

  defp signup(%{status: "sent", registered: %DateTime{} = at, sent_at: %DateTime{} = sent}) do
    if DateTime.diff(at, sent) in 0..(@window_days * 86400 - 1), do: at
  end

  defp signup(_), do: nil
end
