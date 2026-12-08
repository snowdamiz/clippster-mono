# Evidence: what each scene shows, where it comes from, and what was staged

Film: `brag.mp4` (30.00 s, 900 frames, 1920×1080, 30 fps, H.264 + AAC 48 kHz, −16 LUFS). Poster: `brag.jpg` (frame 0 is the poster; the end card is at 29.0 s).
Repo state: `clippster-mono` @ `a84cc52` ("Enhance media management and compatibility handling", 7 Dec 2026). **No product code was modified.** Everything below ran from a copy in an isolated cloud workspace.
Skill: `/brag-lite` isn't installed and doesn't exist in `latent-spaces/brag` (checked at `06379432`, 15 Nov 2026). The film follows the repo's current lightweight skill, `skills/brag-slim/SKILL.md`.

## 1. How the captures were made

| Piece | Real or staged | Detail |
|---|---|---|
| Vue pages, components, styles, fonts | **Real** | `AIImageGenerator.vue`, `CreateAIImageProjectDialog.vue`, `AIThumbnailGenerator.vue`, `ThumbnailChatPanel.vue`, `DashboardLayout.vue`, `TitleBar.vue`, `ImageEditor.vue` + `EditorLayout`, `LayersPanel`, `TextProperties`, `ColorPicker`, `ImageExportDialog`. They ran unmodified from `client/src` under Vite, with the repo's own `style.css`/`theme.css`. |
| Local database | **Real schema** | Tauri `plugin-sql` was replaced by sql.js running the app's own `src-tauri/migrations/*.sql`, then the app's `healSchema()` (as `App.vue` does at boot). |
| Accept / editor assembly / export code | **Real** | `acceptQuickThumbnail`, `acceptEditableThumbnail` (EditorCore, `buildTextElement`), `useImageMode.exportAndSave`. The exported PNG in the end card is the file these functions wrote (`work/exported_edited.png`, 1280×720). |
| Tauri runtime (fs, dialog, local media server) | Shim | `harness/tauri-shim.ts`. Writes go to a fake disk, and the Save dialog returns `C:/Users/creator/Desktop/<name>`. |
| Phoenix API (`/ai/thumbnail/sessions/*`, `/image-editor/projects`) | **Fixture backend** | `harness/mock-api.ts`. Response shapes match `ai_thumbnail_controller.ex` / `ThumbnailSessions.serialize_session`. **No image or chat model was called.** |
| Thumbnail images (`quick-a.png`, `quick-b.png`, `editable-plate.png`) | **Staged sample artwork** | Drawn for this film by `work/make_fixtures.py` (SVG illustration). Quick images have the text rasterized into pixels, and the plate has no text. They were not generated during the session, and the film labels them on screen ("Sped up · sample artwork staged for this demo", and on the end card "sample artwork staged for this demo"). |
| Assistant chat replies / plan card | Fixture | One scripted reply per project, carrying `ready_to_generate: true` and the plan summary. |
| Waits | Compressed | The fixture waits 2.6 s per generation. The film shows each wait for 0.45–1.0 s. Typing is also sped up. A tag reads "Sped up · sample artwork staged for this demo" from the click on Generate until the results leave the screen. |
| Cursor, ripples, captions, tags, end card | Motion graphics | Drawn by `work/compositor/index.html` over the screenshots. Headless capture has no cursor, so the cursor path is drawn to the element boxes recorded at capture time (`work/capture.json`). The end card sits outside the app surface. |

Capture: Playwright + Chrome. Viewport 1440×810 CSS at DPR 2 (2880×1620 JPEG q92), 152 states. The `export_info.json` IPC log shows the real writes: the Quick library PNG (577 KB), the Editable library PNG, and `Mount_Cinder_Editable.png` (614 KB) to "Desktop" + library.

## 2. Scene → source

