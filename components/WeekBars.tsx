const weekName = (ago: number) => (ago === 0 ? 'Last 7 days' : ago === 1 ? 'The week before' : `${ago} weeks ago`);

/** Score and number of questions for each recent week. */
export default function WeekBars({ weeks }: { weeks: { ago: number; n: number; pct: number }[] }) {
  return (
    <div className="bars">
      {weeks.map((w) => (
        <div key={w.ago} className="bar">
          <div className="lab">{weekName(w.ago)} <span>{w.pct}% from {w.n} question{w.n > 1 ? 's' : ''}</span></div>
          <div className="tr" aria-hidden><div className="fi" style={{ width: `${w.pct}%`, background: 'var(--brand)' }} /></div>
        </div>
      ))}
      {!weeks.length && <p>No questions answered in the last six weeks.</p>}
    </div>
  );
}
