/**
 * Validates data/cartas-pista-contenido.csv without touching the database.
 *
 * Run it before printing anything: a wrong digit here becomes a wrong digit on
 * a card that a family cannot fix.
 *
 *   npm run check:clues
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { diffAgainstFirmware, parseClueCsv, validateN3Sentence } from '../src/lib/clues';

const CSV = join(process.cwd(), 'data', 'cartas-pista-contenido.csv');

function main(): number {
  let rows;
  try {
    rows = parseClueCsv(readFileSync(CSV, 'utf8'));
  } catch (error) {
    console.error(`✗ ${(error as Error).message}`);
    return 1;
  }

  console.log(`Leídas ${rows.length} cartas-pista de ${CSV}`);

  let failures = 0;

  const drift = diffAgainstFirmware(rows);
  if (drift.length > 0) {
    failures += drift.length;
    console.error('\n✗ El CSV y juego/juego.ino no coinciden:');
    for (const line of drift) console.error(`   ${line}`);
  } else {
    console.log(
      `✓ Las ${rows.length} respuestas coinciden con RESPUESTA[3][3] de juego/juego.ino`,
    );
  }

  console.log('\nOraciones N3:');
  for (const row of rows.filter((r) => r.id.startsWith('p-3'))) {
    const check = validateN3Sentence(row.word, row.answer);
    if (check.ok) {
      console.log(`  ✓ ${row.id}  "${row.word}"  → ${row.answer}`);
    } else {
      failures += check.problems.length;
      console.error(`  ✗ ${row.id}  "${row.word}"`);
      for (const problem of check.problems) console.error(`      ${problem}`);
    }
  }

  if (failures > 0) {
    console.error(`\n${failures} problema(s). No imprimas todavía.`);
    return 1;
  }
  console.log('\nTodo cuadra. Se puede imprimir.');
  return 0;
}

process.exit(main());
