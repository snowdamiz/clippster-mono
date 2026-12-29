import type { EditStyle } from '../types';

/** The look used when an edit sets no style: dark, clean, one cool accent. */
export const DEFAULT_STYLE: Required<EditStyle> = {
  palette: {
    bg: '#0B0C10',
    surface: '#17181F',
    text: '#FFFFFF',
    muted: '#A3A7B5',
    accent: '#5B8CFF',
    accent2: '#FF5FA2',
  },
  display: 'Montserrat',
  body: 'Montserrat',
  radius: 18,
  motion: 'snappy',
};

/** Font families the renderer has (bundled with the app). */
export const KIT_FONTS = ['Bebas Neue', 'Montserrat', 'Roboto', 'Roboto Condensed', 'Roboto SemiCondensed'] as const;

export function resolvedStyle(style: EditStyle | undefined): Required<EditStyle> {
  return {
    ...DEFAULT_STYLE,
    ...style,
    palette: { ...DEFAULT_STYLE.palette, ...style?.palette },
  };
}

/** CSS custom properties every composition can use: var(--kit-accent), var(--kit-display), … */
export function kitCss(style: EditStyle | undefined): string {
  const s = resolvedStyle(style);
  const vars = [
    ...Object.entries(s.palette).map(([name, value]) => `--kit-${name}: ${value};`),
    `--kit-display: "${s.display}", "Montserrat", sans-serif;`,
    `--kit-body: "${s.body}", "Montserrat", sans-serif;`,
    `--kit-radius: ${s.radius}px;`,
  ];
  return `:root { ${vars.join(' ')} }`;
}

/**
 * `window.kit`: small, deterministic GSAP helpers that give every composition the same motion
 * language. Each takes the composition's timeline and a time in its local seconds.
 */
