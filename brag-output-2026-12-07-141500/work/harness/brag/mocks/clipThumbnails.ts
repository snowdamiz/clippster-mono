import { CLIPS } from './fixtures';
const byBuild = (id: string) => CLIPS.find((c) => 'build-' + c.id === id)?.thumb || null;
const s = { getBuildThumbnail: byBuild, getThumbnail: (id: string) => CLIPS.find((c) => c.id === id)?.thumb || null, hasBuildThumbnail: () => true, setBuildThumbnail: () => {}, loadThumbnailsLazy: async () => {} };
export const useClipThumbnailStore = () => s;
