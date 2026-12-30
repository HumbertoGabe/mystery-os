import { createHall, playInstrument } from "./instruments.ts";
import { getMixer } from "./mixer.ts";
import { barSeconds, composeBar, type Mood } from "./soundtrack.ts";

/** Bars are written this long before they are heard, so that a busy page does not leave a hole. */
const AHEAD_SECONDS = 3;
const FADE_SECONDS = 2;
const LEVEL = 1.8;

/** It goes on from where it was, and not from the start each time the player comes back. */
let bar = 0;

/** Some of the sound goes through the hall, and the rest straight to the player. */
export function buildStage(context: BaseAudioContext, output: AudioNode): GainNode {
  const stage = context.createGain();
  // Over the rain, with both at the volumes that the game starts with.
  stage.gain.value = LEVEL;
  const wet = context.createGain();
  wet.gain.value = 0.55;
  stage.connect(output);
  stage.connect(createHall(context)).connect(wet).connect(output);
  return stage;
}

/** Plays until what it returns is called. Undefined while the browser does not allow sound. */
export function startSoundtrack(mood: Mood): (() => void) | undefined {
  const mixer = getMixer();
  if (!mixer) return undefined;
  const { context, soundtrack } = mixer;
  const curtain = context.createGain();
  curtain.gain.setValueAtTime(0, context.currentTime);
  curtain.gain.setTargetAtTime(1, context.currentTime, FADE_SECONDS / 3);
  curtain.connect(soundtrack);
  const stage = buildStage(context, curtain);

  let nextBarAt = context.currentTime + 1;
  const write = () => {
    // After the computer sleeps, what was missed is not played all at once.
    nextBarAt = Math.max(nextBarAt, context.currentTime);
    while (nextBarAt < context.currentTime + AHEAD_SECONDS) {
      for (const note of composeBar(mood, bar)) playInstrument(context, stage, note, nextBarAt);
      nextBarAt += barSeconds(mood);
      bar += 1;
    }
  };
  write();
  const timer = setInterval(write, 1000);

  return () => {
    clearInterval(timer);
    const now = context.currentTime;
    curtain.gain.cancelScheduledValues(now);
    curtain.gain.setTargetAtTime(0, now, FADE_SECONDS / 6);
    setTimeout(() => {
      curtain.disconnect();
    }, FADE_SECONDS * 1000);
  };
}
