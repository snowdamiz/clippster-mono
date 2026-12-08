# Scene-to-source evidence

Repo: `clippster-mono` at commit `a84cc52e` (read 7 Dec 2026). Paths are relative to `client/src` unless marked otherwise.

## What is real and what is a fixture

| Real (read from code) | Fixture (made up for the film) |
|---|---|
| Every label, button text, toast title and description, step name, ratio option and platform caption shown | Account "Sam Rivera", project name, file names, durations, the three older library projects |
| Layout, class lists, tokens (`styles/theme.css`), Tailwind 4.1.18 build of `style.css`, lucide icons, Inter / JetBrains Mono / Montserrat / Bebas Neue | All footage (a platformer and an abstract facecam drawn in the page) |
| The order of the flow and which component handles each step | The 7 detected clips, their names, reasons and timestamps; the 600-credit balance; the build date "Dec 7, 2026 at 2:31 PM" |
| Credit amount formula (`ceil(minutes)` × multiplier) → 186 credits for 3h 5m 23s | The subtitle words in the built clip ("BLINDFOLDED." / "FIRST TRY?!" / "NO WAY.") |

No detection or build service was run. The on-screen line "Demo footage and illustrative detection results — not a real analysis run." stays up the whole film.

## Scenes

| # | Time | What the viewer sees | Source |
|---|---|---|---|
| 1 | 0.0–2.5 | Three filmstrips collapse to one 41:18–41:52 interval | **Motion graphic outside the product.** The app does not do this animation. |
| 2 | 2.5–6.0 | Video library header "Video library", **New project** button; New project modal with Project name, Description (optional), Creator profile "No creator profile" + hint, Source videos list, "Add more videos", Cancel / Create project, "Saving..." | `components/ProjectLibraryView.vue` (PageLayout title, actions), `components/PageLayout.vue`, `components/ProjectDialog.vue` (all field labels, hint text, file rows via `getFileName`, button labels), `components/ui/modal/Modal.vue` |
| 2 | — | Selecting files | `ProjectDialog.openVideoSelector` → native file dialog (`creatorProfileRuntime.openFileDialog`, filters mp4/mov/avi/mkv/webm/flv/wmv/m4v). The OS dialog itself is not shown. |
| 3 | 6.0–8.5 | Toast **Project created** / `"Saturday Speedrun Marathon" has been created with 3 parts`; folder dialog with **Segments 3 / Clips 0**, guidance text, three segment cards named after the files with duration chips | `pages/Projects.vue` `handleProjectSubmit` (>1 file → parent project + one child per file, named by filename without extension; `processVideoFile` → Tauri `copy_video_to_storage`, `generate_thumbnail` in `composables/useVideoOperations.ts`; success toast text; opens folder dialog when `hasChildren`), folder dialog markup at the top of `Projects.vue` (`folderDialogSize` → `xl` for 3 segments), `components/LibraryProjectCard.vue`, `components/ui/media-tile/MediaChip.vue`, `components/Toast.vue` (bottom-right default) |
| 4 | 8.5–12.0 | Library card hover actions (Detect clips, Transcribe, Pre-edit VOD, Edit), "3 parts" chip; **Detect clips** modal: Segments to process 3 segments, Total duration 3h 5m 23s, Detection prompt **Default Clip Detector**, Enhanced detection (2× credits), Include subtitles → Subtitle style grid → **TikTok Bold**, Clippster Skill (3× total), credit box, Credit cost alert, Detect clips | `components/ProjectLibraryView.vue` (card actions, `{n} parts` chip), `Projects.vue` `startProjectDetection` (children with videos → multi-segment mode, summed duration), `components/ClipDetectionConfirmDialog.vue` (title, description, `summaryRows`, `formatDuration`, default prompt name `'Default Clip Detector'`, switch rows and copy, `subtitlePresetOptions` names, descriptions and sample styles, `standardCredits`, `creditInfo` text) |
| 5 | 12.0–14.5 | Button "Detecting...", card chip **Detecting…**, toasts **Detecting clips...** / `Processing segment N of 3: marathon-partN`, then **Detection Complete** / `Processed 3 of 3 folder video(s). Found 7 clips total.` The TIME-LAPSE band is outside the product. | `Projects.vue` `onProjectDetectClipsConfirmed` (per-segment loop, toast strings, summary toast), `composables/useChunkedClipDetection.ts` (`detectClipsWithChunking`: 15-min chunks, 30 s overlap, POST `/clips/detect-chunked`), server route `server/lib/clippster_server_web/router.ex:383` → `ClipsController.detect_chunked` |
| 6 | 14.5–17.5 | Folder dialog widens; **Clips** tab, "FOUND CLIPS 7", rows with thumbnail, duration chip, `#n`, name, detection reason, clock + `41:18 – 41:52`, "Run 1", prompt name; empty state "Select a clip to preview"; preview header (clip name, **marathon-part2**), player with progress bar and `0:00 / 0:34`, quoted reason | `Projects.vue` (Clips tab split view, `folderDialogSize` → `2xl`, guidance text, preview block, `resolveClipPreviewVideoPath` → source segment video for an unbuilt clip, `getClipSegments` → plays from the clip's start time), `components/ClipsTabView.vue` (row markup, section titles, `formatTime`), `components/ClipsTab.vue` (`clipSections`, `clipIndexMap`, sort by virality score) |
| 6 | — | No virality or confidence badges | Both are conditional in `ClipsTabView.vue` (`current_version_virality_score !== null`, `current_version_confidence_score`). The fixture has no such values, so the real UI would show none. None are invented. |
| 7 | 17.5–21.0 | Clip actions menu (Edit clip, Adjust clip, Play clip, Build clip, Publish now, Delete clip); **Export configuration** modal with steps Platforms / Framing / Export / Add-ons, ratio cards (16:9 Original YouTube · Twitch, 9:16 TikTok · Reels, 1:1, 4:5), "Step 1 of 4 · N formats selected", Next; then Add-ons with Intro & outro "None", "Step 4 of 4 · 1 build will be created", **Build 1 video**; toast **Build started** / `Your clip is being built in the background.`; spinner over the row thumbnail | `ClipsTabView.vue` dropdown, `components/ClipBuildSettingsView.vue` (header, step nav, footer, button label), `composables/useClipBuildNavigation.ts` (step ids and labels; Framing shown for portrait ratios), `lib/sharedViewPresentation.ts` (`aspectRatioOptions`, `footerSummary`), `components/ClipBuildSettingsDialog.vue:255` (default `['16:9']`), `components/builds/IntroOutroSelect.vue`, `Projects.vue` `onFolderBuildConfirm` → Tauri `build_clip_from_segments` (`src-tauri/src/clips/mod.rs:98`) and the toast. The Framing and Export steps are skipped with an on-screen "SKIPPING AHEAD" tag; manual framing of a 9:16 crop is required in the real app and is not shown. |
| 8 | 21.0–25.0 | Toast **Build Complete** / `Your clip has been built successfully. Ready to publish!`; **COMPLETED 1** section with "Download all (1)", row badge **✓ 1 file**, download button; FOUND CLIPS 6; preview now plays the built 9:16 file letterboxed in the 16:9 player; Downloads menu **DOWNLOADS (1) · 9:16 #1** with date | `Projects.vue` `handleFolderClipBuildComplete` (sets `build_status`, `built_file_path`, toast text), `isClipPreviewBuiltExport` / `resolveClipPreviewVideoPath` (built file preferred), `object-contain` player, `ClipsTabView.vue` (Completed section, Download all, download dropdown, `1 file` badge, "Publish now" hidden once built), `ClipsTab.vue` `formatBuildDate` → `utils/dateTimeUtils.ts` format |

## Distinctions kept on screen

- **Source segment:** the three files and their segment cards (scene 3), and the source footage the preview plays from 41:18 (scene 6, the in-game timer shows 0:41:18).
- **Detected clip:** the clip row's metadata — name, reason, `41:18 – 41:52`, Run 1, prompt (scene 6). No file exists yet. The row stays under Found Clips until the build finishes.
- **Built media:** only after **Build Complete** does the row move to Completed with "1 file", the preview switch to the vertical built file, and a download appear (scene 8). Nothing is published; the film ends on Download, the action the Completed row offers.

The chosen clip keeps the same name, `#1`, `41:18 – 41:52`, `marathon-part2` and reason on every screen. It is listed first so that `clipIndexMap` (which numbers Completed before Found Clips) leaves its number unchanged after the build.

## Deviations from a live render

- The app was not run. Components are mirrored as static markup with class lists copied from the files above, compiled with the project's own Tailwind config. Interactive library primitives (reka-ui Select, DropdownMenu, radix Toast) are drawn with their content classes, not mounted.
- `100vh` in modal size classes is written as `810px` (the app frame's height in the film).
- The sidebar shows a subset of nav items from `config/navigation.ts`; group labels match `navigationGroups`. The project-group label "Earlier this week" and the account label "Demo account" are fixtures.
- The OS file picker is not shown; files appear in the list after the click.
- The detection dialog body is scrolled to reveal the subtitle style grid, as a user would.

## Build tools fetched

`@tailwindcss/cli@4.1.18`, `tailwindcss@4.1.18`, `tailwindcss-animate@1.0.7` (the project's versions), `lucide-static`, `@fontsource/inter`, `@fontsource/jetbrains-mono` — installed in a scratch folder in the cloud workspace, not in the project. Frames captured with the system Chrome via Playwright; encoded with ffmpeg (H.264 CRF 18, AAC 192k). Nothing was installed on your computer or added to the project.
