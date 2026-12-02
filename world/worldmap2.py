# New world map sized from AREAS.md: continents scaled by their total area, countries by their own area.
# Draws two maps: before the events and now (Marathon island changes, the rest stays).
import numpy as np, json, math, random, re
from PIL import Image, ImageDraw, ImageFont, ImageFilter
GW, GH = 2000, 1150; S = 2
FONT = '/tmp/claude-0/-home-user-salmangroupsafety/7ce9c50f-8346-5974-b8fd-8561ff8cce2a/scratchpad/cball/news/Cairo.ttf'
yy, xx = np.mgrid[0:GH, 0:GW].astype(np.float32)
def fbm(sc, oct=5, seed=0):
    r = np.random.default_rng(seed); out = np.zeros((GH, GW), np.float32); amp = 1
    for o in range(oct):
        g = r.standard_normal((int(GH / sc * 2 ** o) + 3, int(GW / sc * 2 ** o) + 3)).astype(np.float32)
        out += np.asarray(Image.fromarray(g).resize((GW, GH), Image.BICUBIC)) * amp; amp *= .5
    return out
names = [l.strip() for l in open('names.txt', encoding='utf-8') if l.strip()]
NI = {n: i for i, n in enumerate(names)}
# ---- areas from AREAS.md (km2) ----
def num(s):
    s = s.strip()
    if 'اتاخدت' in s or 'اتمسحت' in s: return 0.0
    m = re.search(r'([\d.,]+)\s*(مليون)?', s)
    if not m: return None
    v = float(m.group(1).replace(',', '')); return v * 1e6 if m.group(2) else v
BEFORE, NOW = {}, {}
for l in open('AREAS.md', encoding='utf-8'):
    p = [x.strip() for x in l.split('|')]
    if len(p) > 6 and p[1].isdigit():
        i = int(p[1]) - 1; BEFORE[i] = num(p[4]); NOW[i] = num(p[5])
ISLAND = [19, 11, 60, 2, 3, 0, 99, 27, 26]
IDX = {'sand': list(range(1, 20)), 'ice': [i for i in range(20, 40) if i != 36], 'forest': list(range(40, 60)), 'mountain': list(range(60, 80)), 'sea': list(range(80, 99))}
IDX = {c: [i for i in v if i not in ISLAND] for c, v in IDX.items()}; IDX['marmali'] = ISLAND
TOT = {c: sum(NOW[i] or 0 for i in v) for c, v in IDX.items()}
TOT['marmali'] = sum(BEFORE[i] or 0 for i in ISLAND)
print({c: round(t / 1e6, 2) for c, t in TOT.items()})
# ---- continents: blob area proportional to total area (ice kept visible but smallest) ----
UNIT = 62000 / 22e6   # blob rx*ry per km2
def radii(c, aspect):
    a = max(TOT[c] * UNIT, 4200); ry = math.sqrt(a / aspect); return ry * aspect, ry
def blob(cx, cy, rx, ry, k=0.3, seed=1):
    return (np.sqrt(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2) - k * fbm(150, seed=seed)) < 1.0
SPEC = {'sand': (900, 330, 2.1, 1), 'ice': (930, 62, 5.5, 2), 'forest': (300, 450, .8, 3), 'mountain': (1620, 360, 1.15, 4), 'sea': (1690, 880, 1.6, 6), 'marmali': (900, 920, 1.9, 9)}
CONT = {}
for c, (cx, cy, asp, sd) in SPEC.items():
    rx, ry = radii(c, asp); CONT[c] = blob(cx, cy, rx, ry, .16 if c == 'marmali' else .28, sd); print(c, int(rx), int(ry))
for k in CONT: CONT[k] &= (xx > 6) & (xx < GW - 6) & (yy > 6) & (yy < GH - 6)
CONT['ice'] &= ~CONT['sand']; CONT['mountain'] &= ~CONT['sand']; CONT['forest'] &= ~CONT['sand']; CONT['sea'] &= ~CONT['mountain']
rng = np.random.default_rng(5); lakes = np.zeros((GH, GW), bool)
for i in range(30):   # the 30 small seas
    c = ['sand', 'forest', 'mountain', 'sand', 'forest'][i % 5]; ys, xs = np.nonzero(CONT[c]); j = rng.integers(len(xs))
    lakes |= blob(xs[j], ys[j], rng.uniform(5, 12), rng.uniform(4, 9), .25, 50 + i)
