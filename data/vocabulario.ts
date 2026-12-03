/**
 * The words printed on the game cards. One source of truth for the whole app:
 * the seed fills the rows from here, and `validateN3Sentence` checks the clue
 * sentences against it, so a sentence can only use words a child has already
 * met on a card.
 *
 * THIS LIST IS COPIED OFF THE PRINTED DECK, not the other way round. It was
 * read back from the card PDFs (see scripts/extract-qr.py): 27 letters in N1,
 * 20 words in N2, 20 verbs in N3 — 67 game cards. The deck is larger than the
 * board (10 squares per level) on purpose: a square draws a card from its
 * level's pile, so the same square gives a different sign each game.
 *
 * THE ORDER IS THE ID. `n2-01` is the first word of N2_WORDS. If the physical
 * deck is ordered differently, reorder this list — nothing else changes, and
 * /admin/imprimir prints the word under each QR so the mapping can be checked
 * before anything is glued to a card.
 */

/**
 * N1 Playa — the manual alphabet, all 27 letters including Ñ.
 *
 * The adult fingerspells names with these; the child traces the letter. The
 * printed deck carries the whole alphabet, so the names in the N1 clue cards
 * (ANA, LUIS, SOFÍA) can be spelled with cards the family actually holds.
 */
export const N1_LETTERS = [
  'a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i',
  'j', 'k', 'l', 'm', 'n', 'ñ', 'o', 'p', 'q',
  'r', 's', 't', 'u', 'v', 'w', 'x', 'y', 'z',
] as const;

/**
 * N2 Jungla — twenty words: ten animals, then five people and five school
 * things, in the order they are printed on the sheet.
 *
 * PEZ, GATO and PERRO are also the N2 clue words (3, 4 and 5 letters), and
 * GATO, MUJER and PERRO are the things the N3 sentences talk about, so a clue
 * never asks for a word that has no card and no video.
 */
export const N2_WORDS = [
  'caballo', 'cerdo', 'elefante', 'gato', 'león',
  'oveja', 'pato', 'perro', 'pez', 'ratón',
  'mamá', 'papá', 'mujer', 'hombre', 'familia',
  'lápiz', 'borrador', 'cuaderno', 'silla', 'maleta',
] as const;

/**
 * N3 Cueva — twenty verbs, in printed order. BUSCAR, AYUDAR and CAMINAR are
 * the ones the printed N3 sentences use.
 */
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
