# kit-title

Scene. Opening title: small kicker, a big headline whose letters slam in, a gradient underline, an optional line below, drifting colour glows behind. Variables: text, kicker, sub.

Copy it to `compositions/kit-title.html` with `write_file` (or adapt it under a new name: rename the file, `data-composition-id`, the `#kit-title-` id prefix and the timeline key together). Set `data-width`/`data-height` to the document's format. It reads the kit's colours, fonts and motion from the document's `style`, and its own length from `__editorDuration`, so it works at any length and aspect ratio.

```html
<!doctype html>
<html data-composition-variables='[{"id":"text","type":"string","label":"Title","default":"BUILT FOR THE NIGHT"},{"id":"kicker","type":"string","label":"Small line above","default":"Season 3"},{"id":"sub","type":"string","label":"Line below","default":""}]'>
<head><meta charset="UTF-8" /></head>
<body><template>
<style>
#root { position: absolute; inset: 0; }
#kit-title-stage { position: absolute; inset: 0; container-type: size; overflow: hidden; }
#kit-title-bg { position: absolute; inset: 0; background: radial-gradient(120% 90% at 50% 110%, var(--kit-surface) 0%, var(--kit-bg) 60%); }
.kit-title-glow { position: absolute; width: 70cqmax; height: 70cqmax; border-radius: 50%; filter: blur(9cqmin); opacity: 0.55; }
#kit-title-glow-a { left: -20cqmax; top: -30cqmax; background: var(--kit-accent); }
#kit-title-glow-b { right: -25cqmax; bottom: -35cqmax; background: var(--kit-accent2); opacity: 0.35; }
#kit-title-grain { position: absolute; inset: 0; opacity: 0.06; background-image: repeating-linear-gradient(0deg, #fff 0 1px, transparent 1px 3px); mix-blend-mode: overlay; }
#kit-title-block { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2.2cqmin; padding: 0 8cqw; text-align: center; }
#kit-title-kicker { font: 700 3.2cqmin/1 var(--kit-body); letter-spacing: 0.32em; text-transform: uppercase; color: var(--kit-accent); }
#kit-title-text { font: 800 min(13cqmin, 9cqw)/0.95 var(--kit-display); color: var(--kit-text); letter-spacing: -0.01em; text-wrap: balance; }
#kit-title-bar { width: 18cqmin; height: 0.9cqmin; border-radius: 1cqmin; background: linear-gradient(90deg, var(--kit-accent), var(--kit-accent2)); }
#kit-title-sub { font: 500 3.6cqmin/1.25 var(--kit-body); color: var(--kit-muted); max-width: 70cqw; }
</style>
<div id="root" data-composition-id="kit-title" data-width="1920" data-height="1080">
  <div id="kit-title-stage">
    <div id="kit-title-bg"></div>
    <div id="kit-title-glow-a" class="kit-title-glow" data-layout-allow-overflow></div>
    <div id="kit-title-glow-b" class="kit-title-glow" data-layout-allow-overflow></div>
    <div id="kit-title-grain"></div>
    <div id="kit-title-block" data-layout-allow-overflow>
      <div id="kit-title-kicker"></div>
      <div id="kit-title-text"></div>
      <div id="kit-title-bar"></div>
      <div id="kit-title-sub"></div>
    </div>
  </div>
</div>
<script>
(function () {
  const vars = window.__hyperframes.getVariables();
  const D = Number(vars.__editorDuration) || 3;
  const kicker = document.getElementById("kit-title-kicker");
  const title = document.getElementById("kit-title-text");
  const sub = document.getElementById("kit-title-sub");
  kicker.textContent = vars.kicker || "";
  title.textContent = vars.text || "";
  sub.textContent = vars.sub || "";
  if (!vars.kicker) kicker.style.display = "none";
  if (!vars.sub) sub.style.display = "none";
  const tl = gsap.timeline({ paused: true });
  tl.fromTo("#kit-title-glow-a", { x: 0, y: 0 }, { x: 60, y: 40, duration: D, ease: "none" }, 0);
  tl.fromTo("#kit-title-glow-b", { x: 0, y: 0 }, { x: -50, y: -30, duration: D, ease: "none" }, 0);
  kit.rise(tl, kicker, 0.05, { y: 20 });
  const landed = kit.slam(tl, title, 0.15, { gap: 0.035 });
  kit.wipe(tl, "#kit-title-bar", landed - 0.1);
  kit.rise(tl, sub, landed, { y: 16 });
  kit.drift(tl, "#kit-title-block", D, { scale: 1.04 });
  kit.exit(tl, "#kit-title-block", Math.max(landed + 0.6, D - 0.75));
  window.__timelines["kit-title"] = tl;
})();
</script>
</template></body></html>
```
