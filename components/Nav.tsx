'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAccount } from '@/lib/account';
import { accountsOpen } from '@/lib/account-config';

const LINKS = [
  { href: '/', label: 'Home', match: (p: string) => p === '/' },
  { href: '/study', label: 'Study tools', match: (p: string) => p.startsWith('/study') },
  { href: '/practice', label: 'Practice', match: (p: string) => p.startsWith('/practice') || p.startsWith('/c/') || p.startsWith('/q/') },
  { href: '/mock', label: 'Mock papers', match: (p: string) => p.startsWith('/mock') },
  { href: '/progress', label: 'My progress', match: (p: string) => p.startsWith('/progress') },
];

/** Site navigation. The textbook is a separate static page, so it uses a plain link. */
export default function Nav() {
  const p = usePathname() || '/';
  return (
    <nav>
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href} className={l.match(p) ? 'on' : undefined}>{l.label}</Link>
      ))}
      <a href="/book/">Textbook</a>
    </nav>
  );
}

/** Sits beside the site name, so the menu below stays on two lines on a phone. */
export function AccountLink() {
  const { acct } = useAccount();
  return accountsOpen ? <Link href="/account" className="acct">{acct ? 'My account' : 'Sign in'}</Link> : null;
}
