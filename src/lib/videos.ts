import { splitCsvLine } from './clues';
import { parseYouTubeId } from './youtube';

/**
 * One line of data/videos.csv: which YouTube sign goes on which printed card.
 *
 * The file exists because the videos were chosen once, by hand, against a
 * Colombian Sign Language dictionary channel, and nobody should have to choose
 * them again. The seed reads it, so a fresh database comes up with every card
 * already pointing at a sign instead of at an empty state.
 *
 * `start_s` and `end_s` are optional and usually empty: a 22-second clip of one
 * sign loops fine whole. They are filled in from the app, card by card, for the
 * videos that need trimming — the 27 letters, which all share one alphabet
 * video and differ only by where their letter falls in it.
 */
export type VideoRow = {
  id: string;
  word: string;
  youtube_id: string | null;
  start_s: number | null;
  end_s: number | null;
  fuente: string;
  notas: string;
};

export class VideoCsvError extends Error {
  constructor(line: number, message: string) {
    super(`videos.csv:${line} — ${message}`);
    this.name = 'VideoCsvError';
  }
}

function seconds(raw: string, id: string, lineNo: number, which: string): number | null {
  if (raw.trim().length === 0) return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < 0) {
    throw new VideoCsvError(lineNo, `${id}: ${which} debe ser un número de segundos, llegó "${raw}"`);
  }
  return Math.round(value * 100) / 100;
}

/**
 * Reads data/videos.csv.
 *
 * Throws on the first bad line rather than skipping it: a row that quietly
 * vanishes here is a card that stays blank in the family's hands, and the seed
 * would report success anyway.
 */
export function parseVideoCsv(text: string): VideoRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) throw new VideoCsvError(1, 'el archivo está vacío');

  const expected = ['id', 'word', 'youtube_id', 'start_s', 'end_s', 'fuente', 'notas'];
  const header = splitCsvLine(lines[0]);
  if (expected.some((col, i) => header[i] !== col)) {
    throw new VideoCsvError(1, `el encabezado debe ser ${expected.join(',')}`);
  }

  const rows: VideoRow[] = [];
  const seen = new Set<string>();

  for (let i = 1; i < lines.length; i++) {
    const lineNo = i + 1;
    const [id, word = '', rawId = '', rawStart = '', rawEnd = '', fuente = '', notas = ''] =
      splitCsvLine(lines[i]);

    if (!/^(n[123]-\d{2}|p-[123][1-3])$/.test(id)) {
      throw new VideoCsvError(lineNo, `id inválido: "${id}"`);
    }
    if (seen.has(id)) throw new VideoCsvError(lineNo, `id repetido: "${id}"`);
    seen.add(id);

    // A link in any shape YouTube hands out, or a bare id — the same parser the
    // admin form uses, so pasting into the file and pasting into the app agree.
    const youtube_id = rawId.trim().length === 0 ? null : parseYouTubeId(rawId);
    if (rawId.trim().length > 0 && youtube_id === null) {
      throw new VideoCsvError(lineNo, `${id}: "${rawId}" no es un enlace de YouTube`);
    }

    const start_s = seconds(rawStart, id, lineNo, 'start_s');
    const end_s = seconds(rawEnd, id, lineNo, 'end_s');
    if (start_s !== null && end_s !== null && end_s <= start_s) {
      throw new VideoCsvError(lineNo, `${id}: el fin (${end_s}s) no puede ir antes del inicio (${start_s}s)`);
    }

    rows.push({ id, word, youtube_id, start_s, end_s, fuente, notas });
  }

  return rows;
}

/**
 * The cards that still need a human: no video at all, or a note that starts
 * with REVISAR because the sign was borrowed from a neighbouring word.
 */
export function needsReview(rows: VideoRow[]): VideoRow[] {
  return rows.filter((r) => r.youtube_id === null || r.notas.startsWith('REVISAR'));
}
