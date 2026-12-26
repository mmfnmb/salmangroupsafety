# Episode 5: "أخبار عالمنا" (news after the peace treaty). Same pipeline as the Nile war video; positions come from canon.py only.
import numpy as np, math, subprocess, sys, os, wave
from PIL import Image, ImageDraw
from multiprocessing import Pool
import war_video as V
from war_video import canon, view, sc, tint, chip, label, badge, arrow, redx, put, spr, panel, boom, ease, font, W, H, FPS
canon.verify()
SC = V.SC; WD = SC + '/ep5'
LINES = [l.rstrip('\n').split('|', 1)[1] for l in open(WD + '/lines.txt', encoding='utf-8') if l.strip()]
def wdur(p):
    with wave.open(p) as w: return w.getnframes() / w.getframerate()
DUR = [wdur(f'{WD}/v_{i:02d}.wav') for i in range(len(LINES))]; GAP = .5; T0 = 1.2
START = []; t = T0
for d in DUR: START.append(t); t += d + GAP
MAIN = t + 1.0; SCD = [d + GAP for d in DUR]
P = canon.pos; IX = canon.idx; GN = canon.GN
JAB, NOR, BARQ, TAJ, NAKH, GOLD, MET, CRY = (IX(n) for n in ('مملكة جبالون', 'جمهورية نوريان', 'اتحاد البرق', 'إمبراطورية تاجور', 'سلطنة نخيلة', 'إمبراطورية الذهب', 'إمبراطورية النيزك', 'دوقية البلور'))
ys, xs = np.nonzero(GN == JAB); k = ys.argmin(); JN = (float(xs[k]), float(ys[k]))      # north tip of Jabalon
BR_END = (JN[0], JN[1] - 94)                                                          # 1,000,000 m is about 94 grid px on this map's scale
ICE = [IX(n) for n in canon.NAMES if canon.CONT.get(n) == 'الجليد']
ZP = canon.pos('مملكة زهران', 'before')
def bridge(im, v, prog, width=14):
    a = sc(JN, v); b = sc((JN[0] + (BR_END[0] - JN[0]) * prog, JN[1] + (BR_END[1] - JN[1]) * prog), v); d = ImageDraw.Draw(im)
    d.line((a[0], a[1], b[0], b[1]), fill=(20, 20, 25, 255), width=width + 8); d.line((a[0], a[1], b[0], b[1]), fill=(190, 190, 200, 255), width=width)
    n = int(math.hypot(b[0] - a[0], b[1] - a[1]) / 26)
    for i in range(1, n + 1): x, y = a[0] + (b[0] - a[0]) * i / max(1, n), a[1] + (b[1] - a[1]) * i / max(1, n); d.ellipse((x - 5, y - 5, x + 5, y + 5), fill=(255, 215, 90, 255), outline=(20, 20, 25, 255), width=2)
    return b
