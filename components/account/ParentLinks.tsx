'use client';
import { useState } from 'react';
import { call, explain, type Me } from '@/lib/account';

/** Private links that let a parent see the student's progress without an account. */
export default function ParentLinks({ me, onChange }: { me: Me; onChange: () => Promise<void> }) {
  const [label, setLabel] = useState('');
  const [copied, setCopied] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const act = async (f: () => Promise<unknown>) => {
    setBusy(true); setError('');
    try { await f(); await onChange(); } catch { setError(explain()); }
    setBusy(false);
  };
  // The code sits after the #, so it is not sent to the web server or kept in its logs.
  const address = (token: string) => `${window.location.origin}/parent#${token}`;
  const message = (token: string) => `https://wa.me/?text=${encodeURIComponent(`You can follow my Additional Mathematics practice here: ${address(token)}`)}`;
  return (
    <section>
      <h3>Share with a parent or guardian</h3>
      <p>They get a private link and need no account. It shows how much you practise, your scores and your weak topics. It never shows your answers, and you can turn it off at any time.</p>
      <ul className="todo">
        {me.links.map((l) => (
          <li key={l.token}>
            <span><b>{l.label}</b> <span className="small">{l.opened_at ? `last opened ${new Date(l.opened_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}` : 'not opened yet'}</span></span>
            <a href={message(l.token)} target="_blank" rel="noreferrer">Send on WhatsApp</a>
            <button className="linkish" onClick={() => void navigator.clipboard.writeText(address(l.token)).then(() => setCopied(l.token), () => window.prompt('Copy this link', address(l.token)))}>{copied === l.token ? 'Copied' : 'Copy link'}</button>
            <button className="linkish" disabled={busy} onClick={() => { if (window.confirm(`Turn off the link for ${l.label}? It will stop working.`)) void act(() => call('remove_parent_link', { p_token: l.token })); }}>Turn off</button>
          </li>
        ))}
      </ul>
      {me.links.length < 2 && (
        <form className="find" onSubmit={(e) => { e.preventDefault(); void act(async () => { await call('add_parent_link', { p_label: label }); setLabel(''); }); }}>
          <label className="pick">Who is it for?<input type="text" value={label} maxLength={40} placeholder="Mum" onChange={(e) => setLabel(e.target.value)} /></label>
          <button className="btn" disabled={busy || !label.trim()}>Make a link</button>
        </form>
      )}
      {error && <p role="alert" className="box">{error}</p>}
    </section>
  );
}