| Scene (time) | What's shown | Verified in source |
|---|---|---|
| S1 0–4.75 New project dialog | Type tiles *Image / Thumbnail*. Workflow tiles *Editable: "Text-free plate + live text layers in Image Editor"* and *Quick: "Finished flat thumbnail with baked hook text"*. **Editable is the default.** | `CreateAIImageProjectDialog.vue` L31–45 (tiles), L100 `generationMode = ref('editable')`. Opened from `AIImageGenerator.vue` "New project". |
| S2 Quick create → chat | The project is created with `generation_mode: 'quick'` and opens `/ai-image/thumbnail?session=`. | `AIImageGenerator.vue` `confirmCreate` → `createThumbnailSession`. |
| S2 Generate button | "Generate quick thumbnail · 4 credits" | `ThumbnailChatPanel.vue` L54. With no transcript and no base image the cost is 4 (`imageGenerationPolicy.ts` L1, L10). It's 8 with a transcript. |
| S2 Generating | "Generating thumbnail… / Creating candidates" | `AIThumbnailGenerator.vue` L237. |
| S2 Candidates | 2 candidates, "Feed preview at ~200px", full preview, **Accept & save to library** → *Accepted* | Server `generate_quick` requests `n: 2` (`thumbnail_composer.ex` ~L645). The prompt says to "Bake bold hook text INTO the image" (`build_quick_prompt`, L929). UI: `AIThumbnailGenerator.vue` L252–296. `acceptQuickThumbnail` writes one flat image into the library. |
| S2 "text baked into the image" | The cursor clicks on the hook text and nothing selects. The preview is an `<img>`. | `AIThumbnailGenerator.vue` full-preview `<img>`. |
| Quick ≠ uneditable | Not claimed. The Quick results view has **Post-gen tools** (AI edit, BG replace, Upscale, Text overlay…), and "Open in Image Editor" on a Quick project loads the image as one flat *Background plate* layer (recipe `null`). | `ThumbnailPostGenPanel` in the quick branch (L291). `onExportAction('open-editor')` passes `recipe: null` for quick. |
| S3 Project list | The *Mount Cinder — Quick* tile with **Thumbnail · Quick** chips proves it's a separate project. A second project is created as **Editable**. | `AIImageGenerator.vue` MediaTile chips. |
| S4 Editable generate | "Generate editable thumbnail · 4 credits" → "Building plate + recipe" | Same components. Server `generate_editable_with_qa`: 1 plate, `validate_plate_no_text` vision QA (retries once), then `build_recipe` (LLM JSON with a defaults fallback). |
| S4 Results | "Plate + recipe layers" (caption: "Editable: text-free plate + recipe"): feed preview (~200 px postage-stamp test), **Background plate**, **Text layers** list ("12 HOURS UP · Montserrat · 100px · #FFFFFF", "TO THE CRATER · Montserrat · 50px · #FFD23F"), **Accept editable**, **Open in Image Editor** | `AIThumbnailGenerator.vue` L298–375. The feed preview comes from `composeEditableFeedPreview`. |
| S4 → S5 Handoff | Accept builds an EditorCore image project: plate → image element "Background plate", recipe text → live `TextElement`s named by recipe `id` (`hook`, `cta`). It's saved via `POST /image-editor/projects`, then routes to `/design-studio/edit?projectId=` | `thumbnailRecipeAssemble.ts` `acceptEditableThumbnail` (L183–330). |
| S5 Editor | Layers: *Background plate · cta · hook*. Selecting **hook** shows the selection box and Text properties. | `LayersPanel.vue`, `TextProperties.vue`. |
| S5 Rewrite | Content textarea `12 HOURS UP` → `I MADE IT!` | `TextProperties.vue` L394 (`aria-label="Text content"`) → `updateTextElement`. |
| S5 Reposition | A drag on the canvas with the Move tool ("Drag to move layers") | `usePreviewInteraction`, Move tool. Transform X/Y fields are also available (L539). |
| S5 Restyle | Color → Hex `#FFD23F` | `TextProperties.vue` Color field (L516) → `ColorPicker.vue` hex input. |
| S6 Export | **Export image** → PNG · **Save and export** → "Export complete · Saved to Image gallery and exported" + path | `EditorHeader.vue` L404–417, `ImageExportDialog.vue` L59/L169, `useImageMode.exportAndSave` (renders the canvas, writes to disk via the dialog, and adds an `image_assets` row). |
| S7 End card | Left: the Quick candidate image as displayed. Right: the PNG the editor exported in S6. | Decorative, outside the app UI. Labels match the verified behavior. |

