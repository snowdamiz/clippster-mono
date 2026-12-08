defmodule ClippsterServerWeb.NewsRoutesTest do
  use ExUnit.Case, async: true
  alias ClippsterServerWeb.{NewsController, Router}

  test "clients have cached reads and search but cannot trigger provider collection" do
    routes = Router.__routes__()
    assert Enum.any?(routes, &(&1.path == "/api/news" and &1.verb == :get))
    assert Enum.any?(routes, &(&1.path == "/api/news/search" and &1.verb == :post))
    refute Enum.any?(routes, &(&1.path == "/api/news/fetch"))
    refute function_exported?(NewsController, :fetch, 2)
  end
end
