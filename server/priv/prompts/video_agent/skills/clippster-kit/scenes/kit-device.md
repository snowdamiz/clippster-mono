# kit-device

Scene. A screenshot (photo variable) inside a floating app window that tilts into place, with a caption. Variables: screen (media:<photo id>), text, address.

Copy it to `compositions/kit-device.html` with `write_file` (or adapt it under a new name: rename the file, `data-composition-id`, the `#kit-device-` id prefix and the timeline key together). Set `data-width`/`data-height` to the document's format. It reads the kit's colours, fonts and motion from the document's `style`, and its own length from `__editorDuration`, so it works at any length and aspect ratio.

```html
<!doctype html>
<html data-composition-variables='[{"id":"screen","type":"string","label":"Screenshot photo","default":""},{"id":"text","type":"string","label":"Caption","default":"Every edit, planned with you"},{"id":"address","type":"string","label":"Window title","default":"clippster.app"}]'>
<head><meta charset="UTF-8" /></head>
<body><template>
<style>
#root { position: absolute; inset: 0; }
#kit-device-stage { position: absolute; inset: 0; container-type: size; overflow: hidden; background: linear-gradient(160deg, var(--kit-surface), var(--kit-bg) 65%); perspective: 160cqmin; }
#kit-device-glow { position: absolute; left: 50%; top: 58%; width: 120cqmin; height: 50cqmin; margin: -25cqmin 0 0 -60cqmin; border-radius: 50%; background: radial-gradient(closest-side, color-mix(in srgb, var(--kit-accent) 40%, transparent), transparent); filter: blur(4cqmin); }
#kit-device-window { position: absolute; left: 50%; top: 46%; width: min(78cqw, 120cqh); aspect-ratio: 16 / 10.4; translate: -50% -50%; border-radius: calc(var(--kit-radius) * 0.8); overflow: hidden; background: #111; box-shadow: 0 4cqmin 10cqmin rgba(0,0,0,0.55), 0 0 0 0.25cqmin rgba(255,255,255,0.08); }
#kit-device-chrome { height: 4%; min-height: 2.6cqmin; display: flex; align-items: center; gap: 0.8cqmin; padding: 0 1.4cqmin; background: #1c1d24; }
.kit-device-dot { width: 1.1cqmin; height: 1.1cqmin; border-radius: 50%; background: #3a3c47; }
#kit-device-address { margin: 0 auto; font: 600 1.4cqmin/1 var(--kit-body); color: #8a8d99; }
#kit-device-shot { display: block; width: 100%; height: 96%; object-fit: cover; object-position: top center; background: var(--kit-surface); }
#kit-device-caption { position: absolute; left: 0; right: 0; bottom: 7cqh; text-align: center; font: 700 4.4cqmin/1.15 var(--kit-display); color: var(--kit-text); padding: 0 8cqw; }
</style>
<div id="root" data-composition-id="kit-device" data-width="1920" data-height="1080">
  <div id="kit-device-stage">
    <div id="kit-device-glow" data-layout-allow-overflow></div>
    <div id="kit-device-window">
      <div id="kit-device-chrome"><div class="kit-device-dot"></div><div class="kit-device-dot"></div><div class="kit-device-dot"></div><div id="kit-device-address"></div></div>
      <img id="kit-device-shot" alt="" />
    </div>
    <div id="kit-device-caption"></div>
  </div>
</div>
<script>
(function () {
  const vars = window.__hyperframes.getVariables();
  const D = Number(vars.__editorDuration) || 3;
  const shot = document.getElementById("kit-device-shot");
  if (vars.screen) shot.src = vars.screen;
  document.getElementById("kit-device-address").textContent = vars.address || "";
  const caption = document.getElementById("kit-device-caption");
  caption.textContent = vars.text || "";
  if (!vars.text) caption.style.display = "none";
  const tl = gsap.timeline({ paused: true });
  tl.fromTo("#kit-device-window", { opacity: 0, y: 80, rotationX: 18, scale: 0.92 }, { opacity: 1, y: 0, rotationX: 6, scale: 1, duration: 0.8, ease: kit.ease.out }, 0);
  tl.to("#kit-device-window", { rotationX: 0, scale: 1.04, duration: Math.max(0.1, D - 0.8), ease: "none" }, 0.8);
  tl.fromTo("#kit-device-glow", { opacity: 0 }, { opacity: 1, duration: 0.8, ease: "none" }, 0);
  if (vars.text) kit.rise(tl, caption, 0.45, { y: 18 });
  window.__timelines["kit-device"] = tl;
})();
</script>
</template></body></html>
```
