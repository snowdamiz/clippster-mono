# Scene-to-source evidence: "One moment. Three ways to present it."

Repository: `clippster-mono` (read-only; the working copy in the user's folder was not modified except for the new `brag-output-2026-12-07-three-treatments/` folder). All fixture and harness code lived in a separate copy in the cloud workspace.

## 1. What is real, what is fixture, what was not run

| Layer | Status |
|---|---|
| Editor UI in scenes 2a/3a/4a | **Real component, real events.** `client/src/components/poi/ManualPOIEditor.vue` (with `POISourcePanel`, `POITargetPanel`, `POIRegion`, `POISegmentTimeline`, `SubtitlePropertiesPanel`, `ClipTextBoxPropertiesPanel`) is mounted through the web workspace's own Vite aliases (`apps/web/vite.config.ts`) and driven by Playwright with real mouse and keyboard events. The screenshots in the film are frames from those runs, not mockups. |
| Harness props | **Fixture.** `Harness.vue` passes the props that `ClipBuildSettingsDialog.vue` passes (target 9:16, source 16:9, clip 2→8 s, clip-relative transcript, `clip-id`, no project so the AI B-roll cell is hidden). |
| Clip row persistence | **Fixture.** `@/services/workspaceRuntime` is aliased to `fixtureWorkspaceRuntime.ts`, an in-memory store, so `persistClipTextToDb()` completes. The real web module saves through the media service, and desktop uses SQLite. |
| Rendering of the three builds | **Real export code.** `apps/web/server/media.ts → renderClip()` runs, which uses `rasterOverlays.ts` (`renderSubtitleRaster`, "uses the desktop rasterizer") and `drawClipText` from `packages/clip-export/src/textRaster.ts`, then `buildClipExportPlan` (`buildFramingFilter.ts`) and FFmpeg 6.1. This is the web workspace's build path. |
| Desktop Tauri builder (`build_clip_from_segments` → `src-tauri/src/clips/video_processor.rs::build_multi_region_clip`, `subtitle.rs`, `text_renderer.rs`) | **Not run** (Windows desktop app, no Tauri runtime here). It takes the same `ManualFramingConfigs`, `subtitleOverrides` and clip text box inputs, but desktop pixel output is **unverified**. |
| Source video, voice, transcript | **Fictional fixture:** canvas-drawn streamer and game, Kokoro TTS voice, and word timings allocated per phrase. They are not Whisper output. |

## 2. How separate treatments are preserved (verified in code)
- There is no project-duplication or "create versions" feature in this flow, and the film does not show one.
- **Desktop:** ClipsTab → **Build** → `ClipBuildSettingsDialog` → Manual framing (`ManualPOIEditor`) → **Apply configuration** → build. `useClipBuildPipeline.ts` / `ClipsTab.onBuildConfirm` call `createClipBuild()` (`services/database/clip-build.ts:372`), which inserts a new `clip_builds` row with `build_number = MAX+1`. Each build gets its own output file.
- `clip_builds` stores aspect ratios, quality, format and branding, but **not** the framing or subtitle config. The framing config lives in dialog state (`manualFramingConfigs[ratio]`). Subtitle overrides are written to the clip's `subtitle_settings.perRatioConfigs['9:16']`, and the text box to `clips.clip_text_overlay`, so the most recent configuration wins. The three treatments therefore exist as **three sequential builds of one clip (Build #1, #2, #3)**, configured before each build. The rendered MP4s are what preserve them.
- **Web workspace:** a clip holds one `framingConfig`/`textBox`/`subtitleSettings`, and changing settings invalidates the build. Here the treatments would be separate builds downloaded in turn, or three clips over the same segment.
- The order matters for the text box: it lives on the clip row, so it is enabled only for build C. A and B were built without it.

## 3. Treatment configurations (emitted by the component, `evidence/{A,B,C}.json`)
| | `ManualFramingConfig` (from `@confirm`) | Subtitles (last `subtitleSettingsChange` + `subtitlePositionChange`) | Clip text box (`clipTextOverlayChange`) |
|---|---|---|---|
| A | region 1 source {x .0350, y .0411, w .2725, h .8600} → output {0,0,1,1} | animation `none`, 40 px, 700, position default → `{x:50,y:85}` (`ensureSubtitlePositionOverrideForRatio`) | — |
| B | region 1 source {x .0025, y .1922, w .3375, h .5356} → output {0,0,1,.5}; region 2 source {x .4675, y .0278, w .3950, h .6200} → output {0,.5,1,.5} (**Stack**) | `karaoke`, highlight `#0ea5e9` (App Cyan), 48 px, dragged to `{x:50,y:50}` | — |
| C | `regions: []`, `sourceFrameMode: use16x9`, `blurEnabled: true`, `blurAmount: 18` | `single-word`, `multiColorEnabled: true` (default palette), 76 px, 900, dragged to `{x:50,y:78.16}` | "No brakes. She called the inside line.", size 54, width 72 %, 0–6 s, `perRatioConfigs['9:16'].position {50,20}` |

These configs are mapped into the export the way `ClipBuildSettingsDialog.vue` maps them: `onSubtitleSettingsChange` (line 1071) builds the per-ratio override, `onSubtitlePositionChange` (1006) adds the position, and the default position is `{50,85,80}` (785). See `renderTreatments.ts` and `export-input-{A,B,C}.json`.

## 4. Scene → source map
| Scene (frames) | Shows | Source of the pixels | Code it demonstrates |
|---|---|---|---|
| 1 Hook (0–89) | Source moment, clip 0–3 s, with audio | `fixture-source.mp4` frames 60–149; audio source 2.0–5.0 s | — |
| 2a A config (90–179) | Recording `rec/A` frames 0–254 (up to the Apply mouse-down), time-remapped about 3×, with an animated camera and a drawn cursor at the recorded pointer positions | `ManualPOIEditor.vue` (`Add region`, `Toggle aspect ratio lock`, `POIRegion` corner resize in source/target, `Edit` → `SubtitlePropertiesPanel` **None**, Size slider, **Bold**, Done, **Apply configuration**) | `POISourcePanel.addRegion`, `POIRegion.onResize` (unlocked branch), `ManualPOIEditor.confirmConfig` |
| 2b A output (180–269) | `treatment-A-subject-first.mp4` frames 72–161 (clip 2.4–5.4 s) and audio | `renderClip()` | `buildFramingFilterGraph` (crop → scale 1080×1920), subtitle raster (`none`) |
| 3a B config (270–359) | `rec/B` | `Add region` ×2, unlock, crops, `Stack regions vertically` (`POITargetPanel.autoArrangeVertical`), **Karaoke**, **App Cyan**, Subtitles tab, drag subtitle box (`startDragSubtitles`) | |
| 3b B output (360–449) | build B frames 72–161 | `renderClip()` | 2 crops → overlays at y 0 / 960; karaoke raster at y = 50 % |
| 4a C config (450–554) | `rec/C` | **Use 16:9** checkbox, **Blur** dropdown → 18, **Add text** → `ClipTextBoxPropertiesPanel` textarea, Size 54, Done, Text box tab + drag pill (`startDragClipText`), **Single Word**, Multi-color toggle, Size 76, **Black**, drag subtitles | |
| 4b C output (555–644) | build C frames 72–161 | `renderClip()` | `manualSourceRect` sharp 16:9 layer over the `gblur` fill, text raster overlay, single-word multi-color raster |
| 5 Sync (645–824) | builds A/B/C frames 0–179, all on the same frame index; audio from build A | rendered MP4s | — |
| 6 Brand (825–899) | `client/public/logo.svg`, build frame 179 dimmed behind | repo asset | — |

The matched cuts work because every editor recording was paused by clicking the progress bar at 40 % (clip 2.4 s), and each output segment starts at output frame 72 (2.4 s). The final 12 frames of each UI segment push the camera so that the editor's 9:16 output preview lands exactly on the output frame's rectangle.

## 5. Verification results
- **Final encode:** `brag.mp4` is H.264 1920×1080 at 30 fps with **900 frames** (= 30 s × 30) and AAC 48 kHz, 30.0 s. Frame 0 = poster (frame 790).
- **Builds:** each is 1080×1920, 180 frames, 6.0 s, H.264 + AAC. All three cover source 2.0–8.0 s.
- **Framing accuracy:** PSNR of each build against a bicubic crop/scale of the same source frame, using the emitted coordinates, measured at output frames 10/72/140:
  - A: 27.2 / 27.2 / 27.3 dB. The crop is upscaled 2.06×, so the gap is resampling difference rather than misplacement.
  - B region 1: 29.9 / 29.9 / 30.1 dB.
  - B region 2: 41.9 / 40.0 / 40.0 dB.
  - C sharp 16:9 layer at y 656–1264: 40.1 / 38.8 / 38.1 dB.
- **Timing:** C frame 100 matches source frame 160 at 39.2 dB, against ≤25.6 dB for ±1 frame, so there is no offset. All three builds share one segment and one FFmpeg seek.
- **Sync:** at finale offsets 30/95/160, each of the three cards best matches output frame k with offset 0 (searched ±3).
- **Readability:**
  - Every caption line meant to be read stays settled for at least 0.3 s per word: hook 1.2 s / 1.6 s, recipe lines persist until the end of their output segment, descriptions about 2.8 s, finale title 5.7 s, brand line 2.3 s.
  - Subtitle stills were checked at the size shown in the finale.
  - Transition stills were checked at every cut and mid-transition frame. The matched-cut crossfades use the same left panel on both sides to avoid double exposure.

## 6. Findings worth knowing
1. **The text box preview is smaller than the export (9:16).**
   - `POITargetPanel.clipTextBoxPreviewScale` multiplies the font by `0.65` for ratios ≤ 0.9.
   - The export rasterizers scale by `frameHeight / previewHeight` only: `textRaster.ts drawClipText` here, and `src-tauri/src/clips/text_renderer.rs:110` on desktop (read, not run).
   - Result: in the editor, C's headline wraps to 3 lines, but in the build it wraps to 4 lines and is about 1.54× larger. The film shows both honestly, and the crossfade at frame 555 reveals the difference.
2. **Locked aspect ratio can distort.** With aspect ratio locked (the default), `POISourcePanel.updateRegionSource` sets `output.height = output.width / cropAspect` in normalized units without accounting for the 9:16 canvas. That produces stretched output, which is visible in early recording frames of A. All three treatments unlock the aspect ratio and size the crops to the output aspect: A 0.563, B 1.125 / 1.125. Measured distortion is under 0.5 %.
3. In the web workspace, `ManualPOIEditor.persistClipTextToDb()` throws "This clip is no longer available" if no workspace context is registered, and the text box panel then cannot close. This came up only because the harness mounts the editor standalone.

## 7. Files
`brag.mp4`, `brag.jpg`, `brag-plan.md` (storyboard), `share-copy.txt`, the three builds (`treatment-*.mp4`), `fixture-source.mp4`, and `evidence/` (emitted configs, export inputs, harness, fixture runtime, driver and render scripts).
