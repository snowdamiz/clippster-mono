# kit-stat

Scene. A number that counts up inside a glowing ring, with what it counts below. Only for numbers the user gave you. Variables: value, prefix, suffix, text.

Copy it to `compositions/kit-stat.html` with `write_file` (or adapt it under a new name: rename the file, `data-composition-id`, the `#kit-stat-` id prefix and the timeline key together). Set `data-width`/`data-height` to the document's format. It reads the kit's colours, fonts and motion from the document's `style`, and its own length from `__editorDuration`, so it works at any length and aspect ratio.

```html
<!doctype html>
<html data-composition-variables='[{"id":"value","type":"string","label":"Number","default":"1200"},{"id":"prefix","type":"string","label":"Before the number","default":""},{"id":"suffix","type":"string","label":"After the number","default":"+"},{"id":"text","type":"string","label":"What it counts","default":"clips made this month"}]'>
<head><meta charset="UTF-8" /></head>
<body><template>
<style>
#root { position: absolute; inset: 0; }
#kit-stat-stage { position: absolute; inset: 0; container-type: size; overflow: hidden; background: var(--kit-bg); }
#kit-stat-ring { position: absolute; left: 50%; top: 50%; width: 80cqmin; height: 80cqmin; margin: -40cqmin 0 0 -40cqmin; border-radius: 50%; border: 0.5cqmin solid color-mix(in srgb, var(--kit-accent) 45%, transparent); box-shadow: 0 0 10cqmin color-mix(in srgb, var(--kit-accent) 30%, transparent) inset; }
#kit-stat-block { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1.5cqmin; text-align: center; }
#kit-stat-number { font: 800 min(22cqmin, 16cqw)/1 var(--kit-display); color: var(--kit-text); font-variant-numeric: tabular-nums; background: linear-gradient(180deg, var(--kit-text) 40%, var(--kit-accent)); -webkit-background-clip: text; background-clip: text; color: transparent; }
#kit-stat-label { font: 600 4cqmin/1.2 var(--kit-body); color: var(--kit-muted); letter-spacing: 0.02em; max-width: 70cqw; }
</style>
<div id="root" data-composition-id="kit-stat" data-width="1920" data-height="1080">
  <div id="kit-stat-stage">
    <div id="kit-stat-ring"></div>
    <div id="kit-stat-block"><div id="kit-stat-number"></div><div id="kit-stat-label"></div></div>
  </div>
</div>
<script>
(function () {
  const vars = window.__hyperframes.getVariables();
  const D = Number(vars.__editorDuration) || 2.5;
  const target = Number(String(vars.value).replace(/[^0-9.\-]/g, "")) || 0;
  const decimals = (String(vars.value).split(".")[1] || "").length;
  const number = document.getElementById("kit-stat-number");
  document.getElementById("kit-stat-label").textContent = vars.text || "";
  const tl = gsap.timeline({ paused: true });
  tl.fromTo("#kit-stat-ring", { scale: 0.7, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.8, ease: kit.ease.out }, 0);
  tl.to("#kit-stat-ring", { scale: 1.08, duration: Math.max(0.1, D - 0.8), ease: "none" }, 0.8);
  kit.pop(tl, number, 0.05, { from: 0.85 });
  kit.count(tl, number, target, 0.1, { duration: Math.min(1.4, D * 0.5), decimals, prefix: vars.prefix || "", suffix: vars.suffix || "" });
  kit.rise(tl, "#kit-stat-label", 0.35, { y: 16 });
  kit.exit(tl, "#kit-stat-block", Math.max(1.2, D - 0.75));
  window.__timelines["kit-stat"] = tl;
})();
</script>
</template></body></html>
```
