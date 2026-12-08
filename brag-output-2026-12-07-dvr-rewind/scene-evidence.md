# Scene-to-source evidence

Repo `clippster-mono` at `a84cc52e` (working tree; only untracked `brag-output-*` folders differ). Desktop client `client/src`, backend `client/src-tauri/src`. No tracked repo file was modified. Everything new is in this folder.

## What is real, what is staged

| Layer | What it is | Status |
|---|---|---|
| UI pixels | `LivestreamWatchDialog.vue`, `LivestreamSeekBar.vue`, `LivestreamClipSelector.vue`, `Modal`, `Button`, `Field`, `Input`, `IconTile`, `MediaVolumeSlider`, `Toast.vue`, plus the shell children `AppBrand`, `SidebarNavigationItem`, `StreamerMonitorCard`, `PageLayout`. All served by Vite from the client source with the client's own `style.css`, `fonts.css`, theme tokens, Tailwind v4 and lucide. Rendered in headless Chrome at 1440×810, DPR 2. | **Real components** |
| Interactions | Playwright sent real mouse down/move/up and keystrokes: the seek-bar drag, the Clip click, the start-handle drag, the name field, Create clip and Not now. The film's cursor is drawn at the recorded coordinates. | **Real events** |
| Viewer composable | `useLivestreamViewer` was swapped for a fixture (`work/harness/src/film/mocks/useLivestreamViewer.ts`) that mirrors the real rules: seek clamps to duration−0.5, live within 2 s, duration = recorded HLS length, segments = `get_hls_segments` output. The dialog's `<video>` shows the **recorded** segments, stitched with `-c copy` and seeked per frame. | **Fixture driver, real footage** |
| Clip selector preview | The real component built the VOD playlist args. The harness wrote the playlist with a port of `create_vod_playlist`, and the component's **real hls.js** played the **real recorded `.ts` segments** over HTTP (stock loader in place of `TauriHlsLoader`). Frames were seeked per film frame, and `HTMLMediaElement.play` was stubbed so frames stay deterministic. | **Real playback path, harness loader** |
| Recording | `stream_source.mp4` is an original illustrated arcade-basketball stream: channel `nova_plays`, people, scoreboard and audio all invented, 1280×720 at 60 fps. It was recorded with the **exact Kick watch-mode FFmpeg output args** from `kick.rs:803–835` (libx264 ultrafast/zerolatency/baseline crf 23, AAC 128k, `-hls_time 4 -hls_list_size 0 -hls_flags append_list+omit_endlist+temp_file`). The input was a local file read faster than real time, not Kick's CDN. | **Real recorder args, fixture input** |
| Extraction | `scripts/dvr_run.py extract` ports `extract_livestream_clip` (segment overlap filter, concat `-c copy`, `-ss/-t` re-encode with the software-encoder settings from `encoder.rs`) and was run on the **exact IPC args the real selector sent** (`work/ipc_extract_args.json`). The output (`work/extracted/Half-court buzzer beater_20261207_232729.mp4`, 7.80 s) is the clip played in scene 9. The Rust binary itself was not run: Tauri desktop dependencies are not available in this environment. | **Ported pipeline, real output** |
| Extraction progress UI | Progress events used the real messages and percentages from `livestream_clip.rs`, timed by the film (≈1.4 s). The real duration depends on the machine. | **Staged timing** |
| Database | Tauri SQL was mocked. The real services ran, and every statement was logged (`work/capture.json → sql`); see below. Nothing was written to a database. | **Real queries, mocked DB** |
| Clip path in the UI | The string returned to the selector was `C:\Users\demo\AppData\Local\Clippster\clips\<projectId>\Half-court buzzer beater_20261207_232729.mp4`, built the way `livestream_clip.rs` builds it from the project id the real service generated. | **Staged path, real format** |
| Captions, cursor, ◀◀ rewind cue, landing smear, clip-card transition, file chip, end card, music | Film graphics | **Film-only** |
| Fonts | Inter is not bundled by the app (`--font-sans: 'Inter', … 'Segoe UI'`). The render machine had Inter installed. On Windows without Inter, the UI falls back to Segoe UI. | note |

## SQL the real code issued on Create clip and Not now (abridged)
```
SELECT id,name,created_at FROM projects WHERE name LIKE 'Manual Clips - nova_plays Live %' AND platform='Kick' …
INSERT INTO projects (… 'Manual Clips - nova_plays Live 12/7/2026, 3:26:50 PM', 'Manual clips from Kick livestream nova_plays (nova_plays)' …)
INSERT INTO clips (… name 'Half-court buzzer beater', duration 7.7727, start_time 172.2273, end_time 180 …)
SELECT/INSERT clip_detection_sessions (prompt 'Manual clip creation', model 'manual')
INSERT INTO clip_versions (… version 1, 'Half-court buzzer beater' …)
UPDATE clips SET current_version_id=?, detection_session_id=? …
-- Not now:
INSERT INTO projects (… 'Manual Clip - Half-court buzzer beater', 'Manual clip created from livestream', platform 'Manual' …)
UPDATE clips SET project_id = <new project> …
```

