import numpy as np, json, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
GW, GH = 1600, 900; KM2 = 25.0  # each grid pixel = 5km x 5km
rng = np.random.default_rng(4)
yy, xx = np.mgrid[0:GH, 0:GW].astype(np.float32)
def fbm(sc, oct=5):
    out = np.zeros((GH, GW), np.float32); amp = 1
    for o in range(oct):
        g = rng.standard_normal((int(GH / sc * 2 ** o) + 3, int(GW / sc * 2 ** o) + 3)).astype(np.float32)
        im = Image.fromarray(g).resize((GW, GH), Image.BICUBIC); out += np.asarray(im) * amp; amp *= .5
    return out
n = fbm(260)
# main continent blob + noise, plus small far islands for the tiny countries
cx, cy = 820, 430
d = np.sqrt(((xx - cx) / 680) ** 2 + ((yy - cy) / 400) ** 2)
land = (1.0 - d + 0.28 * n) > 0.18
for (ix, iy, r) in [(150, 720, 22), (1500, 760, 18)]:
    land |= ((xx - ix) ** 2 + (yy - iy) ** 2) < r * r
land[:8] = land[-8:] = False; land[:, :8] = land[:, -8:] = False
C = {  # key: (name, target km2, seed)
 'meteor': ('إمبراطورية النيزك', 15000, (800, 450)), 'ramala': ('سلطنة رمالة', 2.1e6, (650, 470)), 'sanabel': ('إمارة سنابل', 3.0e6, (760, 300)),
 'zaafaran': ('سلطنة الزعفران', 5.0e6, (900, 600)), 'gold': ('إمبراطورية الذهب', 8.3e6, (1300, 330))}
others = [(380, 300), (420, 640), (560, 140), (1000, 140), (300, 480), (1080, 420), (1150, 660), (1500, 600), (1480, 180), (500, 760), (230, 650), (1250, 800)]
keys = list(C) + [f'o{i}' for i in range(len(others))]
seeds = np.array([C[k][2] for k in C] + others, np.float32)
target = np.array([C[k][1] / KM2 for k in C] + [0.45e6 / KM2] * len(others), np.float32)
w = np.zeros(len(keys), np.float32)
pert = fbm(90, 4) * 28
LX, LY = xx[land], yy[land]; PP = pert[land]
for it in range(60):
    dd = (LX[:, None] - seeds[None, :, 0]) ** 2 + (LY[:, None] - seeds[None, :, 1]) ** 2
    dd = np.sqrt(dd) + PP[:, None] - w[None, :]
    lab = dd.argmin(1); area = np.bincount(lab, minlength=len(keys)).astype(np.float32)
    for i in range(len(keys)): w[i] += 0.35 * (math.sqrt(target[i]) - math.sqrt(max(1, area[i])))
grid = np.full((GH, GW), 255, np.uint8); grid[land] = lab
# Meteor: tiny country (~15,000 km2 = 600 px) as an organic blob at its seed
mx, my = C['meteor'][2]; blob = (((xx - mx) ** 2 + (yy - my) ** 2) < 14 ** 2 + pert * 3) & land; grid[blob] = 0
# Sanabel capital region: ~0.5M km2 (20,000 px) on the side touching Meteor
si = keys.index('sanabel'); sy_, sx_ = np.nonzero(grid == si)
dcap = (sx_ - mx) ** 2 + (sy_ - my) ** 2; order = np.argsort(dcap)[:20000]
grid[sy_[order], sx_[order]] = 150
# tiny far countries are islands of their own
grid[((xx - 150) ** 2 + (yy - 720) ** 2) < 22 * 22] = 200  # zahran island
grid[((xx - 1500) ** 2 + (yy - 760) ** 2) < 18 * 18] = 201  # dragon island
np.save('region_grid.npy', grid)
meta = {'capital_id': 150, 'keys': keys, 'names': {k: C[k][0] for k in C}, 'area_km2': {k: float(area[i] * KM2) for i, k in enumerate(keys)},
        'zahran': [150, 720], 'dragon': [1500, 760], 'KM2': KM2}
json.dump(meta, open('region_meta.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print({k: round(meta['area_km2'][k] / 1e6, 3) for k in C})
