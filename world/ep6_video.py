# Episode 6: the sound-speed train, the atom, and the 100-year rocket. Positions come from canon.py only.
import numpy as np, math, subprocess, sys, os, json, wave, random
from PIL import Image, ImageDraw
from multiprocessing import Pool
import war_video as V
from war_video import canon, view, sc, chip, label, badge, arrow, redx, put, spr, panel, boom, ease, font, W, H, FPS
canon.verify()
WD = V.SC + '/ep6'
LINES = [l.rstrip('\n').split('|', 1)[1] for l in open(WD + '/lines.txt', encoding='utf-8') if l.strip()]
SEC = json.load(open(WD + '/sections.json'))
def wdur(p):
    with wave.open(p) as w: return w.getnframes() / w.getframerate()
DUR = [wdur(f'{WD}/v_{i:02d}.wav') if os.path.exists(f'{WD}/v_{i:02d}.wav') else len(LINES[i]) * .06 for i in range(len(LINES))]; GAP = .7; T0 = 1.2
START = []; t = T0
for d in DUR: START.append(t); t += d + GAP
MAIN = t + 1.0; SCD = [d + GAP for d in DUR]
KIDX = []; cnt = {}
for s in SEC: KIDX.append(cnt.get(s, 0)); cnt[s] = cnt.get(s, 0) + 1
IX = canon.idx; P = canon.pos; GN = canon.GN
JAB = IX('مملكة جبالون'); ys, xs = np.nonzero(GN == JAB); JN = (float(xs[ys.argmin()]), float(ys.min()))
GOLD = (255, 215, 90); RED = (255, 110, 100); BLUE = (120, 190, 255)
CAP = {
 'intro': ['أخبار عالمنا: الحلقة 6', 'سرعة الصوت', 'القطار والذرة والصاروخ'],
 'sound': ['ما هو الصوت؟', '343 م/ث = 1,235 كم/س', 'الصوت في الهواء والماء والحديد', 'الجسر: 1,000,000 متر', 'سرعة الصوت: 49 دقيقة', 'محاولات غير مضمونة'],
 'a1': ['المحاولة 1: عجلات', 'احتكاك العجلات والقضبان', 'القضبان تتشوه', 'الاهتزاز يزيد', 'فشلت: خرج من القضبان'],
 'a2': ['المحاولة 2: محرك نفاث', 'كيف يعمل النفاث', 'اقترب من سرعة الصوت', 'الهواء يتراكم: دوي صوتي', 'مثل الرعد', 'فشلت: الزجاج تكسر'],
 'a3': ['المحاولة 3: مغناطيس وأنبوب مفرغ', 'القطار يطفو فوق القضبان', 'المغناطيس يدفع: ارتفاع سنتيمترات', 'ملفات كهربائية تتبدل بسرعة', 'مضخات تسحب الهواء', 'أبواب محكمة والمضخات تعمل', 'الهواء عدو السرعة', 'الكهرباء من نفط جبالون', 'نجحت لكن لم تصل', 'أسرع قطار مغناطيسي حقيقي: 600 كم/س'],
 'atom': ['الانشطار النووي: أولا الذرة', 'كل شيء مصنوع من ذرات', 'مئات الآلاف من الذرات = سمك شعرة', 'النواة والإلكترونات', 'النواة أصغر 100,000 مرة', 'بروتونات ونيوترونات', 'القوة النووية أقوى من التنافر', 'طاقة ضخمة داخل النواة', '1896', 'هنري بيكريل', 'لوح التصوير اسودّ', '1898: ماري وبيير كوري', 'النشاط الإشعاعي', '1911: رذرفورد', 'تجربة صفيحة الذهب', '1932: تشادويك', 'النيوترون بلا شحنة', '1934: فيرمي', 'عناصر جديدة؟', '1938: هان وشتراسمان', 'ليزه مايتنر', 'الانشطار', 'نيوترون يدخل النواة', 'نواة كبيرة وهشّة', 'E = mc²', 'التفاعل المتسلسل', 'تضاعف سريع', '1933: سيلارد', 'يورانيوم 235', '1942: أول مفاعل', 'قضبان التحكم', 'تحكم = طاقة، بلا تحكم = انفجار'],
 'a4': ['المحاولة 4: دفع نووي', 'انفجارات صغيرة وراء القطار', 'الصفيحة تدفع القطار', 'مشروع أوريون (على الورق)', 'لا يحتاج هواء', 'وصل لسرعة الصوت على الجسر', 'الإشعاع والحرارة'],
 'imp': ['التحسينات', '1 التبريد', '2 فرامل مغناطيسية', '3 تحكم بالكمبيوتر', '4 مغناطيسات فائقة', '5 مدفع إطلاق', '6 مروحة ضاغطة', '7 ألياف الكربون', '8 أنبوب مقسّم'],
 'pct': ['ما احتمال النجاح؟', '40%', '60% ثم 85%', 'تقديرات وليست أرقاما علمية', 'سرعة الضوء؟', 'سرعة الضوء مستحيلة'],
 'rocket': ['صاروخ للفضاء', 'الهيكل: معادن ونفط في بعضه', 'المحرك', 'المفاعل', 'الدرع', 'درع أسمك = إشعاع أقل', 'الكبسولات'],
 'crew': ['ثلاثة رواد', 'الأقوى مناعة وصحة', 'الباب يُغلق'],
 'life': ['100 سنة', 'تجميد عميق', 'أدوية حديثة', 'إعادة تدوير الماء والهواء', 'أقل من 50% ومش مضمون'],
 'search': ['هيليوم 3', 'المادة المضادة', 'معادن الكويكبات', 'لم يجدوا شيئا بعد'],
 'recap': ['4 محاولات', '85% بعد التحسينات', 'رواد نائمون 100 سنة', 'ما زال محاولة'],
 'outro': ['هل سيجدون الطاقة؟', 'قريبا: جمهورية السحاب', 'المسابقة'],
}
for k, v in CAP.items(): assert len(v) == cnt[k], (k, len(v), cnt[k])
def T(im, text, x, y, size=34, col=(255, 255, 255)): chip(im, text, x, y, size, col)
def D(im): return ImageDraw.Draw(im, 'RGBA')
def train(im, x, y, s=1.0, col=(225, 230, 240), flame=0, tilt=0, tube=False, glow=False):
    L = Image.new('RGBA', (int(560 * s), int(200 * s)), (0, 0, 0, 0)); d = ImageDraw.Draw(L)
    d.rounded_rectangle((20 * s, 50 * s, 420 * s, 150 * s), radius=int(30 * s), fill=col + (255,), outline=(20, 24, 40, 255), width=int(7 * s))
    d.polygon([(420 * s, 50 * s), (540 * s, 105 * s), (540 * s, 120 * s), (420 * s, 150 * s)], fill=col + (255,), outline=(20, 24, 40, 255))
    for i in range(5): d.rounded_rectangle(((60 + i * 66) * s, 70 * s, (105 + i * 66) * s, 100 * s), radius=int(8 * s), fill=(90, 160, 230, 255))
    d.rectangle((20 * s, 118 * s, 420 * s, 126 * s), fill=(235, 70, 60, 255))
    if flame:
        for j in range(3): d.polygon([(20 * s, (80 + j * 20) * s), ((20 - flame * (60 - j * 12)) * s, (90 + j * 20) * s), (20 * s, (100 + j * 20) * s)], fill=(255, 170 - j * 30, 40, 235))
    if tilt: L = L.rotate(tilt, expand=True, resample=Image.BICUBIC)
    put(im, L, x, y)