export function kitScript(style: EditStyle | undefined): string {
  const motion = resolvedStyle(style).motion;
  return `window.kit = (() => {
  const EASES = {
    snappy: { out: "power4.out", in: "power3.in", inOut: "power3.inOut", pop: "back.out(1.4)" },
    smooth: { out: "power2.out", in: "power2.in", inOut: "sine.inOut", pop: "power2.out" },
    bouncy: { out: "back.out(1.7)", in: "back.in(1.4)", inOut: "power2.inOut", pop: "elastic.out(1, 0.55)" },
  };
  const ease = EASES[${JSON.stringify(motion)}];
  const all = (t) => (typeof t === "string" ? Array.from(document.querySelectorAll(t)) : Array.isArray(t) ? t : [t]);
  const split = (el, unit) => {
    const text = el.textContent;
    el.textContent = "";
    const parts = unit === "letters" ? Array.from(text) : text.split(/(\\s+)/);
    return parts.filter((p) => p.length).map((part) => {
      if (/^\\s+$/.test(part)) { el.appendChild(document.createTextNode(part)); return null; }
      const span = document.createElement("span");
      span.style.display = "inline-block";
      span.textContent = part === " " ? "\\u00a0" : part;
      el.appendChild(span);
      return span;
    }).filter(Boolean);
  };
  return {
    ease,
    /** A CSS variable's value, e.g. kit.v("accent"). */
    v: (name) => getComputedStyle(document.documentElement).getPropertyValue("--kit-" + name).trim(),
    letters: (el) => split(el, "letters"),
    words: (el) => split(el, "words"),
    /** Fade up into place; targets stagger by \`stagger\` s. */
    rise: (tl, targets, at, { y = 40, duration = 0.5, stagger = 0.08 } = {}) =>
      tl.fromTo(all(targets), { opacity: 0, y }, { opacity: 1, y: 0, duration, stagger, ease: ease.out, immediateRender: false }, at),
    /** Scale in from small with a little overshoot. */
    pop: (tl, targets, at, { from = 0.6, duration = 0.45, stagger = 0.06 } = {}) =>
      tl.fromTo(all(targets), { opacity: 0, scale: from }, { opacity: 1, scale: 1, duration, stagger, ease: ease.pop, immediateRender: false }, at),
    /** Reveal with a moving edge (clip-path); from "left", "right", "up" or "down". */
    wipe: (tl, targets, at, { from = "left", duration = 0.55, stagger = 0.08 } = {}) => {
      const start = { left: "inset(0% 100% 0% 0%)", right: "inset(0% 0% 0% 100%)", up: "inset(100% 0% 0% 0%)", down: "inset(0% 0% 100% 0%)" }[from];
      return tl.fromTo(all(targets), { clipPath: start }, { clipPath: "inset(0% 0% 0% 0%)", duration, stagger, ease: ease.inOut, immediateRender: false }, at);
    },
    /** Letters slam in one after another. Returns when the last one lands. */
    slam: (tl, el, at, { gap = 0.05, duration = 0.35 } = {}) => {
      const parts = split(el, "letters");
      parts.forEach((p, i) => tl.fromTo(p, { opacity: 0, scale: 1.8, y: -30, filter: "blur(10px)" }, { opacity: 1, scale: 1, y: 0, filter: "blur(0px)", duration, ease: ease.out, immediateRender: false }, at + i * gap));
      return at + (parts.length - 1) * gap + duration;
    },
    /** Type text on, one letter at a time, with an optional caret element. */
    type: (tl, el, at, { perLetter = 0.045, caret = null } = {}) => {
      const parts = split(el, "letters");
      parts.forEach((p, i) => tl.set(p, { opacity: 1 }, at + i * perLetter));
      tl.set(parts, { opacity: 0 }, 0);
      if (caret) tl.fromTo(caret, { opacity: 1 }, { opacity: 0, duration: 0.01, repeat: 9, yoyo: true, repeatDelay: 0.25, immediateRender: false }, at + parts.length * perLetter);
      return at + parts.length * perLetter;
    },
    /** Count a number up in the element's text. */
    count: (tl, el, to, at, { from = 0, duration = 1.2, decimals = 0, prefix = "", suffix = "" } = {}) => {
      const state = { n: from };
      const show = () => { el.textContent = prefix + state.n.toFixed(decimals).replace(/\\B(?=(\\d{3})+(?!\\d))/g, ",") + suffix; };
      show();
      return tl.to(state, { n: to, duration, ease: "power2.out", onUpdate: show }, at);
    },
    /** A slow push for the whole scene so no stretch looks frozen. */
    drift: (tl, targets, duration, { scale = 1.06, at = 0 } = {}) =>
      tl.fromTo(all(targets), { scale: 1 }, { scale, duration, ease: "none" }, at),
    /** Draw SVG paths at their true lengths. */
    trace: (tl, targets, at, { duration=0.7, stagger=0.06 }={}) => {
      all(targets).forEach((el,i)=>{
        const length=el.getTotalLength();
        tl.set(el,{strokeDasharray:length,strokeDashoffset:length},0);
        tl.to(el,{strokeDashoffset:0,duration,ease:ease.inOut},at+i*stagger);
      });
      return tl;
    },
    /** Camera move on a group, focused on a normalized point inside it. */
    focus: (tl, target, at, { x=0.5,y=0.5,scale=1.18,duration=0.65 }={}) =>
      tl.to(target,{transformOrigin:"50% 50%",scale,
        xPercent:Math.max((1-scale)*50,Math.min((scale-1)*50,(0.5-x)*scale*100)),
        yPercent:Math.max((1-scale)*50,Math.min((scale-1)*50,(0.5-y)*scale*100)),duration,ease:ease.inOut},at),
    /** Parallax layers ordered from far to near. */
    depth: (tl,targets,at,{x=32,y=12,duration=1}={})=>{
      const layers=all(targets);
      layers.forEach((layer,i)=>{
        const factor=(i+1)/layers.length;
        tl.fromTo(layer,{x:factor*x,y:factor*y},{x:0,y:0,duration,ease:ease.out},at);
      });
      return tl;
    },
    /** Leave: fade and lift out. */
    exit: (tl, targets, at, { y = -24, duration = 0.3 } = {}) =>
      tl.to(all(targets), { opacity: 0, y, duration, ease: ease.in }, at),
  };
})();`;
}
