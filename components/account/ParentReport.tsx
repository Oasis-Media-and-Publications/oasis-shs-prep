'use client';
import { useEffect, useState } from 'react';
import { call, explain } from '@/lib/account';
import { accountsOpen } from '@/lib/account-config';
import Report, { type ChapterOf, type ReportData } from './Report';

/** What a parent sees when they open a private link. */
export default function ParentReport({ of }: { of: ChapterOf }) {
  const [data, setData] = useState<ReportData | null | undefined>(undefined);
  const [error, setError] = useState('');
  useEffect(() => {
    const open = () => {
      const token = window.location.hash.slice(1);
      if (!accountsOpen || !token) { setData(null); return; }
      call<ReportData | null>('parent_report', { p_token: token }).then((d) => { setData(d); setError(''); }, () => setError(explain()));
    };
    open();
    window.addEventListener('hashchange', open);
    return () => window.removeEventListener('hashchange', open);
  }, []);
  if (error) return <p role="alert">{error}</p>;
  if (data === undefined) return <p className="wait">Loading…</p>;
  if (!data) return <><h2>This link does not work</h2><p>It may have been turned off or copied incompletely. Ask the student to send you a new one.</p></>;
  return <><h2>{data.name}&apos;s Additional Mathematics practice</h2><Report data={data} of={of} /></>;
}
