'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { startSync, useAccount } from '@/lib/account';

/** The page footer, which says where progress is saved. Also starts syncing for signed-in students. */
export default function SyncStatus() {
  const { acct, status } = useAccount();
  const path = usePathname() || '/';
  useEffect(startSync, []);
  // Parents and admins are looking at someone else's progress.
  if (/^\/(parent|admin)/.test(path)) return <p className="foot"><Link href="/privacy">Privacy</Link></p>;
  return (
    <p className="foot">
      Works offline once installed.{' '}
      {!acct ? 'Your progress is saved on this device.'
        : status === 'signin' ? <>Your progress is saved on this device only. <Link href="/account">Sign in again</Link> to save it to your account.</>
          : status === 'offline' ? 'You are offline. Your progress is saved on this device and goes to your account when you reconnect.'
            : status === 'failed' ? 'Your progress is saved on this device, but it could not be saved to your account. We will try again.'
              : 'Your progress is saved to your account.'}
      {' '}<Link href="/privacy">Privacy</Link>
    </p>
  );
}
