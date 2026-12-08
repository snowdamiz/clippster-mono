# Clippster flagship film: storyboard and feature inventory

**Skill:** `/brag-lite` is not installed on this machine and is not in latent-spaces/brag; the film follows `/brag-slim` (cloned from github.com/latent-spaces/brag), with the brief's 60 s duration instead of the skill's ~20 s default.

**Story:** from creating content to getting it out into the world.
**Format:** 1920×1080, 30 fps, 60.0 s (1,800 frames), H.264 High + AAC 192 kb/s. Original synthesized score, 120 BPM, A minor; every chapter boundary falls on the beat grid (6.0, 12.0, 19.5, 27.5, 35.0, 42.5, 50.0, 57.0 s).
**Look:** the app's own pixels in a framed viewport. The palette is canvas `#0a0c10` and brand `#38bdf8` from `client/src/styles/theme.css`, the type is Inter, and the wordmark is `client/public/logo.svg`. Each chapter has the same caption band: chapter label, one short caption, and a "Demo · …" project tag.

## Demo projects (named on screen in each chapter)

| Tag | Used for | Why separate |
|---|---|---|
| **nova_plays** (account "Demo Clipper") | Live stream → custom prompt → detection → Projects → framing/subtitles → build → calendar → scheduled TikTok post; also the campaign brief | One continuous fixture identity, captured fresh for this film |
| **Stream Planning 101** | Recording studio | Studio recordings are a different starting point; no handoff to the nova_plays clip exists |
| **Final round** (editor) | Transcript-driven cut in the video editor | Separate editor project |
| **Season 3 teaser** | AI video workspace (nova_plays-branded, separate project) | The AI video creator has its own projects |
| **Emberfox / Mount Cinder** | AI image creation; Editable thumbnail plus Image Editor | Separate image projects |
| **Fictional clippers** (Nova Reyes, Mira Vale…) | Directory and public portfolio | Profiles of other people |

The film never implies a handoff between these projects. For example, the cover/thumbnail is **not** shown attached to the scheduled post; see the evidence file.

## Timed storyboard (see `storyboard.jpg`)

