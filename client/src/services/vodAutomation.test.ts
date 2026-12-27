import { beforeEach, afterEach, describe, vi, it, expect } from 'vitest';
import { automations, startVodAutomation, configure, toggleAutomation } from './vodAutomation';
import type { VodRule } from '@/lib/vodAutomation';

const mock = vi.hoisted(() => ({
  clip: 'one',
  user: 1,
  complete: false,
  balance: 300,
  start: vi.fn(async () => 'download'),
  detect: vi.fn(async () => ({ success: true })),
}));
vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({ user: { id: mock.user }, isAuthenticated: true }),
}));
vi.mock('@/stores/platform', () => ({
  useVodAutomationSearch: () => ({
    setActivePlatform: vi.fn(),
    searchClips: async () => ({
      success: true,
      clips: [
        {
          clipType: 'COMPLETE',
          clipId: mock.clip,
          title: 'title',
          playlistUrl: 'url',
          duration: 28800,
        },
      ],
    }),
  }),
}));
vi.mock('@/services/database', () => ({
  getCurrentUserId: () => mock.user,
  getCreatorProfile: async () => ({
    name: 'creator',
    user_id: '1',
    platform_links: [{ platform: 'kick', platform_id: 'channel' }],
  }),
  getAllPrompts: async () => [{ id: 'prompt', content: 'Find jokes' }],
  getRawVideosByProjectId: async () => [
    { id: 'video', source_clip_id: mock.clip, duration: 28800 },
  ],
}));
vi.mock('@/services/twitch', () => ({}));
vi.mock('@/services/youtube', () => ({}));
vi.mock('@/services/kick', () => ({ checkKickLivestream: async () => ({ isLive: false }) }));
vi.mock('@/services/organizationProfilesApi', () => ({}));
vi.mock('@/composables/useDownloads', () => ({
  useDownloads: () => ({
    initialize: async () => {},
    startDownload: mock.start,
    getDownload: () => ({
      projectId: 'project',
      progress: { status: 'running' },
      result: mock.complete ? { success: true } : undefined,
      rawVideoId: mock.complete ? 'video' : undefined,
    }),
  }),
}));
vi.mock('@/composables/useChunkedClipDetection', () => ({
  useChunkedClipDetection: () => ({ detectClipsWithChunking: mock.detect, progress: () => null }),
}));
vi.mock('@/composables/useCreditBalance', () => ({
  useCreditBalance: () => ({
    fetchBalance: async () => true,
    hoursRemaining: { value: mock.balance },
  }),
}));
vi.mock('@/composables/useToast', () => ({
  useToast: () => ({ error: vi.fn(), success: vi.fn() }),
}));

const rule: VodRule = {
  platform: 'kick',
  channel: 'channel',
  range: 'entire',
  stopAfterHours: 4,
  minutes: 60,
  promptId: 'prompt',
};
describe('background VOD processing', () => {
  let stop: () => void;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    Object.assign(mock, { clip: 'one', user: 1, complete: false, balance: 300 });
    const data = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      setItem: (key: string, value: string) => data.set(key, value),
      getItem: (key: string) => data.get(key),
    });
    vi.stubGlobal('navigator', { onLine: true });
    stop = startVodAutomation(1);
  });
  afterEach(() => {
    stop();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  it('waits for a new upload, then downloads without AI when disabled', async () => {
    await configure('id', { ...rule, promptId: null }, false);
    await vi.advanceTimersByTimeAsync(5000);
    expect(mock.start).not.toHaveBeenCalled();
    mock.clip = 'two';
    await vi.advanceTimersByTimeAsync(900000);
    mock.complete = true;
    await vi.advanceTimersByTimeAsync(10000);
    expect(mock.start).toHaveBeenCalledTimes(1);
    expect(mock.detect).not.toHaveBeenCalled();
  });
  it('resumes a pending job after restart and only charges once', async () => {
    await configure('id', rule, true);
    await vi.advanceTimersByTimeAsync(5000);
    expect(mock.start).toHaveBeenCalledWith(
      'title',
      'url',
      'channel',
      undefined,
      'one',
      28800,
      expect.objectContaining({ creatorProfileId: 'id' })
    );
    expect(mock.detect).not.toHaveBeenCalled();
    stop();
    mock.complete = true;
    stop = startVodAutomation(1);
    await vi.advanceTimersByTimeAsync(910000);
    expect(mock.detect).toHaveBeenCalledWith(
      'project',
      'Find jokes',
      expect.objectContaining({ startTime: 0, endTime: 14400, overlapSeconds: 0 })
    );
    expect(mock.detect).toHaveBeenCalledTimes(1);
    expect(mock.start).toHaveBeenCalledTimes(1);
  });
  it.each(['pause', 'balance', 'switch'])('does not submit detection after %s', async (reason) => {
    await configure('id', rule, true);
    await vi.advanceTimersByTimeAsync(5000);
    if (reason === 'pause') toggleAutomation('id');
    if (reason === 'balance') mock.balance = 100;
    if (reason === 'switch') {
      stop();
      mock.user = 2;
      stop = startVodAutomation(2);
      expect(automations.value).toEqual({});
    }
    mock.complete = true;
    await vi.advanceTimersByTimeAsync(10000);
    expect(mock.detect).not.toHaveBeenCalled();
    if (reason === 'balance') expect(automations.value.id.error).toContain('Insufficient');
  });
});
