import type { Preferences } from "../../services/settings/preferences.ts";
import { noiseBuffer } from "./instruments.ts";
import { getMixer } from "./mixer.ts";

type Moment = {
  /** Between one and the next, in seconds. */
  wait: [least: number, most: number];
  play: (context: BaseAudioContext, output: AudioNode, at: number) => void;
};

function rumble(context: BaseAudioContext, output: AudioNode, at: number): void {
  const seconds = 5 + Math.random() * 3;
  const source = context.createBufferSource();
  source.buffer = noiseBuffer(context);
  source.loop = true;
  // Slower noise is deeper, and half a second of it no longer sounds like a loop.
  source.playbackRate.value = 0.13;
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(260, at);
  filter.frequency.exponentialRampToValueAtTime(70, at + seconds);
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, at);
  // It arrives, falls back and rolls again.
  gain.gain.linearRampToValueAtTime(0.5, at + 0.5);
  gain.gain.linearRampToValueAtTime(0.2, at + 1.2);
  gain.gain.linearRampToValueAtTime(0.38, at + 2);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
  source.connect(filter).connect(gain).connect(output);
  source.start(at);
  source.stop(at + seconds);
}

function purr(context: BaseAudioContext, output: AudioNode, at: number): void {
  const gain = context.createGain();
  gain.gain.value = 0;
  // In and out, with a small silence between the breaths.
  for (let breath = 0; breath < 4; breath++) {
    const start = at + breath * 1.5;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(breath % 2 === 0 ? 0.13 : 0.09, start + 0.3);
    gain.gain.setValueAtTime(breath % 2 === 0 ? 0.13 : 0.09, start + 1);
    gain.gain.linearRampToValueAtTime(0, start + 1.4);
  }
  const filter = context.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 320;
  const throat = context.createOscillator();
  throat.type = "sawtooth";
  throat.frequency.value = 26;
  throat.connect(filter).connect(gain).connect(output);
  throat.start(at);
  throat.stop(at + 6);
}

function drops(context: BaseAudioContext, output: AudioNode, at: number): void {
  const count = 2 + Math.floor(Math.random() * 4);
  for (let index = 0; index < count; index++) {
    const start = at + index * (0.12 + Math.random() * 0.3);
    const drop = context.createOscillator();
    const gain = context.createGain();
    const pitch = 900 + Math.random() * 900;
    drop.frequency.setValueAtTime(pitch, start);
    drop.frequency.exponentialRampToValueAtTime(pitch * 0.6, start + 0.05);
    gain.gain.setValueAtTime(0.05, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.07);
    drop.connect(gain).connect(output);
    drop.start(start);
    drop.stop(start + 0.08);
  }
}

function birds(context: BaseAudioContext, output: AudioNode, at: number): void {
  const pitch = 2600 + Math.random() * 1400;
  const count = 2 + Math.floor(Math.random() * 4);
  for (let index = 0; index < count; index++) {
    const start = at + index * 0.17;
    const bird = context.createOscillator();
    const gain = context.createGain();
    bird.frequency.setValueAtTime(pitch, start);
    bird.frequency.linearRampToValueAtTime(pitch * 1.25, start + 0.05);
    bird.frequency.linearRampToValueAtTime(pitch * 0.9, start + 0.12);
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(0.035, start + 0.03);
    gain.gain.linearRampToValueAtTime(0, start + 0.13);
    bird.connect(gain).connect(output);
    bird.start(start);
    bird.stop(start + 0.14);
  }
}

/** What the drawing of the room shows, heard now and then, by chance and never because of the case. */
export const momentsOf: Record<Preferences["theme"], Moment[]> = {
  night: [
    { wait: [45, 130], play: rumble },
    { wait: [90, 240], play: purr },
    { wait: [6, 22], play: drops },
  ],
  morning: [
    { wait: [7, 26], play: birds },
    { wait: [90, 240], play: purr },
  ],
};

export function startMoments(theme: Preferences["theme"]): (() => void) | undefined {
  const mixer = getMixer();
  if (!mixer) return undefined;
  const { context, inputs } = mixer;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const plan = ({ wait: [least, most], play }: Moment) => {
    const timer = setTimeout(
      () => {
        timers.delete(timer);
        play(context, inputs.ambience, context.currentTime);
        plan({ wait: [least, most], play });
      },
      (least + Math.random() * (most - least)) * 1000,
    );
    timers.add(timer);
  };
  momentsOf[theme].forEach(plan);
  return () => {
    timers.forEach(clearTimeout);
  };
}
