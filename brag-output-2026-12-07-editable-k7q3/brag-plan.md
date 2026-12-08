# Clippster — Editable AI thumbnails · brag plan

Skill: `/brag-lite` is not installed and does not exist in `latent-spaces/brag`; this follows the repo's lightweight skill, `/brag-slim` (`skills/brag-slim/SKILL.md`).

**Format:** 1920×1080, 30 fps, 30.0 s (900 frames) — the user asked for 30 s, which overrides the skill's 15–25 s default.
**Tone:** `polished` — dark, quiet, the app's own design system; motion comes from the real flow.
**Music:** 120 BPM (one beat = 0.5 s = 15 frames). Every scene cut lands on a beat.

## What it is
Clippster's Thumbnail creator in **Editable** mode: generate a text-free background plate from your video's context, then edit the hook as live type in the Image Editor.

- **Who:** streamers / YouTubers who re-title and A/B their thumbnails.
- **What sets it apart:** the plate is QA-checked to contain no baked text (`validate_plate_no_text`, up to 2 attempts), and the hook arrives as a real text layer (`buildTextElement`), so a wording change is a keystroke, not a re-generation.
- **Hook:** "AI makes the art. You keep the words."
- **Share caption:** see `share-copy.txt`.

## Fictional subject (used everywhere)
Video: **"Lantern Tide — sub-10 attempt"**, a built clip of a speedrun of a made-up indie game, *Lantern Tide* (a lighthouse-climbing platformer). No real people, channels, or user data appear.

## Honesty rules for this film
- Real UI is mirrored from the source (class lists copied from the Vue components, compiled with the project's own `style.css` + Tailwind 4). The desktop app (Tauri) and the backend were not run.
- The **plate, keyframes, transcript, concepts, chat replies and recipe are documented fixtures** (`fixtures.json`). The plate is a procedurally painted, text-free illustration standing in for a model output. A footnote on screen says so in every scene that shows them.
- The processing interval is compressed and labelled on screen.
- Quick mode is **not** shown. The "From video → Generate" row (which forces `generation_mode: "quick"` server-side) and "Continue as editable" are deliberately not used.

## Storyboard (durations sum to 30.0 s)

| # | Time | Beats | Scene | On-screen caption |
|---|---|---|---|---|
| 1 | 0.0–3.0 | 6 | **Hook.** Finished thumbnail. The hook text lifts away, leaving the text-free plate, then drops back with a selection box: "Text · hook". | "AI makes the art. / You keep the words." |
| 2 | 3.0–6.0 | 6 | **New project.** `CreateAIImageProjectDialog`: click *Thumbnail* → "Thumbnail workflow" row appears with *Editable* pre-selected (default) → type "Lantern Tide sub-10" → *Create*. | "New Thumbnail project → Editable" |
| 3 | 6.0–10.0 | 8 | **Video context.** Workspace left rail → *Attach video* → `ThumbnailVideoPicker` → *Built clips* tab → tile → preparing: "Extracting keyframes…" → "Checking for existing transcript…" → "Video context ready" → video card with 8 frames · existing. | "Attach the video. Keyframes + transcript, prepared on your desktop." |
| 4 | 10.0–14.0 | 8 | **Concept + direction.** Concept list (auto-analyze) → select "The final jump" → assistant: "Locked concept… Ready to generate" + Thumbnail plan card → user adds direction in chat → *Generate editable thumbnail · 8 credits*. | "Pick a concept. Add your direction." |
| 5 | 14.0–17.0 | 6 | **Generate.** Results pane: "Generating thumbnail… Building plate + recipe"; chat status card. A compression badge marks skipped time. | "Plate + recipe. Plate QA rejects baked text." |
| 6 | 17.0–20.0 | 6 | **Review.** "Plate + recipe layers": feed preview (~200 px), Background plate, Text layers, Shape layers → *Accept editable* → *Open in Image Editor*. | "A text-free plate. Text as layers." |
| 7 | 20.0–26.0 | 12 | **Edit live type.** Image Editor (`/design-studio/edit`): Layers = hook, tag, accent_bar, Background plate. Click *hook* → selection box → Properties › Content "SUB 10?" retyped to "9:58!" → color swatch → gold → Transform Y nudged; canvas updates live. | "Select the hook. Rewrite it." → "Restyle it. Move it." |
| 8 | 26.0–28.0 | 4 | **Export.** Header *Export image* → `ImageExportDialog` (PNG · Save and export) → progress "Rendering at full resolution" → "Export complete". | "Export the finished thumbnail." |
| 9 | 28.0–30.0 | 4 | **End.** Exported thumbnail full frame, Clippster logo. | "Generated art. Editable hook." |

Readability: every caption stays settled ≥ 0.3 s/word after it is fully on screen.

## Visual identity (from `client/src/styles/theme.css`)
canvas `#0a0c10` · panel `#0e1015` · surface `#13161c` · raised `#191c23` · fg `#eef0f4` · muted `#959dab` · brand (sky) `#38bdf8` · AI `#a78bfa` · track-text `#a78bfa`. UI font Inter; hook layers Montserrat 900/800 (the recipe default family).

## Sound
120 BPM, A minor, soft four-on-the-floor, sub bass, airy pad, muted pluck. UI clicks and typing ticks pitched to the key and quantised to 1/16 notes; one soft riser into the generate step; a resolved chord on the end card.
