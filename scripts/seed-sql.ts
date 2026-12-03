/**
 * Prints the seed as SQL, for the one time the database is created from the MCP
 * connection instead of a laptop with the service role key. Same source of
 * truth as scripts/seed.ts: data/vocabulario.ts and the clue CSV.
 *
 *   npx tsx scripts/seed-sql.ts > seed.sql
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { diffAgainstFirmware, parseClueCsv } from '../src/lib/clues';
import { buildSeedRows } from '../src/lib/seed';
import { parseVideoCsv } from '../src/lib/videos';

const clues = parseClueCsv(
  readFileSync(join(process.cwd(), 'data', 'cartas-pista-contenido.csv'), 'utf8'),
);

const videos = parseVideoCsv(readFileSync(join(process.cwd(), 'data', 'videos.csv'), 'utf8'));

const drift = diffAgainstFirmware(clues);
if (drift.length > 0) {
  console.error('El CSV no coincide con RESPUESTA[3][3] de juego/juego.ino:');
  for (const line of drift) console.error(`  ${line}`);
  process.exit(1);
}

const q = (v: string | number | boolean | null) =>
  v === null ? 'null' : typeof v === 'string' ? `'${v.replace(/'/g, "''")}'` : String(v);

const rows = buildSeedRows(undefined, clues, videos);
const values = rows
  .map((r) =>
    `  (${[
      r.id, r.level, r.kind, r.word, r.show_word, r.answer, r.illustration, r.notes,
      r.youtube_id, r.start_s, r.end_s,
    ].map(q).join(', ')})`,
  )
  .join(',\n');

console.log(`insert into cards
  (id, level, kind, word, show_word, answer, illustration, notes, youtube_id, start_s, end_s) values
${values}
on conflict (id) do update set
  level      = excluded.level,
  kind       = excluded.kind,
  word       = excluded.word,
  show_word  = excluded.show_word,
  answer     = excluded.answer,
  illustration = excluded.illustration,
  notes      = excluded.notes,
  -- The video is only written when the card has none: an admin who trimmed a
  -- clip from the phone must not lose it to the next re-seed.
  youtube_id = coalesce(cards.youtube_id, excluded.youtube_id),
  start_s    = coalesce(cards.start_s, excluded.start_s),
  end_s      = coalesce(cards.end_s, excluded.end_s);`);
