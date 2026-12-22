'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { readSaved, useProgress, useSavedVersion } from '@/lib/store';
import { dayNo, finishedChapters, isoDay, itemKey, mockKey } from '@/lib/study';
import { PLAN_KEY, type SavedPlan } from './PlanView';
import type { Run } from './SetRunner';

type Row = { href: string; text: string; cta: string; plain?: boolean };

/** The home page's next steps: unfinished work first, then today's ten, this week's plan and the last chapter read. */
export default function ContinueCard({ titles }: { titles: Record<string, string> }) {
  const { log } = useProgress();
  const version = useSavedVersion();
  const [rows, setRows] = useState<Row[] | null>(null);
  useEffect(() => {
    const out: Row[] = [], today = dayNo(Date.now());
    const going = (key: string) => { const r = readSaved<Run>(key); return r?.stage === 'run' ? r : null; };
    const at = (r: Run) => `question ${r.i + 1} of ${r.ids.length}`;
    try {
      const mock = Object.keys(localStorage).find((k) => k.startsWith('qb-mock:') && ['run', 'mark'].includes(readSaved<{ stage: string }>(k)?.stage ?? ''));
      if (mock) { const [, id, part] = mock.split(':'); out.push({ href: `/mock/${id}?part=${part === 'p2' ? 2 : 1}`, text: 'You have a mock paper in progress', cta: 'Go back to it' }); }
    } catch { /* storage blocked */ }
    const check = going('qb-run-check'), set = going('qb-run-set'), daily = readSaved<Run>('qb-run-daily');
    if (check) out.push({ href: '/study/check', text: `Weak-topic check: ${at(check)}`, cta: 'Continue' });
    if (set) out.push({ href: '/study/set', text: `Practice set: ${at(set)}`, cta: 'Continue' });
    if (daily?.stage === 'run') out.push({ href: '/study/daily', text: `Daily ten: ${at(daily)}`, cta: 'Continue' });
    else if (log.length && daily?.tag !== isoDay(Date.now())) out.push({ href: '/study/daily', text: "Today's ten questions are ready", cta: 'Start' });

    const saved = readSaved<SavedPlan>(PLAN_KEY);
    if (saved) {
      // The first unticked item up to this week, so work that slipped is not forgotten.
      const finished = finishedChapters(saved.plan, saved.done);
      const next = saved.plan.weeks.filter((w) => w.from <= today).flatMap((w) => [
        ...w.items.filter((x) => !saved.done.includes(itemKey(w, x)) && !finished.includes(x.id)).map((x) => titles[x.id] ?? x.id),
        ...(w.mock && !saved.done.includes(mockKey(w)) ? ['Sit a full mock paper'] : []),
      ])[0];
      if (next) out.push({ href: '/study/plan', text: `Next in your plan: ${next}`, cta: 'Open my plan' });
    }
    const read = readSaved<string>('shsam-last');
    if (read && titles[`am-${read}`]) out.push({ href: `/book/#${read}`, text: `Last read: ${titles[`am-${read}`]}`, cta: 'Keep reading', plain: true });
    setRows(out);
  }, [log, titles, version]);

  if (!rows) return null;
  return (
    <section className="next" aria-label="Next steps">
      <h3>{rows.length || log.length ? 'Continue' : 'Start here'}</h3>
      <ul className="todo">
        {rows.slice(0, 4).map((r) => <li key={r.href}><span>{r.text}</span> {r.plain ? <a href={r.href}>{r.cta}</a> : <Link href={r.href}>{r.cta}</Link>}</li>)}
        {!log.length && !rows.some((r) => r.href === '/study/check') && <li><span>Find out which topics to study first</span> <Link href="/study/check">Take the weak-topic check</Link></li>}
        {log.length > 0 && !rows.length && <li><span>Today&apos;s ten are done</span> <Link href="/study/set">Do a practice set</Link></li>}
      </ul>
    </section>
  );
}