## 3. Limitations and findings

1. **Possible product bug in the Editable → Image Editor handoff (found while capturing).** After `createImageProject`, `ProjectManager.isLoading` stays `true`: it starts `true` (`project-manager.ts` L47) and `createNewProject` (L80) never clears it. `SaveManager.saveNow` returns early while it's `true` (`save-manager.ts` L115). So the `editor.save.flush()` inside `acceptEditableThumbnail` doesn't write the assembled layers to local SQLite. The `opencut_projects` row keeps the empty starting scene (1 track; the backend copy has 3). When **Open in Image Editor** runs, `ImageEditor.openDocument` prefers the local row, and the harness showed **an empty canvas with "No layers."** **What I did for the film:** before opening the editor, the harness wrote the document that Accept had serialized and sent to the backend into that local row (`capture.py`, "stale-local workaround"). That's the save SaveManager skipped. Everything after that point runs unmodified. This was reproduced in the harness (sql.js); it wasn't checked in the Tauri build, so please confirm it on desktop.
2. **Recipe shapes render stretched.** A recipe `shapes` entry (e.g. `accent_bar`, 0.28 × 0.014 of the canvas) became a full-width ~35 px band in the editor. The likely cause is that the shape PNG goes in as an image element with the default `mediaFit: "contain"` (`image-node.ts` L357), so it's scaled to the canvas before its transform applies. The film's fixture recipe uses `shapes: []` to avoid showing this. Both the LLM recipe example and the defaults fallback in `build_recipe` include a shape.
3. **Feed preview vs editor alignment.** `composeEditableFeedPreview` always draws text centered at `position.x`, while the editor anchors by `text_align` (left-aligned text starts at `x`). For the recipe's default `"left"` alignment the preview and editor disagree, and long hooks wrap. The fixture uses `text_align: "center"` so both agree.
4. No live generation ran, because no API keys or backend were used. The artwork in the two projects differs on purpose, and the film doesn't claim matching art between runs.
5. Unrelated harness noise was ignored: the user-preferences sync, messaging unread count and feature-flag calls fail or return empty.
6. The chat discovery is scripted: one user brief → a ready plan. The real assistant may ask follow-up questions first (`@discovery_system_prompt`).

## 4. Checks performed

- Stills of every scene and of the moments around each cut and transition were taken from the final encode (6.30/6.37, 9.45/9.52, 14.58/14.62, 16.98/17.02, 18.72/18.77, 26.80–27.50). Double-exposure crossfades between different screens were replaced with on-beat hard cuts. The end card is staggered: the app fades out before the cards fade in.
- Final file: `ffprobe` reports 900 video frames (30 s × 30 fps), 30.000 s audio, and no decode errors. Frame 0 matches the poster (mean diff 1.2/255, JPEG noise).
- Caption hold times, measured from fully in to the start of the fade-out: headline (8 words) 2.43 s · "Quick: text baked into the image" 1.98 s · "Editable: text-free plate + recipe" 1.45 s · "Live text layer" 1.08 s · disclosure tag ≥ 2.2 s · end labels about 2.4 s.

## 5. Files

- `brag.mp4`, `brag.jpg`, `share-copy.txt`, `brag-plan.md` (storyboard), `evidence.md`
- `work/`: `harness/` (Vite config, Tauri shim, fixture API, app shell), `capture.py`, `film.py`, `compositor/index.html`, `render.py`, `synth.py`, `make_fixtures.py`, `capture.json` (every state with element boxes), `export_info.json`, `console.log`, `fixtures/`, `exported_edited.png`, `shots.zip` (all 152 captures), and `contact-sheet.jpg`.
- Tools: system ffmpeg and Chrome/Playwright. In the workspace copy only, I added `sql.js@1.13.0` and `@fontsource-variable/inter` (`npm --no-save`). The project's dependencies were installed from its `yarn.lock`.
