// Original music for a video, synthesized from a short score the AI writes. Deterministic: the
// same score always renders the same samples. Every note and hit sits on the score's beat grid,
// counted from 0 s, so cuts placed on its beats land exactly on the music.
import fs from 'node:fs/promises';
import path from 'node:path';
import { resolveInside } from './workspace.mjs';

export const SAMPLE_RATE = 48000;
const MAX_SECONDS = 600;
const TAIL_SECONDS = 2;

/** Sound palette and groove per style. */
export const STYLES = {
  synthwave: { swing: 0, kick: 'four', snare: 'clap', hats: 'eighths', bass: 'saw-eighths', pad: 'saw', arp: 'square16', lead: 'saw', bright: 1, room: 0.16 },
  house: { swing: 0, kick: 'four', snare: 'clap', hats: 'offbeat', bass: 'offbeat', pad: 'saw', arp: 'stab', lead: 'square', bright: 1.1, room: 0.12 },
  pop: { swing: 0, kick: 'pop', snare: 'snare', hats: 'eighths', bass: 'root-eighths', pad: 'triangle', arp: 'pluck8', lead: 'triangle', bright: 1, room: 0.14 },
  hiphop: { swing: 0.12, kick: 'boombap', snare: 'snare', hats: 'sixteenths', bass: 'sub', pad: 'triangle', arp: 'keys', lead: 'sine', bright: 0.8, room: 0.1 },
  lofi: { swing: 0.16, kick: 'boombap', snare: 'rim', hats: 'eighths', bass: 'sub', pad: 'keys', arp: 'keys', lead: 'sine', bright: 0.55, room: 0.22, crackle: true },
  cinematic: { swing: 0, kick: 'taiko', snare: 'none', hats: 'none', bass: 'drone', pad: 'strings', arp: 'ostinato', lead: 'strings', bright: 0.75, room: 0.3 },
  ambient: { swing: 0, kick: 'none', snare: 'none', hats: 'none', bass: 'drone', pad: 'strings', arp: 'bell', lead: 'sine', bright: 0.6, room: 0.35 },
  rock: { swing: 0, kick: 'rock', snare: 'snare', hats: 'eighths', bass: 'root-eighths', pad: 'power', arp: 'power8', lead: 'saw', bright: 1.05, room: 0.12 },
};

/** Which layers play at each energy. */
const ENERGY = {
  intro: { pad: 0.7, arp: 0.6, bass: 0, drums: 0, lead: 0, filter: 0.45 },
  low: { pad: 0.8, arp: 0.7, bass: 0.6, drums: 0.35, lead: 0, filter: 0.6 },
  mid: { pad: 0.7, arp: 0.8, bass: 0.9, drums: 0.85, lead: 0, filter: 0.85 },
  high: { pad: 0.7, arp: 0.9, bass: 1, drums: 1, lead: 0.8, filter: 1 },
  drop: { pad: 0.8, arp: 1, bass: 1, drums: 1, lead: 0.9, filter: 1 },
  break: { pad: 0.9, arp: 0.5, bass: 0, drums: 0, lead: 0, filter: 0.35 },
  outro: { pad: 0.8, arp: 0.5, bass: 0.5, drums: 0.3, lead: 0, filter: 0.55 },
};