for k in CONT: CONT[k] &= ~lakes
def partition(grid, c, idx, area, floor_frac, seed_key):
    m = CONT[c]; LX, LY = xx[m], yy[m]; r = random.Random(seed_key); pts = np.stack([LX, LY], 1)
    seeds = [pts[r.randrange(len(pts))]]; sub = pts[::7]
    for k in range(1, len(idx)):
        dmin = np.min(((sub[:, None, :] - np.array(seeds)[None]) ** 2).sum(-1), 1); seeds.append(sub[dmin.argmax()])
    seeds = np.array(seeds, np.float32)
    for it in range(4):
        lab = np.argmin(((LX[:, None] - seeds[None, :, 0]) ** 2 + (LY[:, None] - seeds[None, :, 1]) ** 2), 1)
        for k in range(len(idx)):
            s = lab == k
            if s.any(): seeds[k] = [LX[s].mean(), LY[s].mean()]
    a0 = np.array([area[i] or 0 for i in idx], np.float32); tgt = np.maximum(a0, a0.max() * floor_frac); tgt = tgt / tgt.sum() * len(LX)
    w = np.zeros(len(idx), np.float32); P = (fbm(80, 4, seed=seed_key & 0xff) * 8)[m]
    for it in range(90):
        d = np.sqrt((LX[:, None] - seeds[None, :, 0]) ** 2 + (LY[:, None] - seeds[None, :, 1]) ** 2) + P[:, None] - w[None, :]
        lab = d.argmin(1); a = np.bincount(lab, minlength=len(idx)).astype(np.float32); w += 0.4 * (np.sqrt(tgt) - np.sqrt(np.maximum(1, a)))
    grid[m] = np.array(idx, np.uint8)[lab]
    tiny = [i for i in idx if (grid == i).sum() < 90]; placed = []
    for k, i in enumerate(idx):   # tiny countries keep a visible dot, never on top of another tiny one
        if i not in tiny: continue
        cx_, cy_ = seeds[k]
        if any((cx_ - px) ** 2 + (cy_ - py) ** 2 < 18 ** 2 for px, py in placed):
            free = m & ~np.isin(grid, tiny); ys_, xs_ = np.nonzero(free)
            dd = np.min([(xs_ - px) ** 2 + (ys_ - py) ** 2 for px, py in placed], 0); j = dd.argmax(); cx_, cy_ = xs_[j], ys_[j]
        disc = (((xx - cx_) ** 2 + (yy - cy_) ** 2) < 7 ** 2) & m & ~np.isin(grid, [t for t in tiny if t != i]); grid[disc] = i; placed.append((cx_, cy_)); seeds[k] = (cx_, cy_)
    small = [i for i in idx if (grid == i).sum() < 1500]
    for k, i in enumerate(idx):   # safety: anything that vanished gets a dot on a big neighbour, away from small ones
        if (grid == i).sum() >= 60: continue
        free = m & ~np.isin(grid, small); ys_, xs_ = np.nonzero(free); pl = [np.array(np.nonzero(grid == t))[::-1].mean(1) for t in small if t != i and (grid == t).any()]
        dd = np.min([(xs_ - p[0]) ** 2 + (ys_ - p[1]) ** 2 for p in pl], 0) if pl else np.zeros(len(xs_)); dd = np.minimum(dd, 40 ** 2) - 0.001 * ((xs_ - seeds[k][0]) ** 2 + (ys_ - seeds[k][1]) ** 2)
        j = dd.argmax(); cx_, cy_ = xs_[j], ys_[j]; grid[(((xx - cx_) ** 2 + (yy - cy_) ** 2) < 7 ** 2) & free] = i; seeds[k] = (cx_, cy_)
    return seeds
