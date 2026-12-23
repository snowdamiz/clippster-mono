defmodule ClippsterServer.AI.SystemPromptTest do
  use ExUnit.Case, async: true

  alias ClippsterServer.AI.SystemPrompt

  test "VOD modes share the clip schema and have separate evidence instructions" do
    standard = SystemPrompt.vod(:standard, "category context")
    enhanced = SystemPrompt.vod(:enhanced, "category context")

    assert standard =~ "Individual word timings are unavailable"
    refute standard =~ "Watch the attached video"
    assert enhanced =~ "Watch the attached video"
    assert enhanced =~ "[no speech]"

    for prompt <- [standard, enhanced] do
      assert prompt =~ "category context"
      refute prompt =~ "pending_clip"
      assert [%{"clips" => []}, %{"clips" => [clip]}] = examples(prompt)
      assert [%{"start_time" => start, "end_time" => finish}] = clip["segments"]
      assert clip["total_duration"] == finish - start
      assert clip["socialMediaPost"] != ""
    end
  end

  test "live prompt only requests the pending moment contract and all seven scores" do
    prompt = SystemPrompt.realtime("news reference")
    assert prompt =~ "news reference"
    refute prompt =~ "socialMediaPost"
    refute prompt =~ "VOD SELECTION"

    assert [
             %{"context_change" => false, "clip_state" => nil, "pending_clip" => nil},
             %{"context_change" => false, "clip_state" => "open", "pending_clip" => clip}
           ] = examples(prompt)

    for key <- ~w(hook payoff emotion shareability density signal boundary) do
      assert clip[key <> "_score"] in 0..100
    end
  end

  defp examples(prompt) do
    Regex.scan(~r/^\{.*?\}$/ms, prompt, capture: :first)
    |> Enum.map(fn [json] -> Jason.decode!(json) end)
  end
end
