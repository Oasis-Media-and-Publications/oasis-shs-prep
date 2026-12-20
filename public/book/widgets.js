/* Interactive diagrams for the online textbook. Each entry renders into an element with data-widget="name". */
(() => {
const q = (s, r) => r.querySelector(s), qa = (s, r) => [...r.querySelectorAll(s)];
const fmt = (x, d = 3) => { if (!isFinite(x)) return '—'; let r = +x.toFixed(d); if (Object.is(r, -0)) r = 0; return String(r).replace('-', '−'); };
const cx = (m, d = 3) => m === 1 ? '' : m === -1 ? '−' : fmt(m, d);
const sg = (x, d) => (x < 0 ? ' − ' : ' + ') + fmt(Math.abs(x), d);
const deg = Math.PI / 180;
const COL = { b: 'var(--blue)', g: 'var(--gold)', r: 'var(--red)', k: 'var(--ink)', s: 'var(--soft)', o: 'var(--ok)' };
const c = k => COL[k] || k || COL.b;

function render(spec, r) {
  const W = 640, P = 34, H = spec.eq ? Math.round(2 * P + (W - 2 * P) * (spec.yr[1] - spec.yr[0]) / (spec.xr[1] - spec.xr[0])) : spec.h || 360;
  const [x0, x1] = r.xr || spec.xr, [y0, y1] = r.yr || spec.yr;
  const X = x => P + (x - x0) / (x1 - x0) * (W - 2 * P), Y = y => H - P - (y - y0) / (y1 - y0) * (H - 2 * P);
  const nice = span => { const raw = span / 10, p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 5, 10].map(m => m * p).find(s => s >= raw); };
  let h = `<defs><clipPath id="cp${spec.uid}"><rect x="${P}" y="${P / 2}" width="${W - 2 * P}" height="${H - 1.5 * P}"/></clipPath><marker id="ar${spec.uid}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="context-stroke"/></marker></defs>`;
  const xt = spec.xticks || (() => { const s = spec.xs || nice(x1 - x0), a = []; for (let v = Math.ceil(x0 / s) * s; v <= x1 + 1e-9; v += s) a.push([+v.toFixed(6), fmt(v, 4)]); return a; })();
  const yt = spec.yticks || (() => { const s = spec.ys || nice(y1 - y0), a = []; for (let v = Math.ceil(y0 / s) * s; v <= y1 + 1e-9; v += s) a.push([+v.toFixed(6), fmt(v, 4)]); return a; })();
  const ax = y0 <= 0 && y1 >= 0 ? Y(0) : H - P, ay = x0 <= 0 && x1 >= 0 ? X(0) : P;
  xt.forEach(([v, l]) => { h += `<line x1="${X(v)}" y1="${P / 2}" x2="${X(v)}" y2="${H - P}" stroke="var(--line)" stroke-width=".6"/>`; if (Math.abs(v) > 1e-9 || spec.zero) h += `<text x="${X(v)}" y="${Math.min(ax + 15, H - 4)}" font-size="11" text-anchor="middle" fill="var(--soft)">${l}</text>`; });
  yt.forEach(([v, l]) => { h += `<line x1="${P}" y1="${Y(v)}" x2="${W - P}" y2="${Y(v)}" stroke="var(--line)" stroke-width=".6"/>`; if (Math.abs(v) > 1e-9) h += `<text x="${ay - 5}" y="${Y(v) + 4}" font-size="11" text-anchor="end" fill="var(--soft)">${l}</text>`; });
  if (!spec.noaxes) h += `<line x1="${P}" y1="${ax}" x2="${W - P}" y2="${ax}" stroke="var(--soft)"/><line x1="${ay}" y1="${P / 2}" x2="${ay}" y2="${H - P}" stroke="var(--soft)"/><text x="${W - P + 4}" y="${ax + 4}" font-size="12" fill="var(--soft)">${spec.xl || 'x'}</text><text x="${ay + 4}" y="${P / 2 + 4}" font-size="12" fill="var(--soft)">${spec.yl || 'y'}</text>`;
  let g = '';
  (r.polys || []).forEach(p => { g += `<polygon points="${p.pts.map(([a, b]) => X(a) + ',' + Y(b)).join(' ')}" fill="${c(p.fill)}" fill-opacity="${p.op ?? .25}" stroke="${p.stroke ? c(p.stroke) : 'none'}" stroke-width="1.5"${p.dash ? ' stroke-dasharray="5 4"' : ''}/>`; });
  (r.areas || []).forEach(a => {
    const n = 120, top = [], bot = [];
    for (let i = 0; i <= n; i++) { const x = a.a + (a.b - a.a) * i / n; top.push([x, a.f(x)]); bot.push([x, a.g ? a.g(x) : 0]); }
    g += `<polygon points="${top.concat(bot.reverse()).map(([u, v]) => X(u) + ',' + Y(v)).join(' ')}" fill="${c(a.fill)}" fill-opacity="${a.op ?? .3}"/>`;
  });
  (r.curves || []).forEach(cv => {
    const a = cv.x0 ?? x0, b = cv.x1 ?? x1, n = 400; let d = '', pen = false, py = null;
    for (let i = 0; i <= n; i++) {
      const x = a + (b - a) * i / n, y = cv.f(x);
      const ok = isFinite(y) && Math.abs(y) < 1e6 && !(py != null && Math.abs(Y(y) - Y(py)) > H * 1.5);
      if (ok) { d += (pen ? 'L' : 'M') + X(x).toFixed(1) + ' ' + Y(Math.max(y0 - (y1 - y0) * 2, Math.min(y1 + (y1 - y0) * 2, y))).toFixed(1); pen = true; } else pen = false;
      py = ok ? y : null;
    }
    g += `<path d="${d}" fill="none" stroke="${c(cv.col)}" stroke-width="${cv.w || 2.5}"${cv.dash ? ` stroke-dasharray="${cv.dash === 1 ? '7 5' : cv.dash}"` : ''}/>`;
  });
  (r.params || []).forEach(pc => { let d = ''; for (let i = 0; i <= 300; i++) { const t = pc.t0 + (pc.t1 - pc.t0) * i / 300; d += (i ? 'L' : 'M') + X(pc.fx(t)).toFixed(1) + ' ' + Y(pc.fy(t)).toFixed(1); } g += `<path d="${d}" fill="none" stroke="${c(pc.col)}" stroke-width="${pc.w || 2.5}"${pc.dash ? ' stroke-dasharray="7 5"' : ''}/>`; });
  (r.segs || []).forEach(s => { g += `<line x1="${X(s[0])}" y1="${Y(s[1])}" x2="${X(s[2])}" y2="${Y(s[3])}" stroke="${c(s[4] && s[4].col)}" stroke-width="${(s[4] && s[4].w) || 2}"${s[4] && s[4].dash ? ' stroke-dasharray="5 4"' : ''}${s[4] && s[4].arrow ? ` marker-end="url(#ar${spec.uid})"` : ''}/>`; });
  h += `<g clip-path="url(#cp${spec.uid})">${g}</g>`;
  (r.pts || []).forEach(p => { if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) return; h += `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${p.r || 5}" fill="${p.hollow ? 'var(--bg)' : c(p.col || 'k')}" stroke="${c(p.col || 'k')}" stroke-width="2"/>`; if (p.lab) h += `<text x="${X(p.x) + (p.dx ?? 8)}" y="${Y(p.y) + (p.dy ?? -8)}" font-size="12.5" font-weight="700" fill="var(--ink)"${p.anchor ? ` text-anchor="${p.anchor}"` : ''}>${p.lab}</text>`; });
  (r.texts || []).forEach(t => { h += `<text x="${X(t[0])}" y="${Y(t[1])}" font-size="12.5" fill="${c(t[3] || 'k')}"${t[4] ? ` text-anchor="${t[4]}"` : ''}>${t[2]}</text>`; });
  if (r.legend) h += r.legend.map((L, i) => `<g transform="translate(${spec.lg === 'r' ? W - P - 230 : P + 8},${P / 2 + 14 + i * 18})"><line x1="0" y1="-4" x2="22" y2="-4" stroke="${c(L[1])}" stroke-width="2.5"${L[2] ? ' stroke-dasharray="6 4"' : ''}/><text x="28" y="0" font-size="12.5" fill="var(--ink)">${L[0]}</text></g>`).join('');
  return h;
}

let uid = 0;
function plot(el, spec) {
  spec = Object.assign({ uid: ++uid }, spec);
  el.classList.add('wid');
  const sl = spec.sliders || [];
  el.innerHTML = `<h3>Try it: ${spec.title}</h3>${spec.note ? `<p class="small">${spec.note}</p>` : ''}<div class="ctl">${sl.map(s => `<label class="sl">${s[1]} <b data-v="${s[0]}"></b><input type="range" data-k="${s[0]}" min="${s[2]}" max="${s[3]}" step="${s[4]}" value="${s[5]}" aria-label="${s[1].replace(/<[^>]+>/g, '')}"></label>`).join('')}</div><svg viewBox="0 0 640 ${spec.eq ? Math.round(68 + 572 * (spec.yr[1] - spec.yr[0]) / (spec.xr[1] - spec.xr[0])) : spec.h || 360}" width="100%" role="img" aria-label="${spec.title}"></svg><div class="wout small"></div>`;
  const svg = q('svg', el), out = q('.wout', el);
  const draw = () => {
    const p = {}; qa('input[data-k]', el).forEach(i => { p[i.dataset.k] = +i.value; });
    sl.forEach(s => { q(`b[data-v="${s[0]}"]`, el).textContent = s[6] ? s[6](p[s[0]]) : fmt(p[s[0]]); });
    const r = spec.draw(p); svg.innerHTML = render(spec, r); out.innerHTML = r.out || '';
  };
  qa('input', el).forEach(i => i.addEventListener('input', draw)); draw();
}
const P = spec => el => plot(el, spec);
const kv = (k, v) => `<span class="kv"><span>${k}</span><b>${v}</b></span>`;

// fixed "random" offsets so scatter widgets look natural but never change between visits
const NOISE = [0.9, -1.4, 0.3, 1.8, -0.6, -1.9, 1.2, 0.1, -1.1, 1.5, -0.2, 0.7];