const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const QUALITIES = {
  '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], sus2: [0, 2, 7], sus4: [0, 5, 7],
  dim: [0, 3, 6], add9: [0, 4, 7, 14], m9: [0, 3, 7, 10, 14], 5: [0, 7],
};
const CHORD = /^([A-G])([#b]?)(m7|maj7|m9|sus2|sus4|dim|add9|m|7|5)?$/;

/** Pitch classes of a chord name such as "Am", "F#m7", "Bbmaj7", or null when it isn't one. */
export function parseChord(name) {
  const match = CHORD.exec(String(name).trim());
  if (!match) return null;
  const root = (NOTE[match[1]] + (match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0) + 12) % 12;
  return { root, intervals: QUALITIES[match[3] ?? ''] };
}

/** Beat-grid facts for a score: seconds per beat, length of the music (without its tail). */
export function scoreTiming(score) {
  const beat = 60 / (score.bpm || 120);
  const bars = (score.sections ?? []).reduce((sum, section) => sum + section.bars, 0);
  // An effects-only track (style "none") runs for its own `seconds`.
  const seconds = score.style === 'none' ? Math.max(0, Number(score.seconds) || 0) : bars * 4 * beat;
  return { beat, bar: beat * 4, bars, seconds };
}

// -- DSP helpers ------------------------------------------------------------------------

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);

function osc(shape, phase) {
  const p = phase - Math.floor(phase);
  switch (shape) {
    case 'sine':
      return Math.sin(2 * Math.PI * p);
    case 'triangle':
      return 4 * Math.abs(p - 0.5) - 1;
    case 'square':
      return p < 0.5 ? 1 : -1;
    default:
      return 2 * p - 1;
  }
}

/** RBJ biquad low-pass, processed in place. */
function lowpass(buffer, cutoff, q = 0.707) {
  const w = (2 * Math.PI * Math.min(cutoff, SAMPLE_RATE * 0.45)) / SAMPLE_RATE;
  const alpha = Math.sin(w) / (2 * q);
  const cos = Math.cos(w);
  const a0 = 1 + alpha;
  const b0 = (1 - cos) / 2 / a0, b1 = (1 - cos) / a0, b2 = b0, a1 = (-2 * cos) / a0, a2 = (1 - alpha) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < buffer.length; i++) {
    const x = buffer[i];
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    buffer[i] = y;
  }
  return buffer;
}

function highpass(buffer, cutoff) {
  const low = lowpass(Float32Array.from(buffer), cutoff);
  for (let i = 0; i < buffer.length; i++) buffer[i] -= low[i];
  return buffer;
}

/** Attack / decay / sustain / release envelope value at time t (s) for a note of `length` s. */
function adsr(t, length, a, d, s, r) {
  let level;
  if (t < a) level = t / a;
  else if (t < a + d) level = 1 - (1 - s) * ((t - a) / d);
  else level = s;
  if (t > length) level *= Math.max(0, 1 - (t - length) / r);
  return level;
}

class Track {
  constructor(samples) {
    this.left = new Float32Array(samples);
    this.right = new Float32Array(samples);
  }
  add(buffer, at, gain = 1, pan = 0) {
    const start = Math.round(at * SAMPLE_RATE);
    const l = gain * Math.sqrt(0.5 * (1 - pan));
    const r = gain * Math.sqrt(0.5 * (1 + pan));
    for (let i = 0; i < buffer.length; i++) {
      const j = start + i;
      if (j < 0) continue;
      if (j >= this.left.length) break;
      this.left[j] += buffer[i] * l;
      this.right[j] += buffer[i] * r;
    }
  }
}

// -- Instruments -----------------------------------------------------------------------

function tone(shape, midi, length, { a = 0.005, d = 0.1, s = 0.6, r = 0.08, detune = 0, cutoff = 6000, vibrato = 0 } = {}) {
  const n = Math.ceil((length + r + 0.01) * SAMPLE_RATE);
  const out = new Float32Array(n);
  const f = hz(midi);
  const voices = detune ? [-detune, 0, detune] : [0];
  for (const cents of voices) {
    const freq = f * 2 ** (cents / 1200);
    let phase = 0;
    for (let i = 0; i < n; i++) {
      const t = i / SAMPLE_RATE;
      phase += (freq * (1 + vibrato * Math.sin(2 * Math.PI * 5 * t))) / SAMPLE_RATE;
      out[i] += (osc(shape, phase) * adsr(t, length, a, d, s, r)) / voices.length;
    }
  }
  return cutoff < 18000 ? lowpass(out, cutoff) : out;
}

