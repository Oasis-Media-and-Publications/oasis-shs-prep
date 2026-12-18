import { notFound } from 'next/navigation';
import QuestionView from '@/components/QuestionView';
import { chapters, findQuestion } from '@/lib/content';

export const dynamicParams = false;
export function generateStaticParams() {
  return chapters().flatMap((c) => c.q.map((q) => ({ id: q.id.toLowerCase() })));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const f = findQuestion((await params).id);
  return { title: f ? `${f.question.id} · ${f.chapter.title}` : 'Question' };
}

export default async function QuestionPage({ params }: { params: Promise<{ id: string }> }) {
  const f = findQuestion((await params).id);
  if (!f) notFound();
  const { chapter: c, question } = f;
  const i = c.q.findIndex((q) => q.id === question.id);
  const next = c.q[i + 1]?.id.toLowerCase();
  const info = { id: c.id, title: c.title, ch: c.ch, book: c.book, skills: c.skills, ideas: c.ideas, subject: c.subject };
  return <QuestionView key={question.id} chapter={info} question={question} next={next} />;
}
