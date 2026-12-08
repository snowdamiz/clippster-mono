# Scene-to-source evidence: "Bring media and sounds into the edit"

Source: `clippster-mono` at `a84cc52e` (2026-12-07 11:46 −0800), read 2026-12-07. The working tree had one unrelated uncommitted file (`editor/lib/commands/transcript/delete-transcript-words.ts`), which the film doesn't touch. **No production code was changed.** Paths are relative to `client/src/` unless noted.

## How the screens were produced

- **The real app.** A Vite harness (`work/harness/`, not shipped) mounts the real `pages/OpenCutEditor.vue` route with `?projectId=vep-neon-recap`. That loads the edit through the real `editor/bridge/project-loader.ts` (`loadClippsterProject`, the "new OpenCut project" branch), and from there the real `EditorLayout`, `EditorCore`, `AssetsPanel`, the import views, `PreviewPanel` (real decode and compositing), and `Timeline` (real filmstrips and waveforms). It runs on the client's own CSS, fonts, icons and dependencies, in headless Chrome at a 1600×900 window and 2.4× pixel density.
- **Real input.** Playwright sends real mouse moves, clicks, pointer drags (`usePointerDrag` → `useTimelineDragDrop`), key presses (Q, W, Escape) and typing. Every edit runs through `editor.command` / `editor.timeline.insertElement`. The editor model was read back after each step (`work/cap/meta.json`).
- **Real persistence logic.** The `plugin:sql` calls ran the app's own queries against an in-memory SQLite (sql.js). It was built from every migration registered in `src-tauri/src/lib.rs`, plus 095–097 (audio library tables). sql.js has no `fts5`, so 14 FTS statements were skipped. That's why the Built clips **transcript** search isn't shown.
- **Real file work, behind the IPC boundary.** The Tauri commands for files were answered by `work/backend.mjs`, a stand-in for the Rust side that does the actual work in a sandbox folder laid out like a Windows install (`C:\Users\demo\…`):
  - `extract_clip` runs FFmpeg with the same arguments as `src-tauri/src/video/ffmpeg/clip_extraction.rs` (input seek, libx264 veryfast CRF 18, AAC 192k, faststart).
  - `copy_file_to_project_media`, `read_file_as_data_url`, `plugin:fs|read_file`, `probe_video_duration` and `extract_audio_to_file` (used for waveforms) work on the real files.
  - The localhost video server (`/video/<base64url>`) serves byte ranges.
  - Every call is logged in `work/ipc-log.jsonl`, with its duration.
- **Mocked at the boundary (disclosed):**
  - The native file dialog (`plugin:dialog|open`) returns the two demo paths. The OS dialog isn't Clippster UI. In the film, a chip names the picked files.
  - `editor/lib/freesound-api.ts` is replaced by `work/harness/mocks/freesound-fixture.ts`. It has the same exports and the same result shape, with four sounds synthesized for this film and username `clippster_demo`. **No Freesound search or preview request was made.** The film says so on screen for the whole Sounds scene.
  - `download_library_audio` copies the fixture file instead of downloading it.
- **Post-production overlays:** camera crops and zooms, cursor, click ripples, the dragged-tile ghost, highlight rings, captions, keycaps, the chips, and the end card. Time between captured states is compressed. No UI state was drawn by hand.

## Demo media (all owned, made for this film)

| Asset | How it was made | Facts the UI shows |
|---|---|---|
| `neon-drift-finals.mp4` (full recording) | `work/footage.py`: procedural PIL drawing, 1280×720/30. Audio: synthesized engine and crowd, plus caster lines in Kokoro TTS (`am_michael`) written for the film | 3:12 (192.0 s) |
| Clips Inside-line overtake / Pit lane chaos / Wall-ride save | Fixture rows in `clips` (unbuilt, `build_status='pending'`) on the recording's timeline | 1:24–1:29 (0:05), 0:38–0:44, 2:10–2:16 |
| Build "Photo finish" (16:9) | FFmpeg cut of 184.4–189.4 s with a burned-in caption, like a flattened build output. `clip_builds.build_number = 1` | 0:05 |
| Builds "Harbor jump", "Clean split" (9:16) | Same generator, other palettes | 0:04 each |
| `podium-card.png` | Drawn with PIL, 1920×1080 | — |
| `caster-call.wav` | Kokoro TTS line, "And that's the championship! Number seven, Volt!" | 0:02 (2.78 s) |
| Hype Countdown | **Re-voiced for this film** (`music_v2.py`, v2: bass 55–98 Hz, pads A3–E4, melody A4–E5, low-passed 2.2 kHz). The earlier film's v1 file placed every note 3–5 octaves too high, which is why the first cut sounded piercing | 0:36 · 846.2 KB |
| Victory Lap Sting, Night Shift Loop, … | Synthesized for the earlier Clippster audio-library film (`gen_tracks2.py`). Listed only; not played | as shown |
| Finish line whoosh (+ 3 more) | Synthesized here. v2 whoosh: band-passed noise sweep ≤ 1.8 kHz, low-passed 2.2 kHz, soft sub thump | 0:01 |

