# Clippster clipper directory: "Find the work. Meet the clipper."

**Skill:** `/brag-lite` is not installed, and the `latent-spaces/brag` repo has no skill by that name. I used its current lightweight skill, `/brag-slim` (commit `06379432`, 15 Nov 2026).

**Angle:** The film is told from the point of view of an organization (a fictional "Demo Studio" account) that needs a **gaming clipper who posts to TikTok and is available now**. It applies three real directory filters and watches the list shrink from 8 to 5 to 3 to 2. It then opens the top match and plays one of their portfolio clips inside the profile.

**Format:** 1920×1080, 30 fps, 25.0 s (750 frames), 120 BPM. Captions sit on beats.

**Tone:** clean and app-store style: product UI, a moving camera and short captions.

**Identity:** the real client pages, rendered with Clippster's own stylesheet (`style.css`, `theme.css`, `tailwind-theme.css`, `packages/profile-design/profile.css`). Colors: canvas `#0a0c10`, surface `#13161c`, brand `#38bdf8`, success `#34d399`. Type is Inter, the app's `--font-sans`. Icons are lucide icons, as the app renders them. The end card uses `logo-icon.svg` and `logo.svg`.

## Storyboard

| # | Time | On screen (real UI) | Caption |
|---|---|---|---|
| 1 | 0–3.0 | The directory with 8 fictional clippers. The camera eases in. | Need a **gaming** clipper for **TikTok**? |
| 2 | 3.0–5.0 | Specialties menu → **Gaming**. The list goes from 8 to 5: cards that drop out fade, the rest slide into place. | ✓ Specialties Gaming |
| 3 | 5.0–7.6 | Platforms menu → **TikTok**. The list goes from 5 to 3. | ✓ Platforms TikTok |
| 4 | 7.6–10.4 | **Available** toggle. The list goes from 3 to 2. Close-up on the "2 clippers" count and the active filters. | ✓ Available · 2 clippers left |
| 5 | 10.4–11.2 | The cursor clicks Nova Reyes's card, the camera pushes into it, and the scene dips through the canvas color into her profile (real router navigation). | — |
| 6 | 11.2–14.4 | Profile header. Rings mark **Available for work** and the **Gaming** tag. | **Gaming** specialist. **Available** for work. |
| 7 | 14.4–16.9 | The page scrolls to Work. A ring marks **TikTok** in the Platforms aside. | Posts to **TikTok** and YouTube. |
| 8 | 16.9–22.2 | Click the Featured clip. The real video modal opens and plays "1v3 clutch in the final circle". Close it with ✕. | — (the clip's own title and captions carry it) |
| 9 | 22.2–25.0 | The page scrolls back to the profile header. | **Find the work. Meet the clipper.** + Clippster logo |

A label reading "Demo data: fictional clippers and sample clips" stays in the bottom-left corner for the whole film.

## What is deliberately left out

- No AI recommendation, compatibility score or comparison view. The app has none of these.
- No hiring action is performed. The **Invite** buttons on the cards and the **Contact / Endorse** buttons on the profile are real: they render for a signed-in organization owner. The film shows them but never presses them. Contact appears in the final frame only because it is part of the verified profile layout. The fixture API also refuses every write (POST, PUT and DELETE).
- No Verified filter. Using one would put the platform's verified mark on a fictional person. The chosen profile, Nova, is **not** verified.
- No endorsements tab. Showing it would mean inventing testimonials from organizations.

## Sound

The score is original and was synthesized for this film: 120 BPM in A minor. It has a filtered pad intro, then kick, clap and hats from 2 s. A sub bass plays 8th notes over an Am–F–C–G progression. A pluck arpeggio comes in at the profile reveal (11 s). UI ticks sit under every real click, quantized to the 16th-note grid. Filter swells play into the profile cut and the clip. The track ends on a ringing chord at 24 s. The mix measures −13.8 dB mean and −1.1 dBFS peak.
