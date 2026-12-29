import { foldText } from "../services/vfs/names.ts";
import type { MysteryDatabase } from "../storage/database.ts";
import type { Page } from "./schemas.ts";

/** Few on purpose: the player finds more by asking better, not by reading a list. */
export const MAX_RESULTS = 5;
const SHORTEST_WORD = 3;
const EXCERPT = 180;

export type PageResult = Pick<Page, "id" | "address" | "title"> & { excerpt: string };
export type PageResults = {
  results: PageResult[];
  /** There was more than what is listed. */
  isPartial: boolean;
};

export interface Web {
  search(caseId: string, text: string): Promise<PageResults>;
  /** Null when nothing has this address. */
  page(caseId: string, address: string): Promise<Page | null>;
  /** Pages that the player opened, newest first. */
  visited(caseId: string): Promise<Pick<Page, "id" | "address" | "title">[]>;
}

/** The same for every way of typing an address. */
export function normalizeAddress(text: string): string {
  let address = text.trim().toLowerCase();
  for (;;) {
    const next = address.replace(/^(https?:\/\/|www\.)/, "").replace(/[/\s]+$/, "");
    if (next === address) return address;
    address = next;
  }
}

const wordsOf = (text: string) => foldText(text).match(/[\p{L}\p{N}]+/gu) ?? [];

/** Without the marks of the formatting. */
const plainText = (body: string) =>
  body
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^[#>\-\s]+/gm, "")
    .replace(/[*`]/g, "")
    .replace(/\s+/g, " ")
    .trim();

function excerptOf(body: string, words: string[]): string {
  const text = plainText(body);
  const lower = foldText(text);
  // Folding may change the length of a few letters, which only moves the cut a little.
  const found = words.map((word) => lower.indexOf(word)).filter((index) => index >= 0);
  const start = Math.max(0, Math.min(...found, text.length) - 50);
  const from = found.length === 0 || start === 0 ? 0 : text.indexOf(" ", start) + 1;
  const cut = text.slice(from, from + EXCERPT);
  return `${from > 0 ? "…" : ""}${cut}${from + EXCERPT < text.length ? "…" : ""}`;
}

/** Every word must be there, whole or as the start of another. The best matches come first. */
export function searchPages(pages: Page[], text: string): PageResults {
  const words = [...new Set(wordsOf(text))].filter(({ length }) => length >= SHORTEST_WORD);
  if (words.length === 0) return { results: [], isPartial: false };
  const scored = pages.flatMap((page) => {
    if (!page.isIndexed) return [];
    const strong = wordsOf([page.title, page.address, ...page.keywords].join(" "));
    const weak = wordsOf(plainText(page.body));
    let score = 0;
    for (const word of words) {
      const isIn = (list: string[]) => list.filter((one) => one.startsWith(word)).length;
      const points = isIn(strong) * 5 + Math.min(isIn(weak), 4);
      if (points === 0) return [];
      score += points;
    }
    return [{ page, score }];
  });
  // The sort is stable, so equal ones stay in the author's order.
  scored.sort((a, b) => b.score - a.score);
  return {
    results: scored.slice(0, MAX_RESULTS).map(({ page: { id, address, title, body } }) => ({
      id,
      address,
      title,
      excerpt: excerptOf(body, words),
    })),
    isPartial: scored.length > MAX_RESULTS,
  };
}

export function createWeb(db: MysteryDatabase): Web {
  const pagesOf = async (caseId: string) => (await db.cases.get(caseId))?.content.pages ?? [];
  return {
    search: async (caseId, text) => searchPages(await pagesOf(caseId), text),
    page: async (caseId, address) => {
      const wanted = normalizeAddress(address);
      const pages = await pagesOf(caseId);
      return pages.find((page) => normalizeAddress(page.address) === wanted) ?? null;
    },
    visited: async (caseId) => {
      const pages = new Map((await pagesOf(caseId)).map((page) => [page.id, page]));
      const opened = (await db.progress.get(caseId))?.openedIds ?? [];
      return opened
        .flatMap((id) => pages.get(id) ?? [])
        .map(({ id, address, title }) => ({ id, address, title }))
        .reverse();
    },
  };
}
