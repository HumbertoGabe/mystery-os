export { playMiss as miss, playTick as tick } from "../sound/effects.ts";

export type GameProps = { isWon: boolean; onWin: () => void };
