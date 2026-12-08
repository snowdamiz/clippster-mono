# Scene-to-source evidence

All paths are relative to `clippster-mono/client/src` unless noted. I read the code on 7 Dec 2026. All data in the film is fictional: Juno Vale, Pixel Harbor, Mara Quill, clip titles, playbook answers and a procedurally drawn stream.

## Where preferences are saved and applied

**Saved clip framing and subtitle defaults (`clip_build_defaults`)**

- **Storage.** The defaults are a JSON column, `creator_profiles.clip_build_defaults`, in local SQLite. `services/database/creator-profiles.ts` adds the column and handles insert and update. The shape is `CreatorClipBuildDefaults` in `types/index.ts`: `targetAspectRatio`, `framingConfig`, `layoutOverlays`, `watermarkMode`, `customWatermarkSettings`, `subtitleDefaults` and the reference image.
- **Editing.** They are edited in `components/ProfileDialog.vue` on the **Clip defaults** tab, which only appears for local `streamer`-scope profiles (`hasClipDefaultsSection`). That tab opens `components/poi/CreatorProfileFramingEditor.vue`.
- **Saving takes two steps.** **Save defaults** only updates the dialog's form (`handleClipDefaultsConfirm`). **Update profile** then persists it through `services/creatorProfileRuntime.ts` → `updateCreatorProfile` → `serializeCreatorClipBuildDefaults`.
- **Applying is opt-in.** `composables/useCreatorClipDefaults.ts` → `seedCreatorClipLayoutOnProject(projectId, creatorProfileId, apply)` does nothing unless `apply` is true. It writes `buildActiveVodPresetFromCreatorDefaults(defaults)`, a JSON deep copy, to `projects.active_vod_preset_config` and links `creator_profile_id`.
- **Callers.** Three flows call the seed function:
  - VOD download: `composables/useDownloads.ts`, with the checkbox in `pages/StreamVods.vue` / `StreamVodsView.vue`.
  - Real-time detection: `composables/useRealtimeClipDetection.ts`, reached from `RealtimeDetectionDialog.vue` via `useCreatorPageLiveMonitoring.ts` and `pages/LiveClip.vue`.
  - Record-when-live: `composables/useLivestreamMonitoring.ts`.
- **What reads the copy.** `ProjectWorkspaceDialog.vue` reads it into `vodPresetConfig`, shows the header badge `${targetAspectRatio} Pre-Edit`, and uses `framingConfig.regions` for the preview. `ClipsTab.vue` and `services/database/clip-detection.ts` (`applyDetectionSubtitleChoiceToClip`) merge `subtitleDefaults` into clips.
- **Other consumers.**
  - `VodPresetEditor.vue` can load profile defaults into a VOD preset.
  - `SubtitleEditorDialog.vue` falls back to them.
  - `services/personalBrandingSync.ts` and `personalCreatorImport.ts` sync and import the field.
  - `ai-video/director/aspect.ts` only imports the list of supported ratios.

**Creator Edit Playbook (`video_playbook`)**

- **Storage.** It is saved on the server creator profile. `ai-video/api.ts` calls `saveCreatorVideoPlaybook` with `PATCH /user/creator-profiles/:id`, and `server/lib/clippster_server/accounts/user_creator_profile.ex` has the field `video_playbook` and validates it.
- **Shape.** `audience`, `editing_style`, `hard_rules` and `captions`, which is `ask`, `yes` or `no`.
- **Editing and applying.** Both happen only in `ai-video/components/CreateAIVideoProjectDialog.vue`. The **Use the Creator Edit Playbook for this project** checkbox is off by default. If the profile has no playbook, or the user clicks **Edit saved creator preferences**, the form appears and is saved on Create. The dialog then emits `playbookEnabled`.
- **Server use.** `server/.../ai/video_agent.ex` loads the `creator-edit-playbook` skill when `session.playbook_enabled` is true, and adds the creator profile (including `video_playbook`) to the session context. `video_planner.ex` adds research tools.
- **Kept separate.** The film shows this as its own beat, after a dip to black, under the eyebrow "AI Video Editor · separate setting". The two settings are not merged.

**Creator branding (watermark, intro, outro, overlays)**

