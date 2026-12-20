{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const app = $('#app');
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('shsam-' + k)) ?? d } catch (e) { return d } },
  set(k, v) { try { localStorage.setItem('shsam-' + k, JSON.stringify(v)) } catch (e) {} }
};
const done = store.get('done', {});
let TOPICS = {}; const BANK = 'https://claude.ai/artifact/KyqwNiDtHRzizDfoppEsqg';
let TOC = [], year = store.get('year', 1);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const chDone = c => c.qids ? c.qids.filter(q => done[q]).length : 0;

async function boot() {
  try { TOC = await (await fetch('toc.json')).json(); } catch (e) { app.innerHTML = '<div class="wrap"><p>Could not load the contents.</p></div>'; return; }
  try { (await (await fetch('topics.json')).json()).chapters.forEach(t => TOPICS[t.id] = t); } catch (e) {}
  addEventListener('hashchange', route); route();
}
function route() {
  const [id, sec] = decodeURIComponent(location.hash.slice(1)).split('/');
  const ch = TOC.find(c => c.id === id && c.ready);
  if (ch) chapter(ch, sec); else contents(id === 'find');
  scrollTo(0, 0);
}

/* ---------- full-text search ---------- */
let INDEX = null;
const loadIndex = async () => { if (!INDEX) { try { INDEX = await (await fetch('search.json')).json(); } catch (e) { INDEX = []; } } return INDEX; };
const fold = s => s.toLowerCase().replace(/[’‘]/g, "'");
const terms = q => fold(q).split(/\s+/).filter(t => t.length > 1);
const reEsc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function findText(q) {
  const ts = terms(q); if (!ts.length || !INDEX) return [];
  const res = [];
  for (const [cid, sid, title, text] of INDEX) {
    const T = fold(title), X = fold(text);
    if (!ts.every(t => T.includes(t) || X.includes(t))) continue;
    let score = 0;
    for (const t of ts) { if (T.includes(t)) score += 20; let i = -1, n = 0; while ((i = X.indexOf(t, i + 1)) >= 0 && n < 20) n++; score += n; }
    res.push({ cid, sid, title, text, score });
  }
  return res.sort((a, b) => b.score - a.score).slice(0, 30);
}
const markTerms = (html, ts) => ts.reduce((h, t) => h.replace(new RegExp('(' + reEsc(esc(t)) + ')', 'gi'), '<mark>$1</mark>'), html);
function snippet(text, q) {
  const ts = terms(q), X = fold(text); let at = -1;
  for (const t of ts) { const i = X.indexOf(t); if (i >= 0 && (at < 0 || i < at)) at = i; }
  const a = Math.max(0, at - 70), piece = (a ? '… ' : '') + text.slice(a, a + 220) + (a + 220 < text.length ? ' …' : '');
  return markTerms(esc(piece), ts);
}
function highlightIn(el, q) {
  const ts = terms(q); if (!ts.length) return null;
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('.katex, button, script, mark') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
  const nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  let first = null;
  for (const n of nodes) {
    const v = fold(n.nodeValue); let best = -1, len = 0;
    for (const t of ts) { const i = v.indexOf(t); if (i >= 0 && (best < 0 || i < best)) { best = i; len = t.length; } }
    if (best < 0) continue;
    const r = n.splitText(best); r.splitText(len);
    const m = document.createElement('mark'); m.textContent = r.nodeValue; r.replaceWith(m);
    if (!first) first = m;
  }
  return first;
}

