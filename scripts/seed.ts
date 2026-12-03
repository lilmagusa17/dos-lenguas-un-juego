/**
 * Creates every card row before a single video exists: 30 game cards (10 per
 * level, one per board square) and 9 clues (3 per level).
 *
 * Safe to run again: it upserts by id and never touches youtube_id, start_s or
 * end_s, so re-seeding after the team has configured videos does not wipe their
 * work. The ids are printed on paper; nothing here deletes a row.
 *
 * It does rewrite `word` from data/vocabulario.ts and the clue CSV, which are
 * the source of truth for what is printed. Change a word there, not in the
 * database, or the next seed will undo it.
 *
 *   npm run seed
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';
import { diffAgainstFirmware, parseClueCsv } from '../src/lib/clues';
import { GAME_CARDS_PER_LEVEL, assertDeckSize, buildSeedRows } from '../src/lib/seed';

config({ path: '.env.local' });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error('Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY en .env.local');
  process.exit(1);
}

const clues = parseClueCsv(
  readFileSync(join(process.cwd(), 'data', 'cartas-pista-contenido.csv'), 'utf8'),
);

const drift = diffAgainstFirmware(clues);
if (drift.length > 0) {
  console.error('El CSV no coincide con RESPUESTA[3][3] de juego/juego.ino:');
  for (const line of drift) console.error(`  ${line}`);
  console.error('Arregla uno de los dos antes de sembrar.');
  process.exit(1);
}

// Ten words per level or nothing: a short list would print a QR sheet with a
// square missing, and the paper is what the family holds.
assertDeckSize();

const rows = buildSeedRows(undefined, clues);

// The service role key bypasses RLS on purpose: this is the one place that is
// meant to write every row, and it runs from a laptop, never from the browser.
const supabase = createClient(url, serviceKey, { auth: { persistSession: false } });

const { error } = await supabase
  .from('cards')
  .upsert(
    rows.map(({ id, level, kind, word, show_word, answer, illustration, notes }) => ({
      id,
      level,
      kind,
      word,
      show_word,
      answer,
      illustration,
      notes,
    })),
    { onConflict: 'id', ignoreDuplicates: false },
  );

if (error) {
  console.error('Falló el seed:', error.message);
  process.exit(1);
}

const perLevel = [1, 2, 3].map((l) => `N${l}: ${GAME_CARDS_PER_LEVEL}`).join(', ');

console.log(
  `Sembradas ${rows.length} cartas (${perLevel}) y ${clues.length} pistas.`,
);
console.log('Los videos se configuran después, carta por carta, desde /c/<id>.');
