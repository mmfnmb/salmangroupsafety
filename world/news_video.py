import numpy as np, json, math, os, wave, subprocess
from multiprocessing import Pool
from PIL import Image, ImageDraw, ImageFont, ImageFilter
ND = '/tmp/claude-0/-home-user-salmangroupsafety/7ce9c50f-8346-5974-b8fd-8561ff8cce2a/scratchpad/cball/news'
FONT = ND + '/Cairo.ttf'; FPS = 30; OW, OH = 1280, 720
FC = {}
def F(s, w='Black'):
    if (s, w) not in FC:
        f = ImageFont.truetype(FONT, s, layout_engine=ImageFont.Layout.RAQM); f.set_variation_by_name(w); FC[(s, w)] = f
    return FC[(s, w)]
M = json.load(open('region2_meta.json', encoding='utf-8')); keys = M['keys']; ID = {k: i for i, k in enumerate(keys)}
pre = np.load('pre_grid.npy'); cur = np.load('cur_grid.npy'); GH, GW = pre.shape; S = 2
MET, MARA, ZAH, WHL, CRY, DRG = M['MET'], M['MARA'], M['ZAH'], M['WHL'], M['CRY'], M['DRG']
COL = {'ramala': (225, 170, 70), 'sanabel': (200, 210, 80), 'zaafaran': (230, 120, 60), 'gold': (240, 200, 40), 'jabalon': (120, 140, 160)}
SPEC = {MET: (120, 40, 160), MARA: (90, 160, 120), ZAH: (230, 90, 140), WHL: (40, 120, 190), CRY: (170, 230, 245), DRG: (200, 40, 40)}
lut = np.zeros((256, 3), np.uint8); lut[:] = (140, 185, 225); rng = np.random.default_rng(1)
for i, k in enumerate(keys): lut[i] = COL.get(k, tuple(int(v) for v in rng.integers(165, 205, 3)))
for v, c in SPEC.items(): lut[v] = c
LINES = [l.strip() for l in open(ND + '/lines.txt', encoding='utf-8') if l.strip()]
def wl(i):
    with wave.open(f'{ND}/n_{i}.wav') as w: return w.getnframes() / w.getframerate()