/* ---------- contents ---------- */
function contents(focus) {
  document.title = 'SHS Additional Mathematics';
  const ready = TOC.filter(c => c.ready), tq = ready.reduce((a, c) => a + c.questions, 0), dq = ready.reduce((a, c) => a + chDone(c), 0);
  const last = store.get('last', null), lc = last && TOC.find(c => c.id === last && c.ready);
  app.innerHTML = `
  <header class="top"><div class="wrap"><span>SHS Additional Mathematics</span><span>New NaCCA curriculum</span></div></header>
  <div class="band"><div class="wrap">
    <div class="kick">Interactive textbook · Years 1 to 3</div>
    <h1>SHS Additional Mathematics</h1>
    <p>Worked examples that open one step at a time, exercises you can check yourself, diagrams you can move, and WASSCE-style practice in every chapter.</p>
    <div class="row">${lc ? `<button id="cont">Continue: ${esc(lc.title)}</button>` : ready[0] ? `<button id="cont">Start with ${esc(ready[0].title)}</button>` : ''}</div>
    <div class="stats"><div><b>${ready.length}</b><span>chapters ready</span></div><div><b>${dq} / ${tq}</b><span>exercise questions done</span></div></div>
  </div></div>
  <main class="wrap">
    <div class="years" role="tablist">${[1, 2, 3].map(y => `<button class="ghost yr" role="tab" data-y="${y}" aria-pressed="${y === year}">Year ${y}</button>`).join('')}
      <input id="search" type="search" placeholder="Search the book, e.g. partial fractions" aria-label="Search the book"></div>
    <div class="list" id="list"></div>
    <div id="hits"></div>
  </main>
  <footer class="wrap">Sample online edition. Your progress is saved in this browser only.</footer>`;
  const draw = async () => {
    const raw = ($('#search').value || '').trim(), q = raw.toLowerCase();
    sessionStorage.setItem('shsam-q', raw);
    const items = TOC.filter(c => q ? (c.title + ' ' + (c.sections || []).join(' ')).toLowerCase().includes(q) : c.year === year);
    const hb = $('#hits');
    if (raw.length < 3) hb.innerHTML = '';
    else {
      if (!INDEX) { hb.innerHTML = '<p class="m">Searching…</p>'; await loadIndex(); if (!$('#search') || $('#search').value.trim() !== raw) return; }
      const hs = findText(raw);
      hb.innerHTML = hs.length ? `<h2 class="hh">Found in the text (${hs.length}${hs.length === 30 ? '+' : ''})</h2>` + hs.map(h => {
        const c = TOC.find(x => x.id === h.cid);
        return `<a class="hit" href="#${h.cid}/${h.sid}"><div class="m">Year ${c.year} · Chapter ${c.n}: ${esc(c.title)}</div><div class="t">${markTerms(esc(h.title), terms(raw))}</div><p>${snippet(h.text, raw)}</p></a>`;
      }).join('') : '<p class="m">No matches in the text. Try fewer or different words.</p>';
    }
    $('#list').innerHTML = items.map(c => {
      const pct = c.ready && c.questions ? Math.round(chDone(c) / c.questions * 100) : 0;
      return `<a class="card${c.ready ? '' : ' soon'}" href="#${c.id}"><div class="n">${c.n}</div><div><div class="t">${esc(c.title)}</div><div class="m">${c.ready ? `Year ${c.year} · ${c.questions} questions · ${pct}% done` : ''}</div>${c.ready ? `<div class="bar"><i style="width:${pct}%"></i></div>` : ''}</div></a>`;
    }).join('') || (raw.length < 3 ? '<p>No chapter matches that search.</p>' : '');
  };
  $$('.yr').forEach(b => b.onclick = () => { year = +b.dataset.y; store.set('year', year); $('#search').value = ''; $$('.yr').forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
  let tm; $('#search').addEventListener('input', () => { clearTimeout(tm); tm = setTimeout(draw, 200); });
  const lastq = sessionStorage.getItem('shsam-q');
  if (lastq) $('#search').value = lastq;
  if (focus) setTimeout(() => $('#search').focus(), 50);
  const cb = $('#cont'); if (cb) cb.onclick = () => location.hash = (lc || ready[0]).id;
  draw();
}

/* ---------- chapter ---------- */
async function chapter(c, sec) {
  store.set('last', c.id);
  document.title = c.title + ' · SHS Additional Mathematics';
  let body = '';
  try { body = await (await fetch('ch/' + c.id + '.html')).text(); } catch (e) { body = '<p>Could not load this chapter.</p>'; }
  const i = TOC.indexOf(c), prev = TOC.slice(0, i).reverse().find(x => x.ready), next = TOC.slice(i + 1).find(x => x.ready);
  app.innerHTML = `
  <header class="top"><div class="wrap"><a href="#">← Contents</a><a class="find" href="#find" aria-label="Search the book">Search</a><div class="prog" title="Exercises done in this chapter"><i id="pbar"></i></div></div></header>
  <div class="band"><div class="wrap"><div class="kick">Year ${c.year} · Chapter ${c.n}</div><h1>${esc(c.title)}</h1>${TOPICS[c.id] && TOPICS[c.id].outcome ? `<div class="lo"><span>NaCCA learning outcome</span>${esc(TOPICS[c.id].outcome)}</div>` : ''}</div></div>
  <nav class="secs" aria-label="Sections"><div class="wrap scroll" id="navrow"></div></nav>
  <main class="wrap"><div class="col" id="body">${body}
    <div class="pager">${prev ? `<a href="#${prev.id}"><span>Previous</span><b>${esc(prev.title)}</b></a>` : '<span></span>'}${next ? `<a class="nx" href="#${next.id}"><span>Next</span><b>${esc(next.title)}</b></a>` : ''}</div>
  </div></main>
  <footer class="wrap">Your progress is saved in this browser only.</footer><div id="pop" role="tooltip"></div>`;
  const secs = $$('#body section[data-t]').filter(s => s.dataset.t);
  $('#navrow').innerHTML = secs.map(s => `<a href="#${c.id}" data-s="${s.id}">${esc(short(s.dataset.t))}</a>`).join('');
  $$('#navrow a').forEach(a => a.onclick = e => { e.preventDefault(); document.getElementById(a.dataset.s).scrollIntoView({ behavior: 'smooth' }); });
  practise(c);
  enhance(c);
  if (sec) {
    const el = document.getElementById(sec);
    if (el) {
      const q = sessionStorage.getItem('shsam-q') || '';
      $$('.step', el).forEach(s => s.classList.add('show'));
      const m = highlightIn(el, q);
      (m || el).scrollIntoView({ block: m ? 'center' : 'start' });
      el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 2000);
    }
  }
}
function practise(c) {
  const t = TOPICS[c.id]; if (!t || c.id === 'y3-c11') return;
  const inApp = location.pathname.startsWith('/book');
  const link = q => inApp ? (q ? '/q/' + q.toLowerCase() : '/c/am-' + c.id) : BANK + (q ? '#q-' + q.toLowerCase() : '');
  const box = (head, txt, q, n) => `<div class="practise"><div><b>${head}</b><span>${txt}</span></div>${n ? `<a class="btn" href="${link(q)}"${inApp ? '' : ' target="_blank" rel="noopener"'}>Practise ${n} question${n > 1 ? 's' : ''}</a>` : '<span class="soon">Coming soon to the question bank</span>'}</div>`;
  $$('#body section[data-t]').forEach(sec => {
    const m = sec.dataset.t.match(/^(\d+\.\d+)\s/); if (!m) return;
    const sk = (t.bankSkills || []).filter(k => k.sections.includes(m[1])), qs = sk.flatMap(k => k.questions);
    if (!sk.length && t.bankQuestions) return;
    sec.insertAdjacentHTML('beforeend', box('Practise this section', sk.length ? sk.map(k => esc(k.name)).join(', ') : 'WASSCE-style questions on ' + esc(sec.dataset.t.replace(/^\d+\.\d+\s*/, '')), qs[0], qs.length));
  });
  const pg = $('#body .pager'); if (pg) pg.insertAdjacentHTML('beforebegin', box('Practise the whole chapter', `Mixed WASSCE-style questions on ${esc(c.title)}, marked step by step`, t.firstQuestion, t.bankQuestions));
}
const short = t => t.replace(/^Where this chapter fits$/, 'Overview').replace(/^Chapter summary$/, 'Summary').replace(/^WASSCE-style questions$/, 'WASSCE');

function enhance(c) {
  // worked examples
  $$('.we').forEach(w => {
    const st = $$('.step', w), nx = $('.nx', w), all = $('.all', w); let k = 0;
    if (!st.length) { $('.row', w).remove(); return; }
    const upd = () => { nx.textContent = k >= st.length ? 'Hide steps' : 'Show next step'; all.hidden = k >= st.length; };
    nx.onclick = () => { if (k >= st.length) { st.forEach(s => s.classList.remove('show')); k = 0; } else st[k++].classList.add('show'); upd(); };
    all.onclick = () => { st.forEach(s => s.classList.add('show')); k = st.length; upd(); };
  });
  // exercises
  const mark = (q, v) => { done[q.dataset.q] = v ? 1 : 0; if (!v) delete done[q.dataset.q]; store.set('done', done); q.classList.toggle('done', !!v); prog(c); };
  $$('.q[data-q]').forEach(q => {
    if (done[q.dataset.q]) q.classList.add('done');
    const ans = $('.ans', q), fb = $('.fb', q), sh = $('.show', q), inp = $('input', q), chk = $('.chk', q);
    if (sh) sh.onclick = () => { ans.hidden = !ans.hidden; sh.textContent = ans.hidden ? 'Show answer' : 'Hide answer'; };
    $('.yes', q).onclick = () => { mark(q, 1); fb.className = 'fb ok'; fb.textContent = 'Marked as done.'; };
    $('.no', q).onclick = () => { mark(q, 0); fb.className = 'fb bad'; fb.textContent = 'No problem. Look back at the worked examples, then try again.'; };
    if (chk) {
      const go = () => {
        const v = parse(inp.value), t = +q.dataset.num;
        if (isNaN(v)) { fb.className = 'fb bad'; fb.textContent = 'Type a number or a fraction such as 3/5.'; return; }
        if (Math.abs(v - t) <= Math.max(0.0015, Math.abs(t) * 0.002)) { fb.className = 'fb ok'; fb.textContent = 'Correct!'; mark(q, 1); }
        else { fb.className = 'fb bad'; fb.textContent = 'Not yet. Check your working and try again, or show the answer.'; }
      };
      chk.onclick = go; inp.addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
    }
  });
  // glossary terms
  const pop = $('#pop');
  $('#body').addEventListener('click', e => {
    const t = e.target.closest('.term'); if (!t) { pop.style.display = 'none'; return; }
    pop.textContent = t.dataset.d; pop.style.display = 'block'; const r = t.getBoundingClientRect();
    pop.style.left = Math.max(8, Math.min(r.left + scrollX, innerWidth - 310)) + 'px'; pop.style.top = (r.bottom + scrollY + 8) + 'px';
  });
  // widgets
  $$('[data-widget]').forEach(el => { const f = W[el.dataset.widget] || (window.SHW_EXTRA || {})[el.dataset.widget]; if (f) try { f(el) } catch (e) { el.textContent = 'This interactive could not start.'; } });
  prog(c);
}
function parse(s) { s = s.trim().replace(/\s/g, '').replace(/[−–]/g, '-').replace(/^[a-zA-Z]\w*=/, ''); if (!s) return NaN; if (/^-?\d+\/\d+$/.test(s)) { const [a, b] = s.split('/'); return +a / +b; } return +s; }
function prog(c) {
  const qs = $$('.q[data-q]'), d = qs.filter(q => done[q.dataset.q]).length, b = $('#pbar');
  if (b) b.style.width = (qs.length ? d / qs.length * 100 : 0) + '%';
  $$('#navrow a').forEach(a => { const s = document.getElementById(a.dataset.s), sq = $$('.q[data-q]', s); a.classList.toggle('done', sq.length > 0 && sq.every(q => done[q.dataset.q])); });
}

/* ---------- interactive widgets ---------- */
const C = (n, r) => { if (r < 0 || r > n) return 0; let x = 1; for (let i = 1; i <= r; i++) x = x * (n - r + i) / i; return x; };
const f3 = x => (Math.round(x * 1000) / 1000).toString();
const W = {
  tree(el) {
    el.classList.add('wid');
    el.innerHTML = `<h3>Try it: the malaria test tree</h3><svg viewBox="0 0 620 270" width="100%" role="img" aria-label="Tree diagram"></svg>
    <div class="ctl"><label class="sl">Have malaria <b class="v1"></b><input type="range" min="1" max="50" value="10" class="s1"></label><label class="sl">Positive if ill <b class="v2"></b><input type="range" min="50" max="100" value="95" class="s2"></label><label class="sl">Positive if well <b class="v3"></b><input type="range" min="0" max="30" value="8" class="s3"></label></div>
    <div class="out"><div><div class="small">P(positive)</div><div class="big o1"></div></div><div><div class="small">P(malaria | positive)</div><div class="big o2"></div></div></div>
    <div class="small o3"></div><div class="hbar"><div class="tp"></div><div class="fp"></div></div>`;
    const svg = $('svg', el);
    const draw = () => {
      const p = $('.s1', el).value / 100, s = $('.s2', el).value / 100, f = $('.s3', el).value / 100;
      $('.v1', el).textContent = Math.round(p * 100) + '%'; $('.v2', el).textContent = Math.round(s * 100) + '%'; $('.v3', el).textContent = Math.round(f * 100) + '%';
      const tp = p * s, fn = p * (1 - s), fp = (1 - p) * f, tn = (1 - p) * (1 - f), pos = tp + fp, post = pos ? tp / pos : 0, a = Math.round(post * 1000);
      $('.o1', el).textContent = f3(pos); $('.o2', el).textContent = f3(post);
      $('.o3', el).textContent = `Out of 1000 people who test positive, about ${a} have malaria and ${1000 - a} do not.`;
      const [b1, b2] = $$('.hbar div', el); b1.style.width = post * 100 + '%'; b2.style.width = (1 - post) * 100 + '%';
      b1.textContent = post > .2 ? a + ' have malaria' : ''; b2.textContent = post < .8 ? (1000 - a) + ' do not' : '';
      const L = (x1, y1, x2, y2, c, d) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="3" ${d ? 'stroke-dasharray="7 5"' : ''}/>`;
      const T = (x, y, t, w, z) => `<text x="${x}" y="${y}" fill="var(--ink)" font-size="${z || 15}" ${w ? 'font-weight="700"' : ''}>${t}</text>`;
      svg.innerHTML = L(30, 135, 170, 65, 'var(--blue)') + L(30, 135, 170, 205, 'var(--red)', 1) + T(80, 85, p.toFixed(2)) + T(80, 200, (1 - p).toFixed(2)) + T(176, 70, 'Malaria', 1) + T(176, 210, 'No malaria', 1) +
        L(260, 65, 370, 25, 'var(--blue)') + L(260, 65, 370, 105, 'var(--red)', 1) + L(285, 205, 370, 165, 'var(--blue)') + L(285, 205, 370, 245, 'var(--red)', 1) +
        T(298, 35, s.toFixed(2), 0, 13) + T(298, 105, (1 - s).toFixed(2), 0, 13) + T(312, 175, f.toFixed(2), 0, 13) + T(312, 245, (1 - f).toFixed(2), 0, 13) +
        T(378, 30, 'Positive  ' + f3(tp), 1) + T(378, 110, 'Negative  ' + f3(fn)) + T(378, 170, 'Positive  ' + f3(fp), 1) + T(378, 250, 'Negative  ' + f3(tn)) + `<circle cx="30" cy="135" r="6" fill="var(--ink)"/>`;
    };
    $$('input', el).forEach(i => i.addEventListener('input', draw)); draw();
  },
  binomial(el) {
    el.classList.add('wid');
    el.innerHTML = `<h3>Try it: binomial explorer</h3><div class="ctl"><label class="sl">Trials n <b class="vn"></b><input type="range" min="1" max="20" value="${el.dataset.n || 10}" class="sn"></label><label class="sl">Success p <b class="vp"></b><input type="range" min="0" max="100" value="${Math.round((el.dataset.p || .25) * 100)}" class="sp"></label><label class="sl">r <b class="vr"></b><input type="range" min="0" max="20" value="3" class="sr"></label></div>
    <div class="row" role="group" aria-label="Which probability"><button class="ghost md" data-m="eq" aria-pressed="true">P(X = r)</button><button class="ghost md" data-m="le" aria-pressed="false">P(X ≤ r)</button><button class="ghost md" data-m="ge" aria-pressed="false">P(X ≥ r)</button></div>
    <svg viewBox="0 0 640 240" width="100%" role="img" aria-label="Binomial bar chart"></svg>
    <div class="out"><div><div class="small bl"></div><div class="big bv"></div></div><div><div class="small">Mean np</div><div class="big bm"></div></div><div><div class="small">Variance npq</div><div class="big bvar"></div></div></div><p class="small bf"></p>`;
    let mode = 'eq'; const svg = $('svg', el);
    const draw = () => {
      const n = +$('.sn', el).value, p = $('.sp', el).value / 100; $('.sr', el).max = n; const r = Math.min(+$('.sr', el).value, n); $('.sr', el).value = r;
      $('.vn', el).textContent = n; $('.vp', el).textContent = p.toFixed(2); $('.vr', el).textContent = r;
      const P = []; for (let k = 0; k <= n; k++) P.push(C(n, k) * p ** k * (1 - p) ** (n - k));
      const sel = k => mode === 'eq' ? k === r : mode === 'le' ? k <= r : k >= r; let tot = 0; P.forEach((v, k) => { if (sel(k)) tot += v; });
      const Wd = 640, H = 240, l = 40, b = 30, mx = Math.max(...P, 1e-4), bw = (Wd - l - 10) / (n + 1);
      let h = `<line x1="${l}" y1="${H - b}" x2="${Wd - 5}" y2="${H - b}" stroke="var(--line)"/>`;
      [0, .5, 1].forEach(t => { const y = H - b - t * (H - b - 20); h += `<text x="${l - 6}" y="${y + 4}" font-size="12" text-anchor="end" fill="var(--soft)">${(t * mx).toFixed(2)}</text>`; });
      P.forEach((v, k) => { const x = l + k * bw + bw * .12, hh = v / mx * (H - b - 20); h += `<rect x="${x}" y="${H - b - hh}" width="${bw * .76}" height="${hh}" rx="3" fill="${sel(k) ? 'var(--gold)' : 'var(--blue)'}"><title>P(X = ${k}) = ${v.toFixed(4)}</title></rect>`; if (n <= 15 || k % 2 === 0) h += `<text x="${x + bw * .38}" y="${H - b + 18}" font-size="12" text-anchor="middle" fill="var(--soft)">${k}</text>`; });
      svg.innerHTML = h;
      const lab = { eq: 'P(X = ' + r + ')', le: 'P(X ≤ ' + r + ')', ge: 'P(X ≥ ' + r + ')' }[mode];
      $('.bl', el).textContent = lab; $('.bv', el).textContent = tot.toFixed(4); $('.bm', el).textContent = +(n * p).toFixed(3); $('.bvar', el).textContent = +(n * p * (1 - p)).toFixed(3);
      $('.bf', el).textContent = mode === 'eq' ? `${lab} = ${n}C${r} × ${p.toFixed(2)}^${r} × ${(1 - p).toFixed(2)}^${n - r} = ${C(n, r)} × ${(p ** r).toPrecision(4)} × ${((1 - p) ** (n - r)).toPrecision(4)} = ${tot.toFixed(4)}` : `${lab} adds the gold bars: ${tot.toFixed(4)}.`;
    };
    $$('input', el).forEach(i => i.addEventListener('input', draw));
    $$('.md', el).forEach(b => b.onclick = () => { mode = b.dataset.m; $$('.md', el).forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
    draw();
  },
  draws(el) {
    el.classList.add('wid');
    el.innerHTML = `<h3>Try it: draw two counters</h3><p class="small">The bag has 3 red and 5 blue counters. Each trial draws two. We look at trials where the first is red, and count how often the second is blue.</p><div class="bag"></div>
    <div class="row"><button class="d1">Draw once</button><button class="ghost d100">Draw 100 times</button><button class="ghost d1000">Draw 1000 times</button><button class="ghost rp" aria-pressed="false">With replacement: off</button><button class="ghost rs">Reset</button></div>
    <div class="st3"><div><span class="small">Trials</span><b class="t"></b></div><div><span class="small">First was red</span><b class="r"></b></div><div><span class="small">…then blue</span><b class="b"></b></div></div>
    <div class="cmp" aria-hidden="true"><s></s><i></i></div><div class="small e"></div>`;
    let S = { t: 0, r: 0, b: 0, rep: false, last: null };
    const one = () => { const bag = ['r', 'r', 'r', 'b', 'b', 'b', 'b', 'b'], i = Math.floor(Math.random() * 8), a = bag[i]; if (!S.rep) bag.splice(i, 1); const b = bag[Math.floor(Math.random() * bag.length)]; S.t++; if (a === 'r') { S.r++; if (b === 'b') S.b++; } S.last = [a, b]; };
    const show = () => {
      $('.bag', el).innerHTML = 'rrrbbbbb'.split('').map(c => `<span class="ctr ${c}"></span>`).join('') + (S.last ? `<span class="small" style="align-self:center;margin-left:10px">Last draw:</span><span class="ctr ${S.last[0]}"></span><span class="ctr ${S.last[1]}"></span>` : '');
      $('.t', el).textContent = S.t; $('.r', el).textContent = S.r; $('.b', el).textContent = S.b;
      const th = S.rep ? 5 / 8 : 5 / 7; $('.cmp i', el).style.left = `calc(${th * 100}% - 2px)`;
      const e = S.r ? S.b / S.r : 0; $('.cmp s', el).style.width = e * 100 + '%';
      $('.e', el).textContent = (S.r ? `Your estimate: ${S.b}/${S.r} = ${e.toFixed(3)}. ` : '') + `The black mark is the theory: ${S.rep ? '5/8 = 0.625 with replacement' : '5/7 ≈ 0.714 without replacement'}.`;
    };
    $('.d1', el).onclick = () => { one(); show(); }; $('.d100', el).onclick = () => { for (let k = 0; k < 100; k++) one(); show(); }; $('.d1000', el).onclick = () => { for (let k = 0; k < 1000; k++) one(); show(); };
    $('.rs', el).onclick = () => { S = { t: 0, r: 0, b: 0, rep: S.rep, last: null }; show(); };
    $('.rp', el).onclick = e => { S = { t: 0, r: 0, b: 0, rep: !S.rep, last: null }; e.target.setAttribute('aria-pressed', S.rep); e.target.textContent = 'With replacement: ' + (S.rep ? 'on' : 'off'); show(); };
    show();
  },
  twoway(el) {
    el.classList.add('wid');
    const T = { rows: ['Reads regularly', 'Does not read'], cols: ['Uses library', 'Does not use'], d: [[90, 30], [20, 60]], g: null, e: null };
    el.innerHTML = `<h3>Try it: click the two-way table</h3><p class="small">A survey of 200 students. Pick what you are given, then pick what you want to find.</p><div class="scroll"><table class="tw"></table></div><p class="o" style="margin-top:8px"></p>`;
    const tb = $('table', el);
    const draw = () => {
      const R = T.d.map(r => r[0] + r[1]), Cc = [0, 1].map(j => T.d[0][j] + T.d[1][j]);
      const bt = (k, lab, kind) => `<button data-k="${k}" data-kind="${kind}" aria-pressed="${(kind === 'g' ? T.g : T.e) === k}">${lab}</button>`;
      let h = `<tr><th></th>${T.cols.map((c, j) => `<th>${c}<div class="row" style="margin-top:4px">${bt('c' + j, 'Given', 'g')}${bt('c' + j, 'Find', 'e')}</div></th>`).join('')}<th>Total</th></tr>`;
      T.d.forEach((r, i) => { h += `<tr><th>${T.rows[i]}<div class="row" style="margin-top:4px">${bt('r' + i, 'Given', 'g')}${bt('r' + i, 'Find', 'e')}</div></th>${r.map((v, j) => `<td data-i="${i}" data-j="${j}">${v}</td>`).join('')}<td>${R[i]}</td></tr>`; });
      h += `<tr><th>Total</th>${Cc.map(v => `<td>${v}</td>`).join('')}<td>200</td></tr>`; tb.innerHTML = h;
      const inK = (k, i, j) => k[0] === 'r' ? +k[1] === i : +k[1] === j, nm = k => (k[0] === 'r' ? T.rows : T.cols)[+k[1]].toLowerCase(), tot = k => k[0] === 'r' ? R[+k[1]] : Cc[+k[1]];
      $$('td[data-i]', tb).forEach(td => { const i = +td.dataset.i, j = +td.dataset.j; if (T.g && !inK(T.g, i, j)) td.classList.add('dim'); if (T.g && T.e && inK(T.g, i, j) && inK(T.e, i, j)) td.classList.add('hit'); });
      const o = $('.o', el);
      if (!T.g) { o.textContent = 'Choose a "Given" first.'; return; }
      if (!T.e) { o.textContent = `Given "${nm(T.g)}": only these ${tot(T.g)} students count now. Choose what to find.`; return; }
      if (T.e[0] === T.g[0]) { o.textContent = T.e === T.g ? 'That probability is 1: you already know it happened.' : 'These two cannot both happen, so the probability is 0.'; return; }
      let both = 0; [0, 1].forEach(i => [0, 1].forEach(j => { if (inK(T.g, i, j) && inK(T.e, i, j)) both = T.d[i][j]; }));
      o.innerHTML = `P(${nm(T.e)} | ${nm(T.g)}) = ${both}/${tot(T.g)} = <b>${(both / tot(T.g)).toFixed(3)}</b>. Without the condition, P(${nm(T.e)}) = ${tot(T.e)}/200 = ${(tot(T.e) / 200).toFixed(3)}.`;
    };
    tb.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; if (b.dataset.kind === 'g') T.g = T.g === k ? null : k; else T.e = T.e === k ? null : k; draw(); });
    draw();
  }
};
boot();
}
