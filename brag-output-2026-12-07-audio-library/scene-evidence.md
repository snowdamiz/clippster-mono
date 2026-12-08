# Scene-to-source evidence: Clippster audio library film (31 s cut, with editor)

Source: `clippster-mono` at `a84cc52` (Mon Dec 7 11:46 2026 −0800), read on 2026-12-07. Paths are relative to the repo root.

## How the screens were produced

- **Real components, unmodified:** `client/src/pages/AudioLibrary.vue`, `components/AudioPlayer.vue` → `components/media/AudioPlayerBar.vue`, and the video editor's `editor/components/EditorLayout.vue`, including `panels/AssetsPanel.vue`, `panels/assets/AudioLibraryView.vue`, the timeline, the preview renderer and the properties panel. They're mounted by a Vite harness (`work/harness/`, not shipped) inside app chrome copied from `App.vue` and `DashboardSidebar`.
- **Real database logic.** Tauri's `plugin:sql` was answered by an in-memory SQLite (sql.js) with:
  1. every migration registered in `client/src-tauri/src/lib.rs`, in order (the 3 FTS5 virtual tables became plain tables, because sql.js has no FTS5);
  2. the app's own `healSchema()`, exactly as `App.vue` runs it at startup.

  **Correction to the first cut's evidence:** `lib.rs` does **not** register migrations 095–097. The `downloaded_audio`, `audio_playlists` and `audio_playlist_items` tables are created by `services/database/schema-healing.ts` (section "Migrations 095-097"). Every query on screen is the app's own: `downloaded-audio.ts`, `audio-playlists.ts`, and the editor's storage adapter `editor/storage/tauri-storage-adapter.ts`.
- **Real playback state.** The library player uses a real `HTMLAudioElement`. The editor uses its own `PlaybackManager`. Each frame records the measured `currentTime` or editor time, and the film shows it at that time.
- **Mocked at the boundary (documented):**
  - Native file dialog.
  - `upload_audio_file`, mirroring `audio_download.rs`.
  - `copy_file_to_project_media` / `save_editor_media_file`, returning `…\editor-media\<projectId>\<fileName>` as `storage.rs` does.
  - `get_video_server_port` → the harness dev server, which emulates the app's localhost `/video/<base64url path>` media server by mapping file names to the demo media.
  - `probe_video_duration` and `extract_audio_to_file`. The demo clip has no audio stream, so the mock returns ffmpeg's own "Output file does not contain any stream" error, which the app handles. For audio files, the mock hands back the source instead of an extracted copy.
  - `read_file_as_data_url`.
  - `plugin:fs` reads fail, so the app falls back to its `/video` URL path.
  - The auth store.
- **Fixtures:** five library tracks pre-inserted as earlier uploads. An editor project, "Night Stream Highlights", created off camera through the editor's own APIs (`project.createNewProject`, `media.addMediaAsset`, `timeline.insertElement` with `buildVideoElement`), holding one original 20 s demo clip.
- **Not used:** YouTube acquisition (`DownloadAudio.vue` / yt-dlp). No licensing claim is made about downloaded music.

## Demo media

- **Audio:** `scripts/gen_tracks2.py`, six original synthesized tracks, CBR 192k. UI durations and sizes come from ffprobe of the same files (Night Shift Loop 1:12 · 1.6 MB, Afterglow Intro 0:48 · 1.1 MB, and so on). v1 tracks were replaced for being harsh. Durations and byte sizes are identical, so the labels didn't change.
- **Video:** "Night Stream Highlight.mp4", 20 s, ffmpeg `gradients` source plus light noise. Original, no third-party footage.
- **Soundtrack:** score only (`scripts/music.py`, original, 120 BPM). **The demo tracks' audio isn't in the film**, at the user's request. Mix: −19.7 LUFS, −8.1 dBFS peak; every section averages about −20 dB.

## Scenes