DUR = [wl(i) + 0.6 for i in range(len(LINES))]; START = [sum(DUR[:i]) for i in range(len(DUR))]; TOTAL = sum(DUR) + 2.0
def T(li, f): return START[li] + f * DUR[li]
yy, xx = np.mgrid[0:GH, 0:GW].astype(np.float32)
noise = np.asarray(Image.fromarray(np.random.default_rng(3).standard_normal((GH // 20 + 2, GW // 20 + 2)).astype(np.float32)).resize((GW, GH), Image.BICUBIC))
MX, MY = 700, 430
# conquest regions: pixels that change to Meteor
conq = []
def region(mask, t0, t1, src=(MX, MY)):
    d = np.sqrt((xx - src[0]) ** 2 + (yy - src[1]) ** 2) + noise * 25
    dm = d[mask]; lo, hi = dm.min(), dm.max(); conq.append((mask, (d - lo) / max(1, hi - lo), t0, t1))
region((pre == ID['ramala']), T(5, .1), T(5, .45))
zmask = (pre == ZAH); region(zmask & (cur == MET), T(5, .6), T(5, .85), (1560, 690)); region(zmask & (cur == WHL), T(5, .85), T(5, .98), (1500, 690))
capm = (pre == ID['sanabel']) & (cur == MET); region(capm, T(6, .05), T(6, .4))
region((pre == ID['zaafaran']), T(6, .45), T(6, .95))
DX, DY = 1560, 840
def base_grid(t):
    g = pre.copy()
    for (mask, dn, t0, t1) in conq:
        k = (t - t0) / (t1 - t0)
        if k <= 0: continue
        sel = mask & (dn <= k * 1.05)
        g[sel] = cur[sel] if k < 1 else cur[mask][0] if False else g[sel]
        g[sel] = np.where(cur[sel] == WHL, WHL, MET)
    return g
EDGEc = {}
from flagtex import textures, compose
TEX = textures([pre, cur]); PRE2 = np.asarray(Image.fromarray(pre).resize((GW * S, GH * S), Image.NEAREST)); PREC = compose(PRE2, TEX)
def cam(t):
    keyf = [(0, (800, 450, 1.0)), (T(1, 0), (1150, 640, 1.25)), (T(3, .9), (1150, 640, 1.25)), (T(4, .3), (800, 470, 1.0)), (T(8, 0), (800, 470, 1.0)), (T(8, .3), (900, 420, 1.15)), (T(9, .2), (800, 450, 1.0))]
    for i in range(len(keyf) - 1):
        (ta, a), (tb, b) = keyf[i], keyf[i + 1]
        if ta <= t < tb:
            k = min(1, (t - ta) / min(1.5, tb - ta)); k = k * k * (3 - 2 * k); return tuple(a[j] + (b[j] - a[j]) * k for j in range(3))
    return keyf[-1][1]
def arc(p0, p1, u, h):
    return (p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u - math.sin(u * math.pi) * h)
def frame(n):
    t = n / FPS; g = base_grid(t)
    g2u = np.asarray(Image.fromarray(g).resize((GW * S, GH * S), Image.NEAREST)); rgb = PREC.copy(); diff = g2u != PRE2
    for v in np.unique(g2u[diff]): m = diff & (g2u == v); rgb[m] = TEX[int(v)][m]
    im = Image.fromarray(rgb); g2 = g2u.astype(np.int16)
    edge = (np.abs(np.diff(g2, axis=0, prepend=g2[:1])) + np.abs(np.diff(g2, axis=1, prepend=g2[:, :1]))) > 0
    im.paste((255, 255, 255), (0, 0), Image.fromarray(edge.astype(np.uint8) * 255))
    if 'lava' not in EDGEc:
        gold = np.asarray(Image.fromarray(pre).resize(im.size, Image.NEAREST)) == ID['gold']
        ge = gold & ~np.asarray(Image.fromarray(gold.astype(np.uint8) * 255).filter(ImageFilter.MinFilter(5))).astype(bool)
        EDGEc['lava'] = Image.fromarray(ge.astype(np.uint8) * 255).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(3))
    pulse = 0.75 + 0.25 * math.sin(t * 3)
    im.paste((int(230 * pulse), 50, 20), (0, 0), EDGEc['lava'])
    im = im.convert('RGBA'); d = ImageDraw.Draw(im, 'RGBA')
    # missiles: 3 Madrajin (purple) then 5 Badrojin (green gas)
    for j in range(3):
        t0 = T(1, .25 + j * .18); u = (t - t0) / 1.6
        if 0 <= u <= 1:
            x, y = arc((MX, MY), (DX, DY), u, 260)
            for q in range(10): xq, yq = arc((MX, MY), (DX, DY), max(0, u - q * .015), 260); d.ellipse(((xq - 7 + q * .4) * S, (yq - 7 + q * .4) * S, (xq + 7 - q * .4) * S, (yq + 7 - q * .4) * S), fill=(170, 60, 220, 220 - q * 20))
        if 0 < u - 1 < 0.6: k = (u - 1) / 0.6; r = (30 + 90 * k) * S; d.ellipse((DX * S - r, DY * S - r, DX * S + r, DY * S + r), fill=(200, 80, 255, int(200 * (1 - k))))
    for j in range(5):
        t0 = T(2, .2 + j * .1); u = (t - t0) / 1.6
        if 0 <= u <= 1:
            x, y = arc((MX, MY), (DX + (j - 2) * 6, DY), u, 320); d.ellipse(((x - 6) * S, (y - 6) * S, (x + 6) * S, (y + 6) * S), fill=(120, 230, 90, 230))
    if t > T(2, .35):
        k = min(1, (t - T(2, .35)) / 3); fade = max(0.0, 1 - max(0, (t - T(4, .2)) / 2))
        for q in range(14):
            a = q * 2 * math.pi / 14 + t * .3; r = (20 + 60 * k) * S
            cx_, cy_ = DX * S + math.cos(a) * r * .8, DY * S + math.sin(a) * r * .5
            d.ellipse((cx_ - 40 * S * k, cy_ - 30 * S * k, cx_ + 40 * S * k, cy_ + 30 * S * k), fill=(120, 220, 80, int(70 * fade)))
    # rupture with Gold: flashing jagged line on the Meteor/Gold border
    if T(8, .1) < t < T(9, .5):
        pts = [(700 + i * 12, 400 - i * 16 + (8 if i % 2 else -8)) for i in range(14)]
        if int(t * 6) % 2 == 0: d.line([(x * S, y * S) for x, y in pts], fill=(255, 40, 30, 255), width=10)
    # labels
    def lab(x, y, s, sz=40, col=(20, 20, 20), sc=(255, 255, 255)): d.text((x * S, y * S), s, font=F(sz), fill=col, anchor='mm', direction='rtl', stroke_width=5, stroke_fill=sc)
    lab(520, 110, 'مملكة جبالون'); lab(1100, 420, 'إمبراطورية الذهب'); lab(1300, 760, 'دوقية البلور', 34)
    if t < T(5, .3): lab(330, 460, 'سلطنة رمالة')
    if t < T(6, .7): lab(650, 650, 'سلطنة الزعفران')
    lab(1535, 640, 'زهران', 26, (255, 255, 255), (40, 30, 60)); lab(1560, 800, 'إمبراطورية التنين', 32, (200, 40, 40))
    big = t > T(6, .6)
    lab(560 if big else 700, 560 if big else 395, 'إمبراطورية النيزك', 56 if big else 34, (255, 255, 255) if big else (120, 40, 160), (60, 20, 80) if big else (255, 255, 255))
    if not big: r = 30 * S; d.ellipse((MX * S - r, MY * S - r, MX * S + r, MY * S + r), outline=(120, 40, 160, 255), width=8)
    cx_, cy_, z = cam(t); vw, vh = GW * S / z, GH * S / z
    x0 = max(0, min(GW * S - vw, cx_ * S - vw / 2)); y0 = max(0, min(GH * S - vh, cy_ * S - vh / 2))
    out = im.crop((int(x0), int(y0), int(x0 + vw), int(y0 + vh))).resize((OW, OH), Image.LANCZOS); od = ImageDraw.Draw(out)
    od.rectangle((0, 0, OW, 64), fill=(170, 20, 20, 255)); od.text((OW - 30, 32), 'عاجل', font=F(36), fill=(255, 255, 255), anchor='rm', direction='rtl')
    od.text((OW / 2, 32), 'أخبار عالمنا · جزيرة الماريثون', font=F(30), fill=(255, 230, 200), anchor='mm', direction='rtl')
    if T(3, .1) < t < T(4, .1):
        k = min(1, (t - T(3, .1)) / .4); od.rounded_rectangle((OW / 2 - 330, 140, OW / 2 + 330, 290), radius=20, fill=(20, 20, 30, 230))
        od.text((OW / 2, 185), 'إمبراطورية التنين', font=F(40), fill=(255, 120, 100), anchor='mm', direction='rtl')
        od.text((OW / 2, 250), 'من المركز 1 إلى المركز 8', font=F(46), fill=(255, 230, 90), anchor='mm', direction='rtl')
    if T(7, .15) < t < T(8, .05):
        od.rounded_rectangle((OW / 2 - 420, 150, OW / 2 + 420, 250), radius=20, fill=(60, 20, 80, 235))
        od.text((OW / 2, 200), 'الإمبراطورية الاتحادية العظمى؟', font=F(50), fill=(255, 230, 90), anchor='mm', direction='rtl')
    if t > T(9, .3):
        od.text((OW / 2, OH / 2 - 40), 'بداية النهاية؟ أم حرب عالمية؟', font=F(60), fill=(255, 230, 90), anchor='mm', direction='rtl', stroke_width=6, stroke_fill=(30, 10, 10))
    i = max(k for k in range(len(START)) if t >= START[k]); sub = LINES[i]; fs = F(28, 'SemiBold')
    words = sub.split(' '); rows = [sub] if od.textlength(sub, font=fs, direction='rtl') < OW - 140 else [' '.join(words[:len(words) // 2]), ' '.join(words[len(words) // 2:])]
    y = OH - 28 - 46 * len(rows)
    for r in rows:
        tw = od.textlength(r, font=fs, direction='rtl'); od.rounded_rectangle((OW / 2 - tw / 2 - 16, y - 4, OW / 2 + tw / 2 + 16, y + 42), radius=10, fill=(0, 0, 0, 180))
        od.text((OW / 2, y + 19), r, font=fs, fill=(255, 255, 255), anchor='mm', direction='rtl'); y += 46
    if t > TOTAL - 1.5: out = Image.blend(out, Image.new('RGBA', out.size, (0, 0, 0, 255)), min(1, (t - TOTAL + 1.5) / 1.2))
    return np.asarray(out.convert('RGB')).tobytes()
if __name__ == '__main__':
    sr = 24000; vo = np.zeros(int((TOTAL + 1) * sr), np.float32)
    for i in range(len(LINES)):
        with wave.open(f'{ND}/n_{i}.wav') as w: a = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768
        s0 = int(START[i] * sr); vo[s0:s0 + len(a)] += a[:len(vo) - s0]
    rngn = np.random.default_rng(2)
    for j in range(8):
        tt = T(1, .25 + j * .18) + 1.6 if j < 3 else T(2, .2 + (j - 3) * .1) + 1.6; n_ = int(.8 * sr)
        boom = (np.sin(2 * np.pi * 50 * np.arange(n_) / sr) + rngn.standard_normal(n_) * .6) * np.exp(-np.arange(n_) / (.2 * sr)) * .35
        s0 = int(tt * sr); vo[s0:s0 + n_] += boom[:len(vo) - s0]
    with wave.open(os.path.join(ND, 'news.wav'), 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((np.clip(vo, -1, 1) * 32767).astype(np.int16).tobytes())
    N = int(TOTAL * FPS)
    ff = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{OW}x{OH}', '-r', str(FPS), '-i', '-', '-i', os.path.join(ND, 'news.wav'),
                           '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', 'videos/meteor_news.mp4'], stdin=subprocess.PIPE)
    with Pool(4) as p:
        for buf in p.imap(frame, range(N), chunksize=10): ff.stdin.write(buf)
    ff.stdin.close(); ff.wait(); print('done', TOTAL)
