export type Level = 1 | 2 | 3;

export type LevelTheme = {
  name: string;
  /** Bright fill. Carries --ink text on top, never white. */
  color: string;
  /** Pale surface for the revealed text of a clue card. */
  soft: string;
  /** Dark enough for text on white. */
  ink: string;
  icon: 'palm' | 'leaf' | 'cave';
};

/**
 * The three level colours are the bright version of what is printed on the
 * board: the maroon border of tiles 1-7, the navy of 8-20 and the purple of
 * 21-30, each raised in lightness and saturation but kept on its own hue, so a
 * child still matches the card edge in their hand to the header on screen.
 */
export const LEVEL_THEME: Record<Level, LevelTheme> = {
  1: { name: 'Playa', color: '#FF7A4D', soft: '#FFE3D8', ink: '#C9381A', icon: 'palm' },
  2: { name: 'Jungla', color: '#3DA9FC', soft: '#D9ECFF', ink: '#1557A5', icon: 'leaf' },
  3: { name: 'Cueva', color: '#C77DFF', soft: '#F0E1FF', ink: '#7524A8', icon: 'cave' },
};

/** The one ink for every piece of text in the app, on paper or on colour. */
export const INK = '#22285C';

export function levelTheme(level: number): LevelTheme {
  const theme = LEVEL_THEME[level as Level];
  if (!theme) throw new RangeError(`nivel inválido: ${level}`);
  return theme;
}
