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
TOT = {c: sum(NOW[i] or 0 for i in v) for c, v in IDX.items()}; TOT['marmali'] = sum(BEFORE[i] or 0 for i in ISLAND)
import scipy.ndimage as ndi
K = math.pi * 62000 / 22e6   # map pixels per km2
SHAPES = {   # each continent = a few overlapping ellipses (cx, cy, rx, ry), smoothed into one natural coastline
    'forest': [(300, 450, 150, 230), (230, 640, 110, 120), (390, 300, 110, 110)],
    'sand': [(900, 330, 300, 140), (760, 420, 160, 90), (1070, 410, 140, 90)],
    'mountain': [(1620, 340, 200, 170), (1490, 460, 120, 100), (1760, 250, 110, 120)],
    'sea': [(1700, 880, 120, 70), (1600, 925, 70, 50)],
    'ice': [(930, 62, 150, 22), (1070, 72, 60, 18)],
    'marmali': [(900, 930, 260, 120), (760, 960, 120, 70), (1050, 900, 110, 80)]}
SEEDC = {'forest': 3, 'sand': 1, 'mountain': 4, 'sea': 6, 'ice': 2, 'marmali': 9}
def is_isle(i): return names[i].startswith('جزر') or 'الجزر' in names[i]
ISLES = {c: [i for i in v if is_isle(i) and c != 'marmali'] for c, v in IDX.items()}
def shape(c, sc):
    el = SHAPES[c]; cx0 = np.mean([e[0] for e in el]); cy0 = np.mean([e[1] for e in el]); f = np.full((GH, GW), -9, np.float32)
    for cx, cy, rx, ry in el:
        cx, cy = cx0 + (cx - cx0) * sc, cy0 + (cy - cy0) * sc; f = np.maximum(f, 1 - np.sqrt(((xx - cx) / (rx * sc)) ** 2 + ((yy - cy) / (ry * sc)) ** 2))
    f += .12 * fbm(170, 4, seed=SEEDC[c]); m = ndi.gaussian_filter((f > 0).astype(np.float32), 3) > .5
    lab, n = ndi.label(m)
    if n > 1: m = lab == (np.argmax(np.bincount(lab.ravel())[1:]) + 1)
    return ndi.binary_fill_holes(m)
CONT = {}
for c in SHAPES:
    tot = TOT[c] - sum(NOW[i] for i in ISLES[c]); target = max(tot * K, 9000 if c == 'ice' else 0); sc = 1.0
    for it in range(4):
        m = shape(c, sc); sc *= math.sqrt(target / max(1, m.sum()))
    CONT[c] = shape(c, sc); print(c, int(CONT[c].sum()), int(target))
# keep a clear sea between continents (min 22 px), then add the land bridges
order = ['marmali', 'ice', 'sea', 'mountain', 'forest', 'sand']
for a in range(len(order)):
    for b in range(a + 1, len(order)):
        A, B = CONT[order[a]], CONT[order[b]]; d = ndi.distance_transform_edt(~A); CONT[order[b]] = B & (d > 22)
for c in CONT: CONT[c] &= (xx > 8) & (xx < GW - 8) & (yy > 8) & (yy < GH - 8)
def nearest_pt(m, p):
    ys, xs = np.nonzero(m); j = ((xs - p[0]) ** 2 + (ys - p[1]) ** 2).argmin(); return np.array([xs[j], ys[j]], np.float32)
