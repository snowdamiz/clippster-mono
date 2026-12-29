defmodule ClippsterServer.SubscriptionOffersTest do
  use ClippsterServer.DataCase, async: false

  import ClippsterServer.AccountsFixtures
  import Plug.Conn
  import Swoosh.TestAssertions

  alias ClippsterServer.{AdminMessaging, PromoCodes}
  alias ClippsterServer.AdminMessaging.EmailCampaignRecipient
  alias ClippsterServer.Auth.TokenGenerator
  alias ClippsterServer.Subscriptions.Subscription
  alias ClippsterServerWeb.{StripeController, SubscriptionController}

  @webhook_secret "whsec_subscription_offer_integration_test"

  defmodule StripeStub do
    def request(method, url, _headers, body, _opts) do
      path = URI.parse(url).path
      params = if method == :post, do: URI.decode_query(IO.iodata_to_binary(body)), else: %{}
      send(self(), {:stripe_request, method, path, params})

      {status, payload} =
        case {method, path} do
          {:get, "/v1/coupons/" <> _id} ->
            {404, %{error: %{type: "invalid_request_error", code: "resource_missing"}}}

          {:post, "/v1/coupons"} ->
            {200, %{object: "coupon", id: params["id"]}}

          {:post, "/v1/customers"} ->
            {200, %{object: "customer", id: "cus_#{params["metadata[user_id]"]}"}}

          {:post, "/v1/promotion_codes"} ->
            {200, %{object: "promotion_code", id: "promo_#{params["code"]}"}}

          {:post, "/v1/checkout/sessions"} ->
            {200,
             %{object: "checkout.session", id: "cs_test", url: "https://checkout.stripe.com/test"}}
        end

      {:ok, status, [], Jason.encode!(payload)}
    end
  end

  setup do
    keys = [http_module: StripeStub, api_key: "sk_test_subscription_offers"]
    stripe = Application.get_env(:clippster_server, :stripe, [])

    Application.put_env(
      :clippster_server,
      :stripe,
      Keyword.put(stripe, :webhook_secret, @webhook_secret)
    )

    on_exit(fn -> Application.put_env(:clippster_server, :stripe, stripe) end)

    for {key, value} <- keys do
      original = Application.get_env(:stripity_stripe, key)
      Application.put_env(:stripity_stripe, key, value)

      on_exit(fn ->
        if original,
          do: Application.put_env(:stripity_stripe, key, original),
          else: Application.delete_env(:stripity_stripe, key)
      end)
    end

    :ok
  end

  test "selected recipients get unique customer-bound Stripe codes and checkout redemption is attributed" do
    sender = google_user_fixture()
    first = google_user_fixture()
    second = google_user_fixture()
    suppressed = google_user_fixture()
    unselected = google_user_fixture()
    {:ok, _} = AdminMessaging.suppress_email(suppressed.email)

    params = campaign("never_subscribed", [first.id, second.id, suppressed.id])

    assert {:ok, %{recipient_count: 2, suppressed_count: 1}} =
             AdminMessaging.preview_campaign(params)

    assert {:ok, campaign, %{queued: true}} = AdminMessaging.send_campaign(params, sender.id)
    assert_no_email_sent()
    AdminMessaging.process_queued_campaigns()

    assert {:ok, %{recipients: [first_row, second_row], redeemed_count: 0}} =
             AdminMessaging.campaign_report(campaign.id)

    assert first_row.email == first.email
    assert second_row.email == second.email
    assert first_row.status == "sent"
    assert second_row.status == "sent"
    assert first_row.code != second_row.code

    assert_receive {:stripe_request, :post, "/v1/coupons",
                    %{"percent_off" => "30", "duration_in_months" => "3"}}

    refute_received {:stripe_request, :post, "/v1/coupons", _}

    assert_receive {:stripe_request, :post, "/v1/promotion_codes",
                    %{"customer" => customer, "max_redemptions" => "1"}}

    assert customer == "cus_#{first.id}"

    assert_email_sent(fn email ->
      assert email.html_body =~ "/signup?promo=#{first_row.code}"
      true
    end)

    assert {:error, :offer_not_available} =
             PromoCodes.validate_promo(first_row.code, "creator", unselected.id)

    assert {:error, :offer_not_available} =
             PromoCodes.validate_promo(first_row.code, "creator", first.id, :crypto)

    assert {:error, :tier_not_allowed} =
             PromoCodes.validate_promo(first_row.code, "pro", first.id)

    invalid = checkout(first, first_row.code, "yearly")
    assert invalid.status == 400
    refute_received {:stripe_request, :post, "/v1/checkout/sessions", _}

    assert checkout(unselected, first_row.code, "monthly").status == 400
    refute_received {:stripe_request, :post, "/v1/checkout/sessions", _}

    assert checkout(first, first_row.code, "monthly").status == 200
    assert_receive {:stripe_request, :post, "/v1/checkout/sessions", checkout_params}
    assert checkout_params["customer"] == customer
    assert checkout_params["discounts[0][promotion_code]"] == "promo_#{first_row.code}"

    # Reuse the existing code when a provider failure is retried.
    recipient = Repo.get_by!(EmailCampaignRecipient, offer_code: second_row.code)
    Repo.update!(Ecto.Changeset.change(recipient, status: "failed"))
    assert {:ok, _, %{queued: true}} = AdminMessaging.retry_failed_recipients(campaign.id)
    AdminMessaging.process_queued_campaigns()
    assert {:ok, %{recipients: [_, retried]}} = AdminMessaging.campaign_report(campaign.id)
    assert retried.code == second_row.code
    assert retried.status == "sent"

    payload = %{
      object: "event",
      type: "checkout.session.completed",
      data: %{
        object: %{
          object: "checkout.session",
          subscription: "sub_test_first",
          customer: customer,
          payment_status: "paid",
          amount_total: 3499,
          metadata: %{
            user_id: to_string(first.id),
            type: "subscription",
            subscription_tier: "creator",
            promo_code_id: checkout_params["metadata[promo_code_id]"]
          }
        }
      }
    }

    assert webhook(payload).status == 200
    assert webhook(payload).status == 200

    assert {:ok, %{recipients: [redeemed, untouched], redeemed_count: 1}} =
             AdminMessaging.campaign_report(campaign.id)

    assert redeemed.email == first.email
    assert redeemed.redeemed_at
    assert [used] = PromoCodes.list_promo_codes(%{search: first_row.code})
    assert used.redemption_count == 1
    assert redeemed.purchased_at
    assert Decimal.positive?(redeemed.revenue_usd)
    refute untouched.redeemed_at
    assert Repo.aggregate(Subscription, :count) == 1
    assert Repo.aggregate(ClippsterServer.PromoCodes.PromoRedemption, :count) == 1
  end

  test "win-back includes ended cancellations and excludes users still in their paid period" do
    now = DateTime.utc_now() |> DateTime.truncate(:second)
    eligible = google_user_fixture()
    still_active = google_user_fixture()
    never = google_user_fixture()

    Repo.insert!(%Subscription{
      user_id: eligible.id,
      status: "expired",
      subscription_tier: "starter",
      cancelled_at: now,
      payment_method: "stripe",
      start_date: DateTime.add(now, -40, :day),
      end_date: DateTime.add(now, -10, :day)
    })

    still_active
    |> Ecto.Changeset.change(
      subscription_status: "cancelled",
      subscription_end_date: DateTime.add(now, 3, :day),
      subscription_renewal_method: "stripe"
    )
    |> Repo.update!()

    ids = [eligible.id, still_active.id, never.id]

    assert {:ok, %{recipients: [%{user_id: eligible_id}]}} =
             AdminMessaging.preview_campaign(campaign("win_back", ids))

    assert eligible_id == eligible.id

    assert {:ok, %{recipients: [%{user_id: never_id}]}} =
             AdminMessaging.preview_campaign(campaign("never_subscribed", ids))

    assert never_id == never.id
  end

  test "a recipient without an account can claim only after verifying the emailed address" do
    sender = google_user_fixture()

    params =
      campaign("never_subscribed", []) |> Map.put("recipient_emails", "new-person@example.com")

    assert {:ok, campaign, %{queued: true}} = AdminMessaging.send_campaign(params, sender.id)
    AdminMessaging.process_queued_campaigns()
    recipient = Repo.get_by!(EmailCampaignRecipient, campaign_id: campaign.id)
    assert recipient.status == "sent"
    assert is_nil(recipient.user_id)

    Repo.insert!(%ClippsterServer.PromoCodes.PromoCode{
      code: "MANUAL",
      created_by_admin_id: sender.id,
      percent_off: 20,
      duration_kind: "once",
      allowed_tiers: ["creator"]
    })

    assert [manual] = PromoCodes.list_promo_codes(%{search: "MANUAL"})
    refute manual.unclaimed
    assert manual.is_active
    assert [pending] = PromoCodes.list_promo_codes(%{search: recipient.offer_code})
    assert pending.unclaimed
    refute pending.is_active
    assert pending.recipient_email == recipient.email
    assert pending.created_by_admin.id == sender.id
    assert pending.percent_off == 30
    assert pending.redemption_count == 0
    refute_received {:stripe_request, :post, "/v1/promotion_codes", _}

    wrong_user = google_user_fixture()

    assert {:error, :offer_not_available} =
             PromoCodes.subscription_offer(recipient.offer_code, wrong_user.id)

    user = email_user_fixture(email: recipient.email)
    unverified = Repo.update!(Ecto.Changeset.change(user, email_verified: false))

    assert {:error, :offer_not_available} =
             PromoCodes.subscription_offer(recipient.offer_code, user.id)

    Repo.update!(Ecto.Changeset.change(unverified, email_verified: true))
    assert {:ok, offer} = PromoCodes.subscription_offer(recipient.offer_code, user.id)
    assert offer.percent == 30
    assert [issued] = PromoCodes.list_promo_codes(%{search: recipient.email})
    refute issued.unclaimed
    assert issued.code == pending.code
    assert issued.is_active
    assert Repo.get!(EmailCampaignRecipient, recipient.id).user_id == user.id
    assert_receive {:stripe_request, :post, "/v1/promotion_codes", %{"customer" => customer}}
    assert customer == "cus_#{user.id}"
    assert checkout(user, recipient.offer_code, "monthly").status == 200
  end

  test "win-back includes naturally expired paid subscriptions with plan and end date" do
    user = google_user_fixture()
    ended = DateTime.utc_now() |> DateTime.truncate(:second) |> DateTime.add(-10, :day)

    Repo.insert!(%Subscription{
      user_id: user.id,
      status: "expired",
      subscription_tier: "creator",
      payment_method: "crypto",
      start_date: DateTime.add(ended, -30, :day),
      end_date: ended
    })

    assert {:ok, %{recipients: [row]}} =
             AdminMessaging.preview_campaign(campaign("win_back", [user.id]))

    assert row.previous_plan == "creator"
    assert row.ended_at == ended
  end

  test "a marketing sender leaves account verification on the support domain" do
    original = Application.get_env(:clippster_server, :email_auth, [])
    on_exit(fn -> Application.put_env(:clippster_server, :email_auth, original) end)

    Application.put_env(
      :clippster_server,
      :email_auth,
      Keyword.put(original, :marketing_from, "hello@news.example.com")
    )

    email =
      ClippsterServer.Emails.admin_broadcast_email("user@example.com", "Test", "<p>Hello</p>")

    assert {_, "hello@news.example.com"} = email.from
    assert {_, "support@clippster.app"} = email.reply_to
    verification = ClippsterServer.Emails.verification_email("user@example.com", "123456", "test")
    assert {_, "support@clippster.app"} = verification.from
  end

  @endpoint ClippsterServerWeb.Endpoint
  import Phoenix.ConnTest, only: [post: 3]

  test "signed delivery, open and click events are idempotent and scoped to one message" do
    secret = "campaign-test-key"
    prior = System.get_env("RESEND_WEBHOOK_SECRET")
    System.put_env("RESEND_WEBHOOK_SECRET", "whsec_" <> Base.encode64(secret))

    on_exit(fn ->
      if prior,
        do: System.put_env("RESEND_WEBHOOK_SECRET", prior),
        else: System.delete_env("RESEND_WEBHOOK_SECRET")
    end)

    sender = google_user_fixture()

    params =
      campaign("never_subscribed", []) |> Map.put("recipient_emails", "visitor@example.com")

    assert {:ok, campaign, _} = AdminMessaging.send_campaign(params, sender.id)
    AdminMessaging.process_queued_campaigns()
    r = Repo.get_by!(EmailCampaignRecipient, campaign_id: campaign.id)

    send_event = fn event_id, kind, offset, key ->
      ts = Integer.to_string(System.system_time(:second) + offset)

      raw =
        Jason.encode!(%{
          type: "email." <> kind,
          created_at: DateTime.utc_now(),
          data: %{
            email_id: "message-1",
            click: %{link: "https://clippster.app/signup?promo=private"}
          }
        })

      sig = :crypto.mac(:hmac, :sha256, key, [event_id, ".", ts, ".", raw]) |> Base.encode64()

      Phoenix.ConnTest.build_conn()
      |> put_req_header("content-type", "application/json")
      |> put_req_header("svix-id", event_id)
      |> put_req_header("svix-timestamp", ts)
      |> put_req_header("svix-signature", "v1," <> sig)
      |> post("/api/resend/webhook", raw)
    end

    assert send_event.("fake", "opened", 0, "other").status == 401
    assert send_event.("stale", "opened", -600, secret).status == 401
    assert send_event.("delivery", "delivered", 0, secret).status == 204
    Repo.update!(Ecto.Changeset.change(r, resend_id: "message-1"))

    for id <- ~w(open1 open1 open2),
        do: assert(send_event.(id, "opened", 0, secret).status == 204)

    assert send_event.("clicked", "clicked", 0, secret).status == 204
    assert {:ok, %{recipients: [row]}} = AdminMessaging.campaign_report(campaign.id)
    assert row.delivered_at
    assert row.open_count == 2
    assert [%{destination: "clippster.app/signup"}] = row.clicks
    refute row.purchased_at
  end

  defp campaign(audience, ids) do
    %{
      "audience" => audience,
      "recipient_ids" => ids,
      "subject" => "A Clippster offer",
      "body" => "<p>Here is a discount on a monthly plan.</p>",
      "offer" => %{
        "percent" => 30,
        "months" => 3,
        "tiers" => ["creator"],
        "prefix" => "TEST",
        "button" => "Claim offer"
      }
    }
  end

  defp checkout(user, code, interval) do
    {:ok, token} = TokenGenerator.generate_token(%{"user_id" => user.id, "sub" => user.email})

    conn =
      Phoenix.ConnTest.build_conn()
      |> put_req_header("authorization", "Bearer #{token}")
      |> ClippsterServerWeb.AuthPlug.call([])

    SubscriptionController.create_checkout(conn, %{
      "tier" => "creator",
      "promo_code" => code,
      "billing_interval" => interval
    })
  end

  defp webhook(payload) do
    body = Jason.encode!(payload)
    timestamp = System.system_time(:second)

    digest =
      :crypto.mac(:hmac, :sha256, @webhook_secret, "#{timestamp}.#{body}")
      |> Base.encode16(case: :lower)

    Phoenix.ConnTest.build_conn()
    |> put_req_header("stripe-signature", "t=#{timestamp},v1=#{digest}")
    |> assign(:raw_body, body)
    |> StripeController.webhook(%{})
  end
end
