# Country-by-country review of the canonical map. Writes MAP_COUNTRIES.md and map_index/*.png. `--lock` freezes the map (canon_lock.json).
import sys, os, json, numpy as np
from PIL import Image, ImageDraw, ImageFont
import scipy.ndimage as ndi
import canon as C
HERE = C.HERE; OUT = os.path.join(HERE, 'map_index'); os.makedirs(OUT, exist_ok=True)
def font(s, w='Black'):
    f = ImageFont.truetype(C.FONT, s, layout_engine=ImageFont.Layout.RAQM); f.set_variation_by_name(w); return f
problems = []
NB = C.neighbours()
rows = []
for n, i in C.IDX.items():
    now = int((C.GN == i).sum()); before = int((C.GB == i).sum()); fl = os.path.exists(os.path.join(HERE, 'flags', f'{i + 1:03d}.png'))
    if n in C.DESTROYED: status = 'اتدمرت'
    elif now == 0 and before == 0: status = 'مش موجودة'; problems.append(f'{n}: no land in either map')
    else: status = 'موجودة' if now else 'أرضها اتاخدت (موجودة في خريطة "قبل" بس)'
    if not fl: problems.append(f'{n}: flag file missing')
    if n not in C.DESTROYED and n not in C.CONT: problems.append(f'{n}: no continent')
    for nm, g in (('now', C.GN), ('before', C.GB)):
        if (g == i).any():
            k = ndi.label(g == i)[1]
            if k > 1 and not (n.startswith('جزر') or 'الجزر' in n or n in ('إمبراطورية النيزك', 'دوقية البلور')): problems.append(f'{n}: {k} separate pieces on the {nm} map')
    p = C.pos(n) if status.startswith('موجودة') or 'أرضها' in status else None
    rows.append((i + 1, n, C.CONT.get(n, '-'), p, now, before, status, NB[n]))
md = ['# دليل الخريطة الرسمية (دولة دولة)', '', 'الخريطة دي هي **الوحيدة** اللي بنستخدمها في كل فيديو. الإحداثيات على شبكة 2000×1150، والمقياس 2 في الصور الكبيرة.',
      'كل سكربت فيديو لازم يجيب أماكن الدول من `canon.py` (مش أرقام مكتوبة باليد)، ويبدأ بـ `canon.verify()`.', '',
      'الملفات الرسمية: `world_grid_now.npy`، و`world_grid_before.npy`، و`world_now_clean.png` (من غير كتابة)، و`world_now.png`، و`world_before.png`.', '']
for cont in list(C.CONT_AR.values()) + ['-']:
    rs = [r for r in rows if r[2] == cont]
    if not rs: continue
    md += [f'## {"بدون قارة" if cont == "-" else "قارة " + cont if cont != "جزيرة الماريثون" else cont}', '', '| # | الدولة | المكان (x,y) | بكسل الآن | بكسل قبل | الحالة | جيرانها |', '|---|---|---|---|---|---|---|']
    for (num, n, c, p, now, before, st, nb) in rs:
        md.append(f'| {num} | {n} | {"%d, %d" % p if p else "-"} | {now} | {before} | {st} | {"، ".join(nb) if nb else "جزيرة / لوحدها"} |')
    md.append('')
md += ['## قبائل الماريثون (مش دولة معترف بيها)', '', f'مكانها على خريطة الآن: {tuple(int(v) for v in np.mean(np.nonzero(C.GN == 254), 1)[::-1]) if (C.GN == 254).any() else "-"}، حوالين مملكة زهران.', '']
if problems: md += ['## مشاكل لازم تتصلح', ''] + [f'- {p}' for p in problems] + ['']
else: md += ['## الفحص', '', 'كل الدول موجودة، وليها علم وقارة، وكل دولة قطعة واحدة (ما عدا الدول اللي ليها جزر).', '']
open(os.path.join(HERE, 'MAP_COUNTRIES.md'), 'w', encoding='utf-8').write('\n'.join(md))
# ---- numbered index images, one per continent
CL = Image.open(os.path.join(HERE, 'world_now_clean.png')).convert('RGB')
for cont in C.CONT_AR.values():
    names = [n for n in C.NAMES if C.CONT.get(n) == cont]; pts = [C.pos(n) for n in names if C.pos(n)]
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]; x0, x1, y0, y1 = max(0, min(xs) - 80), min(2000, max(xs) + 80), max(0, min(ys) - 80), min(1150, max(ys) + 80)
    if cont == 'الجليد': y0, y1 = 0, 160
    im = CL.crop((int(x0 * 2), int(y0 * 2), int(x1 * 2), int(y1 * 2))); k = min(1.0, 1500 / im.width); im = im.resize((int(im.width * k), int(im.height * k)), Image.LANCZOS).convert('RGBA'); d = ImageDraw.Draw(im)
    for n in names:
        p = C.pos(n); x, y = (p[0] - x0) * 2 * k, (p[1] - y0) * 2 * k; num = str(C.IDX[n] + 1); fs = 30 if cont != 'الجليد' else 20
        d.text((x, y), num, font=font(fs), fill=(255, 255, 255), anchor='mm', stroke_width=5, stroke_fill=(15, 15, 25))
    cols = 3; per = (len(names) + cols - 1) // cols; lh = 40; leg = Image.new('RGBA', (im.width, per * lh + 24), (20, 24, 40, 255)); dl = ImageDraw.Draw(leg)
    for j, n in enumerate(names):
        cx = leg.width - 20 - (j // per) * (leg.width // cols); cy = 20 + (j % per) * lh; dl.text((cx, cy), f'{C.IDX[n] + 1}. {n}', font=font(26, 'Bold'), fill=(255, 255, 255), anchor='ra')
    out = Image.new('RGB', (im.width, im.height + leg.height)); out.paste(im.convert('RGB'), (0, 0)); out.paste(leg.convert('RGB'), (0, im.height)); out.save(os.path.join(OUT, f'index_{list(C.CONT_AR.values()).index(cont) + 1}_{ {"الرمال":"sand","الجليد":"ice","الغابات":"forest","الجبال":"mountain","البحار":"sea","جزيرة الماريثون":"marathon"}[cont] }.png'))
print('countries', len(rows), 'problems', len(problems)); [print(' -', p) for p in problems]
if '--lock' in sys.argv:
    json.dump({f: C._sha(f) for f in C.FILES}, open(C.LOCK, 'w'), indent=1); print('locked')
