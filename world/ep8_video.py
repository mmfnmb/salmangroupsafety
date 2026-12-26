# Episode 8: Gold's weapons, Jabalon's Echo cannon, Meteor's secret. Positions from canon.py only.
import numpy as np, math, subprocess, sys, os, json, wave, random
from PIL import Image, ImageDraw
from multiprocessing import Pool
import war_video as V
from war_video import canon, view, sc, chip, label, badge, put, spr, panel, boom, redx, ease, font, W, H
from ep6_video import T, D, bar, stars, icon, particles
FPS = 10
canon.verify()
WD = V.SC + '/ep8'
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
GOLD_I, MET_I, JAB_I, GF_I = IX('إمبراطورية الذهب'), IX('إمبراطورية النيزك'), IX('مملكة جبالون'), IX('مملكة الغابة الخضرا')
GOLD = (255, 215, 90); RED = (255, 110, 100); BLUE = (120, 190, 255); GREEN = (130, 230, 150); ORG = (255, 150, 60)
CAP = {
 'intro': ['أخبار عالمنا: الحلقة 8', 'سلاح الذهب المخفي', 'خيال وعلم حقيقي'],
 'gold': ['ثروة الذهب للجيش', 'تكنولوجيا عالية', 'جبالون وسرعة الصوت', 'موارد مستوردة'],
 'probe': ['أول مركبة بلا بشر', 'ما معنى بلا بشر؟', 'أطول سفرا وأقل تكلفة'],
 'meteor': ['5,000 قاتل من النيزك', 'ينقصون السكان والموارد', 'سكان الذهب قلّوا', 'النيزك تخفي كل شيء'],
 'spies': ['جواسيس الذهب', 'عرفت الحقيقة', 'فسخ العهد: بدء الحرب', 'سلاح مخفي'],
 'reveal': ['المدفع المغناطيسرامي', 'كيف يعمل؟'],
 'cannon': ['الشكل: أنابيب حلزونية', 'قطعة مستديرة تولّد كهرباء', 'جزء كجزء المسدس', 'الانشطار النووي', 'محطة كهرباء: كهرباء مخزنة', 'تدور في الأنابيب وتتراكم', 'تتجمع مثل شحن البطارية', 'أنابيب دقيقة جدا', 'قطعة حديد مسطحة قوية', 'فتحة صغيرة تتسع', 'تُخرج الطاقة دفعة واحدة', 'يتطاير أو يتقطع', 'غاز سام'],
 'charge': ['من أين الكهرباء؟', 'تمتص الشمس والرياح والضوء', 'شحن 5 ثوان', 'انشطار تلقائي: قاعدة خيالية', 'محدود: حوالي 100 سنة'],
 'types': ['أنواع حسب الحجم', 'أكبر وأثقل = أقوى', 'نوع مرض ثم موت', 'نوع حرق فوري', 'المدى تقريبي دائما'],
 'tank': ['نفس النظام في الدبابات', 'طلق (قذيفة) في الأنبوبة', 'الأسلاك تشحن الطلق', 'تنفجر عند الاصطدام', 'مدى كبير جدا', 'تُدفع بطاقة هائلة'],
 'casing': ['غلاف حديد ضخم', 'لو انفجرت داخله: يتشوه فقط', 'مقياس حرارة بعد 15 ثانية', 'احتكاك الهواء يرفع الحرارة', 'الغلاف يسقط بعيدا'],
 'rust': ['الصدأ الحي (الذهب)', 'ميكروبات تدخل الشقوق', 'الحديد يتفتت من الداخل', 'رطوبة وحمض رش', 'خفيف على الناس: الحمض هو الخطر', 'الجيش يحمي نفسه', 'غلاف حديد بلا شقوق'],
 'echo': ['مدفع الصدى (جبالون)', 'نبضة مغناطيسية + حرارة + سرعة صوت', 'كسر حاجز الصوت: دوي وضغط', 'أجهزة تتعطل وزجاج يتكسر', 'نجاح حوالي 50%', 'القفص المعدني لا يحمي من الحرارة', 'أكبر بعشر أضعاف للمدى البعيد', 'الصوت يضعف مع المسافة والرياح', 'سلاح دفاعي على الحدود'],
 'secret': ['سر النيزك', 'مادة القمر', 'تضاعف أي شيء إلا النبات', 'تأثير مخيف على الجلد', 'عينة مادة مضادة', 'التكاثر: قاعدة خيالية', 'صواريخ تمحو دولة', 'الصاروخ لم يرجع بعد'],
 's_nozzle': ['علم 1: الفوهة', 'فوهة دي لافال', 'ضيقة ثم واسعة', 'السرعة = قوة الدفع', 'في المدفع الخيالي'],
 's_rad': ['علم 2: الإشعاع', 'أشعة لا نراها', 'تؤذي الخلايا', 'تُوقف بحواجز ثقيلة', 'غبار مشع بعد المعركة'],
 's_power': ['علم 3: تخزين الكهرباء', 'المكثف', 'الشمس والرياح', 'لا طاقة لا نهائية', 'غلاف يسقط: الساببوت'],
 's_res': ['علم 4: الرنين', 'تردد طبيعي', 'كسر حاجز الصوت', 'حرارة ونبضة تتلف الدوائر'],
 's_corr': ['علم 5: الصدأ', 'حديد + أكسجين + ماء', 'بكتيريا تسرّع الصدأ', 'الدهان والزنك'],
 's_anti': ['علم 6: المادة المضادة', 'تتحول كلها لطاقة', '1 جرام = 43 كيلوطن', 'تُحفظ في مجال مغناطيسي', 'التكاثر خيالي'],
 'weak': ['نقاط الضعف', 'تبريد', 'ارتداد', 'درع ثقيل', 'قلة المقاتلين'],
 'recap': ['ملخص: الذهب', 'جبالون والنيزك', 'علم وخيال'],
 'outro': ['هل يرجع الصاروخ؟', 'قريبا: جمهورية السحاب', 'حلقة جانبية: تجارب آمنة', 'المسابقة'],
}
for k, v in CAP.items(): assert len(v) == cnt[k], (k, len(v), cnt[k])
def mapv(cx=880, cy=925, w=640): return view(cx, cy, w)
def flag(im, v, name_idx, pos, size=100): put(im, badge(name_idx, size), *sc(pos, v))
def weapon(im, st, lt):
    # st = how many parts are shown (0..9); horizontal weapon drawing
    d = D(im); o = (20, 24, 40, 255)
    if st >= 1:
        for i in range(8): x = 330 + i * 70; d.arc((x, 260, x + 90, 400), 180, 360, fill=(190, 195, 210, 255), width=14); d.arc((x + 35, 260, x + 125, 400), 0, 180, fill=(150, 155, 170, 255), width=14)
    if st >= 2: d.ellipse((120, 270, 280, 430), fill=(120, 125, 140, 255), outline=o, width=6); d.text((200, 350), 'نواة', font=font(30), fill=(255, 255, 255), anchor='mm')
    if st >= 4:
        r = 30 + 8 * math.sin(lt * 6); d.ellipse((200 - r, 350 - r, 200 + r, 350 + r), fill=(255, 190, 60, 255))
    if st >= 5: d.rounded_rectangle((120, 470, 300, 560), radius=14, fill=(60, 120, 200, 255), outline=o, width=5); label(im, 'محطة كهرباء', 210, 515, 26); d.line((200, 430, 200, 470), fill=(255, 220, 90, 255), width=8)
    if st >= 6: [d.ellipse((330 + ((lt * 200 + j * 90) % 560) - 7, 330 + (j % 2) * 40 - 7, 330 + ((lt * 200 + j * 90) % 560) + 7, 330 + (j % 2) * 40 + 7), fill=(255, 235, 90, 255)) for j in range(5)]
    if st >= 8: d.polygon([(900, 340), (1000, 300), (1000, 400), (900, 360)], fill=(110, 115, 130, 255), outline=o); d.polygon([(1000, 300), (1200, 190), (1200, 510), (1000, 400)], fill=(150, 155, 170, 255), outline=o, width=5)
    if st >= 9: [d.polygon([(1200, 350), (1280, 350 - 90 + j * 45), (1280, 350 - 90 + j * 45 + 20)], fill=(255, 190, 70, 180)) for j in range(5)]
