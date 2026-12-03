import { GAME_WORDS } from '../../data/vocabulario';
import type { CardKind } from './cards';
import type { Level } from './levels';
import type { ClueRow } from './clues';
import type { VideoRow } from './videos';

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
  youtube_id: string | null;
  start_s: number | null;
  end_s: number | null;
};

/**
 * How many game cards each level has, counted off the printed deck: 27 letters,
 * 20 words, 20 verbs.
 *
 * Not one card per board square. The board has ten squares per level and the
 * pile has more cards than that on purpose, so landing on the same square twice
 * does not mean seeing the same sign twice.
 *
 * Change these numbers and the word lists in data/vocabulario.ts together —
 * `assertDeckSize` refuses a mismatch rather than seeding a level with a hole
 * in it, which would print a QR sheet one card short.
 */
export const GAME_CARDS_PER_LEVEL: Record<Level, number> = { 1: 27, 2: 20, 3: 20 };

export const TOTAL_GAME_CARDS =
  GAME_CARDS_PER_LEVEL[1] + GAME_CARDS_PER_LEVEL[2] + GAME_CARDS_PER_LEVEL[3];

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
    const want = GAME_CARDS_PER_LEVEL[level];
    if (got !== want) {
      throw new RangeError(
        `nivel ${level}: hay ${got} palabras y el mazo impreso tiene ${want} cartas`,
      );
    }
  }
}

/**
 * Every row the database needs before a single video exists.
 *
 * The words come from the printed cards, so an admin configuring a card only
 * has to paste a link and mark the clip — they never retype a word that is
 * already on the paper in their hand. The video comes from data/videos.csv when
 * that card has one; a row with no video is still a normal starting state, not
 * a broken one, because the QR sheet is printed before any video exists.
 */
export function buildSeedRows(
  words: Record<Level, readonly string[]> = GAME_WORDS,
  clues: ClueRow[] = [],
  videos: VideoRow[] = [],
): SeedRow[] {
  const rows: SeedRow[] = [];
  const byId = new Map(videos.map((v) => [v.id, v]));

  for (const level of [1, 2, 3] as Level[]) {
    const list = words[level] ?? [];
    if (list.length > 99) {
      throw new RangeError(`nivel ${level}: ${list.length} cartas no caben en un id de dos dígitos`);
    }
    list.forEach((word, i) => {
      const id = `n${level}-${String(i + 1).padStart(2, '0')}`;
      const video = byId.get(id);
      rows.push({
        id,
        level,
        kind: 'game',
        // Exactly as printed on the card.
        word,
        show_word: true,
        answer: null,
        illustration: null,
        notes: video?.notas || null,
        youtube_id: video?.youtube_id ?? null,
        start_s: video?.start_s ?? null,
        end_s: video?.end_s ?? null,
      });
    });
  }

  for (const clue of clues) {
    const level = Number(clue.id[2]) as Level;
    const video = byId.get(clue.id);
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
      youtube_id: video?.youtube_id ?? null,
      start_s: video?.start_s ?? null,
      end_s: video?.end_s ?? null,
    });
  }

  return rows;
}
