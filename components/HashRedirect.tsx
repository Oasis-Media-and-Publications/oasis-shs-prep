'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * Keeps old prototype links working: /#q-st-p1-001 opens /q/st-p1-001, and
 * /#am-y1-c02 opens that chapter. The online textbook links here this way.
 */
export default function HashRedirect() {
  const router = useRouter();
  useEffect(() => {
    const go = () => {
      const h = decodeURIComponent(window.location.hash.slice(1)).toLowerCase();
      if (h.startsWith('q-')) router.replace('/q/' + h.slice(2));
      else if (/^(am|m)-y\d-c\d\d/.test(h)) router.replace('/c/' + h);
    };
    go();
    window.addEventListener('hashchange', go);
    return () => window.removeEventListener('hashchange', go);
  }, [router]);
  return null;
}