BRIDGES = [('forest', 'sand'), ('sand', 'mountain'), ('sand', 'ice'), ('mountain', 'sea')]
for a, b in BRIDGES:
    ca = np.array([xx[CONT[a]].mean(), yy[CONT[a]].mean()]); cb = np.array([xx[CONT[b]].mean(), yy[CONT[b]].mean()])
    pa = nearest_pt(CONT[a], cb); pb = nearest_pt(CONT[b], pa); pa = nearest_pt(CONT[a], pb)
    L = np.linalg.norm(pb - pa); nrm = np.array([-(pb - pa)[1], (pb - pa)[0]]) / max(1, L); band = np.zeros((GH, GW), bool)
    for t in np.linspace(-.15, 1.15, 160):
        p = pa + (pb - pa) * t + nrm * math.sin(t * math.pi) * L * .12; w = 9 + 3 * math.sin(t * 7)
        band |= (xx - p[0]) ** 2 + (yy - p[1]) ** 2 < w * w
    da = (xx - pa[0]) ** 2 + (yy - pa[1]) ** 2; db = (xx - pb[0]) ** 2 + (yy - pb[1]) ** 2
    others = np.zeros((GH, GW), bool)
    for c in CONT:
        if c not in (a, b): others |= CONT[c]
    band &= ~others; CONT[a] |= band & (da <= db) & ~CONT[b]; CONT[b] |= band & (db < da) & ~CONT[a]
# the 30 small seas: lakes only deep inside land, so they never cut a coast
rng = np.random.default_rng(5); lakes = np.zeros((GH, GW), bool)
for i in range(30):
    c = ['sand', 'forest', 'mountain'][i % 3]; dt = ndi.distance_transform_edt(CONT[c]); ys, xs = np.nonzero(dt > 26); j = rng.integers(len(xs))
    lakes |= (((xx - xs[j]) / rng.uniform(6, 12)) ** 2 + ((yy - ys[j]) / rng.uniform(4, 9)) ** 2) < 1
for c in CONT: CONT[c] &= ~lakes
LAND = np.zeros((GH, GW), bool)
for c in CONT: LAND |= CONT[c]
# island countries ("جزر"): real islands off their own continent's coast
ISLE_MASK = {}
for c, lst in ISLES.items():
    if not lst: continue
    body = CONT[c]; dist_land = ndi.distance_transform_edt(~LAND); coast = body & ~ndi.binary_erosion(body)
    ys, xs = np.nonzero(coast); gy, gx = np.gradient(ndi.gaussian_filter(body.astype(np.float32), 6)); placed = []
    rr = random.Random(SEEDC[c] * 97)
    for i in sorted(lst, key=lambda i: -NOW[i]):
        A = max(NOW[i] * K, 70); r = math.sqrt(A / math.pi)
        best = None
        for _ in range(400):
            j = rr.randrange(len(xs)); nx, ny = -gx[ys[j], xs[j]], -gy[ys[j], xs[j]]; nn = math.hypot(nx, ny) + 1e-6
            cx, cy = xs[j] + nx / nn * (r + 14), ys[j] + ny / nn * (r + 14)
            if not (r + 10 < cx < GW - r - 10 and r + 10 < cy < GH - r - 10): continue
            ix, iy = int(cx), int(cy)
            if dist_land[iy, ix] < r + 9: continue
            sep = min([math.hypot(cx - px, cy - py) - pr - r for px, py, pr in placed] + [999])
            if sep < 8: continue
            score = min(sep, 120) + rr.random() * 10
            if best is None or score > best[0]: best = (score, cx, cy)
        if best is None: continue
        _, cx, cy = best; isle = ((((xx - cx) / r) ** 2 + ((yy - cy) / (r * .8)) ** 2) - .25 * fbm(60, 3, seed=i)[int(cy), int(cx)] * 0 + .18 * fbm(40, 3, seed=i)) < 1
        for k in range(2):   # a couple of small islets beside it
            a = rr.random() * 6.28; sx, sy = cx + math.cos(a) * r * 1.5, cy + math.sin(a) * r * 1.2; s = r * .32
            isle |= ((xx - sx) ** 2 + (yy - sy) ** 2) < s * s
        isle &= ~ndi.binary_dilation(LAND, iterations=6); ISLE_MASK[i] = isle; LAND |= isle; placed.append((cx, cy, r * 1.6))