- **Storage.** These are fields on `creator_profiles` (`intro_id`, `outro_id`, `watermark_id`, `watermark_settings`, `layout_overlays`). They're edited on the **Branding** tab of `ProfileDialog.vue` using `creators/AssetSelect.vue`, plus per-ratio and position pickers.
- **Which profile applies.** `composables/useBrandingProfileSelection.ts` → `resolvePersonalStreamerMatchedProfile` uses `projects.creator_profile_id`, and falls back to `getCreatorProfileByProjectId`, which follows the livestream session or the download link.
- **Watermark.** `ProjectWorkspaceDialog.vue` applies the creator watermark only when `!projectHasStoredWatermarkId(project)`. It only does this for personal profiles (`isPersonalWorkspaceBrandingProfile`). New VOD downloads store the creator watermark on the project (`pages/StreamVods.vue` → `useDownloads.ts` → `projects.default_watermark_settings`).
- **Interaction with the layout.** A creator layout's `watermarkMode` of `custom` or `none` overrides the watermark (`ProjectWorkspaceDialog.vue` watcher on `vodPresetConfig`). The profile's clip-defaults editor never changes it, so creator layouts stay on `creator`.
- **Intro and outro.** When the workspace opens, it reads `profile.intro_id` and `profile.outro_id` through `resolveIntroOutroById` and turns them into `creatorDefaultIntro` and `creatorDefaultOutro`, named `profile.name + ' Intro'` / `' Outro'`. These are passed to `ClipBuildSettingsDialog.vue` as `defaultIntro` and `defaultOutro`.
- **Build dialog.** `ClipBuildSettingsView.vue` Add-ons step shows "Personal branding · Applied automatically to personal builds", badges Watermark/Intro/Outro, and **Active** (or **Overridden** when an org or campaign is selected). `builds/IntroOutroSelect.vue` shows the **Creator default** badge.
- **Copied or live.** Branding is **not** copied into the project the way the layout is. Intro and outro come from the profile each time the workspace opens. The watermark is stored on downloaded projects. The film's branding caption therefore makes no claim about keeping a copy.

## Does it affect new work only?

Yes, as far as the code shows. Seeding runs only at project creation, and it writes a **copy** of the defaults. Later edits to the profile do not rewrite `active_vod_preset_config` on existing projects, and the workspace comment says that "an active VOD pre-edit is an explicit project snapshot". The film therefore says "The project keeps its own copy." It does not make a broader claim about every existing project, for one reason. `ProjectWorkspaceDialog.vue` falls back to the **live** profile `subtitleDefaults` for the subtitle editor's defaults when a project is linked to a creator but has no snapshot.

## Branding: what applies where (verified)

| Setting on the creator profile | Workspace clip builds for a personal creator | Video Editor (Branding panel, after selecting the profile) | Org / campaign builds |
|---|---|---|---|
| Watermark image, position, opacity, size **per ratio** (`watermark_settings`) | ✅ The workspace preview and each ratio's build use that ratio's settings (`VideoPlayer.vue` perRatioSettings; `useClipBuildPipeline.ts` per-ratio watermark). A ratio left disabled gets no watermark. | ✅ `useBrandingConfig.ts` | ✅ |
| Default intro / outro (`intro_id`, `outro_id`) | ✅ Pre-selected as "Creator default" (`ProjectWorkspaceDialog.vue` → `ClipBuildSettingsDialog` `defaultIntro`/`defaultOutro`) | ✅ | ✅ |
| Intro / outro **per ratio** (`intro_ratio_settings`, `outro_ratio_settings`) | ❌ Not applied. `ClipsTab.vue` comment: "Per-ratio intro/outro from profile JSON — org/campaign targets only (not personal builds)." | ✅ `getActiveIntro/Outro(ratio)` | ✅ |
| Layout overlays (`layout_overlays`) | ❌ Personal builds only use overlays from the project's VOD preset; profile overlays are used for `activeBrandingType === 'org'` | ✅ | ✅ |

The film therefore shows per-ratio **watermarks** in full. It does not show the per-ratio intro/outro picker or overlays as part of the clip-building path.

