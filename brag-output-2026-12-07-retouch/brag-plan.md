# /brag plan: Clippster Image Editor, retouch tools

**Skill:** `/brag-lite` isn't installed and isn't in `latent-spaces/brag` (checked at `06379432`, 15 Nov 2026). This film follows the repo's current lightweight skill, `skills/brag-slim/SKILL.md`.
**Format:** 25.0 s · 1920×1080 · 30 fps (750 frames) · H.264 + AAC.
**Tone:** `default` (punchy, clean), with readable holds on each tool's settings.

## What it is, who it's for
Clippster's Image Editor is the thumbnail and cover editor inside the creator app. It uses a Photoshop-style tool rail. This film shows that it can do real pixel retouching, not only layout. The audience is streamers and editors who make thumbnails and don't want to switch to another app to clean up a product shot.

## Angle
"Lint. Shadow. Backdrop." One product photo goes through three real retouch operations to an exported thumbnail. Every edit is driven by real pointer input on the real editor, and every pixel change on screen came from that edit.

## Hook (0–2.5 s)
The untouched photo in the editor, with small callouts on the three problems: *backdrop*, *shadow*, *lint*. Headline: **Clean up a product shot**.

## Highlights
1. **Magic Eraser** (Tolerance 32→56, Contiguous). One click on the backdrop removes the connected near-matching pixels. The contact shadow is outside tolerance, so it stays. The film says so.
2. **Background Eraser** (Size 64, Hardness 100 %, Tolerance 96, Sampling *Once*, Limits *Discontiguous*). One stroke under the base. The live checkerboard preview shows the shadow going, and the black base is outside tolerance and stays.
3. **Lasso → Clone Stamp** (Size 22, Hardness 70 %). A lasso inside the body near its curved edge, Alt-click a clean source 40 px above, then one stroke over the lint. Clone Stamp has no live preview and commits on release. The film shows the stroke path, then the real result appearing at release.

## Punchline
Show the hidden backdrop layer, add a "NEW MIC" headline (Montserrat Black 120), then Export → PNG → **Save and export** → *Export complete*. A before/after wipe compares the original photo with the PNG the export wrote. End card: Clippster wordmark, "Image Editor", and the three tool names.

## Visual identity
Real UI screenshots from the running client (Inter UI, dark theme, brand `#38bdf8`). Film captions use Inter on the app's panel colors. Annotations (brush footprint ring, clone sample ring, stroke trail, click ripples, cursor) are drawn by the compositor and are thin and subtle.

## Music
96 BPM (beat 0.625 s, bar 2.5 s, 10 bars = 25 s), D minor (Dm–B♭–F–C). Every cut sits on a beat. UI sounds are quantised to the 1/16 grid and pitched to the key.

## Storyboard (beats @ 96 BPM)
| # | Time | Beats | Scene | Shots |
|---|---|---|---|---|
| 1 | 0.000–2.500 | 0–4 | Hook: original photo, problem callouts, headline | 1 |
| 2 | 2.500–6.250 | 4–10 | Eraser flyout → Magic Eraser → Tolerance 56 → click backdrop → checkerboard | 2–15 |
| 3 | 6.250–10.000 | 10–16 | Flyout → Background Eraser → settings → one stroke under the base (close-up) | 16–82 |
| 4 | 10.000–16.250 | 16–26 | Lasso inside the body → Clone Stamp → Alt-click source → stroke → release | 83–148 |
| 5 | 16.250–19.375 | 26–31 | Show backdrop layer, Type tool, "NEW MIC", Montserrat Black 120 (sped up) | 149–171 |
| 6 | 19.375–21.250 | 31–34 | Export image → PNG · Save and export → Export complete | 172–176 |
| 7 | 21.250–23.125 | 34–37 | Before/after wipe: original photo vs. exported PNG | rasters |
| 8 | 23.125–25.000 | 37–40 | End card | — |

## Fixtures and stand-ins (disclosed)
- `mic-shoot.png` is a staged, rendered studio-mic photo made for this film. It is not a real product or brand. `studio-backdrop.png` is a staged backdrop image.
- The project name is "Untitled Design". The Save dialog path is the harness's fictional `C:/Users/creator/Desktop`.
- No personal data, tokens or real customer data appear.