def partition(grid, c, idx, area, floor_frac, seed_key):
    m = CONT[c] & (grid == 255); LX, LY = xx[m], yy[m]; r = random.Random(seed_key); pts = np.stack([LX, LY], 1)
    seeds = [pts[r.randrange(len(pts))]]; sub = pts[::7]
    for k in range(1, len(idx)):
        dmin = np.min(((sub[:, None, :] - np.array(seeds)[None]) ** 2).sum(-1), 1); seeds.append(sub[dmin.argmax()])
    seeds = np.array(seeds, np.float32)
    for it in range(6):
        lab = np.argmin(((LX[:, None] - seeds[None, :, 0]) ** 2 + (LY[:, None] - seeds[None, :, 1]) ** 2), 1)
        for k in range(len(idx)):
            s = lab == k
            if s.any(): seeds[k] = [LX[s].mean(), LY[s].mean()]
    a0 = np.array([area[i] or 0 for i in idx], np.float32); tgt = np.maximum(a0, a0.max() * floor_frac); tgt = tgt / tgt.sum() * len(LX)
    w = np.zeros(len(idx), np.float32); P = (fbm(90, 3, seed=seed_key & 0xff) * 3)[m]
    for it in range(110):
        d = np.sqrt((LX[:, None] - seeds[None, :, 0]) ** 2 + (LY[:, None] - seeds[None, :, 1]) ** 2) + P[:, None] - w[None, :]
        lab = d.argmin(1); a = np.bincount(lab, minlength=len(idx)).astype(np.float32); w += 0.4 * (np.sqrt(tgt) - np.sqrt(np.maximum(1, a)))
    grid[m] = np.array(idx, np.uint8)[lab]
    return seeds
def connect(grid, ids, mask):
    """every country = one connected piece: stray fragments join the neighbour they touch most"""
    for _ in range(3):
        for i in ids:
            lab, n = ndi.label(grid == i)
            if n <= 1: continue
            big = np.argmax(np.bincount(lab.ravel())[1:]) + 1
            for k in range(1, n + 1):
                if k == big: continue
                frag = lab == k; ring = ndi.binary_dilation(frag) & ~frag & mask; nb = grid[ring]; nb = nb[(nb != i) & (nb != 255)]
                if len(nb): grid[frag] = np.bincount(nb).argmax()
def ensure_tiny(grid, c, idx, seeds):
    m = CONT[c]; small = [i for i in idx if (grid == i).sum() < 1500]
    for k, i in enumerate(idx):
        if (grid == i).sum() >= 60: continue
        free = m & ~np.isin(grid, small); ys_, xs_ = np.nonzero(free)
        pl = [np.array(np.nonzero(grid == t))[::-1].mean(1) for t in small if t != i and (grid == t).any()]
        dd = np.min([(xs_ - p[0]) ** 2 + (ys_ - p[1]) ** 2 for p in pl], 0) if pl else np.zeros(len(xs_))
        dd = np.minimum(dd, 40 ** 2) - 0.001 * ((xs_ - seeds[k][0]) ** 2 + (ys_ - seeds[k][1]) ** 2); j = dd.argmax()
        grid[(((xx - xs_[j]) ** 2 + (yy - ys_[j]) ** 2) < 7 ** 2) & free] = i
grid = np.full((GH, GW), 255, np.uint8)
for i, msk in ISLE_MASK.items(): grid[msk] = i
FLOOR = {'sand': .012, 'ice': .06, 'forest': .03, 'mountain': .012, 'sea': .03}
for c in ['sand', 'ice', 'forest', 'mountain', 'sea']:
    ids = [i for i in IDX[c] if i not in ISLE_MASK]; sd = partition(grid, c, ids, NOW, FLOOR[c], 1000 + order.index(c)); connect(grid, ids, CONT[c]); ensure_tiny(grid, c, ids, sd)
pre = grid.copy(); seeds = partition(pre, 'marmali', ISLAND, BEFORE, .006, 77); connect(pre, ISLAND, CONT['marmali']); ensure_tiny(pre, 'marmali', ISLAND, seeds)
# Zahran and the Marathon tribes: Zahran is a tiny isle off the island's east coast; the tribes live on the islets around it
m_old = pre == 0
if m_old.any(): _, (iy_, ix_) = ndi.distance_transform_edt(m_old, return_indices=True); pre[m_old] = pre[iy_, ix_][m_old]
ex_, ey_ = np.nonzero(CONT['marmali'])[::-1]; je = ex_.argmax(); zx0, zy0 = ex_[je] + 95, ey_[je] - 40; ZPOS = (zx0, zy0)
pre[(((xx - zx0) ** 2 + (yy - zy0) ** 2) < 14 ** 2) & (pre == 255)] = 0
for a_ in (0.3, 1.9, 3.6, 5.0):
    tx, ty = zx0 + math.cos(a_) * 36, zy0 + math.sin(a_) * 32; pre[(((xx - tx) ** 2 + (yy - ty) ** 2) < 7 ** 2) & (pre == 255)] = 254
