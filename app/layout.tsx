import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import './globals.css';
import SWRegister from '@/components/SWRegister';
import HashRedirect from '@/components/HashRedirect';
import Nav, { AccountLink } from '@/components/Nav';
import SyncStatus from '@/components/SyncStatus';

export const metadata: Metadata = {
  title: { default: 'Oasis SHS Prep', template: '%s · Oasis SHS Prep' },
  description: 'The SHS Additional Mathematics textbook, WASSCE-style practice questions and timed mock papers, for Ghana\'s new curriculum.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icons/icon-192.png', apple: '/icons/icon-192.png' },
};
export const viewport: Viewport = { themeColor: '#1d46c4', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lexend:wght@500;600;700&family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&display=swap" />
      </head>
      <body>
        <header className="top">
          <div className="in">
            <div className="brandrow">
              <h1><Link href="/" style={{ color: '#fff', textDecoration: 'none' }}>Oasis SHS Prep</Link></h1>
              <AccountLink />
            </div>
            <p>Additional Mathematics textbook, practice and mock papers · new NaCCA curriculum</p>
            <Nav />
          </div>
        </header>
        <main className="wrap">{children}</main>
        <div className="wrap"><SyncStatus /></div>
        <SWRegister />
        <HashRedirect />
      </body>
    </html>
  );
}
