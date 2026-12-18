import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import QuestionList from '@/components/QuestionList';
import { chapter as getChapter, chapters, SUBJECTS } from '@/lib/content';
import { totalOf } from '@/lib/engine';

export const dynamicParams = false;
export function generateStaticParams() {
  return chapters().map((c) => ({ chapter: c.id }));
}

const plain = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const short = (s: string) => (s.length > 110 ? s.slice(0, 107) + '…' : s);

export async function generateMetadata({ params }: { params: Promise<{ chapter: string }> }) {
  const c = getChapter((await params).chapter);
  return { title: c ? `Chapter ${c.ch}: ${c.title}` : 'Chapter' };
}

export default async function ChapterPage({ params }: { params: Promise<{ chapter: string }> }) {
  const c = getChapter((await params).chapter);
  if (!c) notFound();
  const rows = c.q.map((q) => ({
    id: q.id, slug: q.id.toLowerCase(), paper: q.p, sk: q.sk, total: totalOf(q), stem: short(plain(q.stem)),
  }));
  return (
    <>
      <Link href="/practice" className="back">← All chapters</Link>
      <h2>{SUBJECTS[c.subject].name} · Year {c.year}, Chapter {c.ch}: {c.title}</h2>
      {c.book && <p className="small"><a href={c.book}>Read this chapter in the online textbook</a></p>}
      <Suspense>
        <QuestionList rows={rows} skills={c.skills} />
      </Suspense>
    </>
  );
}
