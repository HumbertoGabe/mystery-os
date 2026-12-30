import { usePreferences } from "../preferences.ts";
import type { Preferences } from "../../services/settings/preferences.ts";
import { levelOf, type Channel } from "./levels.ts";

type Mixer = {
  context: AudioContext;
  /** Where each kind of sound goes in. The volume of the player comes after it. */
  inputs: Record<Channel, GainNode>;
  /** The music under the investigation. It has the volume of the music, and stops for the pieces. */
  soundtrack: GainNode;
};

const channels: Channel[] = ["ambience", "effects", "music"];
/** Under the music the room is still there, only lower. */
const UNDER_MUSIC = 0.35;

let mixer: Mixer | undefined;
/** Evidence that is being listened to. */
let listeners = 0;
let isMusicOn = false;

/** Slow enough to be a fade and never a click. */
function fade({ gain }: GainNode, value: number, seconds = 0.4): void {
  const currentTime = mixer?.context.currentTime ?? 0;
  gain.cancelScheduledValues(currentTime);
  gain.setTargetAtTime(value, currentTime, seconds / 3);
}

function create(): Mixer {
  const context = new AudioContext();
  const inputs = {} as Record<Channel, GainNode>;
  const outputs = {} as Record<Channel, GainNode>;
  for (const channel of channels) {
    inputs[channel] = context.createGain();
    outputs[channel] = context.createGain();
    outputs[channel].gain.value = levelOf(usePreferences.getState(), channel);
    inputs[channel].connect(outputs[channel]).connect(context.destination);
  }
  const soundtrack = context.createGain();
  soundtrack.connect(outputs.music);
  usePreferences.subscribe((now: Preferences) => {
    for (const channel of channels) fade(outputs[channel], levelOf(now, channel), 0.15);
  });
  return { context, inputs, soundtrack };
}

/**
 * Opening the sound device can stop the page for a moment, so it is done while nothing happens and
 * not inside the first click. It stays suspended until then.
 */
export function prepareMixer(): void {
  requestIdleCallback(() => {
    try {
      mixer ??= create();
    } catch {
      // Without a sound device the game is silent.
    }
  });
}

/** Undefined until the player touches the page, which is when browsers allow sound, or without sound. */
export function getMixer(): Mixer | undefined {
  if (!navigator.userActivation.hasBeenActive) return undefined;
  try {
    mixer ??= create();
    // The browser stops it when the computer sleeps. A refusal only means silence.
    if (mixer.context.state !== "running") mixer.context.resume().catch(() => undefined);
    return mixer;
  } catch {
    return undefined;
  }
}

function balance(): void {
  if (!mixer) return;
  const { ambience, music } = mixer.inputs;
  fade(mixer.soundtrack, listeners > 0 || isMusicOn ? 0 : 1, 0.8);
  fade(ambience, listeners > 0 ? 0 : isMusicOn ? UNDER_MUSIC : 1, 0.8);
  fade(music, listeners > 0 ? 0 : 1);
}

export function setMusicOn(isOn: boolean): void {
  isMusicOn = isOn;
  balance();
}

/** Silences the room while a sound of the case plays. Call what it returns when that ends. */
export function listenToEvidence(): () => void {
  listeners += 1;
  balance();
  let isOver = false;
  return () => {
    if (isOver) return;
    isOver = true;
    listeners -= 1;
    balance();
  };
}
