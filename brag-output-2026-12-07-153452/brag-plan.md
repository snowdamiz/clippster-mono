# Clippster: one live moment to a scheduled post (35 s, 1920×1080, 30 fps)

Made with **brag-slim** from `latent-spaces/brag` (commit `06379432`). No `/brag-lite` skill is installed in this session, and the repo ships only `brag` and `brag-slim`.

**Angle:** follow one moment, `1v3 Clutch on 2 HP` on the fixture Kick channel `nova_plays`, from live AI detection to a TikTok post scheduled for Wed, Dec 9, 6:30 PM. Every app screen is a real Clippster component rendered from `clippster-mono@a84cc52e` with fixture data, and the cursor replays the recorded real interactions. Close-ups are taken from DPR-2 captures, so the UI text stays readable at 1080p.

**Hook:** the moment itself, full frame: "One moment from a live stream."
**Highlights:** the detection log line at 38:12; the creator layout carrying 9:16 framing into the build; the subtitles in the framing editor; dragging the build onto a calendar day.
**Punchline:** the real day-panel entry with its **Scheduled** badge, next to the same 9:16 build playing in a phone. The end card says it is not yet published.

**Tone:** polished and restrained. **Identity:** from the repo: `styles/theme.css` (canvas `#0a0c10`, panel `#0e1015`, brand `#38bdf8`, AI `#a78bfa`, live `#ef4444`), Inter, lucide icons, `client/public/logo-titlebar.svg` and `logo.svg` (inverted to white, as `AppBrand.vue` does).
**Chapter strip:** Detect · Review · Build · Schedule · Publish. Publish stays hollow ("later") the whole film, because nothing is published.
**Music:** original synthesized track, 120 BPM, A minor. Cuts and whooshes sit on the 0.5 s grid (2.0, 6.5, 9.0, 14.0, 23.5, 29.75, 31.5). Each click lands on the 1/8-beat grid with a quiet UI tick. Mastered to −13.8 LUFS, −0.8 dBFS peak.

## Storyboard

| # | Time (s) | Real screen | Action | Caption |
|---|---|---|---|---|
| 1 | 0.0–2.0 | Fixture stream | The third elimination | One moment from a live stream. |
| 2 | 2.0–4.0 | Live streams, `StreamerMonitorCard` (close-up) | Click **Auto** | Track the channel. Start Auto. |
| 3 | 4.0–6.5 | `RealtimeDetectionDialog` | Open the prompt list, choose **Default (Viral Moments)**, tick **Use creator layout**, pan to the cost note and click **Enable auto detect** | Default prompt · creator layout on. |
| 4 | 6.5–9.0 | Card shows **Detecting**, plus the activity panel | "+00:00 → +38:12 · time compressed" card | (card) |
| 5 | 9.0–10.9 | Activity log close-up | `Viral clip detected: "1v3 Clutch on 2 HP" (38:12 - 24s, 91% viral)`, then pull back, sidebar **Video** | Detected at 38:12 · 91% viral. |
| 6 | 10.9–12.0 | Video library → Auto Clip project → folder dialog | Click the project card, then the **Clips** tab | Open its Auto Clip project. |
| 7 | 12.0–14.0 | `ClipsTabView` row and inline player | The clip plays, then ⋮ → **Build clip** | Review it, then Build clip. |
| 8 | 14.0–15.5 | `ClipBuildSettingsView`: 9:16 preselected, then Framing with **9:16 ✓ 2 regions** | **Next**, then the 9:16 row | Creator layout preselects 9:16. |
| 9 | 15.5–18.0 | Real `ManualPOIEditor` | **Gameplay** region chip; the output preview shows facecam on top and gameplay below | Framing: facecam on top, gameplay below. |
| 10 | 18.0–19.5 | Same, **Subtitles** tab | Close-up of the karaoke subtitle in the 9:16 preview, then **Apply configuration** | Subtitles from the clip's transcript. |
| 11 | 19.5–21.3 | Export configuration | **Next** (Export: High / 30 FPS / MP4), **Next**, **Build 1 video** | Export settings, then Build 1 video. |
| 12 | 21.3–23.0 | Clip row: Building, then **✓ 1 file** | Close-up | Built locally. Nothing posted yet. |
| 13 | 23.0–25.7 | Sidebar → **Calendar** (`ContentCalendar`, `ClipsSidebar`) | Drag the 9:16 build onto Wed Dec 9 | Drag the 9:16 build onto Dec 9. |
| 14 | 25.7–29.7 | Real `ScheduleClipDialog` | **TikTok**, account **@clippster.demo**, time 06 → PM (06:30 PM), caption typed, **Schedule (1)** | TikTok · @clippster.demo · 6:30 PM |
| 15 | 29.7–31.5 | Calendar toast, then the Dec 9 day panel | Click Dec 9; the panel shows the entry with **Scheduled** | Scheduled. Not published. |
| 16 | 31.5–35.0 | End card: spotlit day panel + phone + status | The panel thumbnail grows into the phone (matched cut), playing the same build | Scheduled · Wed, Dec 9 · 6:30 PM · not yet published · demo disclaimer |

Poster: the settled end card at 34.2 s, also baked in as frame 0.

## Deliberately left out

- **Cover.** The cover workflow is real (Built Clips → ⋮ **Design cover** → Image Editor → **Save cover** → `clips.cover_image_path`), but the calendar scheduling path never reads it: it sends the build thumbnail. Showing a cover would imply it reaches the post, so the film skips it. See `scene-evidence.md`.
- **Publishing.** The film ends on **Scheduled**. No isolated publishing test was available.
