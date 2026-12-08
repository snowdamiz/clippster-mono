# Scene-to-source evidence: Recording studio film

Repo: `clippster-mono` at `a84cc52e`, with a clean working tree for every studio file. Line numbers refer to that commit. **No production code was modified.** The harness lives only in this output folder's `work/`.

## How the frames were made

| Layer | What it is | Real, captured or fixture |
|---|---|---|
| UI | `pages/StudioRecord.vue` and `pages/StudioRecordingSession.vue` are **mounted unmodified**, with every child (`StudioSourcesPanel`, `StudioAudioMixerPanel`, `StudioPreview`, `StudioBrandingPanel`, `StudioTemplatesPanel`, `RecordingSaveDialog`, `DialogHost`, `Toast`). They run on the client's own `style.css`, theme tokens and lucide icons in headless Chrome 158 at 1440×810, DPR 2. | **Real components** |
| App chrome | The title bar and sidebar mirror `App.vue`, `TitleBar.vue` and `DashboardSidebar.vue` with copied class lists and the real `AppBrand` and `SidebarNavigationItem`. Auth and polling are not run. | Mirrored shell |
| Interactions | Playwright made real clicks, real slider drags on the `<input type=range>` elements, and real typing (`work/harness/capture_states.py`). The film's cursor replays the recorded coordinates. | **Real** |
| Recording | The app's own `useStudioCanvasRecorder` ran: `canvas.captureStream(30)` → `MediaRecorder` (`video/webm;codecs=vp9,opus`) → `invoke('studio_save_recording', {bytes})`. The bytes were written to `capture_final/studio_20261208_001547.webm`: 1920×1080 VP9 + Opus, 8.93 s, 171 frames. | **Actually captured** |
| Saved-file playback | Scenes 7 and 10 show frames decoded from that WebM, resampled to 30 fps. Scene 7 runs at 2× and is labelled "2× speed". | **Captured file** |
| Database | `plugin:sql` IPC was forwarded to a real SQLite file (`node:sqlite`). The app's own SQL ran against it (`capture_final/sql.log`, `film_after_save.sqlite`). Tables were created on first INSERT from the column list. The Rust migrations were not run. | Real SQL, simplified schema |
| `studio_save_recording` | Mocked in the IPC bridge. It writes the real bytes, then derives metadata with **the same `ffmpeg -i` + `Duration:` parsing as `storage.rs:get_video_metadata`**. | Fixture with faithful logic |
| `generate_thumbnail` | The same ffmpeg arguments as `storage.rs:603` (`-ss 00:00:01 -vframes 1 -vf scale=320:-1`), without `-hwaccel auto`. | Fixture with faithful logic |
| `studio_finalize_recording` | Mirrors `finalize.rs`: with no intro or outro it returns the path unchanged. No branding profile was used. | Fixture |
| Camera | Chrome's fake capture device read `media/presenter.mjpeg`, an **illustrated, fictional presenter**. The app's real `getUserMedia` path opened it. | Fixture media through a real API |
| Microphone | Chrome's fake capture read `media/voice.wav`, a **formant-synthesised, speech-like babble** (no real voice). It reached the recording through the app's mic → GainNode path. | Fixture media through a real API |
| Screen share | `getDisplayMedia` was overridden to return a real MediaStream captured from `media/slides.mp4` (a fictional deck plus a quiet pad). The track label is "Screen 1" and the surface is "monitor". The OS or WebView picker is **not shown**. Cursor-constraint handling matches what headless Chrome 158 reported for a real `getDisplayMedia` track (`settings.cursor === 'never'` after `applyConstraints`). That says nothing about WebView2. | **Fixture** |
| Device labels | Chrome's "fake_device_0" and "Fake Default Audio Input" were renamed to "Studio Cam (USB)" and "Desk Mic (USB)". Device IDs are real. | Fixture labels |
| Overlay PNG | The native file dialog is not rendered: `plugin:dialog|open` returned `C:\Users\demo\Pictures\creator-frame.png`. The name prompt is the real `DialogHost`. | Fixture file, real flow |
| Fonts | Inter came from the container's system fonts. The app does not bundle Inter, so a Windows machine without Inter would render Segoe UI. | Note |
| Motion graphics | Captions, the cursor, click ripples, the slider halo, the "2× speed" chip, the **level bars in the "Mix mic and screen audio" caption** and the end card. **The app has no level meter.** The bars are decorative and driven by the fictional mic file's envelope. | Motion graphics |

