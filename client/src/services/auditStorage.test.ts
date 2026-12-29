import { it, expect, vi, afterEach } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { deleteProjectWithFiles } from './projectDeletion';
import { useStudioCanvasRecorder } from '@/composables/studio/useStudioCanvasRecorder';
vi.mock('@tauri-apps/api/core', () => ({invoke: vi.fn()}));
vi.mock('@tauri-apps/plugin-dialog', () => ({open: async () => '/pick/my-font.ttf'}));
vi.mock('@/services/storage', () => ({getStoragePaths: () => ({base:'/app',videos:'/app/videos',thumbnails:'/app/thumbs'})}));
vi.mock('@/stores/useInEditorClips', () => ({useInEditorClips: () => ({hydrate(){}, entries:[{clipId:'1', assetPath:'/app/videos/edit'}]})}));
vi.mock('@/services/database', () => ({
  deleteProjectWithRetention: () => ({retainedClipIds:['1']}),
  getRawVideosByProjectId: () => ['edit','shared','unique','../external'].map(id => ({id,file_path:'/app/videos/'+id})),
  getDatabase: () => ({select: (_:string,[id]:string[]) => id==='shared' ? [{id:'second'}] : []})
}));
afterEach(()=> { vi.unstubAllGlobals(); vi.clearAllMocks(); });

it('only deletes an unshared managed video and keeps editor sources', async () => {
  await deleteProjectWithFiles('p');
  expect(vi.mocked(invoke).mock.calls.filter(([cmd]) => cmd !== 'delete_proxy_files')).toEqual([
    ['delete_video_file',{filePath:'/app/videos/unique',thumbnailPath:null}]
  ]);
});
it('recovers ordered chunks after a restart and retains the draft on save failure', async () => {
  const parts = ['2','1'].map(n => [n+'.part',{kind:'file',getFile:()=>new File([n],n+'.part')}]);
  const draft = {entries:()=>parts};
  const directory = {entries:()=>[['draft.webm',{kind:'directory'}]],getDirectoryHandle:()=>draft,removeEntry:vi.fn()};
  vi.stubGlobal('navigator',{storage:{getDirectory:async()=>({getDirectoryHandle:()=>directory})}});
  vi.stubGlobal('window',{confirm:()=>true});
  vi.mocked(invoke).mockRejectedValueOnce(new Error('disk full'));
  await expect(useStudioCanvasRecorder().recover()).rejects.toThrow('disk full');
  expect(directory.removeEntry).not.toHaveBeenCalled();
  await useStudioCanvasRecorder().recover();
  expect(invoke).toHaveBeenCalledWith('studio_save_recording',{bytes:[49,50]});
  expect(directory.removeEntry).toHaveBeenCalledOnce();
});
it('reloads the copied font after a fresh module load',async()=>{
  const storage = new Map();
  vi.stubGlobal('localStorage',{getItem:storage.get.bind(storage),setItem:storage.set.bind(storage)});
  vi.stubGlobal('FontFace',class { async load(){} });
  const add = vi.fn();
  vi.stubGlobal('document',{fonts:{add}});
  vi.mocked(invoke).mockImplementation(async cmd=>cmd==='copy_font_to_app_data'?'/saved/my-font.ttf':[1,2]);
  const manager=async()=> (await import('@/editor/composables/useFontManager')).useFontManager();
  await (await manager()).uploadCustomFont();
  vi.resetModules();
  await manager();
  await vi.waitFor(()=>expect(add).toHaveBeenCalledTimes(2));
  expect(invoke).toHaveBeenLastCalledWith('read_font_file',{path:'/saved/my-font.ttf'});
});
