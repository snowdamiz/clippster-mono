defmodule ClippsterServer.CreditAmount do
  def pack_types, do: ~w(small medium large)

  def detection(hours, first_run, enhanced, skill) do
    multiplier =
      case {enhanced, skill} do
        {true, true} -> 5
        {_, true} -> 3
        {true, _} -> 2
        _ -> 1
      end

    Float.ceil(hours * 60 * if(first_run, do: 1.0, else: 0.7)) * multiplier
  end

  def transcription(minutes, _, true), do: Float.round(minutes * 1.0, 6)

  def transcription(minutes, enhanced, false),
    do: Float.ceil(minutes * if(enhanced, do: 0.6, else: 0.3))

  def positive(value) when is_number(value) or is_binary(value) or is_struct(value, Decimal) do
    case Decimal.parse(to_string(value)) do
      {%Decimal{coef: n, sign: 1} = amount, ""} when is_integer(n) and n > 0 -> {:ok, amount}
      _ -> {:error, :invalid_amount}
    end
  end

  def positive(_), do: {:error, :invalid_amount}
end
