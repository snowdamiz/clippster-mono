defmodule ClippsterServer.AI.VideoDirection do
  @moduledoc "Bounded project controls and editorial direction shared by planning and rendering."
  @styles %{
    "auto" =>
      "Choose a treatment from the actual material. Name the visual device that links the scenes.",
    "launch" =>
      "Premium launch. Open on the finished result. Match-cut to the exact control, show the change, return to the payoff.",
    "cinematic" =>
      "Use motivated reveals, a deliberate change of scale and an unhurried final hold.",
    "motion" =>
      "Design a coherent graphic system. Animate paths, masks and type around one recurring shape.",
    "commercial" =>
      "Open with the product in use. Show a concrete benefit and finish with the supplied offer.",
    "documentary" =>
      "Preserve complete thoughts. Use dated evidence, restrained lower thirds and natural sound.",
    "social" =>
      "Hook on action, shorten waiting, keep text inside platform safe areas and end on a loop.",
    "gaming" =>
      "Set up the stakes, preserve the decisive action and reaction. Keep the HUD legible.",
    "podcast" =>
      "Keep words and reactions intact. Change framing at speaker turns. Avoid competing narration.",
    "minimal" => "Restrained type hierarchy, whitespace, one accent and a few precise moves.",
    "tutorial" =>
      "Show the outcome, follow each real interaction, settle before clicks and hold the resulting state.",
    "type" =>
      "Use rhythmic masked phrases with a stable baseline. Emphasize a single word at a time.",
    "creator" =>
      "Use the Creator Edit Playbook, this creator's brand and hard rules. Prioritize speech and evidence.",
    "reference" =>
      "Use measured reference cadence and type treatment with the user's own sources."
  }
  @voices ~w(off upload af_heart af_bella am_michael am_adam bf_emma bm_george)
  def validate(raw) when is_map(raw) do
    style = Map.get(raw, "style", "auto")
    voice = Map.get(raw, "voice", "off")
    speed = Map.get(raw, "speed", 1)
    volume = Map.get(raw, "volume", 1)
    pronunciation = Map.get(raw, "pronunciation", "")

    if Map.has_key?(@styles, style) and voice in @voices and is_number(speed) and speed >= 0.7 and
         speed <= 1.4 and
         is_number(volume) and volume >= 0 and volume <= 1.5 and is_binary(pronunciation) and
         byte_size(pronunciation) <= 2000 do
      {:ok,
       %{
         "style" => style,
         "voice" => voice,
         "speed" => speed,
         "volume" => volume,
         "pronunciation" => pronunciation
       }}
    else
      {:error, "Invalid video style or narration settings."}
    end
  end

  def validate(_), do: {:error, "Invalid video production settings."}

  def context(session) do
    p =
      case session.document do
        %{"storyboard" => %{"settings" => settings}} ->
          case validate(settings) do
            {:ok, current} -> current
            _ -> session.production || %{}
          end

        _ -> session.production || %{}
      end
    style = if session.reference_blueprint, do: "reference", else: p["style"] || "auto"

    %{
      "style" => style,
      "direction" => Map.fetch!(@styles, style),
      "voice" => p["voice"] || "off",
      "speed" => p["speed"] || 1,
      "preserveSpeech" =>
        session.playbook_enabled or style in ["podcast", "creator", "documentary"]
    }
  end
end
