import { GAME_WORDS } from '../../data/vocabulario';
import type { CardKind } from './cards';
import type { Level } from './levels';
import type { ClueRow } from './clues';

export type SeedRow = {
  id: string;
  level: Level;
  kind: CardKind;
  word: string | null;
  show_word: boolean;
  answer: number | null;
  /** The emoji printed on the card. Only the N2 clues have one. */
  illustration: string | null;
  notes: string | null;
};

/**
 * How many game cards each level has: one per board square, and the board has
 * ten squares per level. Change this number and the word lists in
 * data/vocabulario.ts together — `assertDeckSize` refuses a mismatch rather
 * than seeding a level with a hole in it.
 */
export const GAME_CARDS_PER_LEVEL = 10;

export const TOTAL_GAME_CARDS = GAME_CARDS_PER_LEVEL * 3;

/** The nine clue cards: three per level. */
export const CLUE_CARDS_PER_LEVEL = 3;

/**
 * Checks the printed deck is the deck this code expects, by level.
 *
 * Called by the seed before it writes anything: a level that is one word short
 * would silently print a QR sheet with a missing square.
 */
export function assertDeckSize(words: Record<Level, readonly string[]> = GAME_WORDS): void {
  for (const level of [1, 2, 3] as Level[]) {
    const got = words[level]?.length ?? 0;
    if (got !== GAME_CARDS_PER_LEVEL) {
      throw new RangeError(
        `nivel ${level}: hay ${got} palabras y el tablero tiene ${GAME_CARDS_PER_LEVEL} casillas`,
      );
    }
  }
}

/**
 * Every row the database needs before a single video exists.
 *
 * The words come from the printed cards, so an admin configuring a card only
 * has to paste a link and mark the clip — they never retype a word that is
 * already on the paper in their hand. `youtube_id` stays empty: the QR sheet is
 * printed first and the videos are filled in later, which is why a row with no
 * video is the normal starting state rather than a broken one.
 */
export function buildSeedRows(
  words: Record<Level, readonly string[]> = GAME_WORDS,
  clues: ClueRow[] = [],
): SeedRow[] {
  const rows: SeedRow[] = [];

  for (const level of [1, 2, 3] as Level[]) {
    const list = words[level] ?? [];
    if (list.length > 99) {
      throw new RangeError(`nivel ${level}: ${list.length} cartas no caben en un id de dos dígitos`);
    }
    list.forEach((word, i) => {
      rows.push({
        id: `n${level}-${String(i + 1).padStart(2, '0')}`,
        level,
        kind: 'game',
        // Exactly as printed on the card.
        word,
        show_word: true,
        answer: null,
        illustration: null,
        notes: null,
      });
    });
  }

  for (const clue of clues) {
    const level = Number(clue.id[2]) as Level;
    rows.push({
      id: clue.id,
      level,
      kind: 'clue',
      word: clue.word,
      // The printed text would give the puzzle away: it hides behind Comprobar.
      show_word: false,
      answer: clue.answer,
      illustration: clue.illustration || null,
      notes: clue.notes || null,
    });
  }

  return rows;
}