| # | Time | On screen | Source | Verified |
|---|---|---|---|---|
| 1–2 | 0–3.6 s | **Upload audio** → "Night Shift Loop · 1.6 MB · 1:12" at the top → "Upload Complete / Uploaded: Night Shift Loop" | `handleUploadAudio` → dialog `open` → `uploadAudioFile` → `invoke('upload_audio_file')` → `createDownloadedAudio` | IPC log: `plugin:dialog|open`, `upload_audio_file {title:"Night Shift Loop"}`. Row inserted. |
| 3 | 3.6–6.3 s | Row → player bar "Night Shift Loop 0:00…1:12" → **Pause** | `playAudio` → `useAudioPlayer.playPlaylist` → `AudioPlayerBar` | Measured 0.17 → 2.52 s; Pause clicked at 2.525 s (film 6.27 s). No waveform in the library UI, so none is shown. |
| 4 | 6.4–9.5 s | 4 checkboxes → "4 selected" → Add to playlist → **New playlist** → name/description → **Create** → card "Stream Night B… · 4 tracks" | `toggleAudioSelection`, `addSelectedToPlaylist`, `createPlaylist` → `createAudioPlaylist` + `addAudioToPlaylist` × 4 | DB positions 0–3 = tick order |
| 5 | 9.9–13.7 s | Detail modal; drag Afterglow Intro 4→1, Victory Lap Sting 3→4; Close; reopen | `handleMouseDown/Enter/Up` → `reorderPlaylistItem`; `getPlaylistItemsWithAudio ORDER BY position` | Reopened rows = DB: Afterglow Intro, Night Shift Loop, Low Tide Bed, Victory Lap Sting |
| 6 | 13.9–18.2 s | Search "tide" → Low Tide Bed plays → search cleared | `filteredAudio`, `playAudio` | Measured 0.20 → 3.69 s |
| — | 18.3 s (dip) | *(cut)* The library player was stopped with its real **Stop** button, and the editor screen was shown | — | Off camera |
| 7 | 18.3–21.8 s | Editor: Media **+** ("Import media") → modal **Import media** → **Audio** tab → "6 tracks · 1 playlist" → **Stream Night Beds** → rows in saved order → **Add** on Afterglow Intro | `AssetsPanel.vue` (`showMediaDialog`, `importTabs`), `AudioLibraryView.vue` (`openPlaylist` → `getPlaylistItemsWithAudio`; `addLibraryAudioToProjectMedia` → `copy_file_to_project_media` → `hydrateVideoFileFromLocalUrl` → `editor.media.addMediaAsset`) | Editor playlist rows: "Afterglow Intro 0:48 · 1.1 MB", "Night Shift Loop 1:12 · 1.6 MB", "Low Tide Bed 2:05 · 2.9 MB", "Victory Lap Sting 0:21 · 493.6 KB". Project assets afterwards: Night Stream Highlight (video, 20 s) and Afterglow Intro (audio, 48.04 s, path under `editor-media\<project>\`). |
| 8 | 21.9–23.6 s | Drag the Media tile to the timeline → new **Audio track** with the editor's waveform | `AssetTile` `@pointerdown` → `startDrag` (`usePointerDrag`) → timeline drop | Track list after drop: Main Track [Night Stream Highlight 0–20 s], Audio track [Afterglow Intro, start 0]. The waveform is the editor's own (`waveformService` peaks from the audio file). |
| 9 | 23.6–25.2 s | Click the clip → Properties "Afterglow Intro · Duration 0:48.04"; drag the right trim handle → snaps to the video's end → "0:20.00"; timeline total 00:00:20:00 | `TimelineElement.vue` resize handles (`isSelected`, `handleResizeStart side:'right'`), snapping | Final element: start 0, duration 20, trimEnd 28.03 s |
| 10 | 25.3–28.5 s | **Play** (timeline toolbar) → playhead and preview canvas advance | `TimelineToolbar.vue` `toggle-play` → `PlaybackManager` | Measured editor time 0.56 → 3.67 s, shown at matching film times. Silent in the film. |
| 11 | 28.5–31.0 s | End column over the edit | Overlay + `logo.svg` | — |

## What this does and doesn't claim

- Music gets into an edit **only when the user adds it**: Import media → Audio → **Add** copies the file into that project's media, then the user places it on the timeline. Nothing is inserted into projects automatically, and the film shows each step.
- The film doesn't show the AI video tools, and it doesn't imply any library integration beyond the one above.

## Findings worth a ticket (observed, not shown)

1. **"Created & Added" toast says "added track"** for a bulk add: `createPlaylist` checks `selectedAudioIds.size` after `addToPlaylist` has cleared it.
2. **Uploads never show "Uploaded" or artwork:** `uploadAudioFile` stores `platform` as NULL (Rust returns "Upload"), and uploads get no thumbnail.
3. **No standalone "New playlist" on the library page.** The editor's Audio tab has one.
4. **Audio library tables live only in `healSchema()`.** Migrations 095–097 exist as files but aren't registered in `lib.rs`, so the tables depend on schema healing running before first use.
5. **Seek uses the DB duration** (`AudioPlayer.handleSeek`), which is null if ffprobe failed. `extract_audio_metadata` joins `ffprobe` without `.exe`, which is worth checking on Windows.

## Output checks

- `clippster-audio-library.mp4`: H.264 High 1920×1080, 30 fps, **930 frames = 31.000 s**, AAC 48 kHz. Frame 0 = poster (30.6 s).
- Decoded frames 0, 112, 300, 549, 600, 690, 760, 840, 929 match the source renders (mean abs diff 1.0–1.6 of 255).
- Library order = DB order at every step. The editor playlist shows the same order. The editor's final track data matches what's on screen.
