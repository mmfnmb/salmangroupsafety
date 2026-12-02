# THE ONE MAP. Every video and every drawing must take country positions from here, never from hand-typed coordinates.
# Files that make up the canonical map (see canon_lock.json): world_grid_now.npy, world_grid_before.npy, world_now_clean.png, world_now.png, world_before.png.
import numpy as np, json, os, hashlib, sys
import scipy.ndimage as ndi
HERE = os.path.dirname(os.path.abspath(__file__))
NAMES = [l.strip() for l in open(os.path.join(HERE, 'names.txt'), encoding='utf-8') if l.strip()]
IDX = {n: i for i, n in enumerate(NAMES)}                      # 0-based index; flag file = flags/{idx+1:03d}.png
CONT_AR = {'sand': 'الرمال', 'ice': 'الجليد', 'forest': 'الغابات', 'mountain': 'الجبال', 'sea': 'البحار', 'marmali': 'جزيرة الماريثون'}
_meta = json.load(open(os.path.join(HERE, 'world_meta.json'), encoding='utf-8'))
CONT = {NAMES[int(k)]: CONT_AR[v] for k, v in _meta['cont_of'].items()}
DESTROYED = ['جمهورية السحاب']
FONT = os.path.join(HERE, 'fonts', 'Cairo.ttf')
GN = np.load(os.path.join(HERE, 'world_grid_now.npy')); GB = np.load(os.path.join(HERE, 'world_grid_before.npy'))
def _centroid(g, i):
    m = g == i
    if not m.any(): return None
    lab, n = ndi.label(m); big = lab == (np.argmax(np.bincount(lab.ravel())[1:]) + 1); ys, xs = np.nonzero(big); return (float(xs.mean()), float(ys.mean()))
POS_NOW = {n: _centroid(GN, i) for n, i in IDX.items()}
POS_BEFORE = {n: _centroid(GB, i) for n, i in IDX.items()}
def pos(name, when='now'):
    """centre of the country on the 2000x1150 grid (largest piece). Falls back to the other map if the country has no land in this one (e.g. Zahran after the events)."""
    a, b = (POS_NOW, POS_BEFORE) if when == 'now' else (POS_BEFORE, POS_NOW); p = a[name] or b[name]
    if p is None: raise KeyError(f'{name} is not on the map')
    return p
def idx(name):
    if name not in IDX: raise KeyError(f'unknown country: {name}')
    return IDX[name]
def neighbours(g=None):
    g = GN if g is None else g; out = {}
    for n, i in IDX.items():
        m = g == i
        if not m.any(): out[n] = []; continue
        ring = ndi.binary_dilation(m, iterations=3) & ~m; vals = set(np.unique(g[ring]).tolist()) - {255, i}
        out[n] = sorted(NAMES[v] if v < 100 else 'قبائل الماريثون' for v in vals)
    return out
LOCK = os.path.join(HERE, 'canon_lock.json'); FILES = ['names.txt', 'world_meta.json', 'world_grid_now.npy', 'world_grid_before.npy', 'world_now_clean.png', 'world_now.png', 'world_before.png', 'world_river.npy', 'world_dam.npy']
def _sha(p):
    h = hashlib.sha256(); h.update(open(os.path.join(HERE, p), 'rb').read()); return h.hexdigest()
def verify():
    """call at the top of every video script: stops if the map files changed since the map was approved"""
    if not os.path.exists(LOCK): raise SystemExit('canon_lock.json is missing: run map_check.py --lock after approving the map')
    lock = json.load(open(LOCK)); bad = [f for f in FILES if lock.get(f) != _sha(f)]
    if bad: raise SystemExit('The canonical map changed (' + ', '.join(bad) + '). Re-approve it with: python3 map_check.py --lock')
    return True
