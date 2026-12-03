export type Level = 1 | 2 | 3;

export type LevelTheme = {
  name: string;
  /** The level's base colour: boards, borders, headers. */
  color: string;
  /** Text and icons on top of `color`. Dark on N1 and N2, white on N3. */
  on: string;
  /** Pale surface for the revealed text of a clue card. */
  soft: string;
  /** The dark variant: small text or an icon on white. */
  ink: string;
  icon: 'palm' | 'leaf' | 'cave';
};

/**
 * The official level colours, the same ones printed on the board and the cards
 * (CLAUDE.md, "Identidad visual de los niveles"). A child matches the card edge
 * in their hand to the header on screen, so these are not decoration.
 *
 * `on` is per level because AA decides it, not taste: white on the orange or
 * the green is about 2.6:1 and fails, so those two carry dark text; the purple
 * is dark enough to carry white. src/lib/a11y.test.ts is that rule.
 */
export const LEVEL_THEME: Record<Level, LevelTheme> = {
  1: { name: 'Playa', color: '#ED843A', on: '#1D1D1D', soft: '#FCEEE5', ink: '#A9531A', icon: 'palm' },
  2: { name: 'Jungla', color: '#93AD2D', on: '#1D1D1D', soft: '#F3F6E3', ink: '#5C6E14', icon: 'leaf' },
  3: { name: 'Cueva', color: '#8E5E8F', on: '#FFFFFF', soft: '#F8F2F8', ink: '#8E5E8F', icon: 'cave' },
};

/** The one ink for the app's own text, on paper-white surfaces. */
export const INK = '#22285C';

export function levelTheme(level: number): LevelTheme {
  const theme = LEVEL_THEME[level as Level];
  if (!theme) throw new RangeError(`nivel inválido: ${level}`);
  return theme;
}
