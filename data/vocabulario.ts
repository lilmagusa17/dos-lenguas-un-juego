/**
 * The words printed on the game cards. One source of truth for the whole app:
 * the seed fills the rows from here, and `validateN3Sentence` checks the clue
 * sentences against it, so a sentence can only use words a child has already
 * met on a card.
 *
 * SOURCE: CARDS2d.pdf (N2) and CARDS3hopefuly.pdf (N3), read off the printed
 * sheets, plus the N1 alphabet chart. The order below is the order the words
 * appear on those sheets, read left to right, top to bottom.
 *
 * THE ORDER IS THE ID. `n2-01` is the first word of N2_WORDS. If the physical
 * deck is numbered differently, reorder this list — nothing else changes, and
 * /admin/imprimir prints the word under each QR so the mapping can be checked
 * before anything is glued to a card.
 */

/** N1 Playa — the Spanish alphabet, 27 letters. The adult fingerspells names. */
export const N1_LETTERS = [
  'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i',
  'j', 'k', 'l', 'm', 'n', 'ñ', 'o', 'p', 'q',
  'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z',
] as const;

/** N2 Jungla — 20 words: ten animals, five about family, five about school. */
export const N2_WORDS = [
  // Hoja 1: animales
  'caballo', 'cerdo', 'elefante', 'gato', 'león',
  'oveja', 'pato', 'perro', 'pez', 'ratón',
  // Hoja 2: familia y escuela
  'mamá', 'papá', 'mujer', 'hombre', 'familia',
  'lápiz', 'borrador', 'cuaderno', 'silla', 'maleta',
] as const;

/** N3 Cueva — 20 verbs. */
export const N3_VERBS = [
  'comer', 'preguntar', 'llorar', 'repetir', 'correr',
  'esperar', 'discutir', 'salir', 'entrar', 'leer',
  'hablar', 'explicar', 'descansar', 'ayudar', 'olvidar',
  'necesitar', 'pensar', 'buscar', 'caminar', 'jugar',
] as const;

/** The game cards of each level, in printed order. Index + 1 is the card number. */
export const GAME_WORDS: Record<1 | 2 | 3, readonly string[]> = {
  1: N1_LETTERS,
  2: N2_WORDS,
  3: N3_VERBS,
};

/**
 * Names the adult fingerspells in N1. Taken from the comments on sketch.ino:79,
 * where the letter counts already match RESPUESTA[0].
 */
export const N1_NAMES = [
  'ANA', 'LUIS', 'MARÍA', 'SARA', 'CAMILO', 'EVA', 'PEDRO', 'JUAN',
] as const;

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
