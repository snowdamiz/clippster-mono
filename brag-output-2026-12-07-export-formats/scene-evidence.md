# Scene-to-source evidence

Repo: `clippster-mono` at `a84cc52e`, desktop client `client/src`. Line numbers refer to that checkout. No tracked repo file was modified. Everything new is in this output folder.

## How the frames were made

| Layer | What it is | Real or fixture |
|---|---|---|
| UI pixels | Real Vue components from `client/src`, served by Vite with the client's `style.css`, `fonts.css`, theme tokens and lucide icons, rendered in headless Chromium at 1920×1080 CSS px, DPR 3 | **Real components** |
| Page shell | `pages/AIVideoSession.vue` boots through `useAIVideoProject().open()` (API, Tauri, SQLite). Its template was mirrored in `work/harness/film/FilmApp.vue` and the real children were mounted inside: `SessionHeader`, `SessionTitle`, `Badge`, `Button`, `AIVideoSidebar` (→ `VideoChatPanel`, `SourcesPanel`), `ResultStage` (→ `EditTimeline`, `ShotInspector`), `AIVideoExportDialog` (→ `Modal`, `ManualPOIEditor` → `POISourcePanel`, `POITargetPanel`, `POIRegion`, `POISegmentTimeline`, `POIFeatureCell`) | **Mirrored shell, real children** |
| Interactions | Playwright performed every click and mouse drag on those components (`work/scripts/capture_export.py`). Drag frames were captured mid-drag with the button held. The film's cursor replays the recorded coordinates. | **Real interactions** |
| Project object | A fixture object provided through the real `provideProject()`. Its `exportVariants` has the same body as `useAIVideoProject.exportVariants` (`useAIVideoProject.ts:885`): it calls the real `getConfiguredFramingConfigs` and `pairExportVariants` and invokes `build_editor_export_variants`. | **Fixture object, real helpers** |
| Player | `HyperframesPlayer` runs a Hyperframes composition in an iframe. The harness swaps it for `FixturePlayer.vue`, which has the same emits and exposed methods but plays the fixture master. The hook composites the master's frames into the player rect. | **Fixture** |
| Master render | `exportVideo`'s Hyperframes render did not run. The progress ticks are fixture, and the path follows the real naming (`videoDir()` + `slugify(name)`, `useAIVideoProject.ts:866`). The master file is `lantern-street-ep-4.mp4` from `work/scripts/gen_master.py`. | **Fixture** |
| Variant renders | The Tauri command was mocked. The mock returned `<stem>_9x16.mp4` / `<stem>_1x1.mp4`, the names `mod.rs:72` builds. The two files were rendered by `work/scripts/render_variants.py` with ffmpeg, using the exact configs the real dialog sent and the pixel math of `build_multi_region_clip`: floor the crop x/y, `make_even` the crop w/h, `crop → scale … flags=lanczos` (`video_processor.rs:3471`), `out_w = 1080` (`:3152`), crop measured on the source (`crop_from_output_space = false`, `:3296`). **They are not output of the app.** | **Fixture renders** |
| Footage | An original illustrated night-market scene with a fictional host, Juno (`work/scripts/gen_master.py`, PIL drawing). No real people, places or channels. | **Fixture** |
| Codec | The harness Chromium can't decode H.264, so the editor played a VP9 copy of the same master. | Harness-only |
| Font | Inter from `@fontsource/inter`. The app asks for `'Inter'` first in `--font-sans` and falls back to Segoe UI where Inter isn't installed. | Harness-only |

## The payload the real dialog built

Captured from the mocked `build_editor_export_variants` (full JSON in `work/ipc.json`):

```json
{"videoPath":"C:\\Users\\demo\\Videos\\lantern-street-ep-4.mp4","duration":12,"aspectRatios":["9:16","1:1"],
 "quality":"high","frameRate":30,
 "manualFramingConfigs":{
  "9:16":{"mode":"manual","targetAspectRatio":"9:16","sourceAspectRatio":"16:9","regions":[{"label":"Region 1",
          "source":{"x":0.5225,"y":0,"width":0.3175,"height":1},"output":{"x":0,"y":0,"width":1,"height":1},"aspectRatioLocked":false}]},
  "1:1": {"mode":"manual","targetAspectRatio":"1:1","sourceAspectRatio":"16:9","regions":[{"label":"Region 1",
          "source":{"x":0.3975,"y":0,"width":0.5625,"height":1},"output":{"x":0,"y":0,"width":1,"height":1},"aspectRatioLocked":false}]}}}
```

In pixels: 9:16 crops `610×1080 @ (1003, 0)` → `1080×1920`. 1:1 crops `1080×1080 @ (763, 0)` → `1080×1080`.

