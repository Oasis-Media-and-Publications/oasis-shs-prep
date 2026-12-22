'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import type { Chapter } from '@/lib/types';
import { FIXED_PAPER_SKILLS } from '@/lib/areas';
import { mcqAttempt, saveAttempts } from '@/lib/store';
import { markValue, randomPaper, RULES, schemeTotal, type MockPaper } from '@/lib/mock';

type Part = 'p1' | 'p2';
type Saved = { seed?: number; start?: number; ans: (number | null)[]; ticks: boolean[][]; stage: 'intro' | 'run' | 'mark' | 'done'; timeUp?: boolean; score?: number };
export type MockResult = { paper: string; title: string; part: Part; score: number; total: number; at: number; minutes: number };
const HIST = 'qb-mocks-v1';

const Html = ({ html, className }: { html: string; className?: string }) => <div className={className} dangerouslySetInnerHTML={{ __html: html }} />;
const fmt = (s: number) => `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

function load(key: string): Saved | null {
  try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; }
}
function addHistory(r: MockResult) {
  try {
    const h: MockResult[] = JSON.parse(localStorage.getItem(HIST) || '[]');
    localStorage.setItem(HIST, JSON.stringify([r, ...h].slice(0, 50)));
  } catch { /* storage blocked */ }
}

/** Runs one timed paper. Paper 1 is marked automatically; Paper 2 is written on paper and marked with the scheme. */
export default function MockRunner({ fixed, pool, id, title }: { fixed?: MockPaper; pool?: Chapter[]; id: string; title: string }) {
  const part: Part = useSearchParams().get('part') === '2' ? 'p2' : 'p1';
  const key = `qb-mock:${id}:${part}`;
  const rule = RULES[part];
  const [s, setS] = useState<Saved | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => { setS(load(key) ?? { ans: [], ticks: [], stage: 'intro' }); }, [key]);
  useEffect(() => { if (s) localStorage.setItem(key, JSON.stringify(s)); }, [key, s]);
  useEffect(() => {
    if (s?.stage !== 'run') return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [s?.stage]);

  const paper = useMemo(() => fixed ?? (pool && s ? randomPaper(id, title, pool, s.seed ?? 1) : null), [fixed, pool, id, title, !!s, s?.seed]); // eslint-disable-line react-hooks/exhaustive-deps
  const left = s?.start ? Math.max(0, Math.round(rule.minutes * 60 - (now - s.start) / 1000)) : rule.minutes * 60;

  /** The skill a question tests, for My progress. Undefined if the question is in neither the bank nor the sample paper's list. */
  const skillOf = (qid: string) => FIXED_PAPER_SKILLS[qid]?.split(':')[1] ?? pool?.flatMap((c) => c.q).find((q) => q.id === qid)?.sk;

  const finish = (timeUp = false) => {
    if (!s || !paper || s.stage !== 'run') return;
    if (part === 'p2') { setS({ ...s, stage: 'mark', timeUp }); return; }
    const score = paper.p1.filter((q, i) => s.ans[i] === q.k).length;
    addHistory({ paper: id, title: paper.title, part, score, total: paper.p1.length, at: Date.now(), minutes: Math.round((Date.now() - (s.start ?? Date.now())) / 60000) });
    // Questions left blank say nothing about the skill, so only answered ones count towards progress.
    saveAttempts(paper.p1.flatMap((q, i) => {
      const sk = skillOf(q.id);
      return sk && s.ans[i] != null ? [{ id: q.id, a: mcqAttempt(sk, s.ans[i] === q.k) }] : [];
    }), 'mock');
    setS({ ...s, stage: 'done', timeUp, score });
  };
  useEffect(() => { if (s?.stage === 'run' && left === 0) finish(true); }); // eslint-disable-line react-hooks/exhaustive-deps

  if (!s || !paper) return <p>Loading…</p>;
  const restart = () => setS({ ans: [], ticks: [], stage: 'intro', seed: fixed ? undefined : Math.floor(Math.random() * 1e9) });

  const head = (
    <>
      <Link href="/mock" className="back">← Mock papers</Link>
      <h2>{paper.title}: {rule.label}</h2>
    </>
  );

  if (s.stage === 'intro') {
    return (
      <>
        {head}
        <div className="box">
          <h3>Instructions</h3>
          {part === 'p1' ? (
            <p>Answer all {paper.p1.length} questions. Each carries 1 mark. You have {rule.minutes} minutes. The paper is marked when you submit, or when the time runs out.</p>
          ) : (
            <p>Answer all the questions in Section A and any {RULES.p2.answerB} questions in Section B, writing your full working on paper. You have {RULES.p2.minutes} minutes. When you finish, you mark your script yourself against the WAEC-style marking scheme.</p>
          )}
          <p className="small">The timer keeps running if you leave this page, just like in the exam hall.</p>
          {paper.random && <p className="small">This paper is drawn at random from the question bank, so each new paper is different.</p>}
          <button className="btn" onClick={() => setS({ ...s, seed: s.seed ?? Math.floor(Math.random() * 1e9), stage: 'run', start: Date.now() })}>Start the timer</button>
        </div>
      </>
    );
  }

  const bar = s.stage === 'run' && (
    <div className="timer" role="timer" aria-live="off">
      <strong className={left < 300 ? 'low' : ''}>{fmt(left)}</strong>
      {part === 'p1' && <span>{s.ans.filter((a) => a != null).length} of {paper.p1.length} answered</span>}
      <button className="btn" onClick={() => { if (window.confirm(part === 'p1' ? 'Submit your answers now?' : 'Stop the timer and mark your script?')) finish(); }}>
        {part === 'p1' ? 'Submit' : 'Finish and mark'}
      </button>
    </div>
  );

  if (part === 'p1') {
    const done = s.stage === 'done';
    const byDok = [1, 2, 3].map((d) => {
      const qs = paper.p1.map((q, i) => ({ q, i })).filter(({ q }) => (q.dok ?? 1) === d);
      return { d, n: qs.length, ok: qs.filter(({ q, i }) => s.ans[i] === q.k).length };
    }).filter((x) => x.n);
    return (
      <>
        {head}
        {bar}
        {done && (
          <div className="box">
            {s.timeUp && <p><strong>Time is up.</strong> Your paper was submitted automatically.</p>}
            <div className="total">{s.score} / {paper.p1.length}</div>
            <p>{byDok.map((x) => `DoK ${x.d}: ${x.ok} of ${x.n}`).join(' · ')}</p>
            <h3>By topic, weakest first</h3>
            <ul>
              {Object.entries(paper.p1.reduce<Record<string, [number, number]>>((m, q, i) => {
                const k = q.strand ?? 'Other'; m[k] = m[k] ?? [0, 0]; m[k][1]++; if (s.ans[i] === q.k) m[k][0]++; return m;
              }, {})).sort((x, y) => x[1][0] / x[1][1] - y[1][0] / y[1][1]).map(([k, [ok, n]]) => <li key={k}>{k}: {ok} of {n}</li>)}
            </ul>
            <p className="small">These results now count in <Link href="/progress">My progress</Link>.</p>
            <p><button className="btn ghost" onClick={restart}>{paper.random ? 'Try a new paper' : 'Sit this paper again'}</button></p>
          </div>
        )}
        <ol className="paper">
          {paper.p1.map((q, i) => (
            <li key={q.id}>
              <Html html={q.stem} />
              <div className="opts" role="radiogroup">
                {q.o.map((o, j) => {
                  const cls = done ? (j === q.k ? 'opt ok' : s.ans[i] === j ? 'opt no' : 'opt') : s.ans[i] === j ? 'opt sel' : 'opt';
                  return (
                    <button key={j} type="button" role="radio" aria-checked={s.ans[i] === j} className={cls} disabled={done}
                      onClick={() => setS((x) => x && { ...x, ans: Object.assign([...x.ans], { [i]: j }) })}>
                      <b>{'ABCD'[j]}.</b> <span dangerouslySetInnerHTML={{ __html: o }} />
                    </button>
                  );
                })}
              </div>
              {done && <p className="small">{s.ans[i] === q.k ? 'Correct' : s.ans[i] == null ? `Not answered. The answer is ${'ABCD'[q.k]}.` : `The answer is ${'ABCD'[q.k]}.`}{paper.random && <> · <Link href={`/q/${q.id.toLowerCase()}`}>See the explanation</Link></>}</p>}
            </li>
          ))}
        </ol>
      </>
    );
  }

  // Paper 2
  const secA = paper.p2.filter((q) => q.sec === 'A');
  const secB = paper.p2.filter((q) => q.sec === 'B');
  const got = (qi: number) => paper.p2[qi].scheme.reduce((t, l, li) => t + l.m.reduce((u, m, mi) => u + (s.ticks[qi]?.[li * 10 + mi] ? markValue(m) : 0), 0), 0);
  const scoreA = secA.reduce((t, q) => t + got(paper.p2.indexOf(q)), 0);
  const bScores = secB.map((q) => got(paper.p2.indexOf(q))).sort((a, b) => b - a);
  const scoreB = bScores.slice(0, RULES.p2.answerB).reduce((t, x) => t + x, 0);
  const totalA = secA.reduce((t, q) => t + q.marks, 0);
  const totalB = secB.slice(0, RULES.p2.answerB).reduce((t, q) => t + q.marks, 0);
  const marking = s.stage === 'mark' || s.stage === 'done';
  const done = s.stage === 'done';

  const question = (q: (typeof paper.p2)[number]) => {
    const qi = paper.p2.indexOf(q);
    return (
      <li key={q.id} className="pq">
        <p className="small"><b>{q.sec}{(q.sec === 'A' ? secA : secB).indexOf(q) + 1}</b> · {q.marks} marks{q.from ? ` · ${q.from}` : ''}</p>
        <Html html={q.stem} />
        {marking && (
          <details className="box" open={!done}>
            <summary>Marking scheme · {got(qi)} / {schemeTotal(q.scheme)}</summary>
            <table className="scheme">
              <tbody>
                {q.scheme.map((l, li) => (
                  <tr key={li}>
                    <td dangerouslySetInnerHTML={{ __html: l.l }} />
                    <td>
                      {l.m.map((m, mi) => (
                        <label key={mi} className="tickl">
                          <input type="checkbox" className="tick" disabled={done} checked={!!s.ticks[qi]?.[li * 10 + mi]}
                            onChange={(e) => {
                              const v = e.target.checked;
                              setS((x) => {
                                if (!x) return x;
                                const t = x.ticks.map((r) => [...(r ?? [])]);
                                t[qi] = t[qi] ?? []; t[qi][li * 10 + mi] = v;
                                return { ...x, ticks: t };
                              });
                            }} /> {m}
                        </label>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {q.sol && <details><summary>Worked solution</summary><Html html={q.sol} /></details>}
          </details>
        )}
      </li>
    );
  };

  return (
    <>
      {head}
      {bar}
      {s.stage === 'mark' && (
        <div className="box">
          {s.timeUp && <p><strong>Time is up.</strong> Put your pen down.</p>}
          <p>Now mark your script. For each question, tick every mark your working earned. An A mark needs the M mark before it, as in WAEC marking. In Section B your best {RULES.p2.answerB} questions count.</p>
        </div>
      )}
      {done && (
        <div className="box">
          <div className="total">{scoreA + scoreB} / {totalA + totalB}</div>
          <p>Section A: {scoreA} / {totalA} · Section B (best {RULES.p2.answerB}): {scoreB} / {totalB}</p>
          <p className="small">These results now count in <Link href="/progress">My progress</Link>.</p>
          <p><button className="btn ghost" onClick={restart}>{paper.random ? 'Try a new paper' : 'Sit this paper again'}</button></p>
        </div>
      )}
      <h3>Section A</h3>
      <p className="small">Answer all the questions in this section.</p>
      <ol className="paper p2">{secA.map(question)}</ol>
      <h3>Section B</h3>
      <p className="small">Answer any {RULES.p2.answerB} questions from this section.</p>
      <ol className="paper p2">{secB.map(question)}</ol>
      {s.stage === 'mark' && (
        <p><button className="btn" onClick={() => {
          addHistory({ paper: id, title: paper.title, part, score: scoreA + scoreB, total: totalA + totalB, at: Date.now(), minutes: rule.minutes });
          // Section B questions with no marks ticked are taken as not attempted. Self-marked scores count for half.
          saveAttempts(paper.p2.flatMap((q, qi) => {
            const sk = skillOf(q.id), e = got(qi), t = schemeTotal(q.scheme);
            if (!sk || (q.sec === 'B' && !e)) return [];
            const lost = q.scheme.filter((l, li) => l.m.some((_, mi) => !s.ticks[qi]?.[li * 10 + mi])).map((l) => l.l);
            return [{ id: q.id, a: { e, t, hints: 0, per: { [sk]: [e, t] }, lost, at: Date.now(), weight: 0.5, mode: 'self' as const } }];
          }), 'mock');
          setS({ ...s, stage: 'done', score: scoreA + scoreB });
        }}>Save my marks</button></p>
      )}
    </>
  );
}

export function useMockHistory() {
  const [h, setH] = useState<MockResult[]>([]);
  useEffect(() => { try { setH(JSON.parse(localStorage.getItem(HIST) || '[]')); } catch { /* ignore */ } }, []);
  return h;
}
