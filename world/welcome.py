# Welcome video: tour of the whole world on the flag map, synced to VoiceTut lines.
import numpy as np, json, math, os, subprocess, sys, cv2
from multiprocessing import Pool
from PIL import Image, ImageDraw, ImageFont
SC = '/tmp/claude-0/-home-user-salmangroupsafety/7ce9c50f-8346-5974-b8fd-8561ff8cce2a/scratchpad/cball'
WD = SC + '/welcome'; FONT = SC + '/news/Cairo.ttf'
FPS = 24; OW, OH = 1280, 720; GAP = 0.45; HEAD = 3.0
FC = {}
def F(s, w='Black'):
    if (s, w) not in FC:
        f = ImageFont.truetype(FONT, s, layout_engine=ImageFont.Layout.RAQM); f.set_variation_by_name(w); FC[(s, w)] = f
    return FC[(s, w)]
names = [l.strip() for l in open('names.txt', encoding='utf-8') if l.strip()]
NAME = {i: n for i, n in enumerate(names)}; NAME[254] = 'قبائل الماريثون'
grid = np.load('world_grid.npy'); GH, GW = grid.shape; S = 2
meta = json.load(open('world_meta.json', encoding='utf-8')); cont_of = {int(k): v for k, v in meta['cont_of'].items()}
lines = [l.rstrip('\n').split('|') for l in open(WD + '/lines7.txt', encoding='utf-8') if l.strip()]

def dur(p): return float(subprocess.check_output(['ffprobe', '-v', '0', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]))
# country boxes / centroids (grid coords)
BOX, CEN = {}, {}
for i in list(range(100)) + [254]:
    ys, xs = np.nonzero(grid == i)
    if len(xs): BOX[i] = (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1); CEN[i] = (xs.mean(), ys.mean())
CB = {}
for c in set(cont_of.values()):
    bs = [BOX[i] for i in BOX if cont_of.get(i) == c or (c == 'marmali' and i == 254)]
    CB[c] = (min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs))

def find_names(t):
    hits = []
    for i, n in NAME.items():
        if i not in BOX: continue
        p = t.find(n)
        while p >= 0:
            # avoid matching inside a longer name (e.g. "دوقية الضباب" vs "جزر الضباب")
            hits.append((p, i)); p = t.find(n, p + 1)
    hits.sort(); out = []
    for p, i in hits:
        if out and p < out[-1][0] + len(NAME[out[-1][1]]):
            if len(NAME[i]) > len(NAME[out[-1][1]]): out[-1] = (p, i)
            continue
        out.append((p, i))
    return out

def view_of_box(b, pad=1.25):
    x0, y0, x1, y1 = b; w = max((x1 - x0) * pad, (y1 - y0) * pad * OW / OH, 90)
    return ((x0 + x1) / 2, (y0 + y1) / 2, min(w, GW * 1.02))
WORLD = (GW / 2, GH / 2, GW * 1.0)
def vbox_of(ids, pad=1.6):
    bs = [BOX[i] for i in ids]; return view_of_box((min(b[0] for b in bs), min(b[1] for b in bs), max(b[2] for b in bs), max(b[3] for b in bs)), pad)

# ---- timeline: each line -> (start, dur, cam, events, mode)
def plan():
    T = HEAD; segs = []
    sect = None
    for k, (spk, txt, wf) in enumerate(lines):
        d = dur(f'{WD}/{wf}')
        hits = find_names(txt); ids = [i for _, i in hits]
        mode = 'map'
        if 'قارة الرمال' in txt: sect = 'sand'
        elif 'قارة الجليد' in txt: sect = 'ice'
        elif 'قارة الغابات' in txt: sect = 'forest'
        elif 'قارة الجبال' in txt: sect = 'mountain'
        elif 'قارة البحار' in txt: sect = 'sea'
        elif 'القارة السادسة' in txt: sect = 'marmali'
        elif 'أقوى دول' in txt: sect = 'top'
        elif 'من الموارد' in txt: sect = 'res'
        elif 'قصة إمبراطورية النيزك' in txt: sect = 'story'
        elif 'دوركم' in txt: sect = 'aud'
        if sect in ('sand', 'ice', 'forest', 'mountain', 'sea'): cam = view_of_box(CB[sect], 1.15)
        elif sect == 'marmali':
            cam = (1150, 820, 1500) if 'القارة السادسة' in txt else view_of_box(CB['marmali'], 1.25)
        elif sect in ('top', 'story') and ids: cam = vbox_of(ids, 2.2 if len(ids) > 1 else 6)
        elif k < 4: cam = WORLD
        else: cam = None
        if sect == 'res': mode = 'res'
        if sect == 'aud': mode = 'aud'
        if sect == 'top': mode = 'top'
        # timed highlight events: name i shown from char position
        ev = [(T + d * p / max(1, len(txt)), i) for p, i in hits]
        segs.append(dict(k=k, wf=wf, t=T, d=d, txt=txt, cam=cam, ev=ev, mode=mode, sect=sect, ids=ids))
        T += d + GAP
    return segs, T + 2.0
