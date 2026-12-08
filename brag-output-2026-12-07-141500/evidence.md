# Scene-to-source evidence and production notes

Film: `brag.mp4` (1920×1080, 30 fps, 750 frames, 25.0 s, H.264 + AAC 48 kHz). Source tree: `clippster-mono` at commit `a84cc52e`. Paths below are relative to `client/src/` unless they start with `server/`.

## How the film was made

- **Real components:** `pages/ContentCalendar.vue`, `components/calendar/ScheduleClipDialog.vue` and `components/calendar/ClipsSidebar.vue` were copied verbatim into a harness (`work/harness/brag/patched/`). The only change is a small block at the end of each `<script setup>`. It sets the component's own refs (view mode, selected day, drag-over day, platforms, accounts, times, caption, busy flag) from a frame-indexed timeline. Templates, styles and helper logic are the project's own. All child components (`PublishDialogShell`, `PublishPlatformPicker`, `PublishPlatformRow`, `PublishAccountSelect`, `PublishCaptionField`, `PublishContextPicker`, `CustomTimePicker`, `Switch`, `Badge`, `PlatformLogo`, `Modal`, `PageLayout`, `SegmentedControl`) render unmodified, with the project's `style.css` and Tailwind v4 theme.
- **Mirrored, not imported:** the toasts copy `components/Toast.vue`'s markup and classes. The real component uses radix timers, which can't be driven frame by frame. The app frame copies `layouts/DashboardLayout.vue`'s inset panel (`dashboard-panel`, `--panel-inset`). The left navigation sidebar is not shown.
- **Harness-only visual changes:** CSS animations and transitions are disabled so that each frame is a pure function of time. The dialog's enter/exit, the camera, the cursor and the click ripples are timeline motion added on top. The dialog overlay's 2 px backdrop blur is turned off because it ghosted under the camera transform. The overlay tint is unchanged.
- **Clock:** the browser clock is fixed at **Mon 7 Dec 2026, 2:05 PM America/Los_Angeles**. The dialog's real default time is therefore 3:15 PM (now + 1 h, rounded up to 15 min). Thursday 10 Dec passes both the client and server 5-minute rule.

## Isolation and fixture provenance (no real posts, no real jobs)

Every network-touching module was replaced at build time with a mock (`work/harness/vite.brag.config.ts`, `work/harness/brag/mocks/`). **No request reached the Clippster API, PostForMe, Tokend or R2.** `schedulePost` returns a fixture id. Every `publishTo*` and `publishPost` mock throws. Nothing was written to any database.

| Fixture | Value | Provenance |
|---|---|---|
| Clip | "Octane wins with one gun", 0:18, 16:9 | Real finished clip `Desktop/Clips/Posted/octane_wins_with_one_gun_16-9_1.mp4`, transcoded to 720p, audio removed, on-stream chat overlay blurred |
| Other sidebar rows | 4 more real finished clips (names from their filenames, thumbnails from their 1 s frame) | `Desktop/Clips/Posted/` |
| Project label | "Apex stream VODs" | Fictional |
| Organization / creator profile / editor | Clippster Demo Org (id 42) / Clippster Demo / Demo Editor | Fictional demo stand-ins |
| Connected accounts | `@clippster_demo` on instagram (101), x (102), tiktok (103), youtube (104); `provider: post_for_me`, active | Fictional demo accounts |
| State A (before) | One YouTube post, **published**, Thu 3 Dec 3:00 PM | Fixture |
| State B1 (right after Schedule) | Three posts with status **pending** | Matches `PostSubmission.schedule_changeset` (`put_change(:status, "pending")`) |
| State B2 (after background upload) | Same three posts, status **scheduled**, Thu 10 Dec 12:00 PM / 5:30 PM / 7:00 PM | Matches `update_media` setting `status: "scheduled"` |

## Scene → source

