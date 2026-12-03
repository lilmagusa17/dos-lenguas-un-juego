import { CardIndex, type IndexCard } from '@/components/CardIndex';
import { createClient } from '@/lib/supabase/server';

/**
 * The home screen: every game card, by level, as its printed word.
 *
 * It exists because the printed QR codes cannot be fixed. They were printed
 * pointing straight at youtu.be, at videos that are not the sign, and ink is
 * not editable — so the family needs a door into the app that is not the
 * camera. They open the site once, find the word printed on the card in their
 * hand, and tap it.
 *
 * Only game cards. The clue cards hide their word behind Comprobar, so listing
 * them here would hand over the puzzle on the way in.
 */
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const supabase = await createClient();

  // cards_public, like /c/[id]: no `answer` column exists on this view at all.
  const { data, error } = await supabase
    .from('cards_public')
    .select('id, level, word, youtube_id')
    .eq('kind', 'game')
    .order('id');

  if (error) throw error;

  return <CardIndex cards={(data ?? []) as IndexCard[]} />;
}
