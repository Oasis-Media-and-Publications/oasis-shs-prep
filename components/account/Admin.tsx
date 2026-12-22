'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { call, explain, whoAmI, type Me } from '@/lib/account';
import { accountsOpen } from '@/lib/account-config';
import Report, { type ChapterOf, type ReportData } from './Report';

type Stats = { students: number; new_week: number; active_week: number; answers_week: number };
type Student = { id: string; name: string; year: number | null; school: string | null; email: string | null; created_at: string; seen_at: string; answers: number; admin: boolean };
const PAGE = 50;
const day = (t: string) => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** Student list and progress, for the people who run the site. The database checks admin access on every call. */
export default function Admin({ of }: { of: ChapterOf }) {
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [stats, setStats] = useState<Stats | null>(null);
  const [list, setList] = useState<Student[]>([]);
  const [more, setMore] = useState(false);
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState<Student | null>(null);
  const [report, setReport] = useState<ReportData | null>(null);
  const [error, setError] = useState('');

  const act = useCallback(async (f: () => Promise<unknown>) => { setError(''); try { await f(); } catch { setError(explain()); } }, []);
  const find = useCallback(async (q: string, from: number) => {
    const rows = await call<Student[]>('admin_students', { p_search: q.trim(), p_offset: from });
    setMore(rows.length > PAGE);
    setList((old) => [...(from ? old : []), ...rows.slice(0, PAGE)]);
  }, []);
  useEffect(() => {
    if (!accountsOpen) { setMe(null); return; }
    void act(async () => {
      const m = await whoAmI(); setMe(m);
      if (m?.admin) { setStats(await call<Stats>('admin_stats')); await find('', 0); }
    });
  }, [act, find]);

  const alert = error && <p role="alert" className="box">{error}</p>;
  if (me === undefined) return alert || <p className="wait">Loading…</p>;
  if (!me?.admin) return <p>This page is for admins. <Link href="/account">Sign in</Link> with an admin account to see it.</p>;

  const show = (s: Student) => { setOpen(s); setReport(null); window.scrollTo(0, 0); void act(async () => setReport(await call<ReportData>('admin_report', { p_user: s.id }))); };
  const back = () => { setOpen(null); void act(() => find(search, 0)); };
  if (open) return (
    <>
      <button className="back" onClick={back}>← All students</button>
      <h3>{open.name}</h3>
      <p className="small">{[open.email, open.school, `joined ${day(open.created_at)}`, open.admin && 'admin'].filter(Boolean).join(' · ')}</p>
      {alert}
      {report ? <Report data={report} of={of} /> : !error && <p className="wait">Loading…</p>}
      {open.id !== me.id && (
        <div className="act">
          <button className="btn ghost" onClick={() => {
            if (window.confirm(open.admin ? `Remove admin access from ${open.name}?` : `Make ${open.name} an admin? They will see every student's details and progress.`))
              void act(async () => { await call('admin_set_admin', { p_user: open.id, p_on: !open.admin }); setOpen({ ...open, admin: !open.admin }); });
          }}>{open.admin ? 'Remove admin access' : 'Make admin'}</button>
          {!open.admin && <button className="btn ghost" onClick={() => {
            if (window.confirm(`Delete ${open.name}'s account and all their progress? This cannot be undone.`))
              void act(async () => { await call('admin_delete_student', { p_user: open.id }); back(); });
          }}>Delete account</button>}
        </div>
      )}
    </>
  );
  return (
    <>
      {alert}
      {stats && (
        <dl className="stats">
          <div><dt>Accounts</dt><dd>{stats.students}</dd></div>
          <div><dt>New in the last 7 days</dt><dd>{stats.new_week}</dd></div>
          <div><dt>Active in the last 7 days</dt><dd>{stats.active_week}</dd></div>
          <div><dt>Questions answered in the last 7 days</dt><dd>{stats.answers_week}</dd></div>
        </dl>
      )}
      <form className="find" onSubmit={(e) => { e.preventDefault(); void act(() => find(search, 0)); }}>
        <label className="pick">Find by name, school or email<input type="search" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
        <button className="btn">Find</button>
      </form>
      <div className="list">
        {list.map((s) => (
          <button key={s.id} className="card" onClick={() => show(s)}>
            <div className="id">{s.name}{s.admin ? ' (admin)' : ''}</div>
            <div className="st">{[s.year && `Year ${s.year}`, s.school, `${s.answers} answers`, `last active ${day(s.seen_at)}`].filter(Boolean).join(' · ')}</div>
          </button>
        ))}
      </div>
      {!list.length && <p>No students found.</p>}
      {more && <div className="act"><button className="btn ghost" onClick={() => void act(() => find(search, list.length))}>Show more</button></div>}
    </>
  );
}
