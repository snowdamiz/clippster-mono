# Clippster Image Editor: product film plan

**Skill:** `/brag-lite` is not installed in this environment and does not exist in `latent-spaces/brag`. I used its current lightweight equivalent, `/brag-slim` (`skills/brag-slim/SKILL.md`, at commit `0637943`).
**Format:** 1920×1080, 30 fps (the skill's default), 25.0 s = 750 frames. **Tone:** `polished` (restrained, with long holds).

## The angle
The film follows one continuous editing session in the real app: a fictional mascot photo on a green screen becomes a finished YouTube thumbnail. Every on-screen state comes from a real screenshot of the running Clippster client after a real input event. The motion layer only adds camera framing, the cursor, click rings and captions.

- **Hook (0–2 s):** the finished, exported PNG with the line *From green screen to thumbnail*.
- **Highlights:** a one-click Magic Eraser that changes real pixels, the canvas preset, editable text with real fonts, shapes, layer order, and the real export dialog.
- **Punchline:** the exported file, followed by the Clippster wordmark and *Image Editor · Beta*.

## Visual identity (taken from the repo)
- **Colours:** tokens from `client/src/styles/theme.css`: canvas `#0a0c10`, raised surface `#191c23`, text `#eef0f4` / muted `#959dab`, brand `#38bdf8`.
- **Type:** Inter, the app's `--font-sans`. Captions use Inter SemiBold 34. The thumbnail text is Montserrat Black, loaded from the app's own `public/fonts` via `fonts.css`.
- **Logo:** `client/public/logo.svg` (wordmark), rasterized without changes.
- **Captions:** a raised-surface pill with a brand-coloured step number. Each caption stays on screen for at least 0.3 s per word.

## Music
An original synthesized track at 120 BPM, with one beat equal to 15 frames. The chords run F–C/E–Am–G. Drums enter at the first cut (frame 60). The UI clicks are soft ticks taken from the logged click events and snapped to the 16th-note grid. Each cut has a quiet whoosh. A resolve chord and bell land on the logo at frame 705. Loudness is about −14 LUFS integrated.

## Storyboard (every cut is on a beat)

| # | Frames | Time | Source frames | What happens (real UI) | Caption |
|---|---|---|---|---|---|
| 0 | 0–59 | 0.0–2.0 | exported PNG | Finished thumbnail (the real exported file) on the app canvas colour, slow push; dips to background | *From green screen to thumbnail* / *Built in one Clippster editing session* |
| 1 | 60–119 | 2.0–4.0 | 0–37 | Sidebar → **Image Editor** → empty project grid → **New project** → "Loading Image Editor…" → editor | 01 New design |
| 2 | 120–164 | 4.0–5.5 | 67–103 | Fill swatch → right-click Gradient slot → **Paint Bucket Tool** flyout → click empty canvas → background turns `#2a1b5e` | 02 Fill the background |
| 3 | 165–209 | 5.5–7.0 | 104–133 | Rail **Place** (media) → **Upload from your computer** → robot on green lands; the canvas adopts 1100×1100 | 03 Place a photo |
| 4 | 210–299 | 7.0–10.0 | 134–172 | Right-click Eraser slot → **Magic Eraser Tool** → one click on the green → green flood-erased, purple background shows through | 04 Magic Eraser · one click, real pixels |
| 5 | 300–344 | 10.0–11.5 | 173–195 | Canvas-size menu → **YT Thumbnail 1280×720** | 05 YouTube 1280×720 |
| 6 | 345–389 | 11.5–13.0 | 196–230 | Move tool → drag the robot to the right | 06 Drag to position |
| 7 | 390–464 | 13.0–15.5 | 231–330 | Type tool → click → Layers: select *Text* → type **MEET BOLT** → Font: Montserrat → Weight: Black → Size 64 | 07 Editable text, real fonts |
| 8 | 465–539 | 15.5–18.0 | 331–437 | Yellow fill → Rectangle tool → click → Scale 38 % → orange fill → Ellipse tool (flyout) → click → Scale 16 % | 08 Shapes, scaled in place |
| 9 | 540–584 | 18.0–19.5 | 438–468 | Hover the *Ellipse* row → **Move layer down** → the ellipse tucks behind the plate → click off to deselect | 09 Reorder layers |
| 10 | 585–659 | 19.5–22.0 | 469–514 | **Export image** → dialog (PNG; Save to Images / Save and export / **Export**) → Export → *Export complete* | 10 Export PNG |
| 11 | 660–704 | 22.0–23.5 | exported PNG | The exported file at 1280×720 | *The exported file* / *Meet_Bolt_thumbnail.png · 1280×720 PNG* |
| 12 | 705–749 | 23.5–25.0 | — | Clippster wordmark, *Image Editor* + *Beta* badge | — |

Within each session scene, the first 84 % of the scene's time plays through its source range at an even rate, and the rest holds on the settled state. The camera eases between two fixed framings per scene and never changes UI state. Cuts between session scenes are hard cuts, because the underlying session is continuous. The hook, final and logo cards dip through the background colour.

## Deviations from the suggested story, and why
- **The canvas preset is set after placing the image, not when creating the project.** In the code, **New project** calls `createAndOpenProject()` with no preset (there is no preset picker in the project manager), and the editor reopens at 1920×1080 (see the evidence file, finding F1). Placing the first image then resizes the canvas to that image (`insert-element.ts`, first visual element). The real way to get a 1280×720 thumbnail is therefore to set **YT Thumbnail** after placing the photo, which is what the film shows.
- **The background is filled before placing the photo.** Once an image exists, the Paint Bucket auto-selects it and does nothing outside its pixels (finding F3). On an empty canvas it sets the project background colour.
- **Layer ordering uses two shapes.** Text always renders on top, and the first image is the base "main track", whatever the Layers list shows (finding F2). Reordering two non-main image layers is the case where the panel and the canvas agree.
- **"Export" was chosen of the three destinations.** "Save to Images" and "Save and export" write to the SQLite image gallery, which is a fixture in this capture. "Export" needs only the Save dialog, and the PNG bytes come from the app's real renderer.
