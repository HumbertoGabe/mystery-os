import { playMiss, playTick } from "../chime.ts";
import { usePreferences } from "../preferences.ts";

export type GameProps = { isWon: boolean; onWin: () => void };

const hasSound = () => usePreferences.getState().hasSound;

export const tick = () => {
  if (hasSound()) playTick();
};
export const miss = () => {
  if (hasSound()) playMiss();
};
