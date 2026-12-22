import Link from 'next/link';
import Check from '@/components/study/Check';

export const metadata = { title: 'Weak-topic check' };

export default function Page() {
  return (
    <>
      <Link href="/study" className="back">← Study tools</Link>
      <h2>Weak-topic check</h2>
      <Check />
    </>
  );
}
