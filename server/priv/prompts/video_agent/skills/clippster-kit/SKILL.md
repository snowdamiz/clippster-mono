# Clippster kit

A shared look and a set of tested scenes. Use it for every designed scene and overlay unless the example or the user asks for a different look: it is how a video gets the finish of a hand-made product film.

## The style (set once, in the document)

Set `style` on the edit document. Every composition then reads it:

```json
"style": {
  "palette": { "bg": "#0B0C10", "surface": "#17181F", "text": "#FFFFFF", "muted": "#A3A7B5", "accent": "#7C6CFF", "accent2": "#FF5FA2" },
  "display": "Montserrat", "body": "Montserrat", "radius": 18, "motion": "snappy"
}
```

- Colours are `#rrggbb`; any you leave out use the defaults above. Pick the accent from the user's brand, media or request; keep `bg` dark unless the tone is bright.
- Fonts: `Bebas Neue`, `Montserrat`, `Roboto`, `Roboto Condensed`, `Roboto SemiCondensed`.
- `motion`: `snappy` (default, product and hype), `smooth` (calm, cinematic), `bouncy` (playful).

In CSS use `var(--kit-bg)`, `var(--kit-surface)`, `var(--kit-text)`, `var(--kit-muted)`, `var(--kit-accent)`, `var(--kit-accent2)`, `var(--kit-display)`, `var(--kit-body)`, `var(--kit-radius)`. Never hardcode a colour or font that the style covers; then one change to `style` restyles the whole video.

## Motion helpers

`window.kit` is loaded before compositions. Each helper adds to your timeline at a local time and needs no `immediateRender` care:

- `kit.rise(tl, targets, at, { y, duration, stagger })`: fade up into place.
- `kit.pop(tl, targets, at, { from, duration, stagger })`: scale in with a little overshoot.
- `kit.wipe(tl, targets, at, { from: "left"|"right"|"up"|"down" })`: reveal with a moving edge.
- `kit.slam(tl, el, at, { gap })`: letters slam in one by one; returns the time the last one lands.
- `kit.type(tl, el, at, { perLetter, caret })`: type text on.
- `kit.count(tl, el, to, at, { from, duration, decimals, prefix, suffix })`: count a number up.
- `kit.drift(tl, targets, duration, { scale })`: a slow push for the whole scene so nothing looks frozen.
- `kit.exit(tl, targets, at)`: fade and lift out.
- `kit.ease.out / in / inOut / pop`: the style's eases for your own tweens. `kit.v("accent")` reads a colour.

Read the placement length with `Number(window.__hyperframes.getVariables().__editorDuration)` and time exits from it. Finish exits at least 0.75 s before the end so a dissolve into the next shot never shows two layers of text.

## Scenes and overlays

Read one with `read_skill("clippster-kit/scenes/<name>")`, then write it to `compositions/` unchanged or adapted:

- `kit-title` (scene): Opening title: small kicker, a big headline whose letters slam in, a gradient underline, an optional line below, drifting colour glows behind. Variables: text, kicker, sub.
- `kit-statement` (scene): One or two big statement lines that wipe up (the second in the accent colour), an optional step badge and small line. Product films: "Describe the edit." Variables: text, line2, step, sub.
- `kit-stat` (scene): A number that counts up inside a glowing ring, with what it counts below. Only for numbers the user gave you. Variables: value, prefix, suffix, text.
- `kit-device` (scene): A screenshot (photo variable) inside a floating app window that tilts into place, with a caption. Variables: screen (media:<photo id>), text, address.
- `kit-endcard` (scene): End card: optional logo photo, name, call to action and a link pill over a soft halo. Variables: text, cta, handle, logo (media:<photo id>).
- `kit-caption` (text overlay): Lower-third card with an accent bar, a line and an optional small line. Variables: text, sub, position (bottom-left, bottom-center, top-left).
- `kit-chip` (graphics overlay): Step chip ("1 · Describe") in a top corner for product walkthroughs. Variables: text, step, position (top-left, top-right).

Container units (`cqw`, `cqh`, `cqmin`) size everything from the frame, so the same file works for 16:9, 9:16, 1:1 and 4:5. Keep that when you adapt them. One visual system per video: reuse these with different variables rather than writing a new look for each scene.

### Camera and path cues
- Use kit.trace(tl, paths, at, {duration, stagger}) for SVG stroke reveals, including a measured connector between a detail and label.
- kit.focus(tl, group, at, {x, y, scale, duration}) pushes into a normalized point of a full-frame isolated group and clamps translation to the frame. Return to scale 1 before leaving. Avoid a second transform on this group.
- kit.depth(tl, layers, at, {x, y, duration}) settles independent planes ordered far to near. Overscan the background by the travel distance. Keep text on a stable separate plane.
