# Side episode: safe home experiments. Real (open-license) cut-out stickers from stickers/lab + simple drawn diagrams.
import numpy as np, math, subprocess, sys, os, json, wave, random
from PIL import Image, ImageDraw
from multiprocessing import Pool
import war_video as V
from war_video import canon, view, sc, chip, label, badge, put, spr, panel, boom, redx, ease, font, W, H
from ep6_video import T, D, bar, stars, icon, particles
FPS = 10
canon.verify()
WD = V.SC + '/side'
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
IX = canon.idx
GOLD = (255, 215, 90); RED = (255, 110, 100); BLUE = (120, 190, 255); GREEN = (130, 230, 150); ORG = (255, 150, 60)
CAP = {
 'intro': ['حلقة جانبية: تجارب آمنة من البيت', 'نسخ صغيرة آمنة', 'للمبدأ العلمي فقط'],
 'safety': ['الأسلحة الحقيقية خطيرة: لا تجربوها', 'حذفنا التفاصيل الأساسية للأمان', 'ألعاب خفيفة: لمسة وصوت', 'قواعد الأمان', 'الأدوات الحادة للكبار فقط'],
 'vortex': ['التجربة 1: مدفع الهواء الدوّار', 'المواد', 'فتحة دائرية 8-10 سم (للكبار)', 'غشاء مشدود من الخلف', 'اضربوا الغشاء بخفة', 'دفعة هواء لطيفة', 'حلقة الهواء الدوامية', 'ضغط يتحول لحركة: مثل الفوهة'],
 'nozzle': ['التجربة 2: الفوهة والبالون', 'المواد', 'البالون على خيط', 'اتركوا الفتحة', 'فتحة واسعة وفتحة ضيقة', 'الفتحة الضيقة: هواء أسرع'],
 'sound': ['التجربة 3: الصوت والرنين', 'المواد', 'غشاء بلاستيكي وحبات أرز', 'الحبات ترقص', 'الرنين: حركة أكبر عند نغمة معينة', 'مخروط ورقي يجمّع الصوت'],
 'rust': ['التجربة 4: الصدأ', 'المواد', 'اغمروا في الخل دقيقة', 'اعصروه بالقفازات', 'ماء مملح في كوب', 'راقبوا اللون البني', 'الأمان: لا تتذوقوا واغسلوا أيديكم'],
 'magnet': ['التجربة 5: المغناطيس الكهربائي', 'المواد', 'لفّوا السلك 20-30 لفة', 'صلوا طرفي السلك بالبطارية', 'المسمار يلتقط المشابك', 'لا تتركوه أكثر من ثوان: يسخن'],
 'principles': ['ما العلاقة بالأسلحة؟', 'المدفع المغناطيسرامي: كهرباء + فوهة', 'مدفع الصدى: رنين وضغط', 'الصدأ الحي: تآكل'],
 'invite': ['مسابقة الابتكار', 'اكتبوا فكرة سلاح خيالي', 'نختار الأحسن باسم صاحبه', 'خيالي فقط'],
 'outro': ['الحلقة القادمة', 'قريبا: جمهورية السحاب', 'المسابقة'],
}
for k, v in CAP.items(): assert len(v) == cnt[k], (k, len(v), cnt[k])
def sp(im, name, x, y, s=.45, rot=0, flip=False): put(im, spr(name, s, flip, rot, 'lab'), x, y)
def tint(im_spr, col):
    r = im_spr.copy(); a = np.array(r).astype(float); m = np.array(col) / 255.
    for c in range(3): a[..., c] = a[..., c] * (0.35 + 0.65 * m[c])
    return Image.fromarray(a.astype(np.uint8))
def balloon(im, x, y, s=.45, col=RED):
    b = spr('balloon.png', s, False, 0, 'lab'); r = b.convert('RGBA'); a = np.array(r).astype(float)
    inner = a[..., 3] > 0
    for c, v in enumerate(col): a[..., c] = np.where((a[..., :3].sum(2) > 600) | (a[..., :3].sum(2) < 740), a[..., c] * (v / 255.) * 1.0 + 20, a[..., c])
    put(im, Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)), x, y)