grid = np.full((GH, GW), 255, np.uint8)
FLOOR = {'sand': .012, 'ice': .05, 'forest': .03, 'mountain': .012, 'sea': .02}
for c in ['sand', 'ice', 'forest', 'mountain', 'sea']: partition(grid, c, IDX[c], NOW, FLOOR[c], 1000 + list(SPEC).index(c))
# ---- island BEFORE ----
pre = grid.copy(); seeds = partition(pre, 'marmali', ISLAND, BEFORE, .006, 77); print('island pre', {i: int((pre == i).sum()) for i in ISLAND}, [BEFORE[i] for i in ISLAND])
zy, zx = np.nonzero(pre == 0); zc = np.array([zx.mean(), zy.mean()])
cand = np.stack(np.nonzero(CONT['marmali'] & np.isin(pre, [19, 11, 60, 2, 3])), 1)[:, ::-1]; j = ((cand - zc) ** 2).sum(1).argmin(); tx, ty = cand[j]
pre[(((xx - tx) ** 2 + (yy - ty) ** 2) < 6 ** 2) & CONT['marmali'] & np.isin(pre, [19, 11, 60, 2, 3])] = 254   # Marathon tribes beside Zahran
# ---- island NOW (derived from BEFORE) ----
cur = pre.copy(); MET, JAB, GOLD, SAN, RAM, ZAF, ZAH, WHL, CRY = 99, 60, 19, 3, 2, 11, 0, 27, 26
my, mx = [v.mean() for v in np.nonzero(pre == MET)]
for k in (RAM, ZAF): cur[pre == k] = MET
sy_, sx_ = np.nonzero(pre == SAN); n = len(sx_); o = np.argsort((sx_ - mx) ** 2 + (sy_ - my) ** 2)
ncap = int(n * .5 / 3.0); nkeep = int(n / 11)
jy, jx = [v.mean() for v in np.nonzero(pre == JAB)]; oj = np.argsort((sx_ - jx) ** 2 + (sy_ - jy) ** 2)
cap = set(o[:ncap].tolist()); keep = [k for k in o[::-1] if k not in cap][:nkeep]; keep = set(keep)
for k in range(n):
    cur[sy_[k], sx_[k]] = MET if k in cap else (SAN if k in keep else JAB)
gy_, gx_ = np.nonzero(pre == GOLD); dg = np.argsort((gx_ - jx) ** 2 + (gy_ - jy) ** 2)[:max(30, int(len(gx_) * 20000 / 8.3e6))]
cur[gy_[dg], gx_[dg]] = JAB
zm = pre == ZAH; cur[zm & (xx < zc[0])] = WHL; cur[zm & (xx >= zc[0])] = MET
# Crystal Duchy builds ~1M km2 of new land into the sea
cy_, cx_ = [v.mean() for v in np.nonzero(pre == CRY)]; ic = np.array([xx[CONT['marmali']].mean(), yy[CONT['marmali']].mean()])
dv = np.array([cx_, cy_]) - ic; dv /= (np.linalg.norm(dv) + 1e-6)
isl_px = CONT['marmali'].sum(); target = isl_px * 1e6 / TOT['marmali']; r0 = math.sqrt(target / math.pi)
ox, oy = cx_ + dv[0] * r0 * 1.1, cy_ + dv[1] * r0 * 1.1
newland = blob(ox, oy, r0 * 1.15, r0 * .9, .2, 33) & (grid == 255) & ~CONT['marmali']
cur[newland] = CRY; cur[(pre == CRY)] = CRY
np.save('world_grid_before.npy', pre); np.save('world_grid_now.npy', cur)
# ---- render ----
FC = {}
def F(s):
    if s not in FC:
        f = ImageFont.truetype(FONT, s, layout_engine=ImageFont.Layout.RAQM); f.set_variation_by_name('Black'); FC[s] = f
    return FC[s]
SEAS = [('البحر المرملي', 380, 1060, 34), ('بحر الشمال العظيم', 1350, 150, 30), ('بحر الغروب', 160, 960, 30), ('بحر الشرق', 1900, 620, 26),
        ('بحر الضباب', 520, 150, 22), ('بحر اللآلئ', 1280, 640, 22), ('بحر المرافئ', 1420, 960, 22)]
