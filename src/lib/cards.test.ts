import { describe, expect, it } from 'vitest';
import { cardStatus, clueNumber, parseCardId } from './cards';
import { levelTheme } from './levels';
import { GAME_CARDS_PER_LEVEL, assertDeckSize, buildSeedRows } from './seed';
import { GAME_WORDS, N1_LETTERS, N2_WORDS, N3_VERBS } from '#data/vocabulario';
import { parseClueCsv } from './clues';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

describe('parseCardId', () => {
  it('reads a game card', () => {
    expect(parseCardId('n2-05')).toEqual({ level: 2, kind: 'game', index: 5 });
    expect(parseCardId('n1-01')).toEqual({ level: 1, kind: 'game', index: 1 });
  });

  it('reads a clue card', () => {
    expect(parseCardId('p-31')).toEqual({ level: 3, kind: 'clue', index: 1 });
    expect(parseCardId('p-13')).toEqual({ level: 1, kind: 'clue', index: 3 });
  });

  it('rejects anything that is not a printed id', () => {
    // p-14 was a real id when each level had eight clues; three per level now.
    for (const id of ['', 'n4-01', 'n2-5', 'p-41', 'p-14', 'p-10', 'N2-05', '../etc/passwd']) {
      expect(parseCardId(id)).toBeNull();
    }
  });
});

describe('cardStatus', () => {
  it('is empty until there is a video, and a clip without an end still counts', () => {
    expect(cardStatus({ youtube_id: null, end_s: null })).toBe('sin-video');
    // A 22-second sign loops whole: the admin has nothing left to do.
    expect(cardStatus({ youtube_id: 'dQw4w9WgXcQ', end_s: null })).toBe('listo');
    expect(cardStatus({ youtube_id: 'dQw4w9WgXcQ', end_s: 15.05 })).toBe('listo');
  });
});

describe('clueNumber', () => {
  it('gives the number printed on the card', () => {
    expect(clueNumber('p-31')).toBe('31');
    expect(clueNumber('p-13')).toBe('13');
  });

  it('is nothing for a game card', () => {
    expect(clueNumber('n2-05')).toBeNull();
  });
});

describe('levelTheme', () => {
  it('names each level and its icon', () => {
    expect(levelTheme(1).name).toBe('Playa');
    expect(levelTheme(2).icon).toBe('leaf');
    expect(levelTheme(3).color).toBe('#8E5E8F');
  });

  it('throws outside 1..3 instead of rendering an unthemed card', () => {
    expect(() => levelTheme(0)).toThrow(RangeError);
    expect(() => levelTheme(4)).toThrow(RangeError);
  });
});

describe('buildSeedRows', () => {
  const clues = parseClueCsv(
    readFileSync(join(process.cwd(), 'data', 'cartas-pista-contenido.csv'), 'utf8'),
  );

  it('builds the whole printed deck: 27 + 20 + 20 game cards and 3 clues per level', () => {
    const rows = buildSeedRows(GAME_WORDS, clues);
    expect(rows.filter((r) => r.kind === 'game')).toHaveLength(67);
    expect(rows.filter((r) => r.kind === 'clue')).toHaveLength(9);
    expect(rows).toHaveLength(76);
  });

  it('numbers each level from 01, so n2-01 is the first word of its sheet', () => {
    const rows = buildSeedRows(GAME_WORDS, clues);
    expect(rows.find((r) => r.id === 'n1-01')?.word).toBe(N1_LETTERS[0]);
    expect(rows.find((r) => r.id === 'n2-01')?.word).toBe(N2_WORDS[0]);
    expect(rows.find((r) => r.id === 'n3-20')?.word).toBe(N3_VERBS[19]);
  });

  it('never repeats an id, because the id is printed on paper', () => {
    const ids = buildSeedRows(GAME_WORDS, clues).map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('hides the text on every clue card and only there', () => {
    for (const row of buildSeedRows(GAME_WORDS, clues)) {
      expect(row.show_word).toBe(row.kind === 'game');
    }
  });

  it('puts an answer on clue cards only', () => {
    for (const row of buildSeedRows(GAME_WORDS, clues)) {
      if (row.kind === 'clue') expect(row.answer).toBeGreaterThanOrEqual(1);
      else expect(row.answer).toBeNull();
    }
  });

  it('writes the word printed on each game card, so the admin never retypes it', () => {
    const game = buildSeedRows(GAME_WORDS, clues).filter((r) => r.kind === 'game');
    expect(game.every((r) => typeof r.word === 'string' && r.word.length > 0)).toBe(true);
  });

  it('takes a different word list per level', () => {
    const rows = buildSeedRows({ 1: ['a'], 2: ['casa', 'perro'], 3: [] }, []);
    expect(rows.map((r) => r.id)).toEqual(['n1-01', 'n2-01', 'n2-02']);
  });

  it('gives the N2 clue its printed emoji and leaves the rest without one', () => {
    const rows = buildSeedRows(GAME_WORDS, clues);
    expect(rows.find((r) => r.id === 'p-21')?.illustration).toBe('🐟');
    expect(rows.find((r) => r.id === 'p-11')?.illustration).toBeNull();
    expect(rows.find((r) => r.id === 'n2-01')?.illustration).toBeNull();
  });

  it('refuses a level with more cards than a two-digit id can print', () => {
    const tooMany = Array.from({ length: 100 }, (_, i) => `w${i}`);
    expect(() => buildSeedRows({ 1: tooMany, 2: [], 3: [] }, [])).toThrow(RangeError);
  });
});

describe('assertDeckSize', () => {
  it('accepts the shipped deck: the 27 letters and 20 cards of each other level', () => {
    expect(GAME_CARDS_PER_LEVEL).toEqual({ 1: 27, 2: 20, 3: 20 });
    expect(() => assertDeckSize()).not.toThrow();
  });

  it('refuses a level with a square missing, instead of printing a hole', () => {
    expect(() => assertDeckSize({ 1: ['a'], 2: GAME_WORDS[2], 3: GAME_WORDS[3] })).toThrow(
      /nivel 1: hay 1 palabras/,
    );
  });
});
