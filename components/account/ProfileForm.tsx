'use client';
import Link from 'next/link';
import { useState } from 'react';
import { call, explain, type Profile } from '@/lib/account';
import { Choice } from '../study/usePool';

/** Asks only for what the site uses. A new student must also confirm they may have an account. */
export default function ProfileForm({ profile, onSaved, onCancel }: { profile: Profile | null; onSaved: () => Promise<void>; onCancel?: () => void }) {
  const [name, setName] = useState(profile?.name ?? '');
  const [year, setYear] = useState(profile ? profile.year ?? 0 : -1);
  const [school, setSchool] = useState(profile?.school ?? '');
  const [agreed, setAgreed] = useState(Boolean(profile));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setError('');
    try {
      await call('save_profile', { p_name: name, p_year: year || null, p_school: school, p_agreed: agreed });
      await onSaved();
    } catch { setError(explain()); setBusy(false); }
  };
  return (
    <form onSubmit={save}>
      <h3>{profile ? 'Change my details' : 'Finish setting up your account'}</h3>
      <label className="pick">Your name<input type="text" value={name} maxLength={60} required autoComplete="name" onChange={(e) => setName(e.target.value)} /></label>
      <Choice label="Which year are you in?" value={year} options={[[1, 'SHS 1'], [2, 'SHS 2'], [3, 'SHS 3'], [0, 'None of these']]} onChange={setYear} />
      <label className="pick">School (you can leave this out)<input type="text" value={school} maxLength={80} onChange={(e) => setSchool(e.target.value)} /></label>
      {!profile && (
        <label className="agree"><input type="checkbox" className="tick" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /> <span>I am 18 or over, or my parent or guardian agrees to me having this account and has seen <Link href="/privacy" target="_blank">what is saved</Link>.</span></label>
      )}
      {error && <p role="alert" className="box">{error}</p>}
      <div className="act">
        <button className="btn" disabled={busy || !name.trim() || year < 0 || !agreed}>Save</button>
        {onCancel && <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>}
      </div>
    </form>
  );
}
