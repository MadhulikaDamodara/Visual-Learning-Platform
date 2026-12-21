/**
 * Exports every code listing (markers stripped) to .listings/ so that
 * scripts/verify_listings.py can compile and run them with real compilers.
 * Run through: python3 scripts/verify_listings.py
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'vitest';
import { LESSONS } from '../src/lessons';
import LEGACY_CONTENT from '../src/data/legacyContent';
import { parseMarkedCode } from '../src/engine/codeMarkers';

const OUT = join(process.cwd(), '.listings');

it('exports listings', () => {
  rmSync(OUT, { recursive: true, force: true });
  const sets = [
    ...LESSONS.map((l) => [`${l.topicId}__${l.subtopicId}`, l.code]),
    ...Object.entries(LEGACY_CONTENT).map(([k, c]) => [`legacy__${k.replace('/', '__')}`, c.codes || {}]),
  ];
  for (const [name, code] of sets) {
    for (const [lang, src] of Object.entries(code)) {
      if (lang === 'pseudo') continue;
      const dir = join(OUT, name, lang);
      mkdirSync(dir, { recursive: true });
      const text = parseMarkedCode(src).text + '\n';
      const javaClass = lang === 'java' ? (text.match(/public\s+class\s+(\w+)/)?.[1] ?? 'Main') : null;
      const file = lang === 'python' ? 'main.py' : lang === 'cpp' ? 'main.cpp' : `${javaClass}.java`;
      writeFileSync(join(dir, file), text);
    }
  }
});