SEGS, TOTAL = plan()
# fill missing cams with previous
prev = WORLD
for s in SEGS:
    if s['cam'] is None: s['cam'] = prev
    prev = s['cam']
EV = sorted(e for s in SEGS for e in s['ev'])

def ease(x): x = min(1, max(0, x)); return x * x * (3 - 2 * x)
def cam_at(t):
    prev = WORLD
    for s in SEGS:
        if t < s['t']: return prev
        c1 = s['cam']; mv = 4.0 if s['sect'] == 'marmali' and c1[2] > 500 else 1.4
        a = ease((t - s['t']) / mv)
        if a < 1 and c1 != prev:
            dist = math.hypot(c1[0] - prev[0], c1[1] - prev[1])
            w = prev[2] + (c1[2] - prev[2]) * a + math.sin(a * math.pi) * (min(dist * 0.5, 700) if dist > 300 else 0)
            return (prev[0] + (c1[0] - prev[0]) * a, prev[1] + (c1[1] - prev[1]) * a, w)
        prev = c1
    return prev

# ---- static assets
BASE = cv2.cvtColor(cv2.imread('world_base.png'), cv2.COLOR_BGR2RGB)
SEA = (95, 150, 210)
def txtimg(t, s, col=(255, 255, 255), w='Black', stroke=0, sc=(0, 0, 0)):
    f = F(s, w); b = f.getbbox(t, stroke_width=stroke); W, H = b[2] - b[0] + 8, b[3] - b[1] + 8
    im = Image.new('RGBA', (W, H)); ImageDraw.Draw(im).text((4 - b[0], 4 - b[1]), t, font=f, fill=col, stroke_width=stroke, stroke_fill=sc); return np.asarray(im)
def paste(fr, im, x, y):
    h, w = im.shape[:2]; x, y = int(x), int(y)
    x0, y0, x1, y1 = max(0, x), max(0, y), min(OW, x + w), min(OH, y + h)
    if x1 <= x0 or y1 <= y0: return
    sub = im[y0 - y:y1 - y, x0 - x:x1 - x]; a = sub[..., 3:4].astype(np.float32) / 255
    fr[y0:y1, x0:x1] = (fr[y0:y1, x0:x1] * (1 - a) + sub[..., :3] * a).astype(np.uint8)
def rect(fr, x0, y0, x1, y1, col, al):
    x0, y0, x1, y1 = max(0, int(x0)), max(0, int(y0)), min(OW, int(x1)), min(OH, int(y1))
    if x1 > x0 and y1 > y0: fr[y0:y1, x0:x1] = (fr[y0:y1, x0:x1] * (1 - al) + np.array(col) * al).astype(np.uint8)
FLAG = {}
def flag(i, h):
    if (i, h) not in FLAG:
        im = Image.open(f'flags/{i + 1:03d}.png').convert('RGBA') if i < 100 else Image.new('RGBA', (180, 120), (120, 82, 45, 255)); w = int(im.width * h / im.height)
        im = im.resize((w, h), Image.LANCZOS); a = np.asarray(im).copy()
        a[:2] = a[-2:] = (255, 255, 255, 255); a[:, :2] = a[:, -2:] = (255, 255, 255, 255); FLAG[(i, h)] = a
    return FLAG[(i, h)]
CONT_IMG = {}
# contours per country (grid coords) for highlight outline
CONT = {}
for i in BOX:
    m = (grid == i).astype(np.uint8); cs, _ = cv2.findContours(m, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE); CONT[i] = cs
SUB = {}
def sub_img(k):
    if k not in SUB:
        txt = SEGS[k]['txt']; f = F(30, 'Bold'); words = txt.split(); rows = []; cur = ''
        for w in words:
            tt = (cur + ' ' + w).strip()
            if f.getlength(tt) > 1080 and cur: rows.append(cur); cur = w
            else: cur = tt
        rows.append(cur); SUB[k] = [txtimg(r, 30, w='Bold', stroke=3, sc=(10, 15, 30)) for r in rows]
    return SUB[k]
TI = {}
def T_(key, *a, **kw):
    if key not in TI: TI[key] = txtimg(*a, **kw)
    return TI[key]
TOP = [(1, 'إمبراطورية الذهب'), (2, 'إمبراطورية الليل'), (3, 'إمبراطورية النيزك'), (4, 'مملكة الجليد الأبدي'), (5, 'اتحاد الحديد'),
       (6, 'إمبراطورية تاجور'), (7, None), (8, 'إمبراطورية التنين'), (9, 'مملكة الغابة الخضرا'), (10, 'جزر الأمواج العالية')]
