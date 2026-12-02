import { describe, expect, it } from 'vitest';
import {
  cardUrl,
  chunk,
  countCards,
  filterCards,
  filterHref,
  parseFilters,
  sortCards,
  type AdminCard,
} from './admin-view';

const card = (id: string, extra: Partial<AdminCard> = {}): AdminCard => ({
  id,
  level: Number(id[1] === '-' ? id[2] : id[1]) as 1 | 2 | 3,
  kind: id.startsWith('p-') ? 'clue' : 'game',
  word: 'casa',
  youtube_id: null,
  end_s: null,
  answer: null,
  ...extra,
});

const deck: AdminCard[] = [
  card('n1-01', { youtube_id: 'abc', end_s: 3.2 }),
  card('n2-01'),
  card('n2-02', { youtube_id: 'abc', end_s: 4 }),
  card('n3-01'),
  card('p-21', { answer: 4 }),
];

describe('parseFilters', () => {
  it('reads nivel, tipo and estado', () => {
    expect(parseFilters({ nivel: '2', tipo: 'clue', estado: 'listo' })).toEqual({
      level: 2,
      kind: 'clue',
      status: 'listo',
    });
  });

  it('ignores anything it does not understand instead of failing the page', () => {
    expect(parseFilters({ nivel: '9', tipo: 'x', estado: 'tal vez' })).toEqual({
      level: null,
      kind: null,
      status: null,
    });
    expect(parseFilters({})).toEqual({ level: null, kind: null, status: null });
  });
});

describe('filterHref', () => {
  it('leaves out the filters that are off', () => {
    expect(filterHref({ level: null, kind: null, status: null })).toBe('/admin');
    expect(filterHref({ level: 3, kind: null, status: 'sin-video' })).toBe(
      '/admin?nivel=3&estado=sin-video',
    );
  });
});

describe('filterCards', () => {
  it('filters by level, clues included: p-21 is a jungle card too', () => {
    expect(filterCards(deck, { level: 2, kind: null, status: null }).map((c) => c.id)).toEqual([
      'n2-01',
      'n2-02',
      'p-21',
    ]);
  });

  it('filters by kind', () => {
    expect(filterCards(deck, { level: null, kind: 'clue', status: null }).map((c) => c.id)).toEqual([
      'p-21',
    ]);
  });

  it('filters by what is still missing a video, which is the admin\'s real question', () => {
    expect(
      filterCards(deck, { level: null, kind: null, status: 'sin-video' }).map((c) => c.id),
    ).toEqual(['n2-01', 'n3-01', 'p-21']);
  });

  it('combines filters', () => {
    expect(filterCards(deck, { level: 2, kind: 'game', status: 'listo' }).map((c) => c.id)).toEqual([
      'n2-02',
    ]);
  });
});

describe('countCards', () => {
  it('counts what is ready and what is not', () => {
    expect(countCards(deck)).toEqual({ total: 5, listo: 2, sinVideo: 3 });
  });
});

describe('sortCards', () => {
  it('follows the deck: games by level and number, then the clues', () => {
    const shuffled = [card('p-11'), card('n3-02'), card('n1-02'), card('n1-01'), card('p-38')];
    expect(sortCards(shuffled).map((c) => c.id)).toEqual([
      'n1-01',
      'n1-02',
      'n3-02',
      'p-11',
      'p-38',
    ]);
  });

  it('does not mutate the array it was given', () => {
    const original = [card('n2-02'), card('n2-01')];
    sortCards(original);
    expect(original.map((c) => c.id)).toEqual(['n2-02', 'n2-01']);
  });
});

describe('chunk', () => {
  it('splits the deck into printed pages', () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(chunk([], 12)).toEqual([]);
  });

  it('refuses a page size that would loop forever', () => {
    expect(() => chunk([1], 0)).toThrow(RangeError);
    expect(() => chunk([1], 1.5)).toThrow(RangeError);
  });
});

describe('cardUrl', () => {
  it('is what the QR encodes', () => {
    expect(cardUrl('https://juego.vercel.app', 'n2-05')).toBe('https://juego.vercel.app/c/n2-05');
  });

  it('never prints a double slash, however the base was pasted', () => {
    expect(cardUrl('https://juego.vercel.app/', 'p-31')).toBe('https://juego.vercel.app/c/p-31');
    expect(cardUrl('http://localhost:3000//', 'n1-01')).toBe('http://localhost:3000/c/n1-01');
  });
});
