defmodule ClippsterServer.AI.VideoDirectionTest do
  use ExUnit.Case, async: true
  alias ClippsterServer.AI.{VideoAgent, VideoDirection, VideoPlanner, VideoSession}

  test "production settings are bounded, allowlisted and private" do
    assert {:ok, p} =
             VideoDirection.validate(%{
               "voice" => "af_heart",
               "style" => "launch",
               "pronunciation" => "private=secret",
               "upload" => "recording.wav"
             })

    refute Map.has_key?(p, "upload")
    session = %VideoSession{production: p}
    assert VideoDirection.context(session)["style"] == "launch"
    context = VideoAgent.session_context(session)
    assert context =~ "Production director"
    refute context =~ "private=secret"

    for invalid <- [
          %{"style" => "bogus"},
          %{"speed" => 0.01},
          %{"voice" => "unknown"},
          %{"volume" => -1},
          %{"speed" => false},
          nil
        ] do
      assert {:error, _} = VideoDirection.validate(invalid)
    end

    assert VideoDirection.context(%{session | reference_blueprint: %{}})["style"] == "reference"
  end

  test "a voice plan requires speech and keeps motion and sound separate" do
    session = %VideoSession{production: %{"voice" => "af_heart"}}

    beat = %{
      "kind" => "scene",
      "what" => "Hold",
      "seconds" => 3,
      "motion" => "Push",
      "sound" => "Quiet"
    }

    plan = %{
      "title" => "Welcome",
      "beats" => [beat],
      "goal" => "reach",
      "direction" => "One move",
      "review" => "Confirm date"
    }

    assert {:error, _} = VideoPlanner.validate_plan(plan, session)
    voiced = put_in(plan, ["beats"], [Map.put(beat, "narration", "Hi.")])

    assert {:ok,
            %{
              "beats" => [%{"narration" => "Hi.", "motion" => "Push", "sound" => "Quiet"}],
              "review" => "Confirm date"
            }} = VideoPlanner.validate_plan(voiced, session)

    assert {:ok, _} =
             VideoPlanner.validate_plan(plan, %{session | production: %{"voice" => "upload"}})
  end

  test "creator projects carry the supplied original workflow" do
    context = VideoAgent.session_context(%VideoSession{playbook_enabled: true})
    assert context =~ "Original creator workflow"
    assert context =~ "creator-edit-playbook"
  end
end
