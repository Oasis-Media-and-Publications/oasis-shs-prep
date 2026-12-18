import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async rewrites() {
    // The online textbook is a static site in public/book; serve its index page at /book.
    return [
      { source: '/book', destination: '/book/index.html' },
      { source: '/book/', destination: '/book/index.html' },
    ];
  },
  async headers() {
    // The service worker must not be cached by the browser, so updates reach students quickly.
    return [{ source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] }];
  },
};
export default nextConfig;
