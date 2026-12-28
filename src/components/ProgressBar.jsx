/** Accessible progress bar (role="progressbar" with values, not just a coloured div). */
export default function ProgressBar({ value, max, label }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value}>
      <div className="progress-bar" style={{ width: `${pct}%` }} />
    </div>
  );
}
