'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { readSaved, useSavedVersion, writeSaved } from '@/lib/store';
import { bookLink, buildPlan, dayNo, finishedChapters, isoDay, isoToDay, itemKey, mockKey, type Plan } from '@/lib/study';
import { Choice, PoolWait, useLevels, usePool, useYears, YEAR_OPTIONS } from './usePool';

export const PLAN_KEY = 'qb-plan-v1';
/** done: ticked items of this plan; finished: chapters completed in earlier versions of the plan. */
export type SavedPlan = { plan: Plan; exam: string; done: string[]; finished: string[] };
/** First day of the 2027 WASSCE for school candidates in the GES calendar. Students can enter their own date. */
const WASSCE = '2027-04-06';
const DAY = 864e5;
const show = (day: number) => new Date(day * DAY).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });

/** A week-by-week study plan up to the exam, weakest chapters first. */
export default function PlanView() {
  const { pool, failed } = usePool();
  const { log, lv } = useLevels(pool);
  const [years, setYears] = useYears();
  const [exam, setExam] = useState('');
  const [perWeek, setPerWeek] = useState(5);
  const [saved, setSaved] = useState<SavedPlan | null>(null);
  const [editing, setEditing] = useState(false);
  const [ready, setReady] = useState(false);
  const version = useSavedVersion();
  useEffect(() => {
    const s = readSaved<SavedPlan>(PLAN_KEY);
    setSaved(s);
    setExam(s?.exam ?? (isoToDay(WASSCE) > dayNo(Date.now()) ? WASSCE : ''));
    const p = Number(localStorage.getItem('qb-sessions-v1')); if (p) setPerWeek(p);
    setReady(true);
  }, [version]);
  if (!pool || !ready) return <PoolWait failed={failed} />;
  const keep = (s: SavedPlan) => { setSaved(s); writeSaved(PLAN_KEY, s); };
  const today = dayNo(Date.now());

  if (!saved || editing) {
    const ok = /^\d{4}-\d\d-\d\d$/.test(exam) && isoToDay(exam) > today && isoToDay(exam) - today <= 1100;
    const make = () => {
      // Chapters ticked in the old plan are finished, so a new plan leaves them out.
      const finished = saved ? [...new Set([...saved.finished, ...finishedChapters(saved.plan, saved.done)])] : [];
      const chapters = pool.ch.filter((c) => c.year <= years && !finished.includes(c.id));
      writeSaved('qb-sessions-v1', perWeek);
      keep({ plan: buildPlan({ today, exam: isoToDay(exam), chapters, perWeek, levels: lv }), exam, done: [], finished });
      setEditing(false); window.scrollTo(0, 0);
    };
    return (
      <>
        <p>Enter your exam date and how often you can study. You get a list of chapters for each week, weakest first.</p>
        {!log.length && <div className="box"><p>Take the <Link href="/study/check">weak-topic check</Link> first, so the plan knows what to put first. Without it, the plan follows the order of the textbook.</p></div>}
        <label className="pick">Exam date<input type="date" value={exam} min={isoDay(Date.now() + DAY)} onChange={(e) => setExam(e.target.value)} /></label>
        {exam === WASSCE && <p className="small">The 2027 WASSCE period starts on 6 April. Change this to the date of your own paper once the timetable is out.</p>}
        <Choice label="Which years must you revise?" value={years} options={YEAR_OPTIONS} onChange={setYears} />
        <Choice label="Study sessions a week, about 45 minutes each" value={perWeek} options={[[3, '3'], [5, '5'], [7, '7'], [10, '10'], [14, '14']]} onChange={setPerWeek} />
        <div className="act">
          <button className="btn" disabled={!ok} onClick={make}>{saved ? 'Update my plan' : 'Make my plan'}</button>
          {saved && <button className="btn ghost" onClick={() => setEditing(false)}>Cancel</button>}
        </div>
        {exam && !ok && <p className="small">Choose a date after today and within the next three years.</p>}
      </>
    );
  }

  const { plan, done } = saved, info = new Map(pool.ch.map((c) => [c.id, c]));
  const toggle = (k: string) => keep({ ...saved, done: done.includes(k) ? done.filter((x) => x !== k) : [...done, k] });
  const daysLeft = isoToDay(saved.exam) - today;
  const name = (id: string) => { const c = info.get(id); return c ? `Year ${c.year}, Chapter ${c.ch}: ${c.title}` : id; };
  return (
    <>
      <p>{daysLeft > 0 ? <><b>{daysLeft} day{daysLeft > 1 ? 's' : ''}</b> to your exam on {show(isoToDay(saved.exam))}.</> : 'Your exam date has passed.'} Tick each item when you finish it.{saved.finished.length > 0 && ` You have already finished ${saved.finished.length} chapter${saved.finished.length > 1 ? 's' : ''}.`}</p>
      <div className="act"><button className="btn ghost" onClick={() => setEditing(true)}>Update my plan</button></div>
      {plan.left.length > 0 && (
        <details className="box">
          <summary><b>{plan.left.length} chapter{plan.left.length > 1 ? 's do' : ' does'} not fit before your exam</b></summary>
          <p>Add more sessions a week to fit them in, or read just the summary at the end of each one.</p>
          <ul>{plan.left.map((id) => <li key={id}><a href={bookLink(id)}>{name(id)}</a></li>)}</ul>
        </details>
      )}
      {plan.weeks.map((w, i) => {
        const now = today >= w.from && today <= w.to;
        if (!w.items.length && !w.mock) return null;
        return (
          <section key={w.from} className={`week${now ? ' now' : ''}`}>
            <h3>{now ? 'This week' : `Week ${i + 1}`} <small>{show(w.from)}{w.to > w.from ? ` to ${show(w.to)}` : ''}</small></h3>
            <ul className="todo">
              {w.items.map((x) => {
                const k = itemKey(w, x);
                return (
                  <li key={k}>
                    <label><input type="checkbox" className="tick" checked={done.includes(k)} onChange={() => toggle(k)} /> <span>{x.part === 'start' ? 'Start ' : x.part === 'finish' ? 'Continue ' : ''}{name(x.id)}</span></label>
                    <span className="small">{x.sessions} session{x.sessions > 1 ? 's' : ''}</span> <a href={bookLink(x.id)}>Read</a> <Link href={`/c/${x.id}`}>Practise</Link>
                  </li>
                );
              })}
              {w.mock && (
                <li>
                  <label><input type="checkbox" className="tick" checked={done.includes(mockKey(w))} onChange={() => toggle(mockKey(w))} /> <span>Sit a full mock, then go over what you missed</span></label>
                  <Link href="/mock">Mock papers</Link>
                </li>
              )}
            </ul>
          </section>
        );
      })}
    </>
  );
}
