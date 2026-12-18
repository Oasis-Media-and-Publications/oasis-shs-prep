/**
 * Marking engine. Runs entirely on the student's device, with no network and no AI.
 * Answers are compared by value, so equivalent forms (3/6 and 1/2, 2(x+1) and 2x+2) match,
 * unless a checkpoint asks for simplest surd form (simp) or lowest terms (low).
 */
import type { Answer, Checkpoint, CheckpointResult, Question, WrittenQuestion } from './types';

type Tok = { n?: number; v?: string; o?: string; pi?: boolean };
type Fn = (env: Record<string, number>) => number;

function lex(input: string): Tok[] {
  const s = String(input).replace(/[−–]/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '').toLowerCase();
  const t: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/[0-9.]/.test(ch)) {
      let j = i;
      while (j < s.length && /[0-9.]/.test(s[j])) j++;
      t.push({ n: parseFloat(s.slice(i, j)) });
      i = j;
    } else if (/[a-z]/.test(ch)) { t.push({ v: ch }); i++; }
    else if (ch === 'π') { t.push({ n: Math.PI, pi: true }); i++; }
    else if ('+-*/^()√'.includes(ch)) { t.push({ o: ch }); i++; }
    else throw new Error('bad character');
  }
  // Insert implicit multiplication: 2x, 3(x+1), (a)(b), 2√3, x√2, 2π.
  const u: Tok[] = [];
  for (const x of t) {
    const p = u[u.length - 1];
    if (p && (p.n != null || p.v || p.o === ')') && (x.v || x.o === '(' || x.o === '√' || (x.n != null && (p.n == null || x.pi || p.pi)))) u.push({ o: '*' });
    u.push(x);
  }
  return u;
}

export function parse(src: string): Fn {
  const t = lex(src);
  let i = 0;
  const eat = (o: string) => (t[i] && t[i].o === o ? (i++, true) : false);
  const atom = (): Fn => {
    const x = t[i++];
    if (!x) throw new Error('end');
    if (x.n != null) { if (isNaN(x.n)) throw new Error('nan'); const n = x.n; return () => n; }
    if (x.v) { const v = x.v; return (e) => e[v]; }
    if (x.o === '√') { const f = atom(); return (e) => Math.sqrt(f(e)); }
    if (x.o === '(') { const f = expr(); if (!eat(')')) throw new Error(')'); return f; }
    throw new Error('atom');
  };
  const power = (): Fn => { const b = atom(); if (eat('^')) { const e = unary(); return (v) => Math.pow(b(v), e(v)); } return b; };
  const unary = (): Fn => { if (eat('-')) { const f = unary(); return (v) => -f(v); } if (eat('+')) return unary(); return power(); };
  const term = (): Fn => {
    let f = unary();
    for (;;) {
      if (eat('*')) { const a = f, b = unary(); f = (v) => a(v) * b(v); }
      else if (eat('/')) { const a = f, b = unary(); f = (v) => a(v) / b(v); }
      else return f;
    }
  };
  const expr = (): Fn => {
    let f = term();
    for (;;) {
      if (eat('+')) { const a = f, b = term(); f = (v) => a(v) + b(v); }
      else if (eat('-')) { const a = f, b = term(); f = (v) => a(v) - b(v); }
      else return f;
    }
  };
  const f = expr();
  if (i !== t.length) throw new Error('trailing');
  return f;
}

/** Sample points for comparing expressions in any of these letters. */
const PTS: Record<string, number>[] = [
  { a: 2.3, b: -1.7, c: 0.45, x: 1.9, y: -0.8, k: 1.3, t: 2.6, n: 3.4, m: -1.2, p: 0.9, h: 1.15 },
  { a: -0.6, b: 3.1, c: 2.2, x: -2.4, y: 1.7, k: -2.1, t: 0.35, n: 1.8, m: 2.5, p: -1.4, h: 0.6 },
  { a: 5.2, b: 0.8, c: -3.3, x: 0.7, y: 2.9, k: 0.55, t: -1.6, n: 2.2, m: 0.75, p: 3.1, h: -0.85 },
  { a: 1.37, b: 1.1, c: 4.6, x: 3.3, y: -2.2, k: 4.1, t: 1.05, n: -0.9, m: 1.6, p: -0.45, h: 2.4 },
];

/** True when the student's answer s has the same value as the expected answer a. */
export function same(s: string, a: string): boolean {
  try {
    const f = parse(s), g = parse(a);
    let n = 0;
    for (const p of PTS) {
      const x = f(p), y = g(p);
      if (!isFinite(y)) continue;
      if (!isFinite(x)) return false;
      if (Math.abs(x - y) > 1e-6 * Math.max(1, Math.abs(y))) return false;
      n++;
    }
    return n > 0;
  } catch { return false; }
}