| # | Time (s) | Picture | Caption |
|---|---|---|---|
| Hook | 0.0–3.0 | 9:16 build of "1v3 Clutch on 2 HP" playing in a phone frame, beside its real calendar day-panel card (Scheduled · 6:30 PM · TikTok) | One live moment. Clipped, framed and **scheduled.** |
| Reveal | 3.0–6.0 | Clippster wordmark | From creating content to getting it **out into the world.** |
| 01 Create | 6.0–9.3 | Recording studio: Screen + camera PiP, overlay template, cursor → **Start recording**, then the recording state | Record screen and camera in the Studio. |
| | 9.3–12.0 | Live Streams: tracked Kick channel nova_plays, cursor → **Auto** | Or track a live stream. |
| 02 Find | 12.0–14.8 | Real-time clip detection dialog: prompt menu opens, saved prompt **Big reactions** selected, Use creator layout, **Enable auto detect** | Choose your own **detection prompt**. |
| | 14.8–17.4 | Detecting badge plus a "TIME COMPRESSED +38:12" card, then the activity log entry, then the clip row in the Auto Clip project (Run 1 · Big reactions) | Clips land in Projects. **Not built yet.** |
| | 17.4–19.5 | DVR **Create clip**: range from the last 3:00 (separate DVR capture) | Or clip it **from the DVR.** |
| 03 Shape | 19.5–22.9 | Export configuration → 9:16 → Framing **Manual** → Manual framing editor: Facecam region, then Gameplay region, with source and output panels | Frame it **by hand**: facecam on top, gameplay below. |
| | 22.9–24.4 | Subtitles tab with karaoke preview from transcript words | Subtitles from the transcript. |
| | 24.4–27.5 | Editor transcript panel: words selected → Delete → confirm → timeline ripple-cut (6.3 s → 4.2 s take) | Delete words. **The video cuts with them.** |
| 04 AI video | 27.5–28.9 | Brief typed in AI chat | Describe the video. |
| | 28.9–31.0 | Scene plan card (designed scenes vs your footage), **Build this video · 10 credits** | Review the **scene plan** first. |
| | 31.0–33.4 | Build progress (chip: "Sped up"), then the built composition on the timeline | Build it, then **edit any scene.** |
| | 33.4–35.0 | Properties panel: scene text edited directly | Edit a scene yourself. |
| 05 Visual package | 35.0–36.5 | AI image: brief → "Creating your image… usually takes 1–3 minutes" → variants (chip: "Sample artwork") | Artwork from a chat brief. |
| | 36.5–38.9 | New project dialog: Thumbnail → **Editable** (vs Quick), then the results: background plate and separate text layers | Editable thumbnails keep **live text layers.** |
| | 38.9–42.5 | Image Editor: hook layer selected, rewritten "12 HOURS UP" → "I MADE IT!", restyled | Select the hook text. **Rewrite it.** |
| 06 Publish | 42.5–44.4 | Built clip (Completed), then Calendar: drag the build from Built clips onto Wed Dec 9 | Drag it onto a day. |
| | 44.4–47.4 | Schedule clip dialog: TikTok, account @clippster.demo, 6:30 PM, caption → **Schedule (1)** | Pick the platform and account. |
| | 47.4–50.0 | Toast, then the day panel: **Scheduled** badge; header "1 upcoming · 0 published" | Scheduled for 6:30 PM. **Not published yet.** |
| 07 Ecosystem | 50.0–53.2 | Campaigns grid → campaign brief (member) → **Submit clip** with URL → "Detected: TikTok". Money fields blurred. | Join campaigns and **submit your posted clips.** |
| | 53.2–54.6 | Clipper directory filtered (Gaming · TikTok · Available) | Find clippers in the directory. |
| | 54.6–57.0 | In-app public profile → the same profile in an ordinary browser (signed out) | Share your **public portfolio** link. |
| Close | 57.0–60.0 | Built clip, editable thumbnail, public portfolio and scheduled-post card, with the wordmark | Record, clip, edit, design and schedule, **in one app.** |

Every caption stays fully visible for at least 0.3 s per word; the compositor checks this and warns.

## Feature inventory

