import type { Preferences } from "../../services/settings/preferences.ts";
import { getMixer } from "./mixer.ts";
import { loopingNoise } from "./noise.ts";

type Layer = {
  darkness: number;
  filter: BiquadFilterType;
  frequency: number;
  volume: number;
  /** How often it swells, in times a second, and by how much. */
  swell: [speed: number, depth: number];
};

/** What the window of the room shows: rain at night, a breeze in the morning. */
const rooms: Record<Preferences["theme"], Layer[]> = {
  night: [
    { darkness: 0.35, filter: "bandpass", frequency: 2200, volume: 0.13, swell: [0.05, 0.03] },
    { darkness: 0.985, filter: "lowpass", frequency: 240, volume: 0.22, swell: [0.03, 0.08] },
  ],
  morning: [
    { darkness: 0.9, filter: "bandpass", frequency: 480, volume: 0.16, swell: [0.07, 0.09] },
    { darkness: 0.985, filter: "lowpass", frequency: 160, volume: 0.16, swell: [0.04, 0.05] },
  ],
};

const LOOP_SECONDS = 7;
/** Enough for what the filters let through, and cheap to make while the player is clicking. */
const NOISE_RATE = 16_000;
/** The right ear hears the same noise from another point, which is as wide as two noises. */
const RIGHT_AHEAD = 0.43;
const FADE_SECONDS = 2.5;

const noises = new Map<number, Float32Array<ArrayBuffer>>();

/** Made once for each darkness, since it takes a moment. */
function noiseOf(darkness: number): Float32Array<ArrayBuffer> {
  const known = noises.get(darkness);
  if (known) return known;
  const noise = loopingNoise(LOOP_SECONDS * NOISE_RATE, darkness);
  noises.set(darkness, noise);
  return noise;
}

export function buildRoom(
  context: BaseAudioContext,
  output: AudioNode,
  theme: Preferences["theme"],
): AudioScheduledSourceNode[] {
  return rooms[theme].flatMap(({ darkness, filter: type, frequency, volume, swell }) => {
    const source = context.createBufferSource();
    const noise = noiseOf(darkness);
    const buffer = context.createBuffer(2, noise.length, NOISE_RATE);
    buffer.copyToChannel(noise, 0);
    const middle = Math.round(noise.length * RIGHT_AHEAD);
    buffer.copyToChannel(noise.subarray(middle), 1);
    buffer.copyToChannel(noise.subarray(0, middle), 1, noise.length - middle);
    source.buffer = buffer;
    source.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = 0.5;
    const gain = context.createGain();
    gain.gain.value = volume;
    const wave = context.createOscillator();
    const depth = context.createGain();
    wave.frequency.value = swell[0];
    depth.gain.value = swell[1];
    wave.connect(depth).connect(gain.gain);
    source.connect(filter).connect(gain).connect(output);
    source.start();
    wave.start();
    return [source, wave];
  });
}

/** Plays until what it returns is called. Undefined while the browser does not allow sound. */
export function startAmbience(theme: Preferences["theme"]): (() => void) | undefined {
  const mixer = getMixer();
  if (!mixer) return undefined;
  const { context, inputs } = mixer;
  const room = context.createGain();
  room.gain.setValueAtTime(0, context.currentTime);
  room.gain.setTargetAtTime(1, context.currentTime, FADE_SECONDS / 3);
  room.connect(inputs.ambience);
  const sources = buildRoom(context, room, theme);
  return () => {
    const now = context.currentTime;
    room.gain.cancelScheduledValues(now);
    room.gain.setTargetAtTime(0, now, FADE_SECONDS / 6);
    for (const source of sources) source.stop(now + FADE_SECONDS);
  };
}
