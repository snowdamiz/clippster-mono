# Scene-to-source evidence: "Your clips. Ready to post."

Film: `clippster-post-and-schedule.mp4`. It is 1920×1080 at 30 fps, 1036 frames, 34.53 s. Video is H.264 and audio is AAC 48 kHz. Loudness is −14.1 LUFS with a −0.5 dBFS peak.

The source is `clippster-mono` at `a84cc52e`. The working tree was clean except for one unrelated editor change (`delete-transcript-words.ts`) and the untracked `brag-output-*` folders. **No tracked file was modified.** The harness ran on an isolated copy of `client/` and `packages/` in a cloud workspace. Paths below are under `client/src/` unless they start with `server/`.

## What is real, what is fixture

| Layer | Status | Detail |
|---|---|---|
| UI pixels | **Real components** | Unmodified SFCs render with the client's `style.css`, Tailwind v4 theme, Inter and lucide icons. They were captured in headless Chrome at 1440×810, DPR 2 (`work/states/*.png`). Mounted as-is: `SimplifiedPublishDialog`, `BuildCard`, `ClipsTabView`, `QuickPublishView`, `pages/ContentCalendar.vue` (with `ClipsSidebar` and `ScheduleClipDialog`), `Toast`, `LibraryProjectCard`, `PageLayout`, `SidebarNavigationItem` and `AppBrand`. |
| Page shells | **Mirrored** | `Clips.vue` (header, toolbar, list grid), `ProjectLibraryView`, the `Projects.vue` folder dialog and the title bar and sidebar need Tauri, SQLite and auth. Their markup was copied with the real class lists, and the real children above are mounted inside. `ClipsTabView` and `QuickPublishView` get fixture view models with the same field names `ClipsTab` and `QuickPublishWizard` pass. |
| Interactions | **Real, re-timed** | Playwright clicks, typing and real mouse drags ran against the components (`work/scripts/capture_states.py`). The film's cursor replays the recorded coordinates. One deviation: reka-ui `Select` ignores synthetic pointer timing under the pinned clock, so account dropdowns were opened and chosen with Enter on the focused trigger or option. The cursor still travels to the recorded element. |
| Services | **Fixture** | `vite.film.config.ts` swaps these modules: `schedulingApi`, `socialAccountsApi`, `clipperProfileApi`, `userInstagramApi`, `userTiktokApi`, `userTwitterApi`, `userYoutubeApi`, `organizationProfilesApi`, `campaignApi`, `tokend`, `database/clips`, `database/clip-build`, `database/thumbnails`, `storage` and the auth store. Tauri IPC is mocked with `@tauri-apps/api/mocks`. **No request left the machine. No post, scheduled job or database row exists.** |
| Success states | **Simulated, labelled** | Fixture *gates* release the upload, the TikTok publish response and the scheduled-post media update. The on-screen demo tag and the end-card line say so. |
| Media | **Fictional** | Three illustrated thumbnails from `work/scripts/gen_media.py`. These are not Clippster build output, and no video bytes were read or uploaded. |

## Identity carried through every handoff

| Clip | Ratio · length | Where it is seen | Caption / account / time |
|---|---|---|---|
| Last-second kickflip (`clip_kickflip`, build `build_kickflip_916`) | 9:16 · 0:21 | Built Clips card → Publish clip summary → published-post payload → Mon 7 chip in the calendar | "Landed it with one second on the clock 🛹 #skylinedrift" · TikTok @mara.makes (personal, id 21) · published Mon 2:05 PM (fixture time of the simulated success) |
| Lantern bridge jump (`clip_lantern`), project "Manual Clip - Lantern bridge jump" | 16:9 · 0:18 | Library card (Manual logo) → Clips tab row "Manual" → Quick publish header → Built clips sidebar → Schedule clip summary → Thu 10 chip | "Bridge gap at night. Lanterns did the rest." · TikTok @mara.makes (personal) · Thu Dec 10, 6:30 PM |
| Rooftop rain run (`clip_rooftop`) | 9:16 · 0:26 | Built Clips card → sidebar → Schedule clip summary → Sat 12 chips → day-panel thumbnails | "Full rooftop line in the rain, no resets." · Instagram @mara.makes (personal) 12:00 PM · YouTube @northlightstudio (organization, Northlight Studio) 5:00 PM |

These are the payloads the real dialogs built, exactly as recorded (see `fixtures-and-payloads.json`):