function kick(kind, random) {
  const length = kind === 'taiko' ? 0.9 : 0.4;
  const n = Math.ceil(length * SAMPLE_RATE);
  const out = new Float32Array(n);
  const [high, low, drop] = kind === 'taiko' ? [140, 60, 0.05] : kind === 'boombap' ? [120, 48, 0.04] : [150, 46, 0.03];
  let phase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    phase += (low + (high - low) * Math.exp(-t / drop)) / SAMPLE_RATE;
    out[i] = Math.sin(2 * Math.PI * phase) * Math.exp(-t / (kind === 'taiko' ? 0.28 : 0.13));
    if (kind === 'taiko') out[i] += (random() * 2 - 1) * 0.25 * Math.exp(-t / 0.05);
  }
  return out;
}

function noiseHit(random, length, decay, low, high) {
  const n = Math.ceil(length * SAMPLE_RATE);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = (random() * 2 - 1) * Math.exp(-i / SAMPLE_RATE / decay);
  if (high) lowpass(out, high);
  if (low) highpass(out, low);
  return out;
}

function snare(kind, random) {
  if (kind === 'clap') {
    const out = noiseHit(random, 0.25, 0.06, 800, 4000);
    for (const offset of [0.009, 0.018]) {
      const echo = noiseHit(random, 0.25, 0.05, 800, 4000);
      const at = Math.round(offset * SAMPLE_RATE);
      for (let i = 0; i + at < out.length; i++) out[i + at] += echo[i] * 0.6;
    }
    return out;
  }
  if (kind === 'rim') return noiseHit(random, 0.08, 0.015, 1500, 6000);
  const body = tone('triangle', 50, 0.08, { a: 0.001, d: 0.06, s: 0, r: 0.02, cutoff: 3000 });
  const out = noiseHit(random, 0.22, 0.07, 1200, 7000);
  for (let i = 0; i < body.length && i < out.length; i++) out[i] += body[i] * 0.6;
  return out;
}

const hat = (random, open) => noiseHit(random, open ? 0.18 : 0.05, open ? 0.08 : 0.014, 7000);

function impact(random) {
  const boom = kick('taiko', random);
  const air = noiseHit(random, 1.6, 0.45, 60, 1800);
  const out = new Float32Array(air.length);
  for (let i = 0; i < out.length; i++) out[i] = air[i] * 0.6 + (boom[i] ?? 0);
  return out;
}

function riser(random, length) {
  const n = Math.ceil(length * SAMPLE_RATE);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = (random() * 2 - 1) * (i / n) ** 2;
  return highpass(out, 1200);
}

function whoosh(random, length = 0.5) {
  const n = Math.ceil(length * SAMPLE_RATE);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = (random() * 2 - 1) * Math.sin((Math.PI * i) / n) ** 2;
  return lowpass(highpass(out, 400), 3000);
}

// -- Sound effects ------------------------------------------------------------------------
// Short, soft and in key, so they sit under the music like the ones in a hand-made product film.

export const EFFECTS = ['click', 'tick', 'type', 'pop', 'whoosh', 'swoosh', 'chime', 'success', 'impact', 'riser'];

function sine(freq, length, attack, decay) {
  const n = Math.ceil(length * SAMPLE_RATE);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / SAMPLE_RATE;
    out[i] = Math.sin(2 * Math.PI * freq * t) * Math.min(1, t / attack) * Math.exp(-t / decay);
  }
  return out;
}

function mix(...parts) {
  const out = new Float32Array(Math.max(...parts.map(([sig, at = 0]) => sig.length + Math.round(at * SAMPLE_RATE))));
  for (const [sig, at = 0, gain = 1] of parts) {
    const offset = Math.round(at * SAMPLE_RATE);
    for (let i = 0; i < sig.length; i++) out[i + offset] += sig[i] * gain;
  }
  return out;
}

