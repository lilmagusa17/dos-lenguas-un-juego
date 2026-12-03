import Link from 'next/link';
import type { CardPublic } from '@/lib/cards';
import { clueNumber } from '@/lib/cards';
import { levelTheme } from '@/lib/levels';
import { CardPlayer } from './CardPlayer';
import { RevealButton } from './RevealButton';
import { LEVEL_ICON, LockedChestIcon, MapXIcon } from './icons';

/**
 * The whole public card: header, clip, and whatever text the child is allowed
 * to see. Everything here comes from `cards_public`, so there is no `answer` in
 * scope at all — not hidden, absent.
 */
export function CardView({ card }: { card: CardPublic }) {
  const theme = levelTheme(card.level);
  const LevelIcon = LEVEL_ICON[theme.icon];
  const isClue = !card.show_word;
  // A clue sentence lives on N3; N1 and N2 clues are a single word.
  const asSentence = isClue && card.level === 3;

  return (
    <main data-level={card.level} className="mx-auto" style={{ maxWidth: 520 }}>
      <header
        className="sticky top-0 z-10 flex items-center gap-2.5 px-4"
        // --level-on, not --ink: the text on a level fill is dark on N1 and N2
        // and white on N3, which is what keeps all three at AA.
        style={{ height: 56, background: 'var(--level)', color: 'var(--level-on)' }}
      >
        <LevelIcon />
        <strong style={{ fontSize: 18, fontWeight: 800 }}>
          Nivel {card.level} · {theme.name}
        </strong>
        <span
          className="ml-auto"
          style={{ fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13, opacity: 0.75 }}
        >
          {card.id}
        </span>
      </header>

      <div className="pt-4">
        {card.youtube_id ? (
          <CardPlayer
            youtubeId={card.youtube_id}
            startS={card.start_s ?? 0}
            endS={card.end_s}
            label={card.show_word && card.word ? card.word : 'esta carta'}
          />
        ) : (
          <EmptyState />
        )}
      </div>

      <div className="pb-6 pt-5">
        {card.show_word && card.word ? (
          <WordPlate word={card.word} />
        ) : (
          <>
            <ClueBadge id={card.id} />
            {card.word ? <RevealButton text={card.word} asSentence={asSentence} /> : null}
          </>
        )}
      </div>

      <BackToIndex />
    </main>
  );
}

/**
 * The way back to the list of cards.
 *
 * The printed QR codes cannot be corrected, so a family arrives here by tapping
 * a word on the home screen, not by scanning. Without this link the only way to
 * the next card is the browser's back button, which on a phone is a gamble.
 */
function BackToIndex() {
  return (
    <p className="px-4 pb-10 text-center">
      <Link
        href="/"
        className="inline-flex min-h-tap items-center justify-center rounded-2xl px-6"
        style={{
          border: '3px solid var(--level)',
          color: 'var(--ink)',
          fontSize: 18,
          fontWeight: 800,
          textDecoration: 'none',
        }}
      >
        ← Buscar otra carta
      </Link>
    </p>
  );
}

function WordPlate({ word }: { word: string }) {
  return (
    <div className="px-4 text-center">
      {/* Exactly as printed on the card: no text-transform, no normalising. */}
      <p className="word-hero" style={{ margin: 0, color: 'var(--ink)' }}>
        {word}
      </p>
      <div
        className="mx-auto mt-3"
        style={{ height: 4, width: 64, borderRadius: 2, background: 'var(--level)' }}
      />
    </div>
  );
}

function ClueBadge({ id }: { id: string }) {
  return (
    <div className="px-4 pb-4 text-center">
      <div
        className="mx-auto grid place-items-center"
        style={{
          width: 76,
          height: 76,
          borderRadius: 28,
          background: 'var(--level-soft)',
          color: 'var(--level-ink)',
        }}
      >
        <LockedChestIcon />
      </div>
      <p
        style={{
          margin: '14px 0 0',
          fontSize: 14,
          fontWeight: 700,
          letterSpacing: '0.08em',
          color: 'var(--ink-soft)',
        }}
      >
        CARTA PISTA
      </p>
      <p style={{ margin: 0, fontSize: 48, fontWeight: 900, lineHeight: 1.1, color: 'var(--ink)' }}>
        {clueNumber(id)}
      </p>
    </div>
  );
}

function EmptyState() {
  // Not an error, not a 404: the QR sheets are printed before the videos exist,
  // so this is a normal screen for the first few weeks. No buttons either —
  // there is nothing a family can do here, and offering something would lie.
  // The card id is not repeated: the header above already shows it, which is
  // what an adult reads out when telling the team which card is missing.
  return (
    <div
      className="mx-4 rounded-[28px] px-6 py-8 text-center"
      style={{ background: 'var(--sand-50)', color: 'var(--ink)' }}
    >
      <MapXIcon />
      <p style={{ fontSize: 18, lineHeight: 1.5, margin: '14px 0 0' }}>
        Esta carta aún no tiene video
      </p>
    </div>
  );
}
