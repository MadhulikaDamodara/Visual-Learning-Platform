/**
 * Array visualization (bars or cells).
 * state = {
 *   array: number[],
 *   display?: 'bars' | 'cells',
 *   marks?: { [index]: markType },          // colours: compare, swap, sorted, pivot, min, key, active, found, eliminated, window
 *   pointers?: { [name]: index | null },     // labels drawn under cells (i, j, lo, hi, mid …)
 *   range?: [lo, hi] | null,                 // active sub-array (dims everything else)
 *   rows?: [{ label, values: (number|null)[], marks?: {} }],  // extra rows: prefix sums, temp array …
 *   note?: string
 * }
 */
export default function ArrayView({ state }) {
  const { array = [], display = 'bars', marks = {}, pointers = {}, range = null, rows = [], note } = state;
  const nums = array.filter((v) => v !== null);
  const min = Math.min(0, ...nums);
  const max = Math.max(1, ...nums);
  const span = max - min || 1;

  const pointerAt = (i) => Object.entries(pointers).filter(([, p]) => p === i).map(([n]) => n);
  const outOfRange = (i) => range && (i < range[0] || i > range[1]);

  return (
    <div className="array-view">
      <div className={`array-row ${display}`} role="list" aria-label="Array">
        {array.map((val, i) => {
          const mark = marks[i];
          const ptrs = pointerAt(i);
          const h = 18 + ((val - min) / span) * 82;
          return (
            <div
              key={i}
              role="listitem"
              className={`cell${mark ? ` mark-${mark}` : ''}${outOfRange(i) ? ' is-dim' : ''}${val === null ? ' is-empty' : ''}`}
              aria-label={`index ${i}, ${val === null ? 'empty slot' : `value ${val}`}${mark ? `, ${mark}` : ''}${ptrs.length ? `, pointer ${ptrs.join(' ')}` : ''}`}
            >
              {display === 'bars'
                ? <div className="bar" style={{ height: `${h}%` }}><span>{val}</span></div>
                : <div className="box"><span>{val}</span></div>}
              <div className="idx">{i}</div>
              <div className="ptrs">{ptrs.map((p) => <span key={p} className="ptr">{p}</span>)}</div>
            </div>
          );
        })}
      </div>
      {rows.map((row) => (
        <div key={row.label} className="array-extra">
          <span className="extra-label">{row.label}</span>
          <div className="array-row cells small">
            {row.values.map((val, i) => (
              <div key={i} className={`cell${row.marks?.[i] ? ` mark-${row.marks[i]}` : ''}`}>
                <div className="box"><span>{val ?? ''}</span></div>
                <div className="idx">{i}</div>
              </div>
            ))}
          </div>
        </div>
      ))}
      {note && <p className="view-note">{note}</p>}
    </div>
  );
}
