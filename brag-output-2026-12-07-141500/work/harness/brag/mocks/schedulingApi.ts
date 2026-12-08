import { film } from './fixtures';
export type ScheduledPost = any; export type ExternalPostSubmission = any;
export const listScheduledPosts = async () => ({ success: true, posts: film.posts });
export const listOrgScheduledPosts = async () => ({ success: true, posts: [] });
export const listExternalPosts = async () => ({ success: true, submissions: [], total: 0 });
export const cancelScheduledPost = async () => ({ success: true });
export const deleteScheduledPost = async () => ({ success: true });
// Demo environment: never contacts the API. Returns a fixture id.
let n = 500; export const schedulePost = async () => ({ success: true, post: { id: ++n } });
export const updateScheduledPostMedia = async (ids: number[]) => ({ success: true, updated: ids.length });
