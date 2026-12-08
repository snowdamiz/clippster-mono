defmodule ClippsterServer.NewsCoverageTest do
  use ExUnit.Case, async: true
  alias ClippsterServer.News.Coverage

  test "rotation includes every category and dedicated finance, stock, and crypto searches" do
    feeds = Enum.map(0..11, &Coverage.feed/1)
    assert Coverage.feed(12) == Coverage.feed(0)
    assert Enum.any?(feeds, &String.contains?(Keyword.get(&1, :search, ""), "inflation"))
    assert Enum.any?(feeds, &String.contains?(Keyword.get(&1, :search, ""), "earnings"))
    assert Enum.any?(feeds, &String.contains?(Keyword.get(&1, :search, ""), "bitcoin"))

    assert Enum.sort(Coverage.categories()) ==
             Enum.sort(
               ~w(general science sports business health entertainment tech politics food travel)
             )
  end
end
