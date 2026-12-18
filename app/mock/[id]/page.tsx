import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import MockRunner from '@/components/MockRunner';
import { fixedPapers, randomSets } from '@/lib/mocks';

export const dynamicParams = false;
export function generateStaticParams() {
  return [...fixedPapers().map((p) => ({ id: p.id })), ...randomSets().map((r) => ({ id: r.id }))];
}
export const metadata = { title: 'Mock paper' };

export default async function MockPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const fixed = fixedPapers().find((p) => p.id === id);
  const set = randomSets().find((r) => r.id === id);
  if (!fixed && !set) notFound();
  return (
    <Suspense>
      <MockRunner id={id} title={fixed?.title ?? set!.title} fixed={fixed} pool={set?.chapters} />
    </Suspense>
  );
}
