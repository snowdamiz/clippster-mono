# Clippster: one finished video, three shapes (25 s, 1920×1080, 30 fps)

No `/brag-lite` skill was installed, so this was made with its current lightweight equivalent, `/brag-slim`, from `latent-spaces/brag` (read from `skills/brag-slim/SKILL.md`).

**Angle:** follow one finished AI video, *Lantern Street, Ep. 4*, through the AI video Export dialog. The film shows each step the app requires: tick the shapes, **Prepare video** (the master renders first), **Set framing** for each new shape in the real Manual framing editor, **Apply configuration**, then **Export selected formats**. It ends with the three files playing frame-locked side by side.

**Hook:** the finished 16:9 video playing in the AI video result screen. Caption: "One finished 16:9 video."
**Punchline:** "One video. Three shapes. Same moment." The subject sits exactly where each crop put her.

**Tone:** polished and restrained. **Identity:** from the repo: `styles/theme.css` tokens (canvas `#0a0c10`, panel `#0e1015`, brand `#38bdf8`), Inter (`--font-sans`), lucide icons from the real components.
**Music:** an original synthesized track at 120 BPM. Cuts and state changes sit on the 0.5 s grid at 3.0, 5.5, 7.5, 13.0 and 18.5 s. Every real click gets a quiet tick in the same key.

## What the app actually requires (verified in source)

- 16:9 is the source ratio, so its checkbox is checked and disabled (`AIVideoExportDialog.vue:18`).
- Ticking 9:16 or 1:1 does not export anything. With alternate shapes selected, the button reads **Prepare video**, which renders the finished master first (`:133`, `:171`).
- Only after that render do **Set framing** rows appear, one per alternate shape (`:31-44`). **Export selected formats** stays disabled until every alternate shape has a framing config (`:71`, `allFramed`).
- Framing is manual. The dialog opens `ManualPOIEditor` without `autoFrameOnOpen`, so its title is "Manual framing editor", it starts empty, and **Apply configuration** is disabled until a region exists (`ManualPOIEditor.vue:4, 307, 318`). The film doesn't present any shape as automatic.
- Variants are framed crops of the rendered master: `build_editor_export_variants` → `build_multi_region_clip` (`src-tauri/src/clips/mod.rs:40-93`).

**Titles, overlays and subtitles do not adapt in this path.** Text, caption and sponsor overlays in an AI video are part of the composition that `exportVideo` renders into the master. The variants are crops of that file, so any title is cropped along with the picture, never re-laid out. The editor's Subtitles cell shows "Transcript needed" because the export dialog passes no transcript (`ManualPOIEditor.vue:267`). The film shows that cell untouched and never shows text adapting. The fixture master has no burned-in text, so nothing is cut off in the comparison.

## Storyboard

| # | Time (s) | Screen | Action | Caption |
|---|---|---|---|---|
| 1 | 0.0–3.0 | AI video result screen: real `SessionHeader`, `AIVideoSidebar`, `ResultStage`, `EditTimeline` | Fixture master plays; camera pulls back; cursor clicks **Export** | One finished 16:9 video. |
| 2 | 3.0–5.5 | Real `AIVideoExportDialog` | Tick **9:16**, tick **1:1** (16:9 is the locked original) | Pick 9:16 and 1:1 alongside it. |
| 3 | 5.5–7.5 | Same dialog | **Prepare video** → "Rendering… 31% / 76%", then the **9:16 framing / 1:1 framing — Set framing** rows; **Export selected formats** disabled | It renders the finished video first. |
| 4 | 7.5–9.3 | Real `ManualPOIEditor` (9:16) | **Set framing**, seek to 0:07, **Add region** | Framing is set by hand. |
| 5 | 9.3–11.4 | Source panel close-up (`POISourcePanel` + `POIRegion`) | Unlock aspect ratio; drag top, bottom, left and right edges onto Juno | Drag the crop onto the subject. |
| 6 | 11.4–13.0 | Camera pans to the **Output preview** (`POITargetPanel`) | Select the output region, drag it to fill the 9:16 frame, **Apply configuration** | Fill the 9:16 frame. Apply. |
| 7 | 13.0–16.4 | Same editor for 1:1 | Same steps with its own crop, **Apply configuration**; rows now read **Edit framing** | Then the square gets its own crop. |
| 8 | 16.4–18.5 | Dialog | **Export selected formats** → "Saved 3 videos:" with the three paths | Then it exports each framed copy. |
| 9 | 18.5–19.4 | Transition | The app window recedes; three presentation frames expand from the dialog | — |
| 10 | 19.4–25.0 | Comparison | 16:9 original, 9:16 and 1:1 play frame-locked to one source clock (0:05.0 → 0:11.0), labelled with their file names | One video. Three shapes. Same moment. / disclosure line |

Poster: the settled comparison at 22.0 s (source 0:08.00, all three frames). It is also baked in as frame 0.

**Camera path:** the editor scenes move from the source panel to the output preview, as asked. The comparison then expands out of the export dialog, because in the real sequence Export comes after both framings. Expanding straight from the framing preview would have shown export before the 1:1 framing.

**Presentation frames:** decorative bezels (a thin display, a phone, a square card) on a dark brand-glow backdrop. They appear only after the app window has receded, so they never sit on top of app controls. The captions in UI scenes are floating pills with a brand outline, styled unlike any Clippster control.

## Deliberately left out

- **4:5.** It is offered and works the same way, but the brief asked for vertical and square.
- **Platform overlay, Scale 16:9 / Use 16:9, Round corners, segments.** They are real, but they aren't needed to keep the subject in frame.
- **Open thumbnail creator.** Visible in the final dialog, not clicked.
