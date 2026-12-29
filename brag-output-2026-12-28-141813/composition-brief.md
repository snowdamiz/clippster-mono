# Hyperframes composition brief: Clippster Overlay Creator

- **Composition:** `composition/` (Hyperframes 0.10.80). `index.html` mounts seven scene files from `compositions/`: `hook`, `pick`, `make`, `ai`, `record`, `obs`, `end`.
- **Output:** `brag.mp4`, 1920×1080, 30 fps, 40 s.
- **Creative contract:** `brag-plan.md`.
- **LOOK:** near-black app canvas, white Inter 600, app cyan for the product, Silk mint for the design. The border is the only recurring graphic.

## Editing it
- **Copy:** edit the text in the scene files. Each caption word is a `<span>`.
- **Camera:** `pose(u, v, scale, screenX, screenY)` puts a point of the app's 1440×810 interface at a point on screen.
- **Narration:** each line is its own clip in `index.html`. The score, transitions and interface sounds are separate stems. `score-original.wav` is the unducked score; swap it in if you move the voice.
- **Preview:** `npx hyperframes preview` inside `composition/`. **Render:** `npx hyperframes render --quality delivery --output ../brag.mp4`.
- **UI footage:** `work/` has the harness and shot scripts that filmed the real components.

## Rules kept
No price, no "unlimited", no promise about other AI products. No generic dashboards, laptop mockups, 3D tilts or neon. No real account, OBS profile, server or customer data.
