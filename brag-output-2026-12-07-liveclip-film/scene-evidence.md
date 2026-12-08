# Scene-to-source evidence

Repo: `clippster-mono` at `a84cc52e`, desktop client `client/src`. Line numbers refer to that checkout. The repo's tracked files were not modified. Everything new is inside this output folder.

## How the frames were made

| Layer | What it is | Real or fixture |
|---|---|---|
| UI pixels | Real Vue components from `client/src`, served by Vite with the client's own `style.css`, theme tokens, Tailwind v4 config and lucide icons, rendered in headless Chrome at 1440×810 (DPR 2) | **Real components** |
| Interactions | Playwright performed real clicks, a real mouse drag and real typing against those components (`work/harness/capture_states.py`). The film's cursor replays the recorded coordinates. | **Real interactions** |
| Page shells | `LiveClip.vue`, `Projects.vue`'s folder dialog and the app chrome (`TitleBar` / `DashboardSidebar`) depend on Tauri, SQLite and auth composables. Their template markup was mirrored with the class lists copied verbatim, and the real child components were mounted inside: `StreamerMonitorCard`, `RealtimeDetectionDialog`, `LibraryProjectCard`, `ClipsTabView`, `ClipBuildSettingsView`, `ManualPOIEditor`, `SidebarNavigationItem`, `AppBrand`, `Toast`. `pages/ContentCalendar.vue` itself is mounted unmodified. | **Mirrored shell, real children** |
| Services | Tauri IPC mocked with `@tauri-apps/api/mocks`. Network and DB modules are swapped through a Vite plugin (`work/harness/vite.film.config.ts`, `work/harness/film/mocks/*`): `schedulingApi`, `campaignApi`, `clipperProfileApi`, `socialAccountsApi`, `userInstagramApi`, `organizationProfilesApi`, `tokend`, `database/clips`, `database/clip-build`, `database/thumbnails`, `storage`, `poiRuntime`, `stores/auth` | **Fixture** |
| Detection results | The activity-log entries and the detected clip row were set from fixture state (`work/harness/film/fixtures.ts`). No detection ran. | **Fixture** |
| Build output | `build_9x16.mp4` was rendered by `work/scripts/gen_media.py` (PIL + ffmpeg) using the same regions and the repo's `createDefaultSubtitleSettings()` style. It is **not** output of `build_clip_from_segments`. The Building and Completed states come from fixture flags. | **Fixture** |
| Stream footage | An original illustrated arena game and avatar (`gen_media.py`). Channel `nova_plays`, the rival names and the transcript are invented. | **Fixture** |
| Scheduling | The real `ScheduleClipDialog` assembled the payload below and called the **mocked** `schedulePost`. No request left the machine, no post exists, and the background media upload was held pending. | **Real component, fixture service** |

Payload the real dialog built (captured from the mock):
```json
{"platform":"tiktok","media_url":"C:\\Users\\demo\\AppData\\Roaming\\clippster\\builds\\1v3_Clutch_on_2_HP_9-16_1.mp4",
 "thumbnail_url":"/media/build_thumb.jpg","caption":"Chat called the round lost. 1v3 on 2 HP. #clutch #gaming",
 "scheduled_at":"2026-12-10T02:30:00.000Z","media_type":"video","clip_id":"clip_1v3_clutch","user_social_account_id":7}
```
`2026-12-10T02:30Z` is Wed Dec 9, 6:30 PM Pacific. `RealtimeDetectionDialog` emitted `{promptId:"", promptContent:"", useCreatorLayout:true}`. The empty `promptId` is how the dialog encodes Default (Viral Moments).

## Identity carried through every scene

