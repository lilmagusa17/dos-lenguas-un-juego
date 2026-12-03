import {
  FUNCTION_WORDS,
  N2_WORDS,
  N3_VERBS,
  NUMBER_WORDS,
} from '../../data/vocabulario';

export type ClueRow = {
  id: string;
  word: string;
  answer: number;
  illustration: string;
  notes: string;
};

/**
 * RESPUESTA[3][3] copied from juego/juego.ino:76.
 *
 * Three clue cards per level, nine in all. The firmware is the source of truth:
 * the chest only opens on these digits. A test compares the CSV against this
 * literal, so changing one without the other fails CI instead of failing a
 * family on the living-room floor.
 */
export const FIRMWARE_ANSWERS: readonly (readonly number[])[] = [
  [3, 4, 5], // p-11 .. p-13 — ANA, LUIS, SOFÍA
  [3, 4, 5], // p-21 .. p-23 — SOL, CASA, PERRO
  [2, 3, 4], // p-31 .. p-33 — las tres oraciones
];

export const CLUE_IDS: readonly string[] = FIRMWARE_ANSWERS.flatMap(
  (row, level) => row.map((_, i) => `p-${level + 1}${i + 1}`),
);

export class ClueCsvError extends Error {
  constructor(line: number, message: string) {
    super(`cartas-pista-contenido.csv:${line} — ${message}`);
    this.name = 'ClueCsvError';
  }
}

/** Splits one CSV line, honouring double quotes around a field with commas. */
export function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quoted) {
      if (c === '"' && line[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') {
        quoted = false;
      } else {
        field += c;
      }
    } else if (c === '"') {
      quoted = true;
    } else if (c === ',') {
      out.push(field);
      field = '';
    } else {
      field += c;
    }
  }
  out.push(field);
  return out.map((f) => f.trim());
}

/**
 * Reads the clue CSV. Throws with the line number on the first bad row, because
 * a silent default here would put a wrong digit on a printed card.
 */
export function parseClueCsv(text: string): ClueRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) throw new ClueCsvError(1, 'el archivo está vacío');

  const header = splitCsvLine(lines[0]);
  const expected = ['id', 'word', 'answer', 'illustration', 'notes'];
  if (expected.some((col, i) => header[i] !== col)) {
    throw new ClueCsvError(1, `el encabezado debe ser ${expected.join(',')}`);
  }

  const rows: ClueRow[] = [];
  const seen = new Set<string>();

  for (let i = 1; i < lines.length; i++) {
    const lineNo = i + 1;
    const cells = splitCsvLine(lines[i]);
    if (cells.length < 3) throw new ClueCsvError(lineNo, 'faltan columnas');

    const [id, word, rawAnswer, illustration = '', notes = ''] = cells;

    if (!/^p-[123][1-3]$/.test(id)) {
      throw new ClueCsvError(lineNo, `id inválido: "${id}"`);
    }
    if (seen.has(id)) throw new ClueCsvError(lineNo, `id repetido: "${id}"`);
    seen.add(id);

    if (word.length === 0) throw new ClueCsvError(lineNo, `${id} no tiene texto`);

    const answer = Number(rawAnswer);
    if (!Number.isInteger(answer) || answer < 1 || answer > 9) {
      throw new ClueCsvError(lineNo, `${id}: la respuesta debe ir de 1 a 9, llegó "${rawAnswer}"`);
    }

    rows.push({ id, word, answer, illustration, notes });
  }

  const missing = CLUE_IDS.filter((id) => !seen.has(id));
  if (missing.length > 0) {
    throw new ClueCsvError(lines.length, `faltan cartas: ${missing.join(', ')}`);
  }

  return rows;
}

/** Compares every answer in the CSV against RESPUESTA[][] from the firmware. */
export function diffAgainstFirmware(rows: ClueRow[]): string[] {
  const byId = new Map(rows.map((r) => [r.id, r.answer]));
  const problems: string[] = [];

  FIRMWARE_ANSWERS.forEach((row, level) => {
    row.forEach((expected, i) => {
      const id = `p-${level + 1}${i + 1}`;
      const got = byId.get(id);
      if (got !== expected) {
        problems.push(`${id}: el CSV dice ${got ?? '—'} y juego.ino dice ${expected}`);
      }
    });
  });

  return problems;
}

export type SentenceCheck = { ok: boolean; problems: string[] };

