import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CardIndex, groupByLevel, type IndexCard } from './CardIndex';

const cards: IndexCard[] = [
  { id: 'n1-01', level: 1, word: 'a', youtube_id: 'pG9VGHWswvg' },
  { id: 'n1-15', level: 1, word: 'ñ', youtube_id: 'pG9VGHWswvg' },
  { id: 'n2-02', level: 2, word: 'cerdo', youtube_id: 'LcNT7Zj7yyA' },
  { id: 'n2-19', level: 2, word: 'silla', youtube_id: null },
  { id: 'n3-20', level: 3, word: 'jugar', youtube_id: 'KbQTwnsD_Ag' },
];

describe('groupByLevel', () => {
  it('keeps each card in its own level, in the order given', () => {
    const byLevel = groupByLevel(cards);
    expect(byLevel[1].map((c) => c.id)).toEqual(['n1-01', 'n1-15']);
    expect(byLevel[2].map((c) => c.id)).toEqual(['n2-02', 'n2-19']);
    expect(byLevel[3].map((c) => c.id)).toEqual(['n3-20']);
  });

  it('gives every level a list, so a level with no cards still renders', () => {
    expect(groupByLevel([])).toEqual({ 1: [], 2: [], 3: [] });
  });
});

describe('CardIndex', () => {
  it('links each printed word to its card', () => {
    render(<CardIndex cards={cards} />);
    expect(screen.getByRole('link', { name: 'cerdo' })).toHaveAttribute('href', '/c/n2-02');
    expect(screen.getByRole('link', { name: 'jugar' })).toHaveAttribute('href', '/c/n3-20');
  });

  it('shows a letter in upper case, the way it is printed on the card', () => {
    render(<CardIndex cards={cards} />);
    expect(screen.getByRole('link', { name: 'A' })).toHaveAttribute('href', '/c/n1-01');
    expect(screen.getByRole('link', { name: 'Ñ' })).toHaveAttribute('href', '/c/n1-15');
  });

  it('still lists a card with no video: the empty state is a better answer than a hole', () => {
    render(<CardIndex cards={cards} />);
    expect(screen.getByRole('link', { name: 'silla' })).toHaveAttribute('href', '/c/n2-19');
  });

  it('names the level beside its colour, never the colour alone', () => {
    render(<CardIndex cards={cards} />);
    const jungla = screen.getByRole('heading', { name: /Nivel 2 · Jungla/ });
    expect(within(jungla).getByText(/Jungla/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Nivel 1 · Playa/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Nivel 3 · Cueva/ })).toBeInTheDocument();
  });
});
