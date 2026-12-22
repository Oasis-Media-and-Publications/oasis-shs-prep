'use client';
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { deleteAccount, deviceHasProgress, explain, link, signIn, signOut, sync, useAccount, waiting, whoAmI, type Me } from '@/lib/account';
import { accountsOpen } from '@/lib/account-config';
import ParentLinks from './ParentLinks';
import ProfileForm from './ProfileForm';

/** Sign-in, then the student's own account page. */
export default function Account() {
  const { acct, status } = useAccount();
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    setError('');
    try { setMe(await whoAmI()); } catch { setMe(undefined); setError(explain()); }
  }, []);
  const act = async (f: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await f(); } catch { setError(explain()); }
    setBusy(false);
  };
  useEffect(() => {
    if (!accountsOpen) return;
    const failed = new URLSearchParams(window.location.search).has('error');
    void refresh().then(() => { if (failed) setError('Sign-in was not finished. Please try again.'); });
  }, [refresh]);

  // A profile with nothing on this device to ask about is linked straight away.
  const needsLink = Boolean(me?.profile && acct?.id !== me.id);
  const ask = needsLink && !acct && deviceHasProgress();
  useEffect(() => { if (me && needsLink && !ask) void link(me, true); }, [me, needsLink, ask]);

  if (!accountsOpen) return <p>Accounts are not open yet. Your progress is saved on this device.</p>;
  const alert = error && <p role="alert" className="box">{error}</p>;
  if (me === undefined) return error ? <>{alert}<div className="act"><button className="btn" onClick={refresh}>Try again</button></div></> : <p className="wait">Loading your account…</p>;

  if (!me) return (
    <>
      {alert}
      <p>Sign in to keep your progress safe. If you change or lose your phone, sign in on the new one and carry on from where you stopped.</p>
      <div className="act"><button className="btn" disabled={busy} onClick={() => act(signIn)}>Continue with Google</button></div>
      <p className="small">You can use everything on this site without an account. Read <Link href="/privacy">what we save and who can see it</Link>.</p>
    </>
  );
  if (!me.profile || editing) return (
    <>
      {alert}
      <ProfileForm profile={me.profile} onSaved={async () => { setEditing(false); await refresh(); }} onCancel={editing ? () => setEditing(false) : undefined} />
      {!me.profile && <p><button className="btn ghost" onClick={() => act(async () => { await signOut(); setMe(null); })}>Sign out</button></p>}
    </>
  );
  if (ask) return (
    <>
      {alert}
      <h3>Is the progress on this device yours?</h3>
      <p>Someone has already answered questions here without signing in.</p>
      <div className="act">
        <button className="btn" disabled={busy} onClick={() => act(() => link(me, true))}>Yes, add it to my account</button>
        <button className="btn ghost" disabled={busy} onClick={() => act(() => link(me, false))}>No, keep it separate</button>
      </div>
      <p className="small">If you choose No, that progress comes back on this device when you sign out.</p>
    </>
  );

  const leave = () => act(async () => {
    await sync();
    const n = waiting();
    if (n && !window.confirm('Some of your latest work has not reached your account and will be lost. Sign out anyway?')) return;
    await signOut(); setMe(null);
  });
  const { name, year, school } = me.profile;
  return (
    <>
      {alert}
      <p>Signed in as <b>{name}</b>{year ? `, Year ${year}` : ''}{school ? `, ${school}` : ''}. <button className="linkish" onClick={() => setEditing(true)}>Change my details</button></p>
      <p className="small" role="status">{status === 'syncing' ? 'Saving…' : status === 'saved' ? 'Everything on this device is saved to your account.' : status === 'offline' || status === 'failed' ? 'Your latest work is on this device but not in your account yet.' : ''}</p>
      <div className="act">
        <Link className="btn" href="/progress">My progress</Link>
        {me.admin && <Link className="btn ghost" href="/admin">Admin page</Link>}
        <button className="btn ghost" disabled={busy} onClick={leave}>Sign out</button>
      </div>
      <p className="small">On a shared phone or school computer, sign out when you finish. Your progress is then removed from that device but stays in your account.</p>
      <ParentLinks me={me} onChange={refresh} />
      {!me.admin && (
        <details className="box">
          <summary><b>Delete my account</b></summary>
          <p>This removes your details, progress and parent links for good. It cannot be undone.</p>
          <button className="btn ghost" disabled={busy} onClick={() => { if (window.confirm('Delete your account and all your progress for good?')) void act(async () => { await deleteAccount(); setMe(null); }); }}>Delete my account</button>
        </details>
      )}
    </>
  );
}
