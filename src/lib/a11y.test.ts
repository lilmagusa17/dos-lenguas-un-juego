import { describe, expect, it } from 'vitest';
import { contrastRatio } from './a11y';
import { INK, LEVEL_THEME, type Level } from './levels';

const WHITE = '#FFFFFF';
const GOLD = '#FFC24D'; // --gold-400, the action colour
const MINT = '#5FD9A6'; // --mint-400, the "listo" state

/**
 * CLAUDE.md asks for AA. These tests are that rule, so a palette change that
 * breaks it fails CI instead of reaching a family's phone.
 */
describe('the palette passes AA', () => {
  const levels: Level[] = [1, 2, 3];

  it.each(levels)('level %i carries its own text colour on its fill', (level) => {
    // Not one ink for all three: dark on the orange and the green, white on the
    // purple. That is the only combination where all three pass.
    expect(contrastRatio(LEVEL_THEME[level].color, LEVEL_THEME[level].on)).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it.each(levels)('level %i has an ink colour readable on white', (level) => {
    expect(contrastRatio(LEVEL_THEME[level].ink, WHITE)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(levels)('level %i soft surface carries ink text', (level) => {
    expect(contrastRatio(LEVEL_THEME[level].soft, INK)).toBeGreaterThanOrEqual(4.5);
  });

  it('the action colour carries ink text', () => {
    expect(contrastRatio(GOLD, INK)).toBeGreaterThanOrEqual(4.5);
  });

  it('the listo state carries ink text', () => {
    expect(contrastRatio(MINT, INK)).toBeGreaterThanOrEqual(4.5);
  });

  it('ink on paper is comfortable, not merely legal', () => {
    expect(contrastRatio(INK, WHITE)).toBeGreaterThanOrEqual(7);
  });

  it('white text on the orange and the green fails, which is why they carry dark text', () => {
    // Documents the decision. The printed back of a clue card does use white on
    // these two, because it is one big decorative label; the app does not.
    expect(contrastRatio(LEVEL_THEME[1].color, WHITE)).toBeLessThan(4.5);
    expect(contrastRatio(LEVEL_THEME[2].color, WHITE)).toBeLessThan(4.5);
    expect(contrastRatio(GOLD, WHITE)).toBeLessThan(4.5);

    // And the cave is the one that carries white rather than the page ink.
    expect(LEVEL_THEME[3].on).toBe(WHITE);
    expect(contrastRatio(LEVEL_THEME[3].color, INK)).toBeLessThan(4.5);
  });
});

describe('contrastRatio', () => {
  it('is 21 between black and white', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 2);
  });

  it('is 1 for a colour against itself', () => {
    expect(contrastRatio('#93AD2D', '#93AD2D')).toBeCloseTo(1, 5);
  });

  it('does not care about the order of the arguments', () => {
    expect(contrastRatio('#22285C', '#FFFFFF')).toBeCloseTo(contrastRatio('#FFFFFF', '#22285C'), 10);
  });

  it('takes three-digit hex', () => {
    expect(contrastRatio('#fff', '#000')).toBeCloseTo(21, 2);
  });

  it('throws on something that is not a colour', () => {
    expect(() => contrastRatio('rebeccapurple', '#fff')).toThrow(TypeError);
  });
});
