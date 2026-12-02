import type { Page } from '@playwright/test';

/**
 * Replaces YouTube's IFrame API with a fake, in the browser.
 *
 * No spec is allowed to touch YouTube's network: a third-party embed would make
 * the suite flaky, and a flaky suite about a deaf child's clip is worse than no
 * suite. The real clip is checked by hand on a phone before release.
 *
 * The fake records what the app asks of the player — the seeks, the rates, the
 * video id — which is exactly what the loop and the speed buttons are supposed
 * to do, and lets a spec push the clock past the end of the clip to prove the
 * loop jumps back to the start.
 */
const SCRIPT = `
window.__yt = { seeks: [], rates: [], plays: 0, videos: [] };

window.YT = {
  PlayerState: { ENDED: 0, PLAYING: 1, PAUSED: 2 },
  Player: function (element, options) {
    var host = typeof element === 'string' ? document.getElementById(element) : element;
    if (host) {
      host.innerHTML =
        '<div data-testid="fake-player" style="width:100%;height:100%;background:#102a43"></div>';
    }
    window.__yt.videos.push(options.videoId);

    var time = Number((options.playerVars && options.playerVars.start) || 0);
    var api = {
      seekTo: function (seconds) {
        time = Number(seconds);
        window.__yt.seeks.push(time);
      },
      setPlaybackRate: function (rate) {
        window.__yt.rates.push(rate);
      },
      playVideo: function () {
        window.__yt.plays++;
      },
      pauseVideo: function () {},
      getCurrentTime: function () {
        return time;
      },
      getDuration: function () {
        return 60;
      },
      getPlayerState: function () {
        return 1;
      },
      destroy: function () {},
      /** Test hook: move the playhead, as watching the video would. */
      __setTime: function (seconds) {
        time = Number(seconds);
      },
    };

    window.__ytPlayer = api;
    setTimeout(function () {
      if (options.events && options.events.onReady) options.events.onReady({ target: api });
    }, 0);
    return api;
  },
};

if (typeof window.onYouTubeIframeAPIReady === 'function') {
  window.onYouTubeIframeAPIReady();
}
`;

export async function fakeYouTube(page: Page): Promise<void> {
  await page.route('**/iframe_api*', (route) =>
    route.fulfill({ status: 200, contentType: 'text/javascript', body: SCRIPT }),
  );

  // Anything else on YouTube's domains is a mistake, and a test should not wait
  // on the network to find out.
  await page.route(/https:\/\/(www\.)?(youtube|youtube-nocookie|ytimg)\.com\/.*/, (route) => {
    if (route.request().url().includes('iframe_api')) return route.fallback();
    return route.abort();
  });
}

/** Seconds the fake player reports, so a spec can mark a time or trip the loop. */
export async function setPlayerTime(page: Page, seconds: number): Promise<void> {
  await page.evaluate((value) => {
    (window as unknown as { __ytPlayer?: { __setTime: (s: number) => void } }).__ytPlayer?.__setTime(
      value,
    );
  }, seconds);
}

export async function playerCalls(page: Page): Promise<{
  seeks: number[];
  rates: number[];
  plays: number;
  videos: string[];
}> {
  return page.evaluate(
    () =>
      (
        window as unknown as {
          __yt: { seeks: number[]; rates: number[]; plays: number; videos: string[] };
        }
      ).__yt,
  );
}
