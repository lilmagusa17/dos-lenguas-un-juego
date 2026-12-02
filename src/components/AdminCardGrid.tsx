import Link from 'next/link';
import { StatusChip } from './StatusChip';
import { cardStatus } from '@/lib/cards';
import { sortCards, type AdminCard } from '@/lib/admin-view';
import { LEVEL_THEME } from '@/lib/levels';
import { LEVEL_ICON } from './icons';

/**
 * One tile per card, in deck order.
 *
 * The tile links to /c/[id] — the same page a family sees — because that is
 * where the editing panel lives. An admin scans or taps a card, edits it and is
 * done, without a second place to learn.
 */
export function AdminCardGrid({ cards }: { cards: AdminCard[] }) {
  if (cards.length === 0) {
    return (
      <p className="rounded-2xl bg-white p-6 text-lg font-bold" style={{ color: 'var(--ink-soft)' }}>
        Ninguna carta coincide con ese filtro.
      </p>
    );
  }

  return (
    <ul className="grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3 lg:grid-cols-4">
      {sortCards(cards).map((card) => {
        const theme = LEVEL_THEME[card.level];
        const LevelIcon = LEVEL_ICON[theme.icon];
        const status = cardStatus(card);

        return (
          <li key={card.id}>
            <Link
              href={`/c/${card.id}`}
              className="flex min-h-[132px] flex-col gap-2 rounded-2xl border-b-4 bg-white p-3"
              style={{ borderColor: theme.color, color: 'var(--ink)' }}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 text-sm font-extrabold">
                  <LevelIcon size={18} />
                  <span className="font-mono">{card.id}</span>
                </span>
                {card.kind === 'clue' && (
                  <span
                    className="rounded-md px-1.5 py-0.5 text-[11px] font-extrabold uppercase"
                    style={{ background: theme.soft, color: theme.ink }}
                  >
                    Pista
                  </span>
                )}
              </span>

              <span className="flex-1 text-lg font-extrabold leading-tight">
                {card.word ?? <span style={{ color: 'var(--ink-soft)' }}>Sin texto</span>}
              </span>

              <span className="flex items-center justify-between gap-2">
                <StatusChip status={status} />
                {card.answer !== null && (
                  // The admin's reference only. It never reaches the public view.
                  <span className="text-sm font-extrabold" style={{ color: 'var(--ink-soft)' }}>
                    resp. {card.answer}
                  </span>
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
