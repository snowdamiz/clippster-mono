# Clippster — recorded-video clipping showcase

**Skill:** `/brag-lite` is not installed; this follows `/brag-slim` from github.com/latent-spaces/brag (the current lightweight skill).

**Angle:** a three-hour local recording goes in through the real desktop flow and one built 9:16 clip comes out. Every product screen is the Video library's own flow (`client/src/pages/Projects.vue`), and every step is labelled as what it is: source segment → detected clip → built file.

**Acquisition path (one):** local video import via **Video library → New project → "Select videos from computer"** (`ProjectDialog.vue` → `handleProjectSubmit` → `processVideoFile` → Tauri `copy_video_to_storage` + `generate_thumbnail`). With more than one file the app creates a parent project and one child project per file, which the folder dialog calls **Segments**. The Download Video / VOD path (`StreamVods.vue`) is not used and is not shown.

**Tone:** polished / app-store. 1920×1080, 30 fps, 25.0 s, 120 BPM (beat = 0.5 s). All scene cuts fall on beats.

**Visual identity:** the client's own compiled Tailwind v4 stylesheet (`src/style.css` + `styles/theme.css` + `styles/tailwind-theme.css`, Tailwind 4.1.18, `tailwindcss-animate`), Inter / JetBrains Mono (`--font-sans` / `--font-mono`), lucide icons (the app uses `lucide-vue-next`), brand `#38bdf8`, AI violet `#a78bfa`, canvas `#0a0c10`. Markup mirrors the components' class lists. Captions and the filmstrip hook sit **outside** the app window.

## Fixtures (fictional — no analysis service was run)

Detection results below are hand-written fixtures. Nothing here came from a real detection run, and the film says "Demo footage · illustrative results" on screen.

| Item | Value |
|---|---|
| Account | Sam Rivera (fictional) |
| Project | Saturday Speedrun Marathon |
| Source files | `marathon-part1.mp4` (1:04:12), `marathon-part2.mp4` (1:02:30), `marathon-part3.mp4` (58:41) — total 3h 5m 23s |
| Footage | procedurally drawn platformer + abstract facecam, made in the page |
| Prompt | Default Clip Detector (the name the dialog pre-selects) |
| Settings | Include subtitles on, TikTok Bold; Enhanced detection off; Clippster Skill off |
| Credit line | 186 credits (`ceil(11,123 s / 60)`, formula from the dialog); balance 600 is fictional |
| Detected clips | 7 (fixture); no virality or confidence values shown, since the fixture has none (the badges are conditional) |
| Chosen clip | #3 "Blindfolded skip on the first try", segment `marathon-part2`, 41:18 – 41:52 (0:34) |
| Build | 9:16 only, Platforms → Framing → Export → Add-ons, "Build 1 video" |

## Storyboard

| # | Time | Scene | Caption (outside UI) |
|---|---|---|---|
| 1 | 0.0–2.5 | Hook: three long filmstrips (the source files) slide in, then collapse to one highlighted interval. Motion graphic, not product UI. | Three hours of stream. / One clip out. |
| 2 | 2.5–6.0 | Video library → New project modal: name typed, three files listed in Source videos, Create project | Import the recording. |
| 3 | 6.0–8.5 | Toast "Project created … with 3 parts"; folder dialog, Segments tab with 3 segment cards and duration chips | Each file becomes a segment. |
| 4 | 8.5–12.0 | Library card hover → Detect clips; Detect clips modal: 3 segments, 3h 5m 23s, prompt Default Clip Detector, Include subtitles → TikTok Bold, Detect clips | Pick a prompt. Detect clips. |
| 5 | 12.0–14.5 | Button "Detecting...", card chip "Detecting…", toasts "Processing segment 1/2/3 of 3"; a TIME-LAPSE bar outside the UI compresses the wait; ends on "Detection Complete … Found 7 clips total." | The wait, compressed. |
| 6 | 14.5–17.5 | Folder dialog Clips tab: Found Clips 7, rows stagger in; #3 selected; preview plays the source segment from 41:18, shows clip name, segment name and detection reason | Review what it found. |
| 7 | 17.5–21.0 | Clip actions → Build clip; Export configuration: 9:16 selected → Add-ons step → Build 1 video; toast "Build started"; row shows building spinner | Build the one you want. |
| 8 | 21.0–25.0 | "Build Complete … Ready to publish!"; row moves to Completed with "1 file"; preview now plays the built vertical file (pillarboxed in the 16:9 player, subtitles burned in); Download menu: Downloads (1) · 9:16 #1. End card at 23.5. | Built. Ready to download. / Long recordings in. Clips out. |

## Sound

120 BPM, A minor. Soft kick on beats, closed hats on 8ths, sub bass on root notes, pad chords (Am–F–C–G), short pitched plucks in key on UI clicks, a filtered riser into the time-lapse and a resolve on "Build Complete". Synthesised in numpy; mixed with effects about 10 dB under the bed.
