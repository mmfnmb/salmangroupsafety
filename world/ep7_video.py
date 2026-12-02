# Episode 7: water theories (fictional scientists + real science). Positions from canon.py only.
import numpy as np, math, subprocess, sys, os, json, wave, random
from PIL import Image, ImageDraw
from multiprocessing import Pool
import war_video as V
from war_video import canon, view, sc, chip, label, badge, put, spr, panel, ease, font, W, H, FPS
from ep6_video import T, D, bar, stars, icon, particles
FPS = 15
canon.verify()
WD = V.SC + '/ep7'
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
GOLD = (255, 215, 90); RED = (255, 110, 100); BLUE = (120, 190, 255); GREEN = (130, 230, 150); WAT = (70, 150, 235)
CAP = {
 'intro': ['أخبار عالمنا: الحلقة 7', 'العلماء خياليون', 'العلم حقيقي'],
 'well': ['بئر البلور', 'ماؤه لا ينتهي', 'بلورات وضوء', 'من أين الماء؟'],
 'method': ['ملاحظة وسؤال', 'فرضية', 'تجربة ثم نظرية', 'النظرية ليست تخمينا', 'فرضيات خيالية ثم العلم الحقيقي'],
 'molecule': ['جزيء الماء H₂O', 'ثلاث حالات للماء', 'الجليد يطفو', 'الماء العذب قليل: 3%'],
 'cup': ['كيف يصل الماء إلى الكوب؟', '1 المصدر والمضخات', '2 شبكات تحجز الأوراق والأتربة', '3 تخثير وترسيب', '4 ترشيح بالرمل والحصى', '5 تعقيم بالكلور', '6 أنابيب وخزان مرتفع', '7 الجاذبية تعطي ضغطا', '8 الصنبور والكوب'],
 'cycle': ['التبخر', 'التكثف والمطر', 'التسرب: ماء جوفي', 'الماء الجوفي: سر الآبار'],
 't1': ['فرضية 1: رامز الخواص', 'الخزان الجوفي: رمل وحصى وصخور', 'المطر البعيد يملأ الخزان', 'حقيقي: آبار كثيرة هكذا'],
 't2': ['فرضية 2: سلمى الندى', 'الماء محبوس تحت ضغط', 'الماء يندفع لأعلى', 'حقيقي: بئر ارتوازي'],
 't3': ['فرضية 3: طاهر الأعماق', 'حقيقي: خزان النوبي في الصحراء', 'عمر الماء: آلاف إلى عشرات الآلاف من السنين', 'الماء الأحفوري'],
 't4': ['فرضية 4: سلمى الندى الصغرى', 'ندى من بخار الهواء', 'حقيقي: شباك الضباب', 'خنفساء ناميب', 'لكن الندى قليل'],
 't5': ['فرضية 5: جمانة الصخور', 'مطر يذيب الحجر الجيري', 'حقيقي: أرض الكارست', 'الماء يسير في الشقوق'],
 'zam': ['هل يوجد بئر مثله؟', 'بئر زمزم: مياه جوفية', 'تحليل الماء', 'أسئلة مفتوحة'],
 'cry': ['بلورات كهف نايكا (المكسيك)', 'جبس: حتى 11 متر', 'ماء ساخن حوالي 58°م', 'حرارة ثابتة: نمو بطيء = بلورات أكبر', 'بئر البلور (خيال)'],
 'glow': ['التوهج الحيوي', 'تفاعل كيميائي: ضوء بارد', 'طحالب تتوهج بالأزرق', 'في بئر البلور: ميكروبات (خيال)', 'حقيقي: ميكروبات تحت الأرض'],
 'spacephys': ['الماء في الفراغ: يغلي ثم يتجمد', 'كرات ماء عائمة', 'كوب الفضاء: الخاصية الشعرية', 'تدوير الماء: أكثر من 90%', 'من أين جاء ماء الأرض؟', 'سحابة بخار ماء عملاقة'],
 'space': ['الماء في الفضاء', 'يوروبا: محيط تحت الجليد', 'إنسيلادوس: نوافير ماء', 'المريخ: أنهار قديمة', 'القمر: جليد في الفوهات'],
 'future': ['تقنيات المستقبل', 'تحلية ماء البحر', 'ماء من الهواء', 'نخيلة وتاجور'],
 'verdict': ['العلماء الخمسة لم يتفقوا', 'خزان؟ ماء قديم؟ شقوق؟', 'ربما خليط من الفرضيات', 'لم نعرف بعد'],
 'recap': ['دورة الماء + 5 فرضيات', 'العلم لا يدّعي أنه عرف كل شيء', 'نايكا والتوهج والفضاء والمستقبل'],
 'outro': ['الحلقة القادمة', 'قريبا: جمهورية السحاب', 'المسابقة'],
}
for k, v in CAP.items(): assert len(v) == cnt[k], (k, len(v), cnt[k])
def drop(im, x, y, s=1.0, col=WAT):
    d = D(im); d.polygon([(x, y - 30 * s), (x - 18 * s, y + 4 * s), (x + 18 * s, y + 4 * s)], fill=col + (255,)); d.ellipse((x - 18 * s, y - 14 * s, x + 18 * s, y + 22 * s), fill=col + (255,), outline=(20, 24, 40, 255), width=3)
