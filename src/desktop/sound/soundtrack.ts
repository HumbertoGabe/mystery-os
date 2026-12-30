/**
 * The music under an investigation, written bar by bar as it plays. It knows the time of the day in
 * the room and nothing about the case, since the music must not say how the player is doing.
 */
export type Mood = "night" | "morning";
export type Instrument = "keys" | "bass" | "vibes" | "strings" | "brush";
export type TrackNote = {
  /** As in MIDI, where 60 is the middle C. */
  pitch: number;
  /** Seconds from the start of the bar. */
  at: number;
  seconds: number;
  volume: number;
  voice: Instrument;
};

export const SECTION_BARS = 8;
const BEATS = 4;
const beatSeconds: Record<Mood, number> = { night: 60 / 63, morning: 60 / 74 };

export const barSeconds = (mood: Mood) => BEATS * beatSeconds[mood];

/** `bass` is the lowest note, and `tones` are for the right hand. */
type Chord = { bass: number; tones: number[] };

const chord = (bass: number, ...tones: number[]): Chord => ({ bass, tones });

/** Four bars each, played twice in a section. */
const progressions: Record<Mood, Chord[][]> = {
  night: [
    // Dm9, Gm9, Bbmaj7, A7 with a flat ninth
    [chord(38, 60, 64, 65, 69), chord(43, 58, 62, 65, 69), chord(34, 57, 62, 65, 69), chord(33, 58, 61, 64, 67)],
    // Dm9, Bbmaj7, Fmaj9, C6
    [chord(38, 57, 60, 64, 65), chord(34, 57, 62, 65, 69), chord(41, 57, 60, 64, 67), chord(36, 57, 62, 64, 67)],
    // Gm9, Am7, Bbmaj7, Dm9
    [chord(43, 58, 62, 65, 69), chord(45, 55, 60, 64, 67), chord(46, 57, 62, 65, 69), chord(38, 60, 64, 65, 69)],
  ],
  morning: [
    // Fmaj9, Dm9, Bbmaj7, C9sus
    [chord(41, 57, 60, 64, 67), chord(38, 57, 60, 64, 65), chord(34, 57, 62, 65, 69), chord(36, 58, 62, 65, 67)],
    // Am7, Dm9, Gm9, C9sus
    [chord(45, 55, 60, 64, 67), chord(38, 60, 64, 65, 69), chord(43, 58, 62, 65, 69), chord(36, 58, 62, 65, 67)],
  ],
};

/** One for each section. The empty one lets the room be heard, so that the music does not tire. */
const arrangements: Instrument[][] = [
  ["strings", "keys"],
  ["strings", "keys", "bass"],
  ["keys", "bass", "brush", "vibes"],
  ["keys", "bass", "brush"],
  ["strings", "vibes"],
  [],
];

const sectionOf = (bar: number) => Math.floor(bar / SECTION_BARS);

export const layersAt = (bar: number): Instrument[] =>
  arrangements[sectionOf(bar) % arrangements.length] ?? [];

function chordAt(mood: Mood, bar: number): Chord {
  const choices = progressions[mood];
  const progression = choices[sectionOf(bar) % choices.length] ?? [];
  return progression[bar % progression.length] ?? chord(38, 57, 62, 65);
}

type Part = (bar: { mood: Mood; harmony: Chord; next: Chord; random: () => number }) => TrackNote[];

/** Nobody plays exactly on time or always as loud. */
const human = (random: () => number, amount: number) => 1 + (random() - 0.5) * amount;

const parts: Record<Instrument, Part> = {
  strings: ({ mood, harmony, random }) =>
    harmony.tones.slice(0, 3).map((pitch) => ({
      pitch,
      at: 0,
      seconds: barSeconds(mood) * 1.25,
      volume: 0.045 * human(random, 0.2),
      voice: "strings",
    })),

  keys: ({ mood, harmony, random }) => {
    const beat = beatSeconds[mood];
    const strike = (at: number, seconds: number, volume: number, tones: number[]): TrackNote[] =>
      tones.map((pitch, index) => ({
        pitch,
        // The hand rolls the chord a little.
        at: at + index * (0.018 + random() * 0.014),
        seconds,
        volume: volume * human(random, 0.35),
        voice: "keys",
      }));
    const first = strike(0, beat * 3.6, 0.075, harmony.tones);
    if (random() < 0.45) return first;
    const later = random() < 0.5 ? 1.66 : 2.66;
    return [...first, ...strike(beat * later, beat * 1.6, 0.045, harmony.tones.slice(1))];
  },

  bass: ({ mood, harmony, next, random }) => {
    const beat = beatSeconds[mood];
    const note = (pitch: number, at: number, length: number): TrackNote => ({
      pitch,
      at: at * beat,
      seconds: length * beat,
      volume: 0.15 * human(random, 0.2),
      voice: "bass",
    });
    const root = note(harmony.bass, 0, 1.9);
    const middle = note(random() < 0.6 ? harmony.bass : harmony.bass + 12, 2, 1.4);
    // Now and then it leads into the next chord.
    return random() < 0.35 ? [root, middle, note(next.bass, 3.66, 0.4)] : [root, middle];
  },

  brush: ({ mood, random }) => {
    const beat = beatSeconds[mood];
    const sweep = (at: number, volume: number): TrackNote => ({
      pitch: 0,
      at: at * beat,
      seconds: 0.28,
      volume: volume * human(random, 0.4),
      voice: "brush",
    });
    return [sweep(1, 0.05), sweep(3, 0.05), ...(random() < 0.6 ? [sweep(2.66, 0.022)] : [])];
  },

  vibes: ({ mood, harmony, random }) => {
    if (random() < 0.4) return [];
    const beat = beatSeconds[mood];
    const notes: TrackNote[] = [];
    let place = Math.floor(random() * harmony.tones.length);
    // A short phrase that walks over the notes of the chord.
    for (let at = random() < 0.5 ? 0.66 : 1; at < 3.7; at += random() < 0.5 ? 0.66 : 1) {
      const pitch = harmony.tones[place];
      if (pitch !== undefined && random() < 0.75) {
        notes.push({
          pitch: pitch + 12,
          at: at * beat,
          seconds: 2.6,
          volume: 0.06 * human(random, 0.4),
          voice: "vibes",
        });
      }
      const step = random() < 0.5 ? 1 : -1;
      place = Math.min(harmony.tones.length - 1, Math.max(0, place + step));
    }
    return notes;
  },
};

export function composeBar(mood: Mood, bar: number, random: () => number = Math.random): TrackNote[] {
  const harmony = chordAt(mood, bar);
  const next = chordAt(mood, bar + 1);
  return layersAt(bar).flatMap((layer) => parts[layer]({ mood, harmony, next, random }));
}
