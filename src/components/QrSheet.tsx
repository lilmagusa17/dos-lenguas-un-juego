'use client';

import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import { cardUrl, chunk, sortCards } from '@/lib/admin-view';
import { LEVEL_THEME, type Level } from '@/lib/levels';

export type QrCard = { id: string; level: Level; word: string | null; kind: 'game' | 'clue' };

/** 16 per A4 page: the biggest grid where a 30 mm QR still has a quiet zone. */
const PER_PAGE = 16;

/**
 * The QR sheet, printed before any video exists. That is the whole point: the
 * ids never change, so the paper can be glued to the cards today and the videos
 * filled in afterwards from /c/[id].
 *
 * Drawn in the browser so the base URL is just window.location.origin — print
 * from the deployed site and the QR points there, with nothing to configure.
 * NEXT_PUBLIC_SITE_URL overrides it when the team prints from a laptop.
 */
export function QrSheet({ cards }: { cards: QrCard[] }) {
  const [base, setBase] = useState<string | null>(null);
  const [svgs, setSvgs] = useState<Record<string, string>>({});

  const ordered = useMemo(() => sortCards(cards), [cards]);

  useEffect(() => {
    setBase(process.env.NEXT_PUBLIC_SITE_URL || window.location.origin);
  }, []);

  useEffect(() => {
    if (!base) return;
    let cancelled = false;

    (async () => {
      const drawn: Record<string, string> = {};
      for (const card of ordered) {
        // Pure black on white, no margin of its own: the quiet zone is padding
        // in the cell, so a phone camera reads it off printed paper.
        drawn[card.id] = await QRCode.toString(cardUrl(base, card.id), {
          type: 'svg',
          margin: 0,
          errorCorrectionLevel: 'M',
          color: { dark: '#000000', light: '#ffffff' },
        });
      }
      if (!cancelled) setSvgs(drawn);
    })();

    return () => {
      cancelled = true;
    };
  }, [base, ordered]);

  const pages = chunk(ordered, PER_PAGE);
  const localhost = base !== null && /localhost|127\.0\.0\.1/.test(base);

  return (
    <div className="flex flex-col gap-6">
      <div className="no-print flex flex-col gap-2">
        <p className="m-0 text-base font-bold">
          {ordered.length} cartas · {pages.length} {pages.length === 1 ? 'página' : 'páginas'} A4
        </p>
        <p className="m-0 text-sm font-bold" style={{ color: 'var(--ink-soft)' }}>
          Cada QR abre <span className="font-mono">{base ?? '…'}/c/&lt;id&gt;</span>
        </p>
        {localhost && (
          <p
            className="m-0 rounded-xl p-3 text-base font-extrabold"
            style={{ background: 'var(--sand-200)', color: 'var(--ink)' }}
          >
            Estos QR apuntan a tu computador. Para imprimir las cartas de verdad, abre esta hoja
            desde el sitio publicado.
          </p>
        )}
      </div>

      {pages.map((page, pageIndex) => (
        <section key={pageIndex} className="qr-page">
          <div className="qr-grid">
            {page.map((card) => {
              const theme = LEVEL_THEME[card.level];
              return (
                // The cut guide is the level's own colour, so a cut-out cell
                // can be matched to its deck before it is glued to a card.
                <div key={card.id} className="qr-cell" style={{ borderColor: theme.color }}>
                  <div
                    className="qr-code"
                    // qrcode returns an <svg> string it built itself: no user
                    // input reaches it, only an id this app generated.
                    dangerouslySetInnerHTML={{ __html: svgs[card.id] ?? '' }}
                  />
                  <p className="qr-id">{card.id}</p>
                  <p className="qr-word">
                    {card.kind === 'clue' ? `Pista · ${card.word ?? ''}` : (card.word ?? '')}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
