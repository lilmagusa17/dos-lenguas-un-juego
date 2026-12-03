'use client';

import { useActionState, useMemo, useState } from 'react';
import { saveCard, type SaveState } from '@/app/c/[id]/actions';
import { validateN3Sentence } from '@/lib/clues';
import { parseYouTubeId, round2 } from '@/lib/youtube';
import { useYouTubeClip } from './useYouTubeClip';
import { LoopIcon, RepeatIcon } from './icons';

export type EditableCard = {
  id: string;
  level: 1 | 2 | 3;
  kind: 'game' | 'clue';
  word: string | null;
  show_word: boolean;
  youtube_id: string | null;
  start_s: number | null;
  end_s: number | null;
  answer: number | null;
  /** The emoji printed on an N2 clue card. Reference only, like `answer`. */
  illustration?: string | null;
};

const YOUTUBE_WATCH = 'https://www.youtube.com/watch?v=';

/**
 * The admin's panel, under the preview a family sees.
 *
 * Built around one claim from CLAUDE.md: a card is configured in under a minute
 * from a phone. So there is no separate editor page, no list to find the card
 * in, and no typing seconds by hand — the admin scans the card they are holding
 * and marks start and end while watching the sign. The number fields stay for
 * the fine adjustment, which is where a keyboard is actually better.
 */
