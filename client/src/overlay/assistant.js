import api from '@/services/api';
import { clone, group, kits, templates, layer } from './kits';

const frameColors = new Set(['ink', 'textColor', 'border', 'fill']);
const limits = {
  x: [-1920, 3840],
  y: [-1080, 2160],
  size: [8, 500],
  angle: [-360, 360],
  z: [5, 500],
  opacity: [0, 100],
  borderSize: [0, 48],
};
const hex = (value) => typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value);
const options = {
  style: ['Signature', 'Round', 'Clean', 'Notched'],
  fx: ['Still', 'Float', 'Pulse'],
};
function applyProperties(target, props) {
  const bounds = { ...limits };
  if (target.frame) Object.assign(bounds, { frame: [24, 3840], h: [24, 2160] });
  if (target.kind) Object.assign(bounds, { width: [12, 3840], height: [12, 2160] });
  for (const [key, value] of Object.entries(props || {})) {
    if (Object.hasOwn(bounds, key) && Number.isFinite(value)) {
      const [min, max] = bounds[key];
      target[key] = Math.min(max, Math.max(min, value));
    } else if (frameColors.has(key) && hex(value)) {
      // Only frames have a separate caption and plate. Text and shapes share the ink channel.
      const channel = target.frame ? key : key === 'border' ? 'edge' : 'ink';
      target[channel] = value;
    } else if (key === 'txt' && typeof value === 'string') target.txt = value.slice(0, 120);
    else if (key === 'hide' && typeof value === 'boolean') target.hide = value;
    else if (Object.hasOwn(options, key) && options[key].includes(value)) target[key] = value;
  }
}
function createLayer(type, name) {
  const label = typeof name === 'string' ? name.slice(0, 64) : type;
  if (type === 'frame' || type === 'bar')
    return {
      ...layer(label, label, 960, 540, 40, 640, type === 'bar' ? 92 : 360),
      bar: type === 'bar',
      style: 'Clean',
    };
  if (type === 'text') return layer(label, 'Your text', 960, 540, 70);
  if (['ellipse', 'rectangle'].includes(type))
    return {
      ...layer(label, '', 960, 540, 0),
      kind: type === 'ellipse' ? 'Ellipse' : 'Rectangle',
      width: 400,
      height: 230,
    };
  throw Error('Unknown layer type. Ask for another revision.');
}

// Only whitelisted document edits cross the model boundary. Existing scene indexes
// stay stable throughout a batch, even if a previous operation removes a layer.
export function composeDraft(state, draft) {
  const fresh = Number.isInteger(draft.kit) && !!templates[draft.kit];
  const doc = clone(fresh ? templates[draft.kit] : state);
  const scene = doc.scenes[doc.idx],
    removed = new Set(),
    added = [];
  if (hex(draft.accent)) doc.color = draft.accent;
  if (hex(draft.background)) scene.bg = { mode: 'Solid', base: draft.background };
  if (typeof draft.animated === 'boolean') doc.motion = draft.animated;
  if (fresh) doc.handle = state.handle;
  for (const operation of (draft.operations ?? []).slice(0, 32)) {
    const { op, index, type, name, props } = operation;
    if (op === 'add') {
      const item = createLayer(type, name);
      applyProperties(item, props);
      added.unshift(item);
      continue;
    }
    const item = Number.isInteger(index) && scene.layers[index];
    if (!item || item.locked) continue;
    if (op === 'edit') applyProperties(item, props);
    if (op === 'remove') removed.add(index);
  }
  scene.layers = [...added, ...scene.layers.filter((_, i) => !removed.has(i))];
  doc.sel = -1;
  return { doc, fresh };
}

export async function chat(brief, state, messages, pending) {
  const scene = state.scenes[state.idx];
  const context = {
    kits: kits.map((k) => [k.id, k.name, group(k.id), k.genre]),
    project: {
      kit: state.k,
      color: state.color,
      motion: state.motion,
      handle: state.handle,
      scene: scene.name,
      background: scene.bg?.base,
      layers: scene.layers.map(({ src, points, keys, ...props }, index) => ({ index, ...props })),
    },
    history: messages
      .slice(-12)
      .map(({ role, content }) => ({ role, content: content.slice(0, 1500) })),
    pending,
  };
  const { data } = await api.post('/overlays/chat', { brief, context }, { timeout: 210000 });
  return data;
}
