export type UserPost = any;
export const listUserPosts = async () => ({ success: true, posts: [] });
export const uploadUserMediaForPost = async () => ({ success: true, media_url: 'r2://demo' });
export const publishToUserInstagram = async () => { throw new Error('demo: publishing disabled'); };
