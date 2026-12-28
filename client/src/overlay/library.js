import api from '@/services/api';
import { clone, emptyScene, kits } from './kits';
import { prepareScenes } from './render';
import { renderPng } from './export';

export const errorText = (e) => e.response?.data?.error || e.message || 'Could not load overlays';
export async function listOverlays() {
  return (await api.get('/overlays')).data.items;
}
export function deleteOverlay(id) {
  return api.delete('/overlays/' + id);
}
export function newProject(name) {
  return api
    .post('/overlays', {
      name,
      document: {
        version: 1,
        scenes: [emptyScene()],
        color: kits[0].c,
        idx: 0,
        k: 0,
        motion: false,
        handle: '@channel',
      },
    })
    .then((r) => r.data);
}

// Keep one copy of each imported raster even when it appears in many scenes and revisions.
function visitAssets(doc, fn) {
  for (const scene of doc.scenes) {
    if (scene.bg?.src) fn(scene.bg);
    for (const layer of scene.layers) if (layer.src) fn(layer);
  }
}
export function packDocument(state) {
  const data = clone({ ...state, version: 1 });
  const assets = [];
  for (const doc of [data, ...(data.versions || [])])
    visitAssets(doc, (holder) => {
      let index = assets.indexOf(holder.src);
      if (index === -1) index = assets.push(holder.src) - 1;
      holder.asset = index;
      delete holder.src;
    });
  return { ...data, assets };
}
export function unpackDocument(document) {
  const { assets = [], ...data } = clone(document);
  if (data.version !== 1 || !kits[data.k] || !data.scenes?.[data.idx])
    throw Error('Unsupported overlay document.');
  for (const doc of [data, ...(data.versions || [])])
    for (const s of doc.scenes) {
      for (const holder of [s.bg, ...s.layers]) {
        if (holder?.asset != null) {
          holder.src = assets[holder.asset];
          delete holder.asset;
        }
      }
    }
  return data;
}
export async function loadOverlay(id) {
  const {
    data: { document, ...meta },
  } = await api.get('/overlays/' + id);
  const p = unpackDocument(document);
  await prepareScenes([...p.scenes, ...(p.versions || []).flatMap((v) => v.scenes)]);
  return { ...p, ...meta };
}
export async function saveOverlay({ id, name, kit, revision, state }) {
  const preview = await renderPng(state, state.scenes[state.idx], 0, 480);
  const params = {
    name,
    kit,
    revision,
    thumbnail: preview.toDataURL('image/webp', 0.82),
    document: packDocument(state),
  };
  return (id ? await api.put('/overlays/' + id, params) : await api.post('/overlays', params)).data;
}