**Why 0.3175 and not 0.3164:** a stretch-free 9:16 crop is 607.5 px wide. The editor's source canvas is 400 CSS px wide and pointer events land on whole pixels, so a drag moves in 0.0025 steps. 0.3175 is the nearest width a user can reach. Because the region maps the crop straight onto the output rect, the 9:16 file is 0.41% narrower horizontally than vertically (horizontal/vertical scale = 0.9959). That is about 4 px across 1080 and isn't visible.

**Why the aspect lock is off:** with the lock on, a new region keeps a 16:9 crop and `updateRegionSource` recomputes only the output height (`POISourcePanel.vue:843-871`). A full-height portrait or square crop needs the free resize that **Aspect ratio unlocked** gives. The film shows that toggle.

## Scene → source

| Scene | UI shown | Source of truth | Handoff |
|---|---|---|---|
| 1 Result | Header with **Ready**, **Beta** and **Export**; AI chat rail; player; Properties; timeline with 3 shots | `pages/AIVideoSession.vue:1-80` (Export button `:11-19`), `ai-video/components/ResultStage.vue` | `showExport = true` (`AIVideoSession.vue:17`) → `<AIVideoExportDialog v-model>` (`:80`) |
| 2 Export | "Export video", ratios 16:9 (original, disabled), 9:16, 1:1, 4:5 | `AIVideoExportDialog.vue:1-27`, `ratios` `:110-115` | `toggle()` |
| 3 Prepare | "Prepare video", "Rendering… N%", rows **9:16 framing / 1:1 framing — Set framing**, **Export selected formats** disabled | `nextLabel` `:133`; `next()` → `project.exportVideo()` `:171`; rows `:31-44` (only when `masterPath`); disabled rule `:71` | `editRatio = ratio` opens `ManualPOIEditor` with `video-path = masterPath` (`:83-93`) |
| 4 Editor | "Manual framing editor … in the 9:16 output"; empty-state warning "Add a region, enable Scale 16:9 / Use 16:9, or enable the clip text box"; seek to 0:07 | `ManualPOIEditor.vue:4-5, 305-321`; playback bar `:146-170` | **Add region** (`POISourcePanel.vue:21-24`, `addRegion` `:489`) |
| 5 Source crop | Aspect ratio unlocked; four edge drags | `POISourcePanel.vue:63-81`; `POIRegion.vue` resize handles; `updateRegionSource` `:843` | — |
| 6 Output | Output preview 9:16; region dragged to fill; **Apply configuration** | `POITargetPanel.vue` (`drawRegionCrop` `:1095`, `updateRegionOutput` `:1739`); `confirmConfig` `ManualPOIEditor.vue:1831` | `@confirm` → `onFramingConfirm` stores the config; the row label becomes **Edit framing** (`isManualFramingConfigConfigured`, `editor/lib/export-framing.ts:3`) |
| 7 1:1 | Same as 4–6 | Same | Same |
| 8 Export | "Saved 3 videos:" master + `9:16: …_9x16.mp4` + `1:1: …_1x1.mp4`, **Open thumbnail creator** | `AIVideoExportDialog.vue:48-61`; `project.exportVariants(...)` `:177` → `invoke('build_editor_export_variants')` (`useAIVideoProject.ts:892`, **mocked**) | Files land beside the master and register in the library (`saveToLibrary`, not run) |
| 9–10 Comparison | Three decorative frames with file names and one shared timecode | Motion graphics playing the master and the two fixture variant files | — |

## Checks (`checks.json`)

- **Crop accuracy.** The same crop and scale was applied to the decoded master with ffmpeg and compared with the variant at frame 210: 9:16 **45.5 dB**, 1:1 **48.8 dB** PSNR. The same comparison against a crop shifted 8 px gives 18.0 / 19.0 dB, so the test can tell crops apart.
- **Subject stays in frame.** Juno's hoodie and skin pixels span source columns 1042–1551 across all frames, including the raised skewer. The 9:16 crop covers 1003–1613 and the 1:1 crop covers 763–1843. Both pass.
- **Same moment.** The editor was seeked to 0:06.99 for both shapes. The poster and comparison frames show all three at the same source time.
- **Synchronized playback.** At 7 film frames between 20.0 s and 24.8 s, each panel's pixels best match the variant frame at exactly the shared source index (offset 0 out of −2…+2) for all three files.
- **Encoding.** H.264 High, yuv420p, 1920×1080, 30/1, **750 frames**, 25.00 s, AAC 44.1 kHz stereo. Frame 0 is the poster (MSE 13 vs `brag.jpg`, which is only codec noise). Loudness: mean −15.7 dB, peak −1.4 dB.
