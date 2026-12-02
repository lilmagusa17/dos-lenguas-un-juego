/**
 * Everything about turning an admin's pasted link into a looping clip.
 * Pure functions only: the player itself lives in CardPlayer.tsx, these are what
 * the tests can hold still.
 */

const ID = '[A-Za-z0-9_-]{11}';

const PATTERNS: RegExp[] = [
  new RegExp(`[?&]v=(${ID})`), //            watch?v=
  new RegExp(`youtu\\.be/(${ID})`), //       youtu.be/
  new RegExp(`/shorts/(${ID})`), //          shorts/
  new RegExp(`/embed/(${ID})`), //           embed/
  new RegExp(`/live/(${ID})`), //            live/
];

/**
 * Extracts the video id from any link shape YouTube hands out, or null.
 *
 * Returns null rather than throwing: the admin is pasting on a phone, and a
 * half-pasted link is a normal keystroke, not an error worth a red screen.
 */
export function parseYouTubeId(input: string | null | undefined): string | null {
  if (!input) return null;
  const text = input.trim();
  if (text.length === 0) return null;

  // A bare id, which is what you get copying from another admin's message.
  if (new RegExp(`^${ID}$`).test(text)) return text;

  for (const pattern of PATTERNS) {
    const match = pattern.exec(text);
    if (match) return match[1];
  }
  return null;
}

/**
 * True when the player has run past the end of the clip and should jump back.
 *
 * The iframe's own `loop` + `start` parameters ignore the start time on repeat,
 * so the loop is done by hand: this is the decision, CardPlayer does the seek.
 */
export function shouldLoop(currentTime: number, endS: number | null | undefined): boolean {
  if (endS === null || endS === undefined) return false;
  if (!Number.isFinite(currentTime) || !Number.isFinite(endS)) return false;
  return currentTime >= endS;
}

export type Clip = { startS: number; endS: number | null };

/**
 * Keeps a clip inside the video: no negative start, no end before the start, no
 * end past the duration. An admin marking the end before the start is a slip,
 * not an edge case, and it should not save a clip that plays nothing.
 */
export function clampClip(
  input: { startS?: number | null; endS?: number | null; duration?: number | null },
): Clip {
  const duration =
    input.duration !== null && input.duration !== undefined && Number.isFinite(input.duration)
      ? Math.max(0, input.duration)
      : null;

  let startS = Number.isFinite(input.startS ?? NaN) ? Math.max(0, input.startS as number) : 0;
  if (duration !== null) startS = Math.min(startS, duration);

  let endS: number | null =
    input.endS !== null && input.endS !== undefined && Number.isFinite(input.endS)
      ? (input.endS as number)
      : null;

  if (endS !== null) {
    if (duration !== null) endS = Math.min(endS, duration);
    if (endS <= startS) endS = null; // an end before the start means "no end"
  }

  return { startS: round2(startS), endS: endS === null ? null : round2(endS) };
}

/** Two decimals is what the player gives and what the DB column holds. */
export function round2(seconds: number): number {
  return Math.round(seconds * 100) / 100;
}
