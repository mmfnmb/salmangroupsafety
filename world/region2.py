import numpy as np, json, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
GW, GH = 1600, 900; KM2 = 25.0
rng = np.random.default_rng(4)
yy, xx = np.mgrid[0:GH, 0:GW].astype(np.float32)
def fbm(sc, oct=5, seed=0):
    r = np.random.default_rng(seed); out = np.zeros((GH, GW), np.float32); amp = 1
    for o in range(oct):
        g = r.standard_normal((int(GH / sc * 2 ** o) + 3, int(GW / sc * 2 ** o) + 3)).astype(np.float32)
        out += np.asarray(Image.fromarray(g).resize((GW, GH), Image.BICUBIC)) * amp; amp *= .5
    return out
n = fbm(260, seed=4)
d = np.sqrt(((xx - 760) / 730) ** 2 + ((yy - 440) / 440) ** 2)
land = (1.0 - d + 0.25 * n) > 0.08
crystal = (np.sqrt(((xx - 1300) / 150) ** 2 + ((yy - 760) / 90) ** 2) + 0.15 * fbm(120, seed=9)) < 1.0   # new land built in the ocean
land |= crystal
mar = ((xx - 1535) ** 2 + ((yy - 690) * 1.15) ** 2) < 52 ** 2   # Marousia island: a dot in a vast sea
whales = np.zeros_like(land)
for (wx, wy, r) in [(230, 380, 10), (255, 420, 7), (1470, 640, 6)]: whales |= ((xx - wx) ** 2 + (yy - wy) ** 2) < r * r
dragon = ((xx - 1560) ** 2 + (yy - 840) ** 2) < 6 ** 2
land[:8] = land[-8:] = False; land[:, :8] = land[:, -8:] = False; land &= ~crystal | crystal
C = [('ramala', 2.1e6, (520, 470)), ('sanabel', 3.0e6, (640, 260)), ('zaafaran', 5.0e6, (790, 620)), ('gold', 8.3e6, (1150, 360)), ('jabalon', 1.2e6, (520, 110))]
others = [(300, 300), (330, 640), (950, 120), (980, 760), (260, 500), (1250, 700), (1380, 160)]
keys = [c[0] for c in C] + [f'o{i}' for i in range(len(others))]
seeds = np.array([c[2] for c in C] + others, np.float32)
target = np.array([c[1] / KM2 for c in C] + [0.35e6 / KM2] * len(others), np.float32)
mainland = land & ~crystal
pert = fbm(90, 4, seed=7) * 28; LX, LY, PP = xx[mainland], yy[mainland], pert[mainland]; w = np.zeros(len(keys), np.float32)
for it in range(70):
    dd = np.sqrt((LX[:, None] - seeds[None, :, 0]) ** 2 + (LY[:, None] - seeds[None, :, 1]) ** 2) + PP[:, None] - w[None, :]
    lab = dd.argmin(1); area = np.bincount(lab, minlength=len(keys)).astype(np.float32)
    for i in range(len(keys)): w[i] += 0.35 * (math.sqrt(target[i]) - math.sqrt(max(1, area[i])))
ID = {k: i for i, k in enumerate(keys)}
pre = np.full((GH, GW), 255, np.uint8); pre[mainland] = lab
MET, CAP, MARA, ZAH, WHL, CRY, DRG = 100, 101, 102, 103, 104, 105, 106
mx, my = 700, 430
meteor_core = (((xx - mx) ** 2 + ((yy - my) * 1.2) ** 2) < 13 ** 2 + pert * 3) & mainland
pre[meteor_core] = MET
pre[crystal] = CRY; pre[whales] = WHL; pre[dragon] = DRG
pre[mar] = MARA; pre[((xx - 1535) ** 2 + ((yy - 690) * 1.15) ** 2) < 24 ** 2] = ZAH   # Zahran in the middle of the island, tribes around
np.save('pre_grid.npy', pre)
# ---- current state after the events ----
cur = pre.copy()
si = ID['sanabel']; sy_, sx_ = np.nonzero(pre == si)
dc = (sx_ - mx) ** 2 + (sy_ - my) ** 2; o = np.argsort(dc)
ncap = 20000; nrem = int(len(o) / 11)
cur[sy_[o[:ncap]], sx_[o[:ncap]]] = CAP           # capital -> Meteor
jx, jy = C[4][2]; dj = (sx_ - jx) ** 2 + (sy_ - jy) ** 2; oj = np.argsort(dj)
rest = np.ones(len(sx_), bool); rest[o[:ncap]] = False
cand = oj[rest[oj]]; tojab = cand[:len(cand) - nrem]
cur[sy_[tojab], sx_[tojab]] = ID['jabalon']        # most of Sanabel -> Jabalon, Sanabel keeps 1/11
gy_, gx_ = np.nonzero(pre == ID['gold']); dg = np.argsort((gx_ - jx) ** 2 + (gy_ - jy) ** 2)[:800]
cur[gy_[dg], gx_[dg]] = ID['jabalon']              # 20,000 km2 of Gold -> Jabalon
for k in ('ramala', 'zaafaran'): cur[pre == ID[k]] = MET
cur[cur == CAP] = MET
zm = pre == ZAH; cur[zm & (xx < 1535)] = WHL; cur[zm & (xx >= 1535)] = MET   # half of Zahran to the Whales Islands, rest held by Meteor
np.save('cur_grid.npy', cur)
json.dump({'keys': keys, 'MET': MET, 'MARA': MARA, 'ZAH': ZAH, 'WHL': WHL, 'CRY': CRY, 'DRG': DRG, 'KM2': KM2,
           'area_km2': {k: float((pre == i).sum() * KM2) for i, k in enumerate(keys)}}, open('region2_meta.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print({k: round((pre == i).sum() * KM2 / 1e6, 2) for i, k in enumerate(keys[:5])}, 'crystal', round(crystal.sum() * KM2 / 1e6, 2))
