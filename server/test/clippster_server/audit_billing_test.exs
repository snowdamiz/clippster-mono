defmodule ClippsterServer.AuditBillingTest do
  use ClippsterServer.DataCase
  import ClippsterServer.AccountsFixtures

  alias ClippsterServer.{
    Organizations,
    OrganizationSubscriptions,
    Subscriptions,
    Credits,
    ClipperProfiles
  }

  alias ClippsterServer.Campaigns.Campaign

  defmodule StripeTransport do
    def request(method, url, _, body, _) do
      send(self(), {:stripe, method, URI.parse(url).path, body})

      if String.ends_with?(url, "sub_fail") do
        {:ok, 400, [],
         Jason.encode!(%{error: %{type: "invalid_request_error", message: "test failure"}})}
      else
        {:ok, 200, [], Jason.encode!(%{object: "subscription", id: "sub_team"})}
      end
    end
  end

  defp fake_stripe do
    previous = Application.fetch_env(:stripity_stripe, :http_module)
    Application.put_env(:stripity_stripe, :http_module, StripeTransport)

    on_exit(fn ->
      case previous do
        :error -> Application.delete_env(:stripity_stripe, :http_module)
        {:ok, mod} -> Application.put_env(:stripity_stripe, :http_module, mod)
      end
    end)
  end

  test "period-end cancellation preserves dates and sends the provider flag", %{org: org} do
    fake_stripe()

    {:ok, _} =
      OrganizationSubscriptions.create_crypto_subscription(org.id, "enterprise_ai", "team")

    org =
      Repo.reload!(org)
      |> change(stripe_subscription_id: "sub_team", subscription_renewal_method: "stripe")
      |> Repo.update!()

    {:ok, _} = OrganizationSubscriptions.add_addon_crypto(org.id, "seats_5_ai", "team-addon")

    addon =
      Repo.get_by!(OrganizationSubscriptions.OrganizationSubscriptionAddon,
        organization_id: org.id
      )

    addon |> change(stripe_subscription_id: "sub_addon") |> Repo.update!()
    assert {:ok, updated} = OrganizationSubscriptions.cancel_subscription(org.id)
    assert updated.subscription_end_date == org.subscription_end_date

    personal =
      active_creator_fixture()
      |> change(stripe_subscription_id: "sub_solo", subscription_renewal_method: "stripe")
      |> Repo.update!()

    assert {:ok, cancelled} = Subscriptions.cancel_subscription(personal.id)
    assert cancelled.subscription_end_date == personal.subscription_end_date

    for id <- ["sub_team", "sub_addon", "sub_solo"] do
      assert_received {:stripe, :post, path, body}
      assert String.ends_with?(path, "/subscriptions/" <> id)
      assert URI.decode_query(body)["cancel_at_period_end"] == "true"
    end
  end

  test "provider failure blocks deletion and success retries immediately", %{org: org, user: user} do
    fake_stripe()
    org = org |> change(stripe_subscription_id: "sub_fail") |> Repo.update!()
    assert {:error, :billing_cancellation_failed} = Organizations.delete_organization(org, user)
    org = Repo.reload!(org) |> change(stripe_subscription_id: "sub_team") |> Repo.update!()
    assert {:ok, _} = Organizations.delete_organization(org, user)
    assert_received {:stripe, :delete, _, _}
    refute Repo.reload(org)
  end

  setup do
    user = google_user_fixture()
    {:ok, org} = Organizations.create_organization(user, %{name: "Audit team"})
    %{user: user, org: org}
  end

  test "renewal applies the queued team tier once", %{org: org} do
    {:ok, _} =
      OrganizationSubscriptions.create_crypto_subscription(org.id, "enterprise_ai", "team")

    pending =
      Repo.reload!(org) |> change(pending_subscription_tier: "enterprise_base") |> Repo.update!()

    assert pending.subscription_tier == "enterprise_ai"
    start = DateTime.to_unix(pending.subscription_end_date)

    assert {:ok, _} =
             OrganizationSubscriptions.renew_subscription(org.id, period_start_unix: start)

    assert Repo.reload!(org).subscription_tier == "enterprise_base"
    refute Repo.reload!(org).pending_subscription_tier

    assert {:ok, :already_renewed} =
             OrganizationSubscriptions.renew_subscription(org.id, period_start_unix: start)
  end

  test "affiliate earns commissions on a pack and first subscription", %{user: buyer} do
    alias ClippsterServer.Affiliates
    owner = google_user_fixture()

    {:ok, affiliate} =
      Affiliates.create_affiliate(
        owner.id,
        %{
          referral_code: "audit123",
          credit_pack_commission_enabled: true,
          credit_pack_commission_pct: Decimal.new(10),
          signup_commission_pct: Decimal.new(20)
        },
        owner.id
      )

    buyer |> change(referred_by_affiliate_id: affiliate.id) |> Repo.update!()
    assert {:ok, pack} = Affiliates.record_credit_pack_commission(buyer.id, Decimal.new(40))
    assert Decimal.equal?(pack.commission_usd, 4)

    assert {:ok, signup} =
             Affiliates.record_signup_commission(buyer.id, "creator", Decimal.new(30))

    assert Decimal.equal?(signup.commission_usd, 6)
  end

  test "negative allocations fail, cancellation and processing errors restore team funds once", %{
    user: u,
    org: org
  } do
    {:ok, _} = Organizations.add_organization_credits(org.id, 100)

    assert {:error, :invalid_amount} =
             Organizations.allocate_credits_to_member(org.id, u.id, -5, u)

    {:ok, _} = Organizations.allocate_credits_to_member(org.id, u.id, 10, u)

    for type <- ["transcription", "clip_detection"] do
      {:ok, job} =
        Credits.charge_job(u.id, 1, [job_type: type, organization_id: org.id], fn ->
          {:ok, debit} = Credits.deduct_credits_with_org_context(u.id, 4, org.id)
          {:ok, 4, debit.funding}
        end)

      assert Decimal.equal?(Organizations.get_member_allocation(org.id, u.id).hours_used, 4)

      if type == "transcription" do
        assert {:ok, _} = Credits.cancel_processing_job(job.job_id, u.id)
      else
        assert {:ok, _} = Credits.fail_processing_job(job.job_id)
      end

      assert {:error, _} = Credits.cancel_processing_job(job.job_id, u.id)
      assert Decimal.equal?(Organizations.get_member_allocation(org.id, u.id).hours_used, 0)
    end

    {:ok, pool} = Organizations.get_organization_credits(org.id)
    assert Decimal.equal?(pool.hours_remaining, 90)
  end

  test "a settled signature cannot activate another account", %{user: u} do
    second = google_user_fixture()
    assert {:ok, _} = Subscriptions.create_crypto_subscription(u.id, "creator", "audit-signature")

    assert {:error, :already_processed} =
             Subscriptions.create_crypto_subscription(second.id, "creator", "audit-signature")
  end

  test "organization renewals count active add-ons once and block unpaid upgrades", %{org: org} do
    {:ok, _} =
      OrganizationSubscriptions.create_crypto_subscription(org.id, "enterprise_ai", "audit-org")

    {:ok, _} = OrganizationSubscriptions.add_addon_crypto(org.id, "seats_5_ai", "audit-addon")

    assert {:error, :payment_required} =
             OrganizationSubscriptions.change_subscription_tier(org.id, "enterprise_unlimited")

    {:ok, before} = Organizations.get_organization_credits(org.id)
    assert {:ok, _} = OrganizationSubscriptions.renew_subscription(org.id)
    {:ok, after_grant} = Organizations.get_organization_credits(org.id)
    assert Decimal.equal?(Decimal.sub(after_grant.hours_remaining, before.hours_remaining), 30000)
  end

  test "renewal honors annual dates and preserves purchased credits through downgrade" do
    user = active_creator_fixture() |> with_credits!(100)
    start = DateTime.to_unix(user.subscription_end_date)
    finish = start + 365 * 86400

    assert {:ok, _} =
             Subscriptions.renew_subscription(user.id,
               period_start_unix: start,
               period_end_unix: finish
             )

    {:ok, balance} = Credits.get_user_balance(user.id)
    assert Decimal.equal?(balance.hours_remaining, 21700)
    user = Repo.reload!(user)
    assert DateTime.to_unix(user.subscription_end_date) == finish
    user |> change(pending_subscription_tier: "basic") |> Repo.update!()
    assert {:ok, _} = Subscriptions.renew_subscription(user.id, period_start_unix: finish)
    assert Repo.reload!(user).subscription_tier == "basic"
    {:ok, balance} = Credits.get_user_balance(user.id)
    assert Decimal.equal?(balance.hours_remaining, 21700)
  end

  test "platform campaigns work without removing ordinary ownership checks", %{org: org} do
    attrs = %{title: "A platform campaign", payment_model: "cpm", status: "active"}
    refute Campaign.create_changeset(%Campaign{}, attrs).valid?

    platform =
      Campaign.create_changeset(%Campaign{}, Map.put(attrs, :is_platform_campaign, true))
      |> Repo.insert!()

    refute ClippsterServer.Campaigns.in_organization?(platform.id, org.id)

    campaign =
      Campaign.create_changeset(%Campaign{}, Map.put(attrs, :organization_id, org.id))
      |> Repo.insert!()

    assert ClippsterServer.Campaigns.in_organization?(campaign.id, org.id)
  end

  test "profile links accept HTTP form keys", %{user: user} do
    {:ok, profile} = ClipperProfiles.get_or_create_profile(user.id)

    assert {:ok, _} =
             ClipperProfiles.add_channel_link(profile.id, %{
               "platform" => "youtube",
               "url" => "https://www.youtube.com/@audit"
             })
  end

  test "invitation lookup hashes only once and rejects a replay", %{user: owner, org: org} do
    alias ClippsterServer.Organizations.OrganizationInvitation
    invited = google_user_fixture()
    token = OrganizationInvitation.generate_token()

    %OrganizationInvitation{}
    |> OrganizationInvitation.create_changeset(%{
      organization_id: org.id,
      invited_by: owner.id,
      role: "member",
      email: invited.email
    })
    |> put_change(:token, OrganizationInvitation.hash_token(token))
    |> Repo.insert!()

    assert {:ok, _} = Organizations.accept_invitation(token, invited)
    assert {:error, :invalid_token} = Organizations.accept_invitation(token, invited)

    assert {:error, :unauthorized} =
             Organizations.update_member_role(org.id, invited.id, "owner", owner)

    assert {:error, :unauthorized} = Organizations.add_member(org.id, invited.id, "owner")
  end

  test "payment completion updates campaign spend once and marks the submission paid", %{
    org: org,
    user: owner
  } do
    alias ClippsterServer.Campaigns
    alias ClippsterServer.Campaigns.{CampaignParticipant, CampaignSubmission}
    user = google_user_fixture()

    campaign =
      Campaign.create_changeset(%Campaign{}, %{
        title: "Paid campaign",
        organization_id: org.id,
        budget: 100
      })
      |> Repo.insert!()

    participant =
      CampaignParticipant.create_changeset(%CampaignParticipant{}, %{
        campaign_id: campaign.id,
        user_id: user.id
      })
      |> Repo.insert!()

    submission =
      CampaignSubmission.create_changeset(%CampaignSubmission{}, %{
        campaign_id: campaign.id,
        participant_id: participant.id,
        user_id: user.id,
        platform: "youtube",
        clip_url: "https://www.youtube.com/watch?v=abc12345678"
      })
      |> Repo.insert!()

    rejected =
      CampaignSubmission.create_changeset(%CampaignSubmission{}, %{
        campaign_id: campaign.id,
        participant_id: participant.id,
        user_id: user.id,
        platform: "youtube",
        clip_url: "https://www.youtube.com/watch?v=abc12345679"
      })
      |> Repo.insert!()

    assert {:ok, _} = Campaigns.reject_submission(rejected, "Outside the brief", owner)
    assert Repo.reload!(rejected).status == "rejected"
    submission = submission |> change(view_count: 1_000_000) |> Repo.update!()
    assert {:ok, submission} = Campaigns.verify_submission(submission, owner)
    assert submission.status == "verified"
    {:ok, payment} = Campaigns.create_payment(submission, 10, owner)

    assert {:ok, _} =
             Campaigns.complete_payment(Campaigns.get_campaign_payment(payment.id), %{}, owner)

    assert {:error, :already_completed} = Campaigns.complete_payment(payment, %{}, owner)
    assert Repo.reload!(submission).status == "paid"
    assert Decimal.equal?(Repo.reload!(campaign).spent, 10)
  end

  test "team pool fallback returns to the pool", %{org: org, user: user} do
    {:ok, _} = Organizations.add_organization_credits(org.id, 12)

    Organizations.get_or_create_member_allocation(org.id, user.id)
    |> change(allow_pool_fallback: true)
    |> Repo.update!()

    {:ok, job} =
      Credits.charge_job(user.id, 1, [organization_id: org.id], fn ->
        {:ok, %{funding: :pool}} = Credits.deduct_credits_with_org_context(user.id, 6, org.id)
        {:ok, 6, :pool}
      end)

    {:ok, _} = Credits.cancel_processing_job(job.job_id, user.id)
    {:ok, pool} = Organizations.get_organization_credits(org.id)
    assert Decimal.equal?(pool.hours_remaining, 12)
  end

  test "paid pack and promo bundle apply real credits", %{user: user, org: org} do
    {:ok, _} =
      Organizations.create_org_credit_transaction_and_add_credits(
        org.id,
        user.id,
        "small",
        10000,
        100,
        nil,
        nil,
        "stripe_audit",
        "stripe",
        stripe_session_id: "audit"
      )

    {:ok, pool} = Organizations.get_organization_credits(org.id)
    assert Decimal.equal?(pool.hours_remaining, 10000)
    assert {:ok, _} = Subscriptions.redeem_promo_bundle(user.id, "creator", 3, 400, 40)
    assert Repo.reload!(user).subscription_renewal_method == "promo_bundle"
  end
end