| Time | What's on screen | Source |
|---|---|---|
| 0.0–3.0 | Real clip; it lands on its Built clips row (thumbnail, 0:18, 16:9 badge, org badge, "Today") | `ClipsSidebar.vue` template L1–113; aspect ratio from filename `extractAspectRatioFromPath` L421; relative dates `formatDate` |
| 3.0–5.0 | Mouse drag with the sidebar's own ghost (Teleport, 120 px card). Hovered **future** days get `bg-brand-soft` + 2 px brand inset; past days don't | `ClipsSidebar.vue` "Drag ghost" L114; `ContentCalendar.vue` `handleSidebarDragMove` (`!isPastCalendarDay`) L683, cell classes L952 |
| 5.0 | Drop opens **Schedule clip** for that date (past dates would toast "Cannot schedule posts for past dates") | `ContentCalendar.vue` `handleSidebarDragEnd` L692, `openScheduleDialog` L725; drag passes the build's file path as `mediaUrl` (`ClipsSidebar.vue` L282) |
| 5.0–7.0 | Media summary, "Post for: Organization", "Posting as Clippster Demo", "Thursday, December 10, 2026", platform tiles Instagram / X (Twitter) / TikTok / YouTube. **Tokend is hidden** | `ScheduleClipDialog.vue` template; `allPlatforms` L183; `availablePlatforms` L192 shows Tokend only if `fetchTokendCapabilities().schedule` and `canAccessTokend(user)` (both false in the demo); `PublishContextPicker.vue` L86 |
| 7.0–9.0 | "Same time for all platforms" appears once >1 platform is picked; Accounts rows show `@clippster_demo` under "Clippster Demo Org accounts" | template L56–62, L95–113; `PublishAccountSelect.vue` L70. The dropdown opening is elided; only the chosen value is shown |
| 9.4–10.9 | Caption typed once, shared by every selected platform; counter 63 / 2,200 (limit drops to 280 only if X is selected) | `PublishCaptionField.vue` L48; `maxCaptionLength` L257; `handleSchedule` sends the same `caption` per platform L495–560 |
| 11.5–12.6 | Same-time mode, default **03:15 PM** | `initializeDefaultTime` L700 |
| 12.6–14.1 | Switch off → "Platform settings" rows (time + account). Each row is seeded with the global time, then set to 12:00 PM / 05:30 PM / 07:00 PM | template L78–93; `watch(selectedPlatforms)` L712; `CustomTimePicker.vue` |
| (rule) | "Each one at least 5 minutes ahead": `isValidTime` blocks Schedule until every time is ≥ now + 5 min. The server re-checks | `isValidTime` L348, `canSchedule` L362, error text L70; `server/lib/clippster_server/social/post_submission.ex` `validate_scheduled_at` |
| 14.9–15.5 | **Schedule (3)** → **Scheduling…** (busy, fields disabled) | `PublishDialogShell.vue` submit/busy labels; template L1–16 |
| 15.5–17.0 | Dialog closes; toast "Successfully scheduled 3 posts"; calendar reloads; three platform-coloured chips on Dec 10 (caption cut at 40 chars); toolbar "3 upcoming" | `handleSchedule` toast L575, `emit('scheduled')` → `handleScheduled` L760; event title `substring(0, 40)` L159; dot colours L1234ff |
| 16.9 | Toast "Upload complete - posts ready to publish" | `startBackgroundUpload` L615 → `updateScheduledPostMedia` L661 → toast L669 |
| 17.8–20.2 | Day panel, Thursday December 10: three "Scheduled post" cards, time, thumbnail, platform, **Scheduled** badge (brand, clock icon), context line, Cancel / Delete | `ContentCalendar.vue` Day detail L1047ff; `getStatusBadgeVariant` L372 (`scheduled` → brand); status icon `Clock` |
| 20.2–21.9 | Thursday December 3: earlier post with **Published** badge (success, check icon) and no Cancel / Delete | same; Cancel / Delete hidden when `status === 'published'` |
| 22.1–25.0 | Week view "Dec 6 – 12, 2026": chips with platform logo, caption and time (12:00 PM, 5:30 PM, 7:00 PM) | `ContentCalendar.vue` Week view L985ff |

## Server path the film stands for (traced, not executed)

`POST /social/schedule` → `SchedulingController.schedule` (paid tier required; org membership + `scheduling_enabled`) → `SchedulingAccountValidator.validate` (account owner, `is_active`, **`account.platform == params["platform"]`**, provider `post_for_me` | `tokend`) → `Social.schedule_post` → status `pending` (or `awaiting_approval` if the org requires clip approval). The client then uploads the media to R2 → `PATCH /social/scheduled/update-media` → status `scheduled`. `ScheduledPostWorker` polls every minute for `status == "scheduled" and scheduled_at <= now`, locks the post (`publishing`) and publishes it through PostForMe → `published` or `failed`.

## Why these platforms

- **Shown: Instagram, TikTok, YouTube.** Org accounts on these platforms go through the full validated path above.
- **Not shown as a destination: X.** Its tile exists, but `ScheduleClipDialog` (and `TwitterPublishDialog` L186) send `platform: "twitter"`. Social-account changesets normalize the stored platform to `"x"` (`ProviderMode` `@platform_aliases`), and `SchedulingAccountValidator.validate_common` compares the two strictly. A normalized X account will most likely be rejected with *"Platform does not match the selected social account"*. Not verified against a live server — worth a test.
- **Not shown: Tokend.** It's gated by capability and access checks.
- **Immediate posting is not in the film.** `immediate: true` on the same endpoint and the per-platform dialogs (`InstagramPublishDialog`, `TiktokPublishDialog`, `YoutubePublishDialog`, `TwitterPublishDialog`, `QuickPublishWizard`) form a separate branch. It wasn't verified in a demo environment, so it's left out.

## Honest-depiction notes

- Right after Schedule, the real calendar reloads while the posts are still **pending**. It does not reload again when the upload finishes. Scenes 6–7 show fixture state B2, i.e. the calendar after a later reload. The pending → scheduled flip isn't animated in place.
- If the background upload fails, the toast reads "Upload failed - scheduled post may not publish" and the post stays `pending`. The worker only picks up `scheduled` posts.
- The film shows no analytics, recommended times or reach claims.

## Checks run

- Stills reviewed at every scene and at each transition boundary (2.4–3.05, 5.0–5.45, 15.4–15.7, 17.9–18.55, 21.9–22.45). A muddy dialog/calendar crossfade at 15.5 was fixed (dialog exits in 0.1 s before the camera moves). Ghosting from the backdrop blur was removed.
- Text holds: each caption line stays fully visible for at least 0.3 s per word.
- Encoded file: 750 video frames counted by `ffprobe -count_frames`, 25.000 s, full decode with no errors, audio 25.0 s, about −15 LUFS, −1 dBTP. Frame 0 is the poster frame (14.43 s), replaced in place.
- Soundtrack: synthesized from scratch (`work/music.py`) on one 120 BPM grid. UI ticks are quantized to 16ths. The toast chime uses the app's own two tones (880 Hz + 1174.66 Hz from `composables/useToast.ts`).
- Tools: Chrome headless via `playwright-core` (npm), Vite 6 + the project's own pinned versions of vue, reka-ui, lucide-vue-next and tailwindcss, plus ffmpeg. Everything was installed in an isolated copy of `client/` in the cloud workspace. Nothing was added to the project.
