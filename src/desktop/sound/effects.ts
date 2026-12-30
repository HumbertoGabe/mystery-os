import { noiseBuffer } from "./instruments.ts";
import { getMixer } from "./mixer.ts";

type Note = {
  frequency: number;
  /** Where the pitch slides to. */
  to?: number;
  type?: OscillatorType;
  after: number;
  seconds: number;
  volume: number;
};
/** Paper, air and the first instant of anything that is struck. */
type Burst = Omit<Note, "type">;
export type Effect = { notes?: Note[]; bursts?: Burst[] };

const tick = (after: number, frequency: number, volume: number): Burst => ({
  frequency,
  after,
  seconds: 0.03,
  volume,
});

/** Made here so that no sound file is needed. None of them depends on what the case holds. */
export const effects = {
  /** Two soft notes. The same for every notice, whatever it is about. */
  chime: {
    notes: [
      { frequency: 659.25, after: 0, seconds: 0.5, volume: 0.16 },
      { frequency: 880, after: 0.14, seconds: 0.5, volume: 0.16 },
    ],
  },
  /** Of the mini-games. */
  tick: { notes: [{ frequency: 420, after: 0, seconds: 0.05, volume: 0.07 }] },
  miss: { notes: [{ frequency: 160, after: 0, seconds: 0.18, volume: 0.14 }] },
  win: {
    notes: [523.25, 659.25, 783.99, 1046.5].map((frequency, index) => ({
      frequency,
      after: index * 0.07,
      seconds: 0.35,
      volume: 0.12,
    })),
  },
  /** A small wooden button. Heard all the time, so it is almost nothing. */
  press: {
    notes: [{ frequency: 310, to: 190, after: 0, seconds: 0.045, volume: 0.06 }],
    bursts: [tick(0, 2600, 0.05)],
  },
  /** A sheet that slides over the table, and back. */
  open: {
    notes: [{ frequency: 130, to: 95, after: 0.08, seconds: 0.12, volume: 0.1 }],
    bursts: [{ frequency: 900, to: 2800, after: 0, seconds: 0.17, volume: 0.13 }],
  },
  close: {
    bursts: [{ frequency: 2400, to: 700, after: 0, seconds: 0.15, volume: 0.11 }],
  },
  /** The stamp of the chain of custody. */
  stamp: {
    notes: [{ frequency: 150, to: 52, after: 0.02, seconds: 0.22, volume: 0.42 }],
    bursts: [
      { frequency: 1400, to: 400, after: 0.02, seconds: 0.08, volume: 0.3 },
      { frequency: 3200, after: 0.24, seconds: 0.09, volume: 0.05 },
    ],
  },
  /** A camera. */
  shutter: {
    bursts: [tick(0, 3400, 0.24), tick(0.075, 2300, 0.2), tick(0.12, 1500, 0.08)],
    notes: [{ frequency: 210, to: 120, after: 0, seconds: 0.05, volume: 0.1 }],
  },
  /** The bolts of the safe go back, and the door gives way. */
  unlock: {
    bursts: [tick(0, 1900, 0.24), tick(0.11, 1600, 0.24), tick(0.24, 1100, 0.3)],
    notes: [
      { frequency: 240, to: 150, after: 0.24, seconds: 0.14, volume: 0.24 },
      { frequency: 98, to: 74, after: 0.36, seconds: 0.6, volume: 0.2 },
      { frequency: 587.33, after: 0.42, seconds: 0.9, volume: 0.05 },
    ],
  },
  /** The handle does not turn. */
  locked: {
    bursts: [tick(0, 900, 0.22), tick(0.1, 800, 0.18)],
    notes: [
      { frequency: 140, to: 105, after: 0, seconds: 0.08, volume: 0.24 },
      { frequency: 130, to: 98, after: 0.1, seconds: 0.09, volume: 0.2 },
    ],
  },
  /** A pin in the cork, and a thread that is pulled tight. */
  pin: {
    bursts: [tick(0, 1700, 0.16)],
    notes: [{ frequency: 260, to: 140, after: 0, seconds: 0.07, volume: 0.18 }],
  },
  thread: {
    notes: [
      { frequency: 196, to: 220, type: "triangle", after: 0, seconds: 0.4, volume: 0.12 },
      { frequency: 440, after: 0.01, seconds: 0.25, volume: 0.04 },
    ],
  },
} satisfies Record<string, Effect>;

export type EffectName = keyof typeof effects;

function shape(context: BaseAudioContext, { seconds, volume }: Burst, at: number): GainNode {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(volume, at + Math.min(0.02, seconds / 4));
  gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  return gain;
}

function slide(param: AudioParam, { frequency, to, seconds }: Burst, at: number): void {
  param.setValueAtTime(frequency, at);
  if (to !== undefined) param.exponentialRampToValueAtTime(to, at + seconds);
}

export function renderEffect(
  context: BaseAudioContext,
  output: AudioNode,
  { notes = [], bursts = [] }: Effect,
  start: number,
): void {
  for (const note of notes) {
    const at = start + note.after;
    const oscillator = context.createOscillator();
    oscillator.type = note.type ?? "sine";
    slide(oscillator.frequency, note, at);
    oscillator.connect(shape(context, note, at)).connect(output);
    oscillator.start(at);
    oscillator.stop(at + note.seconds);
  }
  for (const burst of bursts) {
    const at = start + burst.after;
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(context);
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 0.9;
    slide(filter.frequency, burst, at);
    source.connect(filter).connect(shape(context, burst, at)).connect(output);
    source.start(at, Math.random() * 0.2, burst.seconds);
  }
}

export function playEffect(name: EffectName): void {
  const mixer = getMixer();
  if (mixer) renderEffect(mixer.context, mixer.inputs.effects, effects[name], mixer.context.currentTime);
}
