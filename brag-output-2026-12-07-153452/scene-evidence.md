# Scene-to-source evidence

Repo: `clippster-mono` at `a84cc52e` (working tree clean apart from untracked `brag-output-*` folders), desktop client `client/src`. Line numbers refer to that commit. No tracked file was modified.

## What is real and what is fixture

| Layer | What it is | Status |
|---|---|---|
| UI pixels | Real Vue components from `client/src` with the client's `style.css`, theme tokens, Tailwind config and lucide icons, captured in headless Chrome at 1440×810, DPR 2 (`work/states/*.png`) | **Real components** |
| Interactions | Playwright clicks, a real mouse drag and real typing against those components (`work/scripts/capture_states.py`). The film's cursor replays the recorded coordinates. | **Real interactions, re-timed** |
| Page shells | `LiveClip.vue`, the `Projects.vue` folder dialog and the window chrome depend on Tauri, SQLite and auth. Their markup was mirrored with class lists copied verbatim, with the real children mounted inside: `StreamerMonitorCard`, `RealtimeDetectionDialog`, `LibraryProjectCard`, `ClipsTabView`, `ClipBuildSettingsView`, `ManualPOIEditor`, `SidebarNavigationItem`, `AppBrand`, `Toast`. `pages/ContentCalendar.vue` and `ScheduleClipDialog.vue` are mounted unmodified. | **Mirrored shell, real children** |
| Services | Tauri IPC mocked; `schedulingApi`, `socialAccountsApi`, `clipperProfileApi`, database modules and others swapped for fixtures (`work/harness/vite.film.config.ts`) | **Fixture** |
| Detection | The log lines and the detected clip row are fixture state. No detection ran and no credits were spent. | **Fixture** |
| Build output | `build_9x16.mp4` was drawn by `work/scripts/gen_media.py` with the same regions and the repo's default subtitle style. It is **not** output of `build_clip_from_segments`. Building / Completed come from fixture flags. | **Fixture** |
| Stream footage | Original illustrated arena game and avatar. `nova_plays`, rivals and transcript are invented. | **Fixture** |
| Scheduling | The real `ScheduleClipDialog` built the payload below and called the **mocked** `schedulePost`. No request left the machine and no post exists. | **Real component, fixture service** |

Payload the dialog built:
```json
{"platform":"tiktok","media_url":"C:\\Users\\demo\\AppData\\Roaming\\clippster\\builds\\1v3_Clutch_on_2_HP_9-16_1.mp4",
 "thumbnail_url":"/media/build_thumb.jpg","caption":"Chat called the round lost. 1v3 on 2 HP. #clutch #gaming",
 "scheduled_at":"2026-12-10T02:30:00.000Z","media_type":"video","clip_id":"clip_1v3_clutch","user_social_account_id":7}
```
`2026-12-10T02:30Z` is Wed Dec 9, 6:30 PM Pacific.

## Identity carried through every scene

| Field | Value | Seen in |
|---|---|---|
| Source | Kick `nova_plays` | Live card, log, project name, phone footage |
| Project | `Auto Clip - nova_plays Live 12/7/2026, 5:08:14 PM` (format `useRealtimeClipDetection.ts:783`) | Project card, folder title, schedule dialog |
| Clip | `1v3 Clutch on 2 HP`, `clip_1v3_clutch` | Log, clip row, build dialog, Built clips sidebar, `clip_id` in payload |
| Timestamps | 38:12 → 38:36 session time, 0:24 (session start 5:08 PM, detection 5:46 PM) | Log, clip row, durations |
| Virality | 91% (threshold `VIRALITY_THRESHOLD = 85`, `useRealtimeClipDetection.ts:141`) | Log, badge |
| Framing | Facecam (0.025, 0.04, 0.27, 0.27) → top; Gameplay → bottom | POI editor, built file, phone |
| Subtitles | Default style (Montserrat 800, white, black outline, karaoke `#FFFF00`) from the clip's transcript words | POI preview, day-panel thumbnail, phone |
| Caption | `Chat called the round lost. 1v3 on 2 HP. #clutch #gaming` | Dialog (typed), day panel |
| Account | `@clippster.demo` (TikTok, personal) | Dialog, end card |
| Cover | not shown (see below) | — |

## Scene → source and handoffs

