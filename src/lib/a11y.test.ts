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

  it.each(levels)('level %i carries ink text on its bright fill', (level) => {
    expect(contrastRatio(LEVEL_THEME[level].color, INK)).toBeGreaterThanOrEqual(4.5);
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

  it('white text on the bright fills would fail, which is why we do not use it', () => {
    // Documents the decision: the ink rides on top, the background does not.
    expect(contrastRatio(LEVEL_THEME[1].color, WHITE)).toBeLessThan(4.5);
    expect(contrastRatio(GOLD, WHITE)).toBeLessThan(4.5);
  });
});

describe('contrastRatio', () => {
  it('is 21 between black and white', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 2);
  });

  it('is 1 for a colour against itself', () => {
    expect(contrastRatio('#3DA9FC', '#3DA9FC')).toBeCloseTo(1, 5);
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