| Field | Value | Where it appears |
|---|---|---|
| Source | Kick channel `nova_plays` | Live card, activity log, project name |
| Project | `Auto Clip - nova_plays Live 12/7/2026, 5:08:14 PM` | Project card, folder title, schedule dialog summary. Name format: `useRealtimeClipDetection.ts:783` and `AUTO_CLIP_PROJECT_NAME_PREFIX` in `services/database/livestream-monitoring.ts:10` |
| Clip | `1v3 Clutch on 2 HP`, id `clip_1v3_clutch` | Log, clip row, build dialog, built-clips sidebar, scheduled post `clip_id` |
| Timestamps | 38:12 → 38:36 session time, 0:24 | Log message format `LiveClip.vue:1072`, clip footer, durations |
| Virality | 91% (above `VIRALITY_THRESHOLD = 85`, `useRealtimeClipDetection.ts:141`) | Log, clip badge |
| Framing | Facecam (0.025, 0.04, 0.27, 0.27) → top. Gameplay (0.367, 0, 0.463, 1) → bottom. | POI editor regions, built 9:16 file |
| Subtitles | `createDefaultSubtitleSettings()`: Montserrat 800, white, 4 px black outline, karaoke `#FFFF00`, positioned at 58% | POI preview, built file, phone preview |
| Caption | `Chat called the round lost. 1v3 on 2 HP. #clutch #gaming` | Schedule dialog, day panel |
| Account | `@clippster.demo` (TikTok, personal) | Schedule dialog, end card |
| Cover | not used (see below) | — |

## Scene → source

| Scene | UI shown | Source of truth | Handoff to the next scene |
|---|---|---|---|
| 2 Live streams | Channel card with Live badge, **Auto** button | `pages/LiveClip.vue:1-260`; `@click="startStreamer(streamer, true)"` at `:209` | `startStreamer` (`:1615`) loads prompts and opens the dialog |
| 3 Detection dialog | Prompt select (Default + a saved fixture prompt "Big reactions"), **Use creator layout**, cost alert, **Enable auto detect** | `components/RealtimeDetectionDialog.vue`. LiveClip passes `:show-sixty-minute-cap="true"` (`LiveClip.vue:342`), which is why the button reads "Enable auto detect" | `@confirm` → `handleRealtimeDetectionConfirm` (`LiveClip.vue:1698`) |
| 4 Compressed wait | Detecting badge (`sessionBadge`, `:1006`), activity log messages "Stream is live - Recording started", "Segment N started/finished", "Real-time clip detection started" | `composables/useLivestreamMonitoring.ts` messages. Detection window: `DETECTION_WINDOW_SECONDS = 30` (`useRealtimeClipDetection.ts:140`). The +38:12 card is a motion graphic labeled "time compressed". | `startDetection` creates the Auto Clip project (`useRealtimeClipDetection.ts:783-800`) |
| 5 Detected | `Viral clip detected: "…" (38:12 - 24s, 91% viral)` | `savePendingClip`: `extract_livestream_clip` (`:1460`), `createClipRecord` (`:1479`), version `'detected'` (`:1501`), `clip_segments` row (`:1515`), transcript persisted, then the event `realtime-clip-detected` (`:1605`) → `LiveClip.vue:1072` | **No link from the log to the project.** The user navigates by sidebar. |
| 6 Projects | Sidebar **Video** (`/projects`, `config/navigation.ts`), Video library card, folder dialog with Segments/Clips tabs | `ProjectLibraryView.vue`; `Projects.vue` `handleProjectClick` (`:4322`) opens the folder dialog for projects with direct videos; tabs `:1514` | Clips tab mounts `ClipsTab` |
| 7 Clip row + preview | `#1`, virality badge, detection reason, `38:12 – 38:36`, Run 1, prompt name, inline player | `components/ClipsTabView.vue` (rendered with a fixture view-model); player markup `Projects.vue:190-340` | ⋮ → **Build clip** (`ClipsTabView.vue:253`) opens `ClipBuildSettingsDialog` inside `ClipsTab` |
| 8 Export configuration | Steps Platforms / Framing / Export / Add-ons, ratio cards, "Click to configure" | `ClipBuildSettingsView.vue` + the real `composables/useClipBuildNavigation.ts` step logic + `lib/sharedViewPresentation.ts` options | `openPOIEditorForRatio` (`ClipBuildSettingsView.vue:125`) |
| 9 Framing + subtitles | Real `ManualPOIEditor`: source regions, live 9:16 output preview drawn from the playing video, Subtitles feature cell and tab, karaoke preview from transcript words | `components/poi/ManualPOIEditor.vue` (Subtitles cell `:257`, **Apply configuration** `:320`) | `@confirm` returns the config; the row shows "2 regions" |
| 10–11 Build | **Build 1 video** label (`ClipBuildSettingsView.vue:373`), Building overlay, Completed · 1 file | In the app, `onBuildConfirm` → `invoke('build_clip_from_segments')` (`ClipsTab.vue:3427`). **In the film, not run:** states set by fixture flags. | Builds appear in Built Clips (`/clips`) and the calendar's Built clips sidebar |
| 12 Calendar | `ContentCalendar.vue` (mounted unmodified), `ClipsSidebar` row "1v3 Clutch on 2 HP · 9:16" | `ClipsSidebar.vue` reads completed `clip_builds` and the aspect ratio from the `_9-16_1.mp4` filename | Mouse drag → `handleSidebarDragEnd` (`ContentCalendar.vue:692`) → `openScheduleDialog(…, date)` (`:713`) with `mediaUrl` = build file and `thumbnailUrl` = build thumbnail (`ClipsSidebar.vue:282-283`) |
| 13 Schedule | Real `ScheduleClipDialog`: date from the drop, TikTok, account select, `CustomTimePicker`, caption, **Schedule (1)** | `components/calendar/ScheduleClipDialog.vue`; `schedulePost` (`:550`, mocked) | On success: toast "Successfully scheduled 1 post" (`:575`), emits `scheduled`, the calendar reloads, and the background upload starts (`:585`, held pending in the fixture) |
| 14 Scheduled | Dec 9 entry; the day panel shows "Scheduled post", 6:30 PM, TikTok, **Scheduled** badge, thumbnail, caption | `ContentCalendar.vue` event list (status badge `:1092-1094`) from the mocked `listScheduledPosts` returning the post the dialog created | — |
| 15 End card | Calendar + phone playing the 9:16 file | Motion graphic. The phone plays the fixture build file. It is not an app screen. | — |

