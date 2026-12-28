defmodule ClippsterServer.Design.OverlayProject do
  use Ecto.Schema
  import Ecto.Changeset
  import Ecto.Query

  alias ClippsterServer.Repo

  schema "overlay_projects" do
    belongs_to :user, ClippsterServer.Accounts.User
    field :name, :string
    field :kit, :boolean, default: false
    field :thumbnail, :string
    field :document, :map
    field :revision, :integer, default: 1
    timestamps(type: :utc_datetime_usec)
  end

  def list(user_id) do
    Repo.all(
      from p in __MODULE__,
        where: p.user_id == ^user_id,
        order_by: [desc: p.updated_at],
        select: map(p, [:id, :kit, :revision, :name, :thumbnail, :updated_at])
    )
  end

  def get(user_id, id) do
    case Ecto.Type.cast(:id, id) do
      {:ok, n} when is_integer(n) and n > 0 and n < 9_223_372_036_854_775_808 ->
        Repo.get_by(__MODULE__, id: n, user_id: user_id)

      _ ->
        nil
    end
  end

  def changeset(project, params) do
    project
    |> cast(params, [:name, :document, :thumbnail])
    |> update_change(:name, &String.trim/1)
    |> validate_required([:name, :document])
    |> validate_length(:name, max: 80)
    |> validate_length(:thumbnail, max: 250_000)
    |> validate_format(:thumbnail, ~r{^data:image/(jpeg|webp|png);base64,})
    |> validate_change(:document, fn :document, doc ->
      cond do
        not valid_document?(doc) -> [document: "invalid overlay document"]
        byte_size(Jason.encode!(doc)) > 32_000_000 -> [document: "exceeds 32 MB"]
        true -> []
      end
    end)
  end

  defp valid_document?(%{"version" => 1} = doc) do
    assets = Map.get(doc, "assets", [])
    versions = Map.get(doc, "versions", [])

    is_list(assets) and length(assets) <= 128 and
      Enum.all?(
        assets,
        &(is_binary(&1) and
            String.starts_with?(&1, [
              "data:image/png;base64,",
              "data:image/jpeg;base64,",
              "data:image/webp;base64,"
            ]))
      ) and
      is_list(versions) and length(versions) <= 15 and
      Enum.all?([doc | versions], &valid_pack?(&1, length(assets)))
  end

  defp valid_document?(_), do: false

  defp valid_pack?(%{"k" => kit, "idx" => idx, "scenes" => scenes}, count)
       when is_integer(kit) and kit in 0..24 and is_list(scenes) and length(scenes) <= 100 and
              is_integer(idx) and idx >= 0 and idx < length(scenes) do
    Enum.all?(scenes, fn
      %{"name" => name, "layers" => layers} = scene when is_binary(name) and is_list(layers) ->
        valid_asset?(Map.get(scene, "bg", %{}), count) and
          Enum.all?(layers, fn
            %{"x" => x, "y" => y, "z" => z, "txt" => t} = layer
            when is_number(x) and is_number(y) and is_number(z) and is_binary(t) ->
              valid_asset?(layer, count)

            _ ->
              false
          end)

      _ ->
        false
    end)
  end

  defp valid_pack?(_, _), do: false

  defp valid_asset?(%{"src" => _}, _), do: false
  defp valid_asset?(%{"asset" => i}, count), do: is_integer(i) and i >= 0 and i < count
  defp valid_asset?(holder, _), do: is_map(holder)
end