- **Publish clip → `publishToUserTiktok`:** `account_id 21`, `caption` as above, `creator_profile_id 501`, `clip_id clip_kickflip`, `clip_build_id build_kickflip_916`. The media URL is the fixture upload result.
- **Schedule (1):** `platform tiktok`, `scheduled_at 2026-12-11T02:30:00Z` (Thu Dec 10, 6:30 PM PST), `user_social_account_id 21`, `clip_id clip_lantern`.
- **Schedule (2):**
  - `instagram` at `2026-12-12T20:00:00Z` (12:00 PM), `user_social_account_id 22`.
  - `youtube` at `2026-12-13T01:00:00Z` (5:00 PM Dec 12), `organization_id 42`, `social_account_id 103`.

The two schedule paths show personal and organization accounts going to different fields: `user_social_account_id` for personal, `organization_id` + `social_account_id` for organization.

## Scene → source and verified handoffs

| Scene | Source of truth | Handoff |
|---|---|---|
| Built Clips | `pages/Clips.vue` list view; `BuildCard.vue` hover action **Publish** (`@publish`) | `initiatePublish` (`Clips.vue:2453`) mounts `SimplifiedPublishDialog` with the build, file path and thumbnail |
| Publish clip | `SimplifiedPublishDialog.vue`. Title "Publish clip". `PublishMediaSummary` shows the duration and `parsedAspectRatio`. Platforms are Instagram, X (Twitter), TikTok, YouTube; Tokend appears only if `fetchTokendCapabilities().publish` and `canAccessTokend`. Account groups are **Personal** (`clipperProfileApi.listSocialAccounts`) and **Organization** (`listSocialAccounts(orgId)` for owners/admins). `canPublish` needs a platform and an account per platform. Caption max is 2,200. | `handlePublish` calls `backgroundPublish.startUpload`, then `queuePublish`, then `markBuildAsPublished`, then closes |
| Upload → published | `composables/useBackgroundPublish.ts`. `queuePublish` toasts "Publishing N post(s) — uploading in background..."; after the R2 upload, `executePublish` calls `publishToUserTiktok` (personal) or `publishPost` (org); only on `response.success` does it toast "Published to N platform(s) successfully!". Failures toast "Failed to publish to …". | Server `POST /user/tiktok/publish` (`UserPostsController.publish_to_platform`) answers success only after PostForMe accepts the post. It records a user post with `status: "published"`. |
| Manual clip | `LivestreamClipSelector.vue` (and `LivestreamWatchDialog.vue`) saves clips with the session `getOrCreateManualSession` ("Manual clip creation", colour `#6B7280`). **Not now** moves the clip into `createProject("Manual Clip - <name>", …, 'Manual')` and toasts "saved to Manual Clips". `QuickPublishWizard.handleNotNow` does the same. | `Projects.vue` → folder → **Clips** tab → `ClipsTabView` row (label "Manual" from `getPromptDisplayName`) → Clip actions → **Publish now**. This option shows only while the clip has no completed build (`ClipsTabView.vue:255`). It goes through `onClipsTabPublishNow` (`Projects.vue:2950`) to `QuickPublishWizard`. |
| Quick publish | `QuickPublishWizard.vue` and `QuickPublishView.vue`. It starts on **Subtitles / choosing**. With `selectedRatios ['16:9']`, Framing is hidden, giving 5 steps. The footer shows Not now / Publish (0). The wizard has **no scheduling**. | Publishing from here builds first (`useClipBuildPipeline`), then uses `useBackgroundPublish`. **Not run in the film.** |
| Calendar | `pages/ContentCalendar.vue` and `components/calendar/ClipsSidebar.vue`. The sidebar lists **completed builds only** (`build.status === 'completed'`). A drag sets `dragOverDay` only on non-past days. On drop, `handleSidebarDragEnd` calls `openScheduleDialog` with the build file and its thumbnail. **Dropping alone schedules nothing.** | Past dates toast "Cannot schedule posts for past dates" |
| Schedule clip | `ScheduleClipDialog.vue`. Shows the scheduled date and platforms. The default time is now + 1 h rounded to 15 min (03:15 PM under the pinned clock). "Same time for all platforms" appears only when more than one platform is picked. The per-platform rows have a time and an account. Account groups are "Organization accounts" and "Personal accounts". `isValidTime` requires ≥ now + 5 min, and the server re-checks it (`post_submission.ex` "must be at least 5 minutes in the future"). | `handleSchedule` calls `schedulePost` per platform. Then: toast "Successfully scheduled N post(s)", emit `scheduled` (the calendar reloads), and `startBackgroundUpload` (R2 upload → `updateScheduledPostMedia`). That ends in the toast "Upload complete - posts ready to publish" or "Upload failed - scheduled post may not publish". |
| Statuses | Server: `schedule_changeset` sets **pending**. `update_media` sets **scheduled**. `ScheduledPostWorker` polls every minute and moves due posts through **publishing** to **published** or **failed**. **canceled** is also a status. Client: `getStatusBadgeVariant` and `getStatusIcon` in `ContentCalendar.vue`. | — |
| Week view / day panel | `ContentCalendar.vue` week view: chips with platform logo, caption (40 chars) and time. The day panel shows the thumbnail, platform, status badge, context (`organization · creator profile`) and caption. Cancel and Delete appear for non-published posts. | Shown, never clicked |

