# Clippster Recording studio — storyboard

**Skill:** `/brag-lite` is not installed and the `latent-spaces/brag` repo (HEAD `0637943`) has no skill by that name, so this follows its current lightweight skill, `/brag-slim`.
**Format:** 1920×1080, 30 fps, 29.5 s (885 frames). Tone: `default` leaning `polished`. Music is 120 BPM (one beat = 0.5 s), and every click and cut lands on the 1/16-note grid.

**Angle.** A creator records a short screen-and-camera presentation in one take inside Clippster, using the real Recording studio, and ends with the saved file playing back.
**Hook (0–2 s).** "Present it once." The headline sits over the empty Recording library, and the cursor heads for **New recording**.
**Highlights.** (1) Sources and modes: Screen + camera PiP at 16:9. (2) The mixer: Mic 119 %, Share 46 %. (3) A reusable overlay template ("Planning Frame"). (4) The recording itself, built from the canvas file the app actually saved.
**Punchline.** The saved library tile opens into the saved file playing back, beside the Clippster lockup.

**Visual identity.** These come from the real app: dark theme tokens (`--canvas #0a0c10`, `--brand #38bdf8`), Inter, lucide icons, and the AppBrand lockup rendered from `client/public/logo-titlebar.svg` and `logo.svg`. Motion graphics (captions, the "2× speed" chip, the slider halo and the caption level bars) use the same tokens.

**Fictional content.** The presenter "Demo Creator" is an illustrated character with a synthesised voice. The "Stream Planning 101 · Ep. 3" deck and the creator's overlay PNG were generated for this film. The device labels "Studio Cam (USB)" and "Desk Mic (USB)" are fixture names.

| # | Time (s) | Scene | Screen state (real capture) | Cursor / action | Caption |
|---|---|---|---|---|---|
| 1 | 0.00–2.50 | Hook | `00_library_empty` (StudioRecord.vue, empty) | clicks **New recording** at 2.25 | "Present it once." / "Screen + camera recording in Clippster." |
| 2 | 2.50–4.00 | Studio opens | `01_session_open`: the camera fills the preview before a screen is chosen | moves to Recording mode | The Recording studio |
| 3 | 4.00–6.50 | Mode + ratio | `02_mode_open` → `04` → `03_aspect_open` → `04_mode_set` | Mode 4.00, Screen + camera PiP 4.75, Aspect 5.25, 16:9 5.75 | Screen + camera PiP, 16:9 |
| 4 | 6.50–9.50 | Sources | `05_screen_shared` (slides + PiP), `06_camera_open`, `07_mic_open`, `08_sources_set` | Choose screen 6.50, Camera 7.75/8.25, Mic 8.50/9.00 | Share a screen, pick camera and mic |
| 5 | 9.50–12.25 | Mixer | `09–14 mic_drag1–6`, `15–20 share_drag1–6`, `21_mixer_set` | drags Mic 100→119 (9.75–10.5), Share 100→46 (10.75–11.5) | Mix mic and screen audio |
| 6 | 12.25–15.75 | Overlay template | `22_overlay_prompt` → `23_overlay_named` → `24_overlay_applied` (toast "Template saved") | Upload 12.50, Save 13.75 | Save a reusable overlay template |
| 7 | 15.75–20.75 | Record | `25_ready`, then `26_recording` with the **saved file's frames** in the preview and the real footer timer crops, at 2× | Start 16.00, Stop 20.75 | Record slides, camera and frame in one take, plus a "2× speed" chip |
| 8 | 20.75–23.25 | Name | `28_save_dialog` → `29_save_named` | Save 23.25 | Name it and save |
| 9 | 23.25–25.75 | Saved | `30_saved_library` (toast "Recording saved") → `31_saved_library_settled`, push into the tile | — | Saved to your recording library |
| 10 | 25.75–29.50 | Playback + end card | the tile thumbnail grows into the saved WebM (1×, from 00:01) and settles at the right | — | Clippster lockup, "Recording studio", "Screen + camera recording, built in." |

Mid-transition stills were checked at 2.0, 2.47, 3.8, 6.8, 9.5, 12.2, 13.3, 14.5, 23.0, 23.23, 25.5, 26.0, 26.5 and 27.0 s.
