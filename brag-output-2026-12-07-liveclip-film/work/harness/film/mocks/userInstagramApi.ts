export * from '@/services/userInstagramApi?real';
export async function listUserPosts() { return { success: true, posts: [] }; }
// The real dialog starts a background media upload after scheduling. In the
// fixture it never resolves, so no "upload complete" claim is ever shown.
export function uploadUserMediaForPost(): Promise<any> { return new Promise(() => {}); }
export async function publishToUserInstagram() { throw new Error('Publishing is disabled in the film fixture'); }
