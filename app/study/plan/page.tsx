import Link from 'next/link';
import PlanView from '@/components/study/PlanView';

export const metadata = { title: 'Study plan' };

export default function Page() {
  return (
    <>
      <Link href="/study" className="back">← Study tools</Link>
      <h2>Study plan</h2>
      <PlanView />
    </>
  );
}
