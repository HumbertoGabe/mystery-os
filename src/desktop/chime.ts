let context: AudioContext | undefined;

type Note = { frequency: number; after: number; seconds: number; volume: number };

/** Made here so that no sound file is needed. */
function play(notes: Note[]): void {
  try {
    context ??= new AudioContext();
    const start = context.currentTime;
    for (const { frequency, after, seconds, volume } of notes) {
      const at = start + after;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(volume, at + Math.min(0.02, seconds / 4));
      gain.gain.exponentialRampToValueAtTime(0.0001, at + seconds);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(at);
      oscillator.stop(at + seconds);
    }
  } catch {
    // A browser without sound still shows the notice.
  }
}

/** Two soft notes. */
export function playChime(): void {
  play([
    { frequency: 659.25, after: 0, seconds: 0.5, volume: 0.08 },
    { frequency: 880, after: 0.14, seconds: 0.5, volume: 0.08 },
  ]);
}

/** Short sounds of the mini-games. */
export const playTick = () => {
  play([{ frequency: 420, after: 0, seconds: 0.05, volume: 0.035 }]);
};
export const playMiss = () => {
  play([{ frequency: 160, after: 0, seconds: 0.18, volume: 0.07 }]);
};
export const playWin = () => {
  play(
    [523.25, 659.25, 783.99, 1046.5].map((frequency, index) => ({
      frequency,
      after: index * 0.07,
      seconds: 0.35,
      volume: 0.06,
    })),
  );
};
