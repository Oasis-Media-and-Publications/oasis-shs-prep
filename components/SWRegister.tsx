'use client';
import { useEffect } from 'react';

/** Registers the service worker that makes the app installable and usable offline. */
export default function SWRegister() {
  useEffect(() => {
    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => { /* offline support is optional */ });
    }
  }, []);
  return null;
}
