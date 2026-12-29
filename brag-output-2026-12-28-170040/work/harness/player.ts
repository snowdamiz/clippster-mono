// Frame-exact stand-in for <hyperframes-player>. It shows frames rendered by Hyperframes from the exact
// index.html the app just compiled (matched by hash). HyperframesPlayer.vue itself is the unmodified app component.
const W = window as any; W.__pending = Promise.resolve();
const cache = new Map<string, HTMLImageElement>();
async function frame(url: string) { let im = cache.get(url); if (!im) { im = new Image(); im.src = url; await im.decode(); cache.set(url, im); if (cache.size > 160) cache.delete(cache.keys().next().value!); } return im; }
class P extends HTMLElement {
  ver: string | null = null; t = 0; dur = 0; on = false; last = 0; c = document.createElement('canvas'); muted = false; shown = '';
  static observedAttributes = ['src'];
  connectedCallback() { this.c.width = 1920; this.c.height = 1080; this.c.style.cssText = 'width:100%;height:100%;display:block'; const sh = this.attachShadow({ mode: 'open' }), fr = document.createElement('iframe'); fr.style.display = 'none'; sh.append(this.c, fr); W.__player = this;
    W.__pending = W.__pending.then(async () => { this.ver = await (await fetch('/__ver')).json(); if (!this.ver) { (W.__errors ||= []).push('no rendered version for this document'); return; }
      this.dur = (await (await fetch(`/frames/${this.ver}/meta.json`)).json()).duration; this.dispatchEvent(new CustomEvent('ready', { detail: { duration: this.dur } }));
      for (const inv of W.__inventories?.[this.ver] ?? []) window.dispatchEvent(new MessageEvent('message', { data: inv, source: fr.contentWindow })); await this.paint(); }); }
  async paint() { if (!this.ver) return; const n = Math.min(Math.round(this.dur * 30) - 1, Math.max(0, Math.floor(this.t * 30 + 1e-4))); const url = `/frames/${this.ver}/${String(n).padStart(4, '0')}.jpg`; if (url === this.shown) return; this.shown = url; const im = await frame(url); this.c.getContext('2d')!.drawImage(im, 0, 0); }
  tick = () => { if (!this.on) return; const n = performance.now(); this.t += (n - this.last) / 1000; this.last = n; if (this.t >= this.dur - 1 / 30) { this.t = this.dur - 1 / 30; this.on = false; this.dispatchEvent(new Event('ended')); } this.upd(); if (this.on) requestAnimationFrame(this.tick); };
  upd() { W.__pending = W.__pending.then(() => this.paint()); this.dispatchEvent(new CustomEvent('timeupdate', { detail: { currentTime: this.t } })); }
  play() { this.on = true; this.last = performance.now(); this.dispatchEvent(new Event('play')); requestAnimationFrame(this.tick); }
  pause() { this.on = false; this.dispatchEvent(new Event('pause')); }
  seek(t: number) { this.t = t; this.upd(); }
  get currentTime() { return this.t; }
}
customElements.define('hyperframes-player', P);
export type HyperframesPlayer = any;
