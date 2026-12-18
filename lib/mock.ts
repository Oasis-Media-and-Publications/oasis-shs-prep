/** Timed mock papers in the WASSCE format: Paper 1 (40 objective questions) and Paper 2 (Sections A and B). */
import type { Chapter } from './types';

export type MockMcq = { id: string; dok?: number; strand?: string; stem: string; o: string[]; k: number };
export type SchemeLine = { l: string; m: string[] };
export type MockWritten = { id: string; sec: 'A' | 'B'; marks: number; stem: string; scheme: SchemeLine[]; sol?: string; from?: string };
export type MockPaper = { id: string; title: string; note?: string; p1: MockMcq[]; p2: MockWritten[]; random?: boolean; free?: boolean };

/** Exam rules. Timings follow the current WASSCE Additional (Elective) Mathematics timetable; change here if WAEC changes them. */
export const RULES = {
  p1: { minutes: 90, label: 'Paper 1 (objective)', count: 40 },
  p2: { minutes: 150, label: 'Paper 2 (theory)', sectionA: 8, sectionB: 7, answerB: 4 },
};

export const markValue = (m: string) => +m.slice(1);
export const schemeTotal = (s: SchemeLine[]) => s.reduce((t, l) => t + l.m.reduce((u, m) => u + markValue(m), 0), 0);

/** Small seeded random generator, so a random paper stays the same if the page is reloaded. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffle<T>(xs: T[], r: () => number) {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/** Takes n items, spread as evenly as possible across groups (chapters). */
function spread<T>(groups: T[][], n: number, r: () => number) {
  const gs = shuffle(groups.map((g) => shuffle(g, r)), r).filter((g) => g.length);
  const out: T[] = [];
  for (let round = 0; out.length < n && gs.some((g) => g.length > round); round++)
    for (const g of gs) if (g[round] && out.length < n) out.push(g[round]);
  return out;
}

/** Builds a random paper from the question bank, for the given chapters. Paper 1 aims for the 30/40/30 DoK split where the bank allows. */
export function randomPaper(id: string, title: string, chapters: Chapter[], seed: number): MockPaper {
  const r = rng(seed);
  const mcqs = chapters.map((c) => c.q.flatMap((q) => (q.p === 'P1' ? [{ id: q.id, dok: q.dok, stem: q.stem, o: q.o.map((x) => x[0]), k: q.k, strand: c.title }] : [])));
  const want = { 1: 12, 2: 16, 3: 12 } as Record<number, number>;
  let p1: MockMcq[] = [];
  for (const d of [3, 2, 1]) p1.push(...spread(mcqs.map((g) => g.filter((q) => (q.dok ?? 1) === d)), want[d], r));
  if (p1.length < RULES.p1.count) {
    const used = new Set(p1.map((q) => q.id));
    p1.push(...spread(mcqs.map((g) => g.filter((q) => !used.has(q.id))), RULES.p1.count - p1.length, r));
  }
  p1 = shuffle(p1, r).sort((a, b) => (a.dok ?? 1) - (b.dok ?? 1));
  const written = (sec: 'A' | 'B') => chapters.map((c) => c.q.flatMap((q) => (q.p === sec ? [{
    id: q.id, sec, marks: c.marks[sec], stem: q.stem, sol: q.sol, from: `Chapter ${c.ch}: ${c.title}`,
    scheme: q.c.map((x) => ({ l: x.l, m: x.m })),
  }] : [])));
  const p2 = [...spread(written('A'), RULES.p2.sectionA, r), ...spread(written('B'), RULES.p2.sectionB, r)];
  return { id, title, p1, p2, random: true };
}
