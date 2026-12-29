export type Voice = "pad" | "bell";
export type ScoreNote = {
  pitch: string;
  /** Both in seconds. */
  at: number;
  seconds: number;
  voice: Voice;
  volume: number;
};
export type PieceName = keyof typeof pieces;

const steps: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** Such as "A4", "Bb3" or "F#2". */
export function frequencyOf(pitch: string): number {
  const [, letter = "", accident, octave] = /^([A-G])([b#]?)(\d)$/.exec(pitch) ?? [];
  const step = steps[letter];
  if (step === undefined) throw new Error(`Not a note: ${pitch}`);
  const half = step + (accident === "#" ? 1 : accident === "b" ? -1 : 0);
  return 440 * 2 ** ((half - 9) / 12 + Number(octave) - 4);
}

const chord = (at: number, seconds: number, pitches: string): ScoreNote[] =>
  pitches.split(" ").map((pitch) => ({ pitch, at, seconds, voice: "pad", volume: 0.055 }) as const);

/** One note every `gap` seconds. A dash is a rest. */
const line = (at: number, gap: number, pitches: string): ScoreNote[] =>
  pitches
    .split(" ")
    .flatMap((pitch, index) =>
      pitch === "-"
        ? []
        : [{ pitch, at: at + index * gap, seconds: 2.4, voice: "bell", volume: 0.11 } as const],
    );

/**
 * The three moments with music. The same for every case, answer and ending: the music must not say
 * whether the player is right.
 */
export const pieces = {
  opening: [
    ...chord(0, 5, "D2 A2 D3 F3"),
    ...line(0.8, 0.55, "D4 A4 F4 E4 - C4 D4"),
    ...chord(4.6, 5, "Bb1 F2 D3 A3"),
    ...line(5.4, 0.55, "F4 A4 C5 A4 - G4 F4"),
    ...chord(9.2, 6, "G1 D2 Bb2 F3 A3"),
    ...line(10, 0.7, "E4 F4 A4 - D4"),
  ],
  submitted: [
    ...chord(0, 4, "D2 A2 E3"),
    { pitch: "D2", at: 0, seconds: 1.6, voice: "bell", volume: 0.2 },
    ...line(0.5, 0.4, "A3 D4 E4 A4"),
  ],
  ending: [
    ...chord(0, 6, "D2 A2 F3 C4"),
    ...line(1, 0.75, "A4 F4 E4 D4 - A3"),
    ...chord(5.6, 6, "Bb1 F2 D3 A3"),
    ...line(6.4, 0.75, "D4 F4 A4 G4 - F4"),
    ...chord(11.2, 6, "F2 C3 A3 E4"),
    ...line(12, 0.75, "C5 A4 G4 E4 - F4"),
    ...chord(16.8, 6, "G1 D2 Bb2 F3"),
    ...line(17.6, 0.75, "D5 Bb4 A4 F4 - E4"),
    ...chord(22.4, 8, "D2 A2 E3 A3"),
    ...line(23.2, 0.9, "D4 A4 E5"),
  ],
} satisfies Record<string, ScoreNote[]>;

export const lengthOf = (notes: ScoreNote[]) =>
  Math.max(...notes.map(({ at, seconds }) => at + seconds));