RES = [('سائل المدرجين', (60, 230, 120), 'إمبراطورية النيزك'), ('سائل الريميسون', (240, 240, 250), None), ('المدرجين المصغّر', (140, 220, 100), 'إمبراطورية تاجور'),
       ('سائل الزمثة', (190, 90, 40), None), ('سائل الصيدور', (120, 200, 255), 'سلطنة الياقوت')]
NI = {n: i for i, n in enumerate(names)}
CNAME = {'sand': 'قارة الرمال', 'ice': 'قارة الجليد', 'forest': 'قارة الغابات', 'mountain': 'قارة الجبال', 'sea': 'قارة البحار', 'marmali': 'قارة البحر المرملي'}

def seg_at(t):
    cur = None
    for s in SEGS:
        if s['t'] <= t: cur = s
        else: break
    return cur

def frame(fi):
    t = fi / FPS; cx, cy, w = cam_at(t); z = OW / (w * S)  # output px per base px
    M = np.float32([[z, 0, OW / 2 - cx * S * z], [0, z, OH / 2 - cy * S * z]])
    fr = cv2.warpAffine(BASE, M, (OW, OH), flags=cv2.INTER_AREA if z < 1 else cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=SEA)
    g2o = lambda x, y: (OW / 2 + (x - cx) * S * z, OH / 2 + (y - cy) * S * z)
    s = seg_at(t)
    # sea labels
    for grp, lst in meta['seas'].items():
        for nm, x, y in lst:
            im = T_(('sea', nm), nm, 22 if grp == 'big' else 16, col=(225, 238, 255), w='SemiBold'); X, Y = g2o(x, y); paste(fr, im, X - im.shape[1] / 2, Y - im.shape[0] / 2)
    # continent label
    if s and s['sect'] in CNAME and s['mode'] == 'map':
        im = T_(('cn', s['sect']), CNAME[s['sect']], 40, col=(255, 230, 120), stroke=4, sc=(20, 25, 45)); paste(fr, im, OW / 2 - im.shape[1] / 2, 18)
    # current highlighted country (latest event within 3s)
    cur = [(te, i) for te, i in EV if te <= t and t - te < 2.6]
    if cur:
        te, i = cur[-1]; pul = 0.5 + 0.5 * math.sin((t - te) * 8)
        pts = [np.round(np.array([g2o(x, y) for x, y in c[:, 0]]) * 4).astype(np.int32) for c in CONT[i]]
        cv2.polylines(fr, pts, True, (255, 220, 60), int(3 + 2 * pul), cv2.LINE_AA, shift=2)
        X, Y = g2o(*CEN[i]); cv2.circle(fr, (int(X), int(Y)), int(6 + 6 * pul), (255, 70, 60), -1, cv2.LINE_AA)
        # flag card right side
        a = ease((t - te) / 0.25); fl = flag(i, 120); nm = T_(('nm', i), NAME[i], 30, stroke=3, sc=(10, 15, 30))
        cw = max(fl.shape[1], nm.shape[1]) + 30; x0 = OW - 20 - cw + (1 - a) * 300; y0 = 120
        rect(fr, x0, y0, x0 + cw, y0 + 190, (15, 20, 40), 0.75); paste(fr, fl, x0 + (cw - fl.shape[1]) / 2, y0 + 12); paste(fr, nm, x0 + (cw - nm.shape[1]) / 2, y0 + 140)
    # panels
    if s and s['mode'] == 'top':
        rect(fr, 0, 0, 430, OH, (12, 16, 34), 0.82); paste(fr, T_('tt', 'أقوى 10 دول', 34, col=(255, 215, 90)), 215 - 110, 14)
        for r, nm in TOP:
            y = 70 + (r - 1) * 54
            if nm: paste(fr, flag(NI[nm], 40), 20, y + 4)
            lab = T_(('top', r), f'{r}. ' + (nm or '؟ غير معروف'), 24, w='Bold'); paste(fr, lab, 410 - lab.shape[1], y + 6)
    if s and s['mode'] == 'res':
        rect(fr, 0, 0, OW, OH, (10, 12, 26), 0.72); paste(fr, T_('rt', 'أخطر 5 موارد في العالم', 40, col=(255, 215, 90)), OW / 2 - 200, 20)
        n = sum(1 for x in SEGS if x['mode'] == 'res' and x['t'] <= t) - 2  # first two lines are intro
        for j, (nm, col, owner) in enumerate(RES):
            if j > n: break
            x = OW - 140 - j * 245; y = 140; a = ease((t - [x_ for x_ in SEGS if x_['mode'] == 'res'][j + 2]['t']) / 0.4) if j + 2 < len([x_ for x_ in SEGS if x_['mode'] == 'res']) else 1
            yy = y + (1 - a) * 80
            # vial
            cv2.rectangle(fr, (int(x - 30), int(yy + 40)), (int(x + 30), int(yy + 200)), (230, 230, 240), 3, cv2.LINE_AA)
            cv2.rectangle(fr, (int(x - 26), int(yy + 90)), (int(x + 26), int(yy + 196)), col, -1)
            cv2.rectangle(fr, (int(x - 18), int(yy + 20)), (int(x + 18), int(yy + 40)), (150, 110, 70), -1)
            lab = T_(('rn', j), nm, 24, w='Bold'); paste(fr, lab, x - lab.shape[1] / 2, yy + 215)
            if owner: f2 = flag(NI[owner], 46); paste(fr, f2, x - f2.shape[1] / 2, yy + 265); o = T_(('ro', j), owner, 18, w='SemiBold'); paste(fr, o, x - o.shape[1] / 2, yy + 318)
            else: o = T_(('ro', j), 'المالك غير معروف' if j == 1 else 'لا تملكه أي دولة', 18, w='SemiBold', col=(255, 180, 180)); paste(fr, o, x - o.shape[1] / 2, yy + 275)
            r = T_(('rk', j), str(j + 1), 30, col=(255, 215, 90)); paste(fr, r, x - r.shape[1] / 2, yy - 30)
    if s and s['mode'] == 'aud':
        rect(fr, 0, 0, OW, OH, (10, 12, 26), 0.6)
        im = T_('a1', '100 حاكم من التعليقات', 56, col=(255, 215, 90), stroke=4, sc=(0, 0, 0)); paste(fr, im, OW / 2 - im.shape[1] / 2, 170)
        im = T_('a2', 'كل واحد يحكم مدينة', 40, stroke=3); paste(fr, im, OW / 2 - im.shape[1] / 2, 260)
        im = T_('a3', 'جزيرة الماريثون كلها ممنوعة', 40, col=(255, 120, 110), stroke=3); paste(fr, im, OW / 2 - im.shape[1] / 2, 330)
    # title
    if t < HEAD + 4:
        a = min(1, t / 0.6) * (1 - ease((t - HEAD - 2.5) / 1.5))
        if a > 0:
            rect(fr, 0, 250, OW, 450, (10, 14, 30), 0.65 * a)
            im = T_('title', 'عالمنا', 110, col=(255, 215, 90), stroke=5, sc=(20, 20, 30)); tmp = fr.copy(); paste(tmp, im, OW / 2 - im.shape[1] / 2, 262)
            fr[:] = (fr * (1 - a) + tmp * a).astype(np.uint8)
    # subtitles
    if s and t < s['t'] + s['d'] + 0.2:
        rows = sub_img(s['k']); hh = sum(r.shape[0] for r in rows); y = OH - 24 - hh
        rect(fr, 60, y - 8, OW - 60, OH - 16, (8, 10, 22), 0.55)
        for r in rows: paste(fr, r, OW / 2 - r.shape[1] / 2, y); y += r.shape[0]
    # fade out
    if t > TOTAL - 1.5: fr = (fr * max(0, (TOTAL - t) / 1.5)).astype(np.uint8)
    return fr.tobytes()