zc = np.array([zx0, zy0], np.float32)
cur = pre.copy(); MET, JAB, GOLD, SAN, RAM, ZAF, ZAH, WHL, CRY = 99, 60, 19, 3, 2, 11, 0, 27, 26
my, mx = [v.mean() for v in np.nonzero(pre == MET)]
for k in (RAM, ZAF): cur[pre == k] = MET
sy_, sx_ = np.nonzero(pre == SAN); n = len(sx_); o = np.argsort((sx_ - mx) ** 2 + (sy_ - my) ** 2)
ncap = int(n * .5 / 3.0); nkeep = int(n / 11); jy, jx = [v.mean() for v in np.nonzero(pre == JAB)]
cap = set(o[:ncap].tolist()); oj = np.argsort((sx_ - jx) ** 2 + (sy_ - jy) ** 2); keep = set([k for k in oj[::-1] if k not in cap][:nkeep])
for k in range(n): cur[sy_[k], sx_[k]] = MET if k in cap else (SAN if k in keep else JAB)
gy_, gx_ = np.nonzero(pre == GOLD); dg = np.argsort((gx_ - jx) ** 2 + (gy_ - jy) ** 2)[:max(30, int(len(gx_) * 20000 / 8.3e6))]; cur[gy_[dg], gx_[dg]] = JAB
zm = pre == ZAH; cur[zm & (xx < zc[0])] = WHL; cur[zm & (xx >= zc[0])] = MET
# Crystal Duchy's ~1M km2 of built land: attached to the island coast on Meteor's side, away from Jabalon
r0 = math.sqrt(1e6 * K / math.pi); jy, jx = [v.mean() for v in np.nonzero(cur == JAB)]; ic = np.array([xx[CONT['marmali']].mean(), yy[CONT['marmali']].mean()])
coast = CONT['marmali'] & ~ndi.binary_erosion(CONT['marmali']) & (cur == MET); ys_, xs_ = np.nonzero(coast)
j = np.hypot(xs_ - jx, ys_ - jy).argmax(); cpt = np.array([xs_[j], ys_[j]], np.float32)   # Meteor's outer coast, the side farthest from Jabalon (and from Gold)
dv = cpt - ic; dv /= (np.linalg.norm(dv) + 1e-6); ox, oy = cpt + dv * r0 * .55
for g_ in (pre, cur):   # Crystal's original 10 km2 sits at that same coast spot (not beside Gold)
    m_old = g_ == CRY
    if m_old.any(): _, (iy_, ix_) = ndi.distance_transform_edt(m_old, return_indices=True); g_[m_old] = g_[iy_, ix_][m_old]
