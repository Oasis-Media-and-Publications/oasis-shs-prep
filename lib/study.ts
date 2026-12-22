/** Study tools: which questions to give a student next, and which chapters to plan. Pure functions, all run on the device. */
import { AREAS, areaOf } from './areas';
import { rng } from './mock';

export type Via = 'q' | 'set' | 'daily' | 'check' | 'mock';
/** One try at one question: f is the share of marks earned, w how much the try counts, s is set once it is saved to the account. */
export type Try = { id: string; f: number; w: number; at: number; via: Via; s?: 1 };
export type PoolQ = { id: string; ch: string; sk: string; dok: number; stem: string; o: string[]; k: number; sol: string };
export type PoolChapter = { id: string; year: number; ch: number; title: string; skills: Record<string, string> };
/** q: objective questions; of: the chapter of every question, written ones and the sample paper included. */
export type Pool = { q: PoolQ[]; ch: PoolChapter[]; of: Record<string, string> };

const DAY = 864e5;
/** Day number in the student's own time zone. */
export const dayNo = (t: number) => Math.floor((t - new Date(t).getTimezoneOffset() * 6e4) / DAY);
export const isoDay = (t: number) => new Date(dayNo(t) * DAY).toISOString().slice(0, 10);
export const isoToDay = (s: string) => Math.floor(Date.parse(s + 'T00:00:00Z') / DAY);
export const bookLink = (chapter: string) => `/book/#${chapter.replace(/^am-/, '')}`;