// Venn diagram: C = [[cx, cy, r, label], ...]; on = list of region membership arrays (1 = inside, 0 = outside)
function vennSvg(C, on, H) {
  const id = 'vn' + (++uid), mx = C.reduce((a, c) => a + c[0], 0) / C.length, my = C.reduce((a, c) => a + c[1], 0) / C.length;
  let h = '<defs>' + C.map((c, i) => `<clipPath id="${id}i${i}"><circle cx="${c[0]}" cy="${c[1]}" r="${c[2]}"/></clipPath><mask id="${id}o${i}"><rect x="0" y="0" width="640" height="${H}" fill="#fff"/><circle cx="${c[0]}" cy="${c[1]}" r="${c[2]}" fill="#000"/></mask>`).join('') + '</defs>';
  h += `<rect x="20" y="10" width="600" height="${H - 20}" rx="8" fill="none" stroke="var(--soft)" stroke-width="1.5"/><text x="32" y="32" font-size="15" font-weight="700" fill="var(--soft)">U</text>`;
  on.forEach(bits => {
    let g = `<rect x="20" y="10" width="600" height="${H - 20}" fill="var(--blue)" fill-opacity=".42"/>`;
    bits.forEach((b, i) => { g = b ? `<g clip-path="url(#${id}i${i})">${g}</g>` : `<g mask="url(#${id}o${i})">${g}</g>`; });
    h += g;
  });
  C.forEach(c => {
    let dx = c[0] - mx, dy = c[1] - my; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    h += `<circle cx="${c[0]}" cy="${c[1]}" r="${c[2]}" fill="none" stroke="var(--ink)" stroke-width="2"/><text x="${c[0] + dx * (c[2] + 14)}" y="${c[1] + dy * (c[2] + 14) + 6}" font-size="17" font-weight="700" text-anchor="middle" fill="var(--ink)">${c[3]}</text>`;
  });
  return h;
}

