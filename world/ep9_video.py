# Episode 9: unions, Cloud Republic & Saiko, Swords vs Tajour, Noryan's plan, Zarmi union, quiz. Map from canon.py only.
import numpy as np, math, subprocess, sys, os, json, wave, random
from PIL import Image, ImageDraw
from multiprocessing import Pool
import war_video as V
from war_video import canon, view, sc, chip, label, badge, put, spr, panel, boom, redx, tint, ease, font, W, H
from ep6_video import T, D, bar, stars, icon, particles
FPS = 10
canon.verify()
WD = V.SC + '/ep9'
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
IX = canon.idx; P = canon.pos
def ids(names): return [IX(n) for n in names if n in canon.IDX]
ZAM = ids(['جمهورية الأنهار', 'إمارة النعناع', 'إمارة الريحان', 'إمارة السوسن', 'جمهورية القرنفل', 'دوقية الكرمة', 'إمارة الشفق', 'سلطنة نخيلة', 'جزر اللؤلؤ', 'دوقية فيروزة', 'اتحاد البرق', 'إمارة سنابل', 'سلطنة رمالة', 'جمهورية نوريان', 'مملكة الصقيع'])
SHAN = ids(['جزر النوارس', 'مملكة الرعد', 'إمبراطورية الليل', 'مملكة البوم']); JAB3 = ids(['مملكة جبالون', 'مملكة العنبر', 'مملكة الدروع'])
ICE = [IX(n) for n in canon.NAMES if canon.CONT.get(n) == 'الجليد']
SWO, TAJ, NOR, BLU, MET = (IX(n) for n in ('مملكة السيوف', 'إمبراطورية تاجور', 'جمهورية نوريان', 'سلطنة النار الزرقا', 'إمبراطورية النيزك'))
GOLD = (255, 215, 90); RED = (255, 110, 100); BLUE = (120, 190, 255); GREEN = (130, 230, 150); ORG = (255, 150, 60)
CAP = {
 'intro': ['أخبار عالمنا: الحلقة 9', 'خيال وعلم حقيقي'],
 'unions': ['ما هو الاتحاد؟', 'الاتحاد الزموري: 15 دولة', 'اتحاد الشنجون: 4 دول', 'جبالون والعنبر والدروع', 'قريبا: اتحاد جديد'],
 'cloud': ['جمهورية السحاب', 'مدينة صغيرة وحدائق', 'سائل المدرجين', 'اختارت السلام', 'مجموعة بلا دولة تحتلها', 'النيزك تدمرها', '99 دولة'],
 'saiko': ['الناجي: سايكو', 'غير مؤكد 100%', 'قصر ملك النيزك', 'غضب بلا عقل', 'نهاية الملك', 'آخر مكان: مملكة السيوف'],
 'swords': ['السيوف في جفاف', 'مجرى مائي من البحر', 'تاجور تقول: لا', 'تصريح تاجور الرسمي', 'نيل ضخم آخر', 'تهديد بسده عن الجميع', 'الجفاف إلا تاجور', '3 قنابل نووية', 'نصف تاجور دمار', 'قارتها قوية: لا توسع'],
 's_desal': ['علم 1: التحلية', 'الملح يضر', 'التقطير', 'التناضح العكسي', 'تحتاج طاقة'],
 's_nile': ['علم 2: الأنهار', 'النهر والدلتا', 'الأرض الخصبة', 'السد يغير كل شيء', 'التحكم في النهر سلاح'],
 's_fallout': ['علم 3: آثار الانفجار', 'ضوء وحرارة وضغط', 'الغبار الإشعاعي', 'نصف العمر', 'الحماية'],
 'noryan': ['جمهورية نوريان', 'المركز السادس', 'السهم الحديدي الضخم', 'قارة الجبال تطفو', 'الشعرة: أرض رفيعة', 'المضخات هناك', 'الخطة: قطع الشعرة', 'القارة قد تغرق', 'لم تنفذ بعد', 'جيش خرافي', 'الصاروخ الكهربائي'],
 's_buoy': ['علم 4: الطفو', 'السفينة والحديد', 'قاعدة أرخميدس', 'الغواصة', 'قارة الجبال: خيال'],
 's_elec': ['علم 5: الكهرباء والأرض', 'طريق مغلق', 'الجهد بين القدمين', 'الصاروخ الكهربائي: خيال'],
 'rank': ['ترتيب القوة', '1 الذهب 2 الليل 3 النيزك', '6 نوريان 7 تاجور'],
 'zarmi': ['اتحاد الجمهورية الزارمية', 'قارة الجليد: 17 دولة', 'لا دولة خارج الاتحاد', 'علمه أزرق فاتح', '17 نجمة بالتساوي'],
 'quiz': ['فقرة التحديات', 'سؤال 1: كم قنبلة؟', 'الإجابة: 3', 'سؤال 2: الناجي؟', 'الإجابة: سايكو', 'سؤال 3: لون علم الزارمية؟', 'الإجابة: أزرق فاتح', 'سؤال 4: قاعدة الطفو؟', 'الإجابة: أرخميدس', 'تحدي التعليقات', 'تحدي الابتكار'],
 'recap': ['ملخص القصة', 'ملخص العلم'],
 'outro': ['الحلقة القادمة', 'المسابقة', 'اكتبوا رأيكم'],
}
for k, v in CAP.items(): assert len(v) == cnt[k], (k, len(v), cnt[k])
def star(d, cx, cy, r, col=(255, 255, 255, 255), rot=-90):
    pts = []
    for i in range(10):
        rr = r if i % 2 == 0 else r * .42; a = math.radians(rot + i * 36); pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    d.polygon(pts, fill=col)
