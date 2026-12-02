import { describe, expect, it } from 'vitest';
import { clampClip, parseYouTubeId, shouldLoop } from './youtube';

describe('parseYouTubeId', () => {
  it('reads the four link shapes an admin can paste', () => {
    expect(parseYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeId('https://www.youtube.com/shorts/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeId('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
  });

  it('survives the junk a phone paste brings along', () => {
    expect(parseYouTubeId('  https://youtu.be/dQw4w9WgXcQ?si=abc123  ')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeId('https://m.youtube.com/watch?app=desktop&v=dQw4w9WgXcQ&t=12s')).toBe(
      'dQw4w9WgXcQ',
    );
  });

  it('accepts a bare id, which is how admins pass one another a video', () => {
    expect(parseYouTubeId('dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
  });

  it('returns null instead of throwing when there is nothing usable yet', () => {
    expect(parseYouTubeId('')).toBeNull();
    expect(parseYouTubeId('   ')).toBeNull();
    expect(parseYouTubeId(null)).toBeNull();
    expect(parseYouTubeId(undefined)).toBeNull();
    expect(parseYouTubeId('https://vimeo.com/123456')).toBeNull();
    expect(parseYouTubeId('https://youtu.be/short')).toBeNull();
  });
});

describe('shouldLoop', () => {
  it('jumps back only once the clip has run its end', () => {
    expect(shouldLoop(4.9, 5)).toBe(false);
    expect(shouldLoop(5, 5)).toBe(true);
    expect(shouldLoop(5.2, 5)).toBe(true);
  });

  it('never loops a clip with no end', () => {
    expect(shouldLoop(99, null)).toBe(false);
    expect(shouldLoop(99, undefined)).toBe(false);
  });

  it('ignores the NaN the player reports before it is ready', () => {
    expect(shouldLoop(NaN, 5)).toBe(false);
  });
});

describe('clampClip', () => {
  it('keeps a sane clip as it is', () => {
    expect(clampClip({ startS: 12.4, endS: 15.05, duration: 60 })).toEqual({
      startS: 12.4,
      endS: 15.05,
    });
  });

  it('treats an end before the start as no end, not as an empty clip', () => {
    expect(clampClip({ startS: 20, endS: 5, duration: 60 })).toEqual({ startS: 20, endS: null });
  });

  it('pulls negatives up to zero', () => {
    expect(clampClip({ startS: -3, endS: 4, duration: 60 })).toEqual({ startS: 0, endS: 4 });
  });

  it('never runs past the video', () => {
    expect(clampClip({ startS: 10, endS: 999, duration: 30 })).toEqual({ startS: 10, endS: 30 });
  });

  it('defaults to the whole video when nothing was marked', () => {
    expect(clampClip({})).toEqual({ startS: 0, endS: null });
  });

  it('rounds to the two decimals the column holds', () => {
    expect(clampClip({ startS: 1.23456, endS: 9.87654, duration: 60 })).toEqual({
      startS: 1.23,
      endS: 9.88,
    });
  });
});
