# Clippster AI Video Editor — "Describe the edit. Review the plan. Make it yours."

**Product (one sentence):** Clippster's AI Video Editor turns your own clips and images into a motion graphics video: you describe it in a chat, approve a scene-by-scene plan, let it build, then fine-tune it yourself and export.

**For:** streamers and creators who have footage and want a designed, edited video without keyframing it themselves.

**What sets it apart:** it plans with you before it spends anything. The plan separates *designed scenes* (motion graphics the AI makes) from *your footage*, building only happens when you press Build, and every block of the result is editable on a real timeline.

**Angle:** one continuous project, start to export. A fictional streamer (`nova_plays`) brings three gameplay clips and one key-art image and asks for a Season 3 premiere teaser.

**Tone:** `polished` with `app-store` pacing — clean, confident, one idea per scene. Clippster's own dark UI, Inter for UI-style captions, the app's brand blue `#38bdf8` (`--brand` in client/src/styles/theme.css) as accent.

**Format:** 1920×1080, 30 fps, 30.0 s (900 frames). Music 120 BPM (beat = 0.5 s, bar = 2 s); every cut lands on a beat.

**Share caption:** see `share-copy.txt`.

## Honesty rules for this film
- The first message produces a **plan**, not a video. The build is a separate, explicit, paid step (the button shows "· 10 credits" on screen).
- Build time is compressed and the film says so ("sped up" tag during the build).
- The refinement shown is a **direct edit** in Properties (local, no AI run). No caption claims AI changes are free.
- No music is generated: the project has no song, the chat greeting/plan never mention one, and the film's soundtrack is the film's own.
- No example video is used (optional; it would not strengthen this story).
- Demo data is fictional; the AI replies/build are staged fixtures (see `evidence.md`). The end card carries a small "Demo project" note.

## Storyboard (final timings; cuts on the 0.5 s beat grid — see `storyboard.jpg`)

| # | Time (s) | Picture (real UI state) | Camera | Caption |
|---|---|---|---|---|
| 1 | 0.0–3.5 | Brand open over the blurred finished workspace | slow drift | **Describe the edit. / Review the plan. / Make it yours.** (lines land on beats at 0.5, 1.0, 1.5; settled from 1.9 s) |
| 2 | 3.5–7.0 | Project grid → **New project** → **My media** → **Upload** (night-race.mp4, boss-arena.mp4, photo-finish.mp4, season-3-key-art.png) → "Do you want motion graphics?" = **Yes, animated scenes and graphics** → **Create** | full → dialog on the right, following each click | "Start with your clips and images." |
| 3 | 7.0–11.0 | Session page, AI chat: brief typed into the composer, **Send**, "Thinking..." | push into the chat rail | **Describe the edit.** / "Tell the AI what the video is for, in your words." |
| 4 | 11.0–15.0 | Plan card ("Here's the plan…") read top to bottom; one Designed scene row, one Your footage row, then a second Designed scene row highlighted | rail close-up | **Review the plan.** / "Every scene laid out before anything is built." |
| 5 | 15.0–18.0 | Click **Build this video · 10 credits** → Watching your clips → Planning the edit → Building your video → Checking my work | button → working steps | "Build when it looks right." + "Build time sped up" |
| 6 | 18.0–22.0 | Full workspace (chat, player, Properties, timeline with "Designed scenes" / "Your footage" lane tags) → the app's player plays the teaser 0.6→4.6 s in real time | full view → push into player | — |
| 7 | 22.0–25.5 | Click the "New tracks callout" block → Properties (Scene 4) → Second line retyped "Bigger bosses." → player shows the change | timeline → Properties → player + Properties | **Make it yours.** / "Edit any scene yourself." (off before the player is shown) |
| 8 | 25.5–28.0 | **Export** → Export video dialog → **Export video** → Rendering… → "Saved 1 video: C:\Users\nova\Videos\season-3-premiere-teaser.mp4" | dialog close-up | "Export it." + "Render sped up" |
| 9 | 28.0–30.0 | End card: Clippster mark + wordmark, "AI Video Editor", "Demo project data" | static | — |

## Sound
120 BPM, A minor. Soft four-on-the-floor kick from bar 2, closed hats on eighths, a warm saw/pad bed, a plucked arpeggio. Effects sit under the music in the same key: a muted tick per UI click, airy whooshes on camera pushes (filtered noise, timed to land on the beat), a soft chime on "plan arrives" and "saved". Typing is a quiet filtered tick per word. Fade in over the first beat, ring out on the end card.
