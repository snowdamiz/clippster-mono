# kit-statement

Scene. One or two big statement lines that wipe up (the second in the accent colour), an optional step badge and small line. Product films: "Describe the edit." Variables: text, line2, step, sub.

Copy it to `compositions/kit-statement.html` with `write_file` (or adapt it under a new name: rename the file, `data-composition-id`, the `#kit-statement-` id prefix and the timeline key together). Set `data-width`/`data-height` to the document's format. It reads the kit's colours, fonts and motion from the document's `style`, and its own length from `__editorDuration`, so it works at any length and aspect ratio.

```html
<!doctype html>
<html data-composition-variables='[{"id":"text","type":"string","label":"First line","default":"Describe the edit."},{"id":"line2","type":"string","label":"Second line","default":""},{"id":"step","type":"string","label":"Step number","default":""},{"id":"sub","type":"string","label":"Small line","default":""}]'>
<head><meta charset="UTF-8" /></head>
<body><template>
<style>
#root { position: absolute; inset: 0; }
#kit-statement-stage { position: absolute; inset: 0; container-type: size; overflow: hidden; background: var(--kit-bg); }
#kit-statement-wash { position: absolute; inset: -10%; background: radial-gradient(60% 60% at 80% 20%, color-mix(in srgb, var(--kit-accent) 35%, transparent), transparent 70%), radial-gradient(50% 50% at 10% 90%, color-mix(in srgb, var(--kit-accent2) 22%, transparent), transparent 70%); }
#kit-statement-block { position: absolute; left: 9cqw; right: 9cqw; top: 0; bottom: 0; display: flex; flex-direction: column; justify-content: center; gap: 1.6cqmin; }
#kit-statement-step { align-self: flex-start; font: 700 2.8cqmin/1 var(--kit-body); color: var(--kit-bg); background: var(--kit-accent); padding: 1cqmin 2cqmin; border-radius: var(--kit-radius); letter-spacing: 0.08em; }
.kit-statement-line { font: 800 min(11cqmin, 8.5cqw)/1.02 var(--kit-display); color: var(--kit-text); letter-spacing: -0.02em; }
#kit-statement-line2 { color: var(--kit-accent); }
#kit-statement-sub { margin-top: 1.4cqmin; font: 500 3.4cqmin/1.3 var(--kit-body); color: var(--kit-muted); max-width: 60cqw; }
</style>
<div id="root" data-composition-id="kit-statement" data-width="1920" data-height="1080">
  <div id="kit-statement-stage">
    <div id="kit-statement-wash" data-layout-allow-overflow></div>
    <div id="kit-statement-block">
      <div id="kit-statement-step"></div>
      <div id="kit-statement-line1" class="kit-statement-line"></div>
      <div id="kit-statement-line2" class="kit-statement-line"></div>
      <div id="kit-statement-sub"></div>
    </div>
  </div>
</div>
<script>
(function () {
  const vars = window.__hyperframes.getVariables();
  const D = Number(vars.__editorDuration) || 2.5;
  const set = (id, value) => { const el = document.getElementById(id); el.textContent = value || ""; if (!value) el.style.display = "none"; return el; };
  const step = set("kit-statement-step", vars.step);
  const one = set("kit-statement-line1", vars.text);
  const two = set("kit-statement-line2", vars.line2);
  const sub = set("kit-statement-sub", vars.sub);
  const tl = gsap.timeline({ paused: true });
  tl.fromTo("#kit-statement-wash", { x: 0, scale: 1 }, { x: -40, scale: 1.08, duration: D, ease: "none" }, 0);
  if (vars.step) kit.pop(tl, step, 0);
  kit.wipe(tl, [one, two].filter((el) => el.textContent), 0.08, { from: "up", stagger: 0.18 });
  kit.rise(tl, [one, two].filter((el) => el.textContent), 0.08, { y: 30, stagger: 0.18 });
  if (vars.sub) kit.rise(tl, sub, 0.5, { y: 14 });
  kit.exit(tl, "#kit-statement-block", Math.max(1, D - 0.75));
  window.__timelines["kit-statement"] = tl;
})();
</script>
</template></body></html>
```