const STRIP_PUNCTUATION = /[.,;:¡!¿?"'()]/g;

function normalize(word: string): string {
  return word
    .toLocaleLowerCase('es-CO')
    .replace(STRIP_PUNCTUATION, '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/** "perros" -> "perro", "ratones" -> "raton", "lapices" -> "lapiz". */
function singularize(word: string): string {
  // Spanish writes the plural of a -z word with -ces: lápiz -> lápices.
  if (word.endsWith('ces') && word.length > 4) return `${word.slice(0, -3)}z`;
  if (word.endsWith('es') && word.length > 4) return word.slice(0, -2);
  if (word.endsWith('s') && word.length > 3) return word.slice(0, -1);
  return word;
}

/**
 * Conjugated verb -> card infinitive. Not a Spanish conjugator: it only has to
 * recognise the third person, singular and plural, which is the only shape the
 * sentence mould produces ("Luis ve dos casas", "Ana tiene tres perros").
 */
function matchesVerb(word: string, infinitive: string): boolean {
  const full = normalize(infinitive);
  const stem = full.slice(0, -2);
  const ending = full.slice(-2);
  const w = normalize(word);
  if (w === full) return true;

  const suffixes = ending === 'ar' ? ['a', 'an'] : ['e', 'en'];
  if (suffixes.some((s) => w === stem + s)) return true;

  // Stem-changing verbs among the cards: pensar -> piensa, jugar -> juega.
  // Only tried after the plain form fails, so a regular verb never gets here.
  const changed = stem.replace(/([aeiou])([^aeiou]*)$/, (_m, vowel: string, tail: string) => {
    const swap: Record<string, string> = { e: 'ie', o: 'ue', u: 'ue' };
    return (swap[vowel] ?? vowel) + tail;
  });
  return suffixes.some((s) => w === changed + s);
}

/**
 * Checks one N3 clue sentence against the mould agreed in CLAUDE.md:
 * [nombre] + verbo + número + cosa.
 *
 * Returns every problem at once instead of the first, because the admin edits
 * the sentence on a phone and should not have to save five times to find five
 * mistakes.
 */
export function validateN3Sentence(
  sentence: string,
  answer: number,
  vocab: {
    nouns?: readonly string[];
    verbs?: readonly string[];
    functionWords?: readonly string[];
  } = {},
): SentenceCheck {
  const nouns = vocab.nouns ?? N2_WORDS;
  const verbs = vocab.verbs ?? N3_VERBS;
  const functionWords = (vocab.functionWords ?? FUNCTION_WORDS).map(normalize);
  const problems: string[] = [];

  const words = sentence.trim().split(/\s+/).filter(Boolean);

  if (words.length < 3 || words.length > 7) {
    problems.push(`la oración tiene ${words.length} palabras; el molde pide entre 3 y 7`);
  }

  if (/\d/.test(sentence)) {
    problems.push('el número va escrito en letras ("tres"), no en dígitos');
  }

  const numbers = words
    .map((w) => NUMBER_WORDS[normalize(w)])
    .filter((n): n is number => n !== undefined);

  if (numbers.length === 0) {
    problems.push('no hay ningún número escrito en letras');
  } else if (numbers.length > 1) {
    problems.push(`hay ${numbers.length} números en la oración; debe haber uno solo`);
  } else if (numbers[0] !== answer) {
    problems.push(`la oración dice "${numbers[0]}" y la respuesta de la carta es ${answer}`);
  }

  // The first word may be a proper name: that one is N1, fingerspelled.
  const startsWithName = /^[A-ZÁÉÍÓÚÑ]/.test(words[0] ?? '') && !NUMBER_WORDS[normalize(words[0] ?? '')];
  const content = words.slice(startsWithName ? 1 : 0);

  let hasVerb = false;
  let hasNoun = false;

  for (const raw of content) {
    const w = normalize(raw);
    if (w.length === 0) continue;
    if (NUMBER_WORDS[w] !== undefined) continue;
    if (functionWords.includes(w)) continue;

    if (verbs.some((v) => matchesVerb(raw, v))) {
      hasVerb = true;
      continue;
    }
    if (nouns.some((n) => singularize(w) === singularize(normalize(n)))) {
      hasNoun = true;
      continue;
    }
    problems.push(`"${raw}" no está en las cartas n2-* ni n3-*`);
  }

  if (!hasVerb) problems.push('falta un verbo de las cartas n3-*');
  if (!hasNoun) problems.push('falta una cosa de las cartas n2-*');

  return { ok: problems.length === 0, problems };
}
