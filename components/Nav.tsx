'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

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
