import { SYSTEM_DETECTION_PROMPTS } from '@clippster/shared-types';

export interface DetectionPrompt {
  id: string;
  name: string;
  content: string;
}

// Keep the stored mobile selection IDs stable across preset updates.
const mobileIds = {
  'system-defaultPromptContent': 'default-clip-detector',
  'system-gamingPromptContent': 'gaming-stream-clip-detector',
  'system-gamblingPromptContent': 'gambling-stream-clip-detector',
  'system-breakingNewsPromptContent': 'breaking-news-trending-viral',
  'system-irlPromptContent': 'irl-just-chatting',
  'system-musicPromptContent': 'music-performance',
} as const;

export const DEFAULT_DETECTION_PROMPTS: DetectionPrompt[] = SYSTEM_DETECTION_PROMPTS.map(
  ({ id, name, content }) => ({ id: mobileIds[id], name, content }),
);
