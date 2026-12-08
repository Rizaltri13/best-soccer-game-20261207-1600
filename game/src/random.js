// A small deterministic random source, so a staged screenshot renders the
// same crowd, the same bounce and the same confetti every time it is taken.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Integer in [min, max] from a random function. */
export function intBetween(rnd, min, max) {
  return min + Math.floor(rnd() * (max - min + 1));
}

/** Pick one element of an array from a random function. */
export function pick(rnd, list) {
  return list[Math.floor(rnd() * list.length)];
}

/** Clamp a number into [min, max]. */
export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/** Linear interpolation between a and b. */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
