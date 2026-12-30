import { sameWords, wordsOf } from "./words.js";

// Books.

export const ISBN = /^97[89]\d{10}$/;
const BOOK_NOISE = new Set("livro livros book ebook ed edicao portuguesa capa dura mole bolso o a os as e de do da dos das the of and el la los las y".split(" "));
export const bookWords = (text) => wordsOf(text, BOOK_NOISE);
export const sameBook = (a, b) => sameWords(bookWords(a.title), bookWords(b.title));
