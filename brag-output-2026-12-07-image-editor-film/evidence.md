# Scene-to-source evidence: Clippster Image Editor film

This file records what is real in the film, what is a fixture, and the limits of the capture. Production code was not modified. Every capture, fixture and render step ran in a separate harness outside the repo. Inside the repo, the only writes are the working tarballs in the gitignored `tmp/brag-film-work/` and this `brag-output-…` folder, which is new and untracked.

## 1. How the footage was produced

| Layer | What it is | Real or fixture |
|---|---|---|
| App | The real `client/` Vue app, served by its own `vite.config.ts` (`npx vite --port 1420`) from the repo source at commit `a84cc52e`, with deps installed from `client/yarn.lock` (`yarn install --frozen-lockfile --ignore-scripts`) | **Real.** Real `App.vue`, real router and guards, `DashboardLayout`, `ImageEditor.vue`, `EditorLayout.vue`, `EditorCore`, renderer, CSS and fonts |
| Browser | Headless Google Chrome via Playwright, at a 1920×1080 viewport and devicePixelRatio 2 (screenshots are 3840×2160, so zooms stay sharp) | Real Chromium. The app is the web build, not inside the Tauri WebView2 shell |
| Input | Playwright `mouse.move/down/up`, `click`, `keyboard.type` | **Real DOM input events.** Exceptions are listed in §3 |
| Frames | One screenshot after each input step (515 frames, `session/frames.json` logs scene, cursor x/y and event per frame) | **Real screenshots.** The OS cursor isn't rendered in headless mode, so the compositor draws it from the logged coordinates |
| Exported PNG | Bytes produced by `renderActiveProjectToImageBlob("png")` and written through the app's `exportAndSave` → `saveBlobLocally` → `plugin:fs write_file` path | **Real render (1280×720, RGBA, fully opaque).** The disk write went into the in-memory fixture filesystem, and the bytes were read back from there |

### Fixtures (all in the harness, none in the repo)
1. **Tauri IPC shim** (`window.__TAURI_INTERNALS__`, injected before load):
   - `plugin:sql|*` runs the app's own 87 migrations (in the `lib.rs` order) on **sql.js**, an in-memory SQLite. sql.js has no FTS5, so the two `fts5` virtual tables become plain shadow tables. Everything else runs the app's real SQL.
   - `plugin:fs|*`, `copy_file_to_project_media`, `save_editor_media_file` and `read_file_as_data_url` use an in-memory file map under the fictional path `C:/Users/demo/AppData/Local/Clippster/…`.
   - `plugin:dialog|open` returns the fictional `C:/Users/demo/Pictures/bolt-on-green.png`, standing in for the native Open dialog. `plugin:dialog|save` returns `C:/Users/demo/Pictures/Meet_Bolt_thumbnail.png`, standing in for the native Save As dialog.
   - Window, event and platform commands are no-ops.
2. **HTTP API fixture** (Playwright route on `127.0.0.1:4000`):
   - `/api/auth/me` returns a fictional user (`demo@example.com`, Pro).
   - `/api/settings/feature-flags` returns `image_editor_enabled: true`.
   - `/api/user/preferences` marks all tours completed, so no tour overlays appear.
   - Empty lists are returned for unrelated sidebar endpoints and `/user/branding`.
   - `/api/image-editor/projects` is an in-memory CRUD (id 101). Its project GET is held until the previous page's flush-PUT lands (see F4).
   - Every request is logged in `session/session-logs.json`.
3. **Demo content:** `bolt-on-green.png` (1100×1100) is an original robot illustration drawn for this film on a flat green backdrop with ±5 sensor noise. The user, project and file names are fictional.

**Nothing in the film presents a fixture success as a backend operation.** The "Saved" badge, project list, autosave and the *Export complete / Saved to C:/Users/demo/Pictures/Meet_Bolt_thumbnail.png* panel are real UI rendering the fixture responses. No real account, server, gallery or disk was involved. The film only captions the export as "Export PNG". The PNG shown at the end is the real renderer output.

## 2. Scene → source → document change

