// FIXTURE stub for client/src/utils/aiImageExport.ts (harness only). Records the call; writes nothing.
const calls: string[] = [];
(window as any).__exportCalls = calls;
export async function exportImageToDisk(_o: any) { calls.push('exportImageToDisk'); }
export async function saveImageLocally(_o: any) { calls.push('saveImageLocally'); }
export async function saveWorkableImageFile(_o: any) { calls.push('saveWorkableImageFile'); return { filePath: null }; }
export async function createWorkableImageProject(_o: any) { calls.push('createWorkableImageProject'); return { backendProjectId: 0 }; }
