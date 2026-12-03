import type { Config } from 'tailwindcss';

/**
 * Tailwind reads the design tokens from globals.css instead of redefining them,
 * so there is one source of truth for a colour: the CSS custom property.
 */
export default {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: 'var(--ink)',
        'ink-soft': 'var(--ink-soft)',
        paper: 'var(--paper)',
        level: 'var(--level)',
        'level-on': 'var(--level-on)',
        'level-soft': 'var(--level-soft)',
        'level-ink': 'var(--level-ink)',
        gold: 'var(--gold-400)',
        mint: 'var(--mint-400)',
        sand: 'var(--sand-200)',
      },
      minHeight: {
        tap: '56px',
        'tap-lg': '64px',
      },
    },
  },
  plugins: [],
} satisfies Config;
