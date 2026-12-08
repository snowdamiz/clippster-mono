# Scene-to-source evidence: "One recording → a planned week"

Repo: `clippster-mono` at `a84cc52e` (2026-12-07, "Enhance media management and compatibility handling"). Line numbers refer to that tree.

## How the film was made, and what is fixture

- **Real UI.** Every app screen is a screenshot of real Clippster Vue components, rendered from `client/src` with the repo's own CSS and tokens in a Vite film harness (`work/harness`). Playwright drives them with real clicks, typing and **real mouse drags**. The harness mirrors two page shells (the Video library page and the folder dialog from `pages/Projects.vue`, markup copied), because the full 5,640-line page needs a live database. Everything inside those shells is the real component: `ProjectDialog`, `ClipDetectionConfirmDialog`, `LibraryProjectCard`, `LibraryCardAction`, `Modal`, `ClipsTabView`, `ClipBuildSettingsView` with the real `useClipBuildNavigation`, the full `pages/ContentCalendar.vue` with the real `ClipsSidebar`, `ScheduleClipDialog`, `PublishPlatformPicker`, `PublishAccountSelect`, `CustomTimePicker`, `PublishCaptionField` and `Toast`.
- **Fixture services.** Network and database modules are swapped for in-memory fixtures (`harness/mocks`): `schedulingApi`, `clipperProfileApi`, `socialAccountsApi`, `database/clips`, `database/clip-build`, `api` (credit balance only), `workspaceRuntime.getAllPrompts`, `creatorProfileRuntime.openFileDialog`, and `auth`. Tauri IPC is mocked. **No request reached any server, no social account was touched, and no post was created or published.** The fixture schedule mock records the payload the real dialog sent (below).
- **Fictional content.** *Late Ledger*, its hosts, the recording, the five moments, their scores and reasons, the builds, the demo accounts (`Late Ledger (demo)`, `@lateledger.demo`, `@lateledger_demo`) and the captions are all invented. The podcast is a flat illustration drawn by `gen_media.py` and shows no real people.
- **Motion-graphics overlays (not app UI).** The hook framing and file chip, the time-compressed detection counter (6.5–8.5 s), the timeline-to-rows reveal (9.5–10.9 s), the inline-player video, the moving drag ghost and drop highlight (re-drawn from the real dragging state), the cursor, the captions, the end preview cards and the end line.

## Handoff verified: built clips → calendar's selectable media

This is traced through the code, and the harness shows it working with real components.

1. **Detection persists clips with their source identity.** `useChunkedClipDetection.ts:753` calls `persistClipDetectionResults` → `database/clip-detection.ts:181` inserts each clip with `project_id`, **`project_name`** (looked up from the project and kept even if the project is later deleted), `name`, `start_time`, `end_time`. Migration `042_add_project_name_to_clips.sql` adds the column.
2. **Build creates a `clip_builds` row and passes its id to Rust.** `components/ClipsTab.vue:2493` `createClipBuild(clip.id, …)` (status `building`), then `invoke('build_clip_from_segments', { …, buildId })` (`ClipsTab.vue:3427`, `:3452`). The folder-view path (`Projects.vue:3759`) also passes `buildId`.
3. **Rust names the output and reports every file.** `src-tauri/src/clips/orchestrator.rs:703` names each output `{snake_name}_{ratio}_{build}.{ext}` (for example `Why_we_fired_our_biggest_client_16-9_1.mp4`). `orchestrator.rs:1342` builds `ClipBuildResult { build_id, all_output_paths, thumbnail_path, duration, … }`, and `clips/mod.rs:418` emits `clip-build-complete`.
4. **App-wide handler marks that build completed.** `App.vue:577` → `services/clipBuildEventHandler.ts:446` listens. On success it calls `updateClipBuild(payload.build_id, { status: 'completed', outputPaths: all_output_paths, thumbnailPath, duration })` (`:342`). `Projects.vue` `handleFolderClipBuildComplete` (`:1917`) also updates the `building` record, which keeps it race-safe.
5. **The calendar sidebar reads exactly that.** `components/calendar/ClipsSidebar.vue` `loadClips` → `getAllClips()` → for each clip `getClipBuilds(clip.id)` (`loadBuilds`, `:428`) keeps only `build.status === 'completed'` (`:438`) and makes **one draggable entry per output path** (`getOutputPathsFromBuild`, `:401`). The ratio badge comes from the filename (`extractAspectRatioFromPath`, `:421`), the duration from `build.duration || clip.built_duration`, the thumbnail from `build.thumbnail_path` (`loadBuildThumbnail`), and the source line from `clip.project_name`. The sidebar loads on mount, so opening the Calendar after building shows the new builds. After scheduling, `ContentCalendar.handleScheduled` calls `clipsSidebarRef.reload()`.
6. **Drag passes that exact file to the dialog.** `ClipsSidebar.handleMouseDown` (`:251`, mouse-based, not HTML5 DnD) emits `dragStart` with `{ clipId, buildId, clipName, mediaUrl: entry.filePath, thumbnailUrl, duration, projectName }`. `ContentCalendar.handleSidebarDragMove` and `handleSidebarDragEnd` (`:667`, `:692`) find the `[data-calendar-date]` cell under the pointer, refuse past days, and call `openScheduleDialog` (`:725`). Note that `buildId` is not forwarded to the dialog. `mediaUrl` (the specific output file) is, and that is what gets scheduled.
7. **The dialog schedules that file.** `ScheduleClipDialog.handleSchedule` (`:495`) sends `{ platform, media_url: props.mediaUrl, thumbnail_url, caption, scheduled_at, media_type: 'video', clip_id: props.clipId, user_social_account_id }` to `schedulingApi.schedulePost` → `POST /social/schedule` (`server/.../router.ex:1078`) → `SchedulingController.schedule` (`:45`) → `Social.schedule_post` → `PostSubmission.schedule_changeset`, which sets **`status: "pending"`** (`post_submission.ex:153`). Org approval policy can change that to `awaiting_approval`. The worker later moves `scheduled` or `pending` posts to `publishing`.
8. **The calendar shows status honestly.** `ContentCalendar.vue` lists scheduled posts by `scheduled_at`. The chip title is the caption's first 40 characters. `pending` is shown in the warning colour (`:278`), and the day panel shows a **Pending** badge. `published` is a separate status with its own count ("0 published" in the toolbar).

