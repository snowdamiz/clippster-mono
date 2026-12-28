import { it, expect, vi } from 'vitest';
import { navigationItems } from '@/config/navigation';
import { clone, group, groups, templates } from './kits';
import { composeDraft } from './assistant';
import { packDocument, unpackDocument } from './library';

vi.mock('@/services/api', () => ({ default: {} }));
vi.mock('./render', () => ({}));
vi.mock('./export', () => ({}));

it('places Overlay Creator directly above Recording Studio', () => {
  const i = navigationItems.findIndex((item) => item.path === '/overlay-creator');
  expect(i).toBeGreaterThan(0);
  expect(navigationItems[i + 1].path).toBe('/studio/record');
});
it('provides 20 category designs and five animated packs with editable scenes', () => {
  expect(
    groups.map((category: string) => templates.filter((p: any) => group(p.k) === category).length)
  ).toEqual([4, 4, 4, 4, 4, 5]);
  for (const t of templates) {
    expect(t.motion).toBe(group(t.k) === 'Animated');
    expect(t.scenes.length).toBe(9);
    for (const scene of t.scenes) expect(scene.layers.length).toBeGreaterThan(0);
  }
});
it('previews safe revisions without modifying the manual project or locked layers', () => {
  const original = clone(templates[0]);
  const layers = original.scenes[0].layers;
  layers[0].locked = true;
  const { doc } = composeDraft(original, {
    operations: [
      { op: 'remove', index: 0 },
      { op: 'edit', index: 1, props: { txt: 'Test', src: 'https://example.org', opacity: 200 } },
      { op: 'add', type: 'ellipse', props: { width: 345, height: 35 } },
    ],
  });
  expect(doc.scenes[0].layers[1]).toEqual(layers[0]);
  expect(doc.scenes[0].layers[2]).toMatchObject({ txt: 'Test', opacity: 100 });
  expect(doc.scenes[0].layers[2].src).toBeUndefined();
  expect(layers[1].txt).not.toEqual('Test');
  expect(doc.scenes[0].layers[0].kind).toEqual('Ellipse');
});
it('stores imported images only once and restores revisions losslessly', () => {
  const p = clone(templates[2]);
  p.scenes[0].bg = { src: 'data:image/png;base64,YWJj' };
  const state = { ...p, versions: [clone(p)] };
  const d = packDocument(state);
  expect(d.assets).toHaveLength(1);
  expect(unpackDocument(d)).toEqual({ ...state, version: 1 });
});

it('maps AI colors to the actual text, shape and frame paint controls', () => {
  const { doc } = composeDraft(templates[0], {
    operations: [
      { op: 'add', type: 'text', props: { textColor: '#ffffff' } },
      { op: 'add', type: 'ellipse', props: { fill: '#aaaaaa', border: '#bbbbbb' } },
      { op: 'edit', index: 0, props: { ink: '#333333', textColor: '#112233' } },
    ],
  });
  const [shape, text, frame] = doc.scenes[0].layers;
  expect(shape).toMatchObject({ ink: '#aaaaaa', edge: '#bbbbbb' });
  expect(text.ink).toBe('#ffffff');
  expect(frame).toMatchObject({ ink: '#333333', textColor: '#112233' });
});