| Film scene | Control in the UI | Implementation traced | Resulting document change (verified) |
|---|---|---|---|
| 01 New design | Sidebar *Image Editor* (`DashboardSidebar.vue`), *New project* button | `ImageEditor.vue` `createNewProject` → `createAndOpenProject` → `createImageProject()` (`editor/bridge/image-project-loader.ts`) → `projectManager.createProject` POST → route `/design-studio/edit?projectId=101` → `loadEditorProject` → `openDocument` → `loadImageProject` | Project 101 created. The editor opens at **1920×1080**, not the bridge default of 1280×720 (F1) |
| 01b (not in cut) Rename | Header title button → input | `EditorHeader.vue` `handleRename` → `project.renameProject` | Name becomes "Meet Bolt thumbnail" (shown in the export dialog and file name) |
| 02 Fill the background | Tool-rail fill swatch; Gradient slot flyout → *Paint Bucket Tool* (`ImageToolRail.vue`, `image-tool-flyouts.ts`); canvas click | `PreviewPanel.vue` `onCanvasPointerDown` (fill) → `useImageEditorTools.applyFillAtCanvasPoint` → no image layer → `fillCanvasBackground()` → `project.updateSettings({background})` | `settings.background = {type:"color", color:"#2a1b5e"}` |
| 03 Place a photo | Rail *Place* (`aria-label="Open media panel"`) → Media → *Upload from your computer* (`ImageSourcesView.vue handleUpload`) | Tauri `open()` (fixture path) → `readFile` → `processMediaAssets` → `media.addMediaAsset` → `addAssetToCanvas` → `InsertElementCommand` | The image layer `bolt-on-green.png` is added. Because it is the first visual element, `insert-element.ts` sets the canvas to the media size (1100×1100). The media file is copied via `copy_file_to_project_media` |
| 04 Magic Eraser | Right-click the Eraser slot → flyout → *Magic Eraser Tool*; the options bar shows Tolerance 32 / Contiguous (`ImageOptionsBar.vue`) | `PreviewPanel.vue` (magic-eraser branch) → `magicEraseAtCanvasPoint` (`useImageBackgroundEraser.ts`) → `visitMatchingPixels` flood (tolerance 32, contiguous) → `writeNativeCanvasToMedia` → `recordImageEditHistory("Magic eraser")` | Green pixels become alpha 0 in the image's own raster: the media is replaced and the new PNG is written. `imageDocument.history` gains a **"Magic eraser"** entry (in `final-state.json`). The background colour shows through |
| 05 YouTube 1280×720 | Canvas-size menu (`CanvasSizeMenu.vue`, `imageAspectPresets`) → *YT Thumbnail 1280×720* | `project.updateSettings({canvasSize})` → `UpdateProjectSettingsCommand.scaleAllElements` | `canvasSize = {1280, 720, label:"YT Thumbnail"}`. The layers are rescaled |
| 06 Drag to position | Rail *Move Tool*; drag on canvas | `PreviewOverlay` move interaction → timeline element transform update | Robot `transform.position.x ≈ 243` |
| 07 Editable text | Rail *Horizontal Type Tool*; canvas click; Layers row *Text*; Properties: *Text content*, *Font family* (Montserrat), *Font weight* (Black), *Size* 64 (`TextProperties.vue`) | `PreviewPanel.onCanvasPointerDown` → `insertTextLayer(position)` (colour = current fill `#1a1033`) → `timeline.updateTextElement` | Text element: `content "MEET BOLT"`, `fontFamily Montserrat`, `fontWeight 900`, `fontSize 64`, `position (-300, -40)` |
| 08 Shapes | Fill swatch; *Rectangle Tool*; canvas click; Layers row; Properties *Scale* 38. Rectangle slot flyout → *Ellipse Tool*; click; *Scale* 16 | `insertShapeLayer(kind, position)` (`useImageEditorTools.ts`) rasterizes a fill/stroke PNG → `addMediaAsset` → `insertElement` | `Rectangle` (scale 0.38, same centre as the text) and `Ellipse` (scale 0.16, at (-506, -133)) image layers |
| 09 Reorder layers | Hover the *Ellipse* row → **Move layer down** (`LayersPanel.vue handleMove`) | `timeline.reorderTrack` | Track order goes from Ellipse above Rectangle to **Ellipse below Rectangle**. On canvas, the ellipse tucks behind the plate |
| 10 Export PNG | Header *Export image* → `ImageExportDialog.vue`: Format PNG/JPEG/WebP; Destination **Save to Images / Save and export / Export** (all three verified in the source and visible on screen); *Export* selected → *Export image* | `exportAndSave("png", name, {destination:"disk"})` → `renderActiveProjectToImageBlob` (offscreen `CanvasRenderer`, full resolution) → `saveBlobLocally` → Tauri `save()` (fixture) → `writeFile` | A 1280×720 PNG (435 KB) is written to the fixture FS. The dialog shows *Export complete*. The same bytes are delivered as `Meet_Bolt_thumbnail.png` and shown in scenes 0 and 11 |