def cloud(im, x, y, s=1.0, col=(235, 240, 250)):
    d = D(im)
    for dx, dy, r in ((-60, 10, 42), (0, -10, 56), (60, 10, 44), (20, 24, 40), (-30, 28, 38)): d.ellipse((x + (dx - r) * s, y + (dy - r) * s, x + (dx + r) * s, y + (dy + r) * s), fill=col + (255,), outline=(20, 24, 40, 255), width=3)
def sun(im, x, y, r=60, t=0):
    d = D(im)
    for a in range(12): ang = a * .5236 + t; d.line((x + math.cos(ang) * r * 1.3, y + math.sin(ang) * r * 1.3, x + math.cos(ang) * r * 1.8, y + math.sin(ang) * r * 1.8), fill=GOLD + (255,), width=8)
    d.ellipse((x - r, y - r, x + r, y + r), fill=GOLD + (255,), outline=(20, 24, 40, 255), width=4)
def sci(im, x, y, name, col=(240, 240, 250)):
    d = D(im); d.rounded_rectangle((x - 70, y - 20, x + 70, y + 150), radius=40, fill=col + (255,), outline=(20, 24, 40, 255), width=5); d.ellipse((x - 50, y - 100, x + 50, y), fill=(255, 215, 175, 255), outline=(20, 24, 40, 255), width=5)
    d.ellipse((x - 20, y - 60, x - 10, y - 50), fill=(20, 24, 40, 255)); d.ellipse((x + 10, y - 60, x + 20, y - 50), fill=(20, 24, 40, 255)); d.arc((x - 22, y - 45, x + 22, y - 15), 20, 160, fill=(20, 24, 40, 255), width=4)
    T(im, name, x, y + 190, 30, GOLD); T(im, 'عالم خيالي', x, y + 240, 22, BLUE)
def ground(im, top=300, rain_x=None):
    d = D(im); d.rectangle((0, top, W, top + 70), fill=(120, 85, 55, 255)); d.rectangle((0, top + 70, W, top + 180), fill=(220, 190, 110, 255)); d.rectangle((0, top + 180, W, top + 230), fill=(120, 125, 135, 255)); d.rectangle((0, top + 230, W, H), fill=(85, 85, 100, 255))
    rg = random.Random(3)
    for i in range(160): x, y = rg.random() * W, top + 70 + rg.random() * 110; d.ellipse((x - 4, y - 4, x + 4, y + 4), fill=(190, 150, 80, 255))
def well(im, x, top, depth=260, water=1.0):
    d = D(im); d.rectangle((x - 40, top - 70, x + 40, top), fill=(150, 150, 160, 255), outline=(20, 24, 40, 255), width=4); d.rectangle((x - 28, top, x + 28, top + depth), fill=(25, 30, 50, 255)); d.rectangle((x - 28, top + depth * (1 - water), x + 28, top + depth), fill=WAT + (255,))
def crystal(im, x, y, s=1.0, ang=0, col=(190, 235, 255)):
    d = D(im); L = Image.new('RGBA', (int(120 * s), int(360 * s)), (0, 0, 0, 0)); dd = ImageDraw.Draw(L)
    dd.polygon([(60 * s, 0), (120 * s, 40 * s), (110 * s, 360 * s), (10 * s, 360 * s), (0, 40 * s)], fill=col + (235,), outline=(20, 24, 40, 255)); dd.line((60 * s, 0, 60 * s, 360 * s), fill=(255, 255, 255, 140), width=int(5 * s))
    L = L.rotate(ang, expand=True, resample=Image.BICUBIC, center=(60 * s, 360 * s)); im.paste(L, (int(x - L.width / 2), int(y - L.height)), L)
