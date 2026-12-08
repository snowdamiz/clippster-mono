# Clippster — Quick vs Editable thumbnails · product film plan

**Idea:** *A finished thumbnail—or room to make it yours.*
**Format:** 30 s · 1920×1080 · 30 fps · 120 BPM (beat = 0.5 s, bar = 2 s). Every cut and click lands on the 0.25 s grid.
**Tone:** `polished` — real app recording, elevated with camera moves, a cursor, and restrained captions.

## What it is (from the code)

- **One sentence:** Clippster's AI Image Creator makes YouTube-style thumbnails in two separate workflows, picked when you create the project.
- **Who it's for:** stream clippers and creators who need a thumbnail fast, or one they can keep tweaking.
- **The difference:** **Quick** returns finished flat candidates with the hook text baked into the pixels (`build_quick_prompt` asks the model to "Bake bold hook text INTO the image"; the controller asks for 2 candidates). **Editable** returns a text-free background plate (checked by a vision QA pass, `validate_plate_no_text`) plus a JSON recipe, which `acceptEditableThumbnail` turns into live text layers in the Image Editor.
- **Visual hook:** the real "New project" dialog's two tiles, *Editable — Text-free plate + live text layers in Image Editor* and *Quick — Finished flat thumbnail with baked hook text*.
- **Share caption:** "Two thumbnail workflows in Clippster: Quick hands you a finished image; Editable hands you live text layers."

## The fictional brief used for both projects

> Video: "I Climbed Mount Cinder Overnight." Hook text: 12 HOURS UP. Me small on the ridge at sunrise, crater glowing, text on the right.

The two projects are created separately ("Mount Cinder — Quick" and "Mount Cinder — Editable") and run the same discovery chat. The artwork in each project is different on purpose. Nothing says the two runs produce matching art.

## Storyboard

| # | Time | Beat | On screen (real UI unless noted) | Caption / overlay |
|---|---|---|---|---|
| 1 | 0.00–4.75 | Hook | AI Image Creator → **New project** → **Thumbnail**. The camera pushes in on the *Thumbnail workflow* row (Editable / Quick tiles). | Headline: "A finished thumbnail—or room to make it yours." (2.0–4.6 s) |
| 2 | 4.75–12.25 | Quick | Pick **Quick**, name it, **Create**. Type the brief and send. The plan card and **Generate quick thumbnail · 4 credits** button appear. Then *Generating thumbnail… Creating candidates*, then 2 candidates and the full preview. The cursor clicks on the hook text and nothing gets selected (it's an `<img>`). **Accept & save to library** → *Accepted*. | Tag "1 · Quick". The tag "Sped up · sample artwork staged for this demo" stays on from Generate through the reveal. "Quick: text baked into the image" |
| 3 | 12.25–14.75 | Transition | Zoom out, then a hard cut on the downbeat to the project list, which now shows the *Mount Cinder — Quick* tile. **New project → Thumbnail → Editable**, name it, **Create**. | Tag "2 · Editable". "New project, same brief" |
| 4 | 14.75–18.75 | Editable | Same brief and plan. **Generate editable thumbnail · 4 credits** → *Building plate + recipe…* Results show the feed preview, the **text-free background plate**, and the *Text layers* recipe list (12 HOURS UP · Montserrat · 100px). **Accept editable** → **Open in Image Editor**. | "Editable: text-free plate + recipe" (plus the same sped-up / sample-artwork tag) |
| 5 | 18.75–25.00 | Make it yours | Image Editor, where Layers lists *Background plate · cta · hook*. Select **hook**. Rewrite *12 HOURS UP* → *I MADE IT!*, drag it on the canvas, and set Color to #FFD23F with the Hex field. | Step labels: "Rewrite" · "Reposition" · "Restyle" |
| 6 | 25.00–26.75 | Export | **Export image** → *PNG · Save and export* → *Export complete*. | — |
| 7 | 26.75–30.00 | Payoff | Decorative end card, separate from the app UI: the Quick candidate (flat) beside the PNG the editor actually exported. Clippster mark. | "Quick: finished image" · "Editable: live text layers" |

Shape: Hook (S1) → Reveal (S2) → highlights (S4, S5) → punchline (S7).

## Visual identity (from the source)

- App chrome is the real client: `src/styles/theme.css` (canvas `#0a0c10`, panel `#0e1015`, brand `#38bdf8`) and Inter (`--font-sans`).
- Thumbnail type uses Montserrat Black/ExtraBold from `client/public/fonts`.
- Overlays (captions, tags, end card) sit outside the app surface in brand-cyan/neutral pills. They are never drawn to look like app controls.

## Sound

120 BPM in B minor (Bm–G–D–A). Soft kick/clap/hat, a sub bass, a pad and a light pluck. UI clicks are short tuned blips on the grid. Typing is a quiet tick bed. Transitions use one beat-long filtered swell. Everything is synthesized from the first frame on one grid and mixed under the music.

## Honesty rules applied

- The app surfaces are real Vue components from the repo, running against a fixture backend. **The images are staged sample artwork, not generations.** The film says so whenever results are on screen.
- Waiting and typing are sped up, and the film says so.
- Quick's text is shown as non-selectable pixels. The film doesn't claim Quick can't be edited later: the Quick results view has *Post-gen tools* (AI edit, BG replace, Upscale…).
- The two projects are created separately, so the film doesn't imply one operation makes both.
