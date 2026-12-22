/**
 * Exports every code listing (markers stripped) to .listings/ so that
 * scripts/verify_listings.py can compile and run them with real compilers.
 * Run through: npm run verify:listings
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
      // For the fill-in-the-line bank (AU-09): which lines carry a code marker.
      if (lang === 'python' && name.startsWith('legacy__') === false) {
        const parsed = parseMarkedCode(src);
        const marked = Object.entries(parsed.lineMap).flatMap(([key, nums]) => nums.map((n) => ({ index: n - 1, key })));
        writeFileSync(join(dir, 'lines.json'), JSON.stringify({ lesson: name.replace('__', '/'), lines: parsed.lines, marked }));
      }
    }
  }
});
