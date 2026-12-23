defmodule ClippsterServer.AdminMessagingTest do
  use ClippsterServer.DataCase, async: true

  import Swoosh.TestAssertions

  alias ClippsterServer.Accounts.User
  alias ClippsterServer.AdminMessaging
  alias ClippsterServer.AdminMessaging.{EmailCampaign, EmailCampaignRecipient, EmailSuppression}
  alias ClippsterServer.Emails
  alias ClippsterServer.Waitlist.WaitlistEntry

  describe "email sender identity" do
    test "transactional emails use the transactional sender without list headers" do
      email = Emails.verification_email("user@example.com", "123456", "magic-link-token")

      assert email.from == {"Clippster", "support@clippster.app"}
      assert email.reply_to == {"Clippster Support", "support@clippster.app"}
      refute header_value(email, "List-Unsubscribe")
      refute header_value(email, "List-Unsubscribe-Post")
    end

    test "waitlist emails use the marketing sender with one-click unsubscribe headers" do
      email = Emails.waitlist_confirmation_email("waiter@example.com")

      assert email.from == {"Clippster", "support@clippster.app"}
      assert email.reply_to == {"Clippster Support", "support@clippster.app"}
      assert header_value(email, "List-Unsubscribe") =~ "<mailto:support@clippster.app>"

      assert header_value(email, "List-Unsubscribe") =~
               "<http://localhost:4000/email/unsubscribe/"

      assert header_value(email, "List-Unsubscribe-Post") == "List-Unsubscribe=One-Click"
      assert email.html_body =~ "http://localhost:4000/email/unsubscribe/"
    end
  end

  describe "preview_campaign/1" do
    test "reuse intersects the original list with current eligibility and suppression" do
      admin = insert_admin!()
      subscriber = insert_admin!()
      insert_admin!()
      campaign = insert_campaign!(admin, %{})
      insert_recipient!(campaign, subscriber.email, "sent")
      insert_recipient!(campaign, "external@example.com", "sent")
      attrs = %{"source_campaign_id" => campaign.id, "audience" => "never_subscribed"}
      assert {:ok, %{sample: [email]}} = AdminMessaging.preview_campaign(attrs)
      assert email == subscriber.email

      subscriber |> Ecto.Changeset.change(subscription_status: "active") |> Repo.update!()
      assert {:ok, %{recipient_count: 0}} = AdminMessaging.preview_campaign(attrs)

      assert {:ok, %{recipient_count: 1}} =
               AdminMessaging.preview_campaign(%{attrs | "audience" => "all_users"})

      {:ok, _} = AdminMessaging.suppress_email(subscriber.email)
      original = %{attrs | "audience" => "custom"}

      assert {:ok, %{sample: ["external@example.com"], suppressed_count: 1}} =
               AdminMessaging.preview_campaign(original)

      assert {:error, _} =
               AdminMessaging.preview_campaign(
                 Map.put(attrs, "recipient_emails", subscriber.email)
               )

      assert {:ok, followup, _} =
               AdminMessaging.send_campaign(
                 Map.merge(original, %{"subject" => "Follow up", "body" => "<p>Hello</p>"}),
                 admin.id
               )

      assert [%{email: "external@example.com"}] =
               Repo.preload(followup, :recipients).recipients
    end

    test "deduplicates waitlist emails and excludes suppressed recipients" do
      insert_waitlist!("Alpha@example.com")
      insert_waitlist!("alpha@example.com")
      insert_waitlist!("beta@example.com")
      {:ok, _} = AdminMessaging.suppress_email("alpha@example.com")

      assert {:ok, preview} = AdminMessaging.preview_campaign(%{"audience" => "waitlist"})

      assert preview.requested_count == 2
      assert preview.recipient_count == 1
      assert preview.suppressed_count == 1
      assert preview.sample == ["beta@example.com"]
    end

    test "filters malformed waitlist emails before sending" do
      insert_waitlist!("valid@example.com")
      insert_waitlist!("bad@-example.com")

      assert {:ok, preview} = AdminMessaging.preview_campaign(%{"audience" => "waitlist"})

      assert preview.requested_count == 1
      assert preview.recipient_count == 1
      assert preview.sample == ["valid@example.com"]
    end
  end

  describe "pasted email lists" do
    test "large mixed campaigns are queued instead of holding the send request open" do
      admin = insert_admin!()
      emails = Enum.map_join(1..3000, "\n", &"queued#{&1}@example.com")

      assert {:ok, campaign, %{queued: true}} =
               AdminMessaging.send_campaign(
                 %{
                   "audience" => "all_users",
                   "selected_emails" => [],
                   "recipient_emails" => emails,
                   "subject" => "An update",
                   "body" => "<p>Hello</p>"
                 },
                 admin.id
               )

      assert campaign.recipient_count == 3000
      assert Repo.aggregate(EmailCampaignRecipient, :count) == 3000
      assert_no_email_sent()
    end

    test "every audience accepts 3,000 pasted addresses and rejects more" do
      emails = Enum.map_join(1..3000, ",", &"new#{&1}@example.com")

      for audience <- ["all_users", "waitlist", "never_subscribed", "win_back"] do
        assert {:ok, %{recipient_count: 3000}} =
                 AdminMessaging.preview_campaign(%{
                   "audience" => audience,
                   "selected_emails" => [],
                   "recipient_emails" => emails
                 })

        assert {:error, "Paste up to 3,000 unique email addresses"} =
                 AdminMessaging.preview_campaign(%{
                   "audience" => audience,
                   "recipient_emails" => emails <> ",extra@example.com"
                 })
      end
    end

    test "selected users combine with pasted addresses without duplicating emails" do
      insert_waitlist!("one@example.com")
      insert_waitlist!("two@example.com")

      assert {:ok, preview} =
               AdminMessaging.preview_campaign(%{
                 "audience" => "waitlist",
                 "selected_emails" => ["one@example.com"],
                 "recipient_emails" => "one@example.com;external@example.com"
               })

      assert preview.recipient_count == 2

      assert Enum.sort(Enum.map(preview.recipients, & &1.email)) == [
               "external@example.com",
               "one@example.com"
             ]
    end

    test "previews 600 addresses, deduplicates, and excludes suppressed addresses" do
      emails = Enum.map_join(1..600, "\n", &"person#{&1}@example.com")
      {:ok, _} = AdminMessaging.suppress_email("person2@example.com")

      assert {:ok, preview} =
               AdminMessaging.preview_campaign(%{
                 "audience" => "custom",
                 "recipient_emails" =>
                   emails <> ", PERSON1@example.com; person2@example.com\tperson3@example.com"
               })

      assert preview.requested_count == 600
      assert preview.recipient_count == 599
      assert preview.suppressed_count == 1
    end

    test "rejects empty and malformed lists instead of silently dropping addresses" do
      assert {:error, "Paste at least one email address"} =
               AdminMessaging.preview_campaign(%{
                 "audience" => "custom",
                 "recipient_emails" => " , ; "
               })

      assert {:error, error} =
               AdminMessaging.preview_campaign(%{
                 "audience" => "custom",
                 "recipient_emails" => "valid@example.com, bad@-example.com"
               })

      assert error =~ "bad@-example.com"
      assert Repo.aggregate(EmailCampaign, :count) == 0
      assert_no_email_sent()
    end

    test "queues external addresses and delivers each once with unsubscribe support" do
      admin = insert_admin!()

      assert {:ok, campaign, %{queued: true}} =
               AdminMessaging.send_campaign(
                 %{
                   "audience" => "custom",
                   "recipient_emails" => "External@example.com; external@example.com",
                   "subject" => "Hello",
                   "body" => "<p>News</p>"
                 },
                 admin.id
               )

      assert campaign.status == "sending"
      assert campaign.recipient_count == 1
      assert_no_email_sent()

      AdminMessaging.process_queued_campaigns()
      assert Repo.get!(EmailCampaign, campaign.id).status == "sent"

      assert [%EmailCampaignRecipient{email: "external@example.com", status: "sent"}] =
               Repo.all(EmailCampaignRecipient)

      assert_email_sent(fn email ->
        assert recipient_email?(email, "external@example.com")
        assert header_value(email, "List-Unsubscribe") =~ "/email/unsubscribe/"
      end)
    end

    test "queues retries for a pasted list without resending successful recipients" do
      admin = insert_admin!()

      campaign =
        insert_campaign!(admin, %{
          audience: "custom",
          sent_count: 1,
          failed_count: 1,
          status: "partial_failed"
        })

      insert_recipient!(campaign, "sent@example.com", "sent")
      insert_recipient!(campaign, "retry@example.com", "failed", "rate limited")

      assert {:ok, _, %{queued: true}} = AdminMessaging.retry_failed_recipients(campaign.id)
      assert_no_email_sent()
      AdminMessaging.process_queued_campaigns()
      updated = Repo.get!(EmailCampaign, campaign.id)
      assert updated.sent_count == 2
      assert updated.failed_count == 0

      assert_email_sent(fn email ->
        refute recipient_email?(email, "sent@example.com")
        assert recipient_email?(email, "retry@example.com")
      end)
    end

    test "skips addresses suppressed after the campaign was queued" do
      admin = insert_admin!()

      assert {:ok, campaign, %{queued: true}} =
               AdminMessaging.send_campaign(
                 %{
                   "audience" => "custom",
                   "recipient_emails" => "external@example.com",
                   "subject" => "Hello",
                   "body" => "<p>News</p>"
                 },
                 admin.id
               )

      {:ok, _} = AdminMessaging.suppress_email("external@example.com")
      AdminMessaging.process_queued_campaigns()
      assert Repo.get!(EmailCampaign, campaign.id).failed_count == 1
      assert_no_email_sent()
    end
  end

  describe "send_campaign/2" do
    test "rejects duplicate submissions and resumes pending recipients across batches" do
      admin = insert_admin!()

      attrs = %{
        "audience" => "custom",
        "subject" => "Update",
        "body" => "Hello",
        "recipient_emails" => Enum.map_join(1..21, ",", &"batch#{&1}@example.com")
      }

      assert {:ok, campaign, %{queued: true}} = AdminMessaging.send_campaign(attrs, admin.id)

      assert {:error, "This campaign was already queued." <> _} =
               AdminMessaging.send_campaign(attrs, admin.id)

      assert 300 = AdminMessaging.process_queued_campaigns()

      assert [%{status: "sending", sent_count: 20, sent_at: nil}] =
               AdminMessaging.list_campaigns(true)

      AdminMessaging.process_queued_campaigns()
      assert %{status: "sent", sent_count: 21} = Repo.reload!(campaign)

      assert {:error, "This campaign was already queued." <> _} =
               AdminMessaging.send_campaign(attrs, admin.id)

      assert Repo.aggregate(EmailCampaign, :count) == 1
    end

    test "sends only deliverable waitlist recipients and records outcomes" do
      admin = insert_admin!()
      insert_waitlist!("alpha@example.com")
      insert_waitlist!("beta@example.com")
      {:ok, _} = AdminMessaging.suppress_email("beta@example.com")

      assert {:ok, campaign, stats} =
               AdminMessaging.send_campaign(
                 %{
                   "audience" => "waitlist",
                   "subject" => "Launch day",
                   "preheader" => "Your spot is ready",
                   "body" => "<p>Hello waitlist</p>"
                 },
                 admin.id
               )

      assert stats.queued
      assert_no_email_sent()
      AdminMessaging.process_queued_campaigns()
      campaign = Repo.reload!(campaign)
      assert campaign.status == "sent"
      assert campaign.recipient_count == 1
      assert campaign.sent_count == 1
      assert campaign.failed_count == 0
      assert campaign.suppressed_count == 1

      assert_email_sent(fn email ->
        assert email.subject == "Launch day"
        assert email.from == {"Clippster", "support@clippster.app"}
        assert email.reply_to == {"Clippster Support", "support@clippster.app"}
        assert header_value(email, "List-Unsubscribe") =~ "/email/unsubscribe/"
        assert recipient_email?(email, "alpha@example.com")
        assert email.html_body =~ "Hello waitlist"
        assert email.html_body =~ "/email/unsubscribe/"
      end)

      assert [%EmailCampaignRecipient{email: "alpha@example.com", status: "sent"}] =
               Repo.all(EmailCampaignRecipient)
    end

    test "returns an error when every resolved recipient is suppressed" do
      admin = insert_admin!()
      insert_waitlist!("alpha@example.com")
      {:ok, _} = AdminMessaging.suppress_email("alpha@example.com")

      assert {:error, "All resolved recipients have unsubscribed or are suppressed"} =
               AdminMessaging.send_campaign(
                 %{
                   "audience" => "waitlist",
                   "subject" => "Launch day",
                   "body" => "<p>Hello waitlist</p>"
                 },
                 admin.id
               )

      assert Repo.aggregate(EmailCampaign, :count) == 0
      assert_no_email_sent()
    end

    test "retries only failed campaign recipients and preserves sent totals" do
      admin = insert_admin!()

      campaign =
        insert_campaign!(admin, %{sent_count: 1, failed_count: 1, status: "partial_failed"})

      insert_recipient!(campaign, "sent@example.com", "sent")
      insert_recipient!(campaign, "retry@example.com", "failed", "rate limited")

      assert {:ok, updated_campaign, stats} = AdminMessaging.retry_failed_recipients(campaign.id)

      assert stats.queued
      assert_no_email_sent()
      AdminMessaging.process_queued_campaigns()
      updated_campaign = Repo.reload!(updated_campaign)
      assert updated_campaign.status == "sent"
      assert updated_campaign.sent_count == 2
      assert updated_campaign.failed_count == 0

      assert_email_sent(fn email ->
        assert email.subject == campaign.subject
        assert recipient_email?(email, "retry@example.com")
        refute recipient_email?(email, "sent@example.com")
        true
      end)

      statuses =
        Repo.all(EmailCampaignRecipient)
        |> Map.new(fn recipient -> {recipient.email, recipient.status} end)

      assert statuses == %{
               "sent@example.com" => "sent",
               "retry@example.com" => "sent"
             }
    end

    test "leaves malformed failed recipients failed during retry" do
      admin = insert_admin!()

      campaign =
        insert_campaign!(admin, %{sent_count: 1, failed_count: 2, status: "partial_failed"})

      insert_recipient!(campaign, "retry@example.com", "failed", "rate limited")
      insert_recipient_without_changeset!(campaign, "bad@-example.com", "failed", "invalid")

      assert {:ok, updated_campaign, stats} = AdminMessaging.retry_failed_recipients(campaign.id)

      assert stats.queued
      assert_no_email_sent()
      AdminMessaging.process_queued_campaigns()
      updated_campaign = Repo.reload!(updated_campaign)
      assert updated_campaign.status == "partial_failed"
      assert updated_campaign.sent_count == 1
      assert updated_campaign.failed_count == 1

      assert Repo.get_by!(EmailCampaignRecipient, email: "retry@example.com").status == "sent"

      invalid = Repo.get_by!(EmailCampaignRecipient, email: "bad@-example.com")
      assert invalid.status == "failed"
      assert invalid.error == "Invalid recipient email"
    end
  end

  describe "send_test_campaign/2" do
    test "sends one email without creating campaign history" do
      admin = insert_admin!()

      assert {:ok, "owner@example.com"} =
               AdminMessaging.send_test_campaign(
                 %{
                   "test_email" => "owner@example.com",
                   "subject" => "Preview",
                   "body" => "<p>Looks good</p>"
                 },
                 admin.id
               )

      assert Repo.aggregate(EmailCampaign, :count) == 0

      assert_email_sent(fn email ->
        assert email.subject == "Preview"
        assert recipient_email?(email, "owner@example.com")
      end)
    end
  end

  describe "unsubscribe_with_token/1" do
    test "suppresses the email embedded in a signed token" do
      token =
        Phoenix.Token.sign(
          ClippsterServerWeb.Endpoint,
          "email-unsubscribe",
          "Person@Example.com"
        )

      assert {:ok, %EmailSuppression{email: "person@example.com", reason: "unsubscribe"}} =
               AdminMessaging.unsubscribe_with_token(token)
    end
  end

  test "non-offer campaigns match registrations by email only inside the post-send window" do
    campaign = insert_campaign!(insert_admin!(), %{})
    now = DateTime.utc_now() |> DateTime.truncate(:second)

    for {days, email} <- [{1, "recent@example.com"}, {31, "late@example.com"}] do
      r = insert_recipient!(campaign, email, "sent")
      Repo.update!(Ecto.Changeset.change(r, sent_at: DateTime.add(now, -days, :day)))
      Repo.insert!(%User{email: String.upcase(email), wallet_address: email})
    end

    insert_recipient!(campaign, "failed@example.com", "failed")

    assert {:ok, %{recipients: [recent, late, failed]}} =
             AdminMessaging.campaign_report(campaign.id)

    assert recent.signed_up_at
    refute recent.tracked
    refute late.signed_up_at
    refute failed.signed_up_at
  end

  defp insert_admin! do
    Repo.insert!(%User{
      wallet_address: "admin-#{System.unique_integer([:positive])}",
      email: "admin-#{System.unique_integer([:positive])}@example.com",
      is_admin: true
    })
  end

  defp insert_waitlist!(email) do
    %WaitlistEntry{}
    |> WaitlistEntry.changeset(%{email: email})
    |> Repo.insert!()
  end

  defp insert_campaign!(admin, attrs) do
    base_attrs = %{
      subject: "Open beta",
      body: "<p>Hello</p>",
      preheader: "Preview",
      audience: "waitlist",
      sent_by: admin.id,
      recipient_count: 2,
      sent_count: 0,
      failed_count: 0,
      suppressed_count: 0,
      status: "sent",
      sent_at: DateTime.utc_now() |> DateTime.truncate(:second)
    }

    attrs = Map.merge(base_attrs, attrs)

    %EmailCampaign{}
    |> EmailCampaign.changeset(attrs)
    |> Repo.insert!()
  end

  defp insert_recipient!(campaign, email, status, error \\ nil) do
    %EmailCampaignRecipient{}
    |> EmailCampaignRecipient.changeset(%{
      campaign_id: campaign.id,
      email: email,
      status: status,
      error: error,
      sent_at: if(status == "sent", do: DateTime.utc_now() |> DateTime.truncate(:second))
    })
    |> Repo.insert!()
  end

  defp insert_recipient_without_changeset!(campaign, email, status, error) do
    now = DateTime.utc_now() |> DateTime.truncate(:second)

    Repo.insert!(%EmailCampaignRecipient{
      campaign_id: campaign.id,
      email: email,
      status: status,
      error: error,
      inserted_at: now,
      updated_at: now
    })
  end

  defp recipient_email?(email, expected) do
    Enum.any?(email.to, fn
      {_name, address} -> address == expected
      address -> address == expected
    end)
  end

  defp header_value(%{headers: headers}, expected) when is_map(headers) do
    Map.get(headers, expected)
  end

  defp header_value(%{headers: headers}, expected) do
    Enum.find_value(headers, fn
      {^expected, value} ->
        value

      {name, value} when is_binary(name) ->
        if String.downcase(name) == String.downcase(expected), do: value

      _ ->
        nil
    end)
  end
end
