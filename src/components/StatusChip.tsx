import type { CardStatus } from '@/lib/cards';

/**
 * Whether a card is ready. Shape and word as well as colour: the admin panel is
 * used on a phone, often in daylight, and "listo" has to survive both.
 */
export function StatusChip({ status }: { status: CardStatus }) {
  const ready = status === 'listo';

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-extrabold"
      style={{
        background: ready ? 'var(--mint-400)' : 'var(--sand-200)',
        color: 'var(--ink)',
      }}
    >
      <span aria-hidden="true" className="text-sm leading-none">
        {ready ? '●' : '○'}
      </span>
      {ready ? 'Listo' : 'Sin video'}
    </span>
  );
}
