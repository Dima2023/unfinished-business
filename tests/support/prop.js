// Tiny seeded property-testing helper (no dependencies).

/** mulberry32: small, fast, deterministic 32-bit PRNG. */
export function createRng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    bool: (p = 0.5) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    seed,
  };
}

/**
 * Runs `property(value, rng)` for `runs` generated values. On failure the error names the
 * seed and run so the exact case can be replayed: forAll(name, gen, prop, { seed }).
 * Set PROP_SEED=123 to replay one seed; PROP_RUNS=2000 to run more cases.
 */
export function forAll(name, gen, property, { runs = Number(process.env.PROP_RUNS) || 300, seed = Number(process.env.PROP_SEED) || 20261031 } = {}) {
  for (let run = 0; run < runs; run++) {
    const rng = createRng((seed + run * 7919) >>> 0);
    const value = gen(rng);
    try {
      property(value, rng);
    } catch (err) {
      err.message = `Property "${name}" failed (seed=${seed}, run=${run}, case seed=${(seed + run * 7919) >>> 0})\nInput: ${safe(value)}\n${err.message}`;
      throw err;
    }
  }
}

function safe(v) {
  try { return JSON.stringify(v).slice(0, 600); } catch { return String(v); }
}
