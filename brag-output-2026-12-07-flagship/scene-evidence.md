# Scene-to-source evidence: Clippster flagship film

Repo: `clippster-mono` at `a84cc52e` (working tree has one uncommitted change and one untracked file, both in `client/src/editor/lib/commands/transcript/`; see "Transcript cut"). **No production code was modified for this film.** All harness code lives in this folder's `work/`.

## How the pixels were made

| Source | What it is | Real / captured / fixture |
|---|---|---|
| **This film's capture** (`work/states/`, 39 states, 2880×1620) | The liveclip-film harness was re-run in headless Chrome with **real Vue components** from `client/src` (StreamerMonitorCard, RealtimeDetectionDialog, ClipsTabView, ClipBuildSettingsView, ManualPOIEditor, `pages/ContentCalendar.vue`, ScheduleClipDialog). It was extended with the **real `pages/CampaignsPage.vue` + `CampaignDetailDialog.vue`**. Playwright made real clicks, real typing and a real drag. | Real components, fixture services |
| Studio states | `pages/StudioRecordingSession.vue` mounted unmodified (from the studio-record film's capture, `brag-output-2026-12-07-studio-record`) | Real components, fixture media |
| Thumbnail / Image Editor states | `CreateAIImageProjectDialog`, `AIThumbnailGenerator`, `ImageEditor` (from `brag-output-2026-12-07-thumb-modes/work/shots.zip`) | Real components, fixture generation |
| Cropped excerpts | DVR (`dvr-rewind`), transcript cut (`transcript-cut`), AI video (`163522`), AI image (`ai-image`), directory (`clipper-directory`), portfolio (`public-portfolio`) | Real-component captures from earlier films; regions cropped to leave out their captions |
| Motion graphics (not the app) | Phone frame, card shadows, camera moves, cursor and click rings, captions, chapter labels, "Demo · …" tags, the **TIME COMPRESSED** card, "Sped up" and "Sample artwork" chips, "Demo terms hidden" blur patches, reveal and close cards | Decorative |

### Isolation (nothing real was executed)
- Network services were swapped by the harness's Vite plugin (`schedulingApi`, `campaignApi`, `socialAccountsApi`, `clipperProfileApi`, `tokend`, DB modules, `stores/auth`). Tauri IPC was mocked.
- **No detection, generation, build, export, upload, post or campaign submission was run.** The schedule payload was captured from the mock:
  `{"platform":"tiktok","media_url":"C:\\Users\\demo\\…\\1v3_Clutch_on_2_HP_9-16_1.mp4","thumbnail_url":"/media/build_thumb.jpg","caption":"Chat called the round lost. 1v3 on 2 HP. #clutch #gaming","scheduled_at":"2026-12-10T02:30:00.000Z","media_type":"video","clip_id":"clip_1v3_clutch","user_social_account_id":7}` (Wed Dec 9, 6:30 PM Pacific).
- The realtime dialog emitted `{"promptId":"p_reactions","promptContent":"Find moments where the streamer reacts loudly to gameplay.","useCreatorLayout":true}`, which shows the saved prompt's text leaving with the request.
- Campaign mock log: `listActiveCampaigns`, `getCampaign(301)` ×2. `submitClip` was never called; the film stops at the filled form.
- The 9:16 clip in the hook and close is `build_9x16.mp4`, drawn by `gen_media.py` (PIL + ffmpeg) with the same regions and `createDefaultSubtitleSettings()` style. **It is not output of `build_clip_from_segments`.** The Building/Completed states came from fixture flags.

## Scene → source

| Time | Scene | Source of truth | Verified handoff / note |
|---|---|---|---|
| 0–3 | Hook: clip + calendar card | `build_9x16.mp4` (fixture build) and state `34_scheduled_day` (ContentCalendar day panel) | The card's thumbnail is the **build thumbnail** that `ScheduleClipDialog` sends (`thumbnail_url`). A designed cover is not used by scheduling (see Limitations). |
| 6–9.3 | Studio | `StudioRecordingSession.vue`; Start → `useStudioCanvasRecorder` → `studio_save_recording` | Save goes to the Recording library. There is no handoff to the nova_plays project, so it has its own tag. |
| 9.3–12 | Live streams | Mirror of `LiveClip.vue` template with the real `StreamerMonitorCard`; Auto → `startStreamer(…, true)` | Opens `RealtimeDetectionDialog` |
| 12–14.8 | Custom prompt | `RealtimeDetectionDialog.vue` `emit('confirm', {promptId, promptContent, useCreatorLayout})` | Prompt list = the user's saved prompts (`Prompts.vue`) |
| 14.8–15.9 | Detecting + TIME COMPRESSED | Badge and log messages from `useLivestreamMonitoring`; `DETECTION_WINDOW_SECONDS = 30` (`useRealtimeClipDetection.ts:140`) | The +38:12 counter is a motion graphic labeled as compressed time |
| 15.9–17.4 | Detected → Projects | Log message format `LiveClip.vue`; Auto Clip project naming in `useRealtimeClipDetection.ts`; clip row in `ClipsTabView` shows "Run 1 · Big reactions" | Detected clip is a `'detected'` version, **not built**. No link from log to project; the user navigates by sidebar. |
| 17.4–19.5 | DVR clip | `LivestreamClipSelector.vue` ("Select a range from the last 3:00"); nova_plays fixture stream from the dvr-rewind film | Separate manual path |
| 19.5–24.4 | Build config, manual framing, subtitles | `ClipBuildSettingsView.vue`, `FramingModeSelect.vue` ("Manual: Choose source regions and arrange your layout"), `ManualPOIEditor.vue` | Regions are placed by hand. Nothing tracks the subject. |
| 24.4–27.5 | Transcript cut | `TranscriptView.vue` → "Delete transcript words" confirm → `DeleteTranscriptWordsCommand` → `RippleDeleteTimeRangeCommand` | Ripple delete is in the committed code. The transcript-cut film's **uncommitted fix** (shifting later word timestamps after the cut) is in the working tree. The timeline cut shown does not depend on it. |
| 27.5–35 | AI video | `VideoChatPanel.vue` ("Just build it" / "Build this video"), `useAIVideoProject.ts` (`BUILD_PLAN_REQUEST`), Properties panel | Plan first, then a separate paid build that takes minutes. The film tags it "Sped up". The scene edit is a direct Properties edit, not an AI run. AI replies and build are staged fixtures in the source film. |
| 35–36.5 | AI image | `AIImageCreatorSession.vue`; "Creating your image… usually takes 1–3 minutes" | Sample artwork staged by the source film |
| 36.5–38.9 | Editable vs Quick | `CreateAIImageProjectDialog.vue:35,41` ("Text-free plate + live text layers" / "Finished flat thumbnail with baked hook text") | Only Editable is shown with layers. Quick is named in the dialog only. |
| 38.9–42.5 | Image Editor text layer | Image Editor Properties → Content; layer list (Background plate, cta, hook) | Live text layer edited, not regenerated |
| 42.5–50 | Calendar scheduling | `ContentCalendar.vue` sidebar drag → `ScheduleClipDialog` → `schedulePost` (mocked) → toast "Successfully scheduled 1 post" → day panel status **Scheduled** | Header shows "1 upcoming · 0 published"; `ContentCalendar.vue` treats `published` as a separate status (`:274, :293, :374`) |
| 50–53.2 | Campaigns | Real `CampaignsPage.vue` + `CampaignDetailDialog.vue` (approved participation → **Submit clip**; `detectPlatformFromUrl` → "Detected: TikTok") | Payout, min views and budget fields are **blurred** ("Demo terms hidden"). No prices are invented on screen. |
| 53.2–54.6 | Directory | `ClipperDirectoryPage.vue` (clipper-directory film; filtering ported from the server controller) | Fictional clippers |
| 54.6–57 | Public portfolio | In-app `ClipperPublicProfilePage.vue`, then the landing site's `ClipperPublicProfilePage.tsx` in a browser (public-portfolio film) | See signed-out verification |

## Signed-out public portfolio verification
- **Earlier film (2026-12-07):** Claude's built-in browser with no `auth_token`, at `clippster.app/clippers/clippster`: profile rendered and a portfolio clip played from R2 storage.
- **This session:** cookie-less fetches of `api.clippster.app/api/clippers/clippster` (`success: true`, `is_public: true`, 1 portfolio clip) and `…/portfolio-clips/1/presigned-url` (`success: true`, R2 presigned URL, 1 h expiry). The fetch tool served a stored copy from 23:55 UTC. The built-in browser also rendered the live page with profile, clips and Share. Its sign-in state could not be inspected, because reading its local storage was blocked.
- The slug in the film (`mira-vale-demo`) is **fictional**; that URL returns "Profile not found" on production. The film says "Share your public portfolio link" and makes no stronger claim.

## Distinctions kept on screen
Recording ≠ watching/DVR ≠ AI detection ≠ manual clip ≠ build ≠ schedule ≠ publish. Generation and detection are marked as compressed or sped up. Quick and Editable thumbnails are separate options. Creator layout (clip defaults) is a dialog toggle and is never called a playbook. Scheduled is shown with "0 published".

## Limitations and findings
1. **Identities:** the workspaces use separate demo projects, each tagged on screen. Recapturing every workspace under one fixture identity was out of scope for this pass.
2. **Cover not used by scheduling:** a designed cover (`clips.cover_image_path`) is not read by `ContentCalendar`/`ScheduleClipDialog`/`schedulingApi` (earlier finding, re-checked by reading). The closing image shows the thumbnail **next to** the scheduled post, not attached to it.
3. Leftover motion graphics from the source films, kept because they are accurate: "Designed scenes"/"Your footage" labels (AI video timeline) and "Sped up · creation usually takes 1–3 minutes" (AI image).
4. A Quick thumbnail with baked text is named only in the dialog, not shown as a result.
5. Publishing itself was not shown; no isolated publishing test was available.

## Checks run on the encoded file
- `clippster-flagship.mp4`: H.264 High, 1920×1080, 30 fps, **1,800 frames = 60.000 s**, AAC 192 kb/s, faststart, 20.5 MB. Frame 0 is the poster (the closing composition).
- Audio: −15.4 LUFS integrated, −2.3 dBFS peak. Original synthesized score; clicks and whooshes on the same 120 BPM grid; no samples.
- Frames were decoded from the MP4 at 28 settled times and at every chapter and item transition (±0.1 s around 3, 6, 12, 17.4, 19.5, 24.4, 27.5, 35, 36.5, 42.5, 50, 53.2, 57 s). Transitions involving video excerpts dip through the panel colour instead of double-exposing. One overlap was fixed: a blur label sat over the Submit-clip modal.
- Caption reading time is at least 0.3 s per word, enforced in `compose.py`.

## Files
- `clippster-flagship.mp4`, `clippster-flagship-poster.jpg`, `storyboard.jpg`, `storyboard-and-inventory.md`, `share-copy.txt`
- `work/`: `compose.py` (compositor), `music.py` + `cues.json` (score), `capture_states.py` (capture script), `harness/` (film harness incl. `CampaignsScreen.vue`, `campaignFixtures.ts`, `mocks/campaignApi.ts`), `states/` + `states.json`
