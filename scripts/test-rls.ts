/**
 * Proves, with an anonymous client, that the database is closed to strangers.
 *
 * This is the one test that cannot be faked with a mock: it talks to the real
 * Supabase project with the real anon key, the same key that ships in the
 * browser bundle. If this passes, a family's phone cannot write to the game and
 * cannot read the digits that open the chest.
 *
 *   npm run test:rls
 */
import { createClient } from '@supabase/supabase-js';
import { config } from 'dotenv';

config({ path: '.env.local' });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  console.error('Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY en .env.local');
  process.exit(1);
}

const anon = createClient(url, anonKey, { auth: { persistSession: false } });

let failures = 0;

function report(name: string, passed: boolean, detail = '') {
  console.log(`${passed ? '✓' : '✗'} ${name}${detail ? ` — ${detail}` : ''}`);
  if (!passed) failures++;
}

// 1. A family can read a card. This has to work without logging in.
{
  const { data, error } = await anon
    .from('cards_public')
    .select('id, word, show_word, youtube_id')
    .limit(1);
  report('anónimo puede leer cards_public', !error && Array.isArray(data), error?.message ?? '');
}

// 2. The answer column is not in the public view at all.
{
  const { error } = await anon.from('cards_public').select('answer').limit(1);
  report('anónimo NO puede leer answer desde cards_public', Boolean(error), error?.message ?? 'la columna respondió');
}

// 3. No writes. This is the one that matters: the ids are printed on paper.
{
  const { error } = await anon.from('cards').update({ word: 'hackeado' }).eq('id', 'n1-01');
  report('anónimo NO puede actualizar cards', Boolean(error), error?.message ?? 'el update pasó');
}

// 4. No inserts either: a stray row would be a card nobody can hold.
{
  const { error } = await anon
    .from('cards')
    .insert({ id: 'n9-99', level: 1, kind: 'game' });
  report('anónimo NO puede insertar cards', Boolean(error), error?.message ?? 'el insert pasó');
}

// 5. The admin list is not a public directory of the team's emails.
{
  const { data, error } = await anon.from('admins').select('email');
  const closed = Boolean(error) || (data?.length ?? 0) === 0;
  report('anónimo NO puede listar admins', closed, error?.message ?? '');
}

// 6. The word on a clue card is public, but only because Comprobar needs it;
//    the answer still is not. Checked through the view the app actually uses.
{
  const { data, error } = await anon
    .from('cards_public')
    .select('*')
    .eq('kind', 'clue')
    .limit(1);
  const row = data?.[0] as Record<string, unknown> | undefined;
  report(
    'select * en cards_public no trae answer',
    !error && row !== undefined && !('answer' in row),
    error?.message ?? '',
  );
}

// 7. The table itself, not only the view: `answer` is not granted to anon, so
//    even a hand-written query against `cards` cannot read a chest digit.
{
  const { data, error } = await anon.from('cards').select('answer').limit(1);
  report(
    'anónimo NO puede leer answer desde cards',
    Boolean(error),
    error?.message ?? `la columna respondió: ${JSON.stringify(data)}`,
  );
}

if (failures > 0) {
  console.error(`\n${failures} prueba(s) de RLS fallaron. No publiques todavía.`);
  process.exit(1);
}
console.log('\nRLS cierra lo que tiene que cerrar.');