## Detection, building, exporting, scheduling and publishing are separate

- **Detection**: real-time AI on 30 s transcript windows. It extracts a 16:9 clip file into the Auto Clip project.
- **Build**: "Export configuration" sets ratios, framing, quality and add-ons, then `build_clip_from_segments` renders an MP4 locally. The UI calls this whole flow both "build" and "export configuration". The film's captions use "build".
- **Scheduling**: creates a server-side scheduled post (`/social/schedule`) and uploads the media in the background.
- **Publishing**: happens later on the server at `scheduled_at`. It was not shown, because no isolated publishing test was available.

## Cover step: verified, then left out

- Entry point: Built Clips page (`pages/Clips.vue:339-341`) → ⋮ **Design cover** → `/design-studio/edit?coverForClip=<clipId>`. The route is gated by `requiresImageEditorAccess`, i.e. `canAccessImageEditor` (feature flag, admin or individual access).
- `ImageEditor.vue` creates or reopens a 1280×720 ("youtube-720") cover project. **Save cover** (`editor/components/EditorHeader.vue:416`) → `exportAndSaveAsCover` writes `clips.cover_image_id` / `cover_image_path` (`editor/composables/useImageMode.ts:245`), then returns to `/clips` (`EditorHeader.vue:85`).
- **Not consumed by the destination:** `ContentCalendar.handleScheduleClip` uses `built_thumbnail_path` (`:748`), the drag path uses the build thumbnail, and `ScheduleClipDialog` sends `props.thumbnailUrl` (`:526`). There are 0 references to `cover_image_path` in `components/calendar`, `pages/ContentCalendar.vue` and `services/schedulingApi.ts`. `useClipCoverImage.getClipDisplayThumbnailPath` exists but has no callers. A cover would therefore never reach the scheduled post, so the film does not show one.

## Final file checks

- `clippster-live-to-scheduled.mp4`: H.264 High, 1920×1080, 30 fps, **1050 frames** (35.000 s × 30), AAC 192 kb/s stereo, 35.000 s, faststart. Frame 0 is the poster.
- Audio: −14.4 LUFS integrated, −1.0 dBTP.
- Frames were extracted from the encoded file at every state change and at mid-transition times and inspected. Transitions dip through the panel colour instead of double-exposing.
