import { parseCardId } from './cards';
import { clampClip, parseYouTubeId } from './youtube';

/** What an admin can change about a card. The id, level and kind are printed: never these. */
export type CardPatch = {
  youtube_id: string | null;
  start_s: number | null;
  end_s: number | null;
  word: string | null;
  show_word: boolean;
};

export type CardFormResult =
  | { ok: true; id: string; patch: CardPatch }
  | { ok: false; problems: string[] };

function number(raw: string | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  const text = raw.trim().replace(',', '.');
  if (text.length === 0) return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

/**
 * Turns what the admin typed into the row to write, or into a list of problems.
 *
 * Two rules here are not negotiable by the form, because the form is on a phone
 * and a slip would break the game:
 *
 *  - A clue card always keeps `show_word = false`. Its word is the puzzle; it
 *    is revealed by Comprobar, after the child has tried, and never printed on
 *    the public card by a stray tap on a checkbox.
 *  - The clip is clamped: an end marked before the start becomes "no end"
 *    instead of a clip that plays nothing.
 */
export function parseCardForm(fields: Record<string, string | null | undefined>): CardFormResult {
  const id = (fields.id ?? '').trim();
  const parsed = parseCardId(id);
  if (!parsed) return { ok: false, problems: [`"${id}" no es el id de una carta impresa.`] };

  const problems: string[] = [];

  const link = (fields.link ?? '').trim();
  const videoId = link.length > 0 ? parseYouTubeId(link) : null;
  if (link.length > 0 && !videoId) {
    problems.push('No reconocí ese link de YouTube. Pega la dirección completa del video.');
  }

  const word = (fields.word ?? '').trim();
  // A clue card with no text would leave Comprobar with nothing to reveal.
  if (parsed.kind === 'clue' && word.length === 0) {
    problems.push('Una carta-pista necesita su texto: es lo que revela Comprobar.');
  }

  if (problems.length > 0) return { ok: false, problems };

  const clip = videoId
    ? clampClip({ startS: number(fields.startS), endS: number(fields.endS) })
    : { startS: 0, endS: null };

  return {
    ok: true,
    id,
    patch: {
      youtube_id: videoId,
      // No video means no clip: leaving stray seconds behind would show the
      // wrong few seconds of whatever video is pasted next.
      start_s: videoId ? clip.startS : null,
      end_s: videoId ? clip.endS : null,
      word: word.length > 0 ? word : null,
      show_word: parsed.kind === 'clue' ? false : fields.showWord === 'on',
    },
  };
}
