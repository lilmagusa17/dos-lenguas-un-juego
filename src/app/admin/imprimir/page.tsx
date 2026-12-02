import Link from 'next/link';
import { redirect } from 'next/navigation';
import { QrSheet, type QrCard } from '@/components/QrSheet';
import { getAdminEmail } from '@/lib/admin';
import { createClient } from '@/lib/supabase/server';

/**
 * The printable sheet: one QR per card id, before any video exists.
 *
 * Printing comes first in this project's order of work — the paper deck is made
 * in one afternoon, and the videos are added card by card over the following
 * days. Nothing here depends on youtube_id.
 */
export const dynamic = 'force-dynamic';

export default async function PrintPage() {
  const email = await getAdminEmail();
  if (!email) redirect('/login?next=/admin/imprimir');

  const supabase = await createClient();
  const { data, error } = await supabase.from('cards').select('id, level, word, kind');
  if (error) throw error;

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-5 p-4 print:max-w-none print:p-0">
      <header className="no-print flex flex-col gap-3">
        <Link href="/admin" className="text-base font-extrabold underline">
          ← Cartas
        </Link>
        <h1 className="m-0 text-3xl font-black">Hoja de QR</h1>
        <p className="m-0 text-base font-bold" style={{ color: 'var(--ink-soft)' }}>
          Imprime en A4 al 100 %, sin ajustar al papel. Corta por las guías y pega cada QR en su
          carta: el id nunca cambia, así que no hay que reimprimir cuando se edite el video.
        </p>
      </header>

      <QrSheet cards={(data ?? []) as QrCard[]} />
    </main>
  );
}

export const metadata = { title: 'Hoja de QR · Admin' };