export function AdminDrawer({ card }: { card: EditableCard }) {
  const [link, setLink] = useState(card.youtube_id ? `${YOUTUBE_WATCH}${card.youtube_id}` : '');
  const [startS, setStartS] = useState(card.start_s ?? 0);
  const [endS, setEndS] = useState<number | null>(card.end_s);
  const [word, setWord] = useState(card.word ?? '');
  const [showWord, setShowWord] = useState(card.show_word);

  const [state, formAction, pending] = useActionState<SaveState, FormData>(saveCard, {
    status: 'idle',
  });

  const videoId = useMemo(() => parseYouTubeId(link), [link]);
  const linkTyped = link.trim().length > 0;

  const { hostRef, ready, repeat, currentTime } = useYouTubeClip({ videoId, startS, endS });

  const isClue = card.kind === 'clue';
  const isSentence = isClue && card.level === 3;

  // Live, while typing: a soft warning, never a block. The printed card is the
  // source of truth, and if it says something this check does not like, the
  // card wins.
  const sentenceProblems = useMemo(() => {
    if (!isSentence || card.answer === null || word.trim().length === 0) return [];
    return validateN3Sentence(word, card.answer).problems;
  }, [isSentence, card.answer, word]);

  function mark(which: 'start' | 'end') {
    const time = currentTime();
    if (time === null) return;
    if (which === 'start') setStartS(round2(time));
    else setEndS(round2(time));
  }

  return (
    <details open className="mx-4 mb-10 rounded-[28px] bg-white p-4" style={{ color: 'var(--ink)' }}>
      <summary className="cursor-pointer text-xl font-black">Editar esta carta</summary>

      <form action={formAction} className="mt-4 flex flex-col gap-5">
        <input type="hidden" name="id" value={card.id} />

        <label className="flex flex-col gap-2 text-lg font-extrabold">
          Link de YouTube
          <input
            name="link"
            type="url"
            inputMode="url"
            autoComplete="off"
            placeholder="Pega el link del video"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            className="min-h-[56px] rounded-xl border-2 px-4 text-base font-bold"
            style={{ borderColor: 'var(--sky-300)' }}
          />
          <span className="text-sm font-bold" style={{ color: 'var(--ink-soft)' }}>
            {videoId
              ? `Video ${videoId}`
              : linkTyped
                ? 'No reconocí ese link. Pega la dirección completa del video.'
                : 'Sirve cualquier formato: watch, youtu.be, shorts o embed.'}
          </span>
        </label>

        {videoId && (
          <div className="flex flex-col gap-3">
            <div
              className="relative overflow-hidden rounded-[20px]"
              style={{ aspectRatio: '16 / 9', border: '3px solid var(--level)' }}
            >
              <div ref={hostRef} className="h-full w-full" aria-label="Vista previa del recorte" />
              {ready && (
                <span
                  className="absolute bottom-2 left-2 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold"
                  style={{ background: 'var(--paper)' }}
                >
                  <LoopIcon size={14} /> en bucle
                </span>
              )}
            </div>

            <div className="flex gap-2">
              <MarkButton onClick={() => mark('start')} label="Marcar inicio" />
              <MarkButton onClick={() => mark('end')} label="Marcar fin" />
            </div>

            <button
              type="button"
              onClick={repeat}
              className="flex min-h-[48px] items-center justify-center gap-2 rounded-full border-2 bg-white text-base font-extrabold"
              style={{ borderColor: 'var(--sand-200)' }}
            >
              <RepeatIcon size={18} /> Ver el bucle otra vez
            </button>

            <div className="flex gap-3">
              <SecondsField
                label="Inicio (s)"
                name="startS"
                value={startS}
                onChange={(value) => setStartS(value ?? 0)}
              />
              <SecondsField label="Fin (s)" name="endS" value={endS} onChange={setEndS} allowEmpty />
            </div>
          </div>
        )}

        <label className="flex flex-col gap-2 text-lg font-extrabold">
          {isSentence ? 'Oración de la pista' : 'Texto de la carta'}
          {isSentence ? (
            <textarea
              name="word"
              rows={2}
              value={word}
              onChange={(event) => setWord(event.target.value)}
              className="rounded-xl border-2 px-4 py-3 text-base font-bold"
              style={{ borderColor: 'var(--sky-300)' }}
            />
          ) : (
            <input
              name="word"
              type="text"
              value={word}
              onChange={(event) => setWord(event.target.value)}
              className="min-h-[56px] rounded-xl border-2 px-4 text-base font-bold"
              style={{ borderColor: 'var(--sky-300)' }}
            />
          )}
          <span className="text-sm font-bold" style={{ color: 'var(--ink-soft)' }}>
            Tal como está impreso en la carta.
          </span>
        </label>

        {sentenceProblems.length > 0 && (
          <div className="rounded-xl p-3 text-sm font-bold" style={{ background: 'var(--sand-50)' }}>
            <p className="m-0 font-extrabold">Revisa la oración (puedes guardar igual):</p>
            <ul className="m-0 mt-1 list-disc pl-5">
              {sentenceProblems.map((problem) => (
                <li key={problem}>{problem}</li>
              ))}
            </ul>
          </div>
        )}

        {isClue ? (
          <p className="m-0 text-sm font-bold" style={{ color: 'var(--ink-soft)' }}>
            Esta es una carta-pista: su texto queda escondido detrás de <strong>Comprobar</strong> y
            no se puede mostrar de entrada.
            {card.answer !== null && ` Respuesta del cofre: ${card.answer}.`}
            {card.illustration ? ` Dibujo impreso: ${card.illustration}` : ''}
          </p>
        ) : (
          <label className="flex items-center gap-3 text-lg font-extrabold">
            <input
              type="checkbox"
              name="showWord"
              checked={showWord}
              onChange={(event) => setShowWord(event.target.checked)}
              className="h-7 w-7"
            />
            Mostrar el texto en la carta
          </label>
        )}

        <button
          type="submit"
          disabled={pending}
          className="min-h-[56px] rounded-full border-2 text-xl font-black disabled:opacity-60"
          style={{
            background: 'var(--gold-400)',
            borderColor: 'var(--ink)',
            boxShadow: '0 3px 0 var(--gold-600)',
          }}
        >
          {pending ? 'Guardando…' : 'Guardar'}
        </button>

        <p role="status" aria-live="polite" className="m-0 text-base font-extrabold">
          {state.status === 'saved' && 'Guardado. Recarga para verlo como lo ve la familia.'}
        </p>

        {state.status === 'error' && (
          <ul
            className="m-0 list-disc pl-5 text-base font-bold"
            style={{ color: 'var(--level-1-ink)' }}
          >
            {state.problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        )}
      </form>
    </details>
  );
}

function MarkButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex-1 rounded-full border-2 text-base font-extrabold"
      style={{
        minHeight: 56,
        background: 'var(--level-soft)',
        borderColor: 'var(--level)',
        color: 'var(--ink)',
      }}
    >
      {label}
    </button>
  );
}

function SecondsField({
  label,
  name,
  value,
  onChange,
  allowEmpty = false,
}: {
  label: string;
  name: string;
  value: number | null;
  onChange: (value: number | null) => void;
  allowEmpty?: boolean;
}) {
  return (
    <label className="flex flex-1 flex-col gap-1.5 text-sm font-extrabold">
      {label}
      <input
        name={name}
        type="number"
        inputMode="decimal"
        step={0.05}
        min={0}
        value={value ?? ''}
        placeholder={allowEmpty ? 'hasta el final' : '0'}
        onChange={(event) => {
          const raw = event.target.value;
          if (raw === '') return onChange(allowEmpty ? null : 0);
          const parsed = Number(raw);
          onChange(Number.isFinite(parsed) ? parsed : null);
        }}
        className="min-h-[52px] rounded-xl border-2 px-3 text-base font-bold"
        style={{ borderColor: 'var(--sky-300)' }}
      />
    </label>
  );
}