Every name (drivers, projects, the channel) is fictional. No customer media, real projects, credentials or personal paths appear.

## Scenes

| # | Film time | On screen | Code path | Verified result |
|---|---|---|---|---|
| 1 | 0.0–4.2 | Empty "Neon Drift recap" edit, then **Import media** (+): Upload · Built clips · Projects · Audio · Images | `AssetsPanel.vue` L64–72 `importTabs`. Modal title "Import media", description "Add clips, project videos, audio and images to this edit." | Labels and order match the code exactly |
| 2 | 4.2–11.4 | **Projects** → Neon Drift Finals → Full video section + Clips (3) → click **Inside-line overtake** → "Extracting video…" → added (ring + check, hover reads "Add to timeline") → click again → clip at 0:00 on the Main Track | `ProjectClipsView.vue`: `selectProject`, `unbuiltClips` (excludes completed builds), `addClipToEditor` → `get_editor_clip_extract_path` → `extractUnbuiltClipSegmentToPath` → `extract_clip`, then `hydrateVideoFileFromLocalUrl` → `editor.media.addMediaAsset`. Second click → `addToTimeline` (playhead, `placement:auto`) | FFmpeg ran 1.95 s (IPC log). Tile busy for 2.5 s; the film shows it in 1.5 s and says so. Model: `Inside-line overtake` start 0, dur 5 |
| 3 | 11.4–16.8 | **Built clips** (3) → click **Photo finish** (16:9 tag, 0:05, project sublabel) → added → close → drag the media-bin tile after the first clip | `BuiltClipsView.vue`: `getCompletedBuildEntries`, `addBuildToEditor` (the build **file** only; no layers or project state). Media bin `AssetTile` `@pointerdown` → `startDrag` → timeline drop zone → `executeMediaDrop` | Asset name "Photo finish (16:9)". Model: start 5, dur 5. The build's burned-in caption is part of its pixels; nothing is editable beyond trimming |
| 4 | 16.8–22.8 | Projects → **Entire project · Full downloaded video · 3:12** → added as "Neon Drift Finals (Full Video)" → drag to the end → ruler click, **Q**, ruler click, **W** | `loadPrimaryRawVideo` → `resolveRawVideosForProject` / `pickPrimaryRawVideo`. `addFullProjectToEditor` adds the **raw recording file** as one video asset (also copied into the edit's media folder by `copy_file_to_project_media`). Q/W = `split-left` / `split-right` (`useEditorActions.ts` L107–139), acting on elements under the playhead | No tracks, effects or other editor projects are imported. The ruler clicks landed at 168.83 s and 13.0 s. Result: start 10.0, **dur 2.967**, trimStart 158.833 (the FINAL LAP banner). Element name gains "(right) (left)", as the app labels splits |
| 5 | 22.8–28.8 | **Upload** → Browse files → "Uploaded this session · Added to media" ×2 → media bin → drag podium-card.png to the end, then caster-call.wav onto a new audio lane | `UploadMediaView.vue` `browseFiles` → `plugin:dialog|open` (fixture) → `readFile` → `processMediaAssets` (image dimensions/thumbnail, audio duration) → `addMediaAsset` → `copy_file_to_project_media` | Processing finished in 1.2 s, too fast to catch the "Processing…" bar, so the film shows the finished list. Model: image start 12.967 (snapped to the excerpt's end), dur 5 (default). Caster start 13.4, dur 2.782 |
| 6 | 28.8–34.2 | **Audio** → playlist **Race Night Beds** → **Add** Hype Countdown (spinner) → media bin → drag to a new lane at 0:00 → select → Volume −14 dB → playhead to 17.97, **W** | `AudioLibraryView.vue` `openPlaylist`, `addLibraryAudioToProjectMedia` (`copy_file_to_project_media`; **media only**, no timeline action in this view). Volume: `AudioProperties.vue` "Volume in decibels" field. Trim: `split-right` on the selected clip | Model: gain 0.1995 (−14 dB), dur 17.967, the same as the edit's end |
| 7 | 34.2–39.0 | Left rail **Sounds** (separate from the dialog) → type "whoosh" → **Play** (pause icon, real `Audio` element) → ruler to 12.967 → **+ Add to timeline** | `SoundsView.vue`: `isFreesoundConfigured` (needs `VITE_FREESOUND_API_KEY`; the real app shows a setup notice without it), `searchSounds` (fixture), `playSound`, `addSoundToTimeline` → `download_library_audio` → `buildLibraryAudioElement` at the playhead. It never enters the media bin | Searches made: "popular" (on mount), "whoosh". Model: Finish line whoosh start 12.967, the exact podium cut |
| 8 | 39.0–45.0 | Playback of the edit from 10.30 s to 16.30 s: FINAL LAP excerpt → podium card. The whoosh starts on the cut at film 41.67 s and peaks 0.42 s later → caster line over the music → end card "Bring it together in Clippster." | Frames captured by `playback.seek` per frame, with `getIsPlaying` reporting true so the transport shows Pause | See "Audio" |

## Final edit (from `final_model`)

| Track | Element | Start | Dur | Trim start | Gain |
|---|---|---|---|---|---|
| Main | Inside-line overtake | 0 | 5 | 0 | — |
| Main | Photo finish (16:9) | 5 | 5 | 0 | — |
| Main | Neon Drift Finals (Full Video) (right) (left) | 10 | 2.967 | 158.833 | — |
| Main | podium-card.png | 12.967 | 5 | — | — |
| Audio | caster-call.wav | 13.4 | 2.782 | 0 | 1.0 |
| Audio | Hype Countdown (left) | 0 | 17.967 | 0 | 0.1995 (−14 dB) |
| Audio | Finish line whoosh | 12.967 | 1.332 | 0 | 1.0 |

## Audio

- **Revision 2 (this cut).** The first cut's music came from `gen_tracks2.py`, which places notes 3–5 octaves too high: "bass" at about 1.4 kHz, pads at about 3.5 kHz, melody at 6–12 kHz. Its UI ticks were 1.3–1.8 kHz beeps, and the playback section came in about 11 dB louder than the score. All three are fixed. Because Hype Countdown is a library track that appears in the edit, its file was replaced with v2 (same title, still 0:36), and the whole editor session was **re-captured** so the timeline waveform matches what plays. The re-captured edit has the same elements, times, trims and gains as before.
- **0–39 s:** score v2 (`music_v2.py`) at 100 BPM, A minor (Am F C G), the same tempo, key and progression as Hype Countdown. Soft low clicks (330–520 Hz) on clicks, drops and keys. Energy above 2 kHz in the score sections measures −68 to −77 dBFS (v1: about −31).
- **39–45 s:** the edit's own sound, rebuilt sample for sample from the element list above (`work/mix.py`). The score fades out by 39.6 s. The playback section is level-matched to the score (−22 dBFS RMS), with a gentle master low-pass and high-shelf on the synthesized caster voice's sibilance. Final file: −21 LUFS integrated, true peak about −1 dBFS.
- **Music under the voice:** in the caster span, the music bed sits about 17 dB under the voice, because the clip is set to −14 dB in the edit.
- **Whoosh:** the whoosh element starts on the podium cut (edit 12.967 s, film 41.67 s). This was checked in the encoded file: the cut is between frames 41.60 and 41.75. Its swell peaks 0.42 s into the sound.

## Checks on the encoded file

- `clippster-media-import.mp4`: H.264 1920×1080, 30 fps, **1350 frames**, 45.000 s, AAC 192k. Frame 0 is the poster.
- Frames were spot-checked at 18 times, including both sides of the podium cut. Every scene matches the captured state and the model above.

## Limitations and honest notes

- The film runs on a fixture database and a sandboxed stand-in for the desktop side, not the packaged desktop app. Rendering, editing, decoding, extraction and file copies are real. The project list, clips, builds and library rows are fixtures.
- Freesound isn't shown live. The availability rule (`VITE_FREESOUND_API_KEY`) is real, but the results are a fixture. The film makes no licensing claim about Freesound or library audio.
- The Upload filter lists many extensions. The film doesn't claim every listed format decodes. Files that fail are marked "Could not import this file" (`UploadMediaView.vue`).
- Built clips search also matches transcript text in the app (FTS). That isn't shown because the harness DB has no fts5.
- Time is compressed between captures: the extraction wait (labelled on screen), dialog open and close, and processing.
