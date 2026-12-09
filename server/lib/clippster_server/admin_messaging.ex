defmodule ClippsterServer.AdminMessaging do
  @moduledoc """
  Context for admin bulk email messaging.
  """
  import Ecto.Query
  require Logger

  alias ClippsterServer.AdminMessaging.{
    EmailCampaign,
    EmailCampaignRecipient,
    EmailAddress,
    EmailSuppression,
    SubscriptionOffers
  }

  alias ClippsterServer.Accounts.User
  alias ClippsterServer.Repo
  alias ClippsterServer.Waitlist.WaitlistEntry
  alias ClippsterServer.{Emails, Mailer}

  @send_interval_ms 300
  @rate_limit_retry_delays_ms [1_000, 2_000, 4_000]
  @unsubscribe_salt "email-unsubscribe"
  @unsubscribe_max_age_seconds 60 * 60 * 24 * 365 * 5

  @doc """
  Returns all campaigns ordered by most recent.
  """
  def list_campaigns do
    Repo.all(
      from c in EmailCampaign,
        order_by: [desc: c.inserted_at],
        preload: [:sender]
    )
  end

  @doc """
  Resolves the requested audience without sending anything.
  """
  def preview_campaign(attrs) do
    audience = input(attrs, "audience")

    with {:ok, recipients} <- resolve_campaign_recipients(audience, attrs) do
      {deliverable, suppressed} = partition_suppressed(recipients)

      preview = %{
        audience: audience,
        requested_count: length(recipients),
        recipient_count: length(deliverable),
        suppressed_count: length(suppressed),
        sample: deliverable |> Enum.take(3) |> Enum.map(&recipient_email/1)
      }

      {:ok,
       Map.merge(preview, %{
         recipients: deliverable,
         suppressed: suppressed,
         plans: SubscriptionOffers.monthly_plans()
       })}
    end
  end

  @doc """
  Sends a single test email without creating a campaign record.
  """
  def send_test_campaign(attrs, _user_id) do
    subject = input(attrs, "subject")
    body = input(attrs, "body")
    preheader = input(attrs, "preheader")
    test_email = input(attrs, "test_email")

    audience =
      case input(attrs, "audience") do
        value
        when value in [
               "waitlist",
               "all_users",
               "individual",
               "custom",
               "never_subscribed",
               "win_back"
             ] ->
          value

        _ ->
          "individual"
      end

    with :ok <- validate_campaign_content(subject, body),
         {:ok, offer} <- SubscriptionOffers.validate(audience, attrs["offer"]),
         {:ok, [recipient]} <- resolve_recipients("individual", test_email) do
      body =
        if offer,
          do: SubscriptionOffers.render(body, offer, "#{offer["prefix"]}-SAMPLE", true),
          else: body

      case deliver_email(recipient, subject, body, preheader, audience) do
        :ok -> {:ok, recipient}
        {:error, reason} -> {:error, reason}
      end
    end
  end

  @doc """
  Sends a broadcast email campaign.
  attrs: %{subject, body, preheader, audience, target_email}
  user_id: admin user sending the campaign
  """
  def send_campaign(attrs, user_id) do
    subject = input(attrs, "subject")
    body = input(attrs, "body")
    preheader = input(attrs, "preheader")
    audience = input(attrs, "audience")

    with :ok <- validate_campaign_content(subject, body),
         {:ok, offer} <- SubscriptionOffers.validate(audience, attrs["offer"]),
         {:ok, recipients} <- resolve_campaign_recipients(audience, attrs),
         {deliverable, suppressed} <- partition_suppressed(recipients),
         :ok <- validate_deliverable_recipients(deliverable, suppressed),
         {:ok, {campaign, records}} <-
           Repo.transaction(fn ->
             case create_campaign_record(
                    attrs,
                    user_id,
                    length(deliverable),
                    length(suppressed),
                    offer
                  ) do
               {:ok, campaign} -> {campaign, create_recipient_records!(campaign, deliverable)}
               {:error, reason} -> Repo.rollback(reason)
             end
           end) do
      if offer || audience == "custom" || length(deliverable) > 100 do
        {:ok, campaign, %{sent_count: 0, failed_count: 0, queued: true}}
      else
        stats = deliver_recipients(records, campaign, subject, body, preheader)

        case finalize_campaign(campaign) do
          {:ok, updated_campaign} -> {:ok, updated_campaign, stats}
          {:error, changeset} -> {:error, changeset}
        end
      end
    end
  end

  @doc """
  Retries only failed recipients for an existing campaign.
  """
  def retry_failed_recipients(campaign_id) do
    with {:ok, campaign_id} <- parse_campaign_id(campaign_id),
         %EmailCampaign{} = campaign <- Repo.get(EmailCampaign, campaign_id) do
      if campaign.offer || campaign.audience == "custom" || campaign.recipient_count > 100,
        do: queue_campaign_retry(campaign),
        else: retry_failed_recipients_for_campaign(campaign)
    else
      _ -> {:error, "Campaign not found"}
    end
  end

  def campaign_report(id) do
    with {:ok, id} <- parse_campaign_id(id),
         %EmailCampaign{offer: offer} when not is_nil(offer) <- Repo.get(EmailCampaign, id) do
      {:ok, SubscriptionOffers.report(id)}
    else
      _ -> {:error, "Offer campaign not found"}
    end
  end

  defp queue_campaign_retry(campaign) do
    case Repo.transaction(fn ->
           campaign =
             Repo.one!(from c in EmailCampaign, where: c.id == ^campaign.id, lock: "FOR UPDATE")

           if campaign.status == "sending", do: Repo.rollback("Campaign is already sending")

           {count, _} =
             Repo.update_all(
               from(r in EmailCampaignRecipient,
                 where: r.campaign_id == ^campaign.id and r.status == "failed"
               ),
               set: [status: "pending", error: nil]
             )

           if count == 0, do: Repo.rollback("No failed recipients to retry")
           Repo.update!(Ecto.Changeset.change(campaign, status: "sending"))
         end) do
      {:ok, campaign} -> {:ok, campaign, %{sent_count: 0, failed_count: 0, queued: true}}
      error -> error
    end
  end

  def process_queued_campaigns do
    ids =
      Repo.all(
        from c in EmailCampaign,
          where:
            c.status == "sending" and
              (not is_nil(c.offer) or c.audience == "custom" or c.recipient_count > 100),
          order_by: c.id,
          select: c.id
      )

    Enum.each(ids, fn id ->
      Repo.checkout(
        fn ->
          # The session lock allows Swoosh and Stripe requests outside a DB transaction.
          %{rows: [[locked?]]} = Repo.query!("SELECT pg_try_advisory_lock($1::bigint)", [-id])

          if locked? do
            try do
              process_queued_campaign(id)
            after
              Repo.query!("SELECT pg_advisory_unlock($1::bigint)", [-id])
            end
          end
        end,
        timeout: :infinity
      )
    end)
  end

  defp process_queued_campaign(id) do
    case Repo.get(EmailCampaign, id) do
      %EmailCampaign{status: "sending"} = campaign ->
        recipients =
          Repo.all(
            from r in EmailCampaignRecipient,
              where: r.campaign_id == ^id and r.status == "pending",
              order_by: r.id
          )

        deliver_recipients(
          recipients,
          campaign,
          campaign.subject,
          campaign.body,
          campaign.preheader
        )

        finalize_campaign(campaign)

      _ ->
        :ok
    end
  end

  @doc """
  Adds an email to the marketing suppression list.
  """
  def suppress_email(email, attrs \\ %{}) do
    normalized_email = normalize_email(email)

    suppression_attrs = %{
      "email" => normalized_email,
      "reason" => input(attrs, "reason", "unsubscribe"),
      "source" => input(attrs, "source")
    }

    case Repo.get_by(EmailSuppression, email: normalized_email) do
      nil ->
        %EmailSuppression{}
        |> EmailSuppression.changeset(suppression_attrs)
        |> Repo.insert()

      suppression ->
        suppression
        |> EmailSuppression.changeset(suppression_attrs)
        |> Repo.update()
    end
  end

  @doc """
  Verifies an unsubscribe token and suppresses the embedded email.
  """
  def unsubscribe_with_token(token) when is_binary(token) do
    case Phoenix.Token.verify(
           ClippsterServerWeb.Endpoint,
           @unsubscribe_salt,
           token,
           max_age: @unsubscribe_max_age_seconds
         ) do
      {:ok, email} ->
        suppress_email(email, %{"reason" => "unsubscribe", "source" => "unsubscribe_link"})

      {:error, reason} ->
        {:error, reason}
    end
  end

  def unsubscribe_with_token(_), do: {:error, :invalid}

  defp validate_campaign_content(subject, body) do
    cond do
      subject == "" -> {:error, "Subject is required"}
      body == "" -> {:error, "Body is required"}
      true -> :ok
    end
  end

  defp validate_deliverable_recipients([], suppressed) when length(suppressed) > 0 do
    {:error, "All resolved recipients have unsubscribed or are suppressed"}
  end

  defp validate_deliverable_recipients([], _suppressed) do
    {:error, "No recipients found for this audience"}
  end

  defp validate_deliverable_recipients(_deliverable, _suppressed), do: :ok

  defp resolve_campaign_recipients(audience, attrs) do
    with {:ok, base} <- audience_recipients(audience, attrs),
         {:ok, additional} <- pasted_recipients(input(attrs, "recipient_emails")),
         :ok <- validate_selection(attrs["selected_emails"]) do
      selected =
        if is_list(attrs["selected_emails"]), do: MapSet.new(attrs["selected_emails"]), else: nil

      base =
        if selected,
          do: Enum.filter(base, &MapSet.member?(selected, recipient_email(&1))),
          else: base

      users =
        Repo.all(from u in User, where: u.email in ^additional)
        |> Map.new(&{EmailAddress.normalize(&1.email), &1})

      additional =
        Enum.map(additional, fn email ->
          user = users[email]
          %{email: email, name: user && user.name, user_id: user && user.id, source: "additional"}
        end)

      pasted = MapSet.new(Enum.map(additional, & &1.email))

      recipients =
        Enum.map(base, fn row ->
          row = if is_binary(row), do: %{email: row, user_id: nil, name: nil}, else: row
          Map.put(row, :pasted, MapSet.member?(pasted, row.email))
        end)

      {:ok, Enum.uniq_by(recipients ++ additional, &recipient_email/1)}
    end
  end

  defp validate_selection(nil), do: :ok

  defp validate_selection(emails) when is_list(emails) do
    if Enum.all?(emails, &is_binary/1), do: :ok, else: {:error, "Invalid recipient selection"}
  end

  defp validate_selection(_), do: {:error, "Invalid recipient selection"}

  defp pasted_recipients(""), do: {:ok, []}

  defp pasted_recipients(text) do
    with {:ok, emails} <- resolve_recipients("custom", text) do
      if length(emails) <= 3000,
        do: {:ok, emails},
        else: {:error, "Paste up to 3,000 unique email addresses"}
    end
  end

  defp audience_recipients(audience, attrs) do
    if SubscriptionOffers.audience?(audience) do
      case Map.get(attrs, "recipient_ids") do
        nil ->
          {:ok, SubscriptionOffers.recipients(audience, nil)}

        ids when is_list(ids) ->
          if Enum.all?(ids, &(is_integer(&1) and &1 > 0)),
            do: {:ok, SubscriptionOffers.recipients(audience, ids)},
            else: {:error, "Invalid recipient selection"}

        _ ->
          {:error, "Invalid recipient selection"}
      end
    else
      key = if audience == "custom", do: "recipient_emails", else: "target_email"
      resolve_recipients(audience, input(attrs, key))
    end
  end

  defp recipient_email(%{email: email}), do: email
  defp recipient_email(email), do: email

  defp resolve_recipients("waitlist", _target_email) do
    emails =
      Repo.all(
        from w in WaitlistEntry,
          where: not is_nil(w.email),
          select: %{email: w.email, name: nil, user_id: nil}
      )

    {:ok, normalize_recipient_rows(emails)}
  end

  defp resolve_recipients("all_users", _target_email) do
    emails =
      Repo.all(
        from u in User,
          where: not is_nil(u.email),
          select: %{email: u.email, name: u.name, user_id: u.id}
      )

    {:ok, normalize_recipient_rows(emails)}
  end

  defp resolve_recipients("custom", pasted_emails) do
    emails = String.split(pasted_emails, ~r/[\s,;]+/, trim: true)
    invalid = Enum.reject(emails, &EmailAddress.valid?(normalize_email(&1)))

    cond do
      emails == [] ->
        {:error, "Paste at least one email address"}

      invalid != [] ->
        {:error,
         "Invalid email addresses (#{length(invalid)}): #{Enum.join(Enum.take(invalid, 5), ", ")}"}

      true ->
        {:ok, normalize_recipient_emails(emails)}
    end
  end

  defp resolve_recipients("individual", target_email) do
    case normalize_recipient_emails([target_email]) do
      [email] -> {:ok, [email]}
      _ -> {:error, "target_email is required for individual audience"}
    end
  end

  defp resolve_recipients(audience, _) do
    {:error, "Invalid audience: #{audience}"}
  end

  defp normalize_recipient_rows(rows) do
    rows
    |> Enum.map(&%{&1 | email: normalize_email(&1.email)})
    |> Enum.filter(&EmailAddress.valid?(&1.email))
    |> Enum.uniq_by(& &1.email)
  end

  defp partition_suppressed(recipients) do
    suppressed = MapSet.new(suppressed_emails())
    Enum.split_with(recipients, &(not MapSet.member?(suppressed, recipient_email(&1))))
  end

  defp suppressed_emails do
    Repo.all(from s in EmailSuppression, select: s.email)
  end

  defp retry_failed_recipients_for_campaign(campaign) do
    if campaign.status == "sending" do
      {:error, "Campaign is already sending"}
    else
      do_retry_failed_recipients_for_campaign(campaign)
    end
  end

  defp do_retry_failed_recipients_for_campaign(campaign) do
    failed_records =
      Repo.all(
        from r in EmailCampaignRecipient,
          where: r.campaign_id == ^campaign.id and r.status == "failed",
          order_by: [asc: r.id]
      )

    {retryable_records, invalid_records} =
      Enum.split_with(failed_records, &EmailAddress.valid?(&1.email))

    Enum.each(invalid_records, fn recipient ->
      update_recipient!(recipient, %{
        status: "failed",
        error: "Invalid recipient email"
      })
    end)

    cond do
      failed_records == [] ->
        {:error, "No failed recipients to retry"}

      retryable_records == [] ->
        finalize_campaign(campaign)
        {:error, "No retryable failed recipients found"}

      true ->
        {:ok, sending_campaign} =
          campaign
          |> EmailCampaign.changeset(%{"status" => "sending"})
          |> Repo.update()

        retryable_records =
          Enum.map(retryable_records, fn recipient ->
            update_recipient!(recipient, %{
              status: "pending",
              sent_at: nil,
              error: nil
            })
          end)

        stats =
          deliver_recipients(
            retryable_records,
            sending_campaign,
            sending_campaign.subject,
            sending_campaign.body,
            sending_campaign.preheader
          )

        case finalize_campaign(sending_campaign) do
          {:ok, updated_campaign} -> {:ok, updated_campaign, stats}
          {:error, changeset} -> {:error, changeset}
        end
    end
  end

  defp parse_campaign_id(id) when is_integer(id), do: {:ok, id}

  defp parse_campaign_id(id) do
    case Integer.parse(to_string(id)) do
      {parsed_id, ""} -> {:ok, parsed_id}
      _ -> {:error, :invalid}
    end
  end

  defp deliver_recipients(recipient_records, campaign, subject, body, preheader) do
    recipient_records
    |> Enum.with_index()
    |> Enum.reduce(%{sent_count: 0, failed_count: 0}, fn {recipient, index}, stats ->
      if index > 0, do: Process.sleep(@send_interval_ms)

      case deliver_recipient(recipient, campaign, subject, body, preheader) do
        :ok ->
          Map.update!(stats, :sent_count, &(&1 + 1))

        {:error, _reason} ->
          Map.update!(stats, :failed_count, &(&1 + 1))
      end
    end)
  end

  defp deliver_recipient(recipient, campaign, subject, body, preheader) do
    result =
      with {:ok, body} <- recipient_body(recipient, campaign, body) do
        deliver_email(recipient.email, subject, body, preheader, campaign.audience)
      end

    case result do
      :ok ->
        update_recipient!(recipient, %{
          status: "sent",
          sent_at: DateTime.utc_now() |> DateTime.truncate(:second),
          error: nil
        })

        :ok

      {:error, reason} ->
        Logger.error(
          "Failed to send campaign #{campaign.id} to #{recipient.email}: #{inspect(reason)}"
        )

        update_recipient!(recipient, %{
          status: "failed",
          error: inspect(reason)
        })

        {:error, reason}
    end
  end

  defp recipient_body(recipient, campaign, body) do
    if Repo.exists?(from s in EmailSuppression, where: s.email == ^recipient.email) do
      {:error, "Recipient unsubscribed or is suppressed"}
    else
      if campaign.offer do
        with {:ok, code} <- SubscriptionOffers.issue(campaign, recipient) do
          {:ok, SubscriptionOffers.render(body, campaign.offer, code)}
        end
      else
        {:ok, body}
      end
    end
  end

  defp deliver_email(email, subject, body, preheader, audience, attempt \\ 0) do
    result =
      try do
        email
        |> Emails.admin_broadcast_email(subject, body,
          preheader: preheader,
          audience: audience
        )
        |> Mailer.deliver()
      rescue
        error -> {:error, Exception.message(error)}
      catch
        kind, reason -> {:error, {kind, reason}}
      end

    case result do
      {:ok, _} ->
        :ok

      {:error, reason} ->
        case retry_delay_ms(reason, attempt) do
          nil ->
            {:error, reason}

          delay_ms ->
            Logger.warning(
              "Retrying admin campaign email to #{email} after #{delay_ms}ms: #{inspect(reason)}"
            )

            Process.sleep(delay_ms)
            deliver_email(email, subject, body, preheader, audience, attempt + 1)
        end
    end
  end

  defp create_campaign_record(attrs, user_id, recipient_count, suppressed_count, offer) do
    %EmailCampaign{}
    |> EmailCampaign.changeset(%{
      "subject" => input(attrs, "subject"),
      "body" => input(attrs, "body"),
      "preheader" => input(attrs, "preheader"),
      "audience" => input(attrs, "audience"),
      "target_email" => input(attrs, "target_email"),
      "sent_by" => user_id,
      "recipient_count" => recipient_count,
      "suppressed_count" => suppressed_count,
      "status" => "sending",
      "offer" => offer
    })
    |> Repo.insert()
  end

  defp create_recipient_records!(campaign, recipients) do
    Enum.map(recipients, fn recipient ->
      attrs = %{campaign_id: campaign.id, email: recipient_email(recipient), status: "pending"}

      attrs =
        if campaign.offer,
          do:
            Map.merge(attrs, %{
              user_id: recipient.user_id,
              offer_code: SubscriptionOffers.code(campaign.offer)
            }),
          else: attrs

      %EmailCampaignRecipient{}
      |> EmailCampaignRecipient.changeset(attrs)
      |> Repo.insert!()
    end)
  end

  defp update_recipient!(recipient, attrs) do
    recipient
    |> EmailCampaignRecipient.changeset(attrs)
    |> Repo.update!()
  end

  defp finalize_campaign(campaign) do
    %{sent_count: sent_count, failed_count: failed_count} = campaign_delivery_counts(campaign.id)

    status =
      cond do
        failed_count == 0 and sent_count > 0 -> "sent"
        sent_count > 0 -> "partial_failed"
        true -> "failed"
      end

    campaign
    |> EmailCampaign.changeset(%{
      "status" => status,
      "sent_at" => DateTime.utc_now() |> DateTime.truncate(:second),
      "sent_count" => sent_count,
      "failed_count" => failed_count
    })
    |> Repo.update()
  end

  defp campaign_delivery_counts(campaign_id) do
    counts =
      Repo.all(
        from r in EmailCampaignRecipient,
          where: r.campaign_id == ^campaign_id,
          group_by: r.status,
          select: {r.status, count(r.id)}
      )
      |> Map.new()

    %{
      sent_count: Map.get(counts, "sent", 0),
      failed_count: Map.get(counts, "failed", 0)
    }
  end

  defp normalize_recipient_emails(emails) do
    emails
    |> Enum.map(&normalize_email/1)
    |> Enum.filter(&valid_email?/1)
    |> Enum.uniq()
  end

  defp normalize_email(email) do
    EmailAddress.normalize(email)
  end

  defp valid_email?(email) do
    EmailAddress.valid?(email)
  end

  defp retry_delay_ms(reason, attempt) do
    if retryable_delivery_error?(reason) do
      Enum.at(@rate_limit_retry_delays_ms, attempt)
    end
  end

  defp retryable_delivery_error?(%{status_code: 429}), do: true
  defp retryable_delivery_error?(%{name: "rate_limit_exceeded"}), do: true
  defp retryable_delivery_error?(%{name: :rate_limit_exceeded}), do: true

  defp retryable_delivery_error?(reason) do
    reason
    |> inspect()
    |> String.contains?(["rate_limit_exceeded", "status_code: 429"])
  end

  defp input(attrs, key, default \\ "")

  defp input(attrs, key, default) when is_map(attrs) do
    value = Map.get(attrs, key) || Map.get(attrs, String.to_atom(key)) || default

    value
    |> to_string()
    |> String.trim()
  end

  defp input(_, _, default), do: default
end
