// A tiny, fast, seedable PRNG (mulberry32). Seedable randomness makes maze
// generation reproducible, which is what lets the test suite assert on output.

/**
 * Create a deterministic pseudo-random generator from a 32-bit seed.
 * @param {number} seed
 * @returns {() => number} a function returning floats in [0, 1)
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a random integer in [0, n). */
export function randInt(rng, n) {
  return Math.floor(rng() * n);
}

/** Pick a random element from a non-empty array. */
export function pick(rng, arr) {
  return arr[randInt(rng, arr.length)];
}

/** In-place Fisher–Yates shuffle using the given rng. Returns the array. */
export function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}
