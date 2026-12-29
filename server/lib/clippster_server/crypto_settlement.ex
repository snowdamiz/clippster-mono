defmodule ClippsterServer.CryptoSettlement do
  alias ClippsterServer.Repo

  def claim!(signature) do
    case Repo.insert_all("crypto_redemptions", [%{signature: signature}], on_conflict: :nothing) do
      {1, _} -> :ok
      _ -> Repo.rollback(:already_processed)
    end
  end

  def verify(tx_signature, from_address, expected_sol_amount)
      when is_binary(tx_signature) and is_binary(from_address) and is_number(expected_sol_amount) and
             expected_sol_amount > 0 do
    alias ClippsterServer.Credits
    alias ClippsterServer.JsScripts

    company_wallet = Credits.get_company_wallet_address()

    payload =
      Jason.encode!(%{
        tx_signature: tx_signature,
        from_address: from_address,
        to_address: company_wallet,
        expected_sol_amount: expected_sol_amount,
        rpc_url: System.get_env("SOLANA_RPC_URL", "https://api.mainnet-beta.solana.com")
      })

    temp_file =
      Path.join(System.tmp_dir!(), "sub_verify_#{:erlang.unique_integer([:positive])}.json")

    File.write!(temp_file, payload)

    script_path = JsScripts.script_path("payment_verify.js")
    node_path = JsScripts.find_node_executable()

    result =
      case System.cmd(node_path, [script_path, temp_file], stderr_to_stdout: true) do
        {output, 0} ->
          case Jason.decode(output) do
            {:ok, %{"valid" => true}} -> {:ok, :verified}
            {:ok, %{"valid" => false, "error" => error}} -> {:error, error}
            _ -> {:error, :verification_failed}
          end

        {_output, _exit_code} ->
          {:error, :verification_failed}
      end

    File.rm(temp_file)
    result
  end

  def verify(_, _, _), do: {:error, :invalid_payment}
end
