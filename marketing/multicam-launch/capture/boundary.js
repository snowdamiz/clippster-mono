/* Injected before any page script. Two jobs:
   1. stand in for the native Tauri process (IPC only, never UI);
   2. a virtual clock, so every captured frame is reached by stepping time, not by waiting. */
(() => {
  const log = [];
  const handlers = {
    'plugin:sql|load': (a) => a.db, 'plugin:sql|select': () => [], 'plugin:sql|execute': () => [1, 1],
    get_platform: () => 'windows', get_app_data_dir: () => 'C:/Users/demo/AppData/Clippster', create_directory: () => null,
    get_video_server_port: () => 0, 'plugin:window|is_maximized': () => true, 'plugin:event|listen': () => 1, 'plugin:event|unlisten': () => null,
    file_exists: () => true, cancel_multicam_proxy: () => null,
  };
  let id = 0;
  window.__ipc = log;
  window.isTauri = true;
  window.__TAURI_INTERNALS__ = {
    metadata: { currentWindow: { label: 'main' }, currentWebview: { label: 'main', windowLabel: 'main' } },
    transformCallback(cb) { const k = ++id; window['_' + k] = cb; return k; }, unregisterCallback() {},
    convertFileSrc: (p) => '/media/' + encodeURIComponent(p.split('/').pop()),
    async invoke(cmd, args) {
      if (handlers[cmd]) return handlers[cmd](args || {});
      log.push([cmd, args instanceof Uint8Array ? 'bytes' : args]);
      return window.__native(cmd, args && JSON.parse(JSON.stringify(args)));
    },
  };
  window.__TAURI_EVENT_PLUGIN_INTERNALS__ = { unregisterListener() {} };
  window.confirm = () => true; // the native "Replace the multicam video…?" prompt

  const real = { raf: requestAnimationFrame.bind(window), now: performance.now.bind(performance) };
  let held = false, t = 0, q = [], n = 1;
  const anims = new Map();
  performance.now = () => (held ? t : real.now());
  window.requestAnimationFrame = (f) => { if (!held) return real.raf(f); q.push([++n, f]); return n; };
  const cancel = cancelAnimationFrame.bind(window);
  window.cancelAnimationFrame = (i) => { q = q.filter((x) => x[0] !== i); cancel(i); };
  const nativePlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () { return held ? Promise.resolve() : nativePlay.call(this); };
  window.__clock = {
    hold() { if (!held) { t = real.now(); held = true; } },
    release() { held = false; const p = q; q = []; p.forEach(([, f]) => real.raf(f)); },
    async step(ms) {
      t += ms; const p = q; q = []; for (const [, f] of p) f(t);
      for (const a of document.getAnimations()) {
        if (!anims.has(a)) { a.pause(); anims.set(a, Number(a.currentTime) || 0); }
        const end = a.effect?.getComputedTiming().endTime ?? 0, v = anims.get(a) + ms; anims.set(a, v);
        if (Number.isFinite(end) && v >= end) { a.finish(); anims.delete(a); } else a.currentTime = v;
      }
      await new Promise((r) => real.raf(() => r()));
    },
    raf: () => new Promise((r) => real.raf(() => r())),
  };
})();