/** Key root (MIDI pitch class) and whether it's minor, from names like "A minor", "C#", "Ebm". */
export function parseKey(key) {
  const match = /^\s*([A-G])([#b]?)\s*(m(?!aj)|min|minor)?/i.exec(String(key ?? ''));
  if (!match) return { root: 9, minor: true };
  const root = (NOTE[match[1].toUpperCase()] + (match[2] === '#' ? 1 : match[2] === 'b' ? -1 : 0) + 12) % 12;
  return { root, minor: Boolean(match[3]) };
}


/** One effect: { signal, offset } where offset shifts it so its accent lands on the effect time. */
function effectSound(sound, random, key) {
  const top = 72 + key.root; // an octave above middle C, in key
  const third = key.minor ? 3 : 4;
  switch (sound) {
    case 'click':
      return { signal: mix([sine(1760, 0.06, 0.0005, 0.012)], [noiseHit(random, 0.02, 0.003, 2000, 9000), 0, 0.5]), offset: 0, gain: 0.09 };
    case 'tick':
      return { signal: sine(2093, 0.05, 0.0005, 0.01), offset: 0, gain: 0.05 };
    case 'type':
      return { signal: mix([sine(2400 + random() * 600, 0.04, 0.0004, 0.007)], [noiseHit(random, 0.015, 0.002, 3000, 10000), 0, 0.4]), offset: 0, gain: 0.03 };
    case 'pop': {
      const n = Math.ceil(0.09 * SAMPLE_RATE);
      const out = new Float32Array(n);
      let phase = 0;
      for (let i = 0; i < n; i++) {
        const t = i / SAMPLE_RATE;
        phase += (380 + 700 * Math.exp(-t / 0.018)) / SAMPLE_RATE;
        out[i] = Math.sin(2 * Math.PI * phase) * Math.min(1, t / 0.001) * Math.exp(-t / 0.025);
      }
      return { signal: out, offset: 0, gain: 0.1 };
    }
    case 'whoosh':
      return { signal: whoosh(random, 0.45), offset: -0.22, gain: 0.05 };
    case 'swoosh': {
      const length = 0.35;
      const out = riser(random, length);
      for (let i = 0; i < out.length; i++) out[i] *= Math.sin((Math.PI * i) / out.length) ** 0.5;
      return { signal: lowpass(out, 6000), offset: -length, gain: 0.08 };
    }
    case 'chime':
      return { signal: mix([sine(hz(top + 12), 1, 0.003, 0.35)], [sine(hz(top + 19), 1, 0.003, 0.35), 0.06]), offset: 0, gain: 0.06 };
    case 'success':
      return {
        signal: mix([sine(hz(top), 0.9, 0.003, 0.3)], [sine(hz(top + third), 0.9, 0.003, 0.3), 0.08], [sine(hz(top + 7), 0.9, 0.003, 0.3), 0.16], [sine(hz(top + 12), 1.1, 0.003, 0.4), 0.24]),
        offset: 0,
        gain: 0.055,
      };
    case 'impact':
      return { signal: impact(random), offset: 0, gain: 0.3 };
    case 'riser':
      return { signal: riser(random, 1.5), offset: -1.5, gain: 0.07 };
    default:
      return null;
  }
}

/** Typing: one soft key tick every 70–140 ms across each span. */
function typingTimes(spans, random) {
  const times = [];
  for (const { start, end } of spans ?? []) {
    for (let t = start; t < end; t += 0.07 + random() * 0.07) times.push(t);
  }
  return times;
}

/** Smooth gain envelope that pulls the music down during `duck` spans (80 ms ramps). */
function duckGain(spans, length) {
  if (!spans?.length) return null;
  const gain = new Float32Array(length).fill(1);
  const ramp = 0.08 * SAMPLE_RATE;
  for (const { start, end, amount = 0.5 } of spans) {
    const a = Math.round(start * SAMPLE_RATE);
    const b = Math.round(end * SAMPLE_RATE);
    const floor = 1 - Math.min(0.9, Math.max(0, amount));
    for (let i = Math.max(0, a - ramp); i < Math.min(length, b + ramp); i++) {
      const edge = i < a ? (a - i) / ramp : i > b ? (i - b) / ramp : 0;
      gain[i] = Math.min(gain[i], floor + (1 - floor) * edge);
    }
  }
  return gain;
}

/** Small Schroeder room for depth. */
function room(left, right, amount) {
  if (amount <= 0) return;
  const combs = [1557, 1617, 1491, 1422].map((d) => Math.round((d * SAMPLE_RATE) / 44100));
  for (const channel of [left, right]) {
    const dry = Float32Array.from(channel);
    const wet = new Float32Array(channel.length);
    for (const [k, delay] of combs.entries()) {
      const buffer = new Float32Array(delay + (channel === right ? 23 : 0));
      let index = 0;
      for (let i = 0; i < dry.length; i++) {
        const out = buffer[index];
        buffer[index] = dry[i] + out * (0.78 - k * 0.02);
        index = (index + 1) % buffer.length;
        wet[i] += out / combs.length;
      }
    }
    lowpass(wet, 5000);
    for (let i = 0; i < channel.length; i++) channel[i] = dry[i] + wet[i] * amount;
  }
}

// -- Arrangement ---------------------------------------------------------------------------

/** Voice a chord around middle C, close to the previous voicing. */
function voice(chord, octave = 4) {
  return chord.intervals.map((interval) => 12 * (octave + 1) + chord.root + interval).map((m) => (m > 12 * (octave + 1) + 11 ? m - 12 : m));
}

/**
 * Render a normalized score to stereo Float32 channels. Sections are consecutive; each bar takes
 * the next chord of its section (cycling). `hits` are placed on beats counted from 0.
 */
export function renderScore(score, { bed } = {}) {
  const effectsOnly = score.style === 'none';
  const style = STYLES[score.style] ?? STYLES.pop;
  const { beat, bar, seconds } = scoreTiming(score);
  const total = Math.min(MAX_SECONDS, seconds) + (effectsOnly ? 0.5 : score.ending === 'stop' ? 0.05 : TAIL_SECONDS);
  const random = rng(hash(JSON.stringify(score)));
  const music = new Track(Math.ceil(total * SAMPLE_RATE));
  const drums = new Track(Math.ceil(total * SAMPLE_RATE));
  const swing = (step16) => (step16 % 2 === 1 ? style.swing * (beat / 4) : 0);
  const KICK = kick(style.kick === 'none' ? 'four' : style.kick, random);
  const SNARE = snare(style.snare === 'none' ? 'snare' : style.snare, random);
  const HAT = hat(random, false);
  const OPEN = hat(random, true);
  const bright = style.bright;

  let barStart = 0;
  for (const [sectionIndex, section] of (effectsOnly ? [] : score.sections).entries()) {
    const level = ENERGY[section.energy] ?? ENERGY.mid;
    for (let b = 0; b < section.bars; b++) {
      const t0 = barStart * bar + b * bar;
      if (t0 >= MAX_SECONDS) break;
      const chord = parseChord(section.chords[b % section.chords.length]);
      const notes = voice(chord, 4);
      const cutoff = 500 + 5500 * level.filter * bright;
      const lastBar = sectionIndex === score.sections.length - 1 && b === section.bars - 1;

      // Pad: sustained chord for the bar.
      if (level.pad) {
        const shape = style.pad === 'strings' ? 'saw' : style.pad === 'keys' ? 'triangle' : style.pad === 'power' ? 'saw' : style.pad;
        const padNotes = style.pad === 'power' ? [notes[0], notes[0] + 7, notes[0] + 12] : notes;
        const length = lastBar && score.ending !== 'stop' ? bar + TAIL_SECONDS * 0.6 : bar;
        for (const [k, m] of padNotes.entries()) {
          const pad = tone(shape, m, length, { a: style.pad === 'keys' ? 0.01 : 0.18, d: 0.6, s: style.pad === 'keys' ? 0.35 : 0.75, r: 0.25, detune: style.pad === 'keys' ? 0 : 9, cutoff: Math.min(cutoff, style.pad === 'strings' ? 2600 : 4000), vibrato: style.pad === 'strings' ? 0.003 : 0 });
          music.add(pad, t0, (0.11 * level.pad) / Math.sqrt(padNotes.length), k % 2 ? 0.25 : -0.25);
        }
      }

      // Arp / stabs / ostinato on 8ths or 16ths.
      if (level.arp) {
        const steps = style.arp === 'square16' || style.arp === 'ostinato' ? 16 : 8;
        for (let k = 0; k < steps; k++) {
          if (style.arp === 'stab' && k % 2 === 0) continue;
          if (style.arp === 'bell' && k % 4 !== 0) continue;
          const step16 = (k * 16) / steps;
          const at = t0 + (step16 * beat) / 4 + swing(step16);
          const pool = [...notes, notes[0] + 12];
          const m = (style.arp === 'power8' ? notes[0] : pool[[0, 2, 1, 3, 2, 1][k % 6] % pool.length]) + (style.arp === 'ostinato' ? 0 : 12);
          const shape = style.arp === 'square16' ? 'square' : style.arp === 'bell' ? 'sine' : style.arp === 'keys' ? 'triangle' : style.arp === 'power8' ? 'saw' : 'square';
          const decay = style.arp === 'bell' ? 0.9 : style.arp === 'keys' ? 0.35 : 0.12;
          const note = tone(shape, m, decay, { a: 0.002, d: decay, s: 0, r: 0.05, cutoff: Math.min(cutoff, 3800) });
          music.add(note, at, 0.06 * level.arp, k % 2 ? 0.35 : -0.35);
        }
      }

      // Bass.
      if (level.bass) {
        const root = 12 * 2 + chord.root + 12;
        const pattern = style.bass === 'offbeat' ? [2, 6, 10, 14] : style.bass === 'drone' ? [0] : style.bass === 'sub' ? [0, 6, 10] : [0, 2, 4, 6, 8, 10, 12, 14];
        for (const step16 of pattern) {
          const length = style.bass === 'drone' ? bar : style.bass === 'sub' ? beat * 1.2 : beat / 2.2;
          const shape = style.bass === 'sub' || style.bass === 'drone' ? 'sine' : 'saw';
          const note = tone(shape, root, length, { a: 0.004, d: 0.15, s: 0.7, r: 0.06, cutoff: shape === 'sine' ? 18000 : 600 + 400 * level.filter, detune: shape === 'saw' ? 4 : 0 });
          // Offbeat bass sits under the kick so the pulse stays on the beat.
          music.add(note, t0 + (step16 * beat) / 4 + swing(step16), (style.bass === 'offbeat' ? 0.1 : 0.2) * level.bass);
        }
      }

      // Lead motif: chord tones on a two-bar rhythm.
      if (level.lead) {
        const rhythm = b % 2 === 0 ? [0, 3, 6, 8, 12] : [0, 4, 8, 10];
        for (const [k, step16] of rhythm.entries()) {
          const m = notes[(k + b) % notes.length] + 12;
          const note = tone(style.lead === 'strings' ? 'saw' : style.lead, m, beat * 0.6, { a: 0.01, d: 0.2, s: 0.5, r: 0.12, cutoff: 3200 * bright, detune: 6, vibrato: 0.004 });
          music.add(note, t0 + (step16 * beat) / 4 + swing(step16), 0.07 * level.lead, 0.1);
        }
      }

      // Drums.
      if (level.drums && style.kick !== 'none') {
        for (let step16 = 0; step16 < 16; step16++) {
          const at = t0 + (step16 * beat) / 4 + swing(step16);
          const kickHere =
            style.kick === 'four' ? step16 % 4 === 0
            : style.kick === 'boombap' ? [0, 7, 10].includes(step16)
            : style.kick === 'taiko' ? [0, 6, 8, 12].includes(step16)
            : style.kick === 'rock' ? [0, 8, 10].includes(step16)
            : [0, 6, 10].includes(step16);
          if (kickHere) drums.add(KICK, at, (style.kick === 'four' && style.bass === 'offbeat' ? 0.7 : 0.55) * level.drums);
          if (style.snare !== 'none' && (step16 === 4 || step16 === 12)) drums.add(SNARE, at, 0.22 * level.drums, -0.05);
          const hatHere = style.hats === 'sixteenths' ? true : style.hats === 'offbeat' ? step16 % 4 === 2 : style.hats === 'eighths' ? step16 % 2 === 0 : false;
          if (hatHere && level.drums > 0.5) drums.add(step16 === 14 && style.hats !== 'sixteenths' ? OPEN : HAT, at, 0.05 * level.drums, 0.3);
        }
      }
    }
    barStart += section.bars;
  }

  // Hits on beats.
  for (const hit of score.hits ?? []) {
    const at = hit.beat * beat;
    if (at >= total) continue;
    if (hit.sound === 'impact') music.add(impact(random), at, 0.32);
    else if (hit.sound === 'riser') music.add(riser(random, Math.min(at, bar)), at - Math.min(at, bar), 0.07);
    else if (hit.sound === 'whoosh') music.add(whoosh(random), at - 0.25, 0.08);
    else if (hit.sound === 'stop') {
      const from = Math.round(at * SAMPLE_RATE);
      for (const track of [music, drums]) {
        track.left.fill(0, from, Math.min(track.left.length, from + Math.round(beat * SAMPLE_RATE)));
        track.right.fill(0, from, Math.min(track.right.length, from + Math.round(beat * SAMPLE_RATE)));
      }
    }
  }

  // Lo-fi texture.
  if (style.crackle) {
    for (let i = 0; i < music.left.length; i++) {
      const pop = random() < 0.0004 ? (random() * 2 - 1) * 0.15 : 0;
      const hiss = (random() * 2 - 1) * 0.002;
      music.left[i] += pop + hiss;
      music.right[i] += pop + hiss;
    }
  }

  if (!effectsOnly) room(music.left, music.right, style.room);
  // The user's song under an effects-only score: it gets the ducking, the effects ride on top.
  if (bed) {
    for (let i = 0; i < music.left.length && i < bed.left.length; i++) {
      music.left[i] += bed.left[i];
      music.right[i] += bed.right[i];
    }
  }
  const left = new Float32Array(music.left.length);
  const right = new Float32Array(music.right.length);
  const duck = duckGain(score.duck, left.length);
  for (let i = 0; i < left.length; i++) {
    const g = duck ? duck[i] : 1;
    left[i] = (music.left[i] + drums.left[i]) * g;
    right[i] = (music.right[i] + drums.right[i]) * g;
  }

  // Sound effects ride on top of the music, unducked, with a little room.
  const effects = new Track(left.length);
  const key = parseKey(score.key);
  const place = (sound, time, gain = 1, pan = 0) => {
    const effect = effectSound(sound, random, key);
    if (!effect) return;
    const at = Math.max(0, time + effect.offset);
    if (at < total) effects.add(effect.signal, at, effect.gain * gain, pan);
  };
  // A finished song is mastered louder than composed music; lift the effects to sit the same way.
  const lift = bed ? 2.2 : 1;
  for (const effect of score.effects ?? []) place(effect.sound, effect.time, (effect.gain ?? 1) * lift, effect.pan ?? 0);
  for (const time of typingTimes(score.typing, random)) place('type', time, lift, (random() - 0.5) * 0.3);
  room(effects.left, effects.right, 0.08);
  for (let i = 0; i < left.length; i++) {
    left[i] += effects.left[i];
    right[i] += effects.right[i];
  }

  if (bed) finishOverBed(left, right);
  else master(left, right, effectsOnly ? 'stop' : score.ending, { normalize: !effectsOnly });
  return { left, right, seconds: left.length / SAMPLE_RATE };
}

/** Over a finished song: keep its level, only catch peaks the effects push over -1 dBFS. */
function finishOverBed(left, right) {
  const ceiling = 0.89;
  for (const channel of [left, right])
    for (let i = 0; i < channel.length; i++) {
      const v = channel[i];
      if (Math.abs(v) > ceiling * 0.8) channel[i] = Math.sign(v) * (ceiling * 0.8 + ceiling * 0.2 * Math.tanh((Math.abs(v) - ceiling * 0.8) / (ceiling * 0.2)));
    }
  const fade = Math.round(0.05 * SAMPLE_RATE);
  for (let i = 0; i < fade && i < left.length; i++) {
    const g = i / fade;
    left[left.length - 1 - i] *= g;
    right[right.length - 1 - i] *= g;
  }
}

/** Decode `seconds` of a song from `start` to 48 kHz stereo. */
async function decodeBed(file, start, seconds) {
  const { runFfmpeg } = await import('./video-frames.mjs');
  const { code, stdout, stderr } = await runFfmpeg(['-v', 'error', '-ss', String(start), '-t', String(seconds), '-i', file, '-vn', '-ac', '2', '-ar', String(SAMPLE_RATE), '-f', 'f32le', 'pipe:1']);
  if (code !== 0) throw new Error(stderr.trim() || 'Could not read the song');
  const bytes = Uint8Array.from(stdout.subarray(0, stdout.byteLength - (stdout.byteLength % 8)));
  const samples = new Float32Array(bytes.buffer);
  const left = new Float32Array(samples.length / 2);
  const right = new Float32Array(samples.length / 2);
  for (let i = 0; i < left.length; i++) {
    left[i] = samples[2 * i];
    right[i] = samples[2 * i + 1];
  }
  return { left, right };
}

/** Gentle glue: soft clip to about -1 dBFS, short fade in, fade the tail out. */
function master(left, right, ending, { normalize = true } = {}) {
  let peak = 1e-6;
  for (let i = 0; i < left.length; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  // Music is normalized to its peak; an effects-only track keeps its own (quiet) level.
  const drive = normalize ? 1.4 / peak : 1.4 / Math.max(peak, 0.45);
  const norm = 0.89 / Math.tanh(1.4);
  const fadeIn = Math.round(0.01 * SAMPLE_RATE);
  const fadeOut = Math.round((ending === 'stop' ? 0.05 : TAIL_SECONDS * 0.8) * SAMPLE_RATE);
  for (let i = 0; i < left.length; i++) {
    let gain = norm;
    if (i < fadeIn) gain *= i / fadeIn;
    if (i > left.length - fadeOut) gain *= (left.length - i) / fadeOut;
    left[i] = Math.tanh(left[i] * drive) * gain;
    right[i] = Math.tanh(right[i] * drive) * gain;
  }
}

/** 16-bit PCM WAV bytes. */
export function wavBytes(left, right) {
  const frames = left.length;
  const buffer = Buffer.alloc(44 + frames * 4);
  buffer.write('RIFF', 0, 'ascii');
  buffer.writeUInt32LE(36 + frames * 4, 4);
  buffer.write('WAVEfmt ', 8, 'ascii');
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(2, 22);
  buffer.writeUInt32LE(SAMPLE_RATE, 24);
  buffer.writeUInt32LE(SAMPLE_RATE * 4, 28);
  buffer.writeUInt16LE(4, 32);
  buffer.writeUInt16LE(16, 34);
  buffer.write('data', 36, 'ascii');
  buffer.writeUInt32LE(frames * 4, 40);
  for (let i = 0; i < frames; i++) {
    buffer.writeInt16LE(Math.round(Math.max(-1, Math.min(1, left[i])) * 32767), 44 + i * 4);
    buffer.writeInt16LE(Math.round(Math.max(-1, Math.min(1, right[i])) * 32767), 46 + i * 4);
  }
  return buffer;
}

/**
 * Sidecar op: render a normalized score into the project's `generated/` folder.
 * Returns the absolute path and the music's length (grid length plus its tail).
 */
export async function composeMusic({ projectDir, score, name }) {
  if (!/^[\w-]{1,60}$/.test(String(name))) throw new Error('Invalid music file name');
  const bed = score.style === 'none' && score.bed?.path ? await decodeBed(score.bed.path, score.bed.start ?? 0, scoreTiming(score).seconds + 0.5) : null;
  const { left, right, seconds } = renderScore(score, { bed });
  const target = resolveInside(projectDir, `generated/${name}.wav`);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, wavBytes(left, right));
  return { path: target, seconds: Math.round(seconds * 1000) / 1000, gridSeconds: Math.round(scoreTiming(score).seconds * 1000) / 1000 };
}
