defmodule ClippsterServer.Repo.Migrations.CreateCryptoRedemptions do
  use Ecto.Migration

  def up do
    create table(:crypto_redemptions, primary_key: false) do
      add :signature, :text, primary_key: true
    end

    for table <- ["subscriptions", "organization_subscriptions"] do
      execute """
      INSERT INTO crypto_redemptions(signature)
      SELECT regexp_replace(stripe_subscription_id, '^(crypto|promo)_', '') FROM #{table}
      WHERE payment_method = 'crypto' AND stripe_subscription_id IS NOT NULL
      ON CONFLICT DO NOTHING
      """
    end

    for table <- ["credit_transactions", "organization_credit_transactions"] do
      execute """
      INSERT INTO crypto_redemptions(signature)
      SELECT tx_signature FROM #{table} WHERE payment_method = 'solana' AND status = 'confirmed' AND tx_signature IS NOT NULL
      ON CONFLICT DO NOTHING
      """
    end
  end

  def down, do: drop(table(:crypto_redemptions))
end
