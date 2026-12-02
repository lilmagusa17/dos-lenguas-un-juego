import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Registered by hand: Testing Library only auto-cleans when vitest runs with
// `globals: true`, and the tests here import describe/it explicitly instead.
afterEach(cleanup);

/**
 * A fake YouTube IFrame player.
 *
 * Nothing in the test suite is allowed to touch YouTube's network: a flaky
 * third-party embed would make the whole suite untrustworthy, and the real clip
 * is checked by hand on a phone before release. This records the calls the loop
 * and the speed controls make, which is exactly what the tests assert on.
 */
export type FakePlayer = {
  seekTo: ReturnType<typeof vi.fn>;
  setPlaybackRate: ReturnType<typeof vi.fn>;
  playVideo: ReturnType<typeof vi.fn>;
  getCurrentTime: ReturnType<typeof vi.fn>;
  getDuration: ReturnType<typeof vi.fn>;
};

import { vi } from 'vitest';

export function installFakeYouTube(currentTime = 0): FakePlayer {
  const player: FakePlayer = {
    seekTo: vi.fn(),
    setPlaybackRate: vi.fn(),
    playVideo: vi.fn(),
    getCurrentTime: vi.fn(() => currentTime),
    getDuration: vi.fn(() => 60),
  };

  (globalThis as unknown as { YT: unknown }).YT = {
    PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2 },
    Player: class {
      constructor(_el: unknown, options: { events?: { onReady?: (e: unknown) => void } }) {
        queueMicrotask(() => options.events?.onReady?.({ target: player }));
        return player as unknown as object;
      }
    },
  };

  return player;
}