The recording ran at about 19 effective fps (171 frames in 8.93 s) in a 2-vCPU headless container. Chrome encoded VP9 in software while decoding the camera and slide sources. That frame rate is a property of this sandbox, not a measurement of the app.

## Consistency carried through every scene

| Field | Value |
|---|---|
| Mode / ratio / output | `screen_camera`, 16:9, 1920×1080 (`STUDIO_ASPECT_PRESETS`, `types/studio.ts:125`) |
| Camera placement | PiP at `DEFAULT_CAMERA_PIP` (0.02, 0.02, 0.22, 0.22) (`types/studio.ts:142`). It is identical in the preview, the saved template's layout (localStorage) and the saved file. |
| Overlay | Template "Planning Frame", layers `[screen, camera, image]`, image layer full-canvas at zIndex 90 |
| Mixer | Mic 119 %, Share 46 % (from the real slider values) |
| Recording | `studio_20261208_001547.webm`, 8.93 s, 1920×1080, VP9/Opus, 902,891 bytes |
| Title | "Stream Planning 101 - Ep. 3 intro" (save dialog → `projects.name` → library tile) |
| Thumbnail | `studio_recordings_studio_20261208_001547_thumb.jpg`, taken at 00:00:01. The end-card playback starts at 00:01 so it continues from the tile image. |

## Scene → source

| Scene | Source of truth | Handoff |
|---|---|---|
| 1 Library | `pages/StudioRecord.vue`. Empty state; header **New recording** | `startNewRecording` (`:225`) → `/studio/record/session` |
| 2 Studio | `pages/StudioRecordingSession.vue`. Defaults `mode='screen_camera'` and `aspectRatio='16:9'` (`useStudioRecorder.ts:24-25`). Before a screen is chosen, `StudioPreview` draws the camera full-frame and shows "Choose a screen or window" | `recorder.loadDevices()` → `studio_list_devices` + `enumerateDevices` |
| 3 Mode / ratio | `StudioSourcesPanel.vue:72` modes: Camera only, Screen only, Screen + camera PiP. `:78` ratios: 16:9, 9:16, 4:5, 1:1. Screen + camera PiP was already the default, so selecting it confirms the value without changing it | `watch(mode)` → `ensureLayoutForMode` |
| 4 Sources | `chooseScreenShare` (`StudioRecordingSession.vue:728`) → `getDisplayMedia({video:{cursor:'never',displaySurface:{ideal:'monitor'}}, audio:true})` (constraints logged in `ipc.json`). Camera and microphone use `CustomDropdown` | The share's audio track enables the Share slider (`hasShareAudio`) |
| 5 Mixer | `StudioAudioMixerPanel.vue`: two `RangeField` sliders, 0–150. `watch` → `canvasRecorder.setMicVolume` / `setShareAudioVolume` (GainNodes) | Values are passed to `canvasRecorder.start` |
| 6 Template | `uploadTemplateOverlay` (`:342`): file dialog → `promptDialog` → a full-canvas image layer at zIndex 90 added to a **fresh default layout** → `templates.saveTemplate` (localStorage) → `applyLayoutTemplate`. Toast "Template saved" | — |
| 7 Record | `handleStart` (`:499`) → `canvasRecorder.start` with `micDeviceId: selectedMicPreviewDeviceId` (`:540`). Header badge "Rec". Timer from `setInterval` | `handleStop` (`:555`) → `studio_save_recording` → `finalizeWithIntroOutro` → save dialog |
| 8 Name | `RecordingSaveDialog.vue`: Title field; Duration / Resolution / Aspect ratio from the save result | **Save** emits `'publish'` (`:40`) |
| 9 Saved | `handleSave` (`:630`): `createProject(..., 'Recorded in Clippster Studio', ..., 'Manual')` → `generate_thumbnail` → `createRawVideo` → `ensureShortVideoAutoClip` → toast "Recording saved" → `router.push({name:'studio-record-home'})` (`:692`). The library re-reads SQLite and renders the tile | — |
| 10 Playback | Motion graphic that plays **the saved file**. It is not an app screen. | — |

