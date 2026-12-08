# kit-caption

Text overlay. Lower-third card with an accent bar, a line and an optional small line. Variables: text, sub, position (bottom-left, bottom-center, top-left).

Copy it to `compositions/kit-caption.html` with `write_file` (or adapt it under a new name: rename the file, `data-composition-id`, the `#kit-caption-` id prefix and the timeline key together). Set `data-width`/`data-height` to the document's format. It reads the kit's colours, fonts and motion from the document's `style`, and its own length from `__editorDuration`, so it works at any length and aspect ratio.

```html
<!doctype html>
<html data-composition-variables='[{"id":"text","type":"string","label":"Caption","default":"Planning is free"},{"id":"sub","type":"string","label":"Small line","default":""},{"id":"position","type":"string","label":"Where","default":"bottom-left"}]'>
<head><meta charset="UTF-8" /></head>
<body><template>
<style>
#root { position: absolute; inset: 0; }
#kit-caption-stage { position: absolute; inset: 0; container-type: size; }
#kit-caption-card { position: absolute; display: flex; align-items: stretch; gap: 1.6cqmin; padding: 1.8cqmin 2.6cqmin 1.8cqmin 1.8cqmin; border-radius: var(--kit-radius); background: color-mix(in srgb, var(--kit-bg) 82%, transparent); box-shadow: 0 1.5cqmin 5cqmin rgba(0,0,0,0.45); max-width: 70cqw; }
#kit-caption-card.bottom-left { left: 6cqw; bottom: 8cqh; }
#kit-caption-card.bottom-center { left: 50%; bottom: 8cqh; translate: -50% 0; }
#kit-caption-card.top-left { left: 6cqw; top: 8cqh; }
#kit-caption-bar { width: 0.8cqmin; border-radius: 1cqmin; background: linear-gradient(180deg, var(--kit-accent), var(--kit-accent2)); }
#kit-caption-words { display: flex; flex-direction: column; justify-content: center; gap: 0.8cqmin; }
#kit-caption-text { font: 700 4.4cqmin/1.1 var(--kit-display); color: var(--kit-text); }
#kit-caption-sub { font: 500 2.8cqmin/1.2 var(--kit-body); color: var(--kit-muted); }
</style>
<div id="root" data-composition-id="kit-caption" data-width="1920" data-height="1080">
  <div id="kit-caption-stage">
    <div id="kit-caption-card">
      <div id="kit-caption-bar"></div>
      <div id="kit-caption-words"><div id="kit-caption-text"></div><div id="kit-caption-sub"></div></div>
    </div>
  </div>
</div>
<script>
(function () {
  const vars = window.__hyperframes.getVariables();
  const D = Number(vars.__editorDuration) || 2;
  const card = document.getElementById("kit-caption-card");
  card.classList.add(["bottom-left", "bottom-center", "top-left"].includes(vars.position) ? vars.position : "bottom-left");
  document.getElementById("kit-caption-text").textContent = vars.text || "";
  const sub = document.getElementById("kit-caption-sub");
  sub.textContent = vars.sub || "";
  if (!vars.sub) sub.style.display = "none";
  const tl = gsap.timeline({ paused: true });
  tl.fromTo(card, { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.4, ease: kit.ease.out }, 0);
  kit.wipe(tl, "#kit-caption-words", 0.12, { duration: 0.45 });
  tl.to(card, { opacity: 0, x: -20, duration: 0.25, ease: kit.ease.in }, Math.max(0.6, D - 0.25));
  window.__timelines["kit-caption"] = tl;
})();
</script>
</template></body></html>
```
