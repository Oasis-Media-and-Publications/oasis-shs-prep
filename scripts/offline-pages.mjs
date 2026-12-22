// Writes public/offline-pages.json: every page the service worker caches on install.
import fs from 'node:fs';
const pages = ['/', '/practice', '/progress', '/mock', '/study', '/study/check', '/study/set', '/study/daily', '/study/plan', '/account', '/privacy', '/pool.json'];
const years = new Set();
for (const f of fs.readdirSync('content').filter((f) => f.endsWith('.json'))) {
  const c = JSON.parse(fs.readFileSync(`content/${f}`, 'utf8'));
  if (c.subject === 'am') years.add(c.year);
  pages.push(`/c/${c.id}`, ...c.q.map((q) => `/q/${q.id.toLowerCase()}`));
}
for (const y of years) pages.push(`/mock/am-y${y}-random`);
if (years.size > 1) pages.push('/mock/am-all-random');
if (fs.existsSync('content/mocks'))
  for (const f of fs.readdirSync('content/mocks').filter((f) => f.endsWith('.json'))) pages.push('/mock/' + f.replace('.json', ''));
// The online textbook's shell (public/book). Chapters, figures and fonts are cached when first opened,
// so installing the app doesn't download all 5 MB of the book at once.
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
if (fs.existsSync('public/book')) pages.push('/book/', ...walk('public/book').map((f) => f.slice('public'.length)).filter((f) => !f.endsWith('/index.html') && !/^\/book\/(ch|fig)\//.test(f) && !/\.(woff2?|ttf)$/.test(f) && f !== '/book/search.json'));
fs.writeFileSync('public/offline-pages.json', JSON.stringify(pages));
console.log(`offline-pages.json: ${pages.length} pages`);
