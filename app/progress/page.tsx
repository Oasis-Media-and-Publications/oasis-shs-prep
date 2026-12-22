import ProgressView from '@/components/ProgressView';
import { questionMeta } from '@/lib/meta';

export const metadata = { title: 'My progress' };

export default function ProgressPage() {
  return (
    <>
      <h2>My progress</h2>
      <ProgressView meta={questionMeta()} />
    </>
  );
}
