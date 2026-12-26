# "حرب النيل": full Jabalon vs Crystal war video, sticker style, narrated (VoiceTut, Mohammed and Yasmin) with sound effects.
import numpy as np, math, subprocess, sys, os, wave
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import scipy.ndimage as ndi
from multiprocessing import Pool
import battle_preview as BP
import canon
canon.verify()   # stops if the approved map changed
SC = '/tmp/claude-0/-home-user-salmangroupsafety/7ce9c50f-8346-5974-b8fd-8561ff8cce2a/scratchpad/cball'; WD = SC + '/war3'
HERE = os.path.dirname(os.path.abspath(__file__)); ST = os.path.join(HERE, 'stickers'); FONT = SC + '/news/Cairo.ttf'
W, H, FPS = 1280, 720, 24; GAP = .55; T0 = 1.2
LINES = [l.rstrip('\n').split('|', 1)[1] for l in open(WD + '/lines.txt', encoding='utf-8') if l.strip()]
def wdur(p):
    with wave.open(p) as w: return w.getnframes() / w.getframerate()
DUR = [wdur(f'{WD}/v_{i:02d}.wav') for i in range(len(LINES))]
START = []; t = T0
for d in DUR: START.append(t); t += d + GAP
MAIN = t + 1.0
SCD = [DUR[i] + GAP for i in range(len(LINES))]
def ease(x): x = min(1, max(0, x)); return x * x * (3 - 2 * x)
# ---------------------------------------------------------------- assets
MAP = Image.open(os.path.join(HERE, 'world_now_clean.png')).convert('RGB'); GN = canon.GN
RIVER = np.load(os.path.join(HERE, 'world_river.npy')); DAM = tuple(np.load(os.path.join(HERE, 'world_dam.npy')))
P = canon.pos; IX = canon.idx
J, C, M, G = P('مملكة جبالون'), P('دوقية البلور'), P('إمبراطورية النيزك'), P('إمبراطورية الذهب')
NOR, RIV, CAR, FORT, HOT, NIS = P('جمهورية نوريان'), P('جمهورية الأنهار'), P('سلطنة القوافل'), P('مملكة الحصون'), P('سلطنة الرياح الحارة'), P('اتحاد الجزر الشمالية')
JAB, CRY, MET = IX('مملكة جبالون'), IX('دوقية البلور'), IX('إمبراطورية النيزك'); I_NOR, I_RIV, I_CAR = IX('جمهورية نوريان'), IX('جمهورية الأنهار'), IX('سلطنة القوافل'); I_FORT, I_HOT, I_NIS = IX('مملكة الحصون'), IX('سلطنة الرياح الحارة'), IX('اتحاد الجزر الشمالية')
TGT = (470, 975); CTRL = (660, 690)
_m = {}
def mask(ids, edge=0):
    k = (tuple(ids), edge)
    if k not in _m:
        m = np.isin(GN, ids)
        if edge: m = m & ~ndi.binary_erosion(m, iterations=edge)
        _m[k] = Image.fromarray((m * 255).astype(np.uint8)).resize((4000, 2300), Image.NEAREST)
    return _m[k]
FC = {}
def font(s):
    if s not in FC:
        f = ImageFont.truetype(FONT, s, layout_engine=ImageFont.Layout.RAQM); f.set_variation_by_name('Black'); FC[s] = f
    return FC[s]
_c = {}
def spr(name, scale=1.0, flip=False, rot=0, folder=''):
    k = (name, round(scale, 3), flip, round(rot, 1), folder)
    if k not in _c:
        im = Image.open(os.path.join(ST, folder, name)).convert('RGBA'); im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))), Image.LANCZOS)
        if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
        if rot: im = im.rotate(rot, expand=True, resample=Image.BICUBIC)
        _c[k] = im
    return _c[k]
def put(base, im, x, y, anchor='cc'):
    if anchor == 'bc': x, y = x - im.width / 2, y - im.height
    else: x, y = x - im.width / 2, y - im.height / 2
    base.paste(im, (int(x), int(y)), im)
def view(cx, cy, w, blur=0, dark=0):
    h = w * 9 / 16; x0, y0 = cx - w / 2, cy - h / 2
    im = MAP.crop((int(x0 * 2), int(y0 * 2), int((x0 + w) * 2), int((y0 + h) * 2))).resize((W, H), Image.LANCZOS)
    if blur: im = im.filter(ImageFilter.GaussianBlur(blur))
    im = im.convert('RGBA')
    if dark: im.alpha_composite(Image.new('RGBA', (W, H), (8, 12, 28, int(255 * dark))))
    return im, (x0, y0, w)
