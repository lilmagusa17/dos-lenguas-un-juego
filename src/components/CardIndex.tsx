import Link from 'next/link';
import type { CardPublic } from '@/lib/cards';
import { levelTheme, type Level } from '@/lib/levels';
import { LEVEL_ICON } from './icons';

export type IndexCard = Pick<CardPublic, 'id' | 'level' | 'word' | 'youtube_id'>;

/**
 * The printed cards carry a QR that points straight at YouTube, and the deck is
 * already printed, so that QR can never be corrected. This screen is the way in
 * that does not go through it: the adult has the card in their hand with the
 * word printed on it, finds that word here, and taps it.
 *
 * Hence the grid is by word, not by id. An id is for the QR and the admin; a
 * parent holding "Palabra: Cerdo" is looking for the word they can read.
 */
export function groupByLevel(cards: IndexCard[]): Record<Level, IndexCard[]> {
  const byLevel: Record<Level, IndexCard[]> = { 1: [], 2: [], 3: [] };
  for (const card of cards) {
    if (card.level === 1 || card.level === 2 || card.level === 3) byLevel[card.level].push(card);
  }
  return byLevel;
}

export function CardIndex({ cards }: { cards: IndexCard[] }) {
  const byLevel = groupByLevel(cards);

  return (
    <main className="mx-auto pb-14" style={{ maxWidth: 520 }}>
      <header className="px-4 pb-1 pt-7">
        <h1 style={{ margin: 0, fontSize: 28, fontWeight: 900, color: 'var(--ink)' }}>
          Dos lenguas, un juego
        </h1>
        <p className="mt-2" style={{ margin: 0, fontSize: 18, color: 'var(--ink)' }}>
          Busca la carta que tienes en la mano y toca su palabra para ver la seña.
        </p>
      </header>

      {([1, 2, 3] as Level[]).map((level) => (
        <LevelSection key={level} level={level} cards={byLevel[level]} />
      ))}
    </main>
  );
}

function LevelSection({ level, cards }: { level: Level; cards: IndexCard[] }) {
  const theme = levelTheme(level);
  const LevelIcon = LEVEL_ICON[theme.icon];
  // N1 is the manual alphabet: a letter needs far less width than "descansar",
  // so its grid is tighter. Both keep every tile at least 56 px tall.
  const columns = level === 1 ? 'repeat(auto-fill, minmax(64px, 1fr))' : 'repeat(2, 1fr)';

  return (
    <section data-level={level} className="mt-7">
      <h2
        className="flex items-center gap-2.5 px-4"
        style={{
          height: 56,
          margin: 0,
          background: 'var(--level)',
          color: 'var(--level-on)',
          fontSize: 18,
          fontWeight: 800,
        }}
      >
        <LevelIcon />
        {/* The colour is never the only signal: the name is always beside it. */}
        Nivel {level} · {theme.name}
      </h2>

      {cards.length === 0 ? (
        <p className="px-4 pt-4" style={{ color: 'var(--ink)' }}>
          Este nivel todavía no tiene cartas.
        </p>
      ) : (
        <ul
          className="m-0 grid list-none gap-2.5 px-4 pt-4"
          style={{ gridTemplateColumns: columns }}
        >
          {cards.map((card) => (
            <li key={card.id} className="contents">
              <Link
                href={`/c/${card.id}`}
                className="flex min-h-tap items-center justify-center rounded-2xl px-2 text-center"
                style={{
                  border: '3px solid var(--level)',
                  background: 'var(--paper)',
                  color: 'var(--ink)',
                  fontSize: level === 1 ? 24 : 19,
                  fontWeight: 800,
                  // A card with no video is still listed: it opens on the kind
                  // empty state, which is a better answer than a missing tile.
                  opacity: card.youtube_id ? 1 : 0.55,
                  textDecoration: 'none',
                  wordBreak: 'break-word',
                }}
              >
                {level === 1 ? (card.word ?? '').toLocaleUpperCase('es-CO') : card.word}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
