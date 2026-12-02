'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { shouldLoop } from '@/lib/youtube';

export type YTPlayer = {
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  setPlaybackRate: (rate: number) => void;
  playVideo: () => void;
  getCurrentTime: () => number;
  getDuration?: () => number;
};

declare global {
  interface Window {
    YT?: {
      Player: new (el: HTMLElement | string, options: unknown) => YTPlayer;
      PlayerState: { ENDED: number; PLAYING: number; PAUSED: number };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

const API_SRC = 'https://www.youtube.com/iframe_api';

/** Loads the IFrame API once per page, after the first render. */
function loadApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();

  return new Promise((resolve) => {
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      resolve();
    };
    if (!document.querySelector(`script[src="${API_SRC}"]`)) {
      const script = document.createElement('script');
      script.src = API_SRC;
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

export type Clip = {
  videoId: string | null;
  startS: number;
  endS: number | null;
};

/**
 * One looping clip, shared by the family's card and the admin's preview.
 *
 * The loop is done by hand because the iframe's own `loop` + `start` parameters
 * ignore the start time on repeat, which would show the child the wrong few
 * seconds forever: poll the time, seek back when `shouldLoop` says so.
 *
 * Start and end live in refs, so the admin dragging the end of a clip does not
 * tear down and rebuild the player on every keystroke — only a new video does.
 * `mute=1` is not a preference: autoplay on a phone needs it, and the child is
 * deaf, so nothing is lost.
 */
export function useYouTubeClip({ videoId, startS, endS }: Clip) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const startRef = useRef(startS);
  const endRef = useRef(endS);
  const [ready, setReady] = useState(false);
  const [rate, setRateState] = useState<0.5 | 1>(1);

  startRef.current = startS;
  endRef.current = endS;

  useEffect(() => {
    if (!videoId) {
      playerRef.current = null;
      setReady(false);
      return;
    }

    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;

    void loadApi().then(() => {
      if (cancelled || !hostRef.current || !window.YT) return;

      playerRef.current = new window.YT.Player(hostRef.current, {
        videoId,
        playerVars: {
          playsinline: 1,
          mute: 1,
          rel: 0,
          controls: 0,
          modestbranding: 1,
          start: Math.floor(startRef.current),
          disablekb: 1,
        },
        events: {
          onReady: (event: { target: YTPlayer }) => {
            if (cancelled) return;
            playerRef.current = event.target;
            setReady(true);
            event.target.seekTo(startRef.current, true);
            event.target.playVideo();

            timer = setInterval(() => {
              const player = playerRef.current;
              if (!player) return;
              if (shouldLoop(player.getCurrentTime(), endRef.current)) {
                player.seekTo(startRef.current, true);
              }
            }, 250);
          },
          onStateChange: (event: { data: number; target: YTPlayer }) => {
            if (event.data === window.YT?.PlayerState.ENDED) {
              event.target.seekTo(startRef.current, true);
              event.target.playVideo();
            }
          },
        },
      });
    });

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      setReady(false);
    };
  }, [videoId]);

  const repeat = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    player.seekTo(startRef.current, true);
    player.playVideo();
  }, []);

  const setRate = useCallback((next: 0.5 | 1) => {
    setRateState(next);
    playerRef.current?.setPlaybackRate(next);
  }, []);

  /** Where the player is right now: what "Marcar inicio" and "Marcar fin" read. */
  const currentTime = useCallback((): number | null => {
    const player = playerRef.current;
    if (!player) return null;
    const time = player.getCurrentTime();
    return Number.isFinite(time) ? time : null;
  }, []);

  return { hostRef, ready, rate, setRate, repeat, currentTime };
}