def zflag(im, x, y, w, h):
    d = D(im); d.rectangle((x, y, x + w, y + h), fill=(135, 206, 250, 255), outline=(15, 20, 35, 255), width=5); cx, cy = x + w / 2, y + h / 2
    for i in range(10): a = i * 2 * math.pi / 10 - math.pi / 2; star(d, cx + math.cos(a) * h * .38, cy + math.sin(a) * h * .38, h * .06)
    for i in range(6): a = i * 2 * math.pi / 6 - math.pi / 2; star(d, cx + math.cos(a) * h * .20, cy + math.sin(a) * h * .20, h * .055)
    star(d, cx, cy, h * .10)
def cloud_still(k): return Image.open(f'{WD}/cloud_{"abc"[k]}.png').convert('RGBA').resize((W, H))
def worldview(w=2000): return view(1000, 575, w)
def pins(im, v, names, size=70):
    for n in names: put(im, badge(IX(n), size), *sc(P(n), v))
def figure(d, x, y, s=1.0, col=(15, 18, 30, 255)):
    d.ellipse((x - 22 * s, y - 120 * s, x + 22 * s, y - 76 * s), fill=col); d.polygon([(x - 34 * s, y - 70 * s), (x + 34 * s, y - 70 * s), (x + 22 * s, y), (x - 22 * s, y)], fill=col)