Destination semantics, from `ImageExportDialog.vue` and `useImageMode.exportAndSave`:
- **Save to Images** writes to `%LOCALAPPDATA%\Clippster\image-library` and creates an `image_assets` row (the gallery only).
- **Save and export** does both: the gallery, plus the native Save dialog (this is the default).
- **Export** uses the native Save dialog only.

## 3. Inputs that were not pure pointer/keyboard events
- **Colour swatches** (`input[type=color]`): the cursor clicks the real swatch, then the value is set with Playwright `fill()`, which fires the same input/change events the OS colour picker fires. The OS picker can't be captured in headless mode.
- **Font weight** is a native `<select>`, set with `select_option("Black")`. The OS popup list isn't drawn in headless screenshots, so the film shows the click and then the changed value. (The Font *family* list is a Vue dropdown and appears on screen.)
- **Size** and **Scale** number boxes: `fill()` followed by Enter. The committed values were verified in the final state.
- **Open and Save dialogs:** returned by the fixture (see §1).

## 4. Findings from tracing the real code (not fixed; production code untouched)
- **F1 — New projects open at 1920×1080.** `createImageProject` sets 1280×720 through a command, but `ProjectManager.isLoading` starts `true` after `EditorCore.reset()` and `createNewProject` never clears it. So `SaveManager.flush()` returns early (`saveNow`: `if (getIsLoading()) return`), and the local SQLite copy keeps `DEFAULT_CANVAS_SIZE` 1920×1080. The backend POST and the first PUT carry 1280×720. After navigation, `openDocument` prefers the local copy, so the editor shows 1920×1080 and the next autosave PUT sends 1920×1080. I reproduced this in-page: `createImageProject()` → `getIsLoading() === true`, the SQLite row is 1920×1080, and the serialized doc is 1280×720. The `CANVAS_PRESETS` list in `ImageEditor.vue` is used only for tour and cover bootstraps, and the project manager has no preset picker.
- **F2 — The Layers list order doesn't always match the canvas.** `scene-builder.ts` always draws the main track (the first placed image) at the bottom and text, caption and sticker tracks on top. `LayersPanel` lists tracks by reversed index with no grouping. In the final file the list reads *bolt-on-green.png, Rectangle, Ellipse, Text* from the top, while the canvas stacks Text over the plate over the robot. Going by `scene-builder.ts`, moving the robot in the list can't lift it above the other layers (I read this from the code and didn't capture it).
- **F3 — The Paint Bucket can't set the background once an image exists.** Activating `fill` auto-selects the first image (`TOOLS_NEEDING_IMAGE`). A click outside that image returns early (`el.type === "image"`), so `fillCanvasBackground` is never reached.
- **F4 — Possible unmount race on New project and Open** (seen under fixture timing). The list page's `onUnmounted` runs `syncToCloud({flush:true}).finally(() => EditorCore.reset())`, and the edit route mounts a fresh `ImageEditor` that loads into the same singleton. With an instant API, the reset landed after the new load and the editor timed out ("Timeout waiting for project to load"). The harness holds the project GET until the old flush-PUT has landed. With real network latency, the order may or may not hold.

## 5. Limitations
- This is the web build in headless Chrome, not the packaged Tauri/WebView2 app on Windows, so there is no native window chrome, OS dialogs or OS cursor. The app's own title bar (`Clippster`, window buttons) is the in-app component.
- Persistence, the account and the gallery are fixtures (§1). No real backend, Clippster account or disk was touched.
- Google-hosted fonts were blocked. UI Inter came from the system's Inter install, and Montserrat from the app's bundled `/fonts`.
- The rename step (source frames 38–66) was captured but cut for time. Scenes are retimed (see the storyboard): UI states are the captured frames, and only time is compressed.
- Session frames, logs and the final state are kept in the cloud workspace (`/home/claude/film/session`, 115 MB, not copied to the repo).

## 6. Checks performed
- Contact sheets of the source frames for every scene, and of composited frames at every cut and mid-transition. The canvas-size scene's framing was fixed after this review.
- The encoded `brag.mp4`: 1920×1080, 30/1 fps, **750 video frames, 25.000 s**, AAC 48 kHz stereo 25.000 s. Integrated loudness is −13.9 LUFS.
- Frames 0 (poster) and 318 decoded from the MP4 match the renders (mean abs diff < 2/255).
- Frame 0 is the settled hook frame (render 48), baked in as the poster. The frame count is unchanged.
- The exported PNG is 1280×720 and fully opaque. It matches the final canvas state in `final-state.json`.
