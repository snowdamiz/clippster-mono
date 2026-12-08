// Fixture overrides for network/DB-backed services used by the real calendar
// and scheduling components. Nothing here talks to a server or a database.
import { film, MOMENT, MEDIA, buildScheduledPost } from '../fixtures';
export const NEVER = () => new Promise<never>(() => {});
export { film, MOMENT, MEDIA, buildScheduledPost };