/** False if any surd still has a square factor, e.g. √8. */
export function simple(v: string): boolean {
  const n = String(v).replace(/\s+/g, '');
  const r = /√\(?(\d+)/g;
  let m: RegExpExecArray | null;
  while ((m = r.exec(n))) {
    const k = +m[1];
    for (let d = 2; d * d <= k; d++) if (k % (d * d) === 0) return false;
  }
  return true;
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
/** False for a fraction such as 6/8 that is not in lowest terms. */
export function lowest(v: string): boolean {
  const m = String(v).replace(/[\s−]/g, '').match(/^-?(\d+)\/(\d+)$/);
  return !m || gcd(+m[1], +m[2]) === 1;
}

export const markValue = (m: string) => +m.slice(1);
export const maxOf = (c: Checkpoint) => c.m.reduce((s, x) => s + markValue(x), 0);
export const totalOf = (q: Question) => (q.p === 'P1' ? 1 : q.c.reduce((s, c) => s + maxOf(c), 0));

/**
 * Follow-through templates. "#2" is the student's answer to checkpoint 2, "#3.1" the second field
 * of a multi-field checkpoint, and "#1[a=3]" is answer 1 with the letter a replaced by 3.
 * A template applies only when at least one answer it uses was marked wrong.
 */
export function followThrough(tpl: string, wrong: boolean[], raw: Answer[]): string | null {
  const re = /#(\d+)(?:\.(\d+))?(?:\[([a-z])=([^\]]+)\])?/g;
  const refs = [...tpl.matchAll(re)];
  const get = (i: number, j?: string): string | null => {
    const x = raw[i];
    if (x == null) return null;
    if (j == null) return typeof x === 'string' && x !== '' ? x : null;
    if (!Array.isArray(x)) return null;
    const y = x[+j];
    return y == null || y === '' ? null : String(y);
  };
  if (!refs.some((m) => wrong[+m[1]])) return null;
  if (!refs.every((m) => get(+m[1], m[2]) != null)) return null;
  return tpl.replace(re, (_, i, j, v, val) => {
    let s = get(+i, j) as string;
    if (v) s = s.replace(new RegExp(v, 'gi'), '(' + val + ')');
    return '(' + s + ')';
  });
}

export function expectedText(c: Checkpoint): string {
  switch (c.t) {
    case 'v': case 'e': return c.a;
    case 'c': return c.ch[c.a];
    case 'k': return c.a.map((j) => c.o[j]).join(', ');
    case 'm': return c.f.map((f, j) => f + ' = ' + c.a[j]).join(', ');
    case 'r': return c.ex ?? 'about ' + +((c.lo + c.hi) / 2).toPrecision(4);
    case 'g': return 'see the worked solution';
  }
}

/** Marks every checkpoint of a written question. Pass reveal = true when the student asked for the solution. */
export function markWritten(q: WrittenQuestion, answers: Answer[], reveal = false) {
  const res: CheckpointResult[] = [];
  const raw: Answer[] = [];
  const per: Record<string, [number, number]> = {};
  const lost: string[] = [];
  let e = 0;
  q.c.forEach((c, i) => {
    const max = maxOf(c);
    let ok = false, ft = false, got = 0;
    let note: CheckpointResult['note'];
    let count: number | undefined;
    const ans = answers[i];
    if (c.t === 'v' || c.t === 'e') {
      const val = String(ans ?? '').trim();
      raw[i] = val;
      ok = !reveal && val !== '' && same(val, c.a);
      if (ok && c.simp && !simple(val)) { ok = false; note = 'simp'; }
      if (ok && c.low && !lowest(val)) { ok = false; note = 'low'; }
      if (!ok && !reveal && val !== '' && !note && c.ft) {
        const alt = followThrough(c.ft, res.map((r) => !r.ok), raw);
        if (alt && same(val, alt)) { ok = true; ft = true; }
      }
      got = ok ? max : 0;
    } else if (c.t === 'c') {
      ok = !reveal && ans === c.a; got = ok ? max : 0;
    } else if (c.t === 'k') {
      const sel = (Array.isArray(ans) ? (ans as number[]) : []).slice().sort((x, y) => x - y);
      ok = !reveal && sel.join() === c.a.slice().sort((x, y) => x - y).join(); got = ok ? max : 0;
    } else if (c.t === 'm') {
      const vs = (Array.isArray(ans) ? ans : []).map((x) => String(x ?? '').trim());
      raw[i] = vs;
      let n = 0;
      c.a.forEach((a, j) => { if (!reveal && same(vs[j] || 'x', a)) n++; });
      got = n === c.a.length ? max : max > 1 && n >= c.a.length / 2 ? max - 1 : 0;
      ok = got === max; count = n; if (!ok && got) note = 'partial';
    } else if (c.t === 'r') {
      const val = String(ans ?? '').trim();
      raw[i] = val;
      let x = NaN;
      try { if (!/[√π]/.test(val)) x = parse(val)({}); } catch { /* not a number */ }
      ok = !reveal && isFinite(x) && x > c.lo && x < c.hi; got = ok ? max : 0;
    } else if (c.t === 'g') {
      const cells = Array.isArray(ans) ? (ans as string[]) : [];
      let n = 0;
      c.s.forEach((_, r) => c.s.forEach((__, k) => { if (!reveal && String(cells[r * c.s.length + k] ?? '').trim() === c.a[r][k]) n++; }));
      const all = c.s.length * c.s.length;
      got = n === all ? max : n >= all * 0.75 ? max - 1 : 0; ok = got === max; count = n;
    }
    if (c.need && c.need.some((k) => !res[k] || !res[k].ok)) {
      if (got && (c.m[0][0] === 'A' || c.t === 'c')) { got = 0; ok = false; note = 'need'; }
    }
    res[i] = { got, max, ok, ft, note, count, expected: expectedText(c) };
    e += got;
    per[c.sk] = per[c.sk] || [0, 0];
    per[c.sk][0] += got; per[c.sk][1] += max;
    if (got < max) lost.push(c.l);
  });
  return { e, t: totalOf(q), res, per, lost };
}

/** Score weight: each hint used costs a quarter, down to half; self-marking counts half again. */
export const hintWeight = (hints: number) => Math.max(0.5, 1 - 0.25 * hints);
