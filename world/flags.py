import math, random, colorsys
from PIL import Image, ImageDraw, ImageFont
names = [l.strip() for l in open('names.txt', encoding='utf-8') if l.strip()]
W, H = 600, 400
CONT = ['sand', 'ice', 'forest', 'mountain', 'sea']
PAL = {'sand': [(0.08, .55), (0.12, .5), (0.0, .45), (0.95, .4), (0.6, .35)], 'ice': [(0.58, .6), (0.55, .45), (0.65, .35), (0.5, .7), (0.0, .9)],
       'forest': [(0.33, .35), (0.28, .45), (0.12, .4), (0.8, .4), (0.4, .3)], 'mountain': [(0.05, .3), (0.0, .35), (0.08, .25), (0.6, .25), (0.0, .5)],
       'sea': [(0.55, .4), (0.5, .45), (0.6, .3), (0.15, .55), (0.95, .5)]}
def col(h, l, s=0.65): r, g, b = colorsys.hls_to_rgb(h % 1, l, s); return (int(r * 255), int(g * 255), int(b * 255))
def star(d, cx, cy, r, c, n=5):
    d.polygon([(cx + math.cos(-math.pi / 2 + i * math.pi / n) * (r if i % 2 == 0 else r * .42), cy + math.sin(-math.pi / 2 + i * math.pi / n) * (r if i % 2 == 0 else r * .42)) for i in range(2 * n)], fill=c)
def emblem(d, kind, cx, cy, s, c):
    if kind == 'sun':
        d.ellipse((cx - s * .4, cy - s * .4, cx + s * .4, cy + s * .4), fill=c)
        for i in range(12): a = i * math.pi / 6; d.line([(cx + math.cos(a) * s * .5, cy + math.sin(a) * s * .5), (cx + math.cos(a) * s * .8, cy + math.sin(a) * s * .8)], fill=c, width=int(s * .08))
    elif kind == 'palm':
        d.polygon([(cx - s * .05, cy + s * .8), (cx + s * .05, cy + s * .8), (cx + s * .03, cy - s * .2), (cx - s * .03, cy - s * .2)], fill=c)
        for a in (-160, -130, -100, -80, -50, -20): r = math.radians(a); d.line([(cx, cy - s * .2), (cx + math.cos(r) * s * .7, cy - s * .2 + math.sin(r) * s * .3 + s * .25)], fill=c, width=int(s * .1))
    elif kind == 'snow':
        for i in range(6):
            a = i * math.pi / 3; ex, ey = cx + math.cos(a) * s * .7, cy + math.sin(a) * s * .7; d.line([(cx, cy), (ex, ey)], fill=c, width=int(s * .08))
            for k in (-1, 1): b = a + k * .6; d.line([(cx + math.cos(a) * s * .45, cy + math.sin(a) * s * .45), (cx + math.cos(a) * s * .45 + math.cos(b) * s * .2, cy + math.sin(a) * s * .45 + math.sin(b) * s * .2)], fill=c, width=int(s * .06))
    elif kind == 'tree':
        d.polygon([(cx, cy - s * .8), (cx - s * .55, cy + s * .35), (cx + s * .55, cy + s * .35)], fill=c); d.rectangle((cx - s * .08, cy + s * .35, cx + s * .08, cy + s * .7), fill=c)
    elif kind == 'leaf':
        d.ellipse((cx - s * .3, cy - s * .7, cx + s * .3, cy + s * .7), fill=c); d.line([(cx, cy - s * .6), (cx, cy + s * .8)], fill=(255, 255, 255), width=int(s * .05))
    elif kind == 'mountain':
        d.polygon([(cx - s * .8, cy + s * .5), (cx - s * .2, cy - s * .6), (cx + s * .1, cy - s * .1), (cx + s * .35, cy - s * .45), (cx + s * .8, cy + s * .5)], fill=c)
    elif kind == 'sword':
        d.polygon([(cx - s * .06, cy + s * .3), (cx + s * .06, cy + s * .3), (cx + s * .06, cy - s * .7), (cx, cy - s * .85), (cx - s * .06, cy - s * .7)], fill=c)
        d.rectangle((cx - s * .3, cy + s * .3, cx + s * .3, cy + s * .4), fill=c); d.rectangle((cx - s * .05, cy + s * .4, cx + s * .05, cy + s * .75), fill=c)
    elif kind == 'wave':
        for k in range(3): d.line([(x, cy - s * .4 + k * s * .4 + math.sin(x / (s * .15)) * s * .12) for x in range(int(cx - s * .8), int(cx + s * .8), 4)], fill=c, width=int(s * .1))
    elif kind == 'anchor':
        d.ellipse((cx - s * .12, cy - s * .8, cx + s * .12, cy - s * .55), outline=c, width=int(s * .06)); d.line([(cx, cy - s * .55), (cx, cy + s * .6)], fill=c, width=int(s * .1))
        d.arc((cx - s * .55, cy - s * .1, cx + s * .55, cy + s * .7), 0, 180, fill=c, width=int(s * .1)); d.line([(cx - s * .35, cy - s * .3), (cx + s * .35, cy - s * .3)], fill=c, width=int(s * .08))
    elif kind == 'moon':
        d.ellipse((cx - s * .6, cy - s * .6, cx + s * .6, cy + s * .6), fill=c)
    elif kind == 'star': star(d, cx, cy, s * .7, c)
    elif kind == 'eye':
        d.ellipse((cx - s * .7, cy - s * .35, cx + s * .7, cy + s * .35), fill=c)