| Scene | Source of truth | Handoff |
|---|---|---|
| 2 Live streams | `pages/LiveClip.vue`; **Auto** → `startStreamer(streamer, true)` (`:209`, `:1615`) | Opens `RealtimeDetectionDialog` |
| 3 Detection dialog | `components/RealtimeDetectionDialog.vue`; LiveClip passes `show-sixty-minute-cap` (`:342`), so the button reads **Enable auto detect**. Default (Viral Moments) is encoded as an empty `promptId`. | `@confirm` → `handleRealtimeDetectionConfirm` (`LiveClip.vue:1698`); `useCreatorLayout` → `applyCreatorClipLayout` (`:1730-1742`) |
| 4 Compressed wait | `useRealtimeClipDetection.startDetection`: creates the Auto Clip project (`:783-801`) and, with creator layout on, calls `seedCreatorClipLayoutOnProject` (`:803-813`). `DETECTION_WINDOW_SECONDS = 30` (`:140`). The +38:12 card is a labelled motion graphic. | — |
| 5 Detected | `savePendingClip` → `extract_livestream_clip`, `createClipRecord`, version `'detected'`, `clip_segments`, event `realtime-clip-detected` → log line format `LiveClip.vue:1072` | **No link from the log to the project.** The film navigates by the sidebar (**Video**). |
| 6 Projects | `config/navigation.ts` (`/projects`), `ProjectLibraryView.vue`, `Projects.vue handleProjectClick` (`:4322`) → folder dialog, tabs (`:1514`) | Clips tab mounts `ClipsTab` with `:vod-preset-config` from the project's `active_vod_preset_config` (`Projects.vue:234`, `:878-880`) |
| 7 Clip review | `ClipsTabView.vue` row + inline player | ⋮ → **Build clip** (`ClipsTabView.vue:253`) opens `ClipBuildSettingsDialog` |
| 8 Export configuration | `ClipBuildSettingsDialog.vue:832-856`: when a VOD preset is active it sets `selectedRatios = [targetAspectRatio]`, `framingMode = 'manual'` and pre-fills `manualFramingConfigs`. The preset was seeded from the creator's `clip_build_defaults` (`useCreatorClipDefaults.ts:94-114`). So the dialog opens on **9:16** and the Framing row shows **2 regions**. | Row → `openPOIEditorForRatio` (`ClipBuildSettingsView.vue:125`) |
| 9–10 Framing + subtitles | `components/poi/ManualPOIEditor.vue` (Subtitles cell `:257`, **Apply configuration** `:320`) | `@confirm` returns the config |
| 11–12 Build | **Build 1 video** (`ClipBuildSettingsView.vue:373`) → `onBuildConfirm` → `invoke('build_clip_from_segments')` (`ClipsTab.vue:3427`). **Not run in the film.** | Builds appear in Built Clips and in the calendar's Built clips sidebar |
| 13 Calendar | `ContentCalendar.vue` + `ClipsSidebar.vue` (completed builds, ratio from `_9-16_1.mp4`) | Drag → `handleSidebarDragEnd` (`ContentCalendar.vue:692`) → `openScheduleDialog(…, date)` with the build file and build thumbnail (`ClipsSidebar.vue:282-283`) |
| 14 Schedule | `ScheduleClipDialog.vue`; `schedulePost` (`:550`, mocked) | Toast "Successfully scheduled 1 post", `scheduled` event, calendar reload; background media upload held pending |
| 15 Scheduled | Day panel status badge (`ContentCalendar.vue:1092-1094`) from mocked `listScheduledPosts` returning the post the dialog created | — |
| 16 End card | Spotlit real day panel; the phone plays the fixture build file and is a motion graphic, not an app screen | — |

## Corrections made in this cut

An earlier cut in `brag-output-2026-12-07-liveclip-film` showed the build dialog opening on 16:9 with the user switching to 9:16, and then a framing editor that already held two regions. With **Use creator layout** ticked, the code at `ClipBuildSettingsDialog.vue:832-856` opens on 9:16 with framing already configured. This cut follows the code: captured states 11, 12 and 14 (16:9 default, manual ratio switch, unconfigured row) are not used. The flow runs state 10 → 13 → 18 → 15/16/17 → 18 → 19 → 20.

Two smaller departures from the raw capture are disclosed here:
- **Caption typing:** the dialog was filled by real typing. The film reveals the captured text left to right over 0.65 s, and the character counter switches from 0 to 56 at the end.
- **Time picker:** the cursor clicks hour **06** and **PM** at their real positions. The minute **30** was clicked in the same picker after it scrolled out of the captured frame, so the film doesn't fake that click. The result shows as **06:30 PM**.

## Detection, building, exporting, scheduling and publishing stay separate

- **Detection:** real-time AI on 30 s transcript windows. It extracts a 16:9 clip into the Auto Clip project.
- **Build:** the "Export configuration" dialog (platforms, framing, export settings, add-ons) feeds `build_clip_from_segments`, which renders an MP4 locally. The app uses "export" for this configuration and "build" for the render, and the film's captions follow it.
- **Scheduling:** creates a server-side scheduled post and uploads media in the background.
- **Publishing:** would happen later on the server at `scheduled_at`. It is not shown. The chapter strip leaves **Publish** hollow, and the end card says "Not yet published."

## Cover step: verified, then left out

- Entry: Built Clips (`pages/Clips.vue:339-341`) ⋮ → **Design cover** → `/design-studio/edit?coverForClip=<clipId>` → `ImageEditor.vue:86-87` provides `coverForClipId` → `exportAndSaveAsCover` (`editor/composables/useImageMode.ts:191-249`) writes `clips.cover_image_id` / `cover_image_path`.
- Destination: `ContentCalendar.handleScheduleClip` uses `built_thumbnail_path` (`:748`). The drag path uses the build thumbnail from `useClipThumbnailStore` (`ClipsSidebar.vue:283`). `ScheduleClipDialog` sends `props.thumbnailUrl` (`:526`). The Built Clips **Publish** path also passes the store thumbnail (`Clips.vue:939`, `getThumbnailUrl` `:2041`). Nothing under `components/calendar`, `pages/ContentCalendar.vue` or the publish dialogs reads `cover_image_path`, and `useClipCoverImage.getClipDisplayThumbnailPath` has no callers.
- Conclusion: a designed cover would not reach the scheduled post, so the film doesn't show one.

## Final file checks (run on the encoded MP4)

- `clippster-live-to-scheduled.mp4`: H.264 High, 1920×1080, 30 fps, **1050 frames** (counted by decode), 35.000 s, AAC 192 kb/s stereo, faststart. Frame 0 is the poster.
- Audio: −13.8 LUFS integrated, −0.8 dBFS peak.
- Inspected from the encoded file: a 1 fps contact sheet of all 35 s, plus frames at each dip and camera move (2.25, 4.07, 6.58, 9.1, 14.07, 15.6, 19.55, 25.8, 29.85 s). Transitions dip through the panel colour rather than double-exposing.
