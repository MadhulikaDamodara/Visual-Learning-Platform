/**
 * Binary view (DSA batch 3f). state = {
 *   rows: [{ label, bits: (0|1)[] (most significant first), value?, marks?: { [bitPosition]: mark } }],
 *   width: number of bits, note?, lists?
 * } Bit positions are counted from the right (bit 0 = least significant).
 */
export default function BitsView({ state }) {
  const { rows = [], width = 8, note, lists = [] } = state;
  return (
    <div className="array-view bits-view">
      {rows.map((row) => (
        <div key={row.label} className="bits-row">
          <span className="extra-label">{row.label}</span>
          <div className="array-row cells small" role="list" aria-label={`${row.label}: ${row.bits.join('')}${row.value !== undefined ? ` = ${row.value}` : ''}`}>
            {row.bits.map((b, i) => {
              const pos = width - 1 - i;
              const mark = row.marks?.[pos];
              return (
                <div key={pos} role="listitem" className={`cell${mark ? ` mark-${mark}` : ''}`} aria-label={`bit ${pos}: ${b}${mark ? `, ${mark}` : ''}`}>
                  <div className="box"><span>{b}</span></div>
                  <div className="idx">{pos}</div>
                </div>
              );
            })}
          </div>
          {row.value !== undefined && <span className="bits-value">= {row.value}</span>}
        </div>
      ))}
      {lists.length > 0 && <div className="struct-row">{lists.map((l) => <div key={l.label} className="list-block"><div className="slot-label">{l.label}</div><div className="list-chips">{l.items.map((x, k) => <span key={k} className="chip">{x}</span>)}</div></div>)}</div>}
      {note && <p className="view-note">{note}</p>}
    </div>
  );
}