const X = {
  /* ---------- Year 1 ---------- */
  pascal(el) {
    el.classList.add('wid');
    el.innerHTML = `<h3>Try it: Pascal's triangle</h3><div class="ctl"><label class="sl">Power n <b class="vn"></b><input type="range" min="0" max="10" value="4" aria-label="Power n"></label></div><svg viewBox="0 0 640 300" width="100%" role="img" aria-label="Pascal's triangle"></svg><div class="wout small"></div>`;
    const inp = q('input', el), svg = q('svg', el), out = q('.wout', el);
    const draw = () => {
      const n = +inp.value; q('.vn', el).textContent = n;
      let rows = [[1]]; for (let i = 1; i <= 10; i++) { const p = rows[i - 1]; rows.push(p.map((v, k) => (p[k - 1] || 0) + v).concat(1)); }
      let h = '';
      rows.forEach((row, i) => row.forEach((v, k) => { const x = 320 + (k - i / 2) * 56, y = 20 + i * 26.5, on = i === n; h += `${on ? `<rect x="${x - 24}" y="${y - 15}" width="48" height="22" rx="6" fill="var(--gold)"/>` : ''}<text x="${x}" y="${y}" font-size="${on ? 15 : 13}" font-weight="${on ? 700 : 400}" text-anchor="middle" fill="${on ? '#141a29' : 'var(--soft)'}">${v}</text>`; }));
      svg.innerHTML = h;
      const r = rows[n], term = (k) => { const a = n - k, b = k; return (r[k] > 1 ? r[k] : '') + (a ? 'a' + (a > 1 ? '<sup>' + a + '</sup>' : '') : '') + (b ? 'b' + (b > 1 ? '<sup>' + b + '</sup>' : '') : '') || '1'; };
      out.innerHTML = `<p>(a + b)<sup>${n}</sup> = ${r.map((_, k) => term(k)).join(' + ')}</p><p>Each number is the sum of the two above it. The row adds up to 2<sup>${n}</sup> = ${2 ** n}.</p>`;
    };
    inp.addEventListener('input', draw); draw();
  },
  explog: P({ title: 'exponential and logarithm graphs', xr: [-4, 7], yr: [-4, 7], sliders: [['a', 'Base a', 0.2, 5, 0.1, 2]],
    note: 'The graphs of y = a<sup>x</sup> and y = log<sub>a</sub> x are reflections of each other in the line y = x.',
    draw: ({ a }) => { if (Math.abs(a - 1) < 0.05) return { curves: [{ f: () => 1, col: 'b' }], out: 'When a = 1, a<sup>x</sup> = 1 for every x, so there is no logarithm to base 1. Move the slider.' };
      return { curves: [{ f: x => x, col: 's', dash: 1, w: 1.5 }, { f: x => a ** x, col: 'b' }, { f: x => x > 0 ? Math.log(x) / Math.log(a) : NaN, col: 'g', x0: 0.001 }],
        pts: [{ x: 0, y: 1, lab: '(0, 1)', col: 'b' }, { x: 1, y: 0, lab: '(1, 0)', col: 'g', dy: 16 }],
        legend: [['y = ' + fmt(a, 1) + '^x', 'b'], ['y = log base ' + fmt(a, 1) + ' of x', 'g'], ['y = x', 's', 1]],
        out: `${kv('a<sup>2</sup>', fmt(a ** 2))}${kv('log<sub>a</sub> 2', fmt(Math.log(2) / Math.log(a)))}<br>${a > 1 ? 'With a &gt; 1 the exponential grows and the logarithm increases.' : 'With 0 &lt; a &lt; 1 the exponential decays and the logarithm decreases.'}` }; } }),
  apgp: P({ title: 'arithmetic and geometric progressions', xr: [0, 11], yr: [-20, 100], xs: 1, xl: 'n', yl: 'Tₙ',
    sliders: [['a', 'First term a', 1, 10, 1, 2], ['d', 'Common difference d', -3, 6, 1, 3], ['r', 'Common ratio r', 0.5, 2, 0.1, 1.5]],
    draw: ({ a, d, r }) => { const ap = [], gp = []; for (let n = 1; n <= 10; n++) { ap.push([n, a + (n - 1) * d]); gp.push([n, a * r ** (n - 1)]); }
      const all = ap.concat(gp).map(p => p[1]), hi = Math.max(10, ...all), lo = Math.min(0, ...all);
      const Sa = 10 / 2 * (2 * a + 9 * d), Sg = Math.abs(r - 1) < 1e-9 ? 10 * a : a * (r ** 10 - 1) / (r - 1);
      return { yr: [lo - (hi - lo) * .05, hi * 1.08], segs: ap.slice(1).map((p, i) => [ap[i][0], ap[i][1], p[0], p[1], { col: 'b', w: 1.5 }]).concat(gp.slice(1).map((p, i) => [gp[i][0], gp[i][1], p[0], p[1], { col: 'g', w: 1.5, dash: 1 }])),
        pts: ap.map(([x, y]) => ({ x, y, col: 'b', r: 4 })).concat(gp.map(([x, y]) => ({ x, y, col: 'g', r: 4 }))),
        legend: [['AP: Tₙ = a + (n − 1)d', 'b'], ['GP: Tₙ = arⁿ⁻¹', 'g', 1]],
        out: `${kv('AP T<sub>10</sub>', fmt(ap[9][1]))}${kv('AP S<sub>10</sub>', fmt(Sa))}${kv('GP T<sub>10</sub>', fmt(gp[9][1], 2))}${kv('GP S<sub>10</sub>', fmt(Sg, 2))}<br>An AP adds the same amount each time, so its points lie on a straight line. A GP multiplies, so ${r > 1 ? 'it soon overtakes the AP.' : r < 1 ? 'its terms shrink towards 0.' : 'with r = 1 every term is the same.'}` }; } }),
  line: P({ title: 'the line y = mx + c', xr: [-8, 8], yr: [-8, 8], sliders: [['m', 'Gradient m', -5, 5, 0.5, 2], ['c', 'Intercept c', -6, 6, 1, 1]],
    draw: ({ m, c: k }) => ({ curves: [{ f: x => m * x + k }], pts: [{ x: 0, y: k, lab: `(0, ${fmt(k)})` }].concat(m ? [{ x: -k / m, y: 0, lab: `(${fmt(-k / m, 2)}, 0)`, col: 'g', dy: 16 }] : []),
      segs: [[1, m + k, 2, m + k, { col: 'g', dash: 1 }], [2, m + k, 2, 2 * m + k, { col: 'g', dash: 1 }]],
      out: `y = ${cx(m)}x${sg(k)}<br>${m > 0 ? 'The line rises' : m < 0 ? 'The line falls' : 'The line is horizontal'}: for every 1 step right, y changes by ${fmt(m)} (the gold steps). It crosses the y-axis at c = ${fmt(k)}.` }) }),
  quad: P({ title: 'the quadratic y = ax² + bx + c', xr: [-8, 8], yr: [-10, 12], sliders: [['a', 'a', -3, 3, 0.5, 1], ['b', 'b', -6, 6, 1, -2], ['c', 'c', -6, 6, 1, -3]],
    draw: ({ a, b, c: k }) => { if (!a) return { curves: [{ f: x => b * x + k }], out: 'With a = 0 the graph is a straight line, not a quadratic.' };
      const D = b * b - 4 * a * k, vx = -b / (2 * a), vy = a * vx * vx + b * vx + k, roots = D >= 0 ? [(-b - Math.sqrt(D)) / (2 * a), (-b + Math.sqrt(D)) / (2 * a)] : [];
      return { curves: [{ f: x => a * x * x + b * x + k }, { f: x => NaN }], segs: [[vx, -10, vx, 12, { col: 's', dash: 1, w: 1 }]],
        pts: [{ x: vx, y: vy, lab: `vertex (${fmt(vx, 2)}, ${fmt(vy, 2)})`, col: 'g', dy: a > 0 ? 18 : -10 }, { x: 0, y: k, col: 'b' }].concat(roots.map(x => ({ x, y: 0, col: 'r' }))),
        out: `${kv('Discriminant b² − 4ac', fmt(D))}${kv('Roots', D > 0 ? fmt(roots[0], 2) + ' and ' + fmt(roots[1], 2) : D === 0 ? fmt(roots[0], 2) + ' (repeated)' : 'none (no real roots)')}${kv('Axis of symmetry', 'x = ' + fmt(vx, 2))}<br>${a > 0 ? 'a &gt; 0: the curve opens upwards and has a minimum.' : 'a &lt; 0: the curve opens downwards and has a maximum.'} ${D > 0 ? 'D &gt; 0, so it crosses the x-axis twice.' : D === 0 ? 'D = 0, so it touches the x-axis once.' : 'D &lt; 0, so it never meets the x-axis.'}` }; } }),
  cubic: P({ title: 'a cubic from its roots', xr: [-6, 6], yr: [-30, 30], sliders: [['a', 'Leading coefficient a', -2, 2, 0.5, 1], ['p', 'Root p', -4, 4, 0.5, -2], ['q', 'Root q', -4, 4, 0.5, 1], ['r', 'Root r', -4, 4, 0.5, 3]],
    draw: ({ a, p, q: qq, r }) => { if (!a) return { out: 'Choose a ≠ 0.' }; const f = x => a * (x - p) * (x - qq) * (x - r);
      return { curves: [{ f }], pts: [p, qq, r].map(x => ({ x, y: 0, col: 'r' })).concat([{ x: 0, y: f(0), lab: `(0, ${fmt(f(0), 2)})`, col: 'b' }]),
        out: `y = ${cx(a)}(x${sg(-p)})(x${sg(-qq)})(x${sg(-r)})<br>${a > 0 ? 'a &gt; 0: the curve rises from bottom left to top right.' : 'a &lt; 0: the curve falls from top left to bottom right.'} ${new Set([p, qq, r]).size < 3 ? 'A repeated root makes the curve touch the x-axis there instead of crossing it.' : 'Three different roots: it crosses the x-axis three times.'}` }; } }),
  rational: P({ title: 'asymptotes of y = (ax + b)/(x + d)', xr: [-10, 10], yr: [-10, 10], sliders: [['a', 'a', -3, 3, 1, 2], ['b', 'b', -6, 6, 1, 1], ['d', 'd', -4, 4, 1, -2]],
    draw: ({ a, b, d }) => { const f = x => (a * x + b) / (x + d), deg0 = Math.abs(b - a * d) < 1e-9;
      return { curves: [{ f, x1: -d - 1e-6 }, { f, x0: -d + 1e-6 }], segs: [[-d, -10, -d, 10, { col: 'r', dash: 1, w: 1.5 }], [-10, a, 10, a, { col: 'g', dash: 1, w: 1.5 }]],
        out: deg0 ? 'Here ax + b is a multiple of x + d, so the fraction cancels to y = ' + fmt(a) + ' with a hole at x = ' + fmt(-d) + '.' : `${kv('Vertical asymptote', 'x = ' + fmt(-d))}${kv('Horizontal asymptote', 'y = ' + fmt(a))}${kv('y-intercept', d ? fmt(b / d, 3) : 'none')}<br>The denominator is 0 at x = ${fmt(-d)}, so the curve shoots off there (red). For large x the fraction gets close to a/1 = ${fmt(a)} (gold).` }; } }),
  det: P({ title: 'a 2 × 2 matrix acting on the unit square', xr: [-7, 7], yr: [-6, 6], eq: 1, xs: 1, ys: 1, sliders: [['a', 'a', -3, 3, 0.5, 2], ['b', 'b', -3, 3, 0.5, 1], ['c', 'c', -3, 3, 0.5, 0], ['d', 'd', -3, 3, 0.5, 1.5]],
    note: 'The matrix (a b / c d) sends (1, 0) to (a, c) and (0, 1) to (b, d).',
    draw: ({ a, b, c: k, d }) => { const D = a * d - b * k;
      return { polys: [{ pts: [[0, 0], [1, 0], [1, 1], [0, 1]], fill: 's', op: .25, stroke: 's', dash: 1 }, { pts: [[0, 0], [a, k], [a + b, k + d], [b, d]], fill: 'b', op: .3, stroke: 'b' }],
        pts: [{ x: a, y: k, lab: `(${fmt(a)}, ${fmt(k)})`, col: 'b' }, { x: b, y: d, lab: `(${fmt(b)}, ${fmt(d)})`, col: 'g' }],
        out: `${kv('det = ad − bc', fmt(D))}${kv('Area of image', fmt(Math.abs(D)))}<br>${D === 0 ? 'The determinant is 0: the square is squashed flat, so the matrix has no inverse.' : `Every area is multiplied by |det| = ${fmt(Math.abs(D))}.${D < 0 ? ' The negative sign means the shape has been flipped over.' : ''}`}` }; } }),
  twopoints: P({ title: 'the line through two points', xr: [-6, 6], yr: [-6, 6], sliders: [['x1', 'A: x₁', -5, 5, 1, -3], ['y1', 'A: y₁', -5, 5, 1, -2], ['x2', 'B: x₂', -5, 5, 1, 3], ['y2', 'B: y₂', -5, 5, 1, 4]],
    draw: ({ x1, y1, x2, y2 }) => { const dx = x2 - x1, dy = y2 - y1, m = dy / dx, L = Math.hypot(dx, dy), mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const eq = !dx ? `x = ${fmt(x1)}` : (m === 0 ? `y = ${fmt(y1)}` : `y = ${cx(m)}x${sg(y1 - m * x1, 3)}`);
      return { curves: dx ? [{ f: x => y1 + m * (x - x1), w: 1.5, col: 's' }] : [], segs: [[x1, y1, x2, y2, { w: 3 }], [x1, y1, x2, y1, { col: 'g', dash: 1 }], [x2, y1, x2, y2, { col: 'g', dash: 1 }]],
        pts: [{ x: x1, y: y1, lab: 'A' }, { x: x2, y: y2, lab: 'B' }, { x: mx, y: my, lab: 'M', col: 'g' }],
        out: `${kv('Gradient', dx ? `${fmt(dy)}/${fmt(dx)} = ${fmt(m)}` : 'undefined (vertical)')}${kv('Length AB', `√(${dx * dx} + ${dy * dy}) = ${fmt(L)}`)}${kv('Midpoint M', `(${fmt(mx)}, ${fmt(my)})`)}${kv('Equation', eq)}` }; } }),
  vecadd: P({ title: 'adding vectors', xr: [-11, 11], yr: [-8, 10], eq: 1, xs: 2, ys: 2, sliders: [['ax', 'a: x', -5, 5, 1, 4], ['ay', 'a: y', -5, 5, 1, 1], ['bx', 'b: x', -5, 5, 1, 1], ['by', 'b: y', -5, 5, 1, 3]],
    draw: ({ ax, ay, bx, by }) => ({ segs: [[0, 0, ax, ay, { col: 'b', w: 3, arrow: 1 }], [ax, ay, ax + bx, ay + by, { col: 'g', w: 3, arrow: 1 }], [0, 0, ax + bx, ay + by, { col: 'r', w: 2.5, arrow: 1, dash: 1 }], [0, 0, bx, by, { col: 'g', w: 1, dash: 1 }], [bx, by, ax + bx, ay + by, { col: 'b', w: 1, dash: 1 }]],
      legend: [['a', 'b'], ['b', 'g'], ['a + b', 'r', 1]],
      out: `a + b = (${ax} + ${bx}, ${ay} + ${by}) = (${ax + bx}, ${ay + by})<br>${kv('|a + b|', fmt(Math.hypot(ax + bx, ay + by)))}${kv('|a| + |b|', fmt(Math.hypot(ax, ay) + Math.hypot(bx, by)))}<br>Follow a then b (triangle law); the dashed lines show b then a gives the same result (parallelogram law).` }) }),
  unitcircle: P({ title: 'sine and cosine from the unit circle', xr: [-4.2, 6.6], yr: [-1.5, 1.5], eq: 1,
    xticks: [[-2.6, ''], [Math.PI / 2, '90°'], [Math.PI, '180°'], [3 * Math.PI / 2, '270°'], [2 * Math.PI, '360°']], yticks: [[-1, '−1'], [1, '1']],
    sliders: [['t', 'Angle θ (degrees)', 0, 360, 5, 50, v => v + '°']],
    draw: ({ t }) => { const r = t * deg, cx = -2.6, s = Math.sin(r), co = Math.cos(r);
      return { params: [{ fx: u => cx + Math.cos(u), fy: u => Math.sin(u), t0: 0, t1: 2 * Math.PI, col: 's', w: 1.5 }], curves: [{ f: Math.sin, x0: 0, x1: 2 * Math.PI, col: 'b' }, { f: Math.cos, x0: 0, x1: 2 * Math.PI, col: 'g', dash: 1 }],
        segs: [[cx, 0, cx + co, s, { col: 'k', w: 2 }], [cx + co, 0, cx + co, s, { col: 'b', w: 3 }], [cx, 0, cx + co, 0, { col: 'g', w: 3 }], [cx + co, s, r, s, { col: 's', dash: 1, w: 1 }]],
        pts: [{ x: cx + co, y: s, col: 'k', r: 4 }, { x: r, y: s, col: 'b' }, { x: r, y: co, col: 'g' }],
        legend: [['y = sin θ', 'b'], ['y = cos θ', 'g', 1]],
        out: `${kv('sin θ', fmt(s))}${kv('cos θ', fmt(co))}${kv('tan θ', Math.abs(co) < 1e-9 ? 'undefined' : fmt(s / co))}<br>On the unit circle, sin θ is the height (blue) and cos θ is the across distance (gold). θ is in quadrant ${t % 90 === 0 ? '— (on an axis)' : Math.floor(t / 90) % 4 + 1}: ${['All are positive', 'only Sine is positive', 'only Tan is positive', 'only Cos is positive'][Math.floor((t % 360) / 90)]}${t % 90 === 0 ? ' at the next quadrant' : ''}.` }; } }),
  limit: P({ title: 'approaching a limit', xr: [-1, 5], yr: [-1, 7], sliders: [['k', 'Distance h from x = 2', 1, 100, 1, 50, v => fmt(v / 100, 2)]],
    note: 'f(x) = (x² − 4)/(x − 2) is not defined at x = 2. What value does it approach?',
    draw: ({ k }) => { const h = k / 100, f = x => (x * x - 4) / (x - 2);
      return { curves: [{ f, x1: 2 - 1e-9 }, { f, x0: 2 + 1e-9 }], pts: [{ x: 2, y: 4, hollow: 1, col: 'b', lab: 'hole at (2, 4)', dy: 26, dx: 4 }, { x: 2 - h, y: f(2 - h), col: 'g', lab: 'x = ' + fmt(2 - h, 2), anchor: 'end', dx: -8 }, { x: 2 + h, y: f(2 + h), col: 'r', lab: 'x = ' + fmt(2 + h, 2), dy: 16 }],
        out: `${kv('f(2 − h)', fmt(f(2 - h), 4))}${kv('f(2 + h)', fmt(f(2 + h), 4))}<br>As h gets smaller, both values close in on 4 from either side, so the limit of f(x) as x → 2 is 4, even though f(2) itself does not exist.` }; } }),
  secant: P({ title: 'from chord to tangent', xr: [-3, 4], yr: [-1, 10], sliders: [['a', 'Point x = a', -2, 2, 0.5, 1], ['h', 'Step h', 0.05, 2, 0.05, 1.5]],
    note: 'Curve y = x². The chord joins (a, a²) to (a + h, (a + h)²).',
    draw: ({ a, h }) => { const f = x => x * x, m = (f(a + h) - f(a)) / h;
      return { curves: [{ f }, { f: x => f(a) + m * (x - a), col: 'g', w: 2 }, { f: x => f(a) + 2 * a * (x - a), col: 'r', dash: 1, w: 1.5 }],
        pts: [{ x: a, y: f(a), lab: 'P' }, { x: a + h, y: f(a + h), lab: 'Q', col: 'g' }],
        legend: [['chord PQ', 'g'], ['tangent at P', 'r', 1]],
        out: `${kv('Gradient of chord', `${fmt(m, 3)} = 2a + h`)}${kv('Gradient of tangent', fmt(2 * a))}<br>As h → 0, Q slides down to P and the chord turns into the tangent. Its gradient (2a + h) tends to 2a: that is dy/dx = 2x.` }; } }),
  stationary: P({ title: 'gradient along a curve', xr: [-0.5, 4.5], yr: [-2, 8], sliders: [['x', 'x', 0, 4.4, 0.1, 0.4]],
    note: 'Curve y = x³ − 6x² + 9x + 1, with dy/dx = 3x² − 12x + 9.',
    draw: ({ x }) => { const f = t => t ** 3 - 6 * t * t + 9 * t + 1, g = 3 * x * x - 12 * x + 9;
      return { curves: [{ f }, { f: t => f(x) + g * (t - x), col: 'g', w: 2, x0: x - 0.9, x1: x + 0.9 }],
        pts: [{ x, y: f(x), col: 'g' }, { x: 1, y: 5, lab: 'max (1, 5)', col: 'r' }, { x: 3, y: 1, lab: 'min (3, 1)', col: 'r', dy: 18 }],
        out: `${kv('dy/dx', fmt(g, 2))}<br>${Math.abs(g) < 0.05 ? 'The gradient is 0: this is a stationary point.' : g > 0 ? 'Positive gradient: the curve is increasing here.' : 'Negative gradient: the curve is decreasing here.'} The gradient changes from + to − at the maximum and from − to + at the minimum.` }; } }),
  meansd: P({ title: 'mean and standard deviation', xr: [0, 20], yr: [0, 4], h: 220, yticks: [], xs: 2, yl: '',
    sliders: [1, 2, 3, 4, 5, 6].map((i, k) => ['v' + i, 'Value ' + i, 0, 20, 1, [6, 8, 9, 10, 12, 15][k]]),
    draw: p => { const v = Object.values(p), n = v.length, m = v.reduce((s, x) => s + x, 0) / n, va = v.reduce((s, x) => s + (x - m) ** 2, 0) / n, sd = Math.sqrt(va), so = [...v].sort((a, b) => a - b);
      const seen = {}; return { polys: [{ pts: [[m - sd, 0], [m + sd, 0], [m + sd, 3.6], [m - sd, 3.6]], fill: 'b', op: .12 }], segs: [[m, 0, m, 3.6, { col: 'r', w: 2.5 }]],
        pts: v.map(x => { seen[x] = (seen[x] || 0) + 1; return { x, y: seen[x] * 0.7, col: 'b' }; }), texts: [[m, 3.75, 'mean', 'r', 'middle']],
        out: `${kv('Mean x̄', fmt(m, 2))}${kv('Median', fmt((so[2] + so[3]) / 2, 2))}${kv('Range', so[5] - so[0])}${kv('Variance', fmt(va, 2))}${kv('SD', fmt(sd, 2))}<br>The shaded band is one standard deviation either side of the mean. Spread the values out and watch the SD grow.` }; } }),
  dice(el) {
    el.classList.add('wid');
    el.innerHTML = `<h3>Try it: rolling two dice</h3><p class="small">Roll two dice many times and compare how often each total appears with the theoretical probability (gold marks).</p><div class="row"><button class="r1">Roll once</button><button class="ghost r100">Roll 100</button><button class="ghost r1000">Roll 1000</button><button class="ghost rz">Reset</button></div><svg viewBox="0 0 640 260" width="100%" role="img" aria-label="Frequency of dice totals"></svg><div class="wout small"></div>`;
    const f = Array(13).fill(0); let n = 0, last = '';
    const svg = q('svg', el), out = q('.wout', el);
    const draw = () => { let h = ''; const l = 40, b = 30, H = 260, bw = (640 - l - 10) / 11, th = k => (6 - Math.abs(7 - k)) / 36, mx = Math.max(0.2, ...f.map(x => n ? x / n : 0));
      for (let k = 2; k <= 12; k++) { const x = l + (k - 2) * bw, p = n ? f[k] / n : 0, hh = p / mx * (H - b - 20), ty = H - b - th(k) / mx * (H - b - 20);
        h += `<rect x="${x + bw * .14}" y="${H - b - hh}" width="${bw * .72}" height="${hh}" rx="3" fill="var(--blue)"><title>${k}: ${f[k]} times</title></rect><line x1="${x + bw * .08}" x2="${x + bw * .92}" y1="${ty}" y2="${ty}" stroke="var(--gold)" stroke-width="3"/><text x="${x + bw / 2}" y="${H - b + 18}" font-size="12" text-anchor="middle" fill="var(--soft)">${k}</text>`; }
      h += `<line x1="${l}" y1="${H - b}" x2="630" y2="${H - b}" stroke="var(--soft)"/>`; svg.innerHTML = h;
      out.innerHTML = `${kv('Rolls', n)}${last ? kv('Last roll', last) : ''}${kv('Relative frequency of 7', n ? fmt(f[7] / n, 3) : '—')}${kv('P(total = 7)', '6/36 = 0.167')}<br>The more you roll, the closer the blue bars get to the gold marks.`; };
    const roll = m => { for (let i = 0; i < m; i++) { const a = 1 + Math.floor(Math.random() * 6), b = 1 + Math.floor(Math.random() * 6); f[a + b]++; n++; last = `${a} + ${b} = ${a + b}`; } draw(); };
    q('.r1', el).onclick = () => roll(1); q('.r100', el).onclick = () => roll(100); q('.r1000', el).onclick = () => roll(1000); q('.rz', el).onclick = () => { f.fill(0); n = 0; last = ''; draw(); }; draw();
  },
  /* ---------- Year 2 ---------- */
  binapprox: P({ lg: 'r', title: 'binomial approximations of (1 + x)ⁿ', xr: [-0.9, 0.9], yr: [-1, 5], xs: 0.2, sliders: [['n', 'Power n', -3, 5, 0.5, -1], ['x', 'x', -0.5, 0.5, 0.01, 0.1]],
    draw: ({ n, x }) => { const e = t => (1 + t) ** n, t2 = t => 1 + n * t, t3 = t => 1 + n * t + n * (n - 1) / 2 * t * t;
      return { curves: [{ f: e, col: 'b', x0: -0.89 }, { f: t2, col: 'g', dash: 1, w: 2 }, { f: t3, col: 'r', dash: '2 4', w: 2 }], segs: [[x, -1, x, 5, { col: 's', w: 1, dash: 1 }]],
        legend: [['exact (1 + x)ⁿ', 'b'], ['1 + nx', 'g', 1], ['1 + nx + n(n−1)x²/2', 'r', 1]],
        out: `At x = ${fmt(x, 2)}: ${kv('exact', fmt(e(x), 5))}${kv('two terms', fmt(t2(x), 5))}${kv('three terms', fmt(t3(x), 5))}<br>The approximations are best when x is small. ${Number.isInteger(n) && n >= 0 ? 'For a whole-number n the expansion stops, so it is exact with enough terms.' : 'For negative or fractional n the series is infinite and only valid for −1 &lt; x &lt; 1.'}` }; } }),
  converge: P({ title: 'does the series converge?', xr: [0, 21], yr: [-10, 30], xs: 2, xl: 'n', yl: 'Sₙ', sliders: [['a', 'First term a', 1, 10, 1, 4], ['r', 'Common ratio r', -1.5, 1.5, 0.05, 0.5]],
    draw: ({ a, r }) => { const S = []; let s = 0; for (let n = 1; n <= 20; n++) { s += a * r ** (n - 1); S.push([n, s]); }
      const conv = Math.abs(r) < 1, lim = a / (1 - r), ys = S.map(p => p[1]).concat(conv ? [lim] : []), hi = Math.min(1e4, Math.max(5, ...ys)), lo = Math.max(-1e4, Math.min(0, ...ys));
      return { yr: [lo - (hi - lo) * .06, hi + (hi - lo) * .08], pts: S.map(([x, y]) => ({ x, y, r: 4 })), segs: conv ? [[0, lim, 21, lim, { col: 'g', dash: 1 }]] : [],
        out: `${kv('S<sub>20</sub>', fmt(S[19][1], 3))}${conv ? kv('Sum to infinity a/(1 − r)', fmt(lim, 3)) : ''}<br>${conv ? '|r| &lt; 1, so the partial sums settle on the gold line: the series converges.' : '|r| ≥ 1, so the partial sums keep growing or swinging: the series diverges and has no sum to infinity.'}` }; } }),
  lp: P({ title: 'linear programming: slide the profit line', xr: [-0.5, 10], yr: [-0.5, 10], xs: 1, ys: 1,
    note: 'Constraints: x ≥ 0, y ≥ 0, x + y ≤ 8, x + 2y ≤ 12, 3x + y ≤ 18. Maximise P = px + qy.',
    sliders: [['p', 'p (profit on x)', 1, 10, 1, 3], ['q', 'q (profit on y)', 1, 10, 1, 4], ['L', 'Move the line: P =', 0, 60, 1, 12]],
    draw: ({ p, q: qq, L }) => { const V = [[0, 0], [6, 0], [5, 3], [4, 4], [0, 6]], vals = V.map(([x, y]) => p * x + qq * y), best = Math.max(...vals);
      return { polys: [{ pts: V, fill: 'b', op: .2, stroke: 'b' }], curves: [{ f: x => 8 - x, col: 's', w: 1 }, { f: x => (12 - x) / 2, col: 's', w: 1 }, { f: x => 18 - 3 * x, col: 's', w: 1 }, { f: x => (L - p * x) / qq, col: 'g', w: 2.5, dash: 1 }],
        pts: V.map(([x, y], i) => ({ x, y, col: vals[i] === best ? 'r' : 'k', lab: `(${x}, ${y}): ${vals[i]}`, dy: y === 0 ? 16 : -8 })),
        out: `${kv('Maximum P', best)}${kv('at', V.filter((_, i) => vals[i] === best).map(v => `(${v})`).join(' and '))}<br>${L > best ? 'The gold line has left the region: no point inside gives this much profit.' : 'Push the gold line further out. The last corner it touches before leaving the region gives the maximum.'}` }; } }),
  quadineq: P({ title: 'solving a quadratic inequality', xr: [-6, 6], yr: [-10, 10], sliders: [['p', 'Root p', -5, 5, 0.5, -2], ['q', 'Root q', -5, 5, 0.5, 3], ['s', 'Sign of x² term', -1, 1, 2, 1, v => v > 0 ? '+' : '−']],
    draw: ({ p, q: qq, s }) => { const a = Math.min(p, qq), b = Math.max(p, qq), f = x => s * (x - p) * (x - qq);
      const neg = s > 0 ? `${fmt(a)} &lt; x &lt; ${fmt(b)}` : `x &lt; ${fmt(a)} or x &gt; ${fmt(b)}`, pos = s > 0 ? `x &lt; ${fmt(a)} or x &gt; ${fmt(b)}` : `${fmt(a)} &lt; x &lt; ${fmt(b)}`;
      return { curves: [{ f }], areas: [{ f: x => Math.max(0, f(x)), a: -6, b: 6, fill: 'b', op: .25 }, { f: x => Math.min(0, f(x)), a: -6, b: 6, fill: 'r', op: .25 }], pts: [{ x: a, y: 0, col: 'k' }, { x: b, y: 0, col: 'k' }],
        out: `y = ${s > 0 ? '' : '−'}(x${sg(-p)})(x${sg(-qq)})<br>${kv('y &gt; 0 (blue)', a === b ? (s > 0 ? 'x ≠ ' + fmt(a) : 'none') : pos)}${kv('y &lt; 0 (red)', a === b ? (s > 0 ? 'none' : 'x ≠ ' + fmt(a)) : neg)}` }; } }),
  circle: P({ title: 'the equation of a circle', xr: [-10, 10], yr: [-6.5, 6.5], eq: 1, xs: 1, ys: 1, sliders: [['a', 'Centre a', -4, 4, 0.5, 1], ['b', 'Centre b', -4, 4, 0.5, -1], ['r', 'Radius r', 0.5, 5, 0.5, 3]],
    draw: ({ a, b, r }) => ({ params: [{ fx: t => a + r * Math.cos(t), fy: t => b + r * Math.sin(t), t0: 0, t1: 2 * Math.PI }], segs: [[a, b, a + r, b, { col: 'g', w: 2 }]], pts: [{ x: a, y: b, lab: `C(${fmt(a)}, ${fmt(b)})` }],
      out: `(x${sg(-a)})² + (y${sg(-b)})² = ${fmt(r * r)}<br>Expanded: x² + y²${sg(-2 * a)}x${sg(-2 * b)}y${sg(a * a + b * b - r * r)} = 0, so 2g = ${fmt(-2 * a)}, 2f = ${fmt(-2 * b)}, c = ${fmt(a * a + b * b - r * r)}, and r = √(g² + f² − c).` }) }),
  dot: P({ title: 'the dot product and projection', xr: [-8, 8], yr: [-6, 6], eq: 1, sliders: [['ax', 'a: x', -5, 5, 1, 4], ['ay', 'a: y', -5, 5, 1, 3], ['bx', 'b: x', -5, 5, 1, 5], ['by', 'b: y', -5, 5, 1, 0]],
    draw: ({ ax, ay, bx, by }) => { const d = ax * bx + ay * by, la = Math.hypot(ax, ay), lb = Math.hypot(bx, by); if (!la || !lb) return { out: 'Choose non-zero vectors.' };
      const t = d / (lb * lb), px = t * bx, py = t * by, ang = Math.acos(Math.max(-1, Math.min(1, d / (la * lb)))) / deg;
      return { segs: [[0, 0, ax, ay, { col: 'b', w: 3, arrow: 1 }], [0, 0, bx, by, { col: 'g', w: 3, arrow: 1 }], [ax, ay, px, py, { col: 's', dash: 1, w: 1.5 }], [0, 0, px, py, { col: 'r', w: 5 }]],
        legend: [['a', 'b'], ['b', 'g'], ['projection of a on b', 'r']],
        out: `${kv('a · b', `${ax}×${bx} + ${ay}×${by} = ${d}`)}${kv('Angle', fmt(ang, 1) + '°')}${kv('Scalar projection a·b/|b|', fmt(d / lb))}<br>${d === 0 ? 'a · b = 0, so the vectors are perpendicular.' : d > 0 ? 'Positive dot product: the angle is acute.' : 'Negative dot product: the angle is obtuse.'}` }; } }),
  corr: P({ title: 'correlation and the regression line', xr: [0, 13], yr: [0, 14], xs: 1, ys: 2, sliders: [['s', 'Strength and direction', -1, 1, 0.1, 0.7]],
    draw: ({ s }) => { const pts = NOISE.map((e, i) => [i + 1, 7 + s * 0.8 * (i - 5.5) + (1 - Math.abs(s)) * e * 2.2]);
      const n = pts.length, mx = pts.reduce((a, p) => a + p[0], 0) / n, my = pts.reduce((a, p) => a + p[1], 0) / n;
      let sxy = 0, sxx = 0, syy = 0; pts.forEach(([x, y]) => { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; });
      const r = sxy / Math.sqrt(sxx * syy), b = sxy / sxx, a = my - b * mx;
      return { pts: pts.map(([x, y]) => ({ x, y, r: 4.5 })).concat([{ x: mx, y: my, col: 'g', lab: 'mean point' }]), curves: [{ f: x => a + b * x, col: 'r', w: 2 }],
        out: `${kv('r', fmt(r, 3))}${kv('Regression line', `y = ${fmt(a, 2)}${sg(b, 3)}x`)}<br>${Math.abs(r) > 0.8 ? 'Strong' : Math.abs(r) > 0.4 ? 'Moderate' : Math.abs(r) > 0.1 ? 'Weak' : 'No clear'} ${r > 0.1 ? 'positive' : r < -0.1 ? 'negative' : ''} correlation. The regression line always passes through the mean point.` }; } }),
  growth: P({ title: 'exponential growth and decay', xr: [0, 20], yr: [0, 200], xl: 't', yl: 'A', xs: 2, sliders: [['A', 'Starting amount A₀', 10, 100, 5, 50], ['k', 'Rate k', -0.3, 0.3, 0.01, 0.1]],
    draw: ({ A, k }) => { const f = t => A * Math.exp(k * t), T = Math.log(2) / Math.abs(k);
      return { curves: [{ f }], segs: k && T <= 20 ? [[T, 0, T, f(T), { col: 'g', dash: 1 }], [0, f(T), T, f(T), { col: 'g', dash: 1 }]] : [], pts: [{ x: 0, y: A, lab: 'A₀ = ' + A }],
        out: `A = ${A}e<sup>${fmt(k, 2)}t</sup><br>${kv('A after 10 units', fmt(f(10), 1))}${k ? kv(k > 0 ? 'Doubling time' : 'Half-life', `ln 2 / ${fmt(Math.abs(k), 2)} = ${fmt(T, 2)}`) : ''}<br>${k > 0 ? 'k &gt; 0: growth. The amount doubles every ' + fmt(T, 2) + ' units, whatever the starting amount.' : k < 0 ? 'k &lt; 0: decay. The amount halves every ' + fmt(T, 2) + ' units.' : 'k = 0: no change.'}` }; } }),
  area: P({ title: 'definite integrals and signed area', xr: [-3.2, 3.2], yr: [-4, 4], sliders: [['a', 'Lower limit a', -3, 3, 0.1, -1], ['b', 'Upper limit b', -3, 3, 0.1, 2.5]],
    note: 'f(x) = x³ − 4x, so F(x) = x⁴/4 − 2x².',
    draw: ({ a, b }) => { const f = x => x ** 3 - 4 * x, F = x => x ** 4 / 4 - 2 * x * x, lo = Math.min(a, b), hi = Math.max(a, b);
      let tot = 0; for (let i = 0; i < 2000; i++) { const x = lo + (hi - lo) * (i + .5) / 2000; tot += Math.abs(f(x)) * (hi - lo) / 2000; }
      return { curves: [{ f }], areas: [{ f: x => Math.max(0, f(x)), a: lo, b: hi, fill: 'b', op: .35 }, { f: x => Math.min(0, f(x)), a: lo, b: hi, fill: 'r', op: .35 }], segs: [[a, -4, a, 4, { col: 's', dash: 1, w: 1 }], [b, -4, b, 4, { col: 's', dash: 1, w: 1 }]],
        out: `${kv('∫ from a to b', `F(${fmt(b, 1)}) − F(${fmt(a, 1)}) = ${fmt(F(b) - F(a), 3)}`)}${kv('Total area', fmt(tot, 3))}<br>Area below the x-axis (red) counts as negative in the integral, so to find the total area, integrate each part separately and add the sizes.` }; } }),
  box: P({ title: 'make the biggest open box', xr: [0, 12], yr: [0, 1200], xl: 'x', yl: 'V', xs: 1, ys: 200, sliders: [['x', 'Cut-out square side x (cm)', 0, 12, 0.25, 2]],
    note: 'Cut a square of side x from each corner of a 24 cm × 24 cm card and fold up the sides. V = x(24 − 2x)².',
    draw: ({ x }) => { const V = t => t * (24 - 2 * t) ** 2;
      return { curves: [{ f: V }], pts: [{ x, y: V(x), col: 'g', lab: `V = ${fmt(V(x), 1)}` }, { x: 4, y: 1024, col: 'r', lab: 'max (4, 1024)', dy: -10, anchor: 'middle', dx: 0 }],
        out: `${kv('Base', `${fmt(24 - 2 * x, 2)} cm × ${fmt(24 - 2 * x, 2)} cm`)}${kv('Height', fmt(x, 2) + ' cm')}${kv('Volume', fmt(V(x), 1) + ' cm³')}<br>dV/dx = (24 − 2x)(24 − 6x) = 0 at x = 4, giving the largest volume, 1024 cm³.` }; } }),
  /* ---------- Year 3 ---------- */
  transform: P({ title: 'a linear transformation', xr: [-7, 7], yr: [-6, 6], eq: 1, xs: 1, ys: 1, sliders: [['a', 'a', -2, 2, 0.5, 0], ['b', 'b', -2, 2, 0.5, -1], ['c', 'c', -2, 2, 0.5, 1], ['d', 'd', -2, 2, 0.5, 0]],
    note: 'The flag F is mapped by the matrix (a b / c d). Start: a rotation of 90° anticlockwise.',
    draw: ({ a, b, c: k, d }) => { const F = [[0, 0], [0, 3], [2, 3], [2, 2], [1, 2], [1, 0]], T = ([x, y]) => [a * x + b * y, k * x + d * y], D = a * d - b * k;
      const name = (a === 0 && d === 0 && b === -1 && k === 1) ? 'rotation of 90° anticlockwise' : (a === 0 && d === 0 && b === 1 && k === -1) ? 'rotation of 90° clockwise' : (a === -1 && d === -1 && !b && !k) ? 'rotation of 180° (half turn)' : (a === 1 && d === -1 && !b && !k) ? 'reflection in the x-axis' : (a === -1 && d === 1 && !b && !k) ? 'reflection in the y-axis' : (!a && !d && b === 1 && k === 1) ? 'reflection in y = x' : (a === d && !b && !k && a) ? 'enlargement, scale factor ' + fmt(a) : '';
      return { polys: [{ pts: F, fill: 's', op: .25, stroke: 's', dash: 1 }, { pts: F.map(T), fill: 'b', op: .35, stroke: 'b' }], pts: [{ x: 2, y: 3, col: 's', r: 3 }, { x: T([2, 3])[0], y: T([2, 3])[1], col: 'b', r: 4, lab: `(${fmt(T([2, 3])[0])}, ${fmt(T([2, 3])[1])})` }],
        out: `${kv('det', fmt(D))}${name ? kv('This is a', name) : ''}<br>${D === 0 ? 'det = 0: the flag collapses onto a line, so the transformation cannot be undone.' : D < 0 ? 'det &lt; 0: the image is a mirror image (flipped).' : 'det &gt; 0: the image keeps its orientation.'} Area scale factor |det| = ${fmt(Math.abs(D))}.` }; } }),
  locus: P({ title: 'the parabola as a locus', xr: [-8, 8], yr: [-3.5, 9], eq: 1, xs: 1, ys: 1, sliders: [['a', 'Focal length a', 0.5, 3, 0.5, 1], ['t', 'Move P along the curve', -3, 3, 0.1, 1.5]],
    note: 'Every point P on the parabola x² = 4ay is the same distance from the focus S(0, a) as from the directrix y = −a.',
    draw: ({ a, t }) => { const px = 2 * a * t, py = a * t * t, PS = Math.hypot(px, py - a), PM = py + a;
      return { curves: [{ f: x => x * x / (4 * a) }, { f: () => -a, col: 'r', dash: 1, w: 1.5 }], segs: [[px, py, 0, a, { col: 'g', w: 2.5 }], [px, py, px, -a, { col: 'r', w: 2.5 }]],
        pts: [{ x: 0, y: a, lab: 'S', col: 'g' }, { x: px, y: py, lab: 'P', col: 'k' }, { x: px, y: -a, lab: 'M', col: 'r', dy: 16 }],
        out: `x² = ${fmt(4 * a)}y<br>${kv('PS', fmt(PS, 3))}${kv('PM', fmt(PM, 3))}<br>However you move P, PS = PM. The focus is (0, ${fmt(a)}) and the directrix is y = ${fmt(-a)}.` }; } }),
  trigtrans: P({ title: 'y = A sin(Bx + C) + D', xr: [0, 360], yr: [-5, 5], xticks: [90, 180, 270, 360].map(v => [v, v + '°']), ys: 1, h: 320,
    sliders: [['A', 'Amplitude A', 0.5, 3, 0.5, 2], ['B', 'B', 0.5, 3, 0.5, 1], ['C', 'Phase C (degrees)', -180, 180, 15, 0, v => v + '°'], ['D', 'Vertical shift D', -2, 2, 0.5, 0]],
    draw: ({ A, B, C, D }) => ({ curves: [{ f: x => Math.sin(x * deg), col: 's', dash: 1, w: 1.5 }, { f: x => A * Math.sin((B * x + C) * deg) + D }], segs: [[0, D, 360, D, { col: 'g', dash: 1, w: 1 }]],
      out: `${kv('Amplitude', fmt(A))}${kv('Period 360°/B', fmt(360 / B, 1) + '°')}${kv('Maximum', fmt(A + D))}${kv('Minimum', fmt(D - A))}<br>The dashed grey curve is y = sin x for comparison. A stretches it vertically, B squeezes it horizontally, C slides it left or right, and D moves it up or down.` }) }),
  harmonic: P({ title: 'the harmonic form a sin x + b cos x = R sin(x + α)', xr: [0, 360], yr: [-6, 6], xticks: [90, 180, 270, 360].map(v => [v, v + '°']), ys: 1, h: 320, sliders: [['a', 'a', -5, 5, 1, 3], ['b', 'b', -5, 5, 1, 4]],
    draw: ({ a, b }) => { const R = Math.hypot(a, b), al = Math.atan2(b, a) / deg, xm = ((90 - al) % 360 + 360) % 360;
      return { curves: [{ f: x => a * Math.sin(x * deg), col: 's', w: 1 }, { f: x => b * Math.cos(x * deg), col: 's', w: 1, dash: 1 }, { f: x => a * Math.sin(x * deg) + b * Math.cos(x * deg), col: 'b', w: 3 }, { f: x => R * Math.sin((x + al) * deg), col: 'g', dash: 1, w: 2 }],
        pts: R ? [{ x: xm, y: R, col: 'r', lab: `max ${fmt(R, 2)} at ${fmt(xm, 1)}°` }] : [],
        out: `${kv('R = √(a² + b²)', fmt(R, 3))}${kv('α', fmt(al, 2) + '°')}<br>The blue curve (the sum) and the gold dashed curve R sin(x + α) are the same curve. The maximum value is R and the minimum is −R.` }; } }),
  trapezium: P({ title: 'the trapezium rule', xr: [0.5, 3.3], yr: [0, 1.2], xs: 0.5, ys: 0.2, sliders: [['n', 'Number of strips n', 1, 12, 1, 4]],
    note: 'Estimate ∫ from 1 to 3 of 1/x dx. The exact value is ln 3.',
    draw: ({ n }) => { const f = x => 1 / x, h = 2 / n; let est = 0; const polys = [];
      for (let i = 0; i < n; i++) { const a = 1 + i * h, b = a + h; est += h / 2 * (f(a) + f(b)); polys.push({ pts: [[a, 0], [a, f(a)], [b, f(b)], [b, 0]], fill: 'b', op: .25, stroke: 'b' }); }
      return { polys, curves: [{ f, x0: 0.6 }], out: `${kv('h', fmt(h, 4))}${kv('Trapezium estimate', fmt(est, 4))}${kv('Exact ln 3', fmt(Math.log(3), 4))}${kv('Error', fmt(est - Math.log(3), 4))}<br>The curve bends below each straight top, so the rule overestimates here. More strips make the error smaller.` }; } }),
  volume: P({ title: 'volume of revolution with discs', xr: [-0.3, 4.4], yr: [-2.5, 2.5], xs: 0.5, ys: 0.5, h: 300, sliders: [['n', 'Number of discs', 1, 24, 1, 6]],
    note: 'Rotate y = √x from x = 0 to x = 4 about the x-axis. Exact volume = π∫x dx = 8π.',
    draw: ({ n }) => { const f = Math.sqrt, h = 4 / n; let V = 0; const polys = [];
      for (let i = 0; i < n; i++) { const a = i * h, r = f(a + h); V += Math.PI * r * r * h; polys.push({ pts: [[a, -r], [a, r], [a + h, r], [a + h, -r]], fill: 'b', op: .25, stroke: 'b' }); }
      return { polys, curves: [{ f, x0: 0, x1: 4, col: 'g' }, { f: x => -f(x), x0: 0, x1: 4, col: 'g', dash: 1 }], out: `${kv('Sum of discs πr²h', fmt(V, 4))}${kv('Exact 8π', fmt(8 * Math.PI, 4))}<br>Each disc is a thin cylinder whose radius is the height of the curve at its right edge, so the discs overestimate. As they get thinner, their total volume tends to π∫y² dx.` }; } }),
  regress: P({ title: 'least squares regression', xr: [0, 12], yr: [0, 12], xs: 1, ys: 1, sliders: [['px', 'Extra point x', 0, 12, 0.5, 10], ['py', 'Extra point y', 0, 12, 0.5, 2]],
    note: 'Eight fixed data points plus one point you control. Watch how one unusual point pulls the line.',
    draw: ({ px, py }) => { const D = [[1, 2.1], [2, 2.9], [3, 3.8], [4, 4.4], [5, 5.6], [6, 6.1], [7, 7.3], [8, 7.8], [px, py]], n = D.length;
      const mx = D.reduce((a, p) => a + p[0], 0) / n, my = D.reduce((a, p) => a + p[1], 0) / n; let sxy = 0, sxx = 0, syy = 0;
      D.forEach(([x, y]) => { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; }); const b = sxy / sxx, a = my - b * mx, r = sxy / Math.sqrt(sxx * syy);
      return { curves: [{ f: x => a + b * x, col: 'r', w: 2 }], segs: D.map(([x, y]) => [x, y, x, a + b * x, { col: 's', w: 1, dash: 1 }]), pts: D.map(([x, y], i) => ({ x, y, col: i === 8 ? 'g' : 'b', r: i === 8 ? 6 : 4.5 })),
        out: `${kv('Line of y on x', `y = ${fmt(a, 3)}${sg(b, 3)}x`)}${kv('r', fmt(r, 3))}<br>The line makes the sum of the squared vertical distances (dashed) as small as possible. It always passes through (x̄, ȳ) = (${fmt(mx, 2)}, ${fmt(my, 2)}).` }; } })
,
  /* ---------- added 2026-12-20: chapters that had no interactive ---------- */
  cayley(el) {
    el.classList.add('wid');
    const OPS = [
      ['a + b (mod n)', (a, b, n) => (a + b) % n],
      ['a × b (mod n)', (a, b, n) => (a * b) % n],
      ['a + b + ab (mod n)', (a, b, n) => (a + b + a * b) % n],
      ['a − b (mod n)', (a, b, n) => ((a - b) % n + n) % n],
      ['the larger of a and b', (a, b) => Math.max(a, b)]
    ];
    let op = 0;
    el.innerHTML = `<h3>Try it: build a Cayley table</h3><p class="small">Choose an operation on the set {0, 1, …, n − 1}. The table fills itself in, and the properties are checked for you.</p><div class="row ops">${OPS.map((o, i) => `<button class="ghost" data-o="${i}" aria-pressed="${i === 0}">a ∗ b = ${o[0]}</button>`).join('')}</div><div class="ctl"><label class="sl">Size of the set n <b class="vn"></b><input type="range" min="3" max="6" step="1" value="4" aria-label="Size of the set n"></label></div><div class="tbl"></div><div class="wout small"></div>`;
    const inp = q('input', el), out = q('.wout', el), tb = q('.tbl', el);
    const draw = () => {
      const n = +inp.value, f = OPS[op][1], S = [...Array(n).keys()];
      q('.vn', el).textContent = n;
      const T = S.map(a => S.map(b => f(a, b, n)));
      const comm = S.every(a => S.every(b => T[a][b] === T[b][a]));
      const assoc = S.every(a => S.every(b => S.every(c => T[T[a][b]][c] === T[a][T[b][c]])));
      const e = S.find(x => S.every(a => T[x][a] === a && T[a][x] === a));
      const inv = e === undefined ? [] : S.map(a => S.find(b => T[a][b] === e && T[b][a] === e));
      tb.innerHTML = `<table class="cay"><tr><th>∗</th>${S.map(b => `<th>${b}</th>`).join('')}</tr>${S.map(a => `<tr><th>${a}</th>${S.map(b => `<td${e !== undefined && T[a][b] === e ? ' class="e"' : ''}>${T[a][b]}</td>`).join('')}</tr>`).join('')}</table>`;
      const invTxt = e === undefined ? 'no identity, so no inverses' : S.map((a, i) => `${a}⁻¹ = ${inv[i] === undefined ? 'none' : inv[i]}`).join(', ');
      out.innerHTML = `${kv('Closed', 'yes')}${kv('Commutative', comm ? 'yes (table is symmetric)' : 'no')}${kv('Associative', assoc ? 'yes' : 'no')}${kv('Identity', e === undefined ? 'none' : e)}<br>Inverses: ${invTxt}. ${e !== undefined ? 'Gold cells are where the answer is the identity: each one pairs an element with its inverse.' : ''}`;
    };
    qa('.ops button', el).forEach(b => b.onclick = () => { op = +b.dataset.o; qa('.ops button', el).forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
    inp.addEventListener('input', draw); draw();
  },
  venn2(el) {
    el.classList.add('wid');
    const R = [
      ['A', (a, b) => a], ['B', (a, b) => b], ['A ∪ B', (a, b) => a || b], ['A ∩ B', (a, b) => a && b],
      ['A′', (a, b) => !a], ['A ∩ B′', (a, b) => a && !b], ['(A ∪ B)′', (a, b) => !a && !b], ['A′ ∪ B′', (a, b) => !a || !b]
    ];
    let pick = 2;
    el.innerHTML = `<h3>Try it: shading a two-set Venn diagram</h3><p class="small">Set the number of elements in each region, then choose a set to shade.</p><div class="row regs">${R.map((r, i) => `<button class="ghost" data-r="${i}" aria-pressed="${i === pick}">${r[0]}</button>`).join('')}</div><div class="ctl">${[['a', 'In A only', 8], ['ab', 'In both', 5], ['b', 'In B only', 6], ['n', 'In neither', 3]].map(s => `<label class="sl">${s[1]} <b data-v="${s[0]}"></b><input type="range" data-k="${s[0]}" min="0" max="20" step="1" value="${s[2]}" aria-label="${s[1]}"></label>`).join('')}</div><svg viewBox="0 0 640 300" width="100%" role="img" aria-label="Venn diagram"></svg><div class="wout small"></div>`;
    const svg = q('svg', el), out = q('.wout', el), C = [[255, 150, 105, 'A'], [385, 150, 105, 'B']];
    const draw = () => {
      const v = {}; qa('input[data-k]', el).forEach(i => { v[i.dataset.k] = +i.value; q(`b[data-v="${i.dataset.k}"]`, el).textContent = i.value; });
      const regs = [[[1, 0], v.a, 190, 155], [[1, 1], v.ab, 320, 155], [[0, 1], v.b, 450, 155], [[0, 0], v.n, 60, 270]];
      const f = R[pick][1]; let tot = 0;
      svg.innerHTML = vennSvg(C, regs.filter(r => f(...r[0])).map(r => r[0]), 300) + regs.map(r => `<text x="${r[2]}" y="${r[3]}" font-size="18" font-weight="700" text-anchor="middle" fill="var(--ink)">${r[1]}</text>`).join('');
      regs.forEach(r => { if (f(...r[0])) tot += r[1]; });
      const all = v.a + v.ab + v.b + v.n;
      out.innerHTML = `${kv('n(' + R[pick][0] + ')', tot)}${kv('n(A)', v.a + v.ab)}${kv('n(B)', v.ab + v.b)}${kv('n(U)', all)}<br>Check: n(A ∪ B) = n(A) + n(B) − n(A ∩ B) = ${v.a + v.ab} + ${v.ab + v.b} − ${v.ab} = ${v.a + v.ab + v.b}.`;
    };
    qa('.regs button', el).forEach(b => b.onclick = () => { pick = +b.dataset.r; qa('.regs button', el).forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
    qa('input', el).forEach(i => i.addEventListener('input', draw)); draw();
  },
  venn3(el) {
    el.classList.add('wid');
    const R = [
      ['(A ∩ B)′', (a, b, c) => !(a && b)], ['A′ ∪ B′', (a, b, c) => !a || !b],
      ['(A ∪ B)′', (a, b, c) => !(a || b)], ['A′ ∩ B′', (a, b, c) => !a && !b],
      ['A ∩ (B ∪ C)', (a, b, c) => a && (b || c)], ['(A ∩ B) ∪ (A ∩ C)', (a, b, c) => (a && b) || (a && c)],
      ['A ∪ (B ∩ C)', (a, b, c) => a || (b && c)], ['A ∩ B ∩ C', (a, b, c) => a && b && c], ['A only', (a, b, c) => a && !b && !c]
    ];
    let pick = 0;
    el.innerHTML = `<h3>Try it: shading three-set expressions</h3><p class="small">Choose an expression to shade. Compare the pairs in each row: when two expressions shade exactly the same regions, they are equal. That is how De Morgan's laws and the distributive law work.</p><div class="row regs">${R.map((r, i) => `<button class="ghost" data-r="${i}" aria-pressed="${i === pick}">${r[0]}</button>`).join('')}</div><svg viewBox="0 0 640 340" width="100%" role="img" aria-label="Three-set Venn diagram"></svg><div class="wout small"></div>`;
    const svg = q('svg', el), out = q('.wout', el), C = [[270, 135, 95, 'A'], [370, 135, 95, 'B'], [320, 220, 95, 'C']];
    const bits = []; for (let i = 0; i < 8; i++) bits.push([i & 4 ? 1 : 0, i & 2 ? 1 : 0, i & 1 ? 1 : 0]);
    const draw = () => {
      const f = R[pick][1], on = bits.filter(b => f(...b));
      svg.innerHTML = vennSvg(C, on, 340);
      const same = R.map((r, i) => i).filter(i => i !== pick && bits.every(b => !!R[i][1](...b) === !!f(...b))).map(i => R[i][0]);
      out.innerHTML = `${kv('Regions shaded', on.length + ' of 8')}<br>${same.length ? `Same shading as: <b>${same.join(', ')}</b>, so ${R[pick][0]} = ${same.join(' = ')}.` : 'No other expression in the list shades exactly these regions.'}`;
    };
    qa('.regs button', el).forEach(b => b.onclick = () => { pick = +b.dataset.r; qa('.regs button', el).forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
    draw();
  },
  inverse: P({ title: 'a function and its inverse', xr: [-8, 8], yr: [-6.5, 6.5], eq: 1, xs: 1, ys: 1,
    sliders: [['a', 'Gradient a in f(x) = ax + b', -3, 3, 0.5, 2], ['b', 'b', -4, 4, 0.5, 1], ['p', 'Point x = p', -3, 3, 0.5, 1]],
    draw: ({ a, b, p }) => {
      if (a === 0) return { curves: [{ f: () => b, col: 'b' }, { f: x => x, col: 's', dash: 1, w: 1.5 }], out: `f(x) = ${fmt(b)} is a constant function. Every x gives the same output, so f is not one-to-one and has <b>no inverse</b>.` };
      const fp = a * p + b;
      return { curves: [{ f: x => a * x + b, col: 'b' }, { f: x => (x - b) / a, col: 'r' }, { f: x => x, col: 's', dash: 1, w: 1.5 }],
        segs: [[p, fp, fp, p, { col: 'g', dash: 1 }]],
        pts: [{ x: p, y: fp, col: 'b', lab: `(${fmt(p)}, ${fmt(fp)})` }, { x: fp, y: p, col: 'r', lab: `(${fmt(fp)}, ${fmt(p)})` }],
        legend: [['f(x)', 'b'], ['f⁻¹(x)', 'r'], ['y = x', 's', 1]],
        out: `${kv('f(x)', `${cx(a)}x${b ? sg(b) : ''}`)}${kv('f⁻¹(x)', `(x${b ? sg(-b) : ''})${a === 1 ? '' : ' / ' + fmt(a)}`)}<br>The inverse undoes f: f(${fmt(p)}) = ${fmt(fp)} and f⁻¹(${fmt(fp)}) = ${fmt(p)}. Its graph is the reflection of f in the line y = x, so every point (x, y) on f becomes (y, x) on f⁻¹.` };
    } }),
  /* Year 2 */
  polyroots: P({ title: 'roots that cross, touch or flatten', xr: [-5, 5], yr: [-12, 12], xs: 1, ys: 2,
    sliders: [['p', 'Root p', -4, 4, 0.5, -2], ['m', 'Power of (x − p)', 1, 3, 1, 2], ['r', 'Root q', -4, 4, 0.5, 2], ['k', 'Power of (x − q)', 1, 3, 1, 1], ['s', 'Sign of the leading term', -1, 1, 2, 1, v => v > 0 ? '+' : '−']],
    draw: ({ p, m, r, k, s }) => {
      const f = x => s * (x - p) ** m * (x - r) ** k, d = m + k;
      const how = e => e === 1 ? 'crosses the x-axis' : e === 2 ? 'touches the x-axis and turns back' : 'crosses with a flat bend (point of inflection)';
      const endR = s > 0 ? 'up' : 'down', endL = (d % 2 === 0) === (s > 0) ? 'up' : 'down';
      return { curves: [{ f, col: 'b' }], pts: p === r ? [{ x: p, y: 0, col: 'r' }] : [{ x: p, y: 0, col: 'r', lab: 'p' }, { x: r, y: 0, col: 'g', lab: 'q' }],
        out: `${kv('y', `${s < 0 ? '−' : ''}(x${sg(-p)})${m > 1 ? '<sup>' + m + '</sup>' : ''}(x${sg(-r)})${k > 1 ? '<sup>' + k + '</sup>' : ''}`)}${kv('Degree', d)}<br>${p === r ? `Both factors give the same root, so it has power ${d}: the curve ${how(d % 2 ? (d === 1 ? 1 : 3) : 2)}.` : `At x = ${fmt(p)} the curve ${how(m)}. At x = ${fmt(r)} it ${how(k)}.`} Far to the right the curve goes ${endR}; far to the left it goes ${endL}.` };
    } }),
  compound: P({ title: 'the compound angle formula for sin(x + B)', xr: [0, 360], yr: [-2.2, 2.2], xticks: [90, 180, 270, 360].map(v => [v, v + '°']), ys: 0.5, h: 320, lg: 'r',
    sliders: [['B', 'Angle B', 0, 180, 5, 60, v => v + '°'], ['x', 'Angle x', 0, 360, 5, 30, v => v + '°']],
    draw: ({ B, x }) => {
      const s = t => Math.sin(t * deg), co = t => Math.cos(t * deg);
      const L = s(x + B), Rr = s(x) * co(B) + co(x) * s(B), W = s(x) + s(B);
      return { curves: [{ f: t => s(t + B), col: 'b', w: 4 }, { f: t => s(t) * co(B) + co(t) * s(B), col: 'g', dash: 1 }, { f: t => s(t) + s(B), col: 'r', w: 1.5, dash: '2 4' }],
        segs: [[x, -2.2, x, 2.2, { col: 's', w: 1 }]], pts: [{ x, y: L, col: 'b' }, { x, y: W, col: 'r', r: 4 }],
        legend: [['sin(x + B)', 'b'], ['sin x cos B + cos x sin B', 'g', 1], ['sin x + sin B (wrong)', 'r', 1]],
        out: `${kv('sin(' + x + '° + ' + B + '°)', fmt(L, 4))}${kv('sin x cos B + cos x sin B', fmt(Rr, 4))}${kv('sin x + sin B', fmt(W, 4))}<br>The blue and gold curves lie exactly on top of each other for every x and every B: that is the identity. The red curve shows that sin(x + B) is <b>not</b> sin x + sin B.` };
    } }),
    /* Year 3 */
  truth(el) {
    el.classList.add('wid');
    const E = [['p ∧ q', (p, q) => p && q], ['p ∨ q', (p, q) => p || q], ['p → q', (p, q) => !p || q], ['¬p ∨ q', (p, q) => !p || q], ['q → p', (p, q) => !q || p], ['¬q → ¬p', (p, q) => q || !p], ['p ↔ q', (p, q) => p === q], ['¬(p ∧ q)', (p, q) => !(p && q)], ['¬p ∨ ¬q', (p, q) => !p || !q]];
    let pick = 2, P1 = true, Q1 = false;
    el.innerHTML = `<h3>Try it: truth tables</h3><p class="small">Choose a statement, then set p and q to see which row of the table you are in.</p><div class="row ex">${E.map((x, i) => `<button class="ghost" data-e="${i}" aria-pressed="${i === pick}">${x[0]}</button>`).join('')}</div><div class="row"><button class="tp"></button><button class="tq"></button></div><div class="tbl"></div><div class="wout small"></div>`;
    const tb = q('.tbl', el), out = q('.wout', el), TF = v => v ? 'T' : 'F';
    const draw = () => {
      const f = E[pick][1]; q('.tp', el).textContent = 'p is ' + (P1 ? 'true' : 'false'); q('.tq', el).textContent = 'q is ' + (Q1 ? 'true' : 'false');
      q('.tp', el).setAttribute('aria-pressed', P1); q('.tq', el).setAttribute('aria-pressed', Q1);
      const rows = [[true, true], [true, false], [false, true], [false, false]];
      tb.innerHTML = `<table class="cay"><tr><th>p</th><th>q</th><th>${E[pick][0]}</th></tr>${rows.map(([p, q2]) => `<tr${p === P1 && q2 === Q1 ? ' class="now"' : ''}><td>${TF(p)}</td><td>${TF(q2)}</td><td><b>${TF(f(p, q2))}</b></td></tr>`).join('')}</table>`;
      const col = rows.map(r => f(...r)), same = E.map((x, i) => i).filter(i => i !== pick && rows.every((r, j) => E[i][1](...r) === col[j])).map(i => E[i][0]);
      out.innerHTML = `${kv('With these values, ' + E[pick][0] + ' is', f(P1, Q1) ? 'true' : 'false')}<br>${col.every(v => v) ? 'Every row is T, so this statement is a tautology. ' : ''}${same.length ? `It has the same truth table as <b>${same.join(', ')}</b>, so they are logically equivalent.` : ''}${pick === 2 ? ' Note that p → q is false only when p is true and q is false.' : ''}`;
    };
    qa('.ex button', el).forEach(b => b.onclick = () => { pick = +b.dataset.e; qa('.ex button', el).forEach(x => x.setAttribute('aria-pressed', x === b)); draw(); });
    q('.tp', el).onclick = () => { P1 = !P1; draw(); }; q('.tq', el).onclick = () => { Q1 = !Q1; draw(); };
    draw();
  },
  partangent: P({ title: 'tangent and normal to y² = 4ax', xr: [-7, 12], yr: [-9, 9], eq: 1, xs: 2, ys: 2, lg: 'r',
    sliders: [['a', 'a', 0.5, 2, 0.5, 1], ['t', 'Parameter t of P(at², 2at)', -3, 3, 0.25, 1.5]],
    draw: ({ a, t }) => {
      const px = a * t * t, py = 2 * a * t, base = { params: [{ fx: s => a * s * s, fy: s => 2 * a * s, t0: -4, t1: 4, col: 'b' }], segs: [[-a, -9, -a, 9, { col: 's', dash: 1, w: 1.5 }]] };
      if (t === 0) return Object.assign(base, { segs: base.segs.concat([[0, -9, 0, 9, { col: 'g' }], [-7, 0, 12, 0, { col: 'r', w: 2 }]]), pts: [{ x: 0, y: 0, col: 'k', lab: 'P(0, 0)' }, { x: a, y: 0, col: 'r', lab: 'S', dy: 16 }],
        legend: [['tangent', 'g'], ['normal', 'r']], out: 'At the vertex (t = 0) the tangent is the y-axis, x = 0, and the normal is the x-axis, y = 0.' });
      return Object.assign(base, { curves: [{ f: x => (x + a * t * t) / t, col: 'g' }, { f: x => -t * x + 2 * a * t + a * t ** 3, col: 'r', w: 2 }],
        pts: [{ x: px, y: py, col: 'k', lab: `P(${fmt(px, 2)}, ${fmt(py, 2)})` }, { x: a, y: 0, col: 'r', lab: 'S', dy: 16 }, { x: -px, y: 0, col: 'g', r: 4, lab: 'T', dy: 16 }],
        legend: [['tangent', 'g'], ['normal', 'r'], ['directrix x = −a', 's', 1]],
        out: `${kv('Gradient of tangent', '1/t = ' + fmt(1 / t, 3))}${kv('Tangent', `${fmt(t)}y = x + ${fmt(a * t * t)}`)}${kv('Normal', `y + ${fmt(t)}x = ${fmt(2 * a * t + a * t ** 3)}`)}<br>The tangent meets the x-axis at T(−at², 0) = (${fmt(-px)}, 0). Notice that SP = ST = ${fmt(a + px)}: the focus S is always the same distance from P and from T.` });
    } }),
  permcomb(el) {
    el.classList.add('wid');
    el.innerHTML = `<h3>Try it: selections and arrangements</h3><p class="small">Choose r letters from the first n letters of the alphabet. Each chip is one selection (a combination). Each selection can be put in order in r! ways.</p><div class="ctl"><label class="sl">n <b class="vn"></b><input class="in" type="range" min="2" max="6" step="1" value="5" aria-label="n"></label><label class="sl">r <b class="vr"></b><input class="ir" type="range" min="1" max="6" step="1" value="3" aria-label="r"></label></div><div class="chips"></div><div class="wout small"></div>`;
    const In = q('.in', el), Ir = q('.ir', el), out = q('.wout', el), ch = q('.chips', el), F = k => { let r = 1; for (let i = 2; i <= k; i++) r *= i; return r; };
    const combos = (arr, r) => r === 0 ? [[]] : arr.length < r ? [] : combos(arr.slice(1), r - 1).map(c => [arr[0], ...c]).concat(combos(arr.slice(1), r));
    const draw = () => {
      const n = +In.value; if (+Ir.value > n) Ir.value = n; const r = +Ir.value;
      q('.vn', el).textContent = n; q('.vr', el).textContent = r;
      const L = 'ABCDEF'.slice(0, n).split(''), cs = combos(L, r), C = cs.length, Pn = C * F(r);
      ch.innerHTML = cs.map(c => `<span class="chip">${c.join('')}</span>`).join('');
      out.innerHTML = `${kv('Selections ⁿCᵣ', C)}${kv('Orders of each selection r!', F(r))}${kv('Arrangements ⁿPᵣ', Pn)}<br>ⁿPᵣ = r! × ⁿCᵣ: ${Pn} = ${F(r)} × ${C}. ${r > 1 ? `For example, the selection ${cs[0].join('')} can be arranged as ${cs[0].join('')}${r === 2 ? ' and ' + cs[0].slice().reverse().join('') : ', ' + [cs[0][1], cs[0][0], ...cs[0].slice(2)].join('') + ' and so on'}.` : ''} Use ⁿCᵣ when only the group matters, and ⁿPᵣ when the order matters.`;
    };
    In.addEventListener('input', draw); Ir.addEventListener('input', draw); draw();
  }
};
window.SHW_EXTRA = X;
})();
