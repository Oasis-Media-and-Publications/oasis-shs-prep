import Link from 'next/link';
import Daily from '@/components/study/Daily';

export const metadata = { title: 'Today\'s ten' };

export default function Page() {
  return (
    <>
      <Link href="/study" className="back">← Study tools</Link>
      <h2>Today&apos;s ten</h2>
      <Daily />
    </>
  );
}
