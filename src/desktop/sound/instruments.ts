import type { Instrument, TrackNote } from "./soundtrack.ts";

const hertz = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);

let hiss: AudioBuffer | undefined;

/** Half a second of white noise, for whatever is struck, brushed or torn. */
export function noiseBuffer(context: BaseAudioContext): AudioBuffer {
  if (hiss?.sampleRate === context.sampleRate) return hiss;
  hiss = context.createBuffer(1, context.sampleRate / 2, context.sampleRate);
  const samples = hiss.getChannelData(0);
  for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;
  return hiss;
}

/** A room for the instruments: noise that dies away, different in each ear. */
export function createHall(context: BaseAudioContext, seconds = 2.4): ConvolverNode {
  const length = Math.round(context.sampleRate * seconds);
  const echo = context.createBuffer(2, length, context.sampleRate);
  for (const channel of [0, 1]) {
    const samples = echo.getChannelData(channel);
    let last = 0;
    for (let index = 0; index < length; index++) {
      // Duller as it dies, like a room with curtains and books.
      last += (Math.random() * 2 - 1 - last) * (0.5 - (0.38 * index) / length);
      samples[index] = last * (1 - index / length) ** 3;
    }
  }
  const hall = context.createConvolver();
  hall.buffer = echo;
  return hall;
}

type Strike = {
  context: BaseAudioContext;
  output: AudioNode;
  note: TrackNote;
  at: number;
};

function envelope({ context, output, note, at }: Strike, attack: number): GainNode {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(note.volume, at + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + note.seconds);
  gain.connect(output);
  return gain;
}

function tone(
  { context, note, at }: Strike,
  output: AudioNode,
  type: OscillatorType,
  ratio: number,
  level: number,
): OscillatorNode {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = hertz(note.pitch) * ratio;
  gain.gain.value = level;
  oscillator.connect(gain).connect(output);
  oscillator.start(at);
  oscillator.stop(at + note.seconds + 0.05);
  return oscillator;
}

const players: Record<Instrument, (strike: Strike) => void> = {
  /** An electric piano: one wave bends another, less and less, so it starts bright and turns warm. */
  keys: (strike) => {
    const { context, note, at } = strike;
    const output = envelope(strike, 0.006);
    const body = tone(strike, output, "sine", 1, 1);
    const bend = context.createGain();
    const depth = hertz(note.pitch) * 1.4 * (note.volume / 0.075);
    bend.gain.setValueAtTime(depth, at);
    bend.gain.exponentialRampToValueAtTime(depth * 0.12, at + 0.9);
    const shaper = context.createOscillator();
    shaper.frequency.value = hertz(note.pitch);
    shaper.connect(bend).connect(body.frequency);
    shaper.start(at);
    shaper.stop(at + note.seconds + 0.05);
  },

  bass: (strike) => {
    const { context, note, at } = strike;
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    // The finger leaves the string, and the brightness goes with it.
    filter.frequency.setValueAtTime(900, at);
    filter.frequency.exponentialRampToValueAtTime(220, at + 0.25);
    filter.connect(envelope(strike, 0.012));
    tone(strike, filter, "triangle", 1, 0.9);
    // Small speakers cannot play the lowest notes, but the ear finds them by this one.
    tone({ ...strike, note: { ...note, seconds: note.seconds * 0.6 } }, filter, "triangle", 2, 0.35);
  },

  vibes: (strike) => {
    const { context, note, at } = strike;
    const output = envelope(strike, 0.004);
    const shiver = context.createGain();
    shiver.gain.value = 0.8;
    const motor = context.createOscillator();
    const depth = context.createGain();
    motor.frequency.value = 4.6;
    depth.gain.value = 0.2;
    motor.connect(depth).connect(shiver.gain);
    motor.start(at);
    motor.stop(at + note.seconds + 0.05);
    shiver.connect(output);
    tone(strike, shiver, "sine", 1, 0.85);
    tone(strike, shiver, "sine", 4, 0.1);
  },

  strings: (strike) => {
    const { context, output, note, at } = strike;
    const end = at + note.seconds;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(note.volume, at + note.seconds * 0.3);
    gain.gain.setValueAtTime(note.volume, at + note.seconds * 0.7);
    gain.gain.linearRampToValueAtTime(0, end);
    const filter = context.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    filter.connect(gain).connect(output);
    for (const ratio of [0.997, 1, 1.004]) tone(strike, filter, "sawtooth", ratio, 0.4);
  },

  brush: (strike) => {
    const { context, note, at } = strike;
    const source = context.createBufferSource();
    source.buffer = noiseBuffer(context);
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 4200;
    filter.Q.value = 0.6;
    source.connect(filter).connect(envelope(strike, 0.05));
    source.start(at, 0, note.seconds);
  },
};

export function playInstrument(
  context: BaseAudioContext,
  output: AudioNode,
  note: TrackNote,
  start: number,
): void {
  players[note.voice]({ context, output, note, at: start + note.at });
}