def planet(im, x, y, r, col, ring=False):
    d = D(im); d.ellipse((x - r, y - r, x + r, y + r), fill=col + (255,), outline=(20, 24, 40, 255), width=4)
    if ring: d.ellipse((x - r * 1.6, y - r * .35, x + r * 1.6, y + r * .35), outline=(230, 210, 150, 255), width=6)
def scene(sec, k, lt, d):
    u = ease(lt / d); C = CAP[sec][k]
    if sec == 'intro':
        if k == 0:
            im, v = view(1000, 575, 2000 - 900 * u * .5); T(im, 'أخبار عالمنا', W // 2, 250, 120, GOLD); T(im, 'الحلقة 7', W // 2, 390, 80); T(im, 'نظريات المياه', W // 2, 500, 60, WAT); return im
        im, v = panel(); sci(im, 640, 300, 'اسم من خيالنا')
        if k == 1: T(im, 'علماء خياليون!', 640, 600, 70, RED)
        else: T(im, 'علم حقيقي', 640, 600, 70, GREEN)
        T(im, C, W // 2, 70, 46, GOLD); return im
    im, v = panel(); d_ = D(im)
    if sec == 'well':
        ground(im, 320); well(im, 640, 320, 330); x0 = 640
        if k >= 2:
            for j, (dx, a) in enumerate(((-12, -25), (10, 20), (0, 0))): crystal(im, 640 + dx * 1.4, 640 - j * 5, .28, a)
            for j in range(6): x, y = 620 + 25 * math.sin(lt * 2 + j), 480 + 30 * math.cos(lt * 3 + j * 2); d_.ellipse((x - 5, y - 5, x + 5, y + 5), fill=(130, 255, 255, 220))
        if k == 1: bar(im, 340, 640, 600, 36, 1.0, WAT, 'ماؤه لا ينتهي')
        if k == 3: T(im, '؟', 640, 200, 170, GOLD)
        put(im, badge(IX('دوقية البلور'), 120), 160, 190); T(im, 'دوقية البلور', 160, 300, 30)
    elif sec == 'method':
        steps = ['ملاحظة', 'سؤال', 'فرضية', 'تجربة', 'نظرية']
        n = [2, 3, 5, 5, 5][k]
        for i in range(n): x = 130 + i * 255; d_.rounded_rectangle((x - 105, 270, x + 105, 380), radius=24, fill=(20, 24, 40, 235), outline=(GOLD if i == n - 1 else (255, 255, 255)) + (255,), width=5); label(im, steps[i], x, 325, 42); (arrow := None)
        if k == 3: T(im, 'تفسير قوي مدعوم بأدلة', 640, 520, 54, GREEN)
        if k == 4: [sci(im, 180 + i * 230, 520, f'عالم {i + 1}') for i in range(5)] if False else None
    elif sec == 'cycle':
        d_.rectangle((0, 560, W, H), fill=WAT + (255,)); sun(im, 1100, 130, 55, lt)
        if k == 0:
            for j in range(6): x = 150 + j * 140; y = 540 - ((lt * 80 + j * 50) % 330); drop(im, x, y, .6, (190, 225, 255))
        if k >= 1:
            cloud(im, 400, 190, 1.3)
            for j in range(8): x = 270 + j * 40; y = 280 + ((lt * 200 + j * 70) % 300); drop(im, x, y, .5)
        if k >= 2: ground(im, 440); d_.rectangle((0, 560, W, H), fill=WAT + (130,)) if k >= 3 else None
        if k == 2:
            for j in range(5): drop(im, 300 + j * 60, 440 + ((lt * 60 + j * 40) % 160), .4)
    elif sec == 't1':
        if k == 0: sci(im, 640, 300, 'رامز الخواص')
        else:
            ground(im, 250); well(im, 800, 250, 300, .8); d_.rectangle((0, 470, W, 560), fill=WAT + (110,), outline=None)
            if k >= 2: cloud(im, 200, 130, 1.1); [drop(im, 130 + j * 40, 190 + ((lt * 120 + j * 55) % 220), .45) for j in range(4)]
            if k == 2: d_.line((200, 520, 760, 520), fill=(255, 255, 255, 255), width=6); T(im, 'يسير تحت الأرض', 480, 590, 34)
            if k == 3: T(im, 'خزان جوفي حقيقي', 640, 640, 50, GREEN)
            if k == 1: T(im, 'رمل وحصى وصخر فيها فجوات مليئة بالماء', 640, 640, 36)
    elif sec == 't2':
        if k == 0: sci(im, 640, 300, 'سلمى الندى')
        else:
            d_.polygon([(0, 560), (W, 330), (W, H), (0, H)], fill=(85, 85, 100, 255)); d_.polygon([(0, 460), (W, 250), (W, 330), (0, 560)], fill=WAT + (200,)); d_.polygon([(0, 400), (W, 190), (W, 250), (0, 460)], fill=(120, 125, 135, 255)); d_.rectangle((0, 140, W, 200), fill=(120, 85, 55, 255))
            well(im, 700, 140, 240, 1.0)
            if k >= 2:
                for j in range(5): drop(im, 700, 330 - ((lt * 90 + j * 50) % 330), .45)
            T(im, 'طين لا يمرر الماء' if k == 1 else ('ضغط يدفع الماء' if k == 2 else 'بئر ارتوازي'), 330, 650, 44, GOLD)
    elif sec == 't3':
        if k == 0: sci(im, 640, 300, 'طاهر الأعماق')
        elif k == 1:
            d_.rounded_rectangle((200, 230, 1080, 520), radius=40, fill=(230, 195, 120, 255), outline=(20, 24, 40, 255), width=5); d_.rectangle((220, 350, 1060, 480), fill=WAT + (200,)); T(im, 'مصر', 400, 290, 40); T(im, 'ليبيا', 640, 290, 40); T(im, 'السودان', 880, 290, 40); T(im, 'خزان الحجر الرملي النوبي', 640, 420, 44)
        elif k == 2:
            T(im, 'عمر الماء', 640, 220, 64); bar(im, 200, 330, 880, 56, u, (255, 190, 70), 'آلاف إلى عشرات الآلاف من السنين'); T(im, 'امتلأ في عصر كان فيه مطر غزير', 640, 480, 38)
        else: drop(im, 640, 330, 3.2, (150, 200, 230)); T(im, 'ماء أحفوري', 640, 560, 64, GOLD); T(im, 'إذا استُهلك قلّ', 640, 640, 36, RED)
    elif sec == 't4':
        if k == 0: sci(im, 640, 300, 'سلمى الندى الصغرى')
        elif k == 1:
            d_.rectangle((300, 450, 980, 560), fill=(150, 160, 175, 255)); [drop(im, 330 + j * 90 + 20, 430, .5) for j in range(7) if lt > j * .35]; T(im, 'سطح بارد ليلا', 640, 620, 40)
        elif k == 2:
            d_.rectangle((420, 150, 860, 450), outline=(255, 255, 255, 255), width=6)
            for j in range(10): d_.line((420, 150 + j * 30, 860, 150 + j * 30), fill=(255, 255, 255, 120), width=2)
            [drop(im, 450 + j * 60, 280 + ((lt * 70 + j * 30) % 200), .4) for j in range(6)]; d_.rectangle((420, 560, 860, 600), fill=WAT + (255,)); T(im, 'شبكة تلتقط الضباب', 640, 650, 38)
        elif k == 3:
            d_.ellipse((520, 300, 760, 440), fill=(60, 45, 35, 255), outline=(20, 24, 40, 255), width=5); d_.ellipse((730, 330, 810, 410), fill=(60, 45, 35, 255)); [drop(im, 560 + j * 40, 330 + j % 2 * 20, .35) for j in range(5)]; T(im, 'خنفساء ناميب', 640, 520, 44)
        else: bar(im, 300, 340, 680, 50, .12, WAT, 'كمية قليلة جدا'); T(im, 'لا تكفي بئرا لا ينتهي', 640, 460, 46, RED)
    elif sec == 't5':
        if k == 0: sci(im, 640, 300, 'جمانة الصخور')
        elif k == 1:
            d_.rectangle((0, 330, W, H), fill=(210, 205, 190, 255)); cloud(im, 300, 150, 1.0); [drop(im, 230 + j * 50, 230 + ((lt * 120 + j * 40) % 100), .4) for j in range(4)]; d_.polygon([(450, 330), (480, 520), (440, 640), (520, 700), (560, 330)], fill=(20, 30, 70, 255)); T(im, 'الحجر الجيري يذوب ببطء', 800, 480, 38)
        elif k == 2:
            d_.rectangle((0, 330, W, H), fill=(210, 205, 190, 255)); d_.ellipse((300, 450, 700, 600), fill=(30, 35, 60, 255)); d_.polygon([(500, 330), (560, 460), (450, 520)], fill=(30, 35, 60, 255)); T(im, 'كارست: كهوف وشقوق', 900, 520, 40)
        else:
            d_.rectangle((0, 330, W, H), fill=(210, 205, 190, 255)); d_.line((100, 640, 400, 560, 700, 620, 1000, 500), fill=WAT + (255,), width=18); well(im, 1000, 330, 170, 1.0); T(im, 'ماء يسير ثم يظهر فجأة', 560, 690, 34)
    elif sec == 'zam':
        if k == 0: T(im, '؟', 640, 280, 220, GOLD)
        elif k == 1: ground(im, 280); well(im, 640, 280, 330, .9); T(im, 'بئر زمزم: مياه جوفية', 640, 650, 50, GOLD)
        elif k == 2: d_.rounded_rectangle((460, 200, 820, 520), radius=30, fill=(240, 245, 255, 255), outline=(20, 24, 40, 255), width=5); d_.rectangle((480, 340, 800, 500), fill=WAT + (255,)); T(im, 'تحليل مياه', 640, 160, 44)
        else: T(im, 'أسئلة مفتوحة', 640, 260, 90, GOLD); T(im, 'العلم لا يدّعي أنه عرف كل شيء', 640, 440, 50)
    elif sec == 'cry':
        d_.rectangle((0, 0, W, H), fill=(25, 20, 30, 255)); d_.rectangle((0, 560, W, H), fill=(60, 45, 55, 255))
        if k >= 0:
            for j, (x, a, s) in enumerate(((300, -30, .9), (440, 20, 1.2), (640, 0, 1.5), (840, -15, 1.1), (980, 30, .85))): crystal(im, x, 600, s * min(1, .4 + u), a)
        if k == 1: T(im, '11 متر = أكثر من 3 طوابق', 640, 640, 42, GOLD)
        if k == 2: d_.rectangle((0, 600, W, H), fill=WAT + (200,)); T(im, '58°م', 640, 400, 100, RED)
        if k == 3: bar(im, 200, 650, 880, 36, u, (255, 190, 70), 'مئات الآلاف من السنين')
        if k == 4: ground(im, 320); well(im, 640, 320, 330); crystal(im, 640, 650, .3, 0)
    elif sec == 'glow':
        d_.rectangle((0, 0, W, H), fill=(5, 8, 25, 255))
        if k == 0: T(im, 'توهج حيوي', 640, 330, 110, (120, 255, 255))
        if k == 1:
            d_.ellipse((280, 280, 460, 460), fill=(90, 130, 220, 255), outline=(255, 255, 255, 255), width=4); d_.ellipse((820, 280, 1000, 460), fill=(220, 160, 90, 255), outline=(255, 255, 255, 255), width=4); T(im, '+', 640, 370, 90); T(im, '= ضوء بارد', 640, 530, 50, (120, 255, 255))
        if k in (2, 3):
            rg = random.Random(8)
            for j in range(70 if k == 2 else 50): x, y = (rg.random() * W + lt * 20) % W, 220 + rg.random() * 400; r = 6 + 6 * math.sin(lt * 4 + j); d_.ellipse((x - r * 2, y - r * 2, x + r * 2, y + r * 2), fill=(60, 220, 255, 90)); d_.ellipse((x - r, y - r, x + r, y + r), fill=(160, 255, 255, 255))
            if k == 3: crystal(im, 640, 700, .4, 0)
        if k == 4: T(im, 'ميكروبات على عمق كيلومترات', 640, 330, 62, GREEN); T(im, 'بلا ضوء ولا هواء', 640, 450, 46)
    elif sec == 'space':
        stars(im, lt)
        if k == 1: planet(im, 640, 380, 100, (215, 185, 140)); d_.arc((540, 280, 740, 480), 0, 360, fill=(170, 220, 255, 255), width=14); T(im, 'يوروبا (قمر المشتري)', 640, 560, 44)
        if k == 2:
            planet(im, 640, 420, 90, (235, 240, 250), ring=False)
            for j in range(9): d_.line((640 + (j - 4) * 22, 330, 640 + (j - 4) * 40, 330 - 120 - 40 * ((lt * 2 + j) % 2)), fill=(190, 230, 255, 220), width=5)
            T(im, 'إنسيلادوس (قمر زحل)', 640, 580, 44)
        if k == 3: planet(im, 640, 380, 100, (200, 100, 70)); d_.line((580, 360, 640, 400, 700, 350), fill=WAT + (255,), width=10); T(im, 'المريخ', 640, 560, 44)
        if k == 4: planet(im, 640, 380, 100, (190, 190, 195)); d_.ellipse((590, 330, 650, 380), fill=(100, 100, 110, 255)); d_.ellipse((605, 345, 635, 365), fill=(190, 230, 255, 255)); T(im, 'القمر', 640, 560, 44)
        if k == 0: planet(im, 360, 380, 90, WAT); planet(im, 640, 380, 70, (215, 185, 140)); planet(im, 900, 380, 80, (200, 100, 70)); drop(im, 640, 200, 1.4)
    elif sec == 'molecule':
        if k == 0:
            d_.ellipse((520, 300, 680, 460), fill=(235, 70, 60, 255), outline=(20, 24, 40, 255), width=5); label(im, 'O', 600, 380, 70)
            for sx in (-1, 1): d_.ellipse((600 + sx * 150 - 55, 260, 600 + sx * 150 + 55, 370), fill=(255, 255, 255, 255), outline=(20, 24, 40, 255), width=5); d_.line((600 + sx * 90, 330, 600 + sx * 60, 350), fill=(20, 24, 40, 255), width=6); d_.text((600 + sx * 150, 315), 'H', font=font(60), fill=(20, 24, 40), anchor='mm')
            T(im, 'H₂O', 640, 560, 80, WAT)
        if k == 1:
            for i, (nm, c) in enumerate((('جليد', (190, 235, 255)), ('سائل', WAT), ('بخار', (230, 235, 245)))):
                x = 240 + i * 400
                if i == 0: [d_.rectangle((x - 80 + (j % 3) * 55, 300 + (j // 3) * 55, x - 30 + (j % 3) * 55, 350 + (j // 3) * 55), fill=c + (255,), outline=(20, 24, 40, 255), width=3) for j in range(9)]
                if i == 1: d_.pieslice((x - 100, 280, x + 100, 480), 0, 180, fill=c + (255,)); d_.rectangle((x - 100, 380, x + 100, 400), fill=c + (255,))
                if i == 2: particles(im, 14, (x - 90, 280, x + 90, 440), seed=3, t=lt, r=6)
                T(im, nm, x, 540, 46, GOLD)
        if k == 2:
            d_.rectangle((300, 380, 980, 600), fill=WAT + (230,)); d_.rectangle((580, 300, 700, 400), fill=(200, 235, 255, 255), outline=(20, 24, 40, 255), width=5); label(im, 'جليد', 640, 340, 36); T(im, 'ماء سائل', 640, 520, 44)
        if k == 3:
            d_.pieslice((440, 160, 840, 560), 0, 360, fill=(80, 120, 190, 255)); d_.pieslice((440, 160, 840, 560), -90, -90 + 360 * .29, fill=(110, 180, 90, 255)); T(im, '71% ماء', 640, 360, 56); T(im, '3% فقط عذب', 640, 640, 50, GOLD)
    elif sec == 'cup':
        stages = [('نهر', (70, 150, 235)), ('شبكة', (150, 160, 175)), ('ترسيب', (170, 140, 90)), ('رمل', (220, 190, 110)), ('كلور', (130, 230, 150)), ('خزان', (200, 200, 215)), ('صنبور', (150, 160, 175))]
        if k == 0: drop(im, 640, 300, 3.2); T(im, 'ماء في الكوب', 640, 560, 70, GOLD)
        else:
            for i, (nm, c) in enumerate(stages):
                x = 110 + i * 175; on = ({1: 0, 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 5, 8: 6}[k]); d_.rounded_rectangle((x - 70, 250, x + 70, 370), radius=22, fill=c + ((255,) if i <= on else (90,)), outline=(255, 215, 90, 255) if i == on else (20, 24, 40, 255), width=6 if i == on else 3); T(im, nm, x, 410, 28, GOLD if i == on else (255, 255, 255))
                if i < 6: d_.line((x + 72, 310, x + 103, 310), fill=(255, 255, 255, 255 if i < on else 90), width=6)
            if k == 1: [drop(im, 110 + 30 * j - 40, 520 + ((lt * 60 + j * 20) % 40), .5) for j in range(3)]
            if k == 2: [d_.rectangle((285 + j * 14, 270 + (lt * 40 + j * 9) % 30, 293 + j * 14, 278 + (lt * 40 + j * 9) % 30), fill=(90, 70, 40, 255)) for j in range(6)]
            if k == 3: [d_.ellipse((430 + j * 22, 300 + (lt * 60 + j * 37) % 60, 440 + j * 22, 310 + (lt * 60 + j * 37) % 60), fill=(120, 90, 50, 255)) for j in range(5)]
            if k == 7: arrow_ = None; d_.line((1000, 500, 1000, 600), fill=(255, 215, 90, 255), width=10); T(im, 'جاذبية', 1000, 640, 34, GOLD)
            if k == 8: drop(im, 1010, 520, 1.6); T(im, 'كوب', 1010, 640, 44, GOLD)
            T(im, CAP['cup'][k], 640, 560, 40, GOLD)
    elif sec == 'spacephys':
        stars(im, lt)
        if k == 0:
            drop(im, 640 + 20 * math.sin(lt * 20), 360, 2.5, (150, 200, 255)); [d_.ellipse((640 + 120 * math.cos(a), 360 + 80 * math.sin(a), 650 + 120 * math.cos(a), 370 + 80 * math.sin(a)), fill=(255, 255, 255, 230)) for a in [lt * 3 + j for j in range(7)]]; T(im, 'يغلي ثم يتجمد', 640, 600, 52, GOLD)
        if k == 1:
            for j, (x, y, r) in enumerate(((400, 360, 60), (640, 300, 45), (860, 400, 70), (560, 480, 30))): yy = y + 12 * math.sin(lt * 2 + j); d_.ellipse((x - r, yy - r, x + r, yy + r), fill=WAT + (255,), outline=(255, 255, 255, 255), width=4)
            T(im, 'سقوط حر مستمر', 640, 620, 46)
        if k == 2:
            d_.polygon([(540, 460), (740, 460), (700, 260), (580, 260)], fill=(200, 210, 225, 200), outline=(255, 255, 255, 255)); d_.rectangle((560, 400, 720, 460), fill=WAT + (255,)); d_.line((560, 400, 560 + 20, 300), fill=WAT + (255,), width=8); T(im, 'الماء يصعد على الجدار', 640, 600, 44)
        if k == 3:
            [d_.arc((540, 280, 740, 480), math.degrees(lt * 2 + j * 2.1), math.degrees(lt * 2 + j * 2.1) + 100, fill=GREEN + (255,), width=12) for j in range(3)]; drop(im, 640, 380, 1.8); T(im, 'أكثر من 90% يعود صالحا للشرب', 640, 580, 42)
        if k == 4:
            planet(im, 460, 400, 110, (80, 120, 190)); [d_.ellipse((900 - j * 120 - 20, 220 + j * 55 - 20, 900 - j * 120 + 20, 220 + j * 55 + 20), fill=(220, 235, 255, 255)) for j in range(4)]; arrow_ = None; d_.line((880, 240, 600, 360), fill=(255, 255, 255, 160), width=5); T(im, 'كويكبات ومذنبات جليدية', 800, 560, 40)
        if k == 5:
            d_.ellipse((520, 280, 760, 440), fill=(10, 10, 20, 255), outline=(255, 255, 255, 255), width=4); [d_.ellipse((480 + 320 * math.cos(a) * 1.0 - 15, 360 + 130 * math.sin(a) - 15, 480 + 320 * math.cos(a) + 15, 360 + 130 * math.sin(a) + 15), fill=(150, 210, 255, 230)) for a in [lt + j * .5 for j in range(12)]]; T(im, 'سحابة ماء حول ثقب أسود', 640, 600, 44)
    elif sec == 'future':
        if k == 0: T(im, 'تقنيات حقيقية الآن', 640, 330, 80, GOLD)
        if k == 1: d_.rectangle((500, 220, 560, 520), fill=(150, 160, 175, 255)); d_.rectangle((560, 220, 580, 520), fill=(255, 255, 255, 255)); d_.rectangle((580, 220, 780, 520), fill=(150, 160, 175, 255)); [d_.ellipse((300 + j * 30, 360 + (j % 2) * 30, 316 + j * 30, 376 + (j % 2) * 30), fill=(255, 255, 255, 255)) for j in range(6)]; [drop(im, 840 + j * 40, 380, .5) for j in range(3)]; T(im, 'غشاء يحبس الملح ويمرر الماء', 640, 600, 38)
        if k == 2: cloud(im, 640, 250, 1.4); d_.rounded_rectangle((540, 400, 740, 540), radius=24, fill=(120, 130, 150, 255), outline=(20, 24, 40, 255), width=5); [drop(im, 600 + j * 40, 440 + ((lt * 60 + j * 20) % 60), .4) for j in range(3)]; T(im, 'يمتص بخار الماء ليلا ويطلقه نهارا', 640, 620, 38)
        if k == 3: put(im, badge(IX('سلطنة نخيلة'), 120), 400, 330); put(im, badge(IX('إمبراطورية تاجور'), 120), 880, 330); drop(im, 640, 330, 2.2); T(im, 'نخيلة', 400, 450, 34); T(im, 'تاجور', 880, 450, 34)
    elif sec == 'verdict':
        if k == 0: [sci(im, 150 + i * 245, 280, f'عالم {i + 1}') for i in range(5)]
        if k == 1:
            for i, nm in enumerate(('خزان جوفي', 'ماء قديم', 'شقوق')): T(im, nm, 220 + i * 420, 330, 52, GOLD)
        if k == 2: [drop(im, 330 + i * 150, 360, 1.5) for i in range(5)]; T(im, 'ربما خليط', 640, 560, 70, GREEN)
        if k == 3: T(im, '؟', 640, 330, 240, GOLD)
    elif sec == 'recap':
        if k == 0:
            for i, nm in enumerate(('خزان', 'ضغط', 'ماء قديم', 'ندى', 'شقوق')): T(im, f'{i + 1}. {nm}', 640, 190 + i * 90, 46, GOLD if lt > i * .4 else (255, 255, 255))
        if k == 1: well(im, 640, 300, 250); T(im, 'زمزم: مثال حقيقي', 640, 160, 50, GOLD)
        if k == 2:
            for i, nm in enumerate(('نايكا', 'توهج', 'فضاء', 'مستقبل')): T(im, nm, 220 + i * 280, 360, 48, GOLD)
    elif sec == 'outro':
        if k == 0: T(im, 'الحلقة 8', 640, 330, 120, GOLD)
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
    SR = 24000; a = np.zeros(int((MAIN + 1) * SR), np.float32); rg = np.random.default_rng(7)
    def add(t0, x):
        s0 = int(t0 * SR)
        if 0 <= s0 < len(a): e = min(len(a), s0 + len(x)); a[s0:e] += x[:e - s0]
    for i in range(len(LINES)):
        with wave.open(f'{WD}/v_{i:02d}.wav') as w: x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
        x = np.tanh(x * 2.2) * 0.95; add(START[i], x)
    def drip(t0): n = int(.12 * SR); tt = np.arange(n) / SR; add(t0, (np.sin(2 * np.pi * (900 + 1500 * np.exp(-tt * 40)) * tt) * np.exp(-tt * 40) * .25).astype(np.float32))
    def at(sec, k): return next(START[i] for i in range(len(LINES)) if SEC[i] == sec and KIDX[i] == k)
    for sec, k in (('cycle', 0), ('cycle', 1), ('cycle', 2), ('t1', 2), ('t2', 2), ('t4', 1)):
        for j in range(5): drip(at(sec, k) + .3 + j * .45)
    for j in range(3): drip(at('well', 1) + .3 + j * .5)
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
