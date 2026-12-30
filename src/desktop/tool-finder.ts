import type { Application } from "./application.ts";
import { simplify } from "./typeahead.ts";

type Findable = Pick<Application, "title" | "purpose" | "words">;

/** In any sentence, so they say nothing about what is wanted. */
const COMMON = new Set(
  "a o as os um uma e de da do das dos em no na nos nas com para pra por que quem qual como se eu me meu minha isso esse essa este esta foi ser ter tem estou quero queria preciso saber fazer".split(
    " ",
  ),
);
/** Shorter beginnings in common are a coincidence. */
const STEM = 4;

const wordsOf = (text: string) =>
  simplify(text)
    .split(/[^a-z0-9]+/)
    .filter((word) => word !== "" && !COMMON.has(word));

function startInCommon(a: string, b: string): number {
  let length = 0;
  while (length < a.length && a[length] === b[length]) length++;
  return length;
}

/** The beginning of a word being typed, or another form of it, such as its plural. */
function isLike(typed: string, word: string): boolean {
  if (word.startsWith(typed)) return true;
  return startInCommon(typed, word) >= Math.max(STEM, Math.min(typed.length, word.length) - 1);
}

/** The tools for something the player wants to do, in their own words, best first. */
export function findTools<T extends Findable>(applications: T[], query: string): T[] {
  if (query.trim() === "") return applications;
  const typed = wordsOf(query);
  const found = applications.map((application) => {
    const places = [application.title, application.words, application.purpose].map(wordsOf);
    let matched = 0;
    let score = 0;
    for (const one of typed) {
      const place = places.findIndex((words) => words.some((word) => isLike(one, word)));
      if (place === -1) continue;
      matched += 1;
      score += 3 - place;
    }
    return { application, matched, score };
  });
  return found
    .filter(({ matched }) => matched > 0)
    .sort((a, b) => b.matched - a.matched || b.score - a.score)
    .map(({ application }) => application);
}
