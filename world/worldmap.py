import numpy as np, json, math, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
GW, GH = 2000, 1150
yy, xx = np.mgrid[0:GH, 0:GW].astype(np.float32)
def fbm(sc, oct=5, seed=0):
    r = np.random.default_rng(seed); out = np.zeros((GH, GW), np.float32); amp = 1
    for o in range(oct):
        g = r.standard_normal((int(GH / sc * 2 ** o) + 3, int(GW / sc * 2 ** o) + 3)).astype(np.float32)
        out += np.asarray(Image.fromarray(g).resize((GW, GH), Image.BICUBIC)) * amp; amp *= .5
    return out
names = [l.strip() for l in open('names.txt', encoding='utf-8') if l.strip()]
N0 = fbm(200, seed=11)
def blob(cx, cy, rx, ry, k=0.3, seed=1):
    return (np.sqrt(((xx - cx) / rx) ** 2 + ((yy - cy) / ry) ** 2) - k * fbm(150, seed=seed)) < 1.0
CONT = {'sand': blob(900, 360, 400, 200, .3, 1), 'ice': blob(900, 70, 330, 45, .25, 2), 'forest': blob(260, 380, 190, 260, .3, 3),
        'mountain': blob(1600, 330, 260, 230, .3, 4), 'sea': blob(1700, 860, 230, 150, .3, 6)}
CONT['marmali'] = blob(900, 935, 230, 115, .3, 9)   # Marathon island: alone in the vast Marmali sea, holds all the events countries
rng = np.random.default_rng(5)
for k in CONT: CONT[k] &= (xx > 6) & (xx < GW - 6) & (yy > 6) & (yy < GH - 6)
CONT['ice'] &= ~CONT['sand']; CONT['mountain'] &= ~CONT['sand']; CONT['forest'] &= ~CONT['sand']; CONT['sea'] &= ~CONT['mountain']
# 30 small inland seas (lakes) punched into continents
lakes = np.zeros((GH, GW), bool)
for i in range(30):
    c = ['sand', 'forest', 'mountain', 'sand', 'forest'][i % 5]; ys, xs = np.nonzero(CONT[c]); j = rng.integers(len(xs))
    lakes |= blob(xs[j], ys[j], rng.uniform(6, 14), rng.uniform(5, 11), .25, 50 + i)
for k in CONT: CONT[k] &= ~lakes
# continent -> country indices (0-based into names.txt), with area weights
ISLAND = [19, 11, 60, 2, 3, 0, 99, 27, 26]  # Gold, Zaafaran, Jabalon, Ramala, Sanabel, Zahran, Meteor, Whales, Crystal
IDX = {'sand': list(range(1, 20)), 'ice': [i for i in range(20, 40) if i != 36], 'forest': list(range(40, 60)), 'mountain': list(range(60, 80)), 'sea': list(range(80, 99))}
IDX = {c: [i for i in v if i not in ISLAND] for c, v in IDX.items()}; IDX['marmali'] = ISLAND
WT = {n: 1.0 for n in names}
WT.update({'إمبراطورية تاجور': 12, 'إمبراطورية الذهب': 8.3, 'سلطنة الزعفران': 5, 'إمارة سنابل': .3, 'سلطنة رمالة': 2.1, 'جزر اللؤلؤ': .15, 'دوقية فيروزة': .15, 'إمارة الشفق': .15, 'إمارة الكرز': .12, 'سلطنة العسل': .12,
           'إمبراطورية النيزك': .2, 'دوقية البلور': 1.0, 'إمبراطورية الليل': 1.6, 'مملكة الجليد الأبدي': 1.5,
           'مملكة الغابة الخضرا': 3, 'جمهورية الأنهار': 2.6, 'اتحاد السهول': 2.6, 'إمارة الريحان': .4, 'إمارة النعناع': .4, 'إمارة البنفسج': .4, 'إمارة السوسن': .4, 'إمارة الياسمين': .4, 'جمهورية القرنفل': .4, 'دوقية الكرمة': .4, 'دوقية الندى': .4, 'إمارة الغزلان': .4, 'سلطنة الطاووس': .4,
           'مملكة جبالون': 3, 'إمبراطورية الشمس الحمرا': 2.6, 'اتحاد الحديد': 2.6, 'إمبراطورية التنين': .05, 'مملكة زهران': .01, 'جزر الحيتان': .02})