| Area | Real entry point | Implemented action | Resulting visible state | Source | Prerequisites / limits |
|---|---|---|---|---|---|
| Recording studio | `/studio/record` → New recording → `/studio/record/session` | Choose mode/ratio, screen share, camera, mic; mixer sliders; overlay template; Start/Stop → save dialog | Recording saved to the library as a project | `pages/StudioRecord.vue`, `StudioRecordingSession.vue`, `composables/studio/useStudioCanvasRecorder.ts` (`studio_save_recording`) | The canvas recorder is the only path used. Findings from the earlier studio film: duration 0 for WebM, and the Windows mic path (see evidence) |
| Live streams | `/live-clip` (sidebar Live Streams) | Track a channel; **Auto** opens `RealtimeDetectionDialog` | Detecting badge, activity log | `pages/LiveClip.vue`, `components/RealtimeDetectionDialog.vue`, `composables/useRealtimeClipDetection.ts` | 1 credit/min; auto run capped at 60 min; 30 s transcript window per tick |
| Custom prompts | `/prompts`; chosen in the detect dialogs | Saved prompt's `id` and `content` go out with the request | Prompt name on detected clips | `pages/Prompts.vue`; dialog emits `{promptId, promptContent, useCreatorLayout}` (captured: `p_reactions`) | Creator tier route |
| DVR / manual clip | Live viewer → Clip | Range from the buffered last 3:00 → Create clip | Manual clip saved | `components/LivestreamClipSelector.vue`, `useLivestreamViewer.ts` | Buffer only since Watch/Auto DVR started |
| Projects and clips | `/projects` → Auto Clip project → Clips tab | Review, then ⋮ → Build clip | Export configuration (Platforms · Framing · Export · Add-ons) | `pages/Projects.vue`, `ClipsTabView.vue`, `ClipBuildSettingsView.vue` | A detected clip is not built; building runs `build_clip_from_segments` locally |
| Manual framing / subtitles | Build → Framing → Manual → 9:16 | Place source regions into the output; Subtitles tab | Regions configured | `components/poi/ManualPOIEditor.vue`, `FramingModeSelect.vue` | Manual ≠ Auto (Auto follows faces on device) |
| Transcript cut | `/video-editor` → project → `/editor` transcript panel | Select words → Delete → confirm | Words and their interval ripple-deleted from the timeline | `editor/lib/commands/transcript/delete-transcript-words.ts` (uses `RippleDeleteTimeRangeCommand`) | Removing text never regenerates speech. A local, uncommitted fix shifts later word timestamps (see evidence) |
| AI video | `/ai-video` → project → `/ai-video/session` | Brief → plan → **Build this video · 10 credits** → edit scenes in Properties | Composition on a timeline; export | `pages/AIVideoCreator.vue`, `AIVideoSession.vue`, `ai-video/useAIVideoProject.ts`, `VideoChatPanel.vue` | Feature-gated (`canAccessAIVideo`); build is a separate paid step and takes minutes |
| AI image | `/ai-image` → Image project | Chat brief → generated variants | Variants and revisions | `pages/AIImageGenerator.vue`, `AIImageCreatorSession.vue` | Gated by `canAccessImageEditor`; 4 credits; takes 1–3 min |
| Thumbnails | New project → Thumbnail → **Editable** or **Quick** | Editable: text-free plate plus live text layers → Open in Image Editor. Quick: flat image with baked text | Plate and recipe layers | `components/ai-image/CreateAIImageProjectDialog.vue`, `pages/AIThumbnailGenerator.vue` | Quick output has no live layers |
| Image Editor | `/design-studio/edit` | Select a text layer, edit content and style; export | Edited layer, PNG export | `pages/ImageEditor.vue`, `editor/` | Gated by `canAccessImageEditor` |
| Scheduling | `/calendar` → drag from Built clips | `ScheduleClipDialog`: platforms, accounts, time, caption → `schedulePost` | Calendar entry with **Scheduled** badge | `pages/ContentCalendar.vue`, `components/calendar/ScheduleClipDialog.vue`, `services/schedulingApi.ts` | Publishing happens later on the server; Scheduled and Published are separate statuses |
| Publish now | Clip ⋮ → Publish now / QuickPublish | Immediate post to connected accounts | Published state | `components/publish/`, `QuickPublishWizard.vue` | Not shown (no isolated publishing test; see omissions) |
| Campaigns | `/campaigns` | Open brief → Join/Apply → **Submit clip** (URL; platform detected) | Submission | `pages/CampaignsPage.vue`, `components/campaigns/CampaignDetailDialog.vue`, `services/campaignApi.ts` | `canAccessCampaigns` flag; creator tier |
| Directory | `/clippers` | Filter by specialty, platform, availability | Matching clipper cards | `pages/ClipperDirectoryPage.vue` | Signed-in route in the app |
| Public portfolio | `/clippers/:slug` in app; `clippster.app/clippers/:slug` on the web | Share link; view and play clips signed out | Public profile | `landing/src/pages/ClipperPublicProfilePage.tsx` | Endorse and Contact need an org owner or a linked social |

### Supporting features shown in passing
Creator layout toggle (creator defaults) in the detect dialog, the saved custom prompt, the overlay template in the studio, and the Built clips sidebar in the calendar.

### Omitted (verified to exist, left out for legibility)
Creator profiles and defaults screen, AI video playbooks, Audio Library, Image Library, Quick-thumbnail result frame, Image Editor retouch tools (Magic Eraser, Clone Stamp), leaderboard, org hiring screens, Publish-now flow, VOD download, export formats dialog, three framing treatments, Messages. Earlier per-feature films in `brag-output-2026-12-07-*` cover each of them.
