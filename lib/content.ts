import 'server-only';
import fs from 'node:fs';
import path from 'node:path';
import type { Chapter, Question } from './types';

const DIR = path.join(process.cwd(), 'content');

let cache: Chapter[] | null = null;

/** All chapters, read from content/*.json at build time, in subject, year and chapter order. */
export function chapters(): Chapter[] {
  if (cache) return cache;
  cache = fs
    .readdirSync(DIR)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as Chapter)
    // Additional Mathematics chapters open in the online textbook served by this app at /book.
    .map((c) => (c.subject === 'am' ? { ...c, book: `/book/#${c.id.replace(/^am-/, '')}` } : c))
    .sort((a, b) => a.subject.localeCompare(b.subject) || a.year - b.year || a.ch - b.ch);
  return cache;
}

export const SUBJECTS = {
  am: { name: 'Additional Mathematics', short: 'Add Maths' },
  m: { name: 'Mathematics', short: 'Mathematics' },
} as const;
export type SubjectKey = keyof typeof SUBJECTS;

export const chapter = (id: string) => chapters().find((c) => c.id === id);

export function findQuestion(id: string): { chapter: Chapter; question: Question } | undefined {
  const lid = id.toLowerCase();
  for (const c of chapters()) {
    const q = c.q.find((x) => x.id.toLowerCase() === lid);
    if (q) return { chapter: c, question: q };
  }
  return undefined;
}

export const questionSlug = (id: string) => id.toLowerCase();
