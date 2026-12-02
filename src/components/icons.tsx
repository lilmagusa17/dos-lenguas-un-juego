/**
 * Hand-written icons, no icon library: every control needs a big glyph beside
 * its label, because the child using this app cannot read the label yet.
 * Turtle and rabbit instead of "0.5×" and "1×" for the same reason.
 */
type IconProps = { size?: number; className?: string };

const base = (size: number) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.3,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
});

export function PalmIcon({ size = 26, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M12 21V11" />
      <path d="M12 11c0-3 3-5 6-4-2-2-5-2-6 0-1-2-4-2-6 0 3-1 6 1 6 4Z" />
      <path d="M5 21h14" />
    </svg>
  );
}

export function LeafIcon({ size = 26, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M11 20A7 7 0 0 1 4 13c0-6 7-9 13-9 1 7-2 16-10 16Z" />
      <path d="M4 20c3-4 6-6 9-7" />
    </svg>
  );
}

export function CaveIcon({ size = 26, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M3 20h18" />
      <path d="M4 20V12a8 8 0 0 1 16 0v8" />
      <path d="M9 20v-5a3 3 0 0 1 6 0v5" />
    </svg>
  );
}

export function RepeatIcon({ size = 26, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 4v5h5" />
    </svg>
  );
}

export function TurtleIcon({ size = 26, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M4 16a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5" />
      <path d="M4 16h14" />
      <path d="M18 16l3-2" />
      <path d="M7 16v2" />
      <path d="M15 16v2" />
      <circle cx="20.5" cy="12.5" r="1.4" />
    </svg>
  );
}

export function RabbitIcon({ size = 26, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M9 20c-3 0-5-2-5-4.5S6 11 9 11h3" />
      <path d="M12 11c1-3 3-5 5-5" />
      <path d="M8 6c1-2 3-2 4 0 .6 1.2.6 3 0 5" />
      <path d="M6 20h8" />
      <circle cx="17.5" cy="9.5" r="1.2" />
    </svg>
  );
}

export function EyeIcon({ size = 26, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function EyeOffIcon({ size = 26, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M3 3l18 18" />
      <path d="M10.6 6.2A9.6 9.6 0 0 1 12 6c6.5 0 10 6 10 6a16 16 0 0 1-3.4 4.1" />
      <path d="M6.3 7.9A16 16 0 0 0 2 12s3.5 6 10 6a9.5 9.5 0 0 0 3.6-.7" />
      <path d="M9.9 10a3 3 0 0 0 4.2 4.2" />
    </svg>
  );
}

export function LockedChestIcon({ size = 40, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <rect x="3" y="9" width="18" height="11" rx="2" />
      <path d="M3 13h18" />
      <path d="M5 9a7 7 0 0 1 14 0" />
      <circle cx="12" cy="14.5" r="1.4" />
    </svg>
  );
}

export function MapXIcon({ size = 52, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2Z" />
      <path d="M9 4v14" />
      <path d="M15 6v14" />
      <path d="m10 10 4 4" />
      <path d="m14 10-4 4" />
    </svg>
  );
}

export function LoopIcon({ size = 16, className }: IconProps) {
  return (
    <svg {...base(size)} className={className}>
      <path d="M17 2l4 4-4 4" />
      <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
      <path d="M7 22l-4-4 4-4" />
      <path d="M21 13v1a4 4 0 0 1-4 4H3" />
    </svg>
  );
}

export const LEVEL_ICON = {
  palm: PalmIcon,
  leaf: LeafIcon,
  cave: CaveIcon,
} as const;
