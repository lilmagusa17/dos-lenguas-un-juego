import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { EditableCard } from '@/components/AdminDrawer';
import { AdminDrawerMount } from '@/components/AdminDrawerMount';
import { CardView } from '@/components/CardView';
import { getAdminEmail } from '@/lib/admin';
import { parseCardId, type CardPublic } from '@/lib/cards';
import { createClient } from '@/lib/supabase/server';

/**
 * What a family sees after scanning the QR with their phone's own camera.
 *
 * First screen is the video: no menu, no login, no onboarding. The id comes off
 * a printed card and never changes, so this route is the one permanent bridge
 * between the paper game and the app.
 *
 * The same route is where an admin edits the card, in a panel below the public
 * preview. One screen, not two: the admin scans the card in their hand, edits
 * it and is done. A family never sees that panel — no session, no panel.
 */
export const dynamic = 'force-dynamic';

const PUBLIC_COLUMNS = 'id, level, kind, word, show_word, youtube_id, start_s, end_s';
const ADMIN_COLUMNS = `${PUBLIC_COLUMNS}, answer, illustration`;

export default async function CardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // Reject anything that is not a printed id before touching the database.
  if (!parseCardId(id)) notFound();

  const supabase = await createClient();

  // cards_public, never cards: that view has no `answer` column, so the digit
  // that opens the chest cannot leak through this route even by accident.
  const { data, error } = await supabase
    .from('cards_public')
    .select(PUBLIC_COLUMNS)
    .eq('id', id)
    .maybeSingle();

  if (error) throw error;
  if (!data) notFound();

  // Only now, after the family's path is settled: an anonymous visit never runs
  // this query, and the panel below renders only for an email in `admins`.
  const email = await getAdminEmail();
  if (!email) return <CardView card={data as CardPublic} />;

  // Read again as an admin, this time including `answer`: a clue's digit is the
  // admin's reference while they configure it. RLS decides whether this works.
  const { data: adminRow } = await supabase
    .from('cards')
    .select(ADMIN_COLUMNS)
    .eq('id', id)
    .maybeSingle();

  return (
    <>
      <CardView card={data as CardPublic} />
      {/* data-level again: the panel is outside CardView's <main>, and the level
          colour comes from that attribute. */}
      <div data-level={data.level} className="mx-auto" style={{ maxWidth: 520 }}>
        {/* Above the panel, not under it: the way back should not be buried at
            the bottom of a long form on a phone. */}
        <p className="mx-4 mb-4 text-base font-extrabold">
          <Link href="/admin" className="underline">
            ← Todas las cartas
          </Link>
        </p>
        {adminRow && <AdminDrawerMount card={adminRow as EditableCard} />}
      </div>
    </>
  );
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: `Carta ${id} · Dos lenguas, un juego` };
}
