# Clippster: one real edit, project to export

**Angle:** Don't list features. Show one complete edit in Clippster's own desktop editor, from the project manager to the export dialog.
**Hook (0–1.85 s):** "One real edit in Clippster" over the real Video Editor project manager, with the Clippster app icon.
**Tone:** `default`, punchy and clean. 1920×1080, 30 fps, 25.0 s (750 frames). The music is 120 BPM and every scene boundary lands on a beat (0.5 s grid).
**Visual identity:** the real editor chrome, compiled from `client/src/style.css` and `fonts.css`. Brand colour `--brand #38bdf8`, panels `#0e1015` / `#0a0c10`, Inter. The logos are `client/public/logo.svg` and `logo-icon.svg`.
**Privacy:** fixture data only. The user is the fictional "Sam Rivera" (sam@example.com). The footage is two procedurally drawn clips from an invented arcade racer, "NEON LAP", with no real people, brands or games. Its facecam is an abstract avatar.

## Two routes, verified

| Route | Component | Role |
|---|---|---|
| `/video-editor` | `DashboardLayout` → `pages/VideoEditor.vue` | Project manager: lists, creates, renames and deletes `video_editor_projects` rows |
| `/editor?projectId=…` | `pages/OpenCutEditor.vue` (`noLayout`) | Editing workspace: `loadClippsterProject(projectId)` → `EditorLayout` |

How the handoff works: when you create a project, `handleProjectSubmit` calls `createVideoEditorProject(name)` and then `router.push({ path: '/editor', query: { projectId } })` (VideoEditor.vue:662–664). Opening an existing card uses the same push (`openProject`, :647–649). On the editor side, `OpenCutEditor` reads `route.query.projectId` and shows "Preparing editor workspace…" while `loadClippsterProject` runs (OpenCutEditor.vue:31–46). Its Back button pushes `/video-editor` again (:86).

## Storyboard

| # | Time (s) | Scene | What the real UI does | Caption |
|---|---|---|---|---|
| A | 0.0–3.5 | Open a project | Project manager → **New project** → name typed → **Create project** → manager tile → loader → empty editor | Create a project → the editor opens |
| B | 3.5–5.0 | Import | Media panel dropzone → file picker → mediabunny thumbnails for `ranked-run.mp4` (10 s) and `finish-line.mp4` (5 s) | Import footage |
| C | 5.0–8.0 | Place | Pointer-drag both clips onto **Main Track**. Filmstrips and waveforms load. Timeline 15.0 s | Drag clips onto the timeline |
| D | 8.0–10.5 | Trim | Playhead to 2.23 s, **Q** (split & remove left). The head ripples out, giving 12.77 s. Select the finish clip, playhead to 12.2 s, **W** (split & remove right), giving 12.2 s | Q / W trim the head and tail |
| E | 10.5–14.5 | Title | **Home**, Text panel → **Impact** preset (0–5 s on a new Text track) → select → Properties: content "FINAL LAP: P3 TO P1", Color #FACC15, Size slider 84→97, Y −150 | Add a title, style it in Properties |
| F | 14.5–16.0 | Transition | Select the finish clip → Transitions → **Glitch Blocks**, then marker at the cut (7.77 s). Click empty timeline space to deselect | Glitch Blocks at the cut |
| G | 16.0–20.5 | Play | **Home**, click **Play**. Preview renderer at timeline 0.0–1.2 s (title over P3), jump cut to 7.45–10.45 s (glitch cut → finish → "1ST") | Play the edit |
| H | 20.5–25.0 | Export | Header **Export** → step 1 (16:9) → **Next** → step 2 (High, 30 fps, MP4) → **Export video** → real progress 5 %→20 % ("Preparing overlays…" → "Encoding video…"), shown as a time-lapse | Export · MP4 · High · 30 fps, then "Capture ends at the hand-off to the native FFmpeg encoder" |

**Camera:** each scene starts on the full workspace and then pushes into the part of the screen where the action happens: the dialog, the Media panel, a drag that follows the clip down to the timeline, the trim points, the Properties panel and preview, the cut marker, preview plus timeline, and the export dialog. Zoom stays between 1.0× and 2.1×, with crops taken from 2× (3840×2160) captures.

**Sound:** a 120 BPM synthwave bed in A minor (Am–F–C–G) with kick, clap, hats, bass, pad and arp. The UI sounds are quiet A-pitched ticks for clicks and keys, plus soft whooshes 0.3 s before scene boundaries. In G the music ducks, and the edit's own clip audio plays using the exact timeline→source mapping from editor state: ranked-run source = t + 2.2333 s before 7.7667 s, then finish-line source = t − 7.7667 s.

**Edit as executed (from `EditorCore` state at `play_done`):**
- Text track: "FINAL LAP: P3 TO P1", 0–5.0 s, #FACC15, 97 px, Y −150
- Main Track: `ranked-run.mp4 (right)` 0–7.7667 s (trimStart 2.2333), then `finish-line.mp4 (left)` 7.7667–12.2 s (trimEnd 0.5667)
- Transition: glitchBlocks, 0.45 s, on the second clip
- Total: 12.2 s