function shuffle<T>(xs: T[], r: () => number) {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function group<T>(xs: T[], key: (x: T) => string) {
  const m = new Map<string, T[]>();
  for (const x of xs) { const k = key(x); m.set(k, [...(m.get(k) ?? []), x]); }
  return [...m.values()];
}
/** Takes n items one group at a time, so no group dominates. */
function roundRobin<T>(groups: T[][], n: number) {
  const out: T[] = [];
  for (let i = 0; out.length < n && groups.some((g) => g.length > i); i++)
    for (const g of groups) if (i < g.length && out.length < n) out.push(g[i]);
  return out;
}
const lastSeen = (log: Try[]) => {
  const m = new Map<string, number>();
  for (const t of log) m.set(t.id, Math.max(m.get(t.id) ?? 0, t.at));
  return m;
};
/** Unseen questions first, then the ones seen longest ago. */
const freshest = (qs: PoolQ[], seen: Map<string, number>, r: () => number) =>
  shuffle(qs, r).sort((a, b) => (seen.get(a.id) ?? 0) - (seen.get(b.id) ?? 0));

/** A set of n questions spread across chapters. Returns fewer if the pool is smaller. */
export function pickSet(qs: PoolQ[], n: number, log: Try[], seed: number): PoolQ[] {
  const r = rng(seed), seen = lastSeen(log);
  const groups = shuffle(group(freshest(qs, seen, r), (q) => q.ch), r);
  // Within a round, chapters whose next question is unseen go first.
  const out: PoolQ[] = [];
  for (let i = 0; out.length < n && groups.some((g) => g.length > i); i++) {
    const round = groups.flatMap((g) => (g[i] ? [g[i]] : [])).sort((a, b) => (seen.get(a.id) ?? 0) - (seen.get(b.id) ?? 0));
    out.push(...round.slice(0, n - out.length));
  }
  return shuffle(out, r);
}

/** Questions for the weak-topic check: the same number from each area, from as many chapters as possible, easiest first. */
export function pickCheck(qs: PoolQ[], n: number, log: Try[], seed: number): PoolQ[] {
  const r = rng(seed), seen = lastSeen(log);
  const areas = AREAS.map((a) => {
    const byChapter = shuffle(group(freshest(qs.filter((q) => areaOf(q.ch) === a.id), seen, r), (q) => q.ch), r);
    return roundRobin(byChapter, Infinity);
  }).filter((g) => g.length);
  return roundRobin(shuffle(areas, r), n).sort((a, b) => a.dok - b.dok);
}

export type AreaScore = { id: string; title: string; ok: number; n: number; chapters: string[] };
/** Scores a check by area, weakest first. Chapters with a missed question are listed, the ones missed most first. */
export function scoreCheck(items: { ch: string; ok: boolean }[]): AreaScore[] {
  return AREAS.map((a) => {
    const mine = items.filter((x) => areaOf(x.ch) === a.id);
    const missed = new Map<string, number>();
    for (const x of mine) if (!x.ok) missed.set(x.ch, (missed.get(x.ch) ?? 0) + 1);
    return {
      id: a.id, title: a.title, ok: mine.filter((x) => x.ok).length, n: mine.length,
      chapters: [...missed].sort((x, y) => y[1] - x[1] || a.chapters.indexOf(x[0]) - a.chapters.indexOf(y[0])).map(([c]) => c),
    };
  }).filter((a) => a.n).sort((a, b) => a.ok / a.n - b.ok / b.n || b.n - a.n);
}

/** Days to wait before a missed question returns, by how many times in a row it has since been right. */
const WAIT = [1, 3, 7, 21];
/** Questions the student got wrong that are due again, longest overdue first. */
export function dueMistakes(log: Try[], now: number): string[] {
  const by = new Map<string, Try[]>();
  for (const t of log) by.set(t.id, [...(by.get(t.id) ?? []), t]);
  const due: { id: string; late: number }[] = [];
  for (const [id, ts] of by) {
    ts.sort((a, b) => a.at - b.at);
    let right = 0;
    while (right < ts.length && ts[ts.length - 1 - right].f >= 1) right++;
    if (right === ts.length || right >= WAIT.length) continue; // never missed, or learnt
    const late = dayNo(now) - dayNo(ts[ts.length - 1].at) - WAIT[right];
    if (late >= 0) due.push({ id, late });
  }
  return due.sort((a, b) => b.late - a.late || a.id.localeCompare(b.id)).map((x) => x.id);
}

export type Level = { score: number; n: number };
/** How well a student knows each chapter, from their last 12 tries in it. A few tries pull the score only part of the way from 50%. */
export function levels(log: Try[], chapterOf: (id: string) => string | undefined): Map<string, Level> {
  const by = new Map<string, Try[]>();
  for (const t of log) { const c = chapterOf(t.id); if (c) by.set(c, [...(by.get(c) ?? []), t]); }
  return new Map([...by].map(([c, ts]) => {
    const last = ts.sort((a, b) => b.at - a.at).slice(0, 12);
    const w = last.reduce((s, t) => s + t.w, 0);
    return [c, { score: (last.reduce((s, t) => s + t.f * t.w, 0) + 0.5) / (w + 1), n: last.length }];
  }));
}

/** Today's questions: up to six due mistakes, then new questions from the weakest chapters, at most two from each. */
export function pickDaily(qs: PoolQ[], log: Try[], lv: Map<string, Level>, now: number, n = 10): PoolQ[] {
  const r = rng(dayNo(now)), byId = new Map(qs.map((q) => [q.id, q])), seen = lastSeen(log);
  const out = dueMistakes(log, now).flatMap((id) => byId.get(id) ?? []).slice(0, 6);
  const used = new Set(out.map((q) => q.id));
  // Anything answered in the last two days is left out, unless nothing else remains.
  const rest = qs.filter((q) => !used.has(q.id));
  const older = rest.filter((q) => !seen.has(q.id) || dayNo(now) - dayNo(seen.get(q.id)!) > 2);
  const chapters = shuffle(group(freshest(older, seen, r), (q) => q.ch), r)
    .sort((a, b) => (lv.get(a[0].ch)?.score ?? 0.6) - (lv.get(b[0].ch)?.score ?? 0.6));
  for (const g of chapters) for (const q of g.slice(0, 2)) if (out.length < n) { out.push(q); used.add(q.id); }
  for (const q of shuffle(rest, r)) if (out.length < n && !used.has(q.id)) { out.push(q); used.add(q.id); }
  return out;
}

export type PlanItem = { id: string; sessions: number; part?: 'start' | 'finish' };
export type PlanWeek = { from: number; to: number; items: PlanItem[]; mock: boolean };
export type Plan = { weeks: PlanWeek[]; left: string[] };
const STRONG = 0.75;
export const isStrong = (l?: Level) => !!l && l.n >= 3 && l.score >= STRONG;
/** Study sessions a chapter needs: read it, work the examples, practise. Known chapters only need practice. */
export const sessionsFor = (l?: Level) => (isStrong(l) ? 1 : l && l.n >= 3 && l.score >= 0.5 ? 2 : 3);

/**
 * A week-by-week plan up to the day before the exam. Weak chapters come first, then chapters not yet
 * tried in book order, then strong ones. An earlier chapter in the same area is placed before a later
 * one that builds on it. The last weeks are kept for mock papers, and chapters that do not fit are listed.
 */
export function buildPlan(o: { today: number; exam: number; chapters: PoolChapter[]; perWeek: number; levels: Map<string, Level> }): Plan {
  const days = o.exam - o.today;
  if (days < 1) return { weeks: [], left: o.chapters.map((c) => c.id) };
  const count = Math.ceil(days / 7);
  const mocks = Math.min(3, Math.max(1, Math.floor(count / 4)));
  const lv = (id: string) => o.levels.get(id);
  const book = [...o.chapters].sort((a, b) => a.year - b.year || a.ch - b.ch);
  const rank = (c: PoolChapter) => (isStrong(lv(c.id)) ? 2 : lv(c.id) && lv(c.id)!.score < STRONG ? 0 : 1);
  const wanted = book.map((c, i) => ({ c, i })).sort((a, b) => rank(a.c) - rank(b.c)
    || (rank(a.c) === 1 ? 0 : lv(a.c.id)!.score - lv(b.c.id)!.score) || a.i - b.i).map((x) => x.c);
  const order: string[] = [];
  const place = (c: PoolChapter) => {
    if (order.includes(c.id)) return;
    for (const e of book) if (e !== c && areaOf(e.id) === areaOf(c.id) && book.indexOf(e) < book.indexOf(c) && !isStrong(lv(e.id)) && !isStrong(lv(c.id))) place(e);
    if (!order.includes(c.id)) order.push(c.id);
  };
  wanted.forEach(place);

  const weeks: PlanWeek[] = Array.from({ length: count }, (_, w) => ({
    from: o.today + 7 * w, to: Math.min(o.today + 7 * w + 6, o.exam - 1), items: [], mock: w >= count - mocks,
  }));
  const study = weeks.filter((w) => !w.mock);
  const room = study.map((w) => Math.max(1, Math.round((o.perWeek * (w.to - w.from + 1)) / 7)));
  const free = () => room.reduce((s, x) => s + x, 0);
  const left: string[] = [];
  let w = 0;
  for (const id of order) {
    let need = sessionsFor(lv(id));
    if (need > free()) { left.push(id); continue; } // never plan half a chapter
    const parts: PlanItem[] = [];
    while (need > 0) {
      if (!room[w]) { w++; continue; }
      const s = Math.min(need, room[w]);
      const item: PlanItem = { id, sessions: s };
      study[w].items.push(item); parts.push(item);
      room[w] -= s; need -= s;
    }
    if (parts.length > 1) { parts.forEach((p) => { p.part = 'finish'; }); parts[0].part = 'start'; }
  }
  return { weeks, left };
}

/** A plan item's key, unique within its plan: a chapter can run over several weeks. */
export const itemKey = (w: PlanWeek, x: PlanItem) => (x.part ? `${x.id}@${w.from}` : x.id);
export const mockKey = (w: PlanWeek) => `mock@${w.from}`;
/** Chapters whose last item is ticked. */
export function finishedChapters(plan: Plan, done: string[]): string[] {
  const last = new Map<string, string>();
  for (const w of plan.weeks) for (const x of w.items) last.set(x.id, itemKey(w, x));
  return [...last].filter(([, k]) => done.includes(k)).map(([id]) => id);
}

/** Marks earned in each of the last few weeks (seven-day blocks ending today), oldest first. Weeks with no work are left out. */
export function weekly(log: Try[], now: number, weeks = 6) {
  return Array.from({ length: weeks }, (_, i) => {
    const ago = weeks - 1 - i;
    const ts = log.filter((t) => Math.floor((dayNo(now) - dayNo(t.at)) / 7) === ago);
    const w = ts.reduce((s, t) => s + t.w, 0);
    return { ago, n: ts.length, pct: w ? Math.round((100 * ts.reduce((s, t) => s + t.f * t.w, 0)) / w) : 0 };
  }).filter((x) => x.n);
}

/** The same weekly figures from daily totals: [day number, questions, marks earned, marks available]. */
export function weeklyFromDays(days: [number, number, number, number][], now: number, weeks = 6) {
  return Array.from({ length: weeks }, (_, i) => {
    const ago = weeks - 1 - i;
    const ds = days.filter((d) => Math.floor((dayNo(now) - d[0]) / 7) === ago);
    const sum = (k: 1 | 2 | 3) => ds.reduce((s, d) => s + d[k], 0);
    return { ago, n: sum(1), pct: sum(3) ? Math.round((100 * sum(2)) / sum(3)) : 0 };
  }).filter((x) => x.n);
}
