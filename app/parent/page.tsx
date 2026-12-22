import ParentReport from '@/components/account/ParentReport';
import { chapterOf } from '@/components/account/Report';
import { questionMeta } from '@/lib/meta';

export const metadata = { title: 'Progress for parents', robots: { index: false }, referrer: 'no-referrer' as const };
export default function ParentPage() { return <ParentReport of={chapterOf(questionMeta())} />; }
