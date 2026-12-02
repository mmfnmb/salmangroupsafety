import numpy as np, json
from PIL import Image, ImageDraw, ImageFont, ImageFilter
g = np.load('region_grid.npy'); meta = json.load(open('region_meta.json', encoding='utf-8')); keys = meta['keys']
F = lambda s: (lambda f: (f.set_variation_by_name('Black'), f)[1])(ImageFont.truetype('/tmp/claude-0/-home-user-salmangroupsafety/7ce9c50f-8346-5974-b8fd-8561ff8cce2a/scratchpad/cball/war/Cairo.ttf', s, layout_engine=ImageFont.Layout.RAQM))
COL = {'meteor': (120, 40, 160), 'ramala': (225, 170, 70), 'sanabel': (200, 210, 80), 'zaafaran': (230, 120, 60), 'gold': (240, 200, 40)}
rgb = np.zeros(g.shape + (3,), np.uint8); rgb[:] = (150, 190, 225)
rng = np.random.default_rng(1)
for i, k in enumerate(keys):
    m = g == i
    rgb[m] = COL.get(k, tuple(int(v) for v in rng.integers(150, 205, 3)))
rgb[g == 150] = (170, 185, 60); rgb[g == 200] = (230, 90, 140); rgb[g == 201] = (200, 40, 40)
im = Image.fromarray(rgb).resize((3200, 1800), Image.NEAREST)
edge = Image.fromarray((np.abs(np.diff(g.astype(int), axis=0, prepend=g[:1])) + np.abs(np.diff(g.astype(int), axis=1, prepend=g[:, :1])) > 0).astype(np.uint8) * 255).resize((3200, 1800), Image.NEAREST).filter(ImageFilter.MaxFilter(3))
im.paste((255, 255, 255), (0, 0), edge)
d = ImageDraw.Draw(im)
def label(k, txt):
    i = keys.index(k) if k in keys else k; ys, xs = np.nonzero(g == i)
    if len(xs): d.text((xs.mean() * 2, ys.mean() * 2), txt, font=F(46), fill=(20, 20, 20), anchor='mm', direction='rtl', stroke_width=4, stroke_fill=(255, 255, 255))
for k, nm in meta['names'].items():
    if k != 'meteor': label(k, nm)
ys, xs = np.nonzero(g == 150); d.text((xs.mean() * 2, ys.mean() * 2 + 50), 'عاصمة سنابل', font=F(32), fill=(40, 40, 40), anchor='mm', direction='rtl', stroke_width=3, stroke_fill=(255, 255, 255))
for (x, y, nm, c) in [(800, 450, 'إمبراطورية النيزك', (120, 40, 160)), (150, 720, 'مملكة زهران', (230, 90, 140)), (1500, 760, 'إمبراطورية التنين', (200, 40, 40))]:
    X, Y = x * 2, y * 2; d.ellipse((X - 60, Y - 60, X + 60, Y + 60), outline=c, width=10); d.text((X, Y - 100), nm, font=F(46), fill=c, anchor='mm', direction='rtl', stroke_width=5, stroke_fill=(255, 255, 255))
im.resize((1600, 900), Image.LANCZOS).save('region_preview.png'); print('ok')