def rail(im, y, x0=0, x1=W, col=(210, 210, 220)):
    d = D(im); d.rectangle((x0, y, x1, y + 12), fill=col + (255,), outline=(20, 24, 40, 255), width=3)
    for x in range(int(x0), int(x1), 60): d.rectangle((x, y + 12, x + 26, y + 26), fill=(120, 90, 60, 255))
def tubeo(im, y0, y1, vac=True):
    d = D(im); d.rounded_rectangle((20, y0, W - 20, y1), radius=60, fill=(180, 220, 255, 55) if vac else (255, 255, 255, 40), outline=(190, 230, 255, 255), width=8)
def particles(im, n, box, seed=1, col=(255, 255, 255, 190), t=0, r=5):
    rg = random.Random(seed); d = D(im)
    for i in range(n):
        x = box[0] + (rg.random() * (box[2] - box[0]) + t * 30 * (1 if i % 2 else -1)) % (box[2] - box[0]); y = box[1] + rg.random() * (box[3] - box[1]); d.ellipse((x - r, y - r, x + r, y + r), fill=col)
def nuc(im, cx, cy, r, n=14, seed=2, col=None, rot=0, cnt_p=None):
    d = D(im); pr = max(6, r * 0.28)
    for i in range(n):
        a = i * 2.39996 + rot; rr = r * 0.75 * math.sqrt((i + .5) / n); x, y = cx + rr * math.cos(a), cy + rr * math.sin(a); p = (i % 2 == 0)
        d.ellipse((x - pr, y - pr, x + pr, y + pr), fill=(235, 70, 60, 255) if p else (170, 175, 190, 255), outline=(20, 24, 40, 255), width=2)
def atom(im, cx, cy, s=1.0, t=0, el=3):
    d = D(im)
    for j in range(el):
        ang = j * 60; rx, ry = 190 * s, 70 * s
        pts = [(rx * math.cos(a / 20 * 6.2832), ry * math.sin(a / 20 * 6.2832)) for a in range(21)]; c, sn = math.cos(math.radians(ang)), math.sin(math.radians(ang))
        d.line([(cx + x * c - y * sn, cy + x * sn + y * c) for x, y in pts], fill=(150, 200, 255, 200), width=3)
        a = t * 2 + j * 2.1; x, y = rx * math.cos(a), ry * math.sin(a); ex, ey = cx + x * c - y * sn, cy + x * sn + y * c; d.ellipse((ex - 9 * s, ey - 9 * s, ex + 9 * s, ey + 9 * s), fill=(90, 170, 255, 255), outline=(20, 24, 40, 255), width=2)
    nuc(im, cx, cy, 34 * s, 8)
def bar(im, x, y, w, h, u, col, text=None):
    d = D(im); d.rounded_rectangle((x, y, x + w, y + h), radius=int(h / 2), fill=(20, 24, 40, 230)); d.rounded_rectangle((x + 4, y + 4, x + 4 + max(2, (w - 8) * u), y + h - 4), radius=int(h / 2) - 3, fill=col + (255,))
    if text: d.text((x + w / 2, y + h / 2), text, font=font(26), fill=(255, 255, 255), anchor='mm', stroke_width=3, stroke_fill=(15, 20, 30))
def fission(im, cx, cy, lt, r=80):
    # 0-.5 neutron approaches, .5-1.1 wobble, 1.1+ split + 3 neutrons
    d = D(im)
    if lt < .5:
        nuc(im, cx, cy, r, 18); x = cx - 340 + 340 * (lt / .5) - r; d.ellipse((x - 14, cy - 14, x + 14, cy + 14), fill=(190, 195, 210, 255), outline=(20, 24, 40, 255), width=3)
    elif lt < 1.1:
        sh = math.sin(lt * 40) * 6 * (lt - .5); nuc(im, cx + sh, cy, r * (1 + .08 * math.sin(lt * 25)), 18, rot=lt)
    else:
        u = min(1, (lt - 1.1) / 1.2); nuc(im, cx - 120 * u, cy - 40 * u, r * .62, 8); nuc(im, cx + 120 * u, cy + 40 * u, r * .62, 8)
        for j, (dx, dy) in enumerate(((-1, -1.4), (1.2, -1.3), (0.2, 1.6))): x, y = cx + dx * 300 * u, cy + dy * 160 * u; d.ellipse((x - 14, y - 14, x + 14, y + 14), fill=(190, 195, 210, 255), outline=(20, 24, 40, 255), width=3)
        if u < .8: r2 = 120 * u + 30; d.ellipse((cx - r2, cy - r2, cx + r2, cy + r2), outline=(255, 220, 90, int(255 * (1 - u))), width=10)