def scene(sec, k, lt, d):
    u = ease(lt / d); C = CAP[sec][k]
    if sec == 'intro':
        if k == 0: im, v = view(1000, 575, 2000 - 900 * u * .5); T(im, 'أخبار عالمنا', W // 2, 250, 120, GOLD); T(im, 'الحلقة 9', W // 2, 390, 80); return im
        im, v = panel(); T(im, 'خيال', 400, 330, 90, RED); T(im, 'علم حقيقي', 880, 330, 90, GREEN); T(im, C, W // 2, 70, 44, GOLD); return im
    if sec == 'unions':
        im, v = worldview(); grp = {1: (ZAM, (60, 200, 120)), 2: (SHAN, (255, 150, 60)), 3: (JAB3, (255, 215, 90)), 4: (ICE, (80, 220, 120))}.get(k)
        if grp: tint(im, v, grp[0], grp[1], .55 + .15 * math.sin(lt * 4))
        if k == 0:
            for i, n in enumerate(('مملكة جبالون', 'مملكة العنبر', 'مملكة الدروع')): put(im, badge(IX(n), 90), 380 + i * 260, 330)
            T(im, 'تعاون وتحالف', 640, 520, 60, GOLD)
        if k == 1: pins(im, v, ['جمهورية نوريان', 'سلطنة نخيلة', 'اتحاد البرق', 'مملكة الصقيع'], 76)
        if k == 2: pins(im, v, ['جزر النوارس', 'مملكة الرعد', 'إمبراطورية الليل', 'مملكة البوم'], 76)
        if k == 3: pins(im, v, ['مملكة جبالون', 'مملكة العنبر', 'مملكة الدروع'], 90)
        if k == 4: T(im, '؟', W // 2, 380, 220, GOLD)
        T(im, C, W // 2, 70, 44, GOLD); return im
    if sec == 'cloud':
        if k in (0, 1, 3): im = cloud_still(0 if k == 0 else (1 if k == 1 else 2)); put(im, badge(IX('جمهورية السحاب'), 120), 140, 160) if k == 0 else None
        elif k == 5: im = cloud_still(1); boom(im, lt, .3, 640, 360, 420); ov = Image.new('RGBA', (W, H), (255, 255, 255, int(220 * min(1, u * 1.2)))); im.alpha_composite(ov)
        else: im, v = panel()
        dd = D(im)
        if k == 2: drop = (70, 220, 120); dd.ellipse((540, 250, 740, 450), fill=drop + (255,), outline=(20, 24, 40, 255), width=6); T(im, 'سائل المدرجين', 640, 520, 60, GOLD); T(im, 'يذيب كل شيء في لحظة', 640, 600, 38, RED)
        if k == 3: T(im, 'اختارت السلام', 640, 600, 60, GREEN)
        if k == 4:
            put(im, badge(IX('جمهورية السحاب'), 150), 400, 330); arrow_x = 700
            for j in range(5): figure(dd, 760 + j * 90, 440 + (j % 2) * 10, .8, (90, 95, 115, 255))
            T(im, 'مجموعة بلا دولة', 800, 250, 44); T(im, '← تحتلها من الداخل', 800, 540, 44, RED)
        if k == 6: im, v = worldview(); T(im, '99 دولة', 640, 360, 150, GOLD)
        T(im, C, W // 2, 70, 44, GOLD); return im
    if sec == 'saiko':
        im, v = panel(); dd = D(im); dd.rectangle((0, 0, W, H), fill=(14, 16, 28, 255))
        if k == 0: dd.ellipse((440, 120, 840, 520), fill=(40, 46, 74, 255)); figure(dd, 640, 560, 2.2, (150, 160, 200, 255)); dd.line((700, 380, 820, 250), fill=(235, 238, 250, 255), width=8)
        if k == 1: dd.ellipse((440, 120, 840, 520), fill=(40, 46, 74, 255)); figure(dd, 640, 560, 2.2, (150, 160, 200, 255)); T(im, 'غير مؤكد 100%', 640, 220, 70, GOLD)
        if k == 2:
            dd.rectangle((380, 260, 900, 600), fill=(30, 34, 50, 255), outline=(180, 180, 190, 255), width=4); dd.polygon([(360, 260), (640, 130), (920, 260)], fill=(40, 44, 62, 255), outline=(180, 180, 190, 255)); [dd.rectangle((430 + j * 110, 340, 490 + j * 110, 420), fill=(240, 200, 100, 255)) for j in range(4)]; dd.rectangle((590, 480, 690, 600), fill=(10, 12, 20, 255)); T(im, 'قصر ملك النيزك', 640, 650, 44)
        if k == 3: dd.rectangle((0, 0, W, H), fill=(255 if int(lt * 8) % 2 == 0 else 40, 30, 30, 255) if False else (30, 8, 8, 255)); figure(dd, 640, 560, 2.4, (0, 0, 0, 255)); T(im, 'غضب بلا عقل', 640, 200, 70, RED)
        if k == 4: T(im, 'نهاية الملك', 640, 330, 100, (200, 200, 210)); T(im, 'لا تفاصيل', 640, 460, 44)
        if k == 5:
            im, v = view(1300, 400, 900); tint(im, v, [SWO], (255, 215, 90), .45); put(im, badge(SWO, 110), *sc(P('مملكة السيوف'), v)); T(im, 'آخر مكان شوهد فيه', 640, 140, 54, GOLD); T(im, '؟', 640, 560, 120, RED)
        T(im, C, W // 2, 70, 44, GOLD); return im
    if sec == 'swords':
        im, v = view(1290, 380, 1100); dd = D(im); S_, T_ = sc(P('مملكة السيوف'), v), sc(P('إمبراطورية تاجور'), v)
        if k in (0, 6): tint(im, v, [SWO] if k == 0 else [i for i in range(len(canon.NAMES)) if i != TAJ and canon.CONT.get(canon.NAMES[i])], (170, 110, 50), .45 if k == 0 else .25)
        put(im, badge(SWO, 100), *S_); put(im, badge(TAJ, 100), *T_); label(im, 'السيوف', S_[0], S_[1] + 62, 28); label(im, 'تاجور', T_[0], T_[1] + 62, 28)
        if k == 1: dd.polygon([(S_[0] - 60, S_[1] + 120), (S_[0] + 40, S_[1] + 120), (S_[0], S_[1] + 160)], fill=(70, 150, 235, 255)); T(im, 'مجرى مائي من البحر', 640, 600, 44, BLUE)
        if k == 2: redx(im, *T_, 80); T(im, 'تاجور: لا', 640, 600, 60, RED)
        if k == 3: icon(im, 'icon_scroll.png', 640, 330, .9); T(im, 'تصريح رسمي', 640, 560, 54, GOLD)
        if k == 4: dd.line((200, 600, 500, 520, 800, 580, 1100, 500), fill=(70, 150, 235, 255), width=24); T(im, 'نيل ضخم آخر', 640, 440, 60, BLUE); T(im, 'يصب في البحر', 640, 660, 40)
        if k == 5: dd.rectangle((600, 460, 680, 640), fill=(120, 120, 130, 255), outline=(20, 24, 40, 255), width=4); T(im, 'سد عن الجميع', 640, 400, 54, RED)
        if k == 6: T(im, 'جفاف للجميع إلا تاجور', 640, 600, 50, ORG)
        if k in (7, 8):
            for j in range(3):
                uu = max(0, min(1, (lt - j * .45) / 1.2)); p = (S_[0] + (T_[0] - S_[0]) * uu, S_[1] + (T_[1] - S_[1]) * uu - 150 * math.sin(math.pi * uu)); put(im, spr('missile_nuke.png', .3, False, -20), *p)
                if uu >= 1: boom(im, lt - j * .45 - 1.2, 0, T_[0] + (j - 1) * 50, T_[1] + 20, 200)
            if k == 8: tint(im, v, [TAJ], (20, 20, 20), .6); T(im, 'نصف الأرض دمار', 640, 640, 54, RED)
        if k == 9: arrow_ = None; dd.line((S_[0] + 40, S_[1], S_[0] + 200, S_[1]), fill=(255, 255, 255, 255), width=10); redx(im, S_[0] + 200, S_[1], 40); T(im, 'التوسع شبه مستحيل', 640, 620, 50, RED)
        T(im, C, W // 2, 70, 44, GOLD); return im
    im, v = panel(); dd = D(im)
    if sec == 's_desal':
        if k == 0: T(im, 'تحلية الماء', 640, 340, 110, BLUE)
        if k == 1: dd.rounded_rectangle((460, 260, 820, 460), radius=30, fill=(70, 150, 235, 255), outline=(20, 24, 40, 255), width=6); [dd.ellipse((500 + j * 55, 300 + (j % 2) * 40, 520 + j * 55, 320 + (j % 2) * 40), fill=(255, 255, 255, 255)) for j in range(6)]; T(im, 'ماء + ملح', 640, 520, 54)
        if k == 2:
            dd.rounded_rectangle((200, 340, 480, 500), radius=20, fill=(70, 150, 235, 255)); [dd.arc((260 + j * 60, 200 - j * 20, 340 + j * 60, 340), 200, 340, fill=(255, 255, 255, 255), width=8) for j in range(3)]; dd.rectangle((700, 240, 1000, 280), fill=(190, 230, 255, 255)); [drop_ for drop_ in ()]; T(im, 'تسخين ← بخار', 340, 560, 40); T(im, 'تبريد ← ماء عذب', 850, 360, 40, GREEN)
        if k == 3: dd.rectangle((560, 220, 600, 520), fill=(255, 255, 255, 255)); [dd.ellipse((380 + j * 30, 300 + (j % 2) * 60, 396 + j * 30, 316 + (j % 2) * 60), fill=(255, 190, 70, 255)) for j in range(5)]; [dd.ellipse((660 + j * 30, 300 + (j % 2) * 60, 680 + j * 30, 320 + (j % 2) * 60), fill=(70, 150, 235, 255)) for j in range(4)]; T(im, 'غشاء: يحبس الملح ويمرر الماء', 640, 580, 40)
        if k == 4: icon(im, 'icon_bolt.png', 640, 330, 1.4); T(im, 'طاقة كبيرة = كلفة', 640, 540, 60, GOLD)
    elif sec == 's_nile':
        if k == 0: T(im, 'الأنهار', 640, 340, 110, BLUE)
        if k >= 1:
            dd.rectangle((0, 520, W, H), fill=(70, 150, 235, 255)); dd.line((100, 120, 300, 260, 480, 340, 640, 520), fill=(70, 150, 235, 255), width=26)
            if k in (1, 2): dd.polygon([(640, 520), (480, 700), (800, 700)], fill=(150, 110, 60, 255)); T(im, 'دلتا', 640, 640, 40)
            if k == 2: [dd.ellipse((520 + (j % 6) * 40, 560 + (j // 6) * 36, 540 + (j % 6) * 40, 580 + (j // 6) * 36), fill=(70, 200, 100, 255)) for j in range(12)]; T(im, 'طين + ماء = زراعة', 960, 300, 44, GREEN)
            if k == 3: dd.rectangle((420, 300, 470, 420), fill=(130, 130, 140, 255), outline=(20, 24, 40, 255), width=4); T(im, 'سد', 445, 270, 40, RED)
            if k == 4: T(im, 'النهر قوة', 640, 220, 70, GOLD)
    elif sec == 's_fallout':
        if k == 0: T(im, 'آثار الانفجار', 640, 340, 100, ORG)
        if k == 1: boom(im, lt % 1.2, 0, 640, 360, 300); T(im, 'ضوء + حرارة + ضغط', 640, 600, 50)
        if k == 2: [dd.ellipse((240 + j * 90 + 30 * math.sin(lt * 2 + j), 220 + (j % 3) * 70, 340 + j * 90, 320 + (j % 3) * 70), fill=(150, 150, 160, 190)) for j in range(9)]; arrow_x = None; dd.line((200, 540, 1000, 540), fill=(255, 255, 255, 255), width=8); T(im, 'غبار مشع مع الرياح', 640, 620, 48)
        if k == 3: bar(im, 260, 340, 760, 50, 1 - .8 * u, ORG, 'يضعف ببطء: سنين'); T(im, 'نصف العمر', 640, 250, 60, GOLD)
        if k == 4: dd.rectangle((460, 280, 820, 520), fill=(110, 115, 130, 255), outline=(20, 24, 40, 255), width=6); T(im, 'ابتعد واحتمِ داخل مبنى ثقيل', 640, 600, 44, GREEN)
    elif sec == 'noryan':
        v2 = view(1000, 420, 1300); im, v = v2; dd = D(im); Nn, Bb, Tt = sc(P('جمهورية نوريان'), v), sc(P('سلطنة النار الزرقا'), v), sc(P('إمبراطورية تاجور'), v)
        put(im, badge(NOR, 100), *Nn); label(im, 'نوريان', Nn[0], Nn[1] + 62, 28)
        if k in (4, 5, 6, 7, 8): put(im, badge(BLU, 90), *Bb); put(im, badge(TAJ, 90), *Tt)
        if k == 1: tint(im, v, [NOR], (255, 215, 90), .5)
        if k == 2: dd.polygon([(640, 210), (660, 350), (640, 330), (620, 350)], fill=(150, 155, 170, 255), outline=(20, 24, 40, 255)); dd.rectangle((634, 330, 646, 560), fill=(150, 155, 170, 255), outline=(20, 24, 40, 255), width=3); T(im, 'سهم حديدي ضخم', 640, 620, 50, GOLD)
        if k >= 3 and k <= 8: dd.arc((Bb[0] - 300, Bb[1] - 60, Bb[0] + 300, Bb[1] + 160), 20, 160, fill=(70, 150, 235, 255), width=10)
        if k == 4: dd.line((Tt[0] + 30, Tt[1] + 20, Bb[0] - 30, Bb[1] - 20), fill=(255, 215, 90, 255), width=5); T(im, 'الشعرة', (Tt[0] + Bb[0]) / 2, (Tt[1] + Bb[1]) / 2 - 40, 40, GOLD)
        if k == 5: dd.rectangle((Bb[0] - 20, Bb[1] + 30, Bb[0] + 20, Bb[1] + 90), fill=(130, 130, 140, 255), outline=(20, 24, 40, 255), width=3); T(im, 'مضخات الطفو', Bb[0], Bb[1] + 130, 34, BLUE)
        if k in (6, 7):
            yy = Bb[1] - 300 + 280 * min(1, lt / max(.5, d * .7)); dd.polygon([(Bb[0], yy + 70), (Bb[0] + 14, yy), (Bb[0] - 14, yy)], fill=(150, 155, 170, 255), outline=(20, 24, 40, 255)); dd.rectangle((Bb[0] - 5, yy - 60, Bb[0] + 5, yy), fill=(150, 155, 170, 255)); T(im, 'ينزل من فوق', Bb[0] + 150, Bb[1] - 100, 36, RED)
            if k == 7: dd.rectangle((0, 560, W, H), fill=(70, 150, 235, int(160 * u))); T(im, 'غرق وفيضانات', 640, 600, 54, RED)
        if k == 8: T(im, 'لم تُنفَّذ بعد', 640, 620, 60, GOLD)
        if k == 9: im, v = panel(); dd = D(im); [dd.rounded_rectangle((220 + j * 270, 260, 440 + j * 270, 400), radius=24, fill=(20, 24, 40, 235), outline=(255, 215, 90, 255), width=4) for j in range(3)]; [T(im, nm, 330 + j * 270, 330, 34) for j, nm in enumerate(('سيارات طائرة', 'أسلحة كهربائية', 'جيش خرافي'))]
        if k == 10: im, v = panel(); dd = D(im); dd.line((300, 500, 980, 500), fill=(120, 120, 130, 255), width=14); [dd.arc((300 + j * 120, 440, 380 + j * 120, 560), 200, 340, fill=(255, 235, 90, 255), width=6) for j in range(6)]; icon(im, 'icon_bolt.png', 640, 300, 1.3); T(im, 'يصعق من يقف على الأرض', 640, 620, 44, RED)
    elif sec == 's_buoy':
        if k == 0: T(im, 'الطفو', 640, 340, 110, BLUE)
        if k in (1, 2):
            dd.rectangle((0, 460, W, H), fill=(70, 150, 235, 255)); dd.polygon([(420, 380), (860, 380), (800, 480), (480, 480)], fill=(130, 135, 150, 255), outline=(20, 24, 40, 255)); dd.rectangle((600, 300, 640, 380), fill=(200, 200, 215, 255))
            if k == 2: dd.line((640, 520, 640, 640), fill=(255, 110, 100, 255), width=10); dd.line((540, 520, 540, 420), fill=(130, 230, 150, 255), width=10); T(im, 'الوزن ↓', 640, 680, 34, RED); T(im, 'الدفع ↑', 540, 390, 34, GREEN)
        if k == 3: dd.rectangle((0, 380, W, H), fill=(70, 150, 235, 255)); dd.rounded_rectangle((420, 450, 860, 540), radius=40, fill=(90, 95, 115, 255), outline=(20, 24, 40, 255), width=4); T(im, 'خزانات ماء / هواء', 640, 620, 44)
        if k == 4: dd.rectangle((0, 460, W, H), fill=(70, 150, 235, 255)); dd.polygon([(300, 380), (980, 380), (900, 480), (380, 480)], fill=(120, 110, 90, 255), outline=(20, 24, 40, 255)); [dd.polygon([(420 + j * 90, 380), (470 + j * 90, 300), (520 + j * 90, 380)], fill=(100, 100, 110, 255)) for j in range(5)]; T(im, 'مضخات ضخمة (خيال)', 640, 640, 44, GOLD)
    elif sec == 's_elec':
        if k == 0: T(im, 'الكهرباء والأرض', 640, 340, 90, ORG)
        if k == 1: dd.ellipse((400, 260, 880, 520), outline=(255, 235, 90, 255), width=8); icon(im, 'icon_bolt.png', 640, 390, .9); T(im, 'تحتاج طريقا مغلقا', 640, 600, 50)
        if k == 2: [dd.ellipse((640 - 60 * (j + 1), 520 - 20 * (j + 1), 640 + 60 * (j + 1), 520 + 20 * (j + 1)), outline=(255, 235, 90, 255 - j * 50), width=5) for j in range(4)]; dd.rectangle((590, 380, 625, 520), fill=(90, 95, 115, 255)); dd.rectangle((655, 380, 690, 520), fill=(90, 95, 115, 255)); T(im, 'فرق جهد بين القدمين', 640, 640, 44)
        if k == 3: T(im, 'خيال: أقوى بكثير من الحقيقة', 640, 340, 60, RED)
    elif sec == 'rank':
        rows = [('1', 'الذهب'), ('2', 'الليل'), ('3', 'النيزك'), ('4', 'الجليد الأبدي'), ('5', 'اتحاد الحديد'), ('6', 'جمهورية نوريان'), ('7', 'إمبراطورية تاجور')]
        n = [1, 5, 7][k]
        for i in range(n): y = 170 + i * 66; hl = (k == 2 and i >= 5); dd.rounded_rectangle((300, y - 26, 980, y + 26), radius=14, fill=(255, 215, 90, 90) if hl else (20, 24, 40, 220), outline=(255, 215, 90, 255) if hl else None, width=4); dd.text((950, y), rows[i][0], font=font(32), fill=GOLD, anchor='mm'); dd.text((900, y), rows[i][1], font=font(30), fill=(255, 255, 255), anchor='rm')
        if k == 0: T(im, 'أقوى الدول', 640, 340, 100, GOLD)
    elif sec == 'zarmi':
        im, v = worldview(); dd = D(im)
        if k == 0: tint(im, v, ICE, (80, 220, 120), .5); T(im, 'اتحاد الجمهورية الزارمية', 640, 340, 70, GOLD)
        if k == 1: tint(im, v, ICE, (80, 220, 120), .6); T(im, '17 دولة', 640, 360, 150, GOLD)
        if k == 2: tint(im, v, ICE, (80, 220, 120), .6); T(im, 'كل قارة الجليد', 640, 360, 80, GOLD)
        if k == 3: im, v = panel(); zflag(im, 240, 140, 800, 460); T(im, 'علم أزرق فاتح', 640, 650, 50, GREEN)
        if k == 4: im, v = panel(); zflag(im, 140, 40, 1000, 640); T(im, '10 + 6 + 1 = 17 نجمة', 640, 700, 40, GOLD)
    elif sec == 'quiz':
        titles = {0: ('التحديات', GOLD), 1: ('كم قنبلة؟', BLUE), 2: ('3', GREEN), 3: ('من الناجي؟', BLUE), 4: ('سايكو', GREEN), 5: ('لون العلم؟', BLUE), 6: ('أزرق فاتح', GREEN), 7: ('قاعدة الطفو؟', BLUE), 8: ('أرخميدس', GREEN), 9: ('تاجور: تسد أم تفتح؟', ORG), 10: ('ابتكر سلاحا', GOLD)}
        tx, col = titles[k]; T(im, tx, 640, 330, 110 if len(tx) < 8 else 70, col)
        if k in (1, 3, 5, 7): bar(im, 340, 520, 600, 40, 1 - u, ORG, 'فكّروا')
        if k == 6: zflag(im, 500, 440, 280, 160)
    elif sec == 'recap':
        T(im, ['الاتحادات + السحاب + سايكو + السيوف + نوريان', 'التحلية، الأنهار، الغبار، الطفو، الكهرباء'][k], 640, 330, 46, GOLD)
    elif sec == 'outro':
        if k == 0: T(im, 'ماذا ستفعل نوريان؟', 640, 330, 80, GOLD)
        if k == 1: put(im, spr('trophy_white.png', 1.2 + .05 * math.sin(lt * 4), False, 0, 'kenney_icons'), W // 2, 230); T(im, 'المسابقة', W // 2, 420, 56, GOLD); [T(im, nm, 330 + i * 310, 520, 40) for i, nm in enumerate(('لايكات', 'اشتراكات', 'تعليقات'))]
        if k == 2: T(im, 'اكتبوا رأيكم', 640, 330, 100, GOLD)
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
    SR = 24000; a = np.zeros(int((MAIN + 1) * SR), np.float32); rg = np.random.default_rng(9)
    def add(t0, x):
        s0 = int(t0 * SR)
        if 0 <= s0 < len(a): e = min(len(a), s0 + len(x)); a[s0:e] += x[:e - s0]
    def noise(dur, decay, f=None, vol=.3):
        n = int(dur * SR); z = rg.standard_normal(n) * np.exp(-np.arange(n) / (n * decay))
        if f: z = z * .5 + np.sin(2 * np.pi * f * np.arange(n) / SR) * np.exp(-np.arange(n) / (n * decay)) * .8
        return (z * vol).astype(np.float32)
    for i in range(len(LINES)):
        with wave.open(f'{WD}/v_{i:02d}.wav') as w: x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
        add(START[i], np.tanh(x * 2.2) * 0.95)
    def at(sec, k): return next(START[i] for i in range(len(LINES)) if SEC[i] == sec and KIDX[i] == k)
    add(at('cloud', 5) + .3, noise(1.0, .25, 50, .6)); add(at('swords', 7) + .6, noise(1.0, .25, 55, .6)); add(at('swords', 7) + 1.4, noise(.9, .25, 60, .5)); add(at('noryan', 6) + .9, noise(.8, .25, 70, .5)); add(at('saiko', 3) + .3, noise(.5, .2, 80, .35))
    for j in range(5): add(at('s_elec', 2) + .2 + j * .4, noise(.12, .3, 1500, .15))
    for k in range(1, 4): add(at('quiz', 2 * k) + .1, noise(.2, .3, 900, .2))
    a = np.clip(a, -1, 1)
    with wave.open(path, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a * 32767).astype(np.int16).tobytes())
if __name__ == '__main__':
    out = sys.argv[1]
    if len(sys.argv) > 2 and sys.argv[2] == 'sheet':
        N = len(LINES); sh = Image.new('RGB', (6 * 320, ((N + 5) // 6) * 180))
        for i in range(N):
            try: im = scene(SEC[i], KIDX[i], min(SCD[i] * .7, 1.8), SCD[i])
            except Exception as e: print(i, SEC[i], KIDX[i], repr(e)); continue
            sh.paste(im.convert('RGB').resize((320, 180)), ((i % 6) * 320, (i // 6) * 180))
        h = sh.height; sh.crop((0, 0, 1920, h // 2)).save(out + '_A.png'); sh.crop((0, h // 2, 1920, h)).save(out + '_B.png'); sys.exit()
    wav = out.replace('.mp4', '.wav'); mix(wav); NF = int(MAIN * FPS); print('frames', NF, round(MAIN, 1), flush=True)
    p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', wav, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '22', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', out], stdin=subprocess.PIPE)
    with Pool(4) as pool:
        for j, b in enumerate(pool.imap(frame, range(NF), chunksize=12)):
            p.stdin.write(b)
            if j % 300 == 0: print(j, flush=True)
    p.stdin.close(); p.wait(); print('done', out)