CNAME = {'sand': ('قارة الرمال', 900, 120), 'ice': ('قارة الجليد', 930, 18), 'forest': ('قارة الغابات', 300, 150), 'mountain': ('قارة الجبال', 1620, 90), 'sea': ('قارة البحار', 1690, 700), 'marmali': ('جزيرة الماريثون', 900, 760)}
def render(g, out, title):
    base = Image.new('RGB', (GW * S, GH * S), (88, 145, 205)); g2 = np.asarray(Image.fromarray(g).resize((GW * S, GH * S), Image.NEAREST))
    for i in list(range(100)) + [254]:
        m = g2 == i
        if not m.any(): continue
        if i == 254: base.paste((120, 82, 45), (0, 0), Image.fromarray(m.astype(np.uint8) * 255)); continue
        ys, xs = np.nonzero(m); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1; bw, bh = x1 - x0, y1 - y0
        fl = Image.open(f'flags/{i + 1:03d}.png').convert('RGB'); sc = max(bw / fl.width, bh / fl.height)
        fl = fl.resize((max(1, int(fl.width * sc) + 1), max(1, int(fl.height * sc) + 1)), Image.LANCZOS); fx, fy = x0 + (bw - fl.width) // 2, y0 + (bh - fl.height) // 2
        base.paste(fl.crop((x0 - fx, y0 - fy, x0 - fx + bw, y0 - fy + bh)), (x0, y0), Image.fromarray(m[y0:y1, x0:x1].astype(np.uint8) * 255))
    gi = g2.astype(np.int16); edge = (np.abs(np.diff(gi, axis=0, prepend=gi[:1])) + np.abs(np.diff(gi, axis=1, prepend=gi[:, :1]))) > 0
    base.paste((255, 255, 255), (0, 0), Image.fromarray(edge.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(3)))
    gold = g2 == GOLD; ge = gold & ~np.asarray(Image.fromarray(gold.astype(np.uint8) * 255).filter(ImageFilter.MinFilter(5))).astype(bool)
    base.paste((230, 50, 20), (0, 0), Image.fromarray(ge.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(7)))   # Gold's volcanic border
    d = ImageDraw.Draw(base)
    for nm, x, y, s in SEAS: d.text((x * S, y * S), nm, font=F(s * S // 2 + 6), fill=(225, 238, 255), anchor='mm')
    for i in list(range(100)) + [254]:   # country names, sized by area
        ys, xs = np.nonzero(g == i)
        if len(xs) < 160: continue
        nm = names[i] if i < 100 else 'قبائل الماريثون'; sz = int(min(46, max(15, math.sqrt(len(xs)) * .55))) * S // 2 + 4
        while sz > 12 and F(sz).getlength(nm) > (xs.max() - xs.min()) * S * 1.05: sz -= 2
        d.text((xs.mean() * S, ys.mean() * S), nm, font=F(sz), fill=(255, 255, 255), anchor='mm', stroke_width=max(2, sz // 7), stroke_fill=(20, 20, 30))
    for c, (nm, x, y) in CNAME.items(): d.text((x * S, y * S), nm, font=F(40), fill=(255, 225, 120), anchor='mm', stroke_width=6, stroke_fill=(20, 25, 45))
    d.text((GW * S - 30, GH * S - 40), title, font=F(56), fill=(255, 255, 255), anchor='rs', stroke_width=7, stroke_fill=(20, 20, 30))
    base.save(out); base.resize((GW, GH), Image.LANCZOS).save(out.replace('.png', '_small.png'))
render(pre, 'world_before.png', 'عالمنا: قبل الأحداث'); render(cur, 'world_now.png', 'عالمنا: الوضع الحالي')
km_per_px = TOT['sand'] / CONT['sand'].sum()
print('ok', {names[i]: int((cur == i).sum()) for i in ISLAND}, 'missing', [names[i] for i in range(100) if i != 36 and not (pre == i).any()])