def sc(p, v): return ((p[0] - v[0]) * W / v[2], (p[1] - v[1]) * W / v[2])
def tint(base, v, ids, col, al, edge=0):
    x0, y0, w = v; h = w * 9 / 16
    m = mask(ids, edge).crop((int(x0 * 2), int(y0 * 2), int((x0 + w) * 2), int((y0 + h) * 2))).resize((W, H), Image.BILINEAR)
    lay = Image.new('RGBA', (W, H), tuple(col) + (0,)); lay.putalpha(m.point(lambda p: int(p * al))); base.alpha_composite(lay)
def chip(base, text, x, y, size=30, col=(255, 255, 255)):
    f = font(size); b = f.getbbox(text); w, h = b[2] - b[0] + 36, b[3] - b[1] + 24
    d = ImageDraw.Draw(base, 'RGBA'); d.rounded_rectangle((x - w // 2, y - h // 2, x + w // 2, y + h // 2), radius=16, fill=(15, 20, 35, 220)); d.text((x, y), text, font=f, fill=col, anchor='mm')
def label(base, text, x, y, size=24):
    ImageDraw.Draw(base).text((x, y), text, font=font(size), fill=(255, 255, 255), anchor='mm', stroke_width=5, stroke_fill=(15, 20, 30))
_b = {}
def badge(idx, size=84):
    k = (idx, size)
    if k not in _b:
        fl = Image.open(os.path.join(HERE, 'flags', f'{idx + 1:03d}.png')).convert('RGB'); s = max(size / fl.width, size / fl.height); fl = fl.resize((int(fl.width * s) + 1, int(fl.height * s) + 1), Image.LANCZOS)
        x, y = (fl.width - size) // 2, (fl.height - size) // 2; fl = fl.crop((x, y, x + size, y + size)); S4 = size * 4
        m = Image.new('L', (S4, S4), 0); ImageDraw.Draw(m).ellipse((0, 0, S4 - 1, S4 - 1), fill=255); m = m.resize((size, size), Image.LANCZOS)
        out = Image.new('RGBA', (size + 12, size + 12), (0, 0, 0, 0)); ring = Image.new('RGBA', (size + 12, size + 12), (0, 0, 0, 0)); ImageDraw.Draw(ring).ellipse((0, 0, size + 11, size + 11), fill=(18, 18, 22, 255))
        out.alpha_composite(ring); fl = fl.convert('RGBA'); fl.putalpha(m); out.alpha_composite(fl, (6, 6)); _b[k] = out
    return _b[k]
def arrow(base, p0, p1, th=64, alpha=1.0):
    L = max(20, math.hypot(p1[0] - p0[0], p1[1] - p0[1])); ang = math.degrees(math.atan2(-(p1[1] - p0[1]), p1[0] - p0[0]))
    a = Image.open(os.path.join(ST, 'arrow_red.png')).convert('RGBA').resize((int(L), th), Image.LANCZOS).rotate(ang, expand=True, resample=Image.BICUBIC)
    base.paste(a, (int((p0[0] + p1[0]) / 2 - a.width / 2), int((p0[1] + p1[1]) / 2 - a.height / 2)), a)
def redx(base, x, y, r=60):
    d = ImageDraw.Draw(base); d.line((x - r, y - r, x + r, y + r), fill=(18, 18, 22), width=30); d.line((x - r, y + r, x + r, y - r), fill=(18, 18, 22), width=30)
    d.line((x - r, y - r, x + r, y + r), fill=(235, 40, 40), width=18); d.line((x - r, y + r, x + r, y - r), fill=(235, 40, 40), width=18)
EXPL = ['tank_explosion2.png', 'tank_explosion3.png', 'tank_explosion4.png', 'tank_explosion8.png', 'tank_explosion7.png', 'tank_explosion1.png']
def boom(base, t, t0, x, y, size, step=.08):
    i = int((t - t0) / step)
    if 0 <= i < len(EXPL):
        im = Image.open(os.path.join(ST, 'kenney', EXPL[i])).convert('RGBA'); k = size / 64; im = im.resize((int(im.width * k), int(im.height * k)), Image.LANCZOS); put(base, im, x, y)
def bez(p):
    q = 1 - p; return (q * q * J[0] + 2 * q * p * CTRL[0] + p * p * TGT[0], q * q * J[1] + 2 * q * p * CTRL[1] + p * p * TGT[1])
def bez_ang(p):
    a, b = bez(max(0, p - .01)), bez(min(1, p + .01)); return math.degrees(math.atan2(-(b[1] - a[1]), b[0] - a[0]))
def draw_nuke(base, v, p, scale, trail=True):
    if trail:
        for q in range(14):
            pp = p - q * .012
            if pp < 0: break
            x, y = sc(bez(pp), v); r = (14 - q) * scale * 14; ov = Image.new('RGBA', base.size, (0, 0, 0, 0)); ImageDraw.Draw(ov).ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, int(190 * (1 - q / 14)))); base.alpha_composite(ov)
    x, y = sc(bez(p), v); put(base, spr('missile_nuke.png', scale, False, bez_ang(p)), x, y)
