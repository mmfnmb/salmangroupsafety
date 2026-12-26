# Fill each region-map country with its own flag (same flags as the world map).
import numpy as np, json
from PIL import Image
M = json.load(open('region2_meta.json', encoding='utf-8')); keys = M['keys']; ID = {k: i for i, k in enumerate(keys)}
FLAGIDX = {ID['ramala']: 2, ID['sanabel']: 3, ID['zaafaran']: 11, ID['gold']: 19, ID['jabalon']: 60,
           M['MET']: 99, M['ZAH']: 0, M['WHL']: 26, M['CRY']: 27, M['DRG']: 76}
PLAIN = {M['MARA']: (120, 82, 45)}   # Marathon tribes: unrecognized, no flag
def textures(grids, S=2, sea=(140, 185, 225)):
    """value -> full canvas RGB texture (H*S, W*S, 3), flag cover-scaled over the union box of that value in all grids."""
    H, W = grids[0].shape; rng = np.random.default_rng(1); T = {}
    for v in np.unique(np.concatenate([np.unique(g) for g in grids])):
        v = int(v)
        if v == 255: continue
        m = np.zeros((H, W), bool)
        for g in grids: m |= g == v
        ys, xs = np.nonzero(m); x0, x1, y0, y1 = xs.min() * S, (xs.max() + 1) * S, ys.min() * S, (ys.max() + 1) * S
        tex = np.zeros((H * S, W * S, 3), np.uint8)
        if v in FLAGIDX:
            fl = Image.open(f'flags/{FLAGIDX[v] + 1:03d}.png').convert('RGB'); bw, bh = x1 - x0, y1 - y0
            sc = max(bw / fl.width, bh / fl.height); fl = fl.resize((int(fl.width * sc) + 1, int(fl.height * sc) + 1), Image.LANCZOS)
            fx, fy = (fl.width - bw) // 2, (fl.height - bh) // 2
            tex[y0:y1, x0:x1] = np.asarray(fl)[fy:fy + bh, fx:fx + bw]
        else:
            tex[:] = PLAIN.get(v, tuple(int(c) for c in rng.integers(165, 205, 3)))
        T[v] = tex
    T[255] = np.zeros((H * S, W * S, 3), np.uint8) + np.array(sea, np.uint8)
    return T
def compose(g2, T):
    out = np.empty(g2.shape + (3,), np.uint8)
    for v in np.unique(g2):
        m = g2 == v; out[m] = T[int(v)][m]
    return out
