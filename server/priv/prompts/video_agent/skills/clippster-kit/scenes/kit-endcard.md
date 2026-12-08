# kit-endcard

Scene. End card: optional logo photo, name, call to action and a link pill over a soft halo. Variables: text, cta, handle, logo (media:<photo id>).

Copy it to `compositions/kit-endcard.html` with `write_file` (or adapt it under a new name: rename the file, `data-composition-id`, the `#kit-endcard-` id prefix and the timeline key together). Set `data-width`/`data-height` to the document's format. It reads the kit's colours, fonts and motion from the document's `style`, and its own length from `__editorDuration`, so it works at any length and aspect ratio.

```html
<!doctype html>
<html data-composition-variables='[{"id":"text","type":"string","label":"Name","default":"Clippster"},{"id":"cta","type":"string","label":"Call to action","default":"Make your first video free"},{"id":"handle","type":"string","label":"Link or handle","default":"clippster.app"},{"id":"logo","type":"string","label":"Logo photo","default":""}]'>
<head><meta charset="UTF-8" /></head>
<body><template>
<style>
#root { position: absolute; inset: 0; }
#kit-endcard-stage { position: absolute; inset: 0; container-type: size; overflow: hidden; background: radial-gradient(90% 70% at 50% 50%, var(--kit-surface), var(--kit-bg) 70%); }
#kit-endcard-halo { position: absolute; left: 50%; top: 42%; width: 60cqmin; height: 60cqmin; margin: -30cqmin 0 0 -30cqmin; border-radius: 50%; background: radial-gradient(circle, color-mix(in srgb, var(--kit-accent) 45%, transparent), transparent 65%); }
#kit-endcard-block { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2.4cqmin; text-align: center; }
#kit-endcard-logo { width: 16cqmin; height: 16cqmin; object-fit: contain; border-radius: var(--kit-radius); }
#kit-endcard-name { font: 800 min(12cqmin, 9cqw)/1 var(--kit-display); color: var(--kit-text); letter-spacing: -0.01em; }
#kit-endcard-cta { font: 600 4cqmin/1.2 var(--kit-body); color: var(--kit-text); opacity: 0.9; }
#kit-endcard-handle { font: 700 3.2cqmin/1 var(--kit-body); color: var(--kit-bg); background: var(--kit-accent); padding: 1.4cqmin 3cqmin; border-radius: 999px; }
</style>
<div id="root" data-composition-id="kit-endcard" data-width="1920" data-height="1080">
  <div id="kit-endcard-stage">
    <div id="kit-endcard-halo"></div>
    <div id="kit-endcard-block">
      <img id="kit-endcard-logo" alt="" />
      <div id="kit-endcard-name"></div>
      <div id="kit-endcard-cta"></div>
      <div id="kit-endcard-handle"></div>
    </div>
  </div>
</div>
<script>
(function () {
  const vars = window.__hyperframes.getVariables();
  const D = Number(vars.__editorDuration) || 3;
  const logo = document.getElementById("kit-endcard-logo");
  if (vars.logo) logo.src = vars.logo; else logo.style.display = "none";
  const set = (id, value) => { const el = document.getElementById(id); el.textContent = value || ""; if (!value) el.style.display = "none"; return el; };
  set("kit-endcard-name", vars.text);
  set("kit-endcard-cta", vars.cta);
  set("kit-endcard-handle", vars.handle);
  const tl = gsap.timeline({ paused: true });
  tl.fromTo("#kit-endcard-halo", { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.9, ease: kit.ease.out }, 0);
  tl.to("#kit-endcard-halo", { scale: 1.12, duration: Math.max(0.1, D - 0.9), ease: "sine.inOut" }, 0.9);
  if (vars.logo) kit.pop(tl, logo, 0.05);
  kit.rise(tl, ["#kit-endcard-name", "#kit-endcard-cta"], 0.15, { stagger: 0.12 });
  if (vars.handle) kit.pop(tl, "#kit-endcard-handle", 0.5, { from: 0.8 });
  window.__timelines["kit-endcard"] = tl;
})();
</script>
</template></body></html>
```