**When branding applies:** the workspace resolves the personal creator profile linked to the project when it opens (`resolvePersonalStreamerMatchedProfile`). It applies the watermark only if the project has no watermark stored, and new VOD downloads store the creator's watermark. Intro and outro are read from the profile each time. Org or campaign builds override personal branding, and the build dialog then shows "Overridden".

## Scene map (v3)

| Scene | On screen | Source |
|---|---|---|
| 1 · 0–3s | Creator profiles, Juno card, ⋯ → Edit profile | `CreatorProfilesView.vue`, `creators/CreatorCard.vue` |
| 2 · 3–6.5s | Branding tab: Intro, Outro, Watermark, Layout overlays | `ProfileDialog.vue` Branding section, `creators/AssetSelect.vue` |
| 3 · 6.5–12s | Watermark position: RatioTabs with configured dots, Enabled switch, watermark select + Full-frame, checkerboard preview with rule-of-thirds and ratio label, corner resize handles, position presets, Opacity range, Save | `WatermarkPositionPicker.vue` (presets 12/88 × 8/92, preview sizes, `watermarkStyle` = centre at x/y and width = scale %), `RatioTabs.vue`, `RangeField.vue` |
| 4 · 12–17s | "Position configured for 3 aspect ratio(s)"; Clip defaults "2 regions · subtitles: pop"; Update profile | `ProfileDialog.vue` (`getConfiguredRatiosCount`, `clipDefaultsSummary`), `creatorProfileRuntime.ts` |
| 5 · 17–21.5s | Real-time clip detection, **Use creator layout** unticked → ticked, toast | `RealtimeDetectionDialog.vue`, `useCreatorPageLiveMonitoring.ts` |
| 6 · 21.5–26s | Auto Clip project, **9:16 Pre-Edit** badge, 9:16 preview with regions, subtitles and the 9:16 watermark | `ProjectWorkspaceHeader.vue`, `ProjectWorkspaceDialog.vue`, `VideoPlayer.vue` |
| 7 · 26–32s | Clip actions → Build clip; Export configuration Platforms tiles (16:9 "Original", YouTube · Twitch / 9:16 TikTok · Reels …); cut to Add-ons: Personal branding Active, Intro/Outro Creator default, Total 0:33, "Build 2 videos" | `ClipsTabView.vue`, `ClipBuildSettingsView.vue`, `lib/sharedViewPresentation.ts` (ratio tiles), `useClipBuildNavigation.ts`, `builds/IntroOutroSelect.vue` |
| 8 · 32–38s | Built Clips page, "Today 4", BuildCard tiles: portrait builds letterboxed on black, duration badge, meta with ratio | `pages/Clips.vue`, `BuildCard.vue`, `ui/media-tile/MediaTile.vue` |
| 9 · 38–41s | Logo + "Set it once. Every clip looks like Juno." | `client/public/logo.svg` |

Film devices that are not app UI: a cut from Platforms straight to Add-ons (skipping Framing and Export); Built Clips thumbnails drawn from the clip itself (the real thumbnail frame may differ); a cut (dip) between choosing **Build clip** and the Add-ons step, which skips the Platforms, Framing and Export steps; the caption band, the cursor and click ripples, camera zooms, a highlight glow on the field being discussed, the "Juno Vale · Clip defaults" chip that flies onto the Pre-Edit badge, and dips to black.

## Simplifications

- **Clip list.** The clip list in scene 5 is a simplified panel, not a copy of the full `ClipsTab.vue`.
- **Region drawing.** The region-drawing motion is illustrative: the user clicks Add region, then the region grows to size.
- **Fictional branding assets.** The asset names ("Juno neon intro", "JV logo" / the drawn "JV junovale" watermark), the drawn JV watermark and the 0:04/0:03 durations are made up.
- **Toast and card state.** The toast text is quoted verbatim from the source. After auto detect is enabled, the card's Auto button shows the AI tint that persistent auto-detect gives it.
- **Picker preview size.** The 9:16 preview in the watermark picker is drawn 178 px wide instead of 200 px so the dialog fits the window.
- **Rendering.** Markup copies component class lists from the source. It is compiled with the project's own `style.css`, `theme.css`, `tailwind-theme.css` and `propertyPanel.css` (Tailwind 4.1.16, fetched with npm into a scratch folder). The Vue components were not mounted.
