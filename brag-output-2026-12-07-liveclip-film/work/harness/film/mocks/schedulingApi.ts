export * from '@/services/schedulingApi?real';
import { film, buildScheduledPost } from './services';
export async function schedulePost(data: any) {
  // Fixture: record what the real dialog would send; no request is made.
  (window as any).__lastSchedulePayload = data;
  const post = buildScheduledPost(data.scheduled_at);
  film.scheduledPosts = [post];
  return { success: true, post };
}
export async function listScheduledPosts() { return { success: true, posts: film.scheduledPosts }; }
export async function listOrgScheduledPosts() { return { success: true, posts: [] }; }
export async function listExternalPosts() { return { success: true, submissions: [] }; }
export async function updateScheduledPostMedia() { return new Promise(() => {}); }
export async function cancelScheduledPost() { return { success: false }; }
export async function deleteScheduledPost() { return { success: false }; }
