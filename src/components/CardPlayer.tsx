'use client';

import { useYouTubeClip } from './useYouTubeClip';
import { LoopIcon, RabbitIcon, RepeatIcon, TurtleIcon } from './icons';

type Props = {
  youtubeId: string;
  startS: number;
  endS: number | null;
  /** For the alt text / label: the word or sentence this sign shows. */
  label: string;
};

/**
 * The clip a family sees, looping between start and end, with the two controls
 * that matter: Repetir, and a slow speed for learning the sign.
 *
 * The looping itself is in useYouTubeClip, shared with the admin's preview, so
 * what the admin marks is played back exactly the way the child will see it.
 */
export function CardPlayer({ youtubeId, startS, endS, label }: Props) {
  const { hostRef, ready, rate, setRate, repeat } = useYouTubeClip({
    videoId: youtubeId,
    startS,
    endS,
  });

  return (
    <div>
      <div className="px-4">
        <div
          className="relative overflow-hidden rounded-[28px]"
          style={{
            aspectRatio: '16 / 9',
            border: '4px solid var(--level)',
            background: 'linear-gradient(160deg, var(--sand-50), var(--sand-200))',
          }}
        >
          {/* Same box before and after the API loads, so nothing jumps. */}
          <div ref={hostRef} className="h-full w-full" aria-label={`Seña de ${label} en LSC`} />
          {ready && (
            <span
              className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 font-bold"
              style={{ background: 'var(--paper)', color: 'var(--ink)', fontSize: 14 }}
            >
              <LoopIcon /> en bucle
            </span>
          )}
        </div>
      </div>

      <div className="px-4 pt-4">
        <button
          type="button"
          onClick={repeat}
          className="flex w-full items-center justify-center gap-3 rounded-[28px] border-0 font-extrabold"
          style={{
            minHeight: 64,
            background: 'var(--gold-400)',
            color: 'var(--ink)',
            fontSize: 18,
            boxShadow: '0 3px 0 var(--gold-600)',
          }}
        >
          <RepeatIcon /> Repetir
        </button>

        <div className="mt-3 flex gap-3">
          <SpeedButton active={rate === 0.5} onClick={() => setRate(0.5)} label="0.5×">
            <TurtleIcon />
          </SpeedButton>
          <SpeedButton active={rate === 1} onClick={() => setRate(1)} label="1×">
            <RabbitIcon />
          </SpeedButton>
        </div>
      </div>
    </div>
  );
}

function SpeedButton({
  active,
  onClick,
  label,
  children,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="flex flex-1 items-center justify-center gap-2 rounded-full font-bold"
      style={{
        minHeight: 56,
        fontSize: 16,
        // Pressed, the button is filled with the level colour, so its text
        // follows that fill instead of the page ink.
        color: active ? 'var(--level-on)' : 'var(--ink)',
        background: active ? 'var(--level)' : 'var(--paper)',
        border: active ? '2px solid var(--level)' : '2px solid var(--sand-200)',
        fontWeight: active ? 800 : 700,
      }}
    >
      {children}
      {label}
    </button>
  );
}
