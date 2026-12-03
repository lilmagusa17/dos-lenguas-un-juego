/**
 * The words printed on the game cards. One source of truth for the whole app:
 * the seed fills the rows from here, and `validateN3Sentence` checks the clue
 * sentences against it, so a sentence can only use words a child has already
 * met on a card.
 *
 * TEN CARDS PER LEVEL, one per board square (3 levels × 10 squares = 30 game
 * cards). The deck is deliberately small: a child meets every card several
 * times in one game instead of meeting a different word each turn.
 *
 * THE ORDER IS THE ID. `n2-01` is the first word of N2_WORDS. If the physical
 * deck is numbered differently, reorder this list — nothing else changes, and
 * /admin/imprimir prints the word under each QR so the mapping can be checked
 * before anything is glued to a card.
 */

/**
 * N1 Playa — ten letters of the manual alphabet.
 *
 * Not the whole alphabet: these are the letters the three clue names need
 * (ANA, LUIS, SOFÍA), plus `e` and `r`, the two most frequent in the N2 words.
 * So every letter card is a letter the family actually fingerspells in play.
 */
export const N1_LETTERS = [
  'a', 'e', 'f', 'i', 'l', 'n', 'o', 'r', 's', 'u',
] as const;

/**
 * N2 Jungla — ten words.
 *
 * The first three are also the N2 clue words (SOL, CASA, PERRO) and the things
 * the N3 sentences talk about, so a clue never asks for a word that has no card
 * and no video.
 */
export const N2_WORDS = [
  'sol', 'casa', 'perro', 'gato', 'pato',
  'pez', 'flor', 'silla', 'lápiz', 'mamá',
] as const;

/**
 * N3 Cueva — ten verbs. The first three are the ones the printed N3 sentences
 * use (ver, tener, dibujar).
 */
export const N3_VERBS = [
  'ver', 'tener', 'dibujar', 'buscar', 'caminar',
  'jugar', 'correr', 'comer', 'descansar', 'leer',
] as const;

/** The game cards of each level, in printed order. Index + 1 is the card number. */
export const GAME_WORDS: Record<1 | 2 | 3, readonly string[]> = {
  1: N1_LETTERS,
  2: N2_WORDS,
  3: N3_VERBS,
};

/**
 * Names the adult fingerspells in N1, one per clue card. The letter counts are
 * the answers in RESPUESTA[0] of juego/juego.ino: ANA 3, LUIS 4, SOFÍA 5.
 */
export const N1_NAMES = ['ANA', 'LUIS', 'SOFÍA'] as const;

/**
 * Function words that may appear in an N3 sentence without being on a card.
 * Kept deliberately short: every extra word here is a word the child has to
 * read without ever having practised it.
 */
export const FUNCTION_WORDS = [
  'el', 'la', 'los', 'las',
  'un', 'una', 'unos', 'unas',
  'en', 'con', 'de', 'del', 'a', 'al', 'y',
] as const;

/** Number words 1..9, as they are printed on the cards. */
export const NUMBER_WORDS: Record<string, number> = {
  un: 1, uno: 1, una: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
};
