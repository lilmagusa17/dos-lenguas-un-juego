'use client';

import { useState } from 'react';
import { EyeIcon, EyeOffIcon } from './icons';

type Props = {
  /** The text printed on the card: a word in N1/N2, a whole sentence in N3. */
  text: string;
  /** N3 sentences get the smaller `sentence` style; a single word gets `word-hero`. */
  asSentence?: boolean;
};

/**
 * "Comprobar" — the on-screen version of turning the card over.
 *
 * Closed by default, always, including after a reload or a back navigation: the
 * button is pressed *after* the child has answered, so remembering an open
 * state would be a bug, not a convenience.
 *
 * What is never here is `answer`. The public route reads the `cards_public`
 * view, which has no such column, so the digit that opens the chest never
 * reaches the browser. In N3 the number does appear, spelled out inside the
 * sentence, and that is deliberate: the child reads words they already know.
 * It is not highlighted — highlighting it would hand the answer to a child who
 * has not answered yet.
 */
export function RevealButton({ text, asSentence = false }: Props) {
  const [open, setOpen] = useState(false);

  return (
    <div className="px-4">
      <button
        type="button"
        aria-expanded={open}
        aria-controls="reveal-panel"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-center gap-3 rounded-[28px] border-0 font-extrabold"
        style={{
          minHeight: 64,
          background: 'var(--gold-400)',
          color: 'var(--ink)',
          fontSize: 18,
          boxShadow: '0 3px 0 var(--gold-600)',
        }}
      >
        {open ? <EyeOffIcon /> : <EyeIcon />}
        {open ? 'Ocultar' : 'Comprobar'}
      </button>

      <div className="reveal" data-open={open} id="reveal-panel">
        <div>
          <div
            className="mt-3 rounded-[24px] px-5 py-6 text-center"
            style={{ background: 'var(--level-soft)', color: 'var(--ink)' }}
          >
            <p className={asSentence ? 'sentence' : 'word-hero'} style={{ margin: 0 }}>
              {text}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
