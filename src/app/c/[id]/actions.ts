'use server';

import { revalidatePath } from 'next/cache';
import { parseCardForm } from '@/lib/card-form';
import { getAdminEmail } from '@/lib/admin';
import { createClient } from '@/lib/supabase/server';

export type SaveState =
  | { status: 'idle' }
  | { status: 'saved'; at: number }
  | { status: 'error'; problems: string[] };

/**
 * Saves one card. The only write path in the app.
 *
 * Checked twice on purpose: this action refuses a non-admin, and the database
 * refuses them again through RLS even if this check were ever removed. The
 * second one is the real guarantee — scripts/test-rls.ts proves it with an
 * anonymous client.
 */
export async function saveCard(_previous: SaveState, form: FormData): Promise<SaveState> {
  const email = await getAdminEmail();
  if (!email) {
    return { status: 'error', problems: ['Tu sesión se venció. Vuelve a entrar.'] };
  }

  const text = (key: string) => {
    const value = form.get(key);
    return typeof value === 'string' ? value : null;
  };

  const parsed = parseCardForm({
    id: text('id'),
    link: text('link'),
    startS: text('startS'),
    endS: text('endS'),
    word: text('word'),
    showWord: text('showWord'),
  });

  if (!parsed.ok) return { status: 'error', problems: parsed.problems };

  const supabase = await createClient();
  const { error } = await supabase.from('cards').update(parsed.patch).eq('id', parsed.id);

  if (error) {
    return { status: 'error', problems: [`No se pudo guardar: ${error.message}`] };
  }

  // The card page is force-dynamic, but /admin's counts are read per request
  // too: both are revalidated so the admin sees "Listo" without a reload.
  revalidatePath(`/c/${parsed.id}`);
  revalidatePath('/admin');

  return { status: 'saved', at: Date.now() };
}
