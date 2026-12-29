# Clippster AI Video Editor — production audit

## Review the exports

[First cut](generate.mp4) · [AI revision](revise.mp4) · [First cut with sound effects](mix.mp4) · [Storyboard UI](storyboard.png)

The test brief requested a 20-second, four-scene launch film for Clippster AI Video Editor. It specified a recurring playhead, English voiceover, abstract motion graphics, no simulated interface and no music. The revision requested only an on-screen change from “Try Clippster” to “Start creating” and explicitly kept the audio. The spoken CTA in the revision remains “Try Clippster.”

The two exports have identical decoded audio, cue schedules and composition source files. The agent changed the closing scene’s text variable. The mix is a separate render of the first cut. The live test harness lacked the composition callback, so I replayed the six requested sound effects separately through the app’s score validator, effects engine, compiler and renderer. The mix measured −14.0 LUFS and −1 dBFS true peak.

## Comparison with five local Brag films

Every file below is a 1920 × 1080, 30 fps MP4. The two top rows of the image are the generated film and its revision. The remaining rows match the reference films in table order. Each strip samples five evenly spaced moments.

![Five frames per film](comparison.jpg)

| Film | Seconds | Moving frames | LUFS | Technical score |
| --- | ---: | ---: | ---: | ---: |
| Clippster test, both versions | 20 | 40% | −14.1 | 80 |
| [Overlay Creator](../../brag-output-2026-12-28-141813/brag.mp4) | 40 | 63% | −15.4 | 85 |
| [AI Video Editor](../../brag-output-2026-12-28-170040/brag.mp4) | 42 | 54% | −16.2 | 90 |
| [Image Editor](../../brag-output-2026-12-07-image-editor-film/brag.mp4) | 25 | 38% | −13.9 | 100 |
| [Video Editor, transcript cut](../../brag-output-2026-12-07-transcript-cut/brag.mp4) | 25 | 18% | −21.2 | 85 |
| [Live clipping](../../brag-output-2026-12-07-liveclip-film/clippster-live-to-scheduled.mp4) | 35 | 36% | −14.5 | 95 |

The existing renderer scores measurable defects and warnings. It subtracts 15 points per error and 5 per warning. It cannot judge storytelling or visual quality. The test had no errors and four warnings. The opening design holds from 0.73 to 3.27 seconds. The voice-only cut also has pauses at 2.48–4.36, 6.77–10.36 and 12.78–15.35 seconds. The motion detector counts frames with sufficient whole-frame change. It detected no hard cuts between the four visually continuous scenes.

**Visual finding.** The recurring coral playhead, consistent type and restrained palette keep the sample coherent. The latest Brag films show more of the actual product, more frequent changes in framing and more sustained movement. The test demonstrates the generated design and revision workflow. It does not establish equivalent quality on matched product footage. For a comparable walkthrough, supply real captures of each interaction, select Premium product launch with Full motion graphics and review each result state in the storyboard. Match reference can use the timing and framing of an example.

## What ran

- Live planning, generation, snapshot review, correction and revision used the configured AI provider with a temporary SQL sandbox account. No production account or deployment was used. The model recovered from an incomplete write, then opened and corrected scene files after reviewing frames. The original creator workflow is loaded for Creator Playbook projects. This film used the launch preset.
- A browser harness mounted the actual Vue storyboard, using a test project and a bridge to the real Node sidecar. Preview, approval and a one-line edit ran locally. The unchanged voice files were reused. Restoring a missing synthesized file reproduced its bytes. Users must reselect missing uploaded recordings.
- Kokoro rendered the four local voice lines. Comparing the original waveforms with decoded output at 8 kHz yielded 5 ms of delay on each line and correlations above 0.994. The sample’s animated waveform is illustrative. It does not trace the actual amplitude.
- The client test selection covered AI video and creator skills, with 236 passes. There were 53 passing video server tests and 26 passing renderer tests. Vue type checking, a Vite production build in memory and Git whitespace checks passed.
- Local development and test databases have the new production settings field. The local development database also needed the existing compose_music migration. Three unrelated pending migrations were left alone. During the live sandbox run an unrelated background auth cleanup process timed out on a sandbox connection. Both video runs completed.
- The review used separate live server, browser and renderer harnesses. It did not exercise a signed desktop installer, a production credit transaction or each combination of style, media and voice. The first voice use requires a model download. The six built-in voice choices are English. Explicit recording import and voice-off modes are available.

## Evidence

[Planner output](live-plan.json) · [Approved schedule](board.json) · [Timing measurements](timing.json) · [First cut QA](generate-report.json) · [Revision QA](revise-report.json) · [Effects mix QA](mix-report.json) · [Reference metrics](references.json)