grid = np.full((GH, GW), 255, np.uint8)
for c, idx in IDX.items():
    m = CONT[c]; LX, LY = xx[m], yy[m]
    if len(idx) == 1: grid[m] = idx[0]; continue
    r = random.Random(hash(c) & 0xfff); sx, sy = LX.min(), LY.min(); ex, ey = LX.max(), LY.max()
    seeds = []
    pts = np.stack([LX, LY], 1)
    seeds.append(pts[r.randrange(len(pts))]); sub = pts[::7]
    for k in range(1, len(idx)):  # farthest-point seeding: every country gets its own spot
        dmin = np.min(((sub[:, None, :] - np.array(seeds)[None]) ** 2).sum(-1), 1); seeds.append(sub[dmin.argmax()])
    seeds = np.array(seeds, np.float32)
    for it in range(4):  # Lloyd relax
        lab = np.argmin(((LX[:, None] - seeds[None, :, 0]) ** 2 + (LY[:, None] - seeds[None, :, 1]) ** 2), 1)
        for k in range(len(idx)):
            s = lab == k
            if s.any(): seeds[k] = [LX[s].mean(), LY[s].mean()]
    tgt = np.maximum(np.array([WT[names[i]] for i in idx], np.float32), 0.03 if c == 'marmali' else 0.12); tgt = tgt / tgt.sum() * len(LX); w = np.zeros(len(idx), np.float32)
    P = (fbm(80, 4, seed=hash(c) & 0xff) * 10)[m]
    for it in range(80):
        d = np.sqrt((LX[:, None] - seeds[None, :, 0]) ** 2 + (LY[:, None] - seeds[None, :, 1]) ** 2) + P[:, None] - w[None, :]
        lab = d.argmin(1); a = np.bincount(lab, minlength=len(idx)).astype(np.float32)
        w += 0.4 * (np.sqrt(tgt) - np.sqrt(np.maximum(1, a)))
    lab_full = np.array(idx, np.uint8)[lab]; grid[m] = lab_full
    for k, i in enumerate(idx):  # every country keeps at least a small territory around its seed
        if (grid == i).sum() < 220:
            cx_, cy_ = seeds[k]; disc = (((xx - cx_) ** 2 + (yy - cy_) ** 2) < 10 ** 2) & m
            if disc.sum() < 60:
                ys_, xs_ = np.nonzero(m & (grid != 255)); j = np.argmin((xs_ - cx_) ** 2 + (ys_ - cy_) ** 2); disc = (((xx - xs_[j]) ** 2 + (yy - ys_[j]) ** 2) < 10 ** 2) & m
            grid[disc] = i
zy, zx = np.nonzero(grid == 0); zc = np.array([zx.mean(), zy.mean()])
isl = grid != 255
cand = np.stack(np.nonzero(isl & (grid != 0)), 1)[:, ::-1]; dd = ((cand - zc) ** 2).sum(1); j = dd.argmin(); tx, ty = cand[j]
tribe = (((xx - tx) ** 2 + (yy - ty) ** 2) < 9 ** 2) & isl & (grid != 0); grid[tribe] = 254
np.save('world_grid.npy', grid)
cont_of = {}
for c, idx in IDX.items():
    for i in idx: cont_of[i] = c
SEAS = {'big': [('البحر المرملي', 470, 1040), ('بحر الشمال العظيم', 1300, 120), ('بحر الغروب', 260, 800), ('بحر الشرق', 1880, 560)],
        'mid': [('بحر الضباب', 560, 170), ('بحر اللآلئ', 1250, 610), ('بحر المرافئ', 1450, 820)]}
json.dump({'cont_of': {str(k): v for k, v in cont_of.items()}, 'seas': SEAS}, open('world_meta.json', 'w', encoding='utf-8'), ensure_ascii=False)
# render: every country filled with its own flag, clipped to its shape
S = 2; base = Image.new('RGB', (GW * S, GH * S), (95, 150, 210))
g2 = np.asarray(Image.fromarray(grid).resize((GW * S, GH * S), Image.NEAREST))
base_tr = None
for i in list(range(100)) + [254]:
    m = g2 == i
    if i == 254 and m.any(): base.paste((120, 82, 45), (0, 0), Image.fromarray(m.astype(np.uint8) * 255)); continue
    if not m.any(): continue
    ys, xs = np.nonzero(m); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    bw, bh = x1 - x0, y1 - y0; fl = Image.open(f'flags/{i + 1:03d}.png').convert('RGB')
    sc = max(bw / fl.width, bh / fl.height); fl = fl.resize((max(1, int(fl.width * sc) + 1), max(1, int(fl.height * sc) + 1)), Image.LANCZOS)
    fx, fy = x0 + (bw - fl.width) // 2, y0 + (bh - fl.height) // 2
    mask = Image.fromarray((m[y0:y1, x0:x1]).astype(np.uint8) * 255)
    crop = fl.crop((x0 - fx, y0 - fy, x0 - fx + bw, y0 - fy + bh)); base.paste(crop, (x0, y0), mask)
g2i = g2.astype(np.int16)
edge = (np.abs(np.diff(g2i, axis=0, prepend=g2i[:1])) + np.abs(np.diff(g2i, axis=1, prepend=g2i[:, :1]))) > 0
base.paste((255, 255, 255), (0, 0), Image.fromarray(edge.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(3)))
base.save('world_base.png')
json.dump({'S': S, 'GW': GW, 'GH': GH}, open('world_dims.json', 'w'))
print('ok', len(np.unique(grid)) - 1, {names[i]: int((grid == i).sum()) for i in ISLAND}, int((grid == 254).sum()))
