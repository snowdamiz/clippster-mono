import { describe, expect, it } from 'vitest';
import { runInNewContext } from 'node:vm';
import { kitCss, kitScript, resolvedStyle } from './kit';
import { validateDocument } from '../director/validate';

describe('style kit', () => {
  it('fills unset style fields from the defaults and writes CSS variables', () => {
    const style = resolvedStyle({ palette: { accent: '#FF3366' }, display: 'Bebas Neue' });
    expect(style.palette.accent).toBe('#FF3366');
    expect(style.palette.bg).toBe('#0B0C10');
    const css = kitCss({ palette: { accent: '#FF3366' }, display: 'Bebas Neue', radius: 8 });
    expect(css).toContain('--kit-accent: #FF3366;');
    expect(css).toContain('--kit-display: "Bebas Neue", "Montserrat", sans-serif;');
    expect(css).toContain('--kit-radius: 8px;');
  });

  it('defines the kit helpers with the chosen motion feel', () => {
    const window: Record<string, any> = {};
    runInNewContext(kitScript({ motion: 'bouncy' }), { window, document: {}, getComputedStyle: () => ({}) });
    expect(window.kit.ease.out).toBe('back.out(1.7)');
    for (const name of ['rise', 'pop', 'wipe', 'slam', 'type', 'count', 'drift', 'trace', 'focus', 'depth', 'exit', 'letters', 'words', 'v'])
      expect(typeof window.kit[name]).toBe('function');
  });

  it('validates a document style', () => {
    const context = { media: [], maxSeconds: 60, hasExample: false, compositions: new Set(['compositions/t.html']) } as any;
    const base = { title: 'T', format: { width: 1920, height: 1080, fps: 30 }, music: null, overlays: [], shots: [{ id: 's', scene: { composition: 'compositions/t.html', label: 'T', variables: {} }, duration: 2, move: 'none', transitionIn: 'cut', refShot: null }] };
    const ok = validateDocument({ ...base, style: { palette: { accent: '#22CC88' }, display: 'Bebas Neue', motion: 'smooth', radius: 12 } }, context);
    expect(ok.errors).toEqual([]);
    expect(ok.document.style).toEqual({ palette: { accent: '#22CC88' }, display: 'Bebas Neue', motion: 'smooth', radius: 12 });
    const bad = validateDocument({ ...base, style: { palette: { accent: 'red', glow: '#fff' }, display: 'Comic Sans', motion: 'wobbly' } }, context);
    expect(bad.errors).toEqual([
      'style.palette.accent must be #rrggbb.',
      'style.palette.glow: use bg, surface, text, muted, accent, accent2.',
      'style.display must be one of Bebas Neue, Montserrat, Roboto, Roboto Condensed, Roboto SemiCondensed.',
      'style.motion must be snappy, smooth or bouncy.',
    ]);
  });
});