disc = (((xx - cpt[0]) ** 2 + (yy - cpt[1]) ** 2) < 11 ** 2) & CONT["marmali"]; pre[disc] = CRY; cur[disc] = CRY
newland = ((((xx - ox) / (r0 * 1.15)) ** 2 + ((yy - oy) / (r0 * .95)) ** 2) + .12 * fbm(60, 3, seed=33)) < 1
newland &= (grid == 255) & ~CONT['marmali']; cur[newland] = CRY
connect(cur, ISLAND, CONT['marmali'] | newland)
# the river: starts in the Crystal Duchy, crosses the Meteor Empire, ends in the Kingdom of Jabalon
def _c(i): ys, xs = np.nonzero(cur == i); return np.array([xs.mean(), ys.mean()])
from skimage.graph import route_through_array
allow = np.isin(cur, [CRY, MET, JAB]); inner = ndi.distance_transform_edt(np.isin(cur, [CRY, MET]) | (cur == JAB))
cost = np.where(allow, 1.0 / (1.0 + .25 * np.minimum(inner, 25)) + np.where(cur == JAB, .6, 0) + np.where(cur == CRY, .2, 0), 1e6)
yc, xc = np.nonzero(cur == CRY); k0 = np.argmax(ndi.distance_transform_edt(cur == CRY)[yc, xc]); start = (yc[k0], xc[k0])
yj, xj = np.nonzero(cur == JAB); k1 = np.argmax(ndi.distance_transform_edt(cur == JAB)[yj, xj]); end = (yj[k1], xj[k1])
path, _ = route_through_array(cost, start, end, fully_connected=True, geometric=True)
P = np.array([(x, y) for y, x in path], np.float32); P = ndi.gaussian_filter1d(P, 6, axis=0, mode='nearest')
tang = np.gradient(P, axis=0); nrm = np.stack([-tang[:, 1], tang[:, 0]], 1); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True) + 1e-6
RIVER = P + nrm * (np.sin(np.linspace(0, len(P) / 9, len(P))) * 3)[:, None]
print('river len', len(RIVER), RIVER.min(0), RIVER.max(0)); print('river from', cur[int(RIVER[0][1]), int(RIVER[0][0])], 'to', cur[int(RIVER[-1][1]), int(RIVER[-1][0])], 'via', sorted(set(int(cur[int(y), int(x)]) for x, y in RIVER)))
def despeck(g):   # tiny stray pieces of a country join the neighbour they touch (or become sea)
    for i in range(100):
        if i in ISLE_MASK or names[i].startswith('جزر') or 'الجزر' in names[i]: continue
        lab, k = ndi.label(g == i)
        if k <= 1: continue
        sizes = np.bincount(lab.ravel())[1:]; big = np.argmax(sizes) + 1
        for j in range(1, k + 1):
            if j == big or sizes[j - 1] > 60: continue
            frag = lab == j; ring = ndi.binary_dilation(frag, iterations=2) & ~frag; nb = g[ring]; nb = nb[nb != i]
            g[frag] = np.bincount(nb).argmax() if len(nb) else 255
despeck(pre); despeck(cur)
np.save('world_grid_before.npy', pre); np.save('world_grid_now.npy', cur)
# ---- render ----
FC = {}
def F(s):
    if s not in FC:
        f = ImageFont.truetype(FONT, s, layout_engine=ImageFont.Layout.RAQM); f.set_variation_by_name('Black'); FC[s] = f
    return FC[s]
