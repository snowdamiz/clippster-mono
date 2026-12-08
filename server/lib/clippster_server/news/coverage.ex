defmodule ClippsterServer.News.Coverage do
  @moduledoc "Server-owned coverage rotation; each slot uses exactly one budgeted request."

  @categories ~w(general science sports business health entertainment tech politics food travel)
  @feeds [
    [categories: Enum.join(@categories, ",")],
    [search: "finance | economy | inflation | \"interest rates\" | \"Federal Reserve\""],
    [categories: "sports"],
    [search: "stocks | earnings | acquisition | IPO | \"stock market\""],
    [categories: "tech"],
    [search: "bitcoin | ethereum | cryptocurrency | crypto"],
    [categories: "politics"],
    [categories: "entertainment"],
    [categories: "business"],
    [categories: "science"],
    [categories: "health"],
    [categories: "food,travel,general"]
  ]

  def categories, do: @categories
  def feed(cursor), do: Enum.at(@feeds, rem(cursor, length(@feeds)))
end
