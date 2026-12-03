import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  CLUE_IDS,
  ClueCsvError,
  FIRMWARE_ANSWERS,
  diffAgainstFirmware,
  parseClueCsv,
  validateN3Sentence,
} from './clues';

const CSV_PATH = join(process.cwd(), 'data', 'cartas-pista-contenido.csv');
const csv = readFileSync(CSV_PATH, 'utf8');

const HEADER = 'id,word,answer,illustration,notes\n';

describe('parseClueCsv', () => {
  it('reads the nine clue cards', () => {
    const rows = parseClueCsv(csv);
    expect(rows).toHaveLength(9);
    expect(rows.map((r) => r.id)).toEqual([...CLUE_IDS]);
  });

  it('keeps a quoted sentence whole, commas and all', () => {
    const rows = parseClueCsv(
      HEADER + CLUE_IDS.map((id) => `${id},"Ana come tres manzanas, dice",3,x,\n`).join(''),
    );
    expect(rows[0].word).toBe('Ana come tres manzanas, dice');
  });

  it('names the line when a row is wrong', () => {
    const bad = HEADER + 'p-11,ANA,99,x,\n';
    expect(() => parseClueCsv(bad)).toThrow(ClueCsvError);
    expect(() => parseClueCsv(bad)).toThrow(/:2 —.*1 a 9/);
  });

  it('refuses an unknown id', () => {
    // p-14 was real when each level had eight clues; three per level now.
    expect(() => parseClueCsv(HEADER + 'p-14,SARA,4,x,\n')).toThrow(/id inválido/);
    expect(() => parseClueCsv(HEADER + 'p-99,ANA,3,x,\n')).toThrow(/id inválido/);
  });

  it('refuses a repeated id', () => {
    expect(() => parseClueCsv(HEADER + 'p-11,ANA,3,x,\np-11,EVA,3,x,\n')).toThrow(/id repetido/);
  });

  it('says which cards are missing instead of seeding a short deck', () => {
    expect(() => parseClueCsv(HEADER + 'p-11,ANA,3,x,\n')).toThrow(/faltan cartas: p-12/);
  });
});

describe('the CSV against the firmware', () => {
  it('matches RESPUESTA[3][3] from juego/juego.ino, card by card', () => {
    expect(diffAgainstFirmware(parseClueCsv(csv))).toEqual([]);
  });

  it('reports the mismatch when one of them drifts', () => {
    const rows = parseClueCsv(csv).map((r) => (r.id === 'p-31' ? { ...r, answer: 9 } : r));
    expect(diffAgainstFirmware(rows)).toEqual(['p-31: el CSV dice 9 y juego.ino dice 2']);
  });

  it('covers every clue card the chest knows about', () => {
    expect(CLUE_IDS).toHaveLength(9);
    expect(FIRMWARE_ANSWERS.flat()).toHaveLength(9);
    expect(CLUE_IDS).toEqual([
      'p-11', 'p-12', 'p-13',
      'p-21', 'p-22', 'p-23',
      'p-31', 'p-32', 'p-33',
    ]);
  });
});

describe('validateN3Sentence', () => {
  it('accepts the agreed mould', () => {
    expect(validateN3Sentence('Ana busca tres lápices', 3).ok).toBe(true);
    expect(validateN3Sentence('Dos patos caminan', 2).ok).toBe(true);
    expect(validateN3Sentence('Tres gatos juegan en la silla', 3).ok).toBe(true);
    // The three printed sentences: the mould at its shortest.
    expect(validateN3Sentence('Luis busca dos gatos', 2).ok).toBe(true);
    expect(validateN3Sentence('Ana ayuda a tres mujeres', 3).ok).toBe(true);
    expect(validateN3Sentence('Sofía camina con cuatro perros', 4).ok).toBe(true);
  });

  it('catches a digit where the word should be', () => {
    const check = validateN3Sentence('Ana busca 3 lápices', 3);
    expect(check.ok).toBe(false);
    expect(check.problems).toContain('el número va escrito en letras ("tres"), no en dígitos');
  });

  it('catches a number that does not match the chest', () => {
    const check = validateN3Sentence('Ana busca tres lápices', 5);
    expect(check.problems).toContain('la oración dice "3" y la respuesta de la carta es 5');
  });

  it('catches a word the child has never seen on a card', () => {
    const check = validateN3Sentence('Ana busca tres bananos', 3);
    expect(check.problems).toContain('"bananos" no está en las cartas n2-* ni n3-*');
  });

  it('catches two numbers, which makes the answer ambiguous', () => {
    const check = validateN3Sentence('Dos gatos buscan tres lápices', 2);
    expect(check.problems).toContain('hay 2 números en la oración; debe haber uno solo');
  });

  it('catches a sentence with no number at all', () => {
    expect(validateN3Sentence('Los gatos descansan', 4).problems).toContain(
      'no hay ningún número escrito en letras',
    );
  });

  it('wants a verb and a thing, not just a count', () => {
    const check = validateN3Sentence('Ana tres', 3);
    expect(check.problems).toContain('falta un verbo de las cartas n3-*');
    expect(check.problems).toContain('falta una cosa de las cartas n2-*');
  });

  it('refuses a sentence too long for a child to read off a phone', () => {
    const check = validateN3Sentence('Ana busca tres lápices y dos perros corren en la silla', 3);
    expect(check.problems.some((p) => p.includes('entre 3 y 7'))).toBe(true);
  });

  it('reports every problem at once, so the admin edits once', () => {
    const check = validateN3Sentence('Ana busca 7 bananos', 3);
    expect(check.problems.length).toBeGreaterThan(2);
  });

  it('takes the team\'s real card lists when they arrive', () => {
    const vocab = { nouns: ['banano'], verbs: ['buscar'] };
    expect(validateN3Sentence('Ana busca tres bananos', 3, vocab).ok).toBe(true);
  });
});

describe('the three N3 sentences actually shipped', () => {
  const n3 = parseClueCsv(csv).filter((r) => r.id.startsWith('p-3'));

  it('has all three', () => {
    expect(n3).toHaveLength(3);
  });

  it.each(n3)('$id "$word" follows the mould', ({ word, answer }) => {
    expect(validateN3Sentence(word, answer).problems).toEqual([]);
  });
});
