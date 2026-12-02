// A small seeded random number generator (mulberry32): the same seed gives the
// same track decorations and rival behaviour, which is what makes the
// screenshot scenes repeatable.
export function createRandom(seed) {
  let a = seed | 0;
  return function random() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick(random, array) {
  return array[Math.floor(random() * array.length)];
}

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Smooth ease-in-out for curve and hill transitions between track sections.
export function easeInOut(a, b, t) {
  const e = t * t * (3 - 2 * t);
  return a + (b - a) * e;
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.--';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const hundredths = Math.floor((rest - whole) * 100);
  const pad = (n) => (n < 10 ? `0${n}` : `${n}`);
  return `${minutes}:${pad(whole)}.${pad(hundredths)}`;
}
