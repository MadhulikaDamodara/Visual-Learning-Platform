/**
 * Code ↔ step synchronisation.
 *
 * Code listings are written with a trailing marker comment on the lines that a
 * tracer step can point at:
 *
 *     if a[j] > a[j + 1]:        #@compare
 *     if (a[j] > a[j + 1]) {     //@compare
 *
 * `parseMarkedCode` strips the markers and returns a map from marker key to the
 * 1-based line numbers carrying it. A step with `line: 'compare'` therefore
 * highlights the right line in pseudocode, Python, C++ and Java at once.
 * One line may carry several keys: `//@swap,done`.
 */
const MARKER = /\s*(?:\/\/|#)\s*@([\w-]+(?:,[\w-]+)*)\s*$/;

export function parseMarkedCode(source = '') {
  const raw = source.replace(/\r\n/g, '\n').replace(/^\n+|\s+$/g, '').split('\n');
  const lineMap = {};
  const lines = raw.map((line, i) => {
    const m = line.match(MARKER);
    if (!m) return line;
    for (const key of m[1].split(',')) (lineMap[key] ??= []).push(i + 1);
    return line.replace(MARKER, '');
  });
  return { lines, lineMap, text: lines.join('\n') };
}

/** Parses every language of a lesson's `code` object once. */
export function parseCodeSet(code = {}) {
  const out = {};
  for (const [lang, src] of Object.entries(code)) out[lang] = parseMarkedCode(src);
  return out;
}

export const LANGUAGE_LABELS = {
  pseudo: 'Pseudocode',
  python: 'Python',
  cpp: 'C++',
  java: 'Java',
};
