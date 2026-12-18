'use client';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import type { Answer, Chapter, Checkpoint, CheckpointResult, Question, WrittenQuestion } from '@/lib/types';
import { expectedText, hintWeight, markWritten, maxOf, totalOf } from '@/lib/engine';
import { saveAttempt } from '@/lib/store';

const PAPER: Record<string, string> = { P1: 'Paper 1 · objective', A: 'Paper 2 · Section A', B: 'Paper 2 · Section B' };
type ChapterInfo = Pick<Chapter, 'id' | 'title' | 'ch' | 'book' | 'skills' | 'ideas' | 'subject'>;

function Html({ html, as: Tag = 'div', className }: { html: string; as?: 'div' | 'span' | 'p'; className?: string }) {
  // Content is our own reviewed question text, written with simple HTML (paragraphs, tables, matrices).
  return <Tag className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

function Explain({ chapter, sk }: { chapter: ChapterInfo; sk: string }) {
  const idea = chapter.ideas[sk];
  if (!idea) return null;
  return (
    <div className="box">
      <h3>Explain this: {chapter.skills[sk]}</h3>
      <p>{idea[0]}</p>
      <p>
        {chapter.book ? (
          <a href={chapter.book}>Open Chapter {chapter.ch} in the textbook</a>
        ) : (
          'Textbook chapter coming soon'
        )}{' '}
        · {idea[1]}
      </p>
    </div>
  );
}

function Keys({ keys, onKey }: { keys: string[]; onKey: (k: string) => void }) {
  return (
    <div className="keys">
      {keys.map((k) => (
        <button type="button" key={k} onClick={() => onKey(k === '−' ? '-' : k)} aria-label={'insert ' + k}>{k}</button>
      ))}
    </div>
  );
}

function defaultKeys(c: Checkpoint, subject: string): string[] {
  if ('keys' in c && c.keys) return c.keys;
  if (c.t === 'e') return ['a', 'b', 'c', '(', ')', '/', '−'];
  return subject === 'm' ? ['√', '−', '/', '(', ')', '.'] : ['−', '/', '(', ')'];
}

function CheckpointInput({ c, i, value, onChange, disabled, subject }: {
  c: Checkpoint; i: number; value: Answer; onChange: (v: Answer) => void; disabled: boolean; subject: string;
}) {
  const id = 'cp' + i;
  if (c.t === 'v' || c.t === 'e' || c.t === 'r') {
    const v = (value as string) ?? '';
    return (
      <>
        <div className="row">
          <input id={id} type="text" autoComplete="off" autoCapitalize="off" spellCheck={false} value={v} disabled={disabled}
            onChange={(e) => onChange(e.target.value)} />
        </div>
        {c.t !== 'r' && !disabled && <Keys keys={defaultKeys(c, subject)} onKey={(k) => onChange(v + k)} />}
      </>
    );
  }
  if (c.t === 'c') {
    return (
      <div className="ch">
        {c.ch.map((x, j) => (
          <button type="button" key={j} className={value === j ? 'sel' : ''} disabled={disabled} onClick={() => onChange(j)}>{x}</button>
        ))}
      </div>
    );
  }
  if (c.t === 'k') {
    const sel = (value as number[]) ?? [];
    return (
      <div className="chips">
        {c.o.map((x, j) => (
          <button type="button" key={j} className={sel.includes(j) ? 'sel' : ''} disabled={disabled}
            onClick={() => onChange(sel.includes(j) ? sel.filter((y) => y !== j) : [...sel, j])}>{x}</button>
        ))}
      </div>
    );
  }
  if (c.t === 'm') {
    const vs = (value as string[]) ?? [];
    return (
      <div className="multi">
        {c.f.map((f, j) => (
          <span key={j}>
            <label htmlFor={id + '-' + j}>{f} =</label>
            <input id={id + '-' + j} type="text" inputMode="text" value={vs[j] ?? ''} disabled={disabled}
              onChange={(e) => { const n = [...vs]; n[j] = e.target.value; onChange(n); }} />
          </span>
        ))}
      </div>
    );
  }
  if (c.t !== 'g') return null;
  // Cayley table grid
  const cells = (value as string[]) ?? [];
  const n = c.s.length;
  return (
    <div className="tbl grid">
      <table className="gi">
        <thead><tr><th>{c.op}</th>{c.s.map((x, k) => <th key={k}>{x}</th>)}</tr></thead>
        <tbody>
          {c.s.map((r, ri) => (
            <tr key={ri}>
              <th>{r}</th>
              {c.s.map((_, ci) => (
                <td key={ci}>
                  <input type="text" inputMode="numeric" aria-label={`${r} ${c.op} ${c.s[ci]}`} value={cells[ri * n + ci] ?? ''} disabled={disabled}
                    onChange={(e) => { const x = [...cells]; x[ri * n + ci] = e.target.value; onChange(x); }} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function feedback(r: CheckpointResult, c: Checkpoint, reveal: boolean) {
  let msg = r.got === r.max ? `✓ ${r.got} / ${r.max}${r.ft ? ' (follow-through from your earlier answer)' : ''}` : `✗ ${r.got} / ${r.max}`;
  if (r.note === 'need') msg += ' · This mark needs the earlier steps to be correct first.';
  else if (r.note === 'simp') msg += ' · Right value, but give it in simplest surd form.';
  else if (r.note === 'low') msg += ' · Right value, but reduce the fraction to its lowest terms.';
  else if (r.got < r.max && c.t === 'm' && r.count != null) msg += ` · ${r.count} of ${c.a.length} correct.`;
  if (r.got < r.max && !reveal) msg += ' · Expected: ' + r.expected;
  return msg;
}

export default function QuestionView({ chapter, question, next }: { chapter: ChapterInfo; question: Question; next?: string }) {
  const q = question;
  const total = totalOf(q);
  const hints = Array.isArray(q.h) ? q.h : [q.h];
  const [shown, setShown] = useState(0);
  const [explain, setExplain] = useState(false);
  const [sel, setSel] = useState<number | null>(null);
  const [answers, setAnswers] = useState<Answer[]>([]);
  const [mode, setMode] = useState<'step' | 'self'>('step');
  const [selfOpen, setSelfOpen] = useState(false);
  const [ticks, setTicks] = useState<boolean[]>([]);
  const [result, setResult] = useState<null | { e: number; reveal: boolean; res?: CheckpointResult[]; self?: boolean }>(null);
  const done = result != null;

  const items = useMemo(() => (q.p === 'P1' ? [] : q.c.flatMap((c) => c.m.map((m) => ({ c, m })))), [q]);

  function reset() {
    setShown(0); setExplain(false); setSel(null); setAnswers([]); setMode('step'); setSelfOpen(false); setTicks([]); setResult(null);
    window.scrollTo(0, 0);
  }
  function finishMcq(reveal: boolean) {
    if (q.p !== 'P1') return;
    const ok = !reveal && sel === q.k;
    const e = ok ? 1 : 0;
    saveAttempt(q.id, { e, t: 1, hints: shown, per: { [q.sk]: [e, 1] }, lost: e ? [] : ['Answer'], at: Date.now(), weight: hintWeight(shown), mode: 'mcq' });
    setResult({ e, reveal });
  }
  function finishStep(reveal: boolean) {
    if (q.p === 'P1') return;
    const r = markWritten(q, answers, reveal);
    saveAttempt(q.id, { e: r.e, t: r.t, hints: shown, per: r.per, lost: r.lost, at: Date.now(), weight: hintWeight(shown), mode: 'step' });
    setResult({ e: r.e, reveal, res: r.res });
  }
  function finishSelf() {
    const wq = q as WrittenQuestion;
    let e = 0; const per: Record<string, [number, number]> = {}; const lost: string[] = [];
    items.forEach((x, n) => {
      const v = +x.m.slice(1); const ok = !!ticks[n];
      if (ok) e += v;
      per[x.c.sk] = per[x.c.sk] || [0, 0]; per[x.c.sk][1] += v; if (ok) per[x.c.sk][0] += v;
      else if (!lost.includes(x.c.l)) lost.push(x.c.l);
    });
    saveAttempt(wq.id, { e, t: total, hints: shown, per, lost, at: Date.now(), weight: 0.5 * hintWeight(shown), mode: 'self' });
    setResult({ e, reveal: false, self: true });
  }

  return (
    <article>
      <Link className="back" href={`/c/${chapter.id}`}>← {chapter.title}</Link>
      <div className="qhead">
        <span className="tag">{PAPER[q.p]}</span>
        <span className="tag">{chapter.skills[q.sk]}</span>
        <span className="tag">Difficulty {q.d}</span>
        <span className="tag">{total} mark{total > 1 ? 's' : ''}</span>
        <h2>{q.id}</h2>
      </div>
      <Html className="stem" html={q.stem} />

      {q.p === 'P1' ? (
        <div className="opts">
          {q.o.map((o, i) => {
            const cls = ['opt', sel === i ? 'sel' : '', done && i === q.k ? 'ok' : '', done && sel === i && i !== q.k ? 'no' : ''].join(' ');
            return (
              <button key={i} className={cls} disabled={done} onClick={() => setSel(i)}>
                <b>{'ABCD'[i]}</b><Html as="span" html={o[0]} />
              </button>
            );
          })}
        </div>
      ) : (
        <>
          <div className="mode" role="tablist">
            <button type="button" className={mode === 'step' ? 'on' : ''} disabled={done} onClick={() => setMode('step')}>Type step by step</button>
            <button type="button" className={mode === 'self' ? 'on' : ''} disabled={done} onClick={() => setMode('self')}>Mark it myself</button>
          </div>
          {mode === 'step' ? (
            <div>
              <p className="note">Answer each step. Type fractions like 3/7, powers like x^2 and surds like 2√3 using the keys.</p>
              {q.c.map((c, i) => {
                const r = result?.res?.[i];
                return (
                  <div key={i} className={'cp ' + (r ? (r.got === r.max ? 'ok' : 'no') : '')}>
                    <label htmlFor={'cp' + i}>{c.l} <span className="tag">{c.m.join(' ')}</span></label>
                    <CheckpointInput c={c} i={i} value={answers[i]} disabled={done} subject={chapter.subject}
                      onChange={(v) => setAnswers((a) => { const n = [...a]; n[i] = v; return n; })} />
                    {r && <div className="fb">{feedback(r, c, result!.reveal)}</div>}
                  </div>
                );
              })}
            </div>
          ) : (
            <div>
              <p className="note">Write your full answer on paper as in the exam. Then compare it with the worked solution and tick each mark you earned, the way a WAEC examiner would. This uses no data. Self-marked scores count for less in your progress.</p>
              {!selfOpen ? (
                <div className="act"><button className="btn" onClick={() => setSelfOpen(true)}>I have finished. Show the scheme</button></div>
              ) : (
                <>
                  <div className="box"><h3>Worked solution</h3><Html as="p" html={q.sol} /></div>
                  <div className="box">
                    <h3>Tick the marks you earned</h3>
                    <p className="note">M: a correct method, even with a slip. A: a correct answer, only if you earned the M mark before it. B: a correct result on its own. Follow-through: if an earlier answer was wrong but you used it correctly later, you still earn the later M and A marks.</p>
                    <div className="tbl"><table className="sch">
                      <thead><tr><th>Step</th><th>Mark</th><th>Expected</th><th>Earned?</th></tr></thead>
                      <tbody>{items.map((x, n) => (
                        <tr key={n}><td>{x.c.l}</td><td>{x.m}</td><td>{expectedText(x.c)}</td>
                          <td><input type="checkbox" className="tick" aria-label={'Earned ' + x.m} disabled={done} checked={!!ticks[n]}
                            onChange={(e) => setTicks((t) => { const n2 = [...t]; n2[n] = e.target.checked; return n2; })} /></td></tr>
                      ))}</tbody>
                    </table></div>
                  </div>
                  {!done && <div className="act"><button className="btn" onClick={finishSelf}>Save my marks</button></div>}
                </>
              )}
            </div>
          )}
        </>
      )}

      {shown > 0 && hints.slice(0, shown).map((h, i) => <div key={i} className="box"><h3>Hint {i + 1}</h3><p>{h}</p></div>)}
      {explain && <Explain chapter={chapter} sk={q.sk} />}

      {!done && (
        <div className="act">
          {(q.p === 'P1' || mode === 'step') && (
            <button className="btn" onClick={() => (q.p === 'P1' ? finishMcq(false) : finishStep(false))}>{q.p === 'P1' ? 'Check answer' : 'Mark my answers'}</button>
          )}
          <button className="btn ghost" disabled={shown >= hints.length} onClick={() => setShown((s) => s + 1)}>Hint</button>
          <button className="btn ghost" onClick={() => setExplain((x) => !x)}>Explain this</button>
          {(q.p === 'P1' || mode === 'step') && (
            <button className="btn ghost" onClick={() => (q.p === 'P1' ? finishMcq(true) : finishStep(true))}>Show solution</button>
          )}
        </div>
      )}

      {result && (
        <section aria-live="polite">
          {q.p === 'P1' ? (
            <div className="box">
              <h3>{result.e ? 'Well done' : 'Feedback'}</h3>
              <p>{result.reveal ? 'Solution shown, so this attempt scores 0.' : result.e ? 'Correct. 1 / 1' : sel == null ? 'No option chosen. 0 / 1' : <>Not quite. {q.o[sel][1]} 0 / 1</>}</p>
            </div>
          ) : (
            <div className="total">{result.e} / {total} marks{result.self ? ' (self-marked)' : ''}</div>
          )}
          {!result.self && <div className="box"><h3>Worked solution</h3><Html as="p" html={q.sol} /></div>}
          {q.p !== 'P1' && result.res && (
            <div className="box">
              <h3>Marking scheme</h3>
              <div className="tbl"><table className="sch">
                <thead><tr><th>Step</th><th>Marks</th><th>You</th></tr></thead>
                <tbody>{q.c.map((c, i) => <tr key={i}><td>{c.l}</td><td>{c.m.join(' ')}</td><td>{result.res![i].got}{result.res![i].ft ? ' ft' : ''} / {maxOf(c)}</td></tr>)}</tbody>
              </table></div>
              <p className="small">M = method, A = accuracy (needs its M), B = independent, ft = follow-through.</p>
            </div>
          )}
          <Explain chapter={chapter} sk={q.sk} />
          <div className="act">
            <button className="btn" onClick={reset}>Try again</button>
            {next && <Link className="btn ghost" href={`/q/${next}`}>Next question</Link>}
            <Link className="btn ghost" href="/progress">My progress</Link>
          </div>
        </section>
      )}
    </article>
  );
}
