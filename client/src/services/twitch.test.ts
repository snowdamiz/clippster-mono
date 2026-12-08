import { afterEach, describe, expect, it, vi } from 'vitest';
import { invoke } from '@tauri-apps/api/core';
import { checkTwitchLivestream } from './twitch';

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn() }));

afterEach(() => vi.restoreAllMocks());

describe('checkTwitchLivestream', () => {
  it('returns live channel data used by the cards and stream viewer', async () => {
    const status = { isLive: true, channelName: 'example', viewerCount: 42 };
    vi.mocked(invoke).mockResolvedValueOnce(JSON.stringify(status));
    await expect(checkTwitchLivestream('https://www.twitch.tv/example')).resolves.toEqual(status);
    expect(invoke).toHaveBeenCalledWith('check_twitch_livestream', { channel: 'example' });
  });

  it('propagates lookup failures instead of reporting a live channel as offline', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(invoke).mockRejectedValueOnce(new Error('Twitch returned no channel data'));
    await expect(checkTwitchLivestream('example')).rejects.toThrow('Twitch returned no channel data');
  });
});
