/* Shared helpers for the DSA audit (reproducible randomness, result log). */
import { mkdirSync, writeFileSync } from 'node:fs';
import { seededRandom } from '../engine/inputs';

export const OUT = process.env.VLP_AUDIT_OUT || 'docs/17_EVIDENCE/dsa-audit';
mkdirSync(OUT, { recursive: true });
export const save = (name, data) => writeFileSync(`${OUT}/${name}`, typeof data === 'string' ? data : JSON.stringify(data, null, 1));

/** Run fn with Math.random replaced by a seeded generator (lesson `random()` helpers use Math.random). */
export function withSeed(seed, fn) {
  const real = Math.random;
  Math.random = seededRandom(seed);
  try { return fn(); } finally { Math.random = real; }
}