def panel(base_c=(1000, 575), w=2000):
    return view(base_c[0], base_c[1], w, blur=7, dark=.45)
# ---------------------------------------------------------------- scenes: f(lt, d) -> (image, shake)
def s_title(lt, d):
    u = ease(lt / d); im, v = view(800, 800 + 0, 1900 - 1000 * u); a = min(1, lt / .8)
    chip(im, 'حرب النيل', W // 2, 250, 130, (255, 215, 90)); put(im, badge(JAB, 120), 330, 470); put(im, badge(CRY, 120), 950, 470); label(im, '×', W // 2, 470, 90)
    label(im, 'مملكة جبالون', 330, 570, 32); label(im, 'دوقية البلور', 950, 570, 32); return im, 0
def s_well(lt, d):
    im, v = view(560, 960, 420); x, y = sc(tuple(RIVER[0]), v); r = 70 + 14 * math.sin(lt * 5); ov = Image.new('RGBA', im.size, (0, 0, 0, 0)); ImageDraw.Draw(ov).ellipse((x - r, y - r, x + r, y + r), outline=(255, 240, 80, 255), width=8); im.alpha_composite(ov)
    put(im, spr('icon_well.png', .5), x, y - 25, 'cc'); chip(im, 'بئر الدقية', x, y - 150, 36, (255, 215, 90)); return im, 0
def s_water(lt, d):
    im, v = view(560, 960, 420); x, y = sc(tuple(RIVER[0]), v); put(im, spr('icon_well.png', .5), x, y - 25)
    for k in range(5):
        u = ((lt * .6 + k * .2) % 1); put(im, spr('icon_barrel.png', .0001), x, y) if False else None
        ImageDraw.Draw(im).ellipse((x - 6 + (k - 2) * 26, y - 70 - u * 140, x + 6 + (k - 2) * 26, y - 58 - u * 140), fill=(120, 190, 255, int(255 * (1 - u))))
    label(im, '؟', x + 60, y - 130 - 10 * math.sin(lt * 4), 90); chip(im, 'ماء كثير.. ومحدش عارف مصدره', W // 2, 90, 32); return im, 0
def river_at(u):
    i = min(len(RIVER) - 1, int(u * (len(RIVER) - 1))); return tuple(RIVER[i])
def s_river(lt, d):
    u = ease(lt / d); cx, cy = river_at(u); im, v = view(cx, cy, 440); d_ = ImageDraw.Draw(im)
    for k in range(40):
        uu = (k / 40 + lt * .15) % 1
        if uu <= u + .05: x, y = sc(river_at(uu), v); d_.ellipse((x - 7, y - 7, x + 7, y + 7), fill=(255, 255, 255, 230), outline=(30, 90, 220, 255), width=3)
    for idx, p, nm in ((CRY, C, 'البلور'), (MET, M, 'النيزك'), (JAB, J, 'جبالون')):
        x, y = sc(p, v)
        if -80 < x < W + 80: put(im, badge(idx, 70), x, y - 110); label(im, nm, x, y - 160, 26)
    chip(im, 'النيل يعبر النيزك ويصل لجبالون', W // 2, 90, 32); return im, 0
def s_desert(lt, d):
    im, v = view(840, 940, 400); tint(im, v, [JAB], (230, 190, 90), .45); x, y = sc(J, v); put(im, badge(JAB, 100), x, y - 100); chip(im, '70% صحراء', W // 2, 90, 44, (255, 220, 120))
    chip(im, 'النيل: مصدر الماء الكبير الوحيد', W // 2, 170, 32); [put(im, spr('icon_well.png', .0001), 0, 0) for _ in []]; return im, 0
def s_oil(lt, d):
    im, v = view(680, 940, 720); a, b = sc(J, v), sc(C, v); arrow(im, (a[0] - 30, a[1] - 20), (b[0] + 40, b[1] - 20), 50)
    for k in range(5):
        u = (lt * .35 + k * .2) % 1; put(im, spr('icon_barrel.png', .22), a[0] + (b[0] - a[0]) * u, a[1] - 60 + (b[1] - a[1]) * u)
    put(im, badge(JAB, 80), a[0], a[1] - 130); put(im, badge(CRY, 80), b[0], b[1] - 130); label(im, 'جبالون', a[0], a[1] - 190, 26); label(im, 'البلور', b[0], b[1] - 190, 26); chip(im, '500,000 طن نفط كل شهر', W // 2, 90, 36, (255, 215, 90)); return im, 0
def s_energy(lt, d):
    im, v = panel(); items = [('icon_barrel.png', .55, 'نفط'), ('icon_bolt.png', .75, 'كهرباء'), ('icon_wifi.png', .9, 'واي فاي وإنترنت')]
    for k, (n, s, nm) in enumerate(items):
        t0 = d * (.12 + .3 * k); a = ease((lt - t0) / .4)
        if a > 0:
            x = 260 + k * 380; put(im, spr(n, s * (0.6 + .4 * a)), x, 330); label(im, nm, x, 520, 40)
            if k: arrow(im, (x - 260, 330), (x - 120, 330), 54)
    put(im, badge(CRY, 90), W // 2, 110); chip(im, 'دوقية البلور', W // 2, 190, 28); return im, 0
def s_dam(lt, d):
    im, v = view(600, 950, 560); x, y = sc(DAM, v); a = ease(lt / 1.2); put(im, spr('icon_dam_closed.png', .32 * a + .01), x, y - 10 + (1 - a) * -80)
    red = ease((lt - d * .45) / .6); a2, b2 = sc(J, v), sc(C, v)
    if red > 0:
        arrow(im, (a2[0] - 20, a2[1] - 70), (b2[0] + 60, b2[1] - 70), 44); redx(im, (a2[0] + b2[0]) / 2, a2[1] - 70)
        tint(im, v, [CRY], (0, 0, 10), .6 * red); chip(im, 'قطع النفط: ظلام وعزلة', W // 2, 170, 34, (255, 120, 110))
    chip(im, 'بنت البلور سدا على النيل', W // 2, 90, 34); xc, yc = sc(C, v); xj, yj = sc(J, v); put(im, badge(CRY, 80), xc, yc - 130); label(im, 'البلور', xc, yc - 190, 26); put(im, badge(JAB, 80), xj, yj - 130); label(im, 'جبالون', xj, yj - 190, 26); return im, 0
def s_nuke(lt, d):
    p = .55 * ease(lt / d * 1.05); im, v = view(680, 860, 900); put(im, badge(JAB, 80), *sc(J, v)); put(im, badge(CRY, 80), *sc(C, v)); label(im, 'جبالون', sc(J, v)[0], sc(J, v)[1] + 62, 26); label(im, 'البلور', sc(C, v)[0], sc(C, v)[1] + 62, 26); chip(im, 'صاروخ نووي واحد', W // 2, 90, 44, (255, 120, 110)); chip(im, 'صنعوه في 1500 سنة', W // 2, 165, 32)
    draw_nuke(im, v, p, .16); return im, 0
def s_aa(lt, d):
    p = .55 + .30 * (lt / d); im, v = view(600, 930, 520); xs = [(470, 1000), (540, 1005)]
    for (gx, gy) in xs: put(im, spr('icon_aa.png', .2), *sc((gx, gy), v), 'cc')
    for k, ft in enumerate((.5, 1.1, 1.7, 2.3)):
        a = xs[k % 2]; sa = sc((a[0], a[1] - 12), v); tg = sc((560 + 30 * k, 840 + 6 * k), v); u = (lt - ft) / .9
        if 0 <= u <= 1: put(im, spr('missile_small.png', .1, False, 70), sa[0] + (tg[0] - sa[0]) * u, sa[1] + (tg[1] - sa[1]) * u)
        boom(im, lt, ft + .9, tg[0], tg[1], 90)
    put(im, badge(CRY, 70), *sc((450, 940), v)); draw_nuke(im, v, p, .2); chip(im, 'الدفاع الجوي للبلور: فشل', W // 2, 90, 36, (255, 120, 110)); return im, 0
def s_scatter(lt, d):
    im, v = view(1000, 575, 2000); tg = sc((520, 930), v)
    for p, nm, idx in ((RIV, 'الأنهار', I_RIV), (NOR, 'نوريان', I_NOR)):
        s = sc(p, v); arrow(im, (s[0], s[1] + 40), (tg[0] - 20, tg[1] - 30), 48); put(im, badge(idx, 96), s[0], s[1]); label(im, nm, s[0], s[1] + 68, 30)
    u = ease((lt - 1.2) / 2.0)
    for k, a in enumerate((-35, 0, 35)):
        r = 70 * u; x = tg[0] + math.cos(math.radians(a + 20)) * r - 30; y = tg[1] + math.sin(math.radians(a + 20)) * r - 30 * (1 - u); put(im, spr('missile_nuke.png', .05 + .01 * (1 - u), False, 200 + a), x, y)
    chip(im, 'نوريان والأنهار: دفاع جوي ضخم', W // 2, 80, 34); chip(im, 'شتتوا الصاروخ فبقى أضعف', W // 2, 150, 34, (255, 220, 90)); return im, 0
HIT_T = 2.6
def s_hit(lt, d):
    p = .85 + .15 * min(1, lt / HIT_T); im, v = view(500, 950, 380); tint(im, v, [CRY], (200, 230, 255), .35)
    if lt < HIT_T: draw_nuke(im, v, p, .3)
    else:
        x, y = sc(TGT, v); boom(im, lt, HIT_T, x, y, 420, .1); fl = max(0, 1 - (lt - HIT_T) / .6); im.alpha_composite(Image.new('RGBA', (W, H), (255, 255, 255, int(255 * fl))))
    put(im, badge(CRY, 90), 130, 160); label(im, 'دوقية البلور', 130, 235, 28); chip(im, 'منطقة جليدية خالية', W // 2, 90, 40); return im, (10 if HIT_T < lt < HIT_T + .5 else 0)
def s_after(lt, d):
    im, v = view(500, 950, 380); tint(im, v, [CRY], (60, 60, 70), .55); x, y = sc(TGT, v)
    for k in range(4): put(im, spr('tank_explosion7.png', 3.2 + k * .9, False, 0, 'kenney'), x + (k - 1.5) * 70, y - 20 - 12 * math.sin(lt * 2 + k))
    put(im, badge(CRY, 90), 130, 160); label(im, 'دوقية البلور', 130, 235, 28); chip(im, 'دمّر معظم أراضيها', W // 2, 90, 38); chip(im, 'لكنها كلها خالية من الناس', W // 2, 165, 34, (255, 220, 90)); return im, 0
def world_badges(im, v, items):
    for p, nm, idx in items:
        s = sc(p, v); put(im, badge(idx, 96), *s); label(im, nm, s[0], s[1] + 68, 30)
def s_caravans(lt, d):
    im, v = view(1000, 575, 2000); a, b, jj = sc(CAR, v), sc(NOR, v), sc(J, v); u = ease(lt / 1.2)
    ImageDraw.Draw(im).line((a[0], a[1], jj[0], jj[1]), fill=(255, 255, 255, 200), width=6); arrow(im, (a[0] - 10, a[1] + 10), (a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u), 50)
    world_badges(im, v, ((CAR, 'القوافل', I_CAR), (NOR, 'نوريان', I_NOR), (J, 'جبالون', JAB))); chip(im, 'القوافل (حليفة جبالون) تهدد نوريان', W // 2, 80, 34); return im, 0
def s_noryan(lt, d):
    im, v = view(1000, 575, 2000); a, b, jj = sc(CAR, v), sc(NOR, v), sc(J, v); ImageDraw.Draw(im).line((a[0], a[1], jj[0], jj[1]), fill=(255, 255, 255, 200), width=6)
    arrow(im, (a[0] - 10, a[1] + 10), b, 50); redx(im, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); world_badges(im, v, ((CAR, 'القوافل', I_CAR), (NOR, 'نوريان', I_NOR), (J, 'جبالون', JAB)))
    chip(im, 'القوة متقاربة', W // 2, 80, 36); chip(im, 'نوريان: لا ضرب ولا تدخل', W // 2, 150, 34, (255, 220, 90)); return im, 0
def s_factory(lt, d):
    im, v = panel(); put(im, spr('tank2_heavy_jab.png', .5), 330, 450, 'cc'); put(im, badge(JAB, 90), 330, 150); label(im, 'جودة عالية', 330, 620, 36)
    n = int(min(10, lt / d * 12))
    for k in range(n): put(im, spr('tank2_light_cry.png', .27), 780 + (k % 2) * 215, 250 + (k // 2) * 90)
    put(im, badge(CRY, 90), 890, 110); label(im, 'جودة أقل', 890, 640, 36); label(im, '1 : 10', W // 2, 80, 80); return im, 0
def s_march(lt, d):
    u = ease((lt - .3) / (d - 1)); im, v = view(700, 925, 860)
    for gx, gy, s_ in ((716, 905, .3), (742, 930, .26)): put(im, spr('pine_cluster.png', s_), *sc((gx, gy + 14), v), 'cc')
    for k in range(2):
        gx = 880 + 20 * k - 120 * u; put(im, spr('tank2_heavy_jab.png', .36, True), *sc((gx, 937 + 14 * k + 18), v), 'cc')
    for k in range(6):
        gx = 430 + 16 * (k % 3) + 210 * u; put(im, spr('tank2_light_cry.png', .27), *sc((gx, 928 + 11 * (k // 3) + 9 * (k % 3) + 14), v), 'cc')
    put(im, spr('plane_jab.png', .32, True), *sc((900 - 190 * u, 880), v)); put(im, spr('plane_cry.png', .32), *sc((420 + 210 * u, 880), v))
    chip(im, 'التقيا في غابة على حدود النيزك', W // 2, 80, 34); return im, 0
def forest(ltp):
    f, sh = BP.scene_b(ltp); return f, sh
def s_forest(lt, d): return forest(lt / d * 6.4)
BADRO_T = [.2, .9, 1.6]
def s_win(lt, d):
    cut = d * .42
    if lt < cut: return forest(6.4 + lt / cut * 2.6)
    lt2 = lt - cut; im, v = view(790, 930, 700); tint(im, v, [JAB], (60, 110, 230), .55 * ease((lt2 - 1.5) / 2.0), 22)
    for k, t0 in enumerate(BADRO_T):
        a = sc((600, 900 + 24 * k), v); b = sc((820 + 14 * k, 925 + 8 * k), v); u = (lt2 - t0) / .9
        if 0 <= u <= 1: put(im, spr('missile_badrojin.png', .16, False, -4), a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u)
        if lt2 > t0 + .9: put(im, spr('gas_cloud.png', .35 + .2 * ease((lt2 - t0 - .9) / 1.2)), b[0], b[1])
    chip(im, 'ثلاثة صواريخ بدروجين', W // 2, 80, 38, (150, 255, 90)); chip(im, 'احتلت حدود جبالون (مش كلها)', W // 2, 150, 32); return im, 0
def s_fort(lt, d):
    im, v = view(1000, 575, 2000); tg = sc((560, 940), v)
    for p, nm, idx in ((FORT, 'الحصون', I_FORT), (HOT, 'الرياح الحارة', I_HOT), (NIS, 'الجزر الشمالية', I_NIS)):
        s = sc(p, v); arrow(im, (s[0], s[1] + 40), (tg[0] + 10, tg[1] - 40), 40); put(im, badge(idx, 96), *s); label(im, nm, s[0], s[1] + 68, 28)
    chip(im, 'الحصون + الرياح الحارة + الجزر الشمالية', W // 2, 80, 32); chip(im, 'تهدئة الوضع', W // 2, 145, 36, (255, 220, 90)); return im, 0
def s_peace(lt, d):
    im, v = panel((700, 940), 1300); u = ease(lt / .8); put(im, spr('icon_scroll.png', .95 * u + .05), W // 2, 380)
    for k, idx in enumerate((I_FORT, I_HOT, I_NIS)): put(im, badge(idx, 80), 420 + k * 220, 90)
    put(im, badge(JAB, 110), 220, 400); put(im, badge(CRY, 110), 1060, 400); chip(im, 'معاهدة سلام', W // 2, 210, 40, (60, 40, 20)) if False else None
    chip(im, 'معاهدة سلام', W // 2, 600, 42, (255, 220, 90)); chip(im, 'استقرار لأول مرة.. لفترة', W // 2, 665, 28); return im, 0
def s_t1(lt, d):
    im, v = panel((700, 940), 1300); op = lt > d * .4; put(im, spr('icon_dam_open.png' if op else 'icon_dam_closed.png', 1.35), W // 2, 380); put(im, badge(CRY, 100), 200, 150)
    chip(im, '1. البلور تفتح سد النيل', W // 2, 620, 40, (255, 220, 90)); return im, 0
def s_t2(lt, d):
    im, v = panel((700, 940), 1300); put(im, spr('icon_barrel.png', .75), 280, 360); label(im, '500,000', 280, 540, 46)
    arrow(im, (420, 360), (640, 360), 60); n = int(min(3, 1 + lt / d * 4))
    for k in range(n): put(im, spr('icon_barrel.png', .75), 760 + k * 150, 360)
    label(im, '1,500,000', 910, 540, 46); label(im, 'طن كل شهر', W // 2, 610, 34); chip(im, '2. النفط 3 أضعاف', W // 2, 90, 40, (255, 220, 90)); return im, 0
def s_t3(lt, d):
    im, v = view(700, 940, 760); tint(im, v, [JAB], (60, 110, 230), .6 * ease(lt / d * 1.3))
    a, b = sc(J, v), sc(C, v); arrow(im, (a[0] - 40, a[1] - 90), (b[0] + 60, b[1] - 90), 50); put(im, badge(JAB, 90), a[0], a[1] - 160); put(im, badge(CRY, 90), b[0], b[1] - 160)
    label(im, 'جبالون', a[0], a[1] - 220, 26); label(im, 'البلور', b[0], b[1] - 220, 26); chip(im, '3. معظم أراضي جبالون للبلور', W // 2, 90, 38, (255, 220, 90)); return im, 0
def s_end(lt, d):
    im, v = panel((700, 940), 1300); chip(im, 'هل ستدوم هذه المعاهدة؟', W // 2, 300, 58, (255, 220, 90)); chip(im, 'اكتبوا رأيكم في التعليقات', W // 2, 400, 40); return im, 0

def s_support(lt, d):
    im, v = panel((700, 940), 1300); u = ease(lt / .6); put(im, spr('star_white.png', .9, False, 0, 'kenney_icons'), W // 2, 300); redx(im, W // 2, 300, 95) if False else None
    chip(im, 'الفيديو اللي قبل ده: دعم قليل', W // 2, 520, 44, (255, 160, 140)); return im, 0
def s_contest(lt, d):
    im, v = panel((700, 940), 1300); put(im, spr('trophy_white.png', 1.1 + .05 * math.sin(lt * 4), False, 0, 'kenney_icons'), W // 2, 250)
    chip(im, 'مسابقة', W // 2, 440, 56, (255, 220, 90)); a = int(min(3, lt / d * 4.5))
    for k, nm in enumerate(('لايكات', 'اشتراكات', 'تعليقات')):
        if k < a: chip(im, nm, 300 + k * 340, 540, 40)
    if lt > d * .7: chip(im, 'أكتر دولة: الأفضلية دايمًا', W // 2, 625, 40, (255, 220, 90))
    return im, 0
def s_pick(lt, d):
    im, v = panel((700, 940), 1300); put(im, spr('trophy_white.png', .9, False, 0, 'kenney_icons'), W // 2, 220); chip(im, 'نختار من التعليقات واحد من الدولة دي', W // 2, 400, 40)
    chip(im, 'يعمل دولة في عالمنا', W // 2, 480, 48, (255, 220, 90)); chip(im, 'تابعونا في الفيديو القادم', W // 2, 600, 34); return im, 0
SCENES = [s_title, s_well, s_water, s_river, s_desert, s_oil, s_energy, s_dam, s_nuke, s_aa, s_scatter, s_hit, s_after, s_caravans, s_noryan, s_factory, s_march, s_forest, s_win, s_fort, s_peace, s_t1, s_t2, s_t3, s_end, s_support, s_contest, s_pick]
def subtitle(im, text):
    f = ImageFont.truetype(FONT, 30, layout_engine=ImageFont.Layout.RAQM); f.set_variation_by_name('Bold'); words = text.split(); rows = []; cur = ''
    for wd in words:
        tt = (cur + ' ' + wd).strip()
        if f.getlength(tt) > 1100 and cur: rows.append(cur); cur = wd
        else: cur = tt
    rows.append(cur); d = ImageDraw.Draw(im, 'RGBA'); h = 44 * len(rows) + 14; y = H - 20 - h
    d.rounded_rectangle((60, y, W - 60, H - 20), radius=14, fill=(0, 0, 0, 175))
    for k, r in enumerate(rows): d.text((W // 2, y + 28 + k * 44), r, font=f, fill=(255, 255, 255), anchor='mm')
def frame(n):
    t = n / FPS
    if t < T0: i = 0; lt = 0
    else: i = max(k for k in range(len(START)) if t >= START[k] - 1e-6); lt = t - START[i]
    im, sh = SCENES[i](lt, SCD[i])
    if sh: im = im.transform(im.size, Image.AFFINE, (1, 0, np.random.randint(-sh, sh + 1), 0, 1, np.random.randint(-sh, sh + 1)))
    if t >= T0 and lt < DUR[i] + .15: subtitle(im, LINES[i])
    arr = np.asarray(im.convert('RGB')).copy()
    if t < .4: arr = (arr * (t / .4)).astype(np.uint8)
    if t > MAIN - .5: arr = (arr * max(0, (MAIN - t) / .5)).astype(np.uint8)
    return arr.tobytes()
# ---------------------------------------------------------------- audio
SR = 24000
def mix_audio(path):
    a = np.zeros(int((MAIN + 1) * SR), np.float32); rg = np.random.default_rng(3)
    def add(t0, x):
        s0 = int(t0 * SR)
        if s0 < 0 or s0 >= len(a): return
        e = min(len(a), s0 + len(x)); a[s0:e] += x[:e - s0]
    def noise(dur, decay, f=None, vol=.3):
        n = int(dur * SR); z = rg.standard_normal(n) * np.exp(-np.arange(n) / (n * decay))
        if f: z = z * .5 + np.sin(2 * np.pi * f * np.arange(n) / SR) * np.exp(-np.arange(n) / (n * decay)) * .8
        return (z * vol).astype(np.float32)
    def whoosh(t0, dur, vol=.25):
        n = int(dur * SR); env = np.sin(np.linspace(0, math.pi, n)) ** 1.5; add(t0, (rg.standard_normal(n) * env * vol).astype(np.float32))
    for i in range(len(LINES)):
        with wave.open(f'{WD}/v_{i:02d}.wav') as w: x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
        add(START[i], x * 1.0)
    whoosh(START[8] + .3, 1.8, .3)
    for ft in (.5, 1.1, 1.7, 2.3): add(START[9] + ft, noise(.3, .3, 160, .25)); add(START[9] + ft + .9, noise(.4, .3, 70, .3))
    for ft in (1.5, 2.0, 2.5): add(START[10] + ft, noise(.35, .3, 90, .28))
    add(START[11] + HIT_T, noise(1.6, .35, 45, .85)); add(START[12] + .2, noise(1.2, .5, 60, .3))
    D17, D18 = SCD[17], SCD[18]
    def ft_abs(lp): return START[17] + lp * D17 / 6.4 if lp < 6.4 else START[18] + (lp - 6.4) / 2.6 * (D18 * .42)
    for tt, kind in BP.EVENTS:
        if kind == 'f': add(ft_abs(tt), noise(.16, .3, 110, .2))
        elif kind == 'k': add(ft_abs(tt), noise(.55, .3, 55, .35))
        else: add(ft_abs(tt), noise(.9, .3, 45, .6))
    for k, t0 in enumerate(BADRO_T): whoosh(START[18] + D18 * .42 + t0, .9, .18); add(START[18] + D18 * .42 + t0 + .9, noise(1.0, .4, 50, .4))
    add(START[21] + D17 * 0 + SCD[21] * .4, noise(1.5, .6, 40, .5))
    a = np.clip(a, -1, 1)
    with wave.open(path, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a * 32767).astype(np.int16).tobytes())
if __name__ == '__main__':
    out = sys.argv[1]
    if len(sys.argv) > 2 and sys.argv[2] == 'frame':
        Image.frombytes('RGB', (W, H), frame(int(float(sys.argv[3]) * FPS))).save(out); sys.exit()
    wav = out.replace('.mp4', '.wav'); mix_audio(wav); NF = int(MAIN * FPS); print('frames', NF, 'main', round(MAIN, 1), flush=True)
    p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', wav, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', out], stdin=subprocess.PIPE)
    with Pool(4) as pool:
        for j, b in enumerate(pool.imap(frame, range(NF), chunksize=12)):
            p.stdin.write(b)
            if j % 480 == 0: print(j, flush=True)
    p.stdin.close(); p.wait(); print('done', out)