## Scene → source

| Scene | Visible element | Source |
|---|---|---|
| 1–2 | Streamer header, viewer count, 720p chip, auto-hiding controls (3 s idle / 0.5 s on leave) | `LivestreamWatchDialog.vue` template 36–120, handleMouseMove/Leave |
| 2–4 | Seek bar: progress, buffered range, red live-edge marker when not live, scrubber grows while dragging, tooltip | `LivestreamSeekBar.vue` |
| 3 | Seek emitted on mouse-up only → `viewer.seek` | `LivestreamSeekBar.vue` handleWindowMouseUp; `useLivestreamViewer.ts` seek 2932–2961 |
| 4 | Clip button enabled (recorded 4:50.5 ≥ 3:00) | `LivestreamWatchDialog.vue` 284–297 |
| 5 | "Select a range from the last 3:00", default last 30 s, presets | `LivestreamClipSelector.vue` Modal description, onMounted, applyPreset |
| 5 | Frozen 180 s window ending at the playhead | `LivestreamWatchDialog.vue` openClipModal |
| 5–6 | Start-handle drag, release → preview seeks to start and plays; labels start / length / end | `handleStartHandleMouseDown`, `handleDocumentMouseUp`, template "Range" field |
| 6 | Name field, 24/50 counter | `Field` + `Input maxlength=50` |
| 7 | Progress ring + messages, Cancel extraction, then Clip created + Not now / Publish now | selector progress/success states; `livestream_clip.rs` progress events |
| 8 | Toast "Clip Saved" | `LivestreamClipSelector.vue` handleClose → `useToast().success(…, 'clips')`; `Toast.vue` |
| 9 | Clip contents | isolated extraction output (above) |

## Continuity check (`work/continuity_report.json`)
- Playhead at Clip 242.50021 s; window start 62.50021 s. The first frozen segment is #15, which starts 0.0002 s before the window, so the preview offset is 0.0002 s.
- `scripts/dvr_run.py snapshot` (port of openClipModal) reproduces the 44 frozen segments the UI sent, exactly.
- The selector sent `clipEndTime 180, clipDuration 7.7727` → stream 234.727–242.500. Extraction used segments 56–58 with seek 1.394 s inside the concat.
- Each sampled clip time (0.2 … 7.0 s) matches the recording best at **offset 0.0** (PSNR 51–54 dB; neighbours at ±0.1 s ≈ 30–40 dB). The burned-in game clock reads 3.8 → 0.0 → FINAL, as expected.
- Final film: 735 frames = 24.5 s × 30 fps; audio 24.5 s; frame 0 = poster.

## Findings in the shipped code (worth a look)
1. **Kick "4-second" watch segments are not 4 s.** The recorder passes `-hls_time 4` but sets no GOP, so libx264 cuts only at its default keyint of 250. Segments are 250/fps long: **4.17 s at 60 fps** (measured here) and 8.33 s at 30 fps.
2. **Window snapshot is off when the playhead isn't on a segment boundary.** `openClipModal` clamps the first overlapping segment's `startTime` to 0, but the segment file still begins earlier. As a result:
   - The selector **preview** (`create_vod_playlist` with full durations) runs early by `windowStart − segment.start`.
   - **Extraction** of a range that starts inside that first segment comes out early by the same amount.

   Measured with playhead 240.0 s (window start 60.0, segment 14 starts 58.333): preview offset 1.667 s, and a clip of window 0–6 s came out **1.667 s early** (best PSNR at −1.667 s). A clip later in the window was exact. Fix: keep the true offset, either by not clamping and passing a per-segment in-point, or by snapping `windowStart` to the first segment's start. The error is up to one segment length.
3. `clips.start_time`/`end_time` from the selector are **window-relative** (172.23 → 180). The quick-clip path stores stream-relative times (`playbackPosition − 30`).
4. While dragging, the seek-bar tooltip shows the *current* playback time, not the drag target (`isDragging ? currentTime : hoverTime`). It shows "4:36" during the whole drag in scene 3.
5. **Not now** moves the clip row into a second project ("Manual Clip - <name>"). The file stays in `clips/<first project id>/`, and the first "Manual Clips - …" project is left empty.

## Tools
Chrome, Playwright, Node/Vite (client deps installed with `npm install --ignore-scripts` in a scratch copy, not in the repo), ffmpeg 6.1, Python (PIL, numpy). Nothing was installed on your machine.
