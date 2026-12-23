defmodule ClippsterServer.PromoCodes do
  @moduledoc """
  Context module for managing promo/discount codes.
  """
  import Ecto.Query, warn: false
  alias ClippsterServer.Repo
  alias ClippsterServer.PromoCodes.PromoCode
  alias ClippsterServer.PromoCodes.PromoRedemption
  alias ClippsterServer.AdminMessaging.{EmailCampaign, EmailCampaignRecipient, SubscriptionOffers}

  # ============================================================================
  # Validation
  # ============================================================================

  @doc """
  Validates a promo code for use with a specific tier and user.
  Returns {:ok, promo_code} if valid, {:error, reason} if invalid.
  """
  def validate_promo(code, tier, user_id, payment_method \\ :stripe) when is_binary(code) do
    normalized_code = String.upcase(String.trim(code))

    case get_active_code(normalized_code) do
      nil ->
        # If not found locally, check if it's a beta invite code in Stripe
        validate_stripe_beta_code(normalized_code, tier, user_id)

      promo ->
        cond do
          !is_active?(promo) ->
            {:error, :inactive_code}

          is_expired?(promo) ->
            {:error, :expired_code}

          promo.campaign_recipient_id &&
              not campaign_offer_allowed?(promo, user_id, payment_method) ->
            {:error, :offer_not_available}

          !tier_allowed?(promo, tier) ->
            {:error, :tier_not_allowed}

          max_redemptions_reached?(promo) ->
            {:error, :max_redemptions_reached}

          user_already_redeemed?(promo.id, user_id) ->
            {:error, :already_redeemed}

          true ->
            {:ok, promo}
        end
    end
  end

  defp campaign_offer_allowed?(_promo, _user_id, :crypto), do: false

  defp campaign_offer_allowed?(promo, user_id, :stripe) do
    audience =
      Repo.one(
        from r in EmailCampaignRecipient,
          join: c in EmailCampaign,
          on: c.id == r.campaign_id,
          where: r.id == ^promo.campaign_recipient_id and r.user_id == ^user_id,
          select: c.audience
      )

    SubscriptionOffers.audience?(audience) and
      SubscriptionOffers.recipient_eligible?(audience, user_id)
  end

  def subscription_offer(code, user_id) when is_binary(code) do
    normalized = code |> String.trim() |> String.upcase()

    if is_nil(get_active_code(normalized)), do: SubscriptionOffers.claim(normalized, user_id)

    with %PromoCode{campaign_recipient_id: id, allowed_tiers: [tier | _]} when not is_nil(id) <-
           get_active_code(normalized),
         {:ok, promo} <- validate_promo(normalized, tier, user_id) do
      {:ok,
       %{
         code: promo.code,
         percent: promo.percent_off,
         months: promo.duration_months,
         tiers: promo.allowed_tiers
       }}
    else
      _ -> {:error, :offer_not_available}
    end
  end

  @doc """
  Validates a promo code for use with an organization.
  Type can be :subscription (for org subscription tiers) or :credit_pack (for credit packs).
  Returns {:ok, promo_code} if valid, {:error, reason} if invalid.
  """
  def validate_org_promo(code, tier_or_pack, organization_id, type \\ :subscription)
      when is_binary(code) and type in [:subscription, :credit_pack] do
    normalized_code = String.upcase(String.trim(code))

    case get_active_code(normalized_code) do
      nil ->
        {:error, :invalid_code}

      promo ->
        cond do
          !is_active?(promo) ->
            {:error, :inactive_code}

          is_expired?(promo) ->
            {:error, :expired_code}

          !org_tier_or_pack_allowed?(promo, tier_or_pack, type) ->
            {:error, :tier_not_allowed}

          max_redemptions_reached?(promo) ->
            {:error, :max_redemptions_reached}

          org_already_redeemed?(promo.id, organization_id) ->
            {:error, :already_redeemed}

          true ->
            {:ok, promo}
        end
    end
  end

  # ============================================================================
  # CRUD Operations
  # ============================================================================

  @doc """
  Creates a new promo code with Stripe integration.
  Returns {:ok, promo_code} or {:error, changeset}.
  """
  def create_promo_code(attrs, admin_id) do
    Repo.transaction(fn ->
      # Normalize and validate code
      attrs =
        attrs
        |> Map.put("code", normalize_code(attrs["code"] || attrs[:code]))
        |> Map.put("created_by_admin_id", admin_id)

      # Create local promo code
      changeset = %PromoCode{} |> PromoCode.create_changeset(attrs)

      unless changeset.valid? do
        Repo.rollback(changeset)
      end

      promo_type = Ecto.Changeset.get_field(changeset, :promo_type, "percent")

      case promo_type do
        "bundle" ->
          case Repo.insert(changeset) do
            {:ok, promo} -> promo
            {:error, reason} -> Repo.rollback(reason)
          end

        _ ->
          # Create Stripe coupon for percentage discounts
          with {:ok, promo} <- Repo.insert(changeset),
               {:ok, stripe_coupon_id} <- create_stripe_coupon(promo),
               {:ok, stripe_promo_code_id} <-
                 create_stripe_promotion_code(promo, stripe_coupon_id) do
            # Update promo code with Stripe IDs
            {:ok, updated_promo} =
              promo
              |> PromoCode.create_changeset(%{
                stripe_coupon_id: stripe_coupon_id,
                stripe_promo_code_id: stripe_promo_code_id
              })
              |> Repo.update()

            updated_promo
          else
            {:error, reason} -> Repo.rollback(reason)
            error -> Repo.rollback(error)
          end
      end
    end)
  end

  @doc """
  Updates a promo code.
  Only allows updating certain fields (not the code or percent off).
  Returns {:ok, promo_code} or {:error, changeset}.
  """
  def update_promo_code(%PromoCode{} = promo, attrs) do
    promo
    |> PromoCode.update_changeset(attrs)
    |> Repo.update()
  end

  @doc """
  Toggles the active status of a promo code.
  Also updates Stripe if needed.
  Returns {:ok, promo_code} or {:error, changeset}.
  """
  def toggle_active(%PromoCode{} = promo, active?) do
    Repo.transaction(fn ->
      # Update local
      {:ok, updated_promo} =
        promo
        |> PromoCode.update_changeset(%{is_active: active?})
        |> Repo.update()

      # Bundle promos are tracked locally only (no Stripe promotion code)
      if is_nil(promo.stripe_promo_code_id) do
        updated_promo
      else
        # Update Stripe promotion code
        if active? do
          case activate_stripe_promotion_code(promo.stripe_promo_code_id) do
            {:ok, _} -> updated_promo
            {:error, reason} -> Repo.rollback(reason)
          end
        else
          case deactivate_stripe_promotion_code(promo.stripe_promo_code_id) do
            {:ok, _} -> updated_promo
            {:error, reason} -> Repo.rollback(reason)
          end
        end
      end
    end)
  end

  @doc """
  Lists promo codes with optional filters.
  Filters: is_active (boolean), tier (string), expired (boolean), search (string)
  """
  def list_promo_codes(filters \\ %{}) do
    counts =
      from d in PromoRedemption,
        group_by: d.promo_code_id,
        select: %{id: d.promo_code_id, total: count(d.id)}

    # One snapshot prevents a concurrent claim from hiding or duplicating a code.
    now = DateTime.utc_now()

    Repo.all(
      from p in PromoCode,
        full_join: r in EmailCampaignRecipient,
        on: r.id == p.campaign_recipient_id,
        left_join: c in EmailCampaign,
        on: c.id == r.campaign_id,
        left_join: d in subquery(counts),
        on: d.id == p.id,
        where: not is_nil(p.id) or (not is_nil(r.offer_code) and not is_nil(c.offer)),
        select:
          {p, coalesce(d.total, 0),
           struct(r, [:id, :email, :status, :offer_code, :inserted_at, :updated_at]),
           struct(c, [:subject, :offer, :sent_by])}
    )
    |> Enum.map(fn {promo, total, recipient, campaign} ->
      unclaimed = is_nil(promo) or is_nil(promo.id)
      code = if unclaimed, do: pending_code(campaign, recipient), else: promo

      Map.merge(code, %{
        redemption_count: total,
        recipient_email: recipient && recipient.email,
        send_status: recipient && recipient.status,
        unclaimed: unclaimed
      })
    end)
    |> Enum.filter(fn p ->
      Enum.all?(filters, fn
        {:is_active, value} ->
          to_string(p.is_active) == to_string(value)

        {:tier, tier} ->
          tier in (p.allowed_tiers || [])

        {:expired, value} ->
          to_string(not is_nil(p.redeem_by) and DateTime.before?(p.redeem_by, now)) ==
            to_string(value)

        {:search, term} ->
          Enum.any?(
            [p.code, p.name, p.recipient_email],
            &String.contains?(String.downcase(&1 || ""), String.downcase(term))
          )

        _ ->
          true
      end)
    end)
    |> Enum.sort_by(& &1.inserted_at, {:desc, DateTime})
    |> Repo.preload(:created_by_admin)
  end

  defp pending_code(campaign, recipient) do
    struct(PromoCode, SubscriptionOffers.promo_attrs(campaign, recipient))
    |> Map.merge(%{
      id: "recipient-#{recipient.id}",
      inserted_at: recipient.inserted_at,
      updated_at: recipient.updated_at,
      is_active: false
    })
  end

  @doc """
  Gets a single promo code by ID.
  """
  def get_promo_code(id) do
    case Repo.get(PromoCode, id) do
      nil -> nil
      promo -> load_redemption_count(promo)
    end
  end

  @doc """
  Gets a promo code with detailed statistics.
  """
  def get_promo_with_stats(id) do
    case Repo.get(PromoCode, id) do
      nil ->
        nil

      promo ->
        promo = promo |> Repo.preload(:created_by_admin) |> load_redemption_count()

        # Get redemptions with user info
        redemptions =
          from(r in PromoRedemption,
            where: r.promo_code_id == ^id,
            order_by: [desc: r.redeemed_at],
            preload: [:user]
          )
          |> Repo.all()

        %{promo | redemptions: redemptions}
    end
  end

  # ============================================================================
  # Redemption Tracking
  # ============================================================================

  @doc """
  Creates a redemption record when a promo code is used.
  Returns {:ok, redemption} or {:error, changeset}.
  """
  def create_redemption(promo_code_id, user_id, stripe_data \\ %{}) do
    attrs = %{
      promo_code_id: promo_code_id,
      user_id: user_id,
      stripe_customer_id: Map.get(stripe_data, :customer_id),
      stripe_subscription_id: Map.get(stripe_data, :subscription_id),
      stripe_invoice_id: Map.get(stripe_data, :invoice_id),
      redeemed_at: DateTime.utc_now() |> DateTime.truncate(:second),
      status: "active"
    }

    %PromoRedemption{}
    |> PromoRedemption.create_changeset(attrs)
    |> Repo.insert()
  end

  def record_subscription_checkout_redemption(promo_code_id, user_id, stripe_data) do
    Repo.transaction(fn ->
      promo =
        Repo.one!(from p in PromoCode, where: p.id == ^promo_code_id, lock: "FOR UPDATE")

      if promo.campaign_recipient_id do
        recipient = Repo.get!(EmailCampaignRecipient, promo.campaign_recipient_id)
        if recipient.user_id != user_id, do: Repo.rollback(:offer_not_available)
      end

      existing =
        Repo.one(
          from r in PromoRedemption,
            where:
              r.promo_code_id == ^promo_code_id and r.user_id == ^user_id and
                is_nil(r.organization_id),
            order_by: r.id,
            limit: 1
        )

      if existing do
        :existing
      else
        case create_redemption(promo_code_id, user_id, stripe_data) do
          {:ok, _} -> :recorded
          {:error, reason} -> Repo.rollback(reason)
        end
      end
    end)
  end

  @doc """
  Creates a redemption record when a promo code is used by an organization.
  Returns {:ok, redemption} or {:error, changeset}.
  """
  def create_org_redemption(promo_code_id, organization_id, user_id, stripe_data \\ %{}) do
    attrs = %{
      promo_code_id: promo_code_id,
      organization_id: organization_id,
      user_id: user_id,
      stripe_customer_id: Map.get(stripe_data, :customer_id),
      stripe_subscription_id: Map.get(stripe_data, :subscription_id),
      stripe_invoice_id: Map.get(stripe_data, :invoice_id),
      redeemed_at: DateTime.utc_now() |> DateTime.truncate(:second),
      status: "active"
    }

    %PromoRedemption{}
    |> PromoRedemption.create_changeset(attrs)
    |> Repo.insert()
  end

  @doc """
  Updates the status of a redemption.
  Returns {:ok, redemption} or {:error, changeset}.
  """
  def update_redemption_status(%PromoRedemption{} = redemption, status) do
    redemption
    |> PromoRedemption.update_status_changeset(status)
    |> Repo.update()
  end

  @doc """
  Gets a redemption by Stripe subscription ID.
  """
  def get_redemption_by_subscription(stripe_subscription_id) do
    Repo.get_by(PromoRedemption, stripe_subscription_id: stripe_subscription_id)
  end

  @doc """
  Returns true if the promo is a fixed-price bundle deal.
  """
  def bundle_promo?(%PromoCode{promo_type: "bundle"}), do: true
  def bundle_promo?(_), do: false

  @doc """
  Returns the checkout price in USD for a promo code.
  For bundle promos this is the fixed price; for percent promos it applies the discount.
  """
  def checkout_price_usd(%PromoCode{promo_type: "bundle", fixed_price_cents: cents}, _base_usd)
      when is_integer(cents) do
    cents / 100
  end

  def checkout_price_usd(%PromoCode{percent_off: percent_off}, base_usd)
      when is_number(base_usd) do
    discount = percent_off / 100
    base_usd * (1 - discount)
  end

  @doc """
  Serializes promo code fields for API responses.
  """
  def promo_to_map(%PromoCode{} = promo) do
    %{
      id: promo.id,
      code: promo.code,
      name: promo.name,
      promo_type: promo.promo_type || "percent",
      percent_off: promo.percent_off,
      fixed_price_cents: promo.fixed_price_cents,
      access_months: promo.access_months,
      total_credits: promo.total_credits,
      duration_kind: promo.duration_kind,
      duration_months: promo.duration_months,
      allowed_tiers: promo.allowed_tiers,
      allowed_org_tiers: promo.allowed_org_tiers,
      allowed_credit_packs: promo.allowed_credit_packs,
      max_redemptions: promo.max_redemptions,
      redeem_by: promo.redeem_by,
      is_active: promo.is_active,
      stripe_coupon_id: promo.stripe_coupon_id,
      stripe_promo_code_id: promo.stripe_promo_code_id,
      notes: promo.notes
    }
  end

  @doc """
  Serializes validated promo details for checkout validation responses.
  """
  def validated_promo_to_map(%PromoCode{} = promo) do
    base = %{
      code: promo.code,
      promo_type: promo.promo_type || "percent"
    }

    if bundle_promo?(promo) do
      Map.merge(base, %{
        fixed_price_cents: promo.fixed_price_cents,
        fixed_price_usd: promo.fixed_price_cents / 100,
        access_months: promo.access_months,
        total_credits: promo.total_credits
      })
    else
      Map.merge(base, %{
        percent_off: promo.percent_off,
        duration_kind: promo.duration_kind,
        duration_months: promo.duration_months
      })
    end
  end

  # ============================================================================
  # Stripe Helper Functions
  # ============================================================================

  @doc """
  Creates a Stripe coupon.
  Returns {:ok, coupon_id} or {:error, reason}.
  """
  def create_stripe_coupon(%PromoCode{} = promo) do
    coupon_params = %{
      percent_off: promo.percent_off,
      duration: promo.duration_kind
    }

    coupon_params =
      case promo.duration_kind do
        "repeating" -> Map.put(coupon_params, :duration_in_months, promo.duration_months)
        _ -> coupon_params
      end

    case Stripe.Coupon.create(coupon_params) do
      {:ok, coupon} -> {:ok, coupon.id}
      {:error, %Stripe.Error{message: message}} -> {:error, message}
      {:error, error} -> {:error, inspect(error)}
    end
  end

  @doc """
  Creates a Stripe promotion code.
  Returns {:ok, promotion_code_id} or {:error, reason}.
  """
  def create_stripe_promotion_code(
        %PromoCode{} = promo,
        coupon_id,
        customer_id \\ nil,
        opts \\ []
      ) do
    promo_params = %{
      coupon: coupon_id,
      code: promo.code
    }

    promo_params =
      if customer_id, do: Map.put(promo_params, :customer, customer_id), else: promo_params

    # Only include max_redemptions if it has a value
    promo_params =
      if promo.max_redemptions do
        Map.put(promo_params, :max_redemptions, promo.max_redemptions)
      else
        promo_params
      end

    promo_params =
      if promo.redeem_by do
        Map.put(promo_params, :expires_at, DateTime.to_unix(promo.redeem_by))
      else
        promo_params
      end

    case Stripe.PromotionCode.create(promo_params, opts) do
      {:ok, promo_code} -> {:ok, promo_code.id}
      {:error, %Stripe.Error{message: message}} -> {:error, message}
      {:error, error} -> {:error, inspect(error)}
    end
  end

  @doc """
  Deactivates a Stripe promotion code.
  Returns {:ok, promotion_code} or {:error, reason}.
  """
  def deactivate_stripe_promotion_code(promo_code_id) do
    case Stripe.PromotionCode.update(promo_code_id, %{active: false}) do
      {:ok, promo_code} -> {:ok, promo_code}
      {:error, %Stripe.Error{message: message}} -> {:error, message}
      {:error, error} -> {:error, inspect(error)}
    end
  end

  @doc """
  Activates a Stripe promotion code.
  Returns {:ok, promotion_code} or {:error, reason}.
  """
  def activate_stripe_promotion_code(promo_code_id) do
    case Stripe.PromotionCode.update(promo_code_id, %{active: true}) do
      {:ok, promo_code} -> {:ok, promo_code}
      {:error, %Stripe.Error{message: message}} -> {:error, message}
      {:error, error} -> {:error, inspect(error)}
    end
  end

  @doc """
  Creates a unique per-email Stripe discount code for waitlist invites.
  Returns {:ok, %{code: code, stripe_promo_id: id}} or {:error, reason}.
  """
  def create_waitlist_discount_code(waitlist_entry_id, admin_id, config) do
    percent_off = Map.get(config, :percent_off, 30)
    duration_months = Map.get(config, :duration_months, 1)
    _allowed_tiers = Map.get(config, :allowed_tiers, ["creator"])

    # Generate unique code
    case generate_unique_beta_discount_code() do
      nil ->
        {:error, "Failed to generate unique discount code after multiple attempts"}

      code ->
        # Create Stripe coupon
        coupon_params = %{
          percent_off: percent_off,
          duration: "repeating",
          duration_in_months: duration_months
        }

        with {:ok, coupon} <- Stripe.Coupon.create(coupon_params),
             {:ok, promo_code} <-
               create_stripe_promo_with_metadata(code, coupon.id, waitlist_entry_id, admin_id) do
          {:ok, %{code: code, stripe_promo_id: promo_code.id}}
        else
          {:error, %Stripe.Error{message: message}} -> {:error, message}
          {:error, error} -> {:error, inspect(error)}
        end
    end
  end

  # ============================================================================
  # Private Helper Functions
  # ============================================================================

  defp create_stripe_promo_with_metadata(code, coupon_id, waitlist_entry_id, admin_id) do
    promo_params = %{
      coupon: coupon_id,
      code: code,
      max_redemptions: 1,
      metadata: %{
        source: "waitlist_invite",
        waitlist_entry_id: waitlist_entry_id,
        invited_by_admin_id: admin_id,
        invited_at: DateTime.utc_now() |> DateTime.to_iso8601()
      }
    }

    Stripe.PromotionCode.create(promo_params)
  end

  defp generate_unique_beta_discount_code(max_attempts \\ 5) do
    Enum.reduce_while(1..max_attempts, nil, fn _attempt, _acc ->
      code = "BETA-" <> generate_random_string(8)

      # Check if code exists in local DB
      case get_active_code(code) do
        nil -> {:halt, code}
        _ -> {:cont, nil}
      end
    end)
  end

  defp generate_random_string(length) do
    chars = ~c"ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    chars_list = Enum.to_list(chars)

    1..length
    |> Enum.map(fn _ -> Enum.random(chars_list) end)
    |> List.to_string()
  end

  defp get_active_code(code) do
    PromoCode
    |> where([p], p.code == ^code)
    |> Repo.one()
  end

  defp is_active?(%PromoCode{is_active: true}), do: true
  defp is_active?(_), do: false

  defp is_expired?(%PromoCode{redeem_by: nil}), do: false

  defp is_expired?(%PromoCode{redeem_by: redeem_by}) do
    DateTime.compare(redeem_by, DateTime.utc_now()) == :lt
  end

  defp tier_allowed?(%PromoCode{allowed_tiers: tiers}, tier) do
    tier in tiers
  end

  defp org_tier_or_pack_allowed?(%PromoCode{} = promo, tier_or_pack, type) do
    case type do
      :subscription ->
        tier_or_pack in (promo.allowed_org_tiers || [])

      :credit_pack ->
        tier_or_pack in (promo.allowed_credit_packs || [])
    end
  end

  defp max_redemptions_reached?(%PromoCode{max_redemptions: nil}), do: false

  defp max_redemptions_reached?(%PromoCode{id: id, max_redemptions: max}) do
    count =
      Repo.aggregate(
        from(r in PromoRedemption, where: r.promo_code_id == ^id),
        :count
      )

    count >= max
  end

  defp user_already_redeemed?(promo_code_id, user_id) do
    Repo.exists?(
      from(r in PromoRedemption,
        where:
          r.promo_code_id == ^promo_code_id and r.user_id == ^user_id and
            is_nil(r.organization_id)
      )
    )
  end

  defp org_already_redeemed?(promo_code_id, organization_id) do
    Repo.exists?(
      from(r in PromoRedemption,
        where: r.promo_code_id == ^promo_code_id and r.organization_id == ^organization_id
      )
    )
  end

  defp load_redemption_count(%PromoCode{id: id} = promo) do
    count =
      Repo.aggregate(
        from(r in PromoRedemption, where: r.promo_code_id == ^id),
        :count
      )

    Map.put(promo, :redemption_count, count)
  end

  defp normalize_code(code) when is_binary(code) do
    String.upcase(String.trim(code))
  end

  defp normalize_code(_), do: nil

  # Validates a beta invite code directly from Stripe.
  # Used when code is not found in local database.
  # Returns {:ok, promo_struct} if valid, {:error, reason} if invalid.
  defp validate_stripe_beta_code(code, tier, user_id) do
    # List promotion codes from Stripe with this code
    case Stripe.PromotionCode.list(%{code: code, limit: 1}) do
      {:ok, %{data: [stripe_promo | _]}} ->
        # Found the code in Stripe, now validate it
        cond do
          # Customer-bound campaign codes must pass the local account and plan checks.
          stripe_promo.customer ->
            {:error, :offer_not_available}

          # Check if active
          !stripe_promo.active ->
            {:error, :inactive_code}

          # Check if expired
          stripe_promo.expires_at && stripe_promo.expires_at < System.system_time(:second) ->
            {:error, :expired_code}

          # Check max redemptions
          stripe_promo.max_redemptions &&
              stripe_promo.times_redeemed >= stripe_promo.max_redemptions ->
            {:error, :max_redemptions_reached}

          # Check if user already redeemed (query Stripe subscriptions)
          stripe_user_already_redeemed?(code, user_id) ->
            {:error, :already_redeemed}

          # Valid - construct a promo struct for compatibility
          true ->
            {:ok, build_promo_from_stripe(stripe_promo, tier)}
        end

      {:ok, %{data: []}} ->
        # Code not found in Stripe either
        {:error, :invalid_code}

      {:error, %Stripe.Error{message: message}} ->
        require Logger
        Logger.error("Stripe API error validating promo code: #{message}")
        {:error, :invalid_code}

      {:error, error} ->
        require Logger
        Logger.error("Error validating Stripe promo code: #{inspect(error)}")
        {:error, :invalid_code}
    end
  end

  # Checks if a user has already redeemed a Stripe promotion code.
  defp stripe_user_already_redeemed?(code, user_id) do
    # Get user to find their Stripe customer ID
    user = ClippsterServer.Accounts.get_user(user_id)

    if user && user.stripe_customer_id do
      # Check if this customer has any subscriptions with this promo code
      case Stripe.Subscription.list(%{customer: user.stripe_customer_id, limit: 100}) do
        {:ok, %{data: subscriptions}} ->
          Enum.any?(subscriptions, fn sub ->
            # Check if subscription has this discount applied
            sub.discount && sub.discount.promotion_code &&
              String.upcase(sub.discount.promotion_code) == String.upcase(code)
          end)

        _ ->
          false
      end
    else
      false
    end
  end

  # Builds a PromoCode struct from Stripe promotion code data for compatibility.
  defp build_promo_from_stripe(stripe_promo, tier) do
    coupon = stripe_promo.coupon

    %PromoCode{
      code: stripe_promo.code,
      percent_off: coupon.percent_off || 0,
      duration_kind: coupon.duration,
      duration_months: coupon.duration_in_months,
      allowed_tiers: [tier],
      # Beta codes are always for individual subscriptions, not orgs
      allowed_org_tiers: [],
      allowed_credit_packs: [],
      is_active: stripe_promo.active,
      max_redemptions: stripe_promo.max_redemptions,
      redeem_by:
        if(stripe_promo.expires_at, do: DateTime.from_unix!(stripe_promo.expires_at), else: nil),
      stripe_coupon_id: coupon.id,
      stripe_promo_code_id: stripe_promo.id,
      # Virtual fields for compatibility
      id: nil,
      name: "Beta Invite Discount",
      created_by_admin_id: nil,
      inserted_at: nil,
      updated_at: nil
    }
  end
end
