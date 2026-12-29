defmodule ClippsterServer.AuditRegressionTest do
  use ExUnit.Case, async: true
  alias ClippsterServer.{CreditAmount, Credits, CryptoSettlement}
  alias ClippsterServer.Accounts.User
  alias ClippsterServer.Organizations.OrganizationMember
  alias ClippsterServer.Social.PostSubmission

  test "debits and transfers reject invalid amounts before any database access" do
    for amount <- [0, -1, "-0.5", nil, "NaN", "Infinity", "1xyz", %{}] do
      assert {:error, :invalid_amount} = CreditAmount.positive(amount)
      assert {:error, :invalid_amount} = Credits.deduct_credits(1, amount)
    end

    assert {:ok, _} = CreditAmount.positive("0.5")
  end

  test "ordinary role changes cannot create owners" do
    refute OrganizationMember.update_role_changeset(%OrganizationMember{role: "admin"}, %{
             role: "owner"
           }).valid?
  end

  test "all pack identifiers agree" do
    assert Enum.sort(CreditAmount.pack_types()) == Enum.sort(Map.keys(Credits.get_credit_packs()))

    assert Enum.sort(CreditAmount.pack_types()) ==
             Enum.sort(Map.keys(Credits.get_org_credit_packs()))

    for pack <- CreditAmount.pack_types() do
      attrs = %{
        user_id: 1,
        pack_type: pack,
        hours_purchased: 100,
        amount_usd: 10,
        stripe_session_id: "session",
        tx_signature: "tx"
      }

      assert Credits.CreditTransaction.stripe_changeset(attrs).valid?
    end
  end

  test "uploaded hour uses per-minute detection rates" do
    assert CreditAmount.detection(1, true, false, false) == 60
    assert CreditAmount.detection(1, false, false, false) == 42
    assert CreditAmount.detection(1, true, true, true) == 300
  end

  test "live batches add up without charging a whole unit per batch" do
    assert CreditAmount.transcription(0.5, false, true) * 2 == 1.0
    assert CreditAmount.transcription(60, false, false) == 18.0
  end

  test "bundle renewal method and paid Pro access" do
    assert User.subscription_changeset(%User{}, %{subscription_renewal_method: "promo_bundle"}).valid?

    assert ClippsterServer.AI.EditorAccess.can_access_creator_tools?(%User{
             subscription_status: "active",
             subscription_tier: "pro",
             subscription_end_date: DateTime.add(DateTime.utc_now(), 60)
           })
  end

  test "walletless reports have an authenticated owner" do
    alias ClippsterServer.Support.BugReport

    assert BugReport.changeset(%BugReport{}, %{
             user_id: 1,
             title: "Broken feature",
             description: "Cannot open a project"
           }).valid?
  end

  test "public progress and incomplete crypto proofs fail closed" do
    assert :error = ClippsterServerWeb.ProgressSocket.connect(%{}, nil, nil)
    assert {:error, _} = CryptoSettlement.verify("tx", nil, 1)
  end

  test "scheduled media is ready for publishing" do
    changeset =
      PostSubmission.schedule_changeset(%PostSubmission{}, %{
        platform: "youtube",
        owner_type: "user",
        user_social_account_id: 2,
        submitted_by_user_id: 1,
        media_url: "https://example.com/a.mp4",
        scheduled_at: DateTime.add(DateTime.utc_now(), 600)
      })

    assert Ecto.Changeset.get_field(changeset, :status) == "scheduled"
    assert changeset.valid?
  end
end
