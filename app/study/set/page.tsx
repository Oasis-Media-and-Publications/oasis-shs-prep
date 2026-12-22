import Link from 'next/link';
import { Suspense } from 'react';
import PracticeSet from '@/components/study/PracticeSet';

export const metadata = { title: 'Practice set' };

export default function Page() {
  return (
    <>
      <Link href="/study" className="back">← Study tools</Link>
      <h2>Practice set</h2>
      <Suspense><PracticeSet /></Suspense>
    </>
  );
}
