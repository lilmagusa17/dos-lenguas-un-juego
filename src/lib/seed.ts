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
  notes: string | null;
};

/**
 * How many game cards each level has. Not one number for all three: the deck is
 * 27 letters, 20 words and 20 actions, read off the printed sheets.
 */
export const GAME_CARDS_PER_LEVEL: Record<Level, number> = {
  1: GAME_WORDS[1].length,
  2: GAME_WORDS[2].length,
  3: GAME_WORDS[3].length,
};

export const TOTAL_GAME_CARDS =
  GAME_CARDS_PER_LEVEL[1] + GAME_CARDS_PER_LEVEL[2] + GAME_CARDS_PER_LEVEL[3];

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
      notes: clue.notes || null,
    });
  }

  return rows;
}
