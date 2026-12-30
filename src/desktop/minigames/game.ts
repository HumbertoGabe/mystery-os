import { playEffect } from "../sound/effects.ts";

export const tick = () => {
  playEffect("tick");
};
export const miss = () => {
  playEffect("miss");
};

export type GameProps = { isWon: boolean; onWin: () => void };
