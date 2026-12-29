import { getMixer, setMusicOn } from "./mixer.ts";
import { frequencyOf, lengthOf, pieces, type PieceName, type ScoreNote } from "./score.ts";

/** Time for the echo to die. */
const TAIL_SECONDS = 2;

function playNote(context: BaseAudioContext, output: AudioNode, note: ScoreNote, at: number): void {
  const { pitch, seconds, voice, volume } = note;
  const end = at + seconds;
  const gain = context.createGain();
  gain.gain.setValueAtTime(0, at);
  if (voice === "pad") {
    gain.gain.linearRampToValueAtTime(volume, at + seconds * 0.35);
    gain.gain.setValueAtTime(volume, at + seconds * 0.6);
    gain.gain.linearRampToValueAtTime(0, end);
  } else {
    gain.gain.linearRampToValueAtTime(volume, at + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
  }
  gain.connect(output);
  const partials: [type: OscillatorType, ratio: number, share: number][] =
    voice === "pad"
      ? [
          ["triangle", 0.998, 0.6],
          ["triangle", 1.002, 0.6],
        ]
      : [
          ["sine", 1, 0.8],
          ["sine", 2, 0.15],
          ["sine", 3, 0.05],
        ];
  for (const [type, ratio, share] of partials) {
    const oscillator = context.createOscillator();
    const level = context.createGain();
    oscillator.type = type;
    oscillator.frequency.value = frequencyOf(pitch) * ratio;
    level.gain.value = share;
    oscillator.connect(level).connect(gain);
    oscillator.start(at);
    oscillator.stop(end);
  }
}

/** Returns when it ends, in the time of the context. */
export function schedulePiece(
  context: BaseAudioContext,
  output: AudioNode,
  name: PieceName,
  at: number,
): number {
  const warm = context.createBiquadFilter();
  warm.type = "lowpass";
  warm.frequency.value = 2400;
  const echo = context.createDelay(1);
  const repeat = context.createGain();
  echo.delayTime.value = 0.37;
  repeat.gain.value = 0.32;
  warm.connect(output);
  warm.connect(echo);
  echo.connect(repeat).connect(echo);
  repeat.connect(output);
  for (const note of pieces[name]) playNote(context, warm, note, at + note.at);
  return at + lengthOf(pieces[name]) + TAIL_SECONDS;
}

let playing: { output: GainNode; endsAt: number } | undefined;
let timer: ReturnType<typeof setTimeout> | undefined;

/** One piece at a time. It takes the place of the one before, or waits for it with `isNext`. */
export function playMusic(name: PieceName, { isNext = false } = {}): void {
  const mixer = getMixer();
  if (!mixer) return;
  const { context, inputs } = mixer;
  const now = context.currentTime;
  const isBusy = playing !== undefined && playing.endsAt > now;
  const start = isNext && isBusy && playing ? playing.endsAt - TAIL_SECONDS : now + 0.05;
  if (!isNext && playing) {
    playing.output.gain.setTargetAtTime(0, now, 0.15);
    const old = playing.output;
    setTimeout(() => {
      old.disconnect();
    }, 1500);
  }
  const output = context.createGain();
  output.connect(inputs.music);
  const endsAt = schedulePiece(context, output, name, start);
  playing = { output, endsAt };
  setMusicOn(true);
  clearTimeout(timer);
  timer = setTimeout(
    () => {
      setMusicOn(false);
    },
    (endsAt - now) * 1000,
  );
}
