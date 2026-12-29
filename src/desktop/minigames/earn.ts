import { create } from "zustand";
import { miniGames } from "../../case-engine/workspace.ts";
import type { MiniGameKind } from "../../case-engine/minigames.ts";
import { usePreferences } from "../preferences.ts";

export type GameId = "wires" | "lock" | "wave" | "rings";
type Request = { id: string; game: GameId; finish: (isWon: boolean) => void };

export const useMiniGame = create<{ request: Request | null }>()(() => ({ request: null }));

/** They take turns, so that the same one never comes twice in a row. */
const gamesOf: Record<MiniGameKind, GameId[]> = {
  extract: ["wires", "lock"],
  decode: ["wave", "rings"],
};

const wantsLessMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counted apart from the progress, which has nothing when no case is open. */
const played: Record<MiniGameKind, number> = { extract: 0, decode: 0 };

async function choose(kind: MiniGameKind): Promise<GameId> {
  // The lock is all about a moving needle.
  const games = gamesOf[kind].filter((game) => game !== "lock" || !wantsLessMotion());
  const turn = Math.max(await miniGames.solvedCount(kind), played[kind]);
  return games[turn % games.length] ?? "wires";
}

/** True at once if this content was already solved, or the player turned the games off. */
export async function earn(kind: MiniGameKind, bytes: Uint8Array): Promise<boolean> {
  if (!usePreferences.getState().hasMiniGames || (await miniGames.isSolved(kind, bytes)))
    return true;
  const game = await choose(kind);
  // One at a time: a second request while a game is open gives up the first.
  useMiniGame.getState().request?.finish(false);
  const isWon = await new Promise<boolean>((resolve) => {
    const finish = (result: boolean) => {
      useMiniGame.setState({ request: null });
      resolve(result);
    };
    useMiniGame.setState({ request: { id: crypto.randomUUID(), game, finish } });
  });
  if (!isWon) return false;
  played[kind] = Math.max(await miniGames.solvedCount(kind), played[kind]) + 1;
  await miniGames.solve(kind, bytes);
  return true;
}
