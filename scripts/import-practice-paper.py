"""Turns the practice paper in Year 3 Chapter 11 of the online textbook (markdown) into a mock paper JSON.
Usage: python3 scripts/import-practice-paper.py <y3-c11.md> content/mocks/am-y3-practice-1.json"""
import json, re, sys, html

src = open(sys.argv[1], encoding='utf8').read()
def sect(a, b):
    i = src.index(a); j = src.index(b, i) if b else len(src)
    return src[i + len(a):j]

def clean(s):
    s = s.replace('\\*', '*').replace('\\~', '~').replace('\\[', '[').replace('\\]', ']')
    s = html.escape(s, quote=False)
    s = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', s)
    return s.strip()

def table(md):
    rows = [r.strip().strip('|').split('|') for r in md.strip().splitlines() if not re.match(r'^\|\s*-', r.strip())]
    return '<table class="mx data">' + ''.join('<tr>' + ''.join(f'<td>{clean(c)}</td>' for c in r) + '</tr>' for r in rows) + '</table>'

# Paper 1
p1src = sect('## 11.3 Practice Paper 1 (objective)', '## 11.4')
keysrc = sect('### Paper 1', '### Paper 2')
keys = {}
for row in keysrc.splitlines():
    cells = [c.strip() for c in row.strip().strip('|').split('|')]
    for a, b in zip(cells[0::2], cells[1::2]):
        if a.isdigit(): keys[int(a)] = 'ABCD'.index(b)
strand = None; p1 = []
for line in p1src.splitlines():
    m = re.match(r'^\*\*(.+)\*\*$', line.strip())
    if m: strand = m.group(1); continue
    m = re.match(r'^(\d+)\. \(DoK (\d)\) (.*) A\. (.*) B\. (.*) C\. (.*) D\. (.*)$', line.strip())
    if m:
        n = int(m.group(1))
        p1.append({'id': f'PP1-P1-{n:02d}', 'n': n, 'dok': int(m.group(2)), 'strand': strand,
                   'stem': clean(m.group(3)), 'o': [clean(m.group(k)) for k in range(4, 8)], 'k': keys[n]})
assert len(p1) == 40, len(p1)

# Paper 2
p2src = sect('## 11.4 Practice Paper 2 (theory)', '## Answers and marking scheme')
schsrc = sect('### Paper 2', None)
schemes = {}
for line in schsrc.splitlines():
    m = re.match(r'^\*\*([AB]\d)\.\*\* (.*)$', line.strip())
    if not m: continue
    parts = []; last = 0; txt = m.group(2)
    for g in re.finditer(r'\(([^()]*?\b[MAB]\d[^()]*)\)', txt):
        marks = re.findall(r'\b([MAB]\d)\b', g.group(1))
        label = txt[last:g.start()].strip(' .;:,')
        extra = re.sub(r'\b[MAB]\d\b', '', g.group(1)).strip(' ;,')
        if extra: label += ' (' + extra + ')'
        parts.append({'l': clean(label), 'm': marks}); last = g.end()
    schemes[m.group(1)] = parts
p2 = []; lines = p2src.splitlines(); i = 0
while i < len(lines):
    m = re.match(r'^\*\*([AB]\d) \((\d+) marks\)\.\*\* (.*)$', lines[i].strip())
    if m:
        stem = clean(m.group(3)); j = i + 1; tbl = []
        while j < len(lines) and not lines[j].startswith('**') and not lines[j].startswith('#'):
            if lines[j].strip().startswith('|'): tbl.append(lines[j])
            elif lines[j].strip(): stem += '<br>' + clean(lines[j])
            j += 1
        if tbl:
            stem = stem.split('<br>')[0] + table('\n'.join(tbl)) + ''.join('<p>' + s + '</p>' for s in stem.split('<br>')[1:])
        q = m.group(1); sch = schemes[q]
        tot = sum(int(x[1:]) for p in sch for x in p['m'])
        assert tot == int(m.group(2)), (q, tot)
        p2.append({'id': f'PP1-P2-{q}', 'sec': q[0], 'n': q, 'marks': int(m.group(2)), 'stem': stem, 'scheme': sch})
        i = j
    else: i += 1
assert len(p2) == 15, len(p2)
out = {'id': 'am-y3-practice-1', 'subject': 'am', 'title': 'Free sample mock', 'free': True,
       'source': 'SHS Additional Mathematics Year 3, Chapter 11', 'p1': p1, 'p2': p2}
json.dump(out, open(sys.argv[2], 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print('ok', len(p1), len(p2))