def tank(im, x, y, s=.5, flip=False): put(im, spr('tank2_heavy_gold.png', s, flip), x, y)
def sci_title(im, text): T(im, text, W // 2, 140, 60, GOLD)
def scene(sec, k, lt, d):
    u = ease(lt / d); C = CAP[sec][k]
    if sec == 'intro':
        if k == 0: im, v = view(1000, 575, 2000 - 900 * u * .5); T(im, 'أخبار عالمنا', W // 2, 250, 120, GOLD); T(im, 'الحلقة 8', W // 2, 390, 80); T(im, 'سلاح الذهب المخفي', W // 2, 500, 56, RED); return im
        im, v = panel(); T(im, 'خيال' if k == 2 else 'سلاح مخفي', W // 2, 330, 120, RED if k == 1 else GOLD)
        if k == 2: T(im, 'والعلم الحقيقي نذكره بوضوح', W // 2, 470, 44, GREEN)
        T(im, C, W // 2, 70, 44, GOLD); return im
    if sec in ('gold', 'probe', 'meteor', 'spies'):
        im, v = mapv(); flag(im, v, GOLD_I, P('إمبراطورية الذهب'), 110); flag(im, v, MET_I, P('إمبراطورية النيزك'), 110); flag(im, v, JAB_I, P('مملكة جبالون'), 90)
        for n, nm in ((GOLD_I, 'الذهب'), (MET_I, 'النيزك'), (JAB_I, 'جبالون')): p = P(canon.NAMES[n]); label(im, nm, *sc((p[0], p[1] + 50), v), 28)
        dd = D(im)
        if sec == 'gold':
            if k == 0: icon(im, 'icon_bolt.png', *sc((P('إمبراطورية الذهب')[0], P('إمبراطورية الذهب')[1] - 80), v), 1.0); tank(im, *sc((P('إمبراطورية الذهب')[0] + 40, P('إمبراطورية الذهب')[1] + 80), v), .25)
            if k == 2: T(im, 'سرعة الصوت', *sc((P('مملكة جبالون')[0], P('مملكة جبالون')[1] - 70), v), 30, GOLD)
            if k == 3: [dd.rectangle((1100 - j * 50 + 6 * math.sin(lt * 3 + j), 560, 1140 - j * 50, 600), fill=(150, 110, 60, 255), outline=(20, 24, 40, 255), width=3) for j in range(3)]; T(im, 'موارد مستوردة', 1000, 640, 34)
        if sec == 'probe':
            if k == 0 or k == 2:
                dd.polygon([(500, 360), (700, 360), (780, 300), (700, 240), (500, 240)], fill=(230, 235, 245, 255), outline=(20, 24, 40, 255)); dd.polygon([(500, 240), (440, 200), (470, 300)], fill=(235, 70, 60, 255)); T(im, 'بلا بشر', 640, 300, 40, (20, 24, 40))
            if k == 1: dd.rounded_rectangle((520, 230, 760, 380), radius=30, fill=(20, 24, 40, 235)); T(im, 'تُقاد من بعيد أو تعمل وحدها', 640, 305, 30)
        if sec == 'meteor':
            a, b = sc(P('إمبراطورية النيزك'), v), sc(P('إمبراطورية الذهب'), v)
            if k in (0, 1):
                for j in range(14): uu = (lt * .35 + j * .07) % 1; dd.ellipse((a[0] + (b[0] - a[0]) * uu - 8, a[1] - 40 + (b[1] - a[1]) * uu - 8, a[0] + (b[0] - a[0]) * uu + 8, a[1] - 40 + (b[1] - a[1]) * uu + 8), fill=(235, 70, 60, 255))
                T(im, '5,000 قاتل', 640, 140, 54, RED)
            if k == 2: bar(im, 340, 140, 600, 44, .25, RED, 'سكان الذهب: قلّوا جدا')
            if k == 3: T(im, '؟', *sc(P('إمبراطورية النيزك'), v), 90, GOLD)
        if sec == 'spies':
            g = sc(P('إمبراطورية الذهب'), v)
            if k == 0: dd.ellipse((g[0] - 60, g[1] - 60, g[0] + 60, g[1] + 60), outline=(255, 255, 255, 255), width=8); dd.line((g[0] + 40, g[1] + 40, g[0] + 100, g[1] + 100), fill=(255, 255, 255, 255), width=10); T(im, 'جواسيس', g[0], g[1] - 120, 40, GOLD)
            if k == 1: T(im, 'عرفت الحقيقة', 640, 150, 60, GREEN)
            if k == 2: icon(im, 'icon_scroll.png', 640, 330, .9); redx(im, 640, 330, 80); boom(im, lt, .3, 640, 330, 160)
            if k == 3: T(im, 'سلاح مخفي', 640, 160, 70, RED)
        T(im, C, W // 2, 70, 44, GOLD); return im
    im, v = panel(); dd = D(im)
    if sec == 'reveal':
        T(im, 'المدفع المغناطيسرامي', W // 2, 300, 80, GOLD) if k == 0 else T(im, 'خطوة خطوة', W // 2, 300, 100, BLUE)
    elif sec == 'cannon':
        st = [1, 2, 2, 4, 5, 6, 6, 7, 8, 9, 9, 9, 9][k]; weapon(im, st, lt)
        if k == 11: dd.ellipse((1100, 530, 1160, 590), fill=(255, 215, 175, 255)); dd.line((1130, 590, 1190, 640), fill=(255, 215, 175, 255), width=14)
        if k == 12: put(im, spr('gas_cloud.png', .45), 1100, 300)
    elif sec == 'charge':
        weapon(im, 5, lt)
        if k in (1, 2):
            sun_x, sun_y = 700, 130; dd.ellipse((sun_x - 40, sun_y - 40, sun_x + 40, sun_y + 40), fill=GOLD + (255,)); [dd.line((sun_x, sun_y + 40, 330 + j * 90, 330), fill=(255, 230, 120, 160), width=5) for j in range(4)]
        if k == 2: bar(im, 340, 620, 600, 44, u, GREEN, 'شحن: 5 ثوان')
        if k == 3: T(im, '∞', 900, 560, 140, RED); T(im, 'خيال', 900, 650, 40, RED)
        if k == 4: bar(im, 340, 620, 600, 44, 1.0, BLUE, 'يكفي حوالي 100 سنة')
    elif sec == 'types':
        if k in (0, 1):
            for i, (s, nm) in enumerate(((.5, '5 متر'), (.8, 'أقوى'), (1.2, 'أقوى وأثقل'))): x = 240 + i * 400; dd.rounded_rectangle((x - 60 * s - 20, 380 - 50 * s, x + 60 * s + 20, 380 + 50 * s), radius=14, fill=(150, 155, 170, 255), outline=(20, 24, 40, 255), width=4); T(im, nm, x, 540, 34)
        if k == 2: dd.rounded_rectangle((300, 260, 980, 460), radius=20, fill=(20, 24, 40, 220)); T(im, 'إشعاع ← مرض ← موت', 640, 360, 56, GREEN)
        if k == 3: dd.rounded_rectangle((300, 260, 980, 460), radius=20, fill=(20, 24, 40, 220)); T(im, 'حرارة هائلة ← حرق فوري', 640, 360, 56, ORG); boom(im, lt % 1.2, 0, 640, 520, 200)
        if k == 4: T(im, 'مئة متر؟ تسعون؟ لا رقم ثابت', 640, 340, 56, GOLD)
    elif sec == 'tank':
        tank(im, 330, 480, .75)
        if k >= 1: dd.rounded_rectangle((520, 410, 880, 450), radius=18, fill=(150, 155, 170, 255), outline=(20, 24, 40, 255), width=4)
        if k >= 1: dd.ellipse((820, 415, 860, 445), fill=ORG + (255,))
        if k == 2: [dd.line((860, 430, 940 + j * 40, 400 + j * 15), fill=(255, 235, 90, 255), width=5) for j in range(3)]
        if k == 3: [boom(im, (lt + j * .5) % 1.4, 0, 1000 + j * 60, 540, 150) for j in range(2)]
        if k == 4: dd.line((880, 430, 1240, 300), fill=(255, 255, 255, 200), width=6); T(im, 'مدى كبير', 1060, 300, 36)
        if k == 5: dd.rounded_rectangle((520, 350, 1000, 400), radius=20, fill=(60, 120, 200, 255)); T(im, 'مرحلة دفع إضافية', 760, 375, 28)
    elif sec == 'casing':
        dd.ellipse((440, 260, 840, 460), fill=(110, 115, 130, 255), outline=(20, 24, 40, 255), width=8); dd.ellipse((540, 320, 740, 400), fill=ORG + (255,), outline=(20, 24, 40, 255), width=4); T(im, 'الطلقة', 640, 360, 30, (20, 20, 20)) if False else label(im, 'الطلقة', 640, 360, 30)
        if k == 1: boom(im, lt, .2, 640, 360, 150); T(im, 'يتشوه فقط، ولا شيء يخرج', 640, 560, 40, GREEN)
        if k == 2: dd.rounded_rectangle((540, 540, 740, 600), radius=14, fill=(20, 24, 40, 235)); label(im, '15 ثانية', 640, 570, 38)
        if k == 3: [dd.arc((420 - j * 14, 240 - j * 14, 860 + j * 14, 480 + j * 14), 200, 340, fill=(255, 150, 60, 255 - j * 70), width=6) for j in range(3)]; T(im, 'الاحتكاك يسخّن', 640, 580, 38, ORG)
        if k == 4: dd.ellipse((440, 260 + 260 * u, 840, 460 + 260 * u), fill=(110, 115, 130, 255), outline=(20, 24, 40, 255), width=8) if lt > .2 else None; T(im, 'يسقط بعيدا (حوالي 30 م من الدبابة)', 640, 640, 34)
    elif sec == 'rust':
        put(im, badge(GOLD_I, 80), 120, 140)
        if k in (0, 1, 2):
            dd.rectangle((380, 300, 900, 440), fill=(120, 125, 140, 255), outline=(20, 24, 40, 255), width=6)
            if k >= 1: [dd.ellipse((420 + j * 40, 320 + (j % 3) * 36, 436 + j * 40, 336 + (j % 3) * 36), fill=(60, 220, 120, 255)) for j in range(12)]
            if k >= 2: [dd.rectangle((380 + j * 52, 300, 420 + j * 52, 440), fill=(150, 80, 40, int(255 * u))) for j in range(0, 10, 2)]
        if k == 3: T(im, 'عينة رطوبة + حمض رش', 640, 330, 54, ORG)
        if k == 4: T(im, 'الميكروب: هرش خفيف', 640, 280, 50, GREEN); T(im, 'الحمض: يحرق الجلد والعينين', 640, 400, 50, RED)
        if k == 5: dd.ellipse((560, 240, 720, 400), fill=(255, 215, 175, 255)); dd.rounded_rectangle((540, 380, 740, 560), radius=40, fill=(90, 100, 120, 255)); T(im, 'لبس يغطي كل الجسم', 640, 620, 40)
        if k == 6: tank(im, 640, 420, .9); dd.rounded_rectangle((420, 330, 860, 520), radius=40, outline=(200, 205, 215, 255), width=8); T(im, 'طبقة بلا شقوق', 640, 620, 38)
    elif sec == 'echo':
        put(im, badge(JAB_I, 100), 120, 150)
        if k <= 2:
            weapon(im, 9 if k else 8, lt)
            if k == 1: T(im, 'نبضة مغناطيسية + حرارة + سرعة صوت', 640, 620, 36)
            if k == 2: [dd.arc((1100 - j * 40, 350 - 80 - j * 30, 1100 + j * 40, 350 + 80 + j * 30), 270, 90, fill=(255, 255, 255, 255 - j * 40), width=6) for j in range(5)]
        if k == 3:
            dd.rectangle((300, 300, 520, 500), fill=(40, 60, 80, 255), outline=(20, 24, 40, 255), width=4); dd.line((300, 300, 520, 500), fill=(255, 255, 255, 255), width=6); dd.line((520, 300, 300, 500), fill=(255, 255, 255, 255), width=4)
            dd.rounded_rectangle((680, 340, 900, 440), radius=14, fill=(60, 65, 80, 255), outline=(20, 24, 40, 255), width=5); redx(im, 790, 390, 40); T(im, 'زجاج يتكسر', 410, 560, 34); T(im, 'جهاز يتعطل', 790, 560, 34)
        if k == 4: bar(im, 340, 330, 600, 50, .5, ORG, '50%')
        if k == 5: dd.rounded_rectangle((460, 280, 820, 460), radius=20, outline=(200, 205, 215, 255), width=10); T(im, 'يحمي من النبضة، لا من الحرارة', 640, 540, 40)
        if k == 6: T(im, '× 10', 640, 340, 150, GOLD); T(im, 'لمدى أبعد', 640, 480, 50)
        if k == 7: bar(im, 340, 340, 600, 44, 1 - u, BLUE, 'قوة الصوت'); T(im, 'مسافة ورياح', 640, 440, 40)
        if k == 8: dd.rectangle((100, 520, 1180, 560), fill=(120, 125, 140, 255)); T(im, 'حدود ومدن وجسر', 640, 620, 44, GREEN)
    elif sec == 'secret':
        put(im, badge(MET_I, 100), 120, 150)
        if k == 1: dd.ellipse((520, 240, 760, 480), fill=(190, 190, 235, 255), outline=(255, 255, 255, 255), width=6); T(im, 'مادة القمر', 640, 360, 44, (20, 20, 40)) if False else label(im, 'مادة القمر', 640, 360, 44)
        if k == 2: [dd.ellipse((380 + j * 120 - 20 * ease(lt / d), 340 - 20 * ease(lt / d), 380 + j * 120 + 20 + 30 * ease(lt / d), 340 + 20 + 30 * ease(lt / d)), fill=(130, 130, 150, 255), outline=(20, 24, 40, 255), width=3) for j in range(4)]; put(im, spr('pine.png', .5), 900, 330); redx(im, 900, 330, 50)
        if k == 3: dd.ellipse((520, 240, 760, 480), fill=(255, 215, 175, 255)); [dd.ellipse((560 + (j % 4) * 40, 290 + (j // 4) * 50, 580 + (j % 4) * 40, 310 + (j // 4) * 50), fill=(150, 90, 70, 255)) for j in range(12)]; T(im, 'ثقوب متجاورة، مرض لا يُعالَج', 640, 560, 38, RED)
        if k == 4: dd.ellipse((580, 280, 700, 400), fill=(200, 120, 255, 255), outline=(255, 255, 255, 255), width=5); T(im, 'مادة مضادة (عينة صغيرة)', 640, 460, 40)
        if k == 5: T(im, 'تتكاثر في عالمنا فقط', 640, 340, 60, GOLD); T(im, 'قاعدة خيالية', 640, 440, 44, RED)
        if k == 6: put(im, spr('missile_small.png', .5, False, -10), 560 + 40 * math.sin(lt), 340); T(im, 'تمحو دولة', 640, 540, 60, RED)
        if k == 7: stars(im, lt); put(im, spr('missile_small.png', .6, False, 0), 300 + 400 * u, 360); T(im, 'لم يرجع بعد ولا ضمان', 640, 600, 44, GOLD)
    elif sec == 's_nozzle':
        sci_title(im, 'الفوهة') if k == 0 else None
        dd.polygon([(120, 300), (620, 340), (620, 380), (120, 420)], fill=(150, 155, 170, 255), outline=(20, 24, 40, 255)); dd.polygon([(620, 340), (1160, 220), (1160, 500), (620, 380)], fill=(190, 195, 210, 255), outline=(20, 24, 40, 255))
        [dd.ellipse((140 + ((lt * 200 + j * 50) % 460), 350 + (j % 3 - 1) * 20, 154 + ((lt * 200 + j * 50) % 460), 364 + (j % 3 - 1) * 20), fill=ORG + (255,)) for j in range(7)]
        [dd.line((620 + ((lt * 500 + j * 70) % 540), 360 + (j % 5 - 2) * 25, 700 + ((lt * 500 + j * 70) % 540), 360 + (j % 5 - 2) * 25), fill=(255, 220, 120, 255), width=6) for j in range(6)]
        T(im, 'ضيق: بطيء', 300, 520, 34); T(im, 'واسع: سريع', 900, 560, 34)
    elif sec == 's_rad':
        dd.ellipse((520, 280, 600, 360), fill=(255, 215, 175, 255)); dd.rounded_rectangle((500, 350, 620, 520), radius=30, fill=(90, 100, 120, 255))
        [dd.line((120, 330 + j * 25, 500, 330 + j * 25), fill=(255, 255, 120, 220), width=4) for j in range(5)]
        if k >= 3: dd.rectangle((380, 280, 440, 540), fill=(110, 115, 135, 255), outline=(20, 24, 40, 255), width=4); T(im, 'رصاص/خرسانة/ماء', 410, 580, 30)
        if k == 4: [dd.ellipse((800 + (j % 5) * 60, 400 + (j // 5) * 60, 812 + (j % 5) * 60, 412 + (j // 5) * 60), fill=(120, 255, 120, 255)) for j in range(15)]; T(im, 'غبار مشع', 920, 340, 40, GREEN)
        if k == 1: T(im, 'لا نراها ولا نشعر بها', 900, 300, 38)
    elif sec == 's_power':
        if k == 1: dd.rounded_rectangle((420, 280, 860, 420), radius=20, fill=(60, 120, 200, 255), outline=(20, 24, 40, 255), width=6); bar(im, 460, 340, 360, 40, u, GREEN); T(im, 'مكثف', 640, 480, 44)
        if k == 2: dd.ellipse((300, 150, 380, 230), fill=GOLD + (255,)); dd.rectangle((520, 320, 760, 400), fill=(60, 90, 160, 255), outline=(20, 24, 40, 255), width=4); [dd.line((640 + j * 70, 460, 640 + j * 70 + 30 * math.sin(lt * 4 + j), 560), fill=(255, 255, 255, 255), width=8) for j in range(-1, 2)]; T(im, 'ألواح شمسية + توربين رياح', 640, 640, 36)
        if k == 3: T(im, 'لا يوجد وقود بلا نهاية', 640, 330, 60, GREEN); T(im, 'كل طاقة لها مصدر', 640, 450, 46)
        if k == 4: dd.ellipse((440, 280, 840, 440), fill=(110, 115, 130, 255), outline=(20, 24, 40, 255), width=6); T(im, 'ساببوت: يسقط بعد خروج القذيفة', 640, 540, 38)
        if k == 0: T(im, 'كهرباء مخزنة', 640, 330, 70, BLUE)
    elif sec == 's_res':
        if k == 1: dd.ellipse((520, 280, 760, 420), fill=(190, 220, 255, 200), outline=(255, 255, 255, 255), width=6)
        if k == 1 or k == 2: [dd.arc((640 - 60 - j * 60, 350 - 60 - j * 40, 640 + 60 + j * 60, 350 + 60 + j * 40), 280, 80, fill=(255, 255, 255, 255 - j * 50), width=5) for j in range(4)]
        if k == 3: dd.rounded_rectangle((440, 280, 840, 440), radius=20, fill=(30, 100, 60, 255), outline=(20, 24, 40, 255), width=5); [dd.ellipse((480 + j * 80, 330, 520 + j * 80, 370), fill=ORG + (255,)) for j in range(4)]; T(im, 'شرائح تتلف', 640, 540, 44, RED)
        if k == 0: T(im, 'الرنين', 640, 340, 100, GOLD)
    elif sec == 's_corr':
        if k == 1: T(im, 'Fe + O₂ + H₂O', 640, 320, 80, ORG); T(im, '= صدأ', 640, 440, 60)
        if k == 2: [dd.ellipse((440 + (j % 6) * 70, 280 + (j // 6) * 70, 470 + (j % 6) * 70, 310 + (j // 6) * 70), fill=(60, 220, 120, 255)) for j in range(18)]; dd.rectangle((400, 480, 900, 540), fill=(150, 80, 40, 255)); T(im, 'بكتيريا تسرّع الصدأ', 640, 620, 40)
        if k == 3: dd.rectangle((440, 280, 840, 440), fill=(130, 135, 150, 255)); dd.rectangle((440, 280, 840, 310), fill=(200, 200, 215, 255)); T(im, 'دهان / زنك', 640, 540, 44, GREEN)
        if k == 0: T(im, 'الصدأ', 640, 340, 100, ORG)
    elif sec == 's_anti':
        if k == 0: T(im, 'المادة المضادة', 640, 340, 90, (200, 140, 255))
        if k == 1: dd.ellipse((380, 280, 500, 400), fill=(200, 120, 255, 255)); dd.ellipse((780, 280, 900, 400), fill=(255, 190, 70, 255)); T(im, '+', 640, 340, 100); T(im, '= طاقة كاملة', 640, 500, 56, GOLD); boom(im, lt % 1.2, 0, 640, 340, 200)
        if k == 2: T(im, '1 جرام + 1 جرام', 640, 280, 60); T(im, '≈ 43 كيلوطن', 640, 400, 90, RED)
        if k == 3: dd.rounded_rectangle((420, 260, 860, 420), radius=60, outline=(120, 200, 255, 255), width=10); dd.ellipse((620, 320, 660, 360), fill=(200, 120, 255, 255)); T(im, 'مجال مغناطيسي + فراغ', 640, 520, 40)
        if k == 4: T(im, 'التكاثر خيال في عالمنا', 640, 340, 60, RED); T(im, 'وقد يشوّش مدفع الصدى على المجال', 640, 450, 38)
    elif sec == 'weak':
        names = ['', 'مبردات كثيرة', 'ارتداد قوي', 'درع ثقيل', 'مقاتلون قليلون']
        T(im, names[k], 640, 330, 70, GOLD) if k else T(im, 'نقاط الضعف', 640, 330, 100, RED)
    elif sec == 'recap':
        T(im, ['الذهب: مدفع + صدأ حي', 'جبالون: مدفع الصدى', 'العلم: فوهة، إشعاع، رنين، صدأ، مادة مضادة'][k], 640, 330, 50, GOLD)
    elif sec == 'outro':
        if k == 0: T(im, '؟', 640, 330, 220, GOLD)
        if k == 1: put(im, badge(IX('جمهورية السحاب'), 190), W // 2, 300); T(im, 'قريبا', W // 2, 470, 54, GOLD)
        if k == 2: T(im, 'حلقة جانبية', 640, 300, 80, BLUE); T(im, 'تجارب آمنة من البيت', 640, 420, 54)
        if k == 3:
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
    SR = 24000; a = np.zeros(int((MAIN + 1) * SR), np.float32); rg = np.random.default_rng(8)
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
    add(at('spies', 2) + .4, noise(.8, .3, 70, .5)); add(at('cannon', 10) + .3, noise(.9, .3, 60, .55)); add(at('casing', 1) + .3, noise(.7, .3, 80, .5)); add(at('echo', 2) + .3, noise(.9, .25, 55, .6)); add(at('types', 3) + .5, noise(.8, .3, 65, .45)); add(at('s_anti', 1) + .5, noise(.9, .25, 50, .55))
    a = np.clip(a, -1, 1)
    with wave.open(path, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a * 32767).astype(np.int16).tobytes())
if __name__ == '__main__':
    out = sys.argv[1]
    if len(sys.argv) > 2 and sys.argv[2] == 'frame': Image.frombytes('RGB', (W, H), frame(int(float(sys.argv[3]) * FPS))).save(out); sys.exit()
    wav = out.replace('.mp4', '.wav'); mix(wav); NF = int(MAIN * FPS); print('frames', NF, round(MAIN, 1), flush=True)
    p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', wav, '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '22', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', out], stdin=subprocess.PIPE)
    with Pool(4) as pool:
        for j, b in enumerate(pool.imap(frame, range(NF), chunksize=12)):
            p.stdin.write(b)
            if j % 480 == 0: print(j, flush=True)
    p.stdin.close(); p.wait(); print('done', out)
