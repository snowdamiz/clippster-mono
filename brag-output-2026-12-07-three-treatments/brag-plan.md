# Clippster — "One moment. Three ways to present it."

**Format:** 1920×1080, 30 fps, 30.0 s (900 frames), 120 BPM; every scene cut is on a beat (3.0, 9.0, 15.0, 21.5, 27.5 s).
**Tone:** polished app-store. Real UI, short captions, comparison as the payoff. No performance claims.
**Skill:** `/brag-lite` is not installed here, so this follows `/brag-slim` from github.com/latent-spaces/brag (`skills/brag-slim/SKILL.md`).

## Angle
A clipper has one 6-second moment from a stream. In Clippster's manual framing editor they build it three ways: subject-first, context-first and statement-first. Each version is a separate build of the same clip, and the film ends with all three playing in sync.

## Fictional source (no real people or data)
- `fixture-source.mp4`: 1920×1080, 10 s. On the left is "Mara", an illustrated fictional streamer. On the right is "Apex Drift", a fictional top-down racer, with a race panel and a stream chat that uses made-up handles.
- Clip interval: source 2.0 → 8.0 s (6.0 s). It is the same in all three builds.
- Spoken words: "Okay, no brakes. I'm taking the inside line. Watch this... Yes! P1!" The voice is synthetic (Kokoro TTS, voice `af_heart`), and the word timings are fixtures (`words_clip.json`).

## The three treatments (all set through real controls)
| | Composition | Subtitles | Text box |
|---|---|---|---|
| **A · Subject-first** | 1 region: streamer crop → full 9:16 | Animation **None**, 40 px, Bold, default position (85%) | none |
| **B · Context-first** | 2 regions: streamer and race → **Stack** | **Karaoke**, App Cyan highlight, dragged to the seam (50%) | none |
| **C · Statement-first** | **Use 16:9** + **Blur 18** (full frame over blurred fill) | **Single Word**, Multi-color, 76 px, Black, dragged to 78% | "No brakes. She called the inside line." · size 54 · top (20%) |

## Storyboard
| # | Time | Frames | Scene | On screen |
|---|---|---|---|---|
| 1 | 0.0–3.0 | 0–89 | Hook: the source moment plays (clip 0–3 s) with its audio | "One moment." → "Three ways to present it." |
| 2a | 3.0–6.0 | 90–179 | Treatment A in ManualPOIEditor: Add region → unlock → crop the streamer → fill the output → Subtitles None/40/Bold → Apply. The camera pushes into the output preview. | Recipe list builds up step by step |
| 2b | 6.0–9.0 | 180–269 | Matched cut: the editor preview (playhead at clip 2.4 s) becomes the rendered build A (clip 2.4 → 5.4 s) | "Tight crop. Quiet captions." |
| 3a | 9.0–12.0 | 270–359 | Treatment B: two regions, Stack, Karaoke + cyan, subtitles dragged to the seam → Apply | Recipe |
| 3b | 12.0–15.0 | 360–449 | Matched cut → rendered build B | "Streamer over the race. Captions on the seam." |
| 4a | 15.0–18.5 | 450–554 | Treatment C: Use 16:9 + Blur 18, Clip text box typed and resized, Single Word + Multi-color + 76 px + Black, drag text and subtitles → Apply | Recipe |
| 4b | 18.5–21.5 | 555–644 | Matched cut → rendered build C | "The whole frame. A headline. One word at a time." |
| 5 | 21.5–27.5 | 645–824 | A, B and C play frame-locked over the full 6.0 s clip, with the clip audio | "Same 6 seconds. Same words. Three builds." |
| 6 | 27.5–30.0 | 825–899 | Clippster wordmark (`client/public/logo.svg`) | "One moment. Three ways to present it." |

Poster (`brag.jpg`) = frame 790 (scene 5, everyone on "Yes! P1!"), baked in as frame 0.

## Sound
The music is written in A minor on a 120 BPM grid: pad, sub bass on 8th notes, kick on beats from 3.0 s, hats on off-beats, and a pluck arpeggio from 9.0 s. The music ducks under the dialogue in the hook and the finale. Soft whooshes end exactly on each scene cut, a tuned tone marks each matched cut, and quiet clicks sit on each recorded mouse-down.