## Save destinations, verified by handler (not by label)

| Button | Emits | What `handleSave` actually does |
|---|---|---|
| **Save** (chosen) | `'publish'` | Project + raw_video + (auto-clip if 0 < duration < 90 s) → back to the Recording library |
| **Clip in Projects** | `'projects'` | **The same code path as Save.** There is no extra clip or Projects-specific step. The studio project appears in the Video library too, because `Projects.vue` does not filter by description, but Save produces that as well |
| **Open in editor** | `'editor'` | The same save, then `createVideoEditorProjectFromRawVideo` → `/editor`. Not exercised in the film |

The internal name `'publish'` does not publish anything. The studio has **no live-broadcast path**: nothing in the studio files calls LiveKit or a streaming API, and the film makes no live claim.

## Findings (verified in the harness unless marked "by reading")

1. **Saved recordings get duration 0 ("Processing" forever, no auto-clip).** MediaRecorder WebM has no duration header. `ffmpeg -i` reports `Duration: N/A` (`capture_final/*.ffmpeg-i.txt`), so `get_video_metadata` returns 0. Effects: the save dialog shows **Duration 0:00**, `raw_videos.duration` is stored **NULL** (`raw-videos.ts:43` maps 0 → null), the tile shows **Processing** (`StudioRecord.vue:52`), and `ensureShortVideoAutoClip` is skipped (`shared-types clip.ts:18` requires duration > 0). `sql.log` has no clips query. The film shows these states as they are.
2. **On Windows the microphone is not recorded when FFmpeg/DirectShow lists devices.** `devices.rs` returns `audio=<name>` entries with no browser device ID. `mergeDevices` uses browser devices only if the backend has none, so `selectedMicPreviewDeviceId` is null and `useStudioCanvasRecorder.ts:122` skips mic capture. The Mic slider then does nothing. A Windows-shaped run (`states_windows/`, `capture_windows/`) produced audio flat at about −31 dB (pad only, 5 dB spread). The browser-device run carried the voice (median −18 dB, 21 dB spread). The camera preview also ignores the selected camera on that path (it falls back to `video: true`). The film depicts the browser-device path, which is what non-Windows builds get (`devices.rs:74` returns only "Full Desktop").
3. **After an overlay template is applied, the PiP and screen can't be dragged.** The template layout is rebuilt from `createDefaultLayout` (PiP reset to top-left). The full-canvas image layer is transformable (`useStudioLayout.ts:314`) and its hit box sits on top, so drags move the overlay instead. The film's overlay was designed around the default PiP slot for that reason. Also, by reading: the camera move clamp uses `1 - origin.y` instead of `1 - origin.height` (`StudioPreview.vue:293`).
4. **Unused native recorder.** By reading: `studio_start_recording` / `studio_stop_recording` (FFmpeg gdigrab/dshow) are registered, but the UI never calls them. All recording goes through the canvas recorder.
5. The footer keeps saying "Ready to record" while recording. The timer can lag a second under load (setInterval). The real screens show both.

## Files

- `work/harness/`: `vite.film.config.ts` (IPC bridge), `src/film/main.ts`, `FilmApp.vue`, `film.html`, `capture_states.py`
- `work/scripts/`: `gen_media.py` (fictional media), `compose.py` (deterministic compositor), `music.py` (original score), `stills.py`
- `work/states_clean/`: the captured screens, `states.json` and `ipc.json` used by the film
- `work/capture_final/`: the saved WebM, its thumbnail, `ffmpeg -i` output, `sql.log`, SQLite snapshot
- `work/states_windows/`, `work/capture_windows/`: the Windows device-path verification run

The music and SFX are synthesised in `music.py` (120 BPM, A minor) and contain no samples. The film's encoded output was checked: 885 frames = 29.5 s × 30 fps, H.264 High + AAC, −15.2 LUFS integrated. Frames were decoded from the MP4 at 0, 1, 5.5, 10.2, 13.5, 17, 21.9, 24, 27.8 and 29.4 s and matched the storyboard.
