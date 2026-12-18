import type { Metadata, Viewport } from 'next';
import Link from 'next/link';
import './globals.css';
import SWRegister from '@/components/SWRegister';
import HashRedirect from '@/components/HashRedirect';

export const metadata: Metadata = {
  title: { default: 'WASSCE Question Bank', template: '%s · WASSCE Question Bank' },
  description: 'WASSCE-style Additional Mathematics and Mathematics practice for SHS students, marked step by step the way WAEC examiners mark.',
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
            <h1><Link href="/" style={{ color: '#fff', textDecoration: 'none' }}>WASSCE Question Bank</Link></h1>
            <p>Additional Mathematics and Mathematics · NaCCA curriculum · marked the WAEC way</p>
            <nav>
              <Link href="/">Practice</Link>
              <Link href="/mock">Mock papers</Link>
              <Link href="/progress">My progress</Link>
              <a href="/book/">Textbook</a>
            </nav>
          </div>
        </header>
        <main className="wrap">{children}</main>
        <div className="wrap"><p className="foot">Works offline once installed. Your progress is saved on this device.</p></div>
        <SWRegister />
        <HashRedirect />
      </body>
    </html>
  );
}
