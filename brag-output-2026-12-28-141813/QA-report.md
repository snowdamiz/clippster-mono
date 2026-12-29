# QA report: Clippster Overlay Creator launch film

Source audited: working tree of `clippster-mono` at `110aeaf1` plus its uncommitted Overlay Creator changes. No application file was modified.

## Result

| Check | Result |
|---|---|
| Encoded file | H.264 1920×1080, 30 fps, 1,200 frames, 40.000 s; AAC 48 kHz stereo |
| `npx hyperframes check` | Pass. 0 errors; contrast 29/29. 5 reading-time notes remain (below) |
| Black frames, unintended freezes | None found. The only planned hold is 0.4 s at 99% export |
| Loudness | −15.4 LUFS integrated, −1.0 dBFS true peak. Narration about 10 dB above the score |
| Subscription copy | On screen at 13.4 s (app panel) and 17.2 s, then on the end card for over 4 s. Spoken at about 18 s and 35–39.9 s |
| Frame review | Contact sheets at 4 fps for all 40 s, and every second frame through nine transitions |

Fixes made after reviewing renders: blank gallery thumbnails for up to 180 ms, an early OBS cursor move, a one-frame Studio loading flash, the Projects page popping in, and captions covering the Save kit, Import and Stop recording buttons.

## Capability audit

| Shown | Source | Evidence |
|---|---|---|
| Create, reopen projects | `overlay/Projects.vue` | Real component. Dialog takes only a name. Silk reopened from its tile at 27.3 s |
| Blank, AI, Design kits | `overlay/Editor.vue` starter | Real component |
| 25 kits, 5 animated | `overlay/kits.js` | Gallery renders 25; the Animated category renders 5 |
| Layer editing, borders, keyframes | `Editor.vue`, `render.js` | Real pointer drag on a corner handle; real Set key controls |
| Personal kits | `persist(true)`, `library.js` | "Silk kit" saved, then listed under My kits and in Studio |
| AI revision, preview, apply | `assistant.js` `composeDraft` | Real function and UI; the reply is a local fixture |
| Creator plan, no credits | `aiVideoAccess.ts`, `editor_access.ex`, `overlay_controller.ex` | Creator tier required. The overlay chat endpoint contains no credit charge |
| Send to Recording Studio | `studio()`, `StudioOverlay.vue` | Real route with project and scene preselected; Camera → Webcam, Screen → Guest |
| Overlay in the recording | `useStudioCanvasRecorder.ts` | `work/evidence/studio-take.webm` was recorded by the app's own recorder: VP9 1920×1080 with camera, screen and overlay together |
| Full ZIP | `export.js`, `webm.js`, `obsPack.js` | `Silk.zip` was exported by the real code from the project in the film. 9 WebMs, 9 PNGs, manifest, scene collection, setup guide. Archive test passes |
| WebM transparency and looping | `webm.js` | 300 frames at 30 fps each. Alpha matches the PNGs (mean difference ≤ 0.03/255). Every source has `looping: true` |
| OBS import | `obsPack.js` | Imported through the real OBS menu and importer, which detected it as "Silk, OBS Studio" |

The repository's own overlay tests also pass on this copy (9/9).

## What is simulated

- **Backend, account and AI reply.** An in-memory stand-in for `OverlayController`. The user, projects and chat are fictional. No production API was called.
- **Shell.** Title bar and sidebar are recreated from the app's markup around the real pages, not the packaged desktop app.
- **Presenter, screen demo and chat feed.** Original artwork made for this film. Camera and screen share are local streams fed through the app's real capture path. The system share picker is not shown.
- **Time.** UI was filmed frame by frame on a controlled clock. AI response time and export time are shortened; the export shot says so on screen.
- **Overlay library menu.** Native menus do not appear in page captures, so Chromium's in-page picker shows the same options with film styling.
- **Studio playback.** Smooth frames of the same canvas the recorder captures, not the test recording itself.
- **OBS picture.** The interface is real OBS 30.2.3 on Linux in an isolated profile. It ran at about 5 fps here, so the preview area was replaced with the same WebMs composited at 30 fps. Camera and Chat were added by editing the test collection file, not through the OBS interface.
- **Fonts.** Selawik, Gelasio and Inconsolata stand in for Segoe UI, Georgia and Consolas. Lettering differs slightly from a Windows export.

## Findings for the team

1. **Properties fields revert while the preview is playing.** With playback paused, typing 20 into Border width commits 20. While playing, it stays at the old value (12). The field's `:value` binding is reapplied on every animation frame. Other fields in that panel use the same pattern. The film shows this edit paused.
2. **OBS 30.2.3 does not resolve the pack's relative paths.** After import and switching to Silk, it listed all 9 clips as missing. `OBS Setup.txt` already covers this with Search Directory. The brief records a clean import on OBS 31.1.1 for Windows, which I could not re-test. **The film does not show the missing-files step.**

## Not verified

- **Listening.** I checked audio by measurement (levels, timing, phonemes for "OBS" and "AI"), not by ear. Please listen once before posting.
- A live AI response, the packaged Windows app, and OBS on Windows.
- Five short labels sit under Hyperframes' reading-time guideline: the ZIP file names and count (about 1 s) and "Camera and chat: your own sources" (about 1 s).

## Credits

Score and transitions: original, synthesised for this film. Interface sounds: CC0 (Kenney, unicae_games). Voice: Kokoro `af_heart`. No attribution required.
