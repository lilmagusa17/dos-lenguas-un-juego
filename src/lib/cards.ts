import type { Level } from './levels';

export type CardKind = 'game' | 'clue';

/**
 * What the public view is allowed to know about a card.
 *
 * `answer` is deliberately absent, and this is not an oversight to be fixed
 * later: /c/[id] reads from the `cards_public` Postgres view, which does not
 * have that column. A clue card's answer opens the chest, so it never reaches a
 * browser. Passing it into a public component does not compile.
 */
export type CardPublic = {
  id: string;
  level: Level;
  kind: CardKind;
  word: string | null;
  show_word: boolean;
  youtube_id: string | null;
  start_s: number | null;
  end_s: number | null;
};

/** The admin's view, straight off the `cards` table. */
export type CardAdmin = CardPublic & {
  answer: number | null;
  notes: string | null;
  updated_at: string;
};

export type CardId = { level: Level; kind: CardKind; index: number };

/**
 * Reads a printed card id. `n2-05` is the fifth game card of the jungle,
 * `p-31` the first clue of the cave.
 *
 * The id is on paper and in the QR: it never changes, so parsing it is the one
 * stable bridge between the physical card and the app.
 */
export function parseCardId(id: string): CardId | null {
  const game = /^n([123])-(\d{2})$/.exec(id);
  if (game) {
    const index = Number(game[2]);
    if (index < 1) return null;
    return { level: Number(game[1]) as Level, kind: 'game', index };
  }

  const clue = /^p-([123])([1-3])$/.exec(id);
  if (clue) {
    return { level: Number(clue[1]) as Level, kind: 'clue', index: Number(clue[2]) };
  }

  return null;
}

export type CardStatus = 'sin-video' | 'listo';

/**
 * A card is ready once it has a video.
 *
 * The clip's end is not part of it: most signs come from 22-second clips that
 * loop fine whole, and an admin who has pasted a link has done the work that
 * matters. Requiring `end_s` here would mark every one of those cards as
 * missing and bury the handful that really are.
 */
export function cardStatus(card: Pick<CardPublic, 'youtube_id' | 'end_s'>): CardStatus {
  return card.youtube_id ? 'listo' : 'sin-video';
}

/** The number printed on a clue card: `p-31` is card 31 in the deck. */
export function clueNumber(id: string): string | null {
  const parsed = parseCardId(id);
  if (!parsed || parsed.kind !== 'clue') return null;
  return `${parsed.level}${parsed.index}`;
}