def s_title(lt, d):
    u = ease(lt / d); im, v = view(1000, 575, 2000 - 900 * u * .5); chip(im, 'أخبار عالمنا', W // 2, 260, 120, (255, 215, 90)); chip(im, 'الحلقة 5', W // 2, 400, 70); return im, 0
def s_expand(lt, d):
    im, v = view(840, 900, 760); tint(im, v, [JAB], (255, 215, 90), .35 + .1 * math.sin(lt * 4)); a = sc(P('مملكة جبالون'), v)
    for ang in (0, 90, 180, 270):
        r = 90 + 25 * math.sin(lt * 4); arrow(im, (a[0] + math.cos(math.radians(ang)) * 70, a[1] + math.sin(math.radians(ang)) * 70), (a[0] + math.cos(math.radians(ang)) * (70 + r), a[1] + math.sin(math.radians(ang)) * (70 + r)), 40)
    put(im, badge(JAB, 100), a[0], a[1]); chip(im, 'جبالون تتوسع', W // 2, 80, 48, (255, 215, 90)); return im, 0
def s_bridge(lt, d):
    im, v = view(JN[0], JN[1] - 50, 520); e = bridge(im, v, ease(lt / (d * .9))); put(im, badge(JAB, 80), *sc((JN[0] - 90, JN[1] + 70), v))
    chip(im, 'الجسر اللانهائي', W // 2, 80, 56, (255, 215, 90)); chip(im, 'جسر ضخم في المحيط', W // 2, 160, 34); return im, 0
def s_century(lt, d):
    im, v = view(JN[0], JN[1] - 50, 520); bridge(im, v, 1.0); u = ease(lt / d); d_ = ImageDraw.Draw(im)
    d_.rounded_rectangle((300, 560, 980, 600), radius=20, fill=(20, 24, 40, 230)); d_.rounded_rectangle((304, 564, 304 + 672 * u, 596), radius=16, fill=(255, 215, 90, 255))
    chip(im, 'يُبنى على مدار 100 سنة', W // 2, 80, 48, (255, 215, 90)); chip(im, 'طوله: 1,000,000 متر', W // 2, 160, 40); return im, 0
def s_cities(lt, d):
    im, v = view(JN[0], JN[1] - 50, 520); e = bridge(im, v, 1.0); n = int(min(4, 1 + lt / d * 5))
    for k in range(n): put(im, spr('home_white.png', .5, False, 0, 'kenney_icons'), e[0] + (k - 1.5) * 70, e[1] - 50 - 6 * math.sin(lt * 3 + k))
    chip(im, 'مدن جديدة للحكومة', W // 2, 80, 48, (255, 215, 90)); return im, 0
def s_speed(lt, d):
    im, v = panel(); u = ease(lt / d); x = -200 + 1700 * u
    for k in range(8): ImageDraw.Draw(im).line((x - 260 - k * 40, 300 + k * 14, x - 60 - k * 40, 300 + k * 14), fill=(255, 255, 255, 190), width=5)
    put(im, spr('plane_jab.png', .9), x, 330); chip(im, 'مركبات بسرعة الصوت', W // 2, 100, 50, (255, 215, 90)); put(im, badge(JAB, 90), 120, 130); return im, 0
def s_energy(lt, d):
    im, v = panel(); put(im, spr('icon_barrel.png', .8), 330, 360); arrow(im, (470, 360), (770, 360), 60); put(im, spr('icon_bolt.png', .9), 900, 360)
    label(im, 'النفط', 330, 540, 44); label(im, 'طاقة', 900, 540, 44); chip(im, 'النفط يكفي لكل هذه الطاقة', W // 2, 100, 44, (255, 215, 90)); return im, 0
def s_ship(lt, d):
    im, v = view(1000, 575, 2000); a, b = sc(P('مملكة جبالون'), v), sc(P('جمهورية نوريان'), v); u = ease((lt - .3) / (d - .8)); arrow(im, (a[0], a[1] - 50), (b[0], b[1] + 60), 50)
    for k in range(3): uu = max(0, min(1, u - k * .04)); put(im, spr('tank2_heavy_jab.png', .2, False), a[0] + (b[0] - a[0]) * uu + 30 * k, a[1] - 50 + (b[1] + 60 - a[1] + 50) * uu)
    put(im, badge(JAB, 96), *a); put(im, badge(NOR, 96), *b); label(im, 'جبالون', a[0], a[1] + 68, 30); label(im, 'نوريان', b[0], b[1] + 68, 30); chip(im, 'جنود جبالون عبر البحر', W // 2, 80, 44, (255, 220, 90)); return im, 0
def s_border(lt, d):
    im, v = view(766, 400, 520); tint(im, v, [NOR], (255, 80, 80), .3); tint(im, v, [NOR], (255, 40, 40), .55 * (.5 + .5 * math.sin(lt * 4)), 12); x, y = sc((766, 470), v)
    for k in range(4): put(im, spr('tank2_heavy_jab.png', .24 + 0 * k, True), x - 270 + k * 170, y + 70 + 12 * math.sin(lt * 3 + k))
    put(im, badge(NOR, 90), *sc(P('جمهورية نوريان'), v)); chip(im, 'احتلال جزء من حدود نوريان', W // 2, 80, 44, (255, 220, 90)); return im, 0
def s_oil_in(lt, d):
    im, v = panel(); a, b = (300, 360), (980, 360); put(im, badge(NOR, 120), *a); put(im, badge(JAB, 120), *b); label(im, 'نوريان', a[0], 460, 34); label(im, 'جبالون', b[0], 460, 34); arrow(im, (a[0] + 90, 360), (b[0] - 90, 360), 54)
    for k in range(4): u = (lt * .3 + k * .25) % 1; put(im, spr('icon_barrel.png', .3), a[0] + 90 + (b[0] - a[0] - 180) * u, 360)
    if lt > d * .5: redx(im, 640, 360, 70)
    chip(im, 'زيت: 5 مليون طن كل سنة (وقفت)', W // 2, 100, 40, (255, 215, 90)); return im, 0
def s_oil_out(lt, d):
    im, v = panel(); a, b = (300, 360), (980, 360); put(im, badge(NOR, 120), *a); put(im, badge(JAB, 120), *b); label(im, 'نوريان', a[0], 460, 34); label(im, 'جبالون', b[0], 460, 34); arrow(im, (b[0] - 90, 360), (a[0] + 90, 360), 54)
    for k in range(4): u = (lt * .3 + k * .25) % 1; put(im, spr('icon_barrel.png', .3), b[0] - 90 - (b[0] - a[0] - 180) * u, 360)
    chip(im, 'نفط: 6 مليون طن كل سنة (مستمر)', W // 2, 100, 40, (255, 215, 90)); return im, 0
def s_ice(lt, d):
    im, v = view(1000, 575, 2000); tint(im, v, ICE, (255, 80, 80), .5); a, b = sc(P('مملكة جبالون'), v), sc((930, 80), v); u = ease(lt / d); arrow(im, (a[0], a[1] - 60), (a[0] + (b[0] - a[0]) * u, a[1] - 60 + (b[1] + 40 - a[1] + 60) * u), 50)
    put(im, badge(JAB, 96), *a); chip(im, 'قارة الجليد: دول ضعيفة وصغيرة', W // 2, 650, 40, (255, 220, 90)); return im, 0
def s_ocean(lt, d):
    im, v = view(840, 900, 760); e = bridge(im, v, 1.0); u = ease(lt / d); ov = Image.new('RGBA', im.size, (0, 0, 0, 0)); dd = ImageDraw.Draw(ov)
    for gx, gy, r in ((JN[0] - 60, JN[1] - 40, 55), (JN[0] + 80, JN[1] - 20, 45), (JN[0], JN[1] - 100, 50)):
        x, y = sc((gx, gy), v); rr = r * 1.4 * u; dd.ellipse((x - rr, y - rr, x + rr, y + rr), fill=(255, 215, 90, 140), outline=(255, 255, 255, 255), width=4)
    im.alpha_composite(ov); put(im, badge(JAB, 90), *sc(P('مملكة جبالون'), v)); chip(im, 'توسع في المحيط', W // 2, 80, 48, (255, 215, 90)); return im, 0
def s_gold(lt, d):
    im, v = view(880, 925, 640); a, b = sc(P('إمبراطورية الذهب'), v), sc(P('إمبراطورية النيزك'), v); put(im, badge(GOLD, 100), a[0], a[1] - 60); put(im, badge(MET, 100), b[0], b[1] - 60)
    ImageDraw.Draw(im).line((a[0], a[1] - 60, b[0], b[1] - 60), fill=(255, 40, 30, 255 if int(lt * 5) % 2 == 0 else 120), width=10); label(im, 'الذهب', a[0], a[1] + 10, 34); label(im, 'النيزك', b[0], b[1] + 10, 34); chip(im, 'الخلاف مستمر', W // 2, 80, 48, (255, 120, 110)); return im, 0
def s_rumor(lt, d):
    im, v = view(880, 925, 640); a, b = sc(P('إمبراطورية الذهب'), v), sc(P('إمبراطورية النيزك'), v); put(im, badge(GOLD, 100), a[0], a[1] - 60); put(im, badge(MET, 100), b[0], b[1] - 60)
    u = ease(lt / d); arrow(im, (a[0] - 60, a[1] + 40), (a[0] - 60 + (b[0] - a[0] + 50) * u, a[1] + 40 + (b[1] - a[1]) * u * .1), 46); label(im, '؟', (a[0] + b[0]) / 2, a[1] - 90, 110); chip(im, 'إشاعة: الذهب تخطط لاحتلال النيزك', W // 2, 80, 40, (255, 220, 90)); return im, 0
def s_name(lt, d):
    im, v = panel(); put(im, badge(MET, 160), W // 2, 260); chip(im, 'النيزك', W // 2, 400, 54); chip(im, 'الاسم الجديد: لم يتغير حتى الآن', W // 2, 500, 40, (255, 220, 90)); return im, 0
def s_tribes(lt, d):
    im, v = view(ZP[0] - 60, ZP[1] + 10, 340); tint(im, v, [IX('مملكة زهران')], (255, 255, 255), .0)
    for k in range(5):
        x, y = sc((ZP[0] - 20 + 20 * math.cos(k * 1.26), ZP[1] + 20 * math.sin(k * 1.26)), v); boom(im, lt, .3 + k * .55, x, y, 90, .09)
    x, y = sc(ZP, v); put(im, badge(IX('مملكة زهران'), 70), x, y); label(im, 'زهران', x, y + 52, 26); chip(im, 'قبائل الماريثون تضرب حدود زهران', W // 2, 80, 40, (255, 220, 90)); return im, 0
def s_mount(lt, d):
    im, v = view(ZP[0] - 60, ZP[1] + 10, 340); x, y = sc(ZP, v); dd = ImageDraw.Draw(im)
    for k in range(9):
        a = k / 9 * 6.283; mx, my = x + 190 * math.cos(a), y + 150 * math.sin(a); dd.polygon([(mx - 34, my + 26), (mx + 34, my + 26), (mx, my - 38)], fill=(120, 120, 130, 255), outline=(20, 20, 25, 255)); dd.polygon([(mx - 9, my - 14), (mx + 9, my - 14), (mx, my - 38)], fill=(255, 255, 255, 255))
    put(im, badge(IX('مملكة زهران'), 70), x, y); chip(im, 'الحدود زي الجبال الكبيرة', W // 2, 80, 44, (255, 220, 90)); chip(im, 'ومحدش عارف يوقف القتال', W // 2, 150, 34); return im, 0
def s_tajour(lt, d):
    im, v = view(900, 330, 800); t = sc(P('إمبراطورية تاجور'), v); dd = ImageDraw.Draw(im)
    for n in ('جمهورية نوريان', 'اتحاد البرق'):
        b = sc(P(n), v)
        for k in range(5): u = (lt * .4 + k * .2) % 1; dd.ellipse((t[0] + (b[0] - t[0]) * u - 8, t[1] + (b[1] - t[1]) * u - 8, t[0] + (b[0] - t[0]) * u + 8, t[1] + (b[1] - t[1]) * u + 8), fill=(120, 200, 255, 255), outline=(20, 60, 160, 255), width=3)
        dd.line((t[0], t[1], b[0], b[1]), fill=(90, 170, 255, 200), width=7)
    for n, nm in (('إمبراطورية تاجور', 'تاجور'), ('جمهورية نوريان', 'نوريان'), ('اتحاد البرق', 'اتحاد البرق'), ('سلطنة نخيلة', 'نخيلة')): p = sc(P(n), v); put(im, badge(IX(n), 90), *p); label(im, nm, p[0], p[1] + 62, 28)
    chip(im, 'تاجور تفتح 3 مجاري مائية جديدة', W // 2, 80, 42, (255, 220, 90)); return im, 0
def s_threat(lt, d):
    im, v = view(900, 330, 800); t = sc(P('إمبراطورية تاجور'), v)
    for n in ('جمهورية نوريان', 'اتحاد البرق'): b = sc(P(n), v); arrow(im, (b[0] + 30, b[1] - 40), (t[0] - 50, t[1] - 40), 40); put(im, spr('missile_small.png', .12, False, -10), (b[0] + t[0]) / 2, (b[1] + t[1]) / 2 - 70)
    for n, nm in (('إمبراطورية تاجور', 'تاجور'), ('جمهورية نوريان', 'نوريان'), ('اتحاد البرق', 'اتحاد البرق'), ('سلطنة نخيلة', 'نخيلة')): p = sc(P(n), v); put(im, badge(IX(n), 90), *p); label(im, nm, p[0], p[1] + 62, 28)
    chip(im, 'قطعتي الماء عن نخيلة: حرب وصواريخ', W // 2, 80, 40, (255, 120, 110)); return im, 0
def s_industry(lt, d):
    im, v = view(900, 330, 800); nk = sc(P('سلطنة نخيلة'), v)
    for n in ('جمهورية نوريان', 'اتحاد البرق'):
        b = sc(P(n), v); arrow(im, (nk[0] - 20, nk[1] + 40), (b[0] + 30, b[1] - 40), 40); u = (lt * .3) % 1; put(im, spr('gear_white.png', .35, False, lt * 90, 'kenney_icons'), nk[0] + (b[0] - nk[0]) * u, nk[1] + (b[1] - nk[1]) * u)
    for n, nm in (('إمبراطورية تاجور', 'تاجور'), ('جمهورية نوريان', 'نوريان'), ('اتحاد البرق', 'اتحاد البرق'), ('سلطنة نخيلة', 'نخيلة')): p = sc(P(n), v); put(im, badge(IX(n), 90), *p); label(im, nm, p[0], p[1] + 62, 28)
    chip(im, 'نخيلة تصدّر لهم صناعات كل سنة', W // 2, 80, 42, (255, 220, 90)); return im, 0
RANK = ['إمبراطورية الذهب', 'إمبراطورية الليل', 'إمبراطورية النيزك', 'مملكة الجليد الأبدي', 'اتحاد الحديد', 'إمبراطورية تاجور', 'دوقية البلور', 'إمبراطورية التنين', 'مملكة الغابة الخضرا', 'جزر الأمواج العالية']
def board(lt, d, show, hl=None):
    im, v = panel(); chip(im, 'أقوى 10 دول', W // 2, 50, 44, (255, 215, 90)); dd = ImageDraw.Draw(im, 'RGBA')
    for k, n in enumerate(RANK):
        if k >= show: break
        y = 120 + k * 56; col = (255, 215, 90, 70) if k == hl else (20, 24, 40, 200); dd.rounded_rectangle((300, y - 24, 980, y + 24), radius=14, fill=col, outline=(255, 215, 90, 255) if k == hl else None, width=4)
        dd.text((950, y), str(k + 1), font=font(34), fill=(255, 215, 90), anchor='mm'); put(im, badge(IX(n), 40), 890, y); dd.text((850, y), n, font=font(30), fill=(255, 255, 255), anchor='rm')
    return im, 0
def s_rank1(lt, d): return board(lt, d, int(min(10, 1 + lt / d * 11)), None)
def s_rank2(lt, d): return board(lt, d, 10, 6 if lt > .3 else None)
def s_remision(lt, d):
    im, v = panel(); label(im, 'سائل الريميسون', W // 2, 250, 64); label(im, '؟', W // 2, 400, 160); chip(im, 'لا يملكه أحد حاليا', W // 2, 560, 48, (255, 220, 90)); return im, 0
def s_zamtha(lt, d):
    im, v = panel(); label(im, 'سائل الزمثة', W // 2, 230, 64); chip(im, '2 جرام؟', W // 2, 380, 90, (255, 220, 90)); chip(im, 'إشاعة.. ولا أحد يعرف إن كانت صحيحة', W // 2, 540, 40); return im, 0
def s_cloud(lt, d):
    im, v = panel(); put(im, badge(IX('جمهورية السحاب'), 190), W // 2, 250); chip(im, 'قريبا', W // 2, 430, 54, (255, 220, 90)); chip(im, 'جمهورية السحاب قبل أن تُدمّر', W // 2, 520, 44); return im, 0
def s_contest(lt, d):
    im, v = panel(); put(im, spr('trophy_white.png', 1.2 + .05 * math.sin(lt * 4), False, 0, 'kenney_icons'), W // 2, 230); chip(im, 'المسابقة', W // 2, 420, 56, (255, 220, 90))
    for k, nm in enumerate(('لايكات', 'اشتراكات', 'تعليقات')): chip(im, nm, 330 + k * 310, 520, 40)
    chip(im, 'أكتر دولة: الأفضلية دايمًا', W // 2, 615, 40, (255, 220, 90)); return im, 0
SCENES = [s_title, s_expand, s_bridge, s_century, s_cities, s_speed, s_energy, s_ship, s_border, s_oil_in, s_oil_out, s_ice, s_ocean, s_gold, s_rumor, s_name, s_tribes, s_mount, s_tajour, s_threat, s_industry, s_rank1, s_rank2, s_remision, s_zamtha, s_cloud, s_contest]
assert len(SCENES) == len(LINES), (len(SCENES), len(LINES))
def frame(n):
    t = n / FPS
    if t < T0: i = 0; lt = 0
    else: i = max(k for k in range(len(START)) if t >= START[k] - 1e-6); lt = t - START[i]
    im, sh = SCENES[i](lt, SCD[i])
    if t >= T0 and lt < DUR[i] + .15: V.subtitle(im, LINES[i])
    arr = np.asarray(im.convert('RGB')).copy()
    if t < .4: arr = (arr * (t / .4)).astype(np.uint8)
    if t > MAIN - .5: arr = (arr * max(0, (MAIN - t) / .5)).astype(np.uint8)
    return arr.tobytes()
def mix(path):
    SR = 24000; a = np.zeros(int((MAIN + 1) * SR), np.float32); rg = np.random.default_rng(5)
    def add(t0, x):
        s0 = int(t0 * SR)
        if 0 <= s0 < len(a): e = min(len(a), s0 + len(x)); a[s0:e] += x[:e - s0]
    def noise(dur, decay, f=None, vol=.3):
        n = int(dur * SR); z = rg.standard_normal(n) * np.exp(-np.arange(n) / (n * decay))
        if f: z = z * .5 + np.sin(2 * np.pi * f * np.arange(n) / SR) * np.exp(-np.arange(n) / (n * decay)) * .8
        return (z * vol).astype(np.float32)
    for i in range(len(LINES)):
        with wave.open(f'{WD}/v_{i:02d}.wav') as w: x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
        add(START[i], x)
    n = int(1.5 * SR); env = np.sin(np.linspace(0, math.pi, n)) ** 1.5; add(START[7] + .3, (rg.standard_normal(n) * env * .25).astype(np.float32)); add(START[5] + .6, (rg.standard_normal(n) * env * .22).astype(np.float32))
    for k in range(5): add(START[16] + .3 + k * .55, noise(.5, .3, 55, .4))
    for k in range(10): add(START[21] + k * SCD[21] / 11, noise(.1, .4, 880, .12))
    a = np.clip(a, -1, 1)
    with wave.open(path, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a * 32767).astype(np.int16).tobytes())
if __name__ == '__main__':
    out = sys.argv[1]
    if len(sys.argv) > 2 and sys.argv[2] == 'frame': Image.frombytes('RGB', (W, H), frame(int(float(sys.argv[3]) * FPS))).save(out); sys.exit()
    wav = out.replace('.mp4', '.wav'); mix(wav); NF = int(MAIN * FPS); print('frames', NF, round(MAIN, 1), flush=True)
    p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', wav, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', out], stdin=subprocess.PIPE)
    with Pool(4) as pool:
        for j, b in enumerate(pool.imap(frame, range(NF), chunksize=12)):
            p.stdin.write(b)
            if j % 480 == 0: print(j, flush=True)
    p.stdin.close(); p.wait(); print('done', out)
