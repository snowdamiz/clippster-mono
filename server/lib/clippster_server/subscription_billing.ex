defmodule ClippsterServer.SubscriptionBilling do
  alias ClippsterServer.Repo

  def cancel!("sub_" <> _ = id, mode) do
    result =
      if mode == :period_end,
        do: Stripe.Subscription.update(id, %{cancel_at_period_end: true}),
        else: Stripe.Subscription.cancel(id)

    case result do
      {:ok, _} -> :ok
      {:error, %{code: "resource_missing"}} when mode == :delete -> :ok
      {:error, _} -> Repo.rollback(:billing_cancellation_failed)
    end
  end

  def cancel!(nil, _), do: :ok
  def cancel!("crypto_" <> _, _), do: :ok
  def cancel!(_, _), do: Repo.rollback(:invalid_subscription)

  def next_price(%{subscription_renewal_method: "stripe", stripe_subscription_id: id}, tier, info) do
    with {:ok, sub} <- Stripe.Subscription.retrieve(id),
         [item | _] <- sub.items.data do
      interval = item.price.recurring.interval
      price = round(info.usd * 100 * if(interval in ["year", :year], do: 11, else: 1))

      Stripe.Subscription.update(id, %{
        items: [
          %{
            id: item.id,
            price_data: %{
              currency: "usd",
              product: item.price.product,
              unit_amount: price,
              recurring: %{interval: interval}
            }
          }
        ],
        proration_behavior: "none",
        metadata: %{subscription_tier: tier, monthly_credits: to_string(info.monthly_credits)}
      })
    else
      [] -> {:error, :no_subscription_items}
      error -> error
    end
  end

  def next_price(_, _, _), do: {:ok, nil}
end
