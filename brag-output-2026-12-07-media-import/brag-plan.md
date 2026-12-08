# Clippster: bring media and sounds into the edit (45 s, 1920×1080, 30 fps)

Made with **brag-slim** from `latent-spaces/brag` (`skills/brag-slim/SKILL.md`). No `/brag-lite` skill is installed, and the brag repo ships only `brag` and `brag-slim`.

**What it is.** Clippster's video editor (`client/src/pages/OpenCutEditor.vue` → `editor/components/EditorLayout.vue`) pulls media into an edit from six places: unbuilt clips and the full source recording of your Clippster projects, finished builds, your computer, the saved audio library, and the Sounds panel.

**Central idea.** "Your clips, recordings, music, and sounds—together in one edit."

**Angle.** One fictional race recap is assembled live in the real editor: each source goes in through its own real path (extract → media → timeline, add → media → drag, add-to-timeline → playhead), and the last shot plays the edit those steps built.

**Tone.** Polished product film. Real app recording, zoomed and annotated; no decorative motion that suggests a drop target the app doesn't have.

**Identity.** The client's own `style.css` theme tokens (`--canvas`, `--panel`, `--brand`), Inter, lucide icons, `client/public/logo.svg`.

## Verified behaviour the film relies on

| Source | Entry | First action | Next action | Timeline placement |
|---|---|---|---|---|
| Projects → unbuilt clip | Import media → **Projects** → project tile ("Open") | Click tile: **Add to media**. `extractUnbuiltClipSegmentToPath` → `extract_clip` (FFmpeg, libx264 CRF 18). Tile shows "Extracting video…" then "Adding to editor…" | Tile gets the brand ring/check; hover now reads **Add to timeline** | Click again or double-click → at the playhead (`insertElement`, auto). Drag from the tile once it's added. Media bin: drag, or double-click/Enter at the playhead |
| Projects → Full video | Same project, "Full video" section: **Entire project · Full downloaded video** | Click: adds `<Project> (Full Video)` to media (the resolved raw VOD file, nothing else) | Click again → at the playhead | Same as above |
| Built clips | Import media → **Built clips** (search by name or transcript) | Click: **Add to media** (the build's file only, no layers) | Click again → at the playhead | Same |
| Upload | Import media → **Upload** → Browse files / drop | Native file dialog → `processMediaAssets` → "Processing…" bar → "Uploaded this session · Added to media" | — | From the media bin only |
| Audio (library) | Import media → **Audio** → playlist or search | Click row or **Add**: copies into project media (`copy_file_to_project_media`) | — (no timeline action in this view) | From the media bin only |
| Sounds | Left rail **Sounds** panel (not in the import dialog). Needs `VITE_FREESOUND_API_KEY` | Play button previews; **+** "Add to timeline" downloads and inserts at the playhead | — (never enters the media bin) | At the playhead |

## Fictional content (all owned, made for this film)

- **Edit being built:** "Neon Drift recap" (new, empty video project).
- **Source project:** "Neon Drift Finals" — full recording `neon-drift-finals.mp4`, 3:12, procedurally drawn race with a synthesized engine bed and a synthesized caster voice (Kokoro TTS).
  - Unbuilt clips: **Inside-line overtake** 1:24–1:29 (0:05), Pit lane chaos 0:38–0:44, Wall-ride save 2:10–2:16.
  - Completed build: **Photo finish** (16:9, 0:05).
- Other library projects for context: "Harbor Run Practice", "Sunday Speedrun".
- **Uploads:** `podium-card.png` (1920×1080 title card), `caster-call.wav` (synthesized caster line).
- **Audio library:** playlist "Race Night Beds"; track **Hype Countdown** (0:36, synthesized for an earlier Clippster film).
- **Sound effect:** "Finish line whoosh" — synthesized here, served through a documented Freesound-shaped fixture (no network search was run).

## Storyboard (100 BPM, cuts on the 0.6 s grid where they can be)

| # | Time (s) | Screen | Action | Caption |
|---|---|---|---|---|
| 1 | 0.0–4.2 | Full editor, empty "Neon Drift recap" | Hook line, then **Import media** → dialog with Upload · Built clips · Projects · Audio · Images | Your clips, recordings, music, and sounds—together in one edit. |
| 2 | 4.2–11.4 | Dialog → Projects → Neon Drift Finals | Click **Inside-line overtake** → real extraction states (compressed, labelled) → added → click **Add to timeline** → close → clip on the main track | From your projects |
| 3 | 11.4–16.8 | Dialog → Built clips | Click **Photo finish** → added → close → drag it from the media bin after the first clip | Reuse a finished clip |
| 4 | 16.8–22.8 | Dialog → Projects → Full video | **Entire project** → added as "Neon Drift Finals (Full Video)" → drag to the timeline → set playhead, **Q**, set playhead, **W** → 3 s excerpt | Bring the full recording |
| 5 | 22.8–28.8 | Dialog → Upload | Browse files → podium-card.png + caster-call.wav processing → media bin → drag the image after the excerpt, the voice line below it | Upload your files |
| 6 | 28.8–34.2 | Dialog → Audio → Race Night Beds | **Add** Hype Countdown → media bin → drag to a new lane at 0:00 → volume −14 dB → **W** at the edit's end | Score it from your library |
| 7 | 34.2–39.0 | Sounds panel | Search "whoosh", preview, playhead to the podium cut, **+ Add to timeline** | Add the sound |
| 8 | 39.0–45.0 | Full workspace, playback | Play the edit from 10.3 s to 16.3 s: FINAL LAP excerpt → podium cut at 41.67 s with the whoosh → caster line over the music | Bring it together in Clippster. |

Timings are final, and each scene was fitted to its slot from the captured states (`work/timeline.json`).
