# Clippster: one live moment to a scheduled post (35 s, 1920×1080, 30 fps)

Made with the brag-slim fallback from latent-spaces/brag. No `/brag-lite` skill was installed.

**Angle:** follow a single moment, `1v3 Clutch on 2 HP` on the fixture Kick channel `nova_plays`, from live detection to a TikTok post scheduled for Wed, Dec 9, 6:30 PM. Every screen is a real Clippster component rendered from the repo with fixture data. A cursor performs the real interactions, and the camera moves add the motion graphics.

**Hook:** the moment itself, full frame, with the caption "One moment from a live stream."
**Punchline:** the calendar entry shows *Scheduled*, next to the same clip playing in 9:16. The end card says it has not been published.

**Tone:** polished and restrained. **Identity:** taken from the repo: `styles/theme.css` tokens (canvas `#0a0c10`, panel `#0e1015`, brand sky `#38bdf8`, AI violet `#a78bfa`, live `#ef4444`), Inter (the `--font-sans` token), lucide icons, and the logos from `client/public/logo-titlebar.svg` and `logo.svg`.
**Music:** an original synthesized track at 120 BPM in A minor. Major cuts fall on the 0.5 s beat grid at 2.0, 7.0, 9.0, 11.0, 24.0 and 31.5 s, and each real click gets a quiet UI tick.

## Storyboard

| # | Time | Screen (real component) | Action | Caption |
|---|---|---|---|---|
| 1 | 0.0–2.0 | Fixture stream (24 s source clip) | Third elimination plays | One moment from a live stream. |
| 2 | 2.0–4.0 | Live streams page: `StreamerMonitorCard`, Kick group | Window settles in, then the cursor clicks **Auto** | Track the channel. Start Auto. |
| 3 | 4.0–6.6 | `RealtimeDetectionDialog` (show-sixty-minute-cap, as LiveClip passes it) | Open **Detection prompt**, pick **Default (Viral Moments)**, tick **Use creator layout**, click **Enable auto detect** | Default prompt · creator layout on. |
| 4 | 6.6–9.0 | Card shows **Detecting**; Real-time activity panel | Time-compression card counts +00:00 → +38:12 and labels itself "time compressed" | (card copy: each tick sends the last 30 s of transcript to the AI) |
| 5 | 9.0–10.9 | Activity log | Close-up on `Viral clip detected: "1v3 Clutch on 2 HP" (38:12 - 24s, 91% viral)` | Detected at 38:12 · 91% viral. |
| 6 | 10.9–12.1 | Sidebar → **Video** (Video library) → Auto Clip project card → folder dialog | Separate navigation: sidebar, then project card, then **Clips** tab | It lands in its Auto Clip project. |
| 7 | 12.1–14.0 | Folder **Clips** tab: `ClipsTabView` row + inline player | Clip plays, then ⋮ **Clip actions** → **Build clip** | Review it, then build. |
| 8 | 14.0–16.2 | `ClipBuildSettingsView` "Export configuration" | Tick **9:16**, untick 16:9, **Next**, then the 9:16 row ("Click to configure") | Build for 9:16. |
| 9 | 16.2–20.0 | Real `ManualPOIEditor` with live output preview | Facecam and Gameplay regions, **Subtitles** tab (karaoke preview from the transcript), **Apply configuration** | Facecam on top. Gameplay below. / Subtitles from the clip's transcript. |
| 10 | 20.0–21.6 | Export configuration (Framing ✓ 2 regions → Export → Add-ons) | **Next**, **Next**, **Build 1 video** | Export settings, then build. |
| 11 | 21.6–23.2 | Clip row: Building overlay, then **Completed · 1 file** | Close-up | Built locally. Nothing posted yet. |
| 12 | 23.2–26.0 | Sidebar → **Calendar** (`ContentCalendar` + `ClipsSidebar` "Built clips") | Drag the 9:16 build onto **Wed Dec 9** | Drag the build onto a day. |
| 13 | 26.0–29.7 | Real `ScheduleClipDialog` | **TikTok**, account **@clippster.demo**, time **06:30 PM**, caption typed, **Schedule (1)** | TikTok · @clippster.demo · 6:30 PM |
| 14 | 29.7–31.5 | Calendar: toast "Successfully scheduled 1 post", then the Dec 9 day panel shows the entry with the **Scheduled** badge | Click Dec 9 | Scheduled. Not published. |
| 15 | 31.5–35.0 | End card: calendar window + phone playing the 9:16 build | The day-panel thumbnail grows into the phone (matched transition) | Scheduled · Wed, Dec 9 · 6:30 PM / status: scheduled, not yet published / demo disclaimer |

Poster: the settled end card at 34.2 s, which is also baked in as frame 0.

## What was deliberately left out

**Cover step.** The verified cover workflow exists (Built Clips page → ⋮ → **Design cover** → `/design-studio/edit?coverForClip=<id>` → Image Editor **Save cover** → `clips.cover_image_path`). The chosen destination ignores it, though. `ContentCalendar.handleScheduleClip` passes `built_thumbnail_path`, the drag path passes the build thumbnail from `useClipThumbnailStore`, and `ScheduleClipDialog` sends that thumbnail as `thumbnail_url`. Nothing in the calendar or scheduling code reads `cover_image_path`. Showing a cover would have implied it reaches the scheduled post, so the film skips the step. `scene-evidence.md` has the details.

**Publishing.** The film ends on **Scheduled**. No real or isolated publishing test was available.
