# Clippster: "Your clips. Ready to post." (34.5 s, 1920×1080, 30 fps)

Made with **brag-slim** from `latent-spaces/brag`. There is no `/brag-lite` skill installed, and the repo ships only `brag` and `brag-slim`, so `brag-slim` was used as the lightweight equivalent the brief names. One deliberate departure from its defaults: brag-slim suggests 15–25 s, and the brief asks for 30–35 s, so the brief wins.

**Angle.** Start from finished media and follow three fictional clips from the creator Mara Vale through every *verified* way they leave Clippster: post now (Built Clips → Publish clip), the manual-clip entry point (Manual Clip project → Clip actions → Publish now), and schedule-for-later (Calendar → drag → Schedule clip). Each path keeps its own real screen. There is no invented universal wizard.

**Hook.** The three clip thumbnails settle in under "Your clips. Ready to post."
**Highlights.** (1) The account picker keeps **Personal** and **Organization** apart. (2) "Published" appears only when the (simulated) service answers. (3) A real time-picker close-up for 06:30 PM. (4) "Same time for all platforms" on, then off, with 12:00 PM and 5:00 PM.
**Punchline.** The week view with thumbnails, destinations and times. End card lists one Published and three Scheduled posts, plus a demo disclaimer.

**Tone.** Polished, app-store pacing: a real recording, elevated with camera moves, a cursor that replays the recorded click points, and short captions.
**Identity.** Everything inside the window is the repo's own rendering: `style.css`, the theme tokens (canvas `#0a0c10`, brand `#38bdf8`, success `#34d399`), Inter, lucide icons and `PlatformLogo`. The brand lockup on the end card is cropped from the app's own title bar (`AppBrand.vue`).
**Music.** Original synthesized track: 120 BPM in C major (C–G–Am–F). Kick, clap, hats, bass, pad and pluck share one grid counted from frame 0. Clicks are quantized to 16ths. Swells end on each screen change. The toast chimes use the app's own two notification tones (880 Hz and 1174.66 Hz, `composables/useToast.ts`). Master is −14.1 LUFS with a −0.5 dBFS peak.

**Demo identity (all fictional).** The creator is Mara Vale, who owns the organization Northlight Studio (id 42) and the creator profile "Mara Vale".
- Personal accounts: TikTok @mara.makes (21), Instagram @mara.makes (22), YouTube @maravale (23).
- Organization accounts: TikTok/Instagram @northlight.studio (101/102), YouTube @northlightstudio (103).

The clips:
- **Last-second kickflip**: 0:21, 9:16, built today.
- **Lantern bridge jump**: 0:18, 16:9, a saved *manual* clip in project "Manual Clip - Lantern bridge jump".
- **Rooftop rain run**: 0:26, 9:16, built yesterday.

The browser clock is pinned to Mon 7 Dec 2026, 2:05 PM America/Los_Angeles.

## Storyboard

| # | Time (s) | Real screen | Action | Caption |
|---|---|---|---|---|
| 1 | 0.00–1.75 | Clip art only | Three thumbnails settle in | **Your clips. Ready to post.** |
| 2 | 1.75–3.25 | Built Clips (`Clips.vue` mirror, real `BuildCard`) | Hover Last-second kickflip → **Publish** | Post a finished clip. |
| 3 | 3.25–5.50 | `SimplifiedPublishDialog` "Publish clip" | Media summary (0:21 · 9:16). Tick **TikTok**. Account list shows **Personal** @mara.makes and **Organization** @northlight.studio. Choose Personal. | Choose the account. |
| 4 | 5.50–7.43 | same | Caption typed (55 / 2,200), then **Publish (1)** | — |
| 5 | 7.43–9.93 | Built Clips + real toasts | "Publishing 1 post — uploading in background..." → (fixture success) "Published to 1 platform successfully!" plus an on-screen demo tag | Uploading first. / Published once the service confirms. |
| 6 | 9.93–12.93 | Video library → "Manual Clip - Lantern bridge jump" → Clips tab (`ClipsTabView`, row labelled **Manual**) → Clip actions | **Publish now** | Manual clips, too. |
| 7 | 12.93–14.30 | `QuickPublishView` | Step rail: Subtitles · Platforms · Export · Add-ons · Publish | Publish now builds, then posts. |
| 8 | 14.30–16.05 | `ContentCalendar` + `ClipsSidebar` | The manual clip's build is now in Built clips. Drag it onto Thu Dec 10. | Once built, schedule it. |
| 9 | 16.05–20.80 | `ScheduleClipDialog` | TikTok; time picker close-up 06 · 30 · PM; account @mara.makes (Personal accounts); caption; **Schedule (1)** | Set the time. |
| 10 | 20.80–22.40 | Calendar + real toasts | "Successfully scheduled 1 post" → "Upload complete - posts ready to publish" (fixture upload) | Scheduled. Uploads in the background. |
| 11 | 22.40–26.15 | Calendar → `ScheduleClipDialog` | Drag Rooftop rain run onto Sat Dec 12. Tick Instagram and YouTube. Instagram → @mara.makes (Personal accounts), YouTube → @northlightstudio (Organization accounts). | Personal or organization accounts. |
| 12 | 26.15–30.15 | same | **Same time for all platforms** on (03:15 PM default) → off → Instagram 12:00 PM, YouTube 05:00 PM; caption; **Schedule (2)** | Same time for all, or one each. |
| 13 | 30.15–31.03 | Calendar | "Successfully scheduled 2 posts" → "Upload complete…" | — |
| 14 | 31.03–33.05 | Calendar reopened → **Week** → Sat Dec 12 day panel | Thumbnails, Instagram/YouTube, **Scheduled** badges, Northlight Studio · Mara Vale context | See the plan. |
| 15 | 33.05–34.53 | End card over the dimmed week view | Published / Scheduled ×3 with destination and time. Demo disclaimer. | Your clips. Ready to post. |

Poster: the settled end card at 34.2 s, baked in as frame 0.

## Adapted from the brief, and why

- **Story beats 5–6 and 7–8 merge.** No single-clip "schedule for later" screen is reachable with a clip. `InstagramPublishDialog`, `TiktokPublishDialog`, `YoutubePublishDialog` and `TwitterPublishDialog` do have a schedule toggle. But they are mounted only on the Clipper Profile page ("Post video"), which never sets `publishMediaUrl` (always `''`), and their `canPublish` requires a media URL. The working schedule-for-later path is therefore the calendar's `ScheduleClipDialog`, used once for a single platform (the manual clip) and once for several.
- **The manual clip is built off screen.** Publish now opens Quick publish, which builds the clip before posting. The calendar's Built clips list shows only completed builds. So the film shows the manual clip's real publish entry point. It then cuts ("Once built, schedule it.") to the calendar, where a fixture build of the same clip exists. Building is outside the brief's scope.
- **No external-file upload.** "Manual clip" in this codebase means a clip cut from a livestream in `LivestreamClipSelector` or `LivestreamWatchDialog` and saved to a "Manual Clip - …" project (or a project's "Manual clip creation" session). It never means an arbitrary uploaded file. No posting flow for external files was found, so none is shown.
- **X is never picked as a destination.** It is shown only as a tile, the way the app shows it (see the evidence file for the `twitter`/`x` platform-mismatch risk on scheduling). Tokend is hidden because the fixture capabilities return false, which is the real gating.