EMB = {'sand': ['sun', 'palm', 'star'], 'ice': ['snow', 'moon', 'star'], 'forest': ['tree', 'leaf', 'sun'], 'mountain': ['mountain', 'sword', 'star'], 'sea': ['wave', 'anchor', 'moon']}
info = []
for i, nm in enumerate(names):
    cont = CONT[i // 20]; r = random.Random(i * 7919 + 13)
    hs = PAL[cont]; h1, l1 = r.choice(hs); h2, l2 = r.choice(hs)
    c1 = col(h1 + r.uniform(-.04, .04), l1); c2 = col(h2 + r.uniform(-.06, .06) + (.5 if r.random() < .3 else 0), max(.2, min(.8, l2 + r.uniform(-.1, .1))))
    c3 = (255, 255, 255) if r.random() < .6 else col(r.random(), .55, .8)
    im = Image.new('RGB', (W, H), c1); d = ImageDraw.Draw(im)
    layout = r.choice(['h3', 'v3', 'diag', 'cross', 'tri', 'border', 'split', 'h2'])
    if layout == 'h3': d.rectangle((0, H / 3, W, 2 * H / 3), fill=c3); d.rectangle((0, 2 * H / 3, W, H), fill=c2)
    elif layout == 'v3': d.rectangle((W / 3, 0, 2 * W / 3, H), fill=c3); d.rectangle((2 * W / 3, 0, W, H), fill=c2)
    elif layout == 'diag': d.polygon([(0, H), (W, 0), (W, H)], fill=c2); d.line([(0, H), (W, 0)], fill=c3, width=40)
    elif layout == 'cross': d.rectangle((W * .3, 0, W * .42, H), fill=c3); d.rectangle((0, H * .42, W, H * .58), fill=c3)
    elif layout == 'tri': d.rectangle((0, H / 2, W, H), fill=c2); d.polygon([(0, 0), (W * .45, H / 2), (0, H)], fill=c3)
    elif layout == 'border': d.rectangle((30, 30, W - 30, H - 30), fill=c2)
    elif layout == 'split': d.rectangle((W / 2, 0, W, H), fill=c2)
    else: d.rectangle((0, H / 2, W, H), fill=c2)
    ek = r.choice(EMB[cont]); ec = (255, 215, 80) if r.random() < .5 else (255, 255, 255)
    ex = W * .2 if layout in ('tri',) else W / 2
    if layout in ('h3', 'v3', 'cross') and ec == c3: ec = (30, 30, 30)
    emblem(d, ek, ex, H / 2, 140, ec)
    if r.random() < .35:
        for k in range(r.randint(2, 5)): star(d, W * .82, H * (.2 + k * .15), 16, ec)
    im.save(f'flags/{i + 1:03d}.png'); info.append((i + 1, nm, cont, c1))
# contact sheet with names
th = []
F = ImageFont.truetype('/tmp/claude-0/-home-user-salmangroupsafety/7ce9c50f-8346-5974-b8fd-8561ff8cce2a/scratchpad/cball/war/Cairo.ttf', 15, layout_engine=ImageFont.Layout.RAQM)
sheet = Image.new('RGB', (10 * 160, 10 * 140), (245, 242, 235)); d = ImageDraw.Draw(sheet)
for k, (n, nm, cont, c1) in enumerate(info):
    f = Image.open(f'flags/{n:03d}.png').resize((144, 96)); x = (k % 10) * 160 + 8; y = (k // 10) * 140 + 8
    sheet.paste(f, (x, y)); d.rectangle((x, y, x + 143, y + 95), outline=(60, 60, 60)); d.text((x + 72, y + 115), f'{n}. {nm}', font=F, fill=(20, 20, 20), anchor='mm', direction='rtl')
sheet.save('flags_sheet.png'); print('done', len(info))
