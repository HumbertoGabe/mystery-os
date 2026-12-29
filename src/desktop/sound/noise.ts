/**
 * Noise that can repeat without a seam: what comes after the end is mixed into the start.
 * `darkness` goes from 0, a hiss, to almost 1, a rumble. The loudest sample is 1 or -1.
 */
export function loopingNoise(
  length: number,
  darkness: number,
  random: () => number = Math.random,
): Float32Array<ArrayBuffer> {
  const overlap = Math.min(4096, Math.floor(length / 2));
  const long = new Float32Array(length + overlap);
  let last = 0;
  for (let index = 0; index < long.length; index++) {
    last = darkness * last + (1 - darkness) * (random() * 2 - 1);
    long[index] = last;
  }
  const loop = long.slice(0, length);
  for (let index = 0; index < overlap; index++) {
    const share = index / overlap;
    loop[index] =
      (long[index] ?? 0) * Math.sqrt(share) + (long[length + index] ?? 0) * Math.sqrt(1 - share);
  }
  let loudest = 0;
  for (const sample of loop) loudest = Math.max(loudest, Math.abs(sample));
  for (let index = 0; index < length; index++) loop[index] = (loop[index] ?? 0) / (loudest || 1);
  return loop;
}