def drawn_items(im, names, y=330, x0=180, dx=240):
    d = D(im)
    for i, nm in enumerate(names):
        x = x0 + i * dx
        if nm == 'crate': sp(im, 'crate.png', x, y, .4)
        elif nm == 'balloon': balloon(im, x, y, .4)
        elif nm == 'tape': sp(im, 'tape.png', x, y, .55)
        elif nm == 'scissors': sp(im, 'scissors.png', x, y, .6)
        elif nm == 'gloves': sp(im, 'gloves.png', x, y, .7)
        elif nm == 'jar': sp(im, 'jar.png', x, y, .5)
        elif nm == 'bottle': sp(im, 'bottle.png', x, y, .55)
        elif nm == 'magnet': sp(im, 'magnet.png', x, y, .7)
        elif nm == 'speaker': sp(im, 'speaker.png', x, y, .7)
        elif nm == 'phone': sp(im, 'phone.png', x, y, .55)
        elif nm == 'cup': sp(im, 'cup.png', x, y, .55)
        elif nm == 'can': sp(im, 'can.png', x, y, .5)
        elif nm == 'string': d.line((x - 80, y, x + 80, y), fill=(240, 220, 170, 255), width=8); d.line((x - 80, y + 14, x + 80, y + 14), fill=(210, 190, 140, 255), width=6)
        elif nm == 'straw': d.rounded_rectangle((x - 80, y - 8, x + 80, y + 8), radius=8, fill=(90, 200, 120, 255), outline=(20, 24, 40, 255), width=3)
        elif nm == 'wool': [d.arc((x - 50 + j * 6, y - 40 + j * 4, x + 50 - j * 4, y + 40 - j * 3), 0, 300, fill=(150 + j * 8, 150 + j * 8, 160 + j * 8, 255), width=4) for j in range(8)]
        elif nm == 'salt': d.ellipse((x - 40, y - 20, x + 40, y + 30), fill=(245, 245, 250, 255), outline=(20, 24, 40, 255), width=4); [d.ellipse((x - 20 + j * 8, y - 12 + (j % 2) * 6, x - 15 + j * 8, y - 7 + (j % 2) * 6), fill=(255, 255, 255, 255)) for j in range(5)]
        elif nm == 'rice': [d.ellipse((x - 40 + (j % 6) * 14, y - 20 + (j // 6) * 12, x - 30 + (j % 6) * 14, y - 12 + (j // 6) * 12), fill=(250, 245, 230, 255)) for j in range(18)]
        elif nm == 'wrap': d.rounded_rectangle((x - 60, y - 30, x + 60, y + 30), radius=14, fill=(210, 230, 255, 120), outline=(255, 255, 255, 255), width=3)
        elif nm == 'nail': d.rectangle((x - 80, y - 6, x + 70, y + 6), fill=(170, 175, 190, 255), outline=(20, 24, 40, 255), width=3); d.ellipse((x - 92, y - 12, x - 72, y + 12), fill=(170, 175, 190, 255), outline=(20, 24, 40, 255), width=3)
        elif nm == 'wire': [d.arc((x - 60 + j * 4, y - 30 + j * 2, x + 60 - j * 4, y + 30 - j * 2), 0, 360, fill=(220, 130, 60, 255), width=5) for j in range(5)]
        elif nm == 'battery': d.rounded_rectangle((x - 40, y - 60, x + 40, y + 60), radius=8, fill=(50, 120, 200, 255), outline=(20, 24, 40, 255), width=4); d.rectangle((x - 14, y - 76, x + 14, y - 60), fill=(200, 200, 210, 255)); label(im, '+', x, y - 30, 40)
        elif nm == 'clips': [d.rounded_rectangle((x - 40 + (j % 3) * 30, y - 20 + (j // 3) * 30, x - 20 + (j % 3) * 30, y + 6 + (j // 3) * 30), radius=6, outline=(220, 220, 230, 255), width=4) for j in range(6)]
        elif nm == 'paper': d.polygon([(x - 50, y + 40), (x, y - 50), (x + 50, y + 40)], fill=(245, 240, 220, 255), outline=(20, 24, 40, 255))
        elif nm == 'bowl': d.pieslice((x - 80, y - 40, x + 80, y + 80), 0, 180, fill=(200, 205, 220, 255), outline=(20, 24, 40, 255), width=4)
def scene(sec, k, lt, d):
    u = ease(lt / d); C = CAP[sec][k]
    if sec == 'intro' and k == 0:
        im, v = view(1000, 575, 2000 - 900 * u * .5); T(im, 'حلقة جانبية', W // 2, 230, 100, GOLD); T(im, 'تجارب آمنة من البيت', W // 2, 360, 64); sp(im, 'balloon.png', 300, 520, .35); sp(im, 'magnet.png', 980, 520, .6); sp(im, 'crate.png', 640, 540, .3); return im
    im, v = panel(); dd = D(im)
    if sec == 'intro':
        if k == 1: drawn_items(im, ['crate', 'balloon', 'magnet', 'jar'], 340, 240, 270)
        if k == 2: T(im, 'المبدأ العلمي فقط', 640, 340, 80, GREEN); sp(im, 'gloves.png', 640, 500, .7)
    elif sec == 'safety':
        if k == 0: put(im, spr('missile_nuke.png', .35, False, -20), 640, 340); redx(im, 640, 340, 150); T(im, 'ممنوع التجربة', 640, 600, 56, RED)
        if k == 1: T(im, 'تفاصيل محذوفة', 640, 340, 90, ORG); T(im, 'للأمان', 640, 460, 60)
        if k == 2: balloon(im, 400, 340, .5); dd.arc((470, 280, 760, 420), 300, 60, fill=(255, 255, 255, 255), width=8); put(im, spr('gloves.png', .8, False, 0, 'lab'), 900, 360); T(im, 'لمسة خفيفة', 700, 520, 44, GREEN)
        if k == 3:
            for i, nm in enumerate(('إشراف شخص كبير', 'لا توجّه للوجه أو العينين', 'لا شيء يطير بسرعة')): T(im, f'{i + 1}. {nm}', 640, 220 + i * 110, 48, GOLD if lt > i * .6 else (255, 255, 255))
        if k == 4: sp(im, 'scissors.png', 640, 330, 1.0); T(im, 'للكبار فقط', 640, 560, 70, RED)
    elif sec == 'vortex':
        if k == 0: sp(im, 'crate.png', 640, 340, .6)
        if k == 1: drawn_items(im, ['crate', 'balloon', 'tape', 'scissors'], 340, 190, 300); [T(im, nm, 190 + i * 300, 560, 34) for i, nm in enumerate(('علبة كرتون/دلو', 'بالون كبير', 'شريط لاصق', 'مقص (للكبار)'))]
        if k == 2: sp(im, 'crate.png', 640, 340, .6); dd.ellipse((580, 290, 700, 410), fill=(15, 20, 35, 255), outline=(255, 215, 90, 255), width=6); T(im, '8-10 سم', 640, 520, 50, GOLD)
        if k == 3: sp(im, 'crate.png', 500, 340, .5); dd.rounded_rectangle((760, 260, 860, 420), radius=18, fill=(235, 90, 80, 255), outline=(20, 24, 40, 255), width=5); T(im, 'غشاء مشدود', 810, 520, 38)
        if k >= 4:
            sp(im, 'crate.png', 380, 340, .5); sp(im, 'gloves.png', 1040, 340, .6); dd.rounded_rectangle((520, 290, 560, 390), radius=10, fill=(235, 90, 80, 255), outline=(20, 24, 40, 255), width=4)
            for j in range(4): x = 600 + ((lt * 260 + j * 100) % 400); dd.ellipse((x - 20, 340 - 30 - j, x + 20, 340 + 30 + j), outline=(255, 255, 255, 255 - j * 40), width=6)
            if k == 5: T(im, 'دفعة هواء لطيفة', 780, 520, 50, GREEN)
        if k == 6:
            for j in range(4): x = 300 + j * 190; r = 40 + j * 12; dd.ellipse((x - r * .5, 340 - r, x + r * .5, 340 + r), outline=(255, 255, 255, 255), width=6); dd.arc((x - r * .5 - 20, 340 - r - 20, x + r * .5 + 20, 340 + r + 20), 200, 340, fill=(130, 200, 255, 255), width=5)
            T(im, 'حلقة دوامية', 640, 560, 50, BLUE)
        if k == 7: dd.polygon([(280, 300), (560, 330), (560, 370), (280, 400)], fill=(180, 185, 200, 255), outline=(20, 24, 40, 255)); dd.polygon([(560, 330), (900, 250), (900, 450), (560, 370)], fill=(210, 215, 225, 255), outline=(20, 24, 40, 255)); T(im, 'ضغط → حركة', 640, 560, 50, GOLD)
    elif sec == 'nozzle':
        if k == 0: balloon(im, 640, 340, .7)
        if k == 1: drawn_items(im, ['balloon', 'string', 'straw', 'tape'], 340, 190, 300); [T(im, nm, 190 + i * 300, 560, 34) for i, nm in enumerate(('بالون', 'خيط 3 أمتار', 'ماصة', 'شريط لاصق'))]
        if k in (2, 3):
            dd.line((120, 300, 1160, 300), fill=(240, 220, 170, 255), width=6); x = 220 + (800 * u if k == 3 else 0); dd.rounded_rectangle((x - 40, 288, x + 40, 312), radius=8, fill=(90, 200, 120, 255)); balloon(im, x, 360, .3)
            if k == 3: [dd.line((x - 60 - j * 30, 360, x - 120 - j * 30, 360), fill=(255, 255, 255, 200 - j * 40), width=6) for j in range(3)]
        if k == 4:
            balloon(im, 360, 340, .45, BLUE); balloon(im, 920, 340, .45, ORG); [dd.line((960 + j * 6, 330 + j * 15, 1060, 330 + j * 15), fill=(255, 255, 255, 220), width=5) for j in range(3)]; T(im, 'فتحة واسعة', 360, 560, 38); T(im, 'فتحة ضيقة', 920, 560, 38)
        if k == 5: T(im, 'ضيق ← أسرع', 640, 340, 90, GOLD); T(im, 'مبدأ الصواريخ', 640, 470, 50)
    elif sec == 'sound':
        if k == 0: sp(im, 'speaker.png', 640, 340, .8)
        if k == 1: drawn_items(im, ['bowl', 'wrap', 'rice', 'phone'], 340, 190, 300); [T(im, nm, 190 + i * 300, 560, 34) for i, nm in enumerate(('وعاء', 'غلاف بلاستيك', 'أرز أو ملح', 'هاتف بنغمة'))]
        if k >= 2:
            dd.pieslice((340, 280, 700, 480), 0, 180, fill=(200, 205, 220, 255), outline=(20, 24, 40, 255), width=4); dd.rounded_rectangle((350, 300, 690, 320), radius=8, fill=(210, 230, 255, 160), outline=(255, 255, 255, 255), width=3); sp(im, 'speaker.png', 900, 360, .5)
            for j in range(16): dd.ellipse((380 + j * 20 + (6 * math.sin(lt * 12 + j) if k >= 3 else 0), 292 - (14 * abs(math.sin(lt * 10 + j)) * (2 if k == 4 else 1) if k >= 3 else 0), 390 + j * 20, 302), fill=(250, 245, 230, 255))
            if k >= 3: [dd.arc((800 - j * 30, 260 - j * 20, 1000 + j * 30, 460 + j * 20), 140, 220, fill=(255, 255, 255, 255 - j * 60), width=5) for j in range(3)]
        if k == 5: dd.polygon([(300, 400), (600, 250), (600, 500)], fill=(245, 240, 220, 255), outline=(20, 24, 40, 255)); [dd.arc((600 + j * 60, 300 - j * 30, 760 + j * 60, 460 + j * 30), 300, 60, fill=(255, 255, 255, 255 - j * 50), width=6) for j in range(4)]; T(im, 'مخروط ورقي', 450, 580, 38)
    elif sec == 'rust':
        if k == 0: dd.rectangle((520, 280, 760, 420), fill=(130, 90, 70, 255)); T(im, 'صدأ', 640, 520, 80, ORG)
        if k == 1: drawn_items(im, ['wool', 'bottle', 'salt', 'jar', 'gloves'], 330, 150, 240); [T(im, nm, 150 + i * 240, 560, 30) for i, nm in enumerate(('صوف حديد', 'خل', 'ملح', 'كوب/علبة', 'قفازات'))]
        if k == 2: sp(im, 'bottle.png', 420, 340, .8, 60); sp(im, 'jar.png', 760, 360, .6); drawn_items(im, ['wool'], 360, 760)
        if k == 3: drawn_items(im, ['wool'], 340, 640); sp(im, 'gloves.png', 480, 340, 1.0); sp(im, 'gloves.png', 800, 340, 1.0, 0, True)
        if k == 4: sp(im, 'jar.png', 640, 360, .9); drawn_items(im, ['salt'], 560, 900); T(im, 'ماء + ملح', 640, 600, 44)
        if k == 5:
            sp(im, 'jar.png', 640, 360, .9); mix = ease(lt / d)
            for j in range(10): dd.arc((560 + j * 6, 330 + j * 3, 720 - j * 4, 420 - j * 2), 0, 300, fill=(int(160 - 20 * mix * 0 + (150 - 160) * mix + 40 * mix), int(160 - 80 * mix), int(170 - 120 * mix), 255), width=5)
            T(im, 'بعد ساعات: لون بني', 640, 600, 44, ORG)
        if k == 6: sp(im, 'gloves.png', 400, 340, 1.0); T(im, 'لا تتذوقوا شيئا', 880, 280, 44, RED); T(im, 'اغسلوا أيديكم', 880, 400, 44, GREEN)
    elif sec == 'magnet':
        if k == 0: sp(im, 'magnet.png', 640, 340, 1.0)
        if k == 1: drawn_items(im, ['nail', 'wire', 'battery', 'clips'], 330, 190, 300); [T(im, nm, 190 + i * 300, 560, 32) for i, nm in enumerate(('مسمار حديد', 'سلك نحاس معزول', 'بطارية صغيرة', 'مشابك ورق'))]
        if k >= 2:
            drawn_items(im, ['nail'], 340, 480); [dd.arc((330 + j * 14, 300, 410 + j * 14, 380), 90, 450, fill=(220, 130, 60, 255), width=6) for j in range(10 if k == 2 else 14)]
        if k == 3: drawn_items(im, ['battery'], 340, 900); dd.line((410, 380, 800, 440, 900, 400), fill=(220, 130, 60, 255), width=5); icon(im, 'icon_bolt.png', 620, 200, .6)
        if k == 4: drawn_items(im, ['clips'], 520, 400); [dd.rounded_rectangle((300 + j * 20, 400 - (60 if (lt * 2 + j) % 2 else 0), 316 + j * 20, 430 - (60 if (lt * 2 + j) % 2 else 0)), radius=4, outline=(220, 220, 230, 255), width=4) for j in range(4)]
        if k == 5: bar(im, 340, 560, 600, 44, 1 - u, RED, 'بضع ثوان فقط'); sp(im, 'gloves.png', 1000, 340, .7)
    elif sec == 'principles':
        cards = [('crate.png', 'كهرباء مخزنة + فوهة'), ('speaker.png', 'رنين وضغط'), ('jar.png', 'تآكل')]
        for i in range(3):
            x = 220 + i * 420
            if lt > i * .8 or k == i + 1: dd.rounded_rectangle((x - 180, 220, x + 180, 480), radius=24, fill=(20, 24, 40, 235), outline=GOLD + (255,) if k == i + 1 else (255, 255, 255, 120), width=5); sp(im, cards[i][0], x, 330, .35); T(im, cards[i][1], x, 520, 30)
        if k == 0: T(im, 'المبدأ فقط، لا التفاصيل', 640, 120, 54, GREEN)
    elif sec == 'invite':
        if k == 0: T(im, 'ابتكروا سلاحا', 640, 330, 100, GOLD)
        if k == 1: [T(im, nm, 640, 210 + i * 110, 52, GOLD if lt > i * .7 else (255, 255, 255)) for i, nm in enumerate(('ماذا يفعل؟', 'مبدأه العلمي', 'نقطة ضعفه'))]
        if k == 2: T(im, 'باسم صاحبه في الحلقات', 640, 340, 70, GREEN)
        if k == 3: T(im, 'خيالي فقط', 640, 340, 120, RED); redx(im, 640, 540, 40) if False else None
    elif sec == 'outro':
        if k == 0: T(im, 'الحلقة القادمة', 640, 330, 100, GOLD)
        if k == 1: put(im, badge(IX('جمهورية السحاب'), 190), W // 2, 300); T(im, 'قريبا', W // 2, 470, 54, GOLD)
        if k == 2:
            put(im, spr('trophy_white.png', 1.2 + .05 * math.sin(lt * 4), False, 0, 'kenney_icons'), W // 2, 230); T(im, 'المسابقة', W // 2, 420, 56, GOLD)
            for i, nm in enumerate(('لايكات', 'اشتراكات', 'تعليقات')): T(im, nm, 330 + i * 310, 520, 40)
    T(im, C, W // 2, 70, 44, GOLD); return im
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
    SR = 24000; a = np.zeros(int((MAIN + 1) * SR), np.float32)
    for i in range(len(LINES)):
        with wave.open(f'{WD}/v_{i:02d}.wav') as w: x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
        s0 = int(START[i] * SR); x = np.tanh(x * 2.2) * 0.95; a[s0:s0 + len(x)] += x[:len(a) - s0]
    a = np.clip(a, -1, 1)
    with wave.open(path, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a * 32767).astype(np.int16).tobytes())
if __name__ == '__main__':
    out = sys.argv[1]
    wav = out.replace('.mp4', '.wav'); mix(wav); NF = int(MAIN * FPS); print('frames', NF, round(MAIN, 1), flush=True)
    p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', wav, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '22', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', out], stdin=subprocess.PIPE)
    with Pool(4) as pool:
        for j, b in enumerate(pool.imap(frame, range(NF), chunksize=12)):
            p.stdin.write(b)
            if j % 300 == 0: print(j, flush=True)
    p.stdin.close(); p.wait(); print('done', out)
