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
  def list_campaigns(summary \\ false) do
    query = from c in EmailCampaign, order_by: [desc: c.inserted_at]

    if summary do
      Repo.all(
        from c in query,
          select:
            map(c, [
              :id,
              :subject,
              :audience,
              :offer,
              :recipient_count,
              :sent_count,
              :failed_count,
              :suppressed_count,
              :status,
              :sent_at,
              :inserted_at
            ])
      )
    else
      Repo.all(query)
    end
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
        {:ok, _} -> {:ok, recipient}
        {:error, reason} -> {:error, reason}
      end
    end
  end

  @doc """
  Queues a broadcast email campaign.
  attrs: %{subject, body, preheader, audience, target_email}
  user_id: admin user sending the campaign
  """
  def send_campaign(attrs, user_id) do
    subject = input(attrs, "subject")
    body = input(attrs, "body")
    audience = input(attrs, "audience")

    with :ok <- validate_campaign_content(subject, body),
         {:ok, offer} <- SubscriptionOffers.validate(audience, attrs["offer"]),
         {:ok, recipients} <- resolve_campaign_recipients(audience, attrs),
         {deliverable, suppressed} <- partition_suppressed(recipients),
         :ok <- validate_deliverable_recipients(deliverable, suppressed),
         {:ok, campaign} <-
           Repo.transaction(fn ->
             reject_duplicate!(attrs, user_id, offer, deliverable)

             case create_campaign_record(
                    attrs,
                    user_id,
                    length(deliverable),
                    length(suppressed),
                    offer
                  ) do
               {:ok, campaign} ->
                 create_recipient_records!(campaign, deliverable)
                 campaign

               {:error, reason} ->
                 Repo.rollback(reason)
             end
           end) do
      {:ok, campaign, %{queued: true}}
    end
  end

  defp reject_duplicate!(attrs, user_id, offer, recipients) do
    # Serialize simultaneous submissions by sender. Delivery locks use negative IDs.
    Repo.query!("SELECT pg_advisory_xact_lock($1::bigint)", [user_id])
    subject = input(attrs, "subject")
    audience = input(attrs, "audience")
    cutoff = DateTime.add(DateTime.utc_now(), -300, :second)

    candidates =
      Repo.all(
        from c in EmailCampaign,
          where: c.sent_by == ^user_id and c.subject == ^subject and c.audience == ^audience,
          where: c.status == "sending" or c.inserted_at >= ^cutoff
      )

    emails = MapSet.new(recipients, &recipient_email/1)

    for c <- candidates,
        c.body == input(attrs, "body"),
        (c.preheader || "") == input(attrs, "preheader"),
        c.offer == offer,
        c.recipient_count == MapSet.size(emails) do
      existing =
        Repo.all(from r in EmailCampaignRecipient, where: r.campaign_id == ^c.id, select: r.email)

      if MapSet.new(existing) == emails,
        do: Repo.rollback("This campaign was already queued. Check campaign history.")
    end
  end

  @doc """
  Retries only failed recipients for an existing campaign.
  """
  def retry_failed_recipients(campaign_id) do
    with {:ok, campaign_id} <- parse_campaign_id(campaign_id),
         %EmailCampaign{} = campaign <- Repo.get(EmailCampaign, campaign_id) do
      queue_campaign_retry(campaign)
    else
      _ -> {:error, "Campaign not found"}
    end
  end

  def campaign_report(id) do
    with {:ok, id} <- parse_campaign_id(id),
         %EmailCampaign{} <- Repo.get(EmailCampaign, id) do
      {:ok, ClippsterServer.AdminMessaging.Analytics.report(id)}
    else
      _ -> {:error, "Campaign not found"}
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

           Repo.update!(
             Ecto.Changeset.change(campaign, status: "sending", failed_count: 0, sent_at: nil)
           )
         end) do
      {:ok, campaign} -> {:ok, campaign, %{queued: true}}
      error -> error
    end
  end

  def process_queued_campaigns do
    ids =
      Repo.all(
        from c in EmailCampaign,
          where: c.status == "sending",
          order_by: c.id,
          select: c.id
      )

    results =
      Enum.map(ids, fn id ->
        try do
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
        rescue
          error ->
            Logger.error("Campaign #{id}: #{Exception.format(:error, error, __STACKTRACE__)}")
        end
      end)

    if Enum.any?(results, &match?({:ok, %{status: "sending"}}, &1)),
      do: @send_interval_ms,
      else: 5_000
  end

  defp process_queued_campaign(id) do
    case Repo.get(EmailCampaign, id) do
      %EmailCampaign{status: "sending"} = campaign ->
        recipients =
          Repo.all(
            from r in EmailCampaignRecipient,
              where: r.campaign_id == ^id and r.status == "pending",
              order_by: r.id,
              limit: 20
          )

        recipients
        |> Enum.with_index()
        |> Enum.each(fn {recipient, index} ->
          if index > 0, do: Process.sleep(@send_interval_ms)
          deliver_recipient(recipient, campaign)
        end)

        save_campaign_progress(campaign)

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

  defp resolve_campaign_recipients(audience, %{"source_campaign_id" => id} = attrs) do
    with true <- is_integer(id) and id > 0 and input(attrs, "recipient_emails") == "",
         :ok <- validate_selection(attrs["selected_emails"]),
         [_ | _] = emails <-
           Repo.all(
             from r in EmailCampaignRecipient, where: r.campaign_id == ^id, select: r.email
           )
           |> normalize_recipient_emails(),
         {:ok, rows} <- reused_audience(audience, attrs, emails) do
      {:ok, select_recipients(rows, attrs["selected_emails"])}
    else
      false -> {:error, "Invalid campaign recipient source"}
      [] -> {:error, "No saved recipients for this campaign"}
      {:error, _} = error -> error
    end
  end

  defp resolve_campaign_recipients(audience, attrs) do
    with {:ok, base} <- audience_recipients(audience, attrs),
         {:ok, additional} <- pasted_recipients(input(attrs, "recipient_emails")),
         :ok <- validate_selection(attrs["selected_emails"]) do
      base = select_recipients(base, attrs["selected_emails"])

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

  defp reused_audience("custom", _, emails) do
    {:ok, Enum.map(emails, &%{email: &1, name: nil, user_id: nil})}
  end

  defp reused_audience(audience, attrs, emails) do
    with {:ok, rows} <- audience_recipients(audience, attrs) do
      {:ok, select_recipients(rows, emails)}
    end
  end

  defp select_recipients(rows, nil), do: rows

  defp select_recipients(rows, emails) do
    selected = MapSet.new(emails)
    Enum.filter(rows, &MapSet.member?(selected, recipient_email(&1)))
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

  defp parse_campaign_id(id) when is_integer(id), do: {:ok, id}

  defp parse_campaign_id(id) do
    case Integer.parse(to_string(id)) do
      {parsed_id, ""} -> {:ok, parsed_id}
      _ -> {:error, :invalid}
    end
  end

  defp deliver_recipient(recipient, campaign) do
    result =
      with true <- EmailAddress.valid?(recipient.email),
           {:ok, body} <- recipient_body(recipient, campaign, campaign.body) do
        deliver_email(
          recipient.email,
          campaign.subject,
          body,
          campaign.preheader,
          campaign.audience
        )
      else
        false -> {:error, "Invalid recipient email"}
        error -> error
      end

    case result do
      {:ok, resend_id} ->
        update_recipient!(recipient, %{
          resend_id: resend_id,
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
          error: if(is_binary(reason), do: reason, else: inspect(reason))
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
      {:ok, %{id: id}} when is_binary(id) ->
        {:ok, id}

      {:ok, _} ->
        {:ok, nil}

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
    now = DateTime.truncate(DateTime.utc_now(), :second)

    recipients
    |> Enum.chunk_every(500)
    |> Enum.each(fn batch ->
      rows =
        Enum.map(batch, fn recipient ->
          attrs = %{
            campaign_id: campaign.id,
            email: recipient_email(recipient),
            status: "pending"
          }

          attrs =
            if campaign.offer,
              do:
                Map.merge(attrs, %{
                  user_id: recipient.user_id,
                  offer_code: SubscriptionOffers.code(campaign.offer)
                }),
              else: attrs

          changeset = EmailCampaignRecipient.changeset(%EmailCampaignRecipient{}, attrs)
          unless changeset.valid?, do: Repo.rollback(changeset)
          Map.merge(changeset.changes, %{status: "pending", inserted_at: now, updated_at: now})
        end)

      Repo.insert_all(EmailCampaignRecipient, rows)
    end)
  end

  defp update_recipient!(recipient, attrs) do
    recipient
    |> EmailCampaignRecipient.changeset(attrs)
    |> Repo.update!()
  end

  defp save_campaign_progress(campaign) do
    %{sent_count: sent_count, failed_count: failed_count, pending_count: pending} =
      campaign_delivery_counts(campaign.id)

    status =
      cond do
        pending > 0 -> "sending"
        failed_count == 0 and sent_count > 0 -> "sent"
        sent_count > 0 -> "partial_failed"
        true -> "failed"
      end

    campaign
    |> EmailCampaign.changeset(%{
      "status" => status,
      "sent_at" => if(pending == 0, do: DateTime.truncate(DateTime.utc_now(), :second)),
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
      pending_count: Map.get(counts, "pending", 0),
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