if __name__ == '__main__':
    # audio track
    aud = WD + '/welcome_audio.wav'
    if not os.path.exists(aud) or '--audio' in sys.argv:
        fl = WD + '/concat.txt'
        with open(fl, 'w') as f:
            for s in SEGS: f.write(f"file '{WD}/{s['wf']}'\n")
        parts = ''.join(f"[{j}:a]adelay={int(s['t'] * 1000)}|{int(s['t'] * 1000)}[a{j}];" for j, s in enumerate(SEGS))
        cmd = ['ffmpeg', '-y', '-v', 'error'] + sum([['-i', f"{WD}/{s['wf']}"] for s in SEGS], []) + ['-filter_complex', parts + ''.join(f'[a{j}]' for j in range(len(SEGS))) + f'amix=inputs={len(SEGS)}:normalize=0,apad,atrim=0:{TOTAL}[o]', '-map', '[o]', '-ar', '24000', aud]
        subprocess.run(cmd, check=True)
    NF = int(TOTAL * FPS); lim = int(sys.argv[1]) if len(sys.argv) > 1 and sys.argv[1].isdigit() else NF
    out = sys.argv[2] if len(sys.argv) > 2 else 'videos/welcome.mp4'
    print('total', TOTAL, 'frames', NF, flush=True)
    p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{OW}x{OH}', '-r', str(FPS), '-i', '-', '-i', aud,
                          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-shortest', out], stdin=subprocess.PIPE)
    with Pool(4) as pool:
        for j, b in enumerate(pool.imap(frame, range(lim), chunksize=24)):
            p.stdin.write(b)
            if j % 480 == 0: print(j, flush=True)
    p.stdin.close(); p.wait(); print('done', out)
