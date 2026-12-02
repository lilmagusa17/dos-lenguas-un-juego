import { cardStatus, parseCardId, type CardKind, type CardStatus } from './cards';
import type { Level } from './levels';

/** The columns /admin needs. Less than the full row, and `answer` only as the admin's reference. */
export type AdminCard = {
  id: string;
  level: Level;
  kind: CardKind;
  word: string | null;
  youtube_id: string | null;
  end_s: number | null;
  answer: number | null;
};

export type Filters = {
  level: Level | null;
  kind: CardKind | null;
  status: CardStatus | null;
};

export const NO_FILTERS: Filters = { level: null, kind: null, status: null };

type Query = Record<string, string | string[] | undefined>;

function one(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

/**
 * Reads the filters off the URL. Unknown values become "no filter" instead of
 * an error page: the admin may be editing the address bar on a phone, and the
 * grid is more useful than a 400.
 */
export function parseFilters(query: Query): Filters {
  const level = Number(one(query.nivel));
  const kind = one(query.tipo);
  const status = one(query.estado);

  return {
    level: level === 1 || level === 2 || level === 3 ? level : null,
    kind: kind === 'game' || kind === 'clue' ? kind : null,
    status: status === 'listo' || status === 'sin-video' ? status : null,
  };
}

/** Rebuilds the query string, dropping the keys that are not filtering. */
export function filterHref(filters: Filters): string {
  const params = new URLSearchParams();
  if (filters.level) params.set('nivel', String(filters.level));
  if (filters.kind) params.set('tipo', filters.kind);
  if (filters.status) params.set('estado', filters.status);
  const query = params.toString();
  return query ? `/admin?${query}` : '/admin';
}

export function filterCards(cards: AdminCard[], filters: Filters): AdminCard[] {
  return cards.filter((card) => {
    if (filters.level && card.level !== filters.level) return false;
    if (filters.kind && card.kind !== filters.kind) return false;
    if (filters.status && cardStatus(card) !== filters.status) return false;
    return true;
  });
}

export type Counts = { total: number; listo: number; sinVideo: number };

export function countCards(cards: AdminCard[]): Counts {
  const listo = cards.filter((c) => cardStatus(c) === 'listo').length;
  return { total: cards.length, listo, sinVideo: cards.length - listo };
}

/**
 * Deck order: all game cards by level and number, then the clues, also by
 * number. The same order the physical deck is stacked in, so an admin working
 * through a pile can follow the screen top to bottom without searching.
 */
export function compareCardIds(a: string, b: string): number {
  const pa = parseCardId(a);
  const pb = parseCardId(b);
  if (!pa || !pb) return a.localeCompare(b);
  if (pa.kind !== pb.kind) return pa.kind === 'game' ? -1 : 1;
  if (pa.level !== pb.level) return pa.level - pb.level;
  return pa.index - pb.index;
}

export function sortCards<T extends { id: string }>(cards: T[]): T[] {
  return [...cards].sort((a, b) => compareCardIds(a.id, b.id));
}

/** Splits the deck into printed pages. */
export function chunk<T>(items: T[], size: number): T[][] {
  if (!Number.isInteger(size) || size < 1) {
    throw new RangeError(`tamaño de página inválido: ${size}`);
  }
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += size) pages.push(items.slice(i, i + size));
  return pages;
}

/**
 * The URL the QR encodes. Trailing slashes are trimmed so a base pasted as
 * "https://sitio.vercel.app/" does not print a QR with "//c/n2-01".
 */
export function cardUrl(base: string, id: string): string {
  return `${base.replace(/\/+$/, '')}/c/${id}`;
}
