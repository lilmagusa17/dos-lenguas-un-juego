import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AdminCardGrid } from '@/components/AdminCardGrid';
import { AdminFilters } from '@/components/AdminFilters';
import { getAdminEmail } from '@/lib/admin';
import { countCards, filterCards, parseFilters, type AdminCard } from '@/lib/admin-view';
import { createClient } from '@/lib/supabase/server';

/**
 * The team's own page: every card and whether it has a video yet.
 *
 * Reads `cards`, not `cards_public`, because an admin is allowed to see the
 * `answer` of a clue as their reference while configuring it. RLS gates that:
 * an anonymous visitor who guesses this URL is sent to the login screen, and
 * even with a session the row only comes back for an email in `admins`.
 */
export const dynamic = 'force-dynamic';

const ADMIN_COLUMNS = 'id, level, kind, word, youtube_id, end_s, answer';

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const email = await getAdminEmail();
  if (!email) redirect('/login?next=/admin');

  const query = await searchParams;
  const filters = parseFilters(query);

  const supabase = await createClient();
  const { data, error } = await supabase.from('cards').select(ADMIN_COLUMNS);
  if (error) throw error;

  const all = (data ?? []) as AdminCard[];
  const shown = filterCards(all, filters);
  const counts = countCards(all);

  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 p-4 pb-16">
      <header className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <p className="m-0 text-sm font-bold" style={{ color: 'var(--ink-soft)' }}>
            {email}
          </p>
          {/* POST, so nothing can log the admin out by linking or prefetching. */}
          <form action="/auth/salir" method="post">
            <button
              type="submit"
              className="min-h-[48px] rounded-full border-2 bg-white px-4 text-base font-extrabold"
              style={{ borderColor: 'var(--sky-300)', color: 'var(--ink)' }}
            >
              Salir
            </button>
          </form>
        </div>
        <h1 className="m-0 text-3xl font-black">Cartas</h1>
        <p className="m-0 text-lg font-bold">
          {counts.listo} de {counts.total} con video.{' '}
          <span style={{ color: 'var(--ink-soft)' }}>Faltan {counts.sinVideo}.</span>
        </p>
        <Link
          href="/admin/imprimir"
          className="inline-flex min-h-[48px] w-fit items-center rounded-full border-2 px-5 text-lg font-extrabold"
          style={{
            background: 'var(--gold-400)',
            borderColor: 'var(--ink)',
            color: 'var(--ink)',
          }}
        >
          Hoja de QR para imprimir
        </Link>
      </header>

      <AdminFilters filters={filters} />

      <section className="flex flex-col gap-3">
        <h2 className="m-0 text-xl font-extrabold">
          {shown.length === all.length
            ? `${all.length} cartas`
            : `${shown.length} de ${all.length} cartas`}
        </h2>
        <AdminCardGrid cards={shown} />
      </section>
    </main>
  );
}

export const metadata = { title: 'Cartas · Admin' };