def year(im, y, name=None, sub=None):
    T(im, str(y), W // 2, 200, 110, GOLD)
    if name: T(im, name, W // 2, 330, 56)
    if sub: T(im, sub, W // 2, 420, 36, BLUE)
def rocket(im, x, y, s=1.0, parts=9, flame=0, rot=0):
    L = Image.new('RGBA', (int(520 * s), int(220 * s)), (0, 0, 0, 0)); d = ImageDraw.Draw(L); o = (20, 24, 40, 255)
    if parts >= 1: d.rounded_rectangle((60 * s, 60 * s, 400 * s, 160 * s), radius=int(30 * s), fill=(215, 220, 232, 255), outline=o, width=int(6 * s)); d.polygon([(400 * s, 60 * s), (500 * s, 110 * s), (400 * s, 160 * s)], fill=(235, 70, 60, 255), outline=o)
    if parts >= 2: d.polygon([(60 * s, 60 * s), (20 * s, 10 * s), (110 * s, 60 * s)], fill=(235, 70, 60, 255), outline=o); d.polygon([(60 * s, 160 * s), (20 * s, 210 * s), (110 * s, 160 * s)], fill=(235, 70, 60, 255), outline=o)
    if parts >= 3: d.rectangle((20 * s, 85 * s, 62 * s, 135 * s), fill=(90, 95, 110, 255), outline=o, width=int(5 * s))
    if parts >= 4: d.rounded_rectangle((120 * s, 80 * s, 190 * s, 140 * s), radius=int(10 * s), fill=(80, 220, 120, 255), outline=o, width=int(4 * s))
    if parts >= 5: d.rounded_rectangle((200 * s, 70 * s, 215 * s, 150 * s), radius=3, fill=(60, 60, 70, 255)); d.rectangle((215 * s, 70 * s, 230 * s, 150 * s), fill=(60, 60, 70, 255))
    if parts >= 6:
        for i in range(3): d.ellipse(((250 + i * 40) * s, 90 * s, (278 + i * 40) * s, 118 * s), fill=(120, 200, 255, 255), outline=o, width=int(3 * s))
    if flame: d.polygon([(20 * s, 90 * s), ((20 - 90 * flame) * s, 110 * s), (20 * s, 130 * s)], fill=(255, 190, 60, 235))
    if rot: L = L.rotate(rot, expand=True, resample=Image.BICUBIC)
    put(im, L, x, y)
def stars(im, t=0, n=70, seed=4):
    rg = random.Random(seed); d = D(im); d.rectangle((0, 0, W, H), fill=(8, 10, 30, 255))
    for i in range(n): x = (rg.random() * W - t * 25 * (1 + i % 3)) % W; y = rg.random() * H; r = 1 + i % 3; d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, 220))
def icon(im, name, x, y, s=1.0, folder=''): put(im, spr(name, s, False, 0, folder), x, y)
def cap(im, sec, k):
    T(im, CAP[sec][k], W // 2, 70, 46, GOLD)
def scene(sec, k, lt, d):
    u = ease(lt / d)
    if sec == 'intro':
        if k == 0:
            im, v = view(1000, 575, 2000 - 900 * u * .5); T(im, 'أخبار عالمنا', W // 2, 260, 120, GOLD); T(im, 'الحلقة 6', W // 2, 400, 70); return im
        im, v = view(JN[0], JN[1] - 50, 520); a = sc(JN, v); b = sc((JN[0], JN[1] - 94), v); dd = D(im); dd.line((a[0], a[1], b[0], b[1]), fill=(20, 20, 25, 255), width=22); dd.line((a[0], a[1], b[0], b[1]), fill=(190, 190, 200, 255), width=14)
        put(im, badge(JAB, 80), a[0] - 80, a[1] + 40); train(im, a[0] + 120 * (u if k == 1 else 1), a[1] - 100 * (u if k == 1 else 1) if False else 380, .45)
        if k == 2:
            for i, nm in enumerate(('القطار', 'الذرة', 'الصاروخ', 'رحلة 100 سنة')):
                if lt > .8 + i * .6: T(im, nm, 220 + i * 280, 600, 36, GOLD)
        T(im, CAP[sec][k], W // 2, 70, 46, GOLD); return im
    im, v = panel()
    if sec == 'sound':
        if k == 0:
            dd = D(im)
            for i in range(26):
                x = 90 + i * 44; off = 26 * math.sin((i * .5) - lt * 5) * (1 if i * 44 / 1100 < (lt * .5 + .2) else .0); dd.ellipse((x - 10 + off, 330 - 10, x + 10 + off, 330 + 10), fill=(255, 255, 255, 230))
            icon(im, 'icon_wifi.png', 150, 480, 1.0)
        elif k == 1: T(im, '343 م/ث', W // 2, 300, 120, GOLD); T(im, '= 1,235 كم/س', W // 2, 440, 70)
        elif k == 2:
            for i, (nm, val, c) in enumerate((('هواء 343', 343, BLUE), ('ماء 1,480', 1480, (90, 220, 160)), ('حديد 5,100', 5100, (255, 170, 80)))): T(im, nm, 230, 250 + i * 120, 34); bar(im, 380, 232 + i * 120, 800, 40, min(1, ease(lt / 1.5)) * val / 5100, c)
        elif k == 3:
            im, v = view(JN[0], JN[1] - 50, 520); a = sc(JN, v); b = sc((JN[0], JN[1] - 94 * u), v); dd = D(im); dd.line((a[0], a[1], b[0], b[1]), fill=(20, 20, 25, 255), width=22); dd.line((a[0], a[1], b[0], b[1]), fill=(190, 190, 200, 255), width=14); T(im, '1,000,000 متر', W // 2, 600, 50)
        elif k == 4:
            T(im, 'سرعة الصوت', 330, 250, 36); bar(im, 120, 290, 1040, 44, .23 * min(1, lt / 1.2), BLUE, '49 دقيقة'); T(im, 'قطار عادي', 330, 400, 36); bar(im, 120, 440, 1040, 44, min(1, lt / 2), (255, 170, 80), 'عدة ساعات')
        else: T(im, '؟', W // 2, 300, 200, GOLD); T(im, 'غير مضمونة 100%', W // 2, 470, 64)
    elif sec == 'a1':
        rail(im, 470); sh = (4 if k < 3 else 9) * math.sin(lt * 50) if k > 0 else 0
        if k < 4:
            x = 200 + 700 * u; train(im, x, 380 + sh, .85)
            for dx in (-120, 60, 240): dd = D(im); dd.ellipse((x + dx - 22, 440 + sh, x + dx + 22, 484 + sh), fill=(60, 64, 80, 255), outline=(20, 24, 40, 255), width=4)
            if k == 1:
                for j in range(8): put(im, spr('tank_explosion7.png', .12, False, 0, 'kenney') if False else Image.new('RGBA', (1, 1)), 0, 0)
                dd = D(im)
                for j in range(6): x2 = x - 60 + j * 70; dd.polygon([(x2, 470), (x2 + 10, 440 - 14 * math.sin(lt * 20 + j)), (x2 + 20, 470)], fill=(255, 190, 50, 230))
            if k == 2: dd = D(im); dd.line((100, 470, 400, 470 + 14 * u, 700, 470, 1000, 470 + 14 * u, 1250, 470), fill=(255, 100, 80, 255), width=10)
        else:
            tr = -20 * u; train(im, 420 + 200 * u, 380 + 160 * u, .85, tilt=tr); boom(im, lt, .6, 640, 520, 190); redx(im, W // 2, 250, 60)
    elif sec == 'a2':
        rail(im, 470)
        if k == 0: train(im, 460, 380, .85, flame=1)
        elif k == 1:
            train(im, 560, 380, .85, flame=1); dd = D(im)
            for j in range(4): xx = 1130 - ((lt * 300 + j * 80) % 380); dd.line((xx, 360 + j * 25, xx - 90, 360 + j * 25), fill=(255, 255, 255, 220), width=6)
            T(im, 'هواء يدخل', 1100, 310, 28); T(im, 'نار', 330, 330, 28)
        elif k == 2: train(im, 300 + 500 * u, 380, .85, flame=1.3)
        elif k == 3:
            train(im, 420, 380, .85, flame=1)
            for j in range(5): r = 40 + 30 * j + 10 * math.sin(lt * 6); dd = D(im); dd.arc((780 - r, 420 - r * 1.4, 780 + r, 420 + r * 1.4), 270, 90, fill=(255, 255, 255, 255 - j * 30), width=6)
        elif k == 4: icon(im, 'icon_bolt.png', 640, 330, 2.0); T(im, 'دوي!', 640, 540, 90, GOLD)
        else:
            dd = D(im)
            for j in range(5): x0 = 140 + j * 220; hh = 150 + 50 * (j % 3); dd.rectangle((x0, 520 - hh, x0 + 150, 520), fill=(90, 110, 160, 255), outline=(20, 24, 40, 255), width=4); dd.line((x0 + 30, 520 - hh + 20, x0 + 100, 520 - hh + 90), fill=(255, 255, 255, 255), width=5); dd.line((x0 + 100, 520 - hh + 20, x0 + 60, 520 - hh + 100), fill=(255, 255, 255, 255), width=5)
            boom(im, lt, .3, 640, 400, 220); redx(im, W // 2, 190, 60)
    elif sec == 'a3':
        tubeo(im, 250, 470)
        if k <= 2 or k >= 8:
            x = 280 + 560 * (u if k != 8 else 1); train(im, x, 330 - (8 if k >= 1 else 0), .75); dd = D(im)
            if k >= 1:
                for j in range(8): xx = 140 + j * 150; dd.rectangle((xx, 420, xx + 70, 440), fill=(235, 70, 60, 255) if j % 2 == 0 else (60, 120, 235, 255))
        if k == 0: rail(im, 440)
        if k == 2:
            for j in range(4): xx = 330 + j * 160; arrow(im, (xx, 440), (xx, 380), 40)
            T(im, 'دفع المغناطيس', 640, 560, 38)
        if k == 3:
            dd = D(im)
            for j in range(9):
                xx = 100 + j * 130; on = int(lt * 5 + j) % 2; dd.rectangle((xx, 420, xx + 90, 450), fill=(235, 70, 60, 255) if on else (60, 120, 235, 255), outline=(20, 24, 40, 255), width=3)
            train(im, 300 + 200 * u, 330, .75); icon(im, 'icon_bolt.png', 1100, 160, .8)
        if k == 4:
            particles(im, 60, (40, 270, W - 40, 450), seed=5, t=0)
            for j in range(40):
                pass
            arrow(im, (1000, 500), (1230, 500), 50); T(im, 'مضخات', 1120, 560, 32); particles(im, max(3, int(60 * (1 - u))), (40, 270, W - 40, 450), seed=int(lt * 3) + 9)
        if k == 5: dd = D(im); dd.rectangle((10, 240, 40, 480), fill=(120, 120, 130, 255)); dd.rectangle((W - 40, 240, W - 10, 480), fill=(120, 120, 130, 255)); T(im, 'باب', 120, 540, 30); T(im, 'باب', W - 110, 540, 30); icon(im, 'icon_wifi.png', 640, 540, .5)
        if k == 6:
            particles(im, 90, (40, 280, 600, 450), seed=3, t=lt); particles(im, 8, (680, 280, W - 40, 450), seed=4, t=lt); T(im, 'هواء كثير: مقاومة', 320, 560, 34, RED); T(im, 'هواء قليل: سرعة', 960, 560, 34, (130, 230, 150))
        if k == 7: icon(im, 'icon_barrel.png', 220, 340, 1.0); arrow(im, (360, 340), (900, 340), 56); icon(im, 'icon_bolt.png', 1050, 340, 1.1); T(im, 'نفط جبالون', 220, 500, 34); T(im, 'كهرباء', 1050, 500, 34)
        if k == 8: bar(im, 200, 560, 880, 40, .68 * u, (130, 230, 150), 'سرعة كبيرة لكن لا تصل'); T(im, 'سرعة الصوت', 1010, 530, 24)
        if k == 9: bar(im, 200, 560, 880, 40, .49 * u, BLUE, '600 كم/س'); T(im, 'الصوت: 1,235', 1040, 530, 28)
    elif sec == 'atom':
        a = scene_atom(im, k, lt, d, u)
    elif sec == 'a4':
        tubeo(im, 250, 470); rail(im, 440)
        if k in (0, 5, 6): train(im, 300 + (400 * u if k == 5 else 150 * u), 330, .75, flame=1.5 if k else 0)
        if k >= 1 and k <= 4:
            train(im, 560, 330, .75); dd = D(im); dd.rectangle((250, 300, 270, 400), fill=(130, 135, 150, 255), outline=(20, 24, 40, 255), width=3)
            for j in range(3): boom(im, (lt * 1.0 + j * .5) % 1.6, 0, 150 - j * 70, 350, 120 - j * 15, step=.1)
        if k == 2: T(im, 'صفيحة', 260, 270, 28)
        if k == 6: T(im, 'إشعاع وحرارة', W // 2, 580, 50, RED)
        if k == 5: T(im, 'على الجسر فقط', W // 2, 580, 46, GOLD)
    elif sec == 'imp':
        names = ['تبريد', 'فرامل مغناطيسية', 'تحكم كمبيوتر', 'مغناطيسات فائقة', 'مدفع إطلاق', 'مروحة ضاغطة', 'ألياف كربون', 'أنبوب مقسّم']
        n = k; train(im, 640, 520, .5)
        for i in range(min(n, 8)): x = 170 + (i % 4) * 315; y = 200 if i < 4 else 320; T(im, f'{i + 1}. {names[i]}', x, y, 28, GOLD if i == n - 1 else (255, 255, 255))
        if k == 1: dd = D(im); [dd.line((420 + j * 60, 580, 440 + j * 60, 620), fill=BLUE + (255,), width=6) for j in range(6)]
        if k == 2: arrow(im, (800, 620), (500, 620), 40); icon(im, 'icon_bolt.png', 400, 620, .5)
        if k == 5: icon(im, 'gear_white.png', 400, 620, .6, 'kenney_icons')
    elif sec == 'pct':
        if k in (0, 1, 2, 3):
            vals = [('مغناطيس وأنبوب', .40, BLUE), ('مع الدفع النووي', .60, (255, 200, 70)), ('بعد التحسينات', .85, (130, 230, 150))]
            for i, (nm, val, c) in enumerate(vals):
                show = k >= (1 if i == 0 else 2 if i < 2 else 2)
                if show or k == 3: T(im, nm, 260, 230 + i * 130, 34); bar(im, 420, 212 + i * 130, 760, 44, val * min(1, lt / 1.2), c, f'{int(val * 100)}%')
            if k == 3: T(im, 'تقدير وليس رقما علميا', W // 2, 640, 40, RED)
        else:
            if k == 4: T(im, 'c', W // 2, 300, 220, GOLD); T(im, 'سرعة الضوء؟', W // 2, 480, 60)
            else: T(im, '∞', W // 2, 300, 200, GOLD); T(im, 'طاقة لا نهائية', W // 2, 470, 58); redx(im, W // 2, 300, 150)
    elif sec == 'rocket':
        rocket(im, 640, 360, 1.2, parts=min(k, 6) if k else 1, flame=.8 if k >= 2 else 0)
        names = [None, 'الهيكل', 'المحرك', 'المفاعل', 'الدرع', 'الدرع', 'الكبسولات']
        if names[k]: T(im, names[k], 640, 580, 50, GOLD)
        if k == 1: icon(im, 'icon_barrel.png', 220, 540, .7); T(im, 'نفط في بعضه', 220, 620, 28)
    elif sec == 'crew':
        for i in range(3):
            x = 340 + i * 300; dd = D(im); dd.rounded_rectangle((x - 110, 220, x + 110, 440), radius=70, fill=(180, 220, 255, 90), outline=(190, 230, 255, 255), width=6)
            if k >= 1 or lt > .3: dd.ellipse((x - 40, 270, x + 40, 350), fill=(255, 210, 170, 255), outline=(20, 24, 40, 255), width=4); dd.rounded_rectangle((x - 55, 345, x + 55, 420), radius=24, fill=(240, 150, 60, 255), outline=(20, 24, 40, 255), width=4)
        T(im, 'ولد', 340, 480, 34); T(im, 'ولد', 640, 480, 34); T(im, 'بنت', 940, 480, 34)
        if k == 2: dd = D(im); dd.rectangle((1180 - 60 * (1 - u), 160, 1280, 560), fill=(120, 124, 140, 255))
    elif sec == 'life':
        for i in range(3):
            x = 340 + i * 300; dd = D(im); dd.rounded_rectangle((x - 110, 240, x + 110, 440), radius=70, fill=(190, 235, 255, 130), outline=(190, 230, 255, 255), width=6); dd.ellipse((x - 40, 290, x + 40, 370), fill=(255, 210, 170, 255), outline=(20, 24, 40, 255), width=4)
            if k in (0, 1): [dd.line((x - 90 + j * 36, 450, x - 80 + j * 36, 470), fill=(255, 255, 255, 255), width=4) for j in range(6)]
        if k == 0: T(im, 'تجميد', 640, 560, 60, BLUE)
        if k == 2: icon(im, 'icon_scroll.png', 640, 560, .8)
        if k == 3:
            dd = D(im)
            for j in range(3): a0 = lt * 2 + j * 2.1; dd.arc((540, 500, 740, 620), math.degrees(a0), math.degrees(a0) + 100, fill=(130, 230, 150, 255), width=10)
            T(im, 'ماء وهواء يعاد', 640, 650, 34)
        if k == 4: T(im, 'أقل من 50%', 640, 560, 90, RED); T(im, 'إلا الموت', 640, 650, 40)
    elif sec == 'search':
        stars(im, lt); rocket(im, 300 + 80 * math.sin(lt), 400, .8, flame=.8)
        if k == 0: dd = D(im); dd.ellipse((820, 240, 960, 380), fill=(255, 220, 120, 255), outline=(20, 24, 40, 255), width=5); label(im, 'He-3', 890, 310, 46); T(im, 'هيليوم 3', 890, 430, 34)
        if k == 1: dd = D(im); dd.ellipse((820, 240, 960, 380), fill=(200, 120, 255, 255), outline=(20, 24, 40, 255), width=5); T(im, 'مادة مضادة', 890, 430, 34)
        if k == 2: dd = D(im); dd.polygon([(820, 360), (860, 260), (930, 250), (980, 330), (930, 390)], fill=(160, 160, 170, 255), outline=(20, 24, 40, 255)); T(im, 'معادن كويكبات', 890, 430, 34)
        if k == 3: T(im, 'لم يجدوا شيئا بعد', 760, 300, 54, RED); redx(im, 900, 400, 70)
        T(im, CAP[sec][k], W // 2, 70, 46, GOLD); return im
    elif sec == 'recap':
        names = ['عجلات', 'نفاث', 'مغناطيس', 'نووي']
        if k == 0:
            for i, n in enumerate(names):
                if lt > i * .8: T(im, f'{i + 1}', 200 + i * 290, 300, 90, GOLD); T(im, n, 200 + i * 290, 430, 40)
        if k == 1: bar(im, 200, 330, 880, 56, .85 * u, (130, 230, 150), '85%')
        if k == 2: rocket(im, 640, 340, 1.0, flame=.8); T(im, 'ثلاثة رواد نائمون', 640, 520, 44)
        if k == 3: T(im, 'محاولة', 640, 340, 120, GOLD); T(im, 'ليست نجاحا مضمونا', 640, 480, 50)
    elif sec == 'outro':
        if k == 0: T(im, '؟', 640, 310, 220, GOLD)
        if k == 1: put(im, badge(IX('جمهورية السحاب'), 190), W // 2, 300); T(im, 'قريبا', W // 2, 470, 54, GOLD)
        if k == 2:
            put(im, spr('trophy_white.png', 1.2 + .05 * math.sin(lt * 4), False, 0, 'kenney_icons'), W // 2, 230); T(im, 'المسابقة', W // 2, 420, 56, GOLD)
            for i, nm in enumerate(('لايكات', 'اشتراكات', 'تعليقات')): T(im, nm, 330 + i * 310, 520, 40)
    if sec not in ('atom',): cap(im, sec, k)
    return im
def scene_atom(im, k, lt, d, u):
    dd = D(im); C = CAP['atom'][k]
    if k in (8, 11, 13, 15, 17, 19, 27, 29): pass
    if k == 0: atom(im, 640, 360, 1.6, lt)
    elif k == 1: put(im, spr('pine.png', .8), 330, 380); arrow(im, (480, 380), (700, 380), 50); atom(im, 930, 380, .9, lt)
    elif k == 2:
        dd.rounded_rectangle((100, 330, 1180, 400), radius=34, fill=(60, 40, 30, 255), outline=(20, 24, 40, 255), width=4)
        for i in range(int(46 * min(1, lt / 2))): x = 130 + i * 23; dd.ellipse((x - 8, 365 - 8, x + 8, 365 + 8), fill=(150, 200, 255, 255))
        T(im, 'شعرة', 640, 270, 40)
    elif k == 3: atom(im, 640, 380, 1.9, lt); T(im, 'نواة', 640, 540, 38, GOLD); T(im, 'إلكترونات', 1000, 300, 34, BLUE)
    elif k == 4:
        dd.ellipse((240, 130, 1040, 610), outline=(150, 200, 255, 255), width=6); dd.ellipse((630, 360, 650, 380), fill=(235, 70, 60, 255)); arrow(im, (800, 500), (660, 390), 40); T(im, 'النواة', 860, 520, 36, GOLD); T(im, '100,000 مرة أصغر', 640, 640, 40)
    elif k == 5: nuc(im, 640, 360, 190, 14); T(im, 'بروتون', 330, 200, 36, RED); T(im, 'نيوترون', 950, 520, 36, (200, 205, 220))
    elif k == 6:
        for sx in (-1, 1): dd.ellipse((640 + sx * 160 - 70, 290, 640 + sx * 160 + 70, 430), fill=(235, 70, 60, 255), outline=(20, 24, 40, 255), width=4); dd.text((640 + sx * 160, 360), '+', font=font(70), fill=(255, 255, 255), anchor='mm')
        arrow(im, (480, 220), (360, 220), 40); arrow(im, (800, 220), (920, 220), 40); T(im, 'تنافر', 640, 150, 34, RED)
        if lt > d * .5: r = 260; dd.ellipse((640 - r, 360 - 150, 640 + r, 360 + 150), outline=(255, 220, 90, 255), width=10); T(im, 'القوة النووية أقوى', 640, 590, 42, GOLD)
    elif k == 7: nuc(im, 640, 340, 150, 14); r = 200 + 14 * math.sin(lt * 6); dd.ellipse((640 - r, 340 - r, 640 + r, 340 + r), outline=(255, 220, 90, 160), width=8); icon(im, 'icon_bolt.png', 640, 340, 1.3); T(im, 'طاقة ضخمة', 640, 580, 52, GOLD)
    elif k == 8: year(im, 1896)
    elif k == 9: year(im, 1896, 'هنري بيكريل (فرنسا)', 'يورانيوم يصدر إشعاعا'); dd.ellipse((590, 480, 690, 580), fill=(110, 200, 110, 255), outline=(20, 24, 40, 255), width=5); [dd.line((640, 530, 640 + 130 * math.cos(a * .785), 530 + 130 * math.sin(a * .785)), fill=(255, 255, 120, 200), width=5) for a in range(8)]
    elif k == 10:
        dd.rectangle((330, 260, 700, 460), fill=(240, 240, 240, 255) if lt < d * .5 else (30, 30, 36, 255), outline=(20, 24, 40, 255), width=5); dd.ellipse((780, 330, 880, 430), fill=(110, 200, 110, 255), outline=(20, 24, 40, 255), width=5)
        [dd.line((780, 380, 700, 300 + a * 40), fill=(255, 255, 120, 200), width=5) for a in range(4)]; T(im, 'لوح تصوير مغلف', 515, 520, 34); T(im, 'اسودّ من غير ضوء', 515, 590, 34, GOLD)
    elif k == 11: year(im, 1898, 'ماري وبيير كوري', 'البولونيوم والراديوم'); dd.ellipse((420, 480, 540, 600), fill=(130, 170, 255, 255), outline=(20, 24, 40, 255), width=5); dd.ellipse((740, 480, 860, 600), fill=(130, 255, 190, 255), outline=(20, 24, 40, 255), width=5); T(im, 'بولونيوم', 480, 640, 30); T(im, 'راديوم', 800, 640, 30)
    elif k == 12: T(im, 'النشاط الإشعاعي', 640, 250, 80, GOLD); [dd.line((640, 440, 640 + 160 * math.cos(a * .785 + lt), 440 + 160 * math.sin(a * .785 + lt)), fill=(255, 255, 120, 220), width=8) for a in range(8)]; dd.ellipse((600, 400, 680, 480), fill=(110, 200, 110, 255), outline=(20, 24, 40, 255), width=4); T(im, 'كلمة من ماري كوري', 640, 630, 36)
    elif k == 13: year(im, 1911, 'إرنست رذرفورد', 'في المركز نواة صغيرة وثقيلة'); nuc(im, 640, 530, 60, 8)
    elif k == 14:
        dd.rectangle((660, 150, 680, 600), fill=(255, 215, 90, 255), outline=(20, 24, 40, 255), width=3); T(im, 'ذهب', 670, 130, 28)
        for j in range(10):
            y = 230 + j * 35; x = 180 + ((lt * 380 + j * 60) % 480)
            if j == 5 and x > 650: x = 660 - (x - 660)
            dd.ellipse((x - 9, y - 9, x + 9, y + 9), fill=(255, 255, 255, 255))
        T(im, 'معظمها يمر، وبعضها يرتد', 640, 660, 36, GOLD)
    elif k == 15: year(im, 1932, 'جيمس تشادويك', 'اكتشف النيوترون'); dd.ellipse((590, 480, 690, 580), fill=(190, 195, 210, 255), outline=(20, 24, 40, 255), width=5)
    elif k == 16:
        nuc(im, 800, 360, 130, 12); x = 200 + 450 * u; dd.ellipse((x - 20, 240, x + 20, 280), fill=(190, 195, 210, 255), outline=(20, 24, 40, 255), width=3); T(im, 'نيوترون: يدخل', 300, 190, 32, (130, 230, 150))
        xx = 200 + 300 * min(1, lt / (d * .5)) - 300 * max(0, (lt - d * .5) / (d * .5)); dd.ellipse((xx - 20, 440, xx + 20, 480), fill=(235, 70, 60, 255), outline=(20, 24, 40, 255), width=3); T(im, 'بروتون: يرتد', 300, 540, 32, RED)
    elif k == 17: year(im, 1934, 'إنريكو فيرمي', 'قصف اليورانيوم بالنيوترونات'); nuc(im, 800, 560, 60, 10); [dd.ellipse((300 + ((lt * 400 + j * 90) % 400) - 8, 540 + j * 10 - 8 - 25, 300 + ((lt * 400 + j * 90) % 400) + 8, 540 + j * 10 + 8 - 25), fill=(190, 195, 210, 255)) for j in range(4)]
    elif k == 18: T(im, 'عناصر جديدة أثقل؟', 640, 280, 70, GOLD); T(im, '؟', 640, 460, 160, RED); T(im, 'لم يعرف أنه شطر النواة', 640, 620, 38)
    elif k == 19: year(im, 1938, 'أوتو هان وفريتز شتراسمان', 'وجدا الباريوم'); dd.ellipse((400, 470, 580, 650), fill=(130, 255, 160, 255), outline=(20, 24, 40, 255), width=5); label(im, 'يورانيوم', 490, 560, 30); dd.ellipse((800, 500, 920, 620), fill=(255, 180, 90, 255), outline=(20, 24, 40, 255), width=5); T(im, 'باريوم أخف', 860, 660, 30)
    elif k == 20: T(im, 'ألمانيا', 300, 320, 56); arrow(im, (420, 320), (850, 320), 60); T(im, 'السويد', 980, 320, 56); T(im, 'ليزه مايتنر', 640, 470, 62, GOLD); T(im, 'رسالة من هان', 640, 580, 38)
    elif k == 21: T(im, 'ليزه مايتنر + أوتو فريش', 640, 240, 56); T(im, 'الانشطار', 640, 410, 120, GOLD); T(im, 'Fission', 640, 540, 44, BLUE)
    elif k == 22: fission(im, 640, 360, lt, 110)
    elif k == 23: nuc(im, 640, 360, 190, 24, rot=lt * .3); T(im, 'نواة يورانيوم كبيرة وهشّة', 640, 610, 46, GOLD)
    elif k == 24: fission(im, 640, 340, lt % 3.4, 90); T(im, 'E = mc²', 640, 610, 90, GOLD); T(im, 'الكتلة المفقودة تصير طاقة', 640, 680, 34)
    elif k == 25:
        gen = [[(640, 150)], [(480, 270), (800, 270)], [(400, 400), (560, 400), (720, 400), (880, 400)], [(340 + i * 100, 540) for i in range(8)]]
        for g in range(4):
            if lt > g * .9:
                for (x, y) in gen[g]:
                    dd.ellipse((x - 26, y - 26, x + 26, y + 26), fill=(255, 190, 70, 255), outline=(20, 24, 40, 255), width=4)
                    if g < 3:
                        for xn in ((x - 80 if g < 3 else x), (x + 80)): pass
        for g in range(3):
            if lt > (g + 1) * .9:
                for i, (x, y) in enumerate(gen[g]): dd.line((x, y, gen[g + 1][2 * i][0], gen[g + 1][2 * i][1]), fill=(255, 255, 255, 255), width=4); dd.line((x, y, gen[g + 1][2 * i + 1][0], gen[g + 1][2 * i + 1][1]), fill=(255, 255, 255, 255), width=4)
    elif k == 26:
        for i, n in enumerate((1, 2, 4, 8, 16, 32)):
            if lt > i * .5: T(im, str(n), 140 + i * 200, 360 + (-1) ** i * 50, 80 if n < 10 else 70, GOLD)
        T(im, 'أجزاء من الثانية', 640, 600, 46)
    elif k == 27: year(im, 1933, 'ليو سيلارد', 'فكرة التفاعل المتسلسل')
    elif k == 28:
        dd.ellipse((240, 220, 560, 540), fill=(130, 255, 160, 255), outline=(20, 24, 40, 255), width=6); label(im, '235', 400, 380, 90); T(im, 'ينقسم بسهولة', 400, 600, 36, (130, 230, 150)); dd.ellipse((720, 220, 1040, 540), fill=(160, 160, 170, 255), outline=(20, 24, 40, 255), width=6); label(im, '238', 880, 380, 90); T(im, 'لا', 880, 600, 36, RED)
    elif k == 29: year(im, 1942, 'إنريكو فيرمي', 'أول مفاعل نووي تحت السيطرة (شيكاغو)'); [dd.rectangle((460 + (i % 6) * 60, 470 + (i // 6) * 50, 510 + (i % 6) * 60, 515 + (i // 6) * 50), fill=(90, 95, 110, 255), outline=(20, 24, 40, 255), width=3) for i in range(18)]
    elif k == 30:
        dd.rounded_rectangle((300, 200, 980, 560), radius=30, fill=(90, 95, 110, 200), outline=(20, 24, 40, 255), width=6)
        ins = .5 + .5 * math.sin(lt * 1.5)
        for i in range(5): x = 380 + i * 130; dd.rectangle((x, 200, x + 30, 200 + 80 + 220 * ins), fill=(255, 190, 70, 255), outline=(20, 24, 40, 255), width=3)
        T(im, 'قضبان تمتص النيوترونات', 640, 620, 38); T(im, 'إدخال: أبطأ   إخراج: أسرع', 640, 680, 30, BLUE)
    elif k == 31:
        T(im, 'بتحكم', 340, 200, 56, (130, 230, 150)); icon(im, 'icon_bolt.png', 340, 360, 1.4); T(im, 'طاقة', 340, 520, 50); T(im, 'بلا تحكم', 940, 200, 56, RED); boom(im, lt % 1.0, 0, 940, 370, 260, step=.15); T(im, 'انفجار', 940, 520, 50)
    T(im, C, W // 2, 70, 46, GOLD)
def frame(n):
    t = n / FPS
    if t < T0: i = 0; lt = 0
    else: i = max(j for j in range(len(START)) if t >= START[j] - 1e-6); lt = t - START[i]
    im = scene(SEC[i], KIDX[i], lt, SCD[i])
    if t >= T0 and lt < DUR[i] + .15: V.subtitle(im, LINES[i])
    arr = np.asarray(im.convert('RGB')).copy()
    if t < .4: arr = (arr * (t / .4)).astype(np.uint8)
    if t > MAIN - .5: arr = (arr * max(0, (MAIN - t) / .5)).astype(np.uint8)
    return arr.tobytes()
def mix(path):
    SR = 24000; a = np.zeros(int((MAIN + 1) * SR), np.float32); rg = np.random.default_rng(6)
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
    def at(sec, k): return next(START[i] for i in range(len(LINES)) if SEC[i] == sec and KIDX[i] == k)
    def whoosh(t0, dur=1.4): n = int(dur * SR); env = np.sin(np.linspace(0, math.pi, n)) ** 1.5; add(t0, (rg.standard_normal(n) * env * .2).astype(np.float32))
    for s, k in (('a1', 3), ('a2', 2), ('a3', 2), ('a4', 5)): whoosh(at(s, k) + .4)
    add(at('a1', 4) + .5, noise(.8, .3, 70, .5)); add(at('a2', 4) + .2, noise(.9, .3, 60, .55)); add(at('a2', 5) + .3, noise(.7, .2, 800, .3))
    for j in range(4): add(at('a4', 1) + .4 + j * .5, noise(.4, .3, 55, .4))
    for k in (22, 24, 25): add(at('atom', k) + 1.2, noise(.5, .25, 90, .35))
    add(at('atom', 31) + .8, noise(1.0, .25, 50, .5))
    for k in range(1, 9): add(at('imp', k) + .1, noise(.15, .3, 1200, .15))
    a = np.clip(a, -1, 1)
    with wave.open(path, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a * 32767).astype(np.int16).tobytes())
if __name__ == '__main__':
    out = sys.argv[1]
    if len(sys.argv) > 2 and sys.argv[2] == 'frame': Image.frombytes('RGB', (W, H), frame(int(float(sys.argv[3]) * FPS))).save(out); sys.exit()
    wav = out.replace('.mp4', '.wav'); mix(wav); NF = int(MAIN * FPS); print('frames', NF, round(MAIN, 1), flush=True)
    p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', wav, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '21', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', out], stdin=subprocess.PIPE)
    with Pool(4) as pool:
        for j, b in enumerate(pool.imap(frame, range(NF), chunksize=12)):
            p.stdin.write(b)
            if j % 480 == 0: print(j, flush=True)
    p.stdin.close(); p.wait(); print('done', out)
