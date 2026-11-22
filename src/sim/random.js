/**
 * Deterministic randomness for the simulator. Every value is a pure function of its
 * integer inputs, so a household's reading for a given calendar day and hour is the
 * same on every page, every reload and every device.
 */

/** 32-bit integer hash of any number of integers (xorshift-multiply mix). */
export function hashInts(...ints) {
  let h = 0x9e3779b9
  for (const n of ints) {
    h ^= Math.imul((n | 0) ^ 0x85ebca6b, 0xc2b2ae35)
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
    h = Math.imul(h ^ (h >>> 12), 0x297a2d39)
    h ^= h >>> 15
  }
  return h >>> 0
}

/** Uniform [0, 1) from integer inputs. */
export function rand(...ints) {
  return hashInts(...ints) / 4294967296
}

/** Standard normal from integer inputs (Box–Muller over two hashed uniforms). */
export function gauss(...ints) {
  const u = Math.max(rand(...ints, 1), 1e-9)
  const v = rand(...ints, 2)
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

/** Seeded PRNG stream (mulberry32) for code that needs many draws, e.g. k-means init. */
export function mulberry32(seed) {
  let a = seed >>> 0
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
