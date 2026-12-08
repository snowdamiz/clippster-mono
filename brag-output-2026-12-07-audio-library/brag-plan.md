# Clippster: the audio library, into the editor (31 s, 1920×1080, 30 fps)

Made with the **brag-slim** fallback from `latent-spaces/brag` (`skills/brag-slim/SKILL.md`). No `/brag-lite` skill was installed, and the repo has no `brag-lite`.

**What it is:** Clippster's desktop Audio library (`client/src/pages/AudioLibrary.vue`) keeps the audio you upload or download, plays it in the app-wide player, and groups it into saved, reorderable playlists. The video editor reads the same library and playlists through **Import media → Audio**.

**Angle:** an owned demo track goes in through **Upload audio**, gets previewed, joins a named playlist that's dragged into running order, and the library is searched and played. Then the same playlist is opened from inside the video editor: a track is **added** to the project's media, **dragged** onto the timeline, **trimmed** to the clip, and **played back**. Every on-screen state is a screenshot of the real components, driven with real clicks, typing and mouse drags.

**Revision notes:**
- The first cut (25 s) stopped at the library. The editor sequence was added at the user's request, and the film grew to 31 s.
- The demo tracks' audio is **not** in the soundtrack, at the user's request. The player and editor are shown playing silently over the score.

**Tone:** polished. **Identity:** theme tokens from `client/src/styles/theme.css` (`--canvas #0a0c10`, `--panel #0e1015`, `--brand #38bdf8`, `--fg #eef0f4`), Inter, lucide icons, `client/public/logo.svg`.

## Demo media (owned)

- **Six audio tracks**, synthesized for this film (`scripts/gen_tracks2.py`: soft sine keys and pads, no samples). Night Shift Loop is uploaded on screen. Afterglow Intro, Hype Countdown, Quiet Desk Ambience, Low Tide Bed and Victory Lap Sting are fixtures that start the film already in the library, as earlier uploads. They have no artwork (uploads never get a thumbnail).
- **One video clip**, "Night Stream Highlight" (20 s, an animated gradient made with ffmpeg's `gradients` source). It sits on the editor project "Night Stream Highlights" as the fixture starting state.

Playlist **Stream Night Beds**. Saved order after the two drags: Afterglow Intro, Night Shift Loop, Low Tide Bed, Victory Lap Sting. The editor's playlist view shows the same order.

## Storyboard

| # | Time (s) | Screen (real component) | Action | Caption |
|---|---|---|---|---|
| 1 | 0.0–2.0 | `AudioLibrary.vue` | Library under the headline | Your stream audio, / in one library. |
| 2 | 2.0–3.6 | **Upload audio** → new row + toast | Click; a filename chip stands in for the OS picker | Upload a track you own. |
| 3 | 3.6–6.3 | Row click → `AudioPlayerBar` | 0:00 → 0:02 of 1:12, **Pause** at 6.27 s (measured) | Preview it in the built-in player. |
| 4 | 6.4–9.5 | Checkboxes → `SelectionBar` → Add to playlist → New playlist | 4 ticks, name + description typed, **Create** | Select tracks. Save them as a playlist. |
| 5 | 9.9–13.7 | Playlist detail modal | Two grip drags, Close, reopen | Drag tracks into running order. → Order saved. |
| 6 | 13.9–18.2 | `SearchField` → row → player; search cleared | "tide" → Low Tide Bed plays | Search the library. Play a match. → Your collection, organized. |
| 7 | 18.3–21.8 | Video editor (`EditorLayout`) → Media **+** → **Import media** → **Audio** tab (`AudioLibraryView.vue`) → playlist → **Add** on Afterglow Intro | Track copied into project media | Pick it up in the video editor. |
| 8 | 21.9–23.6 | Media panel tile → timeline | Real pointer drag; new **Audio track** with waveform | Drag it onto the timeline. |
| 9 | 23.6–25.2 | Select clip → Properties; right trim handle | Snaps to the clip end: Duration 0:48.04 → 0:20.00 | Trim it to the clip. |
| 10 | 25.3–28.5 | Timeline **Play** | Playhead and preview advance (measured editor time 0.56 → 3.67 s) | Play it back with your edit. |
| 11 | 28.5–31.0 | End column | Window eases left | Audio library · Upload. Preview. Playlist. Edit. |

Poster: the settled end frame at 30.6 s, also baked in as frame 0.

## Sound

An original 120 BPM bed in F major at a steady level, with quiet ticks on clicks. No demo-track audio.

## Deliberate omissions (cuts)

- The OS file picker. A filename chip stands in for it.
- The bulk "Created & Added" toast, which wrongly says "added track". The film cuts to the settled state.
- Stopping the library player and navigating to the editor project. The film dips to black between the library and the editor.
