# kit-chip

Graphics overlay. Step chip ("1 · Describe") in a top corner for product walkthroughs. Variables: text, step, position (top-left, top-right).

Copy it to `compositions/kit-chip.html` with `write_file` (or adapt it under a new name: rename the file, `data-composition-id`, the `#kit-chip-` id prefix and the timeline key together). Set `data-width`/`data-height` to the document's format. It reads the kit's colours, fonts and motion from the document's `style`, and its own length from `__editorDuration`, so it works at any length and aspect ratio.

```html
<!doctype html>
<html data-composition-variables='[{"id":"text","type":"string","label":"Step","default":"Describe"},{"id":"step","type":"string","label":"Number","default":"1"},{"id":"position","type":"string","label":"Corner","default":"top-left"}]'>
<head><meta charset="UTF-8" /></head>
<body><template>
<style>
#root { position: absolute; inset: 0; }
#kit-chip-stage { position: absolute; inset: 0; container-type: size; }
#kit-chip-pill { position: absolute; top: 6cqh; display: flex; align-items: center; gap: 1.4cqmin; padding: 1.1cqmin 2.2cqmin 1.1cqmin 1.1cqmin; border-radius: 999px; background: color-mix(in srgb, var(--kit-bg) 85%, transparent); border: 0.25cqmin solid color-mix(in srgb, var(--kit-accent) 60%, transparent); box-shadow: 0 1cqmin 4cqmin rgba(0,0,0,0.4); }
#kit-chip-pill.top-left { left: 5cqw; }
#kit-chip-pill.top-right { right: 5cqw; }
#kit-chip-step { width: 4.6cqmin; height: 4.6cqmin; border-radius: 50%; display: flex; align-items: center; justify-content: center; font: 800 2.6cqmin/1 var(--kit-body); color: var(--kit-bg); background: var(--kit-accent); }
#kit-chip-text { font: 700 3cqmin/1 var(--kit-body); color: var(--kit-text); }
</style>
<div id="root" data-composition-id="kit-chip" data-width="1920" data-height="1080">
  <div id="kit-chip-stage"><div id="kit-chip-pill"><div id="kit-chip-step"></div><div id="kit-chip-text"></div></div></div>
</div>
<script>
(function () {
  const vars = window.__hyperframes.getVariables();
  const D = Number(vars.__editorDuration) || 2;
  document.getElementById("kit-chip-pill").classList.add(vars.position === "top-right" ? "top-right" : "top-left");
  document.getElementById("kit-chip-step").textContent = vars.step || "";
  document.getElementById("kit-chip-text").textContent = vars.text || "";
  if (!vars.step) document.getElementById("kit-chip-step").style.display = "none";
  const tl = gsap.timeline({ paused: true });
  kit.pop(tl, "#kit-chip-pill", 0, { from: 0.7 });
  kit.wipe(tl, "#kit-chip-text", 0.15, { duration: 0.4 });
  kit.exit(tl, "#kit-chip-pill", Math.max(0.6, D - 0.25), { y: -10 });
  window.__timelines["kit-chip"] = tl;
})();
</script>
</template></body></html>
```