## Status depiction

- **Uploading.** Shown only through the app's own toasts ("…uploading in background...", "Upload complete…"). There is no separate *Processing* state for posts in the client. The film doesn't invent one.
- **Published.** The text appears only after the fixture TikTok response returns `success: true`. The film never lingers on the Built Clips card after clicking Publish (see limitation 1).
- **Pending → Scheduled.** Right after **Schedule**, the reloaded calendar holds `pending` posts. The real calendar does **not** reload when the upload finishes. The final week view is the calendar after it was reopened (remount → `loadData`), when the fixture server state reads `scheduled`. The Mon 7 chip is the fixture user post with `status: published`.
- **Failed.** Not shown. It exists (`failed` badge, error toasts) but would need a staged failure, which was out of scope.
- **Cancel / Delete** are visible in the day panel because the real component renders them. They are never used, and the fixture services refuse them.

## Limitations and findings worth checking

1. **`SimplifiedPublishDialog` marks the build as published before the result is known.** It calls `markBuildAsPublished(build.id)` straight after queuing (the fixture log shows the order: `markBuildAsPublished` → `uploadMediaForPost` → `publishToUserTiktok`). A later reload of Built Clips would show the "Published" badge even if the upload or publish then fails. The film avoids showing that badge.
2. **Clipper Profile "Post video" can't publish.** It opens `InstagramPublishDialog` with an empty `media-url`. These per-platform dialogs (the only ones with a single-platform schedule toggle) therefore can't submit from any current entry point.
3. **Scheduling to X is likely rejected.** `ScheduleClipDialog` sends `platform: "twitter"`, but stored accounts are normalized to `"x"` (`ProviderMode @platform_aliases`), and `SchedulingAccountValidator` compares them strictly (`account.platform == platform`). This is unverified against a live server.
4. **`ScheduleClipDialog` uploads through the org endpoint whenever the user owns an org,** even for personal-account posts (`startBackgroundUpload`: `if (orgId.value) uploadMediaForPost(...)`).
5. **`clearAllToasts()` replaces the reactive array,** so `Toast.vue` (which destructured `toasts`) stops rendering new toasts. The harness clears them with `splice(0)` instead. This doesn't affect the app unless something calls `clearAllToasts`.
6. **The manual clip's build was not produced by Clippster.** The film cuts from Quick publish to a calendar where a fixture build exists.
7. **Personal-account scheduling path.** The server path was traced for org accounts in an earlier film. For this film, `user_social_account_id` handling was confirmed in the client payload only.

## Checks run

- Stills reviewed for every scene, at hold midpoints and around each screen change (1.80, 1.95, 3.30, 7.45, 10.45, 12.95, 14.85, 15.45 mid-drag, 16.20, 21.30, 23.90, 31.70, 33.40). Fixed during review: a hook/app double exposure (now staggered); toast close-ups that cropped the toast; the demo tag overlapping a toast and the toolbar; the logo halo on the end card.
- Caption holds are ≥ 0.3 s per word once fully on screen.
- The encoded file reports 1036 video frames from `ffprobe -count_frames` (34.533 s × 30) and decodes fully without errors. Frame 0 is the poster (end card at 34.2 s), replaced in place.
- Harness page errors: none.
- Tools: Chrome headless (Playwright for Python), and Vite 6 with the client's own dependency ranges, installed with `--ignore-scripts` in the cloud copy. Native and dev-only packages were dropped (Tauri CLI, better-sqlite3, vitest, linters), and `@fontsource/inter` and `@fontsource/jetbrains-mono` were added for the harness. Plus ffmpeg and Pillow. Nothing was installed into the project on your machine.