**What the harness captured** (`states/states.json`). These are the payloads the real `ScheduleClipDialog` produced (fixture; never sent):

| clip_id | platform | media_url (build file) | scheduled_at (UTC) | account |
|---|---|---|---|---|
| clip_ll42_fired | youtube | `…\builds\Why_we_fired_our_biggest_client_16-9_1.mp4` | 2026-12-08T20:30:00Z (12:30 PM PST) | user 21 |
| clip_ll42_hourly | instagram | `…\builds\Never_price_by_the_hour_16-9_1.mp4` | 2026-12-11T02:00:00Z (Thu 6:00 PM PST) | user 22 |
| clip_ll42_sheet | twitter | `…\builds\The_spreadsheet_that_ran_the_company_16-9_1.mp4` | 2026-12-12T17:30:00Z (9:30 AM PST) | user 23 |

The project dialog emitted `{ name: "Late Ledger — Ep. 42", selectedVideoPaths: ["C:\\Users\\demo\\Videos\\late-ledger-ep42-full.mp4"] }`. The detection dialog emitted `promptId p_podcast, start 0, end 3494 (58:14), enhanced false`. Three builds were confirmed, each `["16:9"]`.

## Scene → source

| Scene (s) | What's on screen | Source |
|---|---|---|
| 0–2 | Recording | Fixture art (`gen_media.py`) |
| 2.0–4.6 | Video library, **New project**, `ProjectDialog` fields, file list, **Create project**, toast "Project created" | `ProjectLibraryView.vue` empty state ("No projects yet / Create a new project to get started.") mirrored; `components/ProjectDialog.vue` (real); toast copy from `Projects.handleProjectSubmit` (`:4556`) |
| 4.6–6.5 | Card hover action **Detect clips**, `ClipDetectionConfirmDialog` (duration, range, prompt, credit cost) | `ProjectLibraryView.vue:258` (`startProjectDetection`), `Projects.vue:5086`; dialog real |
| 6.5–8.5 | **Detecting…** chip; toasts "Detecting clips… Processing segment 1 of 1"; time-compressed counter | Chip: `ProjectLibraryView.vue` badges; toast copy: `Projects.onProjectDetectClipsConfirmed`. The counter is a motion-graphics overlay. Its caption paraphrases `chunkDurationMinutes: 15` in the same function |
| 8.5–11.0 | "Detection Complete… Found 5 clips total." → folder dialog **Clips** tab with 5 rows (virality, reason, span, Run 1, prompt) | Toast copy from `Projects.vue`; folder dialog markup from `Projects.vue:50–330`; rows: real `ClipsTabView`. **Results are fixture** |
| 11.0–17.7 | Preview, ⋮ **Build clip**, Export configuration (Platforms → Export → Add-ons, **Build 1 video**), building overlay, **Completed** section + "1 file" badges | `ClipsTabView`, `ClipBuildSettingsView`, `useClipBuildNavigation` (real) |
| 17.7–19.0 | Sidebar **Calendar**, Month → **Week**, "Built clips 3" | `ContentCalendar.vue` + `ClipsSidebar.vue` (real) reading the fixture `clips` / `clip_builds` rows shaped as steps 1–5 write them |
| 19.0–27.0 | Three drags onto Tue / Thu / Sat; `ScheduleClipDialog` with platform, account, time and caption; toast "Successfully scheduled 1 post" | Real handlers and dialog; schedule API mocked (returns the server's `pending` shape) |
| 27.0–30.0 | Week with three chips; preview cards marked Built · 16:9 and Pending · not published | Calendar real; cards are overlay |

## Findings worth knowing

- **Detection dialog stacking.** In the harness, opening **Detect clips** from the *segment card inside the folder dialog* (`Projects.vue:154–170`) rendered `ClipDetectionConfirmDialog` *behind* the folder `Modal`. Both use `DialogPortal`, the detection dialog is declared first in `Projects.vue`, and both have the same `z-[10040]`. Opening it from the library card's hover action (used in the film) has no overlap. This is worth checking in the real app.
- **Posting context.** `ScheduleClipDialog` always shows the posting-context picker ("Post for: Organization"). For a personal user with no org it reads "No creator profiles found for this organization". That's real component output, left as-is in the film.
- **An earlier brag film in this repo** (`brag-output-2026-12-07-liveclip-film`) shows the new post as **Scheduled**. Per `post_submission.ex:153`, a newly scheduled post is `pending`. This film uses `pending`.
