import numpy as np, json
from PIL import Image, ImageDraw, ImageFont, ImageFilter
M = json.load(open('region2_meta.json', encoding='utf-8')); keys = M['keys']; ID = {k: i for i, k in enumerate(keys)}
FONT = '/tmp/claude-0/-home-user-salmangroupsafety/7ce9c50f-8346-5974-b8fd-8561ff8cce2a/scratchpad/cball/war/Cairo.ttf'
def F(s):
    f = ImageFont.truetype(FONT, s, layout_engine=ImageFont.Layout.RAQM); f.set_variation_by_name('Black'); return f
COL = {'ramala': (225, 170, 70), 'sanabel': (200, 210, 80), 'zaafaran': (230, 120, 60), 'gold': (240, 200, 40), 'jabalon': (120, 140, 160)}
SPEC = {M['MET']: (120, 40, 160), M['MARA']: (90, 160, 120), M['ZAH']: (230, 90, 140), M['WHL']: (40, 120, 190), M['CRY']: (170, 230, 245), M['DRG']: (200, 40, 40)}
NAMES = {'ramala': 'سلطنة رمالة', 'sanabel': 'إمارة سنابل', 'zaafaran': 'سلطنة الزعفران', 'gold': 'إمبراطورية الذهب', 'jabalon': 'مملكة جبالون'}
def render(grid, out, title, current):
    S = 2; rgb = np.zeros(grid.shape + (3,), np.uint8); rgb[:] = (140, 185, 225); rng = np.random.default_rng(1)
    for i, k in enumerate(keys): rgb[grid == i] = COL.get(k, tuple(int(v) for v in rng.integers(165, 205, 3)))
    for v, c in SPEC.items(): rgb[grid == v] = c
    im = Image.fromarray(rgb).resize((grid.shape[1] * S, grid.shape[0] * S), Image.NEAREST)
    g2 = np.asarray(Image.fromarray(grid).resize(im.size, Image.NEAREST)).astype(int)
    edge = (np.abs(np.diff(g2, axis=0, prepend=g2[:1])) + np.abs(np.diff(g2, axis=1, prepend=g2[:, :1]))) > 0
    im.paste((255, 255, 255), (0, 0), Image.fromarray(edge.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(3)))
    gold = g2 == ID['gold']; ge = gold & ~np.asarray(Image.fromarray(gold.astype(np.uint8) * 255).filter(ImageFilter.MinFilter(5))).astype(bool)
    lava = Image.fromarray(ge.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(3))
    im.paste((230, 50, 20), (0, 0), lava)                                       # volcanic borders of the Gold Empire
    d = ImageDraw.Draw(im)
    def lab(mask, txt, sz=40, col=(20, 20, 20), dy=0, sc=(255, 255, 255)):
        ys, xs = np.nonzero(mask)
        if len(xs): d.text((xs.mean() * S, ys.mean() * S + dy), txt, font=F(sz), fill=col, anchor='mm', direction='rtl', stroke_width=4, stroke_fill=sc)
    for k, nm in NAMES.items(): lab(grid == ID[k], nm)
    lab(grid == M['CRY'], 'دوقية البلور', 34); lab(grid == M['MET'], 'إمبراطورية النيزك' if current else '', 52, (120, 40, 160))
    def marker(x, y, txt, c, r=34, dy=-60):
        X, Y = x * S, y * S; d.ellipse((X - r, Y - r, X + r, Y + r), outline=c, width=8); d.text((X, Y + dy), txt, font=F(34), fill=c, anchor='mm', direction='rtl', stroke_width=4, stroke_fill=(255, 255, 255))
    if not current: marker(700, 430, 'إمبراطورية النيزك', (120, 40, 160))
    d.text((1535 * S, 615 * S), 'جزيرة المروسية', font=F(34), fill=(40, 110, 80), anchor='mm', direction='rtl', stroke_width=4, stroke_fill=(255, 255, 255)); marker(1560, 840, 'إمبراطورية التنين', (200, 40, 40), 26, -50); marker(240, 400, 'جزر الحيتان', (40, 120, 190), 44, -75)
    lab(grid == M['MARA'], 'قبائل الماريثون', 26, (20, 80, 45), 130)
    lab((grid == M['ZAH']) | ((grid == M['MET']) & (np.arange(grid.shape[1])[None, :] > 1490) & (np.arange(grid.shape[0])[:, None] > 640)), 'زهران', 30, (255, 255, 255), 0, (40, 30, 60))
    d.text((im.width / 2, 60), title, font=F(60), fill=(255, 255, 255), anchor='mm', direction='rtl', stroke_width=6, stroke_fill=(30, 30, 30))
    im.resize((1600, 900), Image.LANCZOS).save(out)
render(np.load('pre_grid.npy'), 'map_before.png', 'قبل الأحداث', False)
render(np.load('cur_grid.npy'), 'map_now.png', 'الوضع الحالي', True)
print('ok')
