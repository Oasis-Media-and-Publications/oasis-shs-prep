import type { QMeta } from '@/lib/meta';
import { weeklyFromDays } from '@/lib/study';
import WeekBars from '../WeekBars';

export type ReportData = {
  name: string; year: number | null; seen_at: string;
  latest: [id: string, share: number, weight: number][]; days: [number, number, number, number][];
  mocks: { title?: unknown; part?: unknown; score?: unknown; total?: unknown; at?: unknown }[];
};
/** A question's chapter, as [chapter id, title]. */
export type ChapterOf = Record<string, [string, string]>;
export const chapterOf = (meta: Record<string, QMeta>): ChapterOf => Object.fromEntries(Object.entries(meta).map(([id, m]) => [id, [m.chapter, m.chapterTitle]]));

/** One student's progress, as a parent or an admin sees it: totals only, never answers. */
export default function Report({ data, of }: { data: ReportData; of: ChapterOf }) {
  const by = new Map<string, { title: string; got: number; of: number; n: number }>();
  for (const [id, f, w] of data.latest) {
    if (!of[id]) continue;
    const [ch, title] = of[id], r = by.get(ch) ?? { title, got: 0, of: 0, n: 0 };
    r.got += f * w; r.of += w; r.n += 1;
    by.set(ch, r);
  }
  const chapters = [...by.values()].filter((c) => c.of).map((c) => ({ ...c, pct: Math.round((100 * c.got) / c.of) })).sort((a, b) => a.pct - b.pct);
  const mocks = (Array.isArray(data.mocks) ? data.mocks : []).filter((m) => m && Number(m.total) > 0).slice(0, 10);
  const day = (t: string | number) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <>
      <p>{data.year ? `Year ${data.year}. ` : ''}{data.latest.length} different question{data.latest.length === 1 ? '' : 's'} answered so far. Last active on {day(data.seen_at)}.</p>
      <h3>Practice each week</h3>
      <WeekBars weeks={weeklyFromDays(data.days, Date.now())} />
      <h3>Chapters, weakest first</h3>
      {chapters.length ? (
        <div className="bars">
          {chapters.map((c) => (
            <div key={c.title} className="bar">
              <div className="lab">{c.title} <span>{c.pct}% from {c.n} question{c.n > 1 ? 's' : ''}</span></div>
              <div className="tr" aria-hidden><div className="fi" style={{ width: `${c.pct}%`, background: c.pct < 50 ? 'var(--bad)' : c.pct < 75 ? 'var(--gold)' : 'var(--ok)' }} /></div>
            </div>
          ))}
        </div>
      ) : <p>No questions answered yet.</p>}
      <h3>Mock papers</h3>
      {mocks.length ? (
        <ul>{mocks.map((m, i) => <li key={i}>{day(Number(m.at) || 0)}: {String(m.title)}, {m.part === 'p1' ? 'Paper 1' : 'Paper 2 (marked by the student)'}, <b>{Number(m.score)} / {Number(m.total)}</b></li>)}</ul>
      ) : <p>No mock papers yet.</p>}
    </>
  );
}
