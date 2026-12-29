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

const LOOP_SECONDS = 11;
const FADE_SECONDS = 2.5;

export function buildRoom(
  context: BaseAudioContext,
  output: AudioNode,
  theme: Preferences["theme"],
): AudioScheduledSourceNode[] {
  return rooms[theme].flatMap(({ darkness, filter: type, frequency, volume, swell }) => {
    const source = context.createBufferSource();
    const length = Math.round(LOOP_SECONDS * context.sampleRate);
    const buffer = context.createBuffer(2, length, context.sampleRate);
    for (const side of [0, 1]) buffer.copyToChannel(loopingNoise(length, darkness), side);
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
