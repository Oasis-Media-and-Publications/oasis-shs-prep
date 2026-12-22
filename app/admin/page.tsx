import Admin from '@/components/account/Admin';
import { chapterOf } from '@/components/account/Report';
import { questionMeta } from '@/lib/meta';

export const metadata = { title: 'Admin', robots: { index: false } };
export default function AdminPage() { return <><h2>Admin</h2><Admin of={chapterOf(questionMeta())} /></>; }
