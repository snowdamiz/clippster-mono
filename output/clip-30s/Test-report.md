# Night Run · 30-second single-clip test

[Play side by side](Before-and-after.mp4) · [Interactive comparison](Compare.html) · [Before](Before-30s.mp4) · [Delivered edit](After-30s.mp4) · [Native export](Editor-Export.mp4)

Extract the files into one folder before using Compare.html. Drag the divider or choose a race moment. Audio plays once.

## Result

The AI completed the visual edit and kept the full 30 seconds. Exact source-audio preservation required an extra step after the native export.

| Check | Before | Native export | Delivered edit |
| --- | --- | --- | --- |
| Duration, both tracks | 30.000 s | 30.000 s | 30.000 s |
| Picture | 1280×720, 24 fps | 1920×1080, 30 fps | 1920×1080, 30 fps |
| Decoded frames | 720 | 900 | 900 |
| AAC | 44.1 kHz mono | 48 kHz stereo | 44.1 kHz mono |
| Integrated loudness | −19.3 LUFS | −16.4 LUFS | −19.3 LUFS |
| Source audio matches exactly | Baseline | No | Yes |

The original AAC track from Before-30s.mp4 was copied into the final MP4 without re-encoding. Both the AAC stream and decoded PCM hashes match the 30-second input. The video bitstream matches the native export. No additional music, effects or narration were mixed in. The native renderer reported no loudness normalization. The difference arose during audio conversion.

## What to look for

- **0.5–4.4 s** — Night Run opening title and animated check pattern.
- **7.77–11.7 s** — Diagonal stripe wipe into the drift counter and path trace.
- **16.7–19.8 s** — Tracking brackets, camera movement and P3-to-P2 callout.
- **23.7–27.3 s** — Checkered wipe and photo-finish graphic. The position stays P2, as shown in the source.
- **27.4–30 s** — Clean full-frame ending.

The two transitions briefly cross the gameplay and webcam. Camera motion peaks at 1.068× and trims the outside edges of the corner panels. Check the wipes and tracking in the comparison. The flag and stripe animations intentionally travel outside the frame. The renderer flagged their bounds during review. A frame-by-frame scan found no stalls of 0.25 seconds or longer despite the source keyframe warning.

## Test scope

The earlier attachments were shorter than 30 seconds. The input is one continuous excerpt of the local Clippster racing demo, landing/public/__brag/source.mp4, from 6 to 36 seconds. The 30-second file is the audio comparison baseline.

A temporary test account used the real server API routes, configured live AI service, Clippster editor tools, document validator, compiler, review snapshots and Hyperframes renderer. The source analysis used a silent low-resolution video and the AI reviewed stills. The audio stayed local. The test harness supplied the input and accepted the plan programmatically. It did not exercise the installed desktop file picker or a real billing account. An unrelated background auth cleanup timed out on a test database connection. The video session completed and the export used the saved edit. No production code was changed.

The timeline contains one 30-second shot at 1×, starting at zero, with seven overlays and 14 camera keys. The editor reviewed and revised the graphics. The input, final edit and side-by-side MP4 passed full decode checks. Local browser checks covered comparison playback, seeking, pause synchronization and muting.

[Technical verification](verification.json) · [Frame scan](motion.json) · [Sample frames](compare.jpg)