SEAS = [('البحر المرملي', 420, 1080, 34), ('بحر الشمال العظيم', 1350, 150, 30), ('بحر الغروب', 160, 960, 30), ('بحر الشرق', 1900, 620, 26),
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
    if g is cur:   # river (now-map)
        rd = ImageDraw.Draw(base); pts = [(x * S, y * S) for x, y in RIVER]
        rd.line(pts, fill=(255, 255, 255), width=26, joint='curve'); rd.line(pts, fill=(255, 0, 190), width=16, joint='curve')   # magenta: no flag on the map uses it
        kd = next(i for i, (x, y) in enumerate(RIVER) if cur[int(y), int(x)] != CRY)   # the dam: where the Nile leaves the Crystal Duchy
        dx0, dy0 = RIVER[kd]; tg = RIVER[min(kd + 4, len(RIVER) - 1)] - RIVER[max(kd - 4, 0)]; tg = tg / (np.linalg.norm(tg) + 1e-6); nv = np.array([-tg[1], tg[0]])
        da, db = (dx0 + nv[0] * 24, dy0 + nv[1] * 24), (dx0 - nv[0] * 24, dy0 - nv[1] * 24)
        rd.line([(da[0] * S, da[1] * S), (db[0] * S, db[1] * S)], fill=(255, 255, 255), width=26); rd.line([(da[0] * S, da[1] * S), (db[0] * S, db[1] * S)], fill=(25, 25, 25), width=15)
        np.save('world_river.npy', RIVER); np.save('world_dam.npy', np.array([dx0, dy0]))
        DAM = (dx0, dy0); km = int(len(RIVER) * .62); NILE = (RIVER[km][0], RIVER[km][1] - 34)
    if g is cur: base.save('world_now_clean.png')   # same map without any text (for videos)
    d = ImageDraw.Draw(base)
    for nm, x, y, s in SEAS: d.text((x * S, y * S), nm, font=F(s * S // 2 + 6), fill=(225, 238, 255), anchor='mm')
    for i in list(range(100)) + [254]:   # country names, sized by area
        lab_, n_ = ndi.label(g == i)
        if n_ == 0: continue
        ys, xs = np.nonzero(lab_ == (np.argmax(np.bincount(lab_.ravel())[1:]) + 1))   # label the biggest piece only
        if len(xs) < 160 or i in (0, 254): continue
        nm = names[i] if i < 100 else 'قبائل الماريثون'; sz = int(min(46, max(15, math.sqrt(len(xs)) * .55))) * S // 2 + 4
        while sz > 12 and F(sz).getlength(nm) > (xs.max() - xs.min()) * S * 1.05: sz -= 2
        d.text((xs.mean() * S, ys.mean() * S), nm, font=F(sz), fill=(255, 255, 255), anchor='mm', stroke_width=max(2, sz // 7), stroke_fill=(20, 20, 30))
    if g is cur:
        d.text((NILE[0] * S, NILE[1] * S), 'النيل', font=F(34), fill=(255, 120, 225), anchor='mm', stroke_width=6, stroke_fill=(20, 20, 30))
        d.text((DAM[0] * S, (DAM[1] + 40) * S), 'سد دوقية البلور', font=F(24), fill=(255, 255, 255), anchor='mm', stroke_width=5, stroke_fill=(20, 20, 30))
    zx_, zy_ = ZPOS; d.ellipse(((zx_ - 52) * S, (zy_ - 48) * S, (zx_ + 52) * S, (zy_ + 48) * S), outline=(255, 255, 255), width=5)   # ring around Zahran and the tribes
    d.text((zx_ * S, (zy_ - 78) * S), 'مملكة زهران', font=F(30), fill=(255, 255, 255), anchor='mm', stroke_width=5, stroke_fill=(20, 20, 30))
    d.text((zx_ * S, (zy_ + 78) * S), 'قبائل الماريثون', font=F(26), fill=(255, 215, 160), anchor='mm', stroke_width=5, stroke_fill=(20, 20, 30))
    for c, (nm, x, y) in CNAME.items(): d.text((x * S, y * S), nm, font=F(40), fill=(255, 225, 120), anchor='mm', stroke_width=6, stroke_fill=(20, 25, 45))
    d.text((GW * S - 30, GH * S - 40), title, font=F(56), fill=(255, 255, 255), anchor='rs', stroke_width=7, stroke_fill=(20, 20, 30))
    base.save(out); base.resize((GW, GH), Image.LANCZOS).save(out.replace('.png', '_small.png'))

def _lab(c):
    el = max(SHAPES[c], key=lambda e: e[2] * e[3]); core = shape(c, 1.0) if False else None
    ys, xs = np.nonzero(CONT[c] & (np.abs(xx - el[0]) < el[2] * .6)); return int(el[0]), int(ys.min()) - 20
CNAME = {c: (CNAME[c][0],) + _lab(c) for c in CNAME}
ys, xs = np.nonzero(CONT['ice']); CNAME['ice'] = ('قارة الجليد', int(xs.max()) + 90, int(ys.mean()))
ys, xs = np.nonzero(CONT['sand'] & (yy > 150)); CNAME['sand'] = ('قارة الرمال', 760, int(ys.min()) - 20)
render(pre, 'world_before.png', 'عالمنا: قبل الأحداث'); render(cur, 'world_now.png', 'عالمنا: الوضع الحالي')
frag = {names[i]: int(ndi.label(cur == i)[1]) for i in range(100) if (cur == i).any() and ndi.label(cur == i)[1] > 1 and i not in ISLE_MASK}
print('ok missing', [names[i] for i in range(100) if i != 36 and not (pre == i).any()], 'fragmented', frag, 'isles', len(ISLE_MASK))
