# 15-second preview of the forest battle (Jabalon's few heavy tanks vs Crystal's many light tanks), built only from stickers.
import numpy as np, math, subprocess, sys, os, wave
from PIL import Image, ImageDraw, ImageFont
SC = '/tmp/claude-0/-home-user-salmangroupsafety/7ce9c50f-8346-5974-b8fd-8561ff8cce2a/scratchpad/cball'
ST = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'stickers'); FONT = SC + '/news/Cairo.ttf'
OUT = sys.argv[1] if len(sys.argv) > 1 else SC + '/battle_preview.mp4'
W, H, FPS, TOTAL = 1280, 720, 24, 15.0; TA = 6.0
def ease(x): x = min(1, max(0, x)); return x * x * (3 - 2 * x)
_c = {}
def spr(name, scale=1.0, flip=False, folder=ST, rot=0):
    k = (name, round(scale, 3), flip, rot)
    if k not in _c:
        im = Image.open(os.path.join(folder, name)).convert('RGBA'); im = im.resize((max(1, int(im.width * scale)), max(1, int(im.height * scale))), Image.LANCZOS)
        if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT)
        if rot: im = im.rotate(rot, expand=True, resample=Image.BICUBIC)
        _c[k] = im
    return _c[k]
def put(base, im, x, y, anchor='bc'):   # anchor: bottom-center by default, 'cc' for centre
    if anchor == 'bc': x, y = x - im.width // 2, y - im.height
    else: x, y = x - im.width // 2, y - im.height // 2
    base.paste(im, (int(x), int(y)), im)
FC = {}
def font(s):
    if s not in FC:
        f = ImageFont.truetype(FONT, s, layout_engine=ImageFont.Layout.RAQM); f.set_variation_by_name('Black'); FC[s] = f
    return FC[s]
def chip(base, text, x, y, size=30, col=(255, 255, 255)):
    f = font(size); b = f.getbbox(text); w, h = b[2] - b[0] + 36, b[3] - b[1] + 24
    d = ImageDraw.Draw(base, 'RGBA'); d.rounded_rectangle((x - w // 2, y - h // 2, x + w // 2, y + h // 2), radius=16, fill=(15, 20, 35, 215))
    d.text((x, y), text, font=f, fill=col, anchor='mm')
MAP = Image.open('world_now.png').convert('RGB')
EXPL = ['tank_explosion2.png', 'tank_explosion3.png', 'tank_explosion4.png', 'tank_explosion8.png', 'tank_explosion7.png', 'tank_explosion1.png']
def boom(base, t, t0, x, y, size):
    i = int((t - t0) / .075)
    if 0 <= i < len(EXPL):
        im = Image.open(os.path.join(ST, 'kenney', EXPL[i])).convert('RGBA'); k = size / 64; im = im.resize((int(im.width * k), int(im.height * k)), Image.LANCZOS); put(base, im, x, y, 'cc')
# ------------------------------------------------------------- scene B timeline (forest)
HEAVY = [(900, 640), (1060, 678)]; LIGHT_SC, HEAVY_SC = .42, .55
N = 16; SPAWN = [.1 + .33 * i for i in range(N)]; SPEED = 150
def lx(i, lt): return -150 + SPEED * (lt - SPAWN[i])
def ly(i): return 606 + (i % 4) * 20
KILL = {i: SPAWN[i] + 3.2 for i in range(8)}
HDEAD = {1: 7.4, 0: 8.4}
SHOTS = []   # (t_fire, t_hit, x0, y0, x1, y1, dir)
for i, kt in KILL.items():
    h = HEAVY[i % 2]; x0, y0 = h[0] - 178, h[1] - 165; x1, y1 = lx(i, kt) + 40, ly(i) - 100; SHOTS.append((kt - .7, kt, x0, y0, x1, y1, -1))
for j, ft in enumerate((4.6, 5.0, 5.4, 5.8, 6.1, 6.5, 6.9, 7.3)):
    tgt = 1 if ft < 7.4 else 0; hx, hy = HEAVY[tgt]; i = 8 + (j % 4); SHOTS.append((ft, ft + .6, lx(i, ft) + 70, ly(i) - 120, hx - 100, hy - 140, 1))
EVENTS = [(kt, 'k') for kt in KILL.values()] + [(HDEAD[0], 'h'), (HDEAD[1], 'h')] + [(s[0], 'f') for s in SHOTS]
def forest_bg(lt):
    img = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(img)
    for y in range(H): k = y / H; d.line([(0, y), (W, y)], fill=(int(120 + 100 * k), int(180 + 55 * k), int(235 - 20 * k), 255))
    d.ellipse((900, 60, 1010, 170), fill=(255, 240, 170, 255), outline=(20, 20, 25, 255), width=5)
    for x in range(-100, W + 300, 330): put(img, spr('pine_cluster.png', .72), x + 120, 470, 'bc')
    d.rectangle((0, 470, W, 520), fill=(60, 120, 80, 255))
    for x in range(-60, W + 300, 330): put(img, spr('pine_cluster.png', 1.0), x + 190, 548, 'bc')
    d.rectangle((0, 548, W, H), fill=(78, 150, 78, 255), outline=(20, 20, 25, 255), width=5); d.polygon([(0, 640), (W, 600), (W, H), (0, H)], fill=(196, 160, 108, 255))
    d.line([(0, 640), (W, 600)], fill=(20, 20, 25, 255), width=5)
    return img
BG = None
def scene_b(lt):
    global BG
    if BG is None: BG = Image.open(os.path.join(ST, 'backgrounds', 'forest_scene.png')).convert('RGBA')   # 'Forest scene' by Ironthunder, CC-BY 4.0
    px = int((BG.width - W) * ease(lt / 9.0)); f = BG.crop((px, 0, px + W, H))
    for k, (hx, hy) in enumerate(HEAVY):
        if lt < HDEAD[k]: put(f, spr('tank2_heavy_jab.png', HEAVY_SC, True), hx, hy + 2 * math.sin(lt * 4 + k))
    order = sorted(range(N), key=lambda i: ly(i))
    for i in order:
        if lt < SPAWN[i]: continue
        if i in KILL and lt >= KILL[i]: continue
        put(f, spr('tank2_light_cry.png', LIGHT_SC), lx(i, lt), ly(i) + 2 * math.sin(lt * 6 + i))
    for (tf, th, x0, y0, x1, y1, dr) in SHOTS:
        if tf <= lt < th:
            u = (lt - tf) / (th - tf); put(f, spr('tank_bulletFly3.png', 1.9, dr < 0, os.path.join(ST, 'kenney')), x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, 'cc')
        if tf <= lt < tf + .12: put(f, spr('tank_explosion2.png', 1.2, False, os.path.join(ST, 'kenney')), x0, y0, 'cc')
    for i, kt in KILL.items(): boom(f, lt, kt, lx(i, kt) + 20, ly(i) - 90, 150)
    for k, tt in HDEAD.items(): boom(f, lt, tt, HEAVY[k][0], HEAVY[k][1] - 130, 300); boom(f, lt, tt + .25, HEAVY[k][0] - 70, HEAVY[k][1] - 90, 190)
    if 0.4 < lt < 3.4: chip(f, 'دبابات جبالون: قليلة وجودتها عالية', 930, 330)
    if 0.4 < lt < 3.4: chip(f, 'دبابات البلور: كتير وجودتها أقل', 330, 190)
    if 3.6 < lt < 7.4: chip(f, 'كل دبابة تموت.. تلاقي 10', W // 2, 100, 40, (255, 220, 90))
    if lt > 8.6: chip(f, 'البلور تهزم جبالون', W // 2, 100, 44, (255, 220, 90))
    shake = 0
    for (tt, kind) in EVENTS:
        if kind == 'h' and 0 < lt - tt < .3: shake = 8
    return f, shake
# ------------------------------------------------------------- scene A timeline (map)
def g2s(gx, gy, x0, y0, w):
    return (gx - x0) * W / w, (gy - y0) * W / w
def scene_a(t):
    u = t / TA; w = 860 - 190 * ease(u); h = w * 9 / 16; cx, cy = 700, 925; x0, y0 = cx - w / 2, cy - h / 2
    base = MAP.crop((int(x0 * 2), int(y0 * 2), int((x0 + w) * 2), int((y0 + h) * 2))).resize((W, H), Image.LANCZOS).convert('RGBA')
    e = ease((t - .4) / 4.6)
    for gx, gy, sc in ((716, 905, .3), (742, 930, .26)):
        sx, sy = g2s(gx, gy, x0, y0, w); put(base, spr('pine_cluster.png', sc), sx, sy + 40)
    for k in range(2):   # Jabalon heavy tanks come from the right along a red arrow
        gx = 880 + 20 * k - (880 - 760) * e; gy = 937 + 14 * k; sx, sy = g2s(gx, gy, x0, y0, w); put(base, spr('tank2_heavy_jab.png', .36, True), sx, sy + 90)
    for k in range(6):   # Crystal light tanks come from the left
        gx = 470 + 18 * (k % 3) - (470 - 640) * e * (1 if True else 0) + 0; gx = 430 + 16 * (k % 3) + (640 - 430) * e; gy = 928 + 11 * (k // 3) + 9 * (k % 3); sx, sy = g2s(gx, gy, x0, y0, w); put(base, spr('tank2_light_cry.png', .27), sx, sy + 70)
    sx, sy = g2s(850, 915, x0, y0, w); put(base, spr('arrow_red.png', .34, True), sx, sy - 30, 'cc')
    sx, sy = g2s(560, 915, x0, y0, w); put(base, spr('arrow_red.png', .34), sx, sy - 30, 'cc')
    chip(base, 'معاينة: معركة الغابة على حدود النيزك', W // 2, 56, 32)
    return base
def frame(n):
    t = n / FPS
    if t < TA: im = scene_a(t); sh = 0
    else: im, sh = scene_b(t - TA)
    if sh: im = im.transform(im.size, Image.AFFINE, (1, 0, np.random.randint(-sh, sh + 1), 0, 1, np.random.randint(-sh, sh + 1)))
    arr = np.asarray(im.convert('RGB')).copy()
    k = max(0.0, 1 - abs(t - TA) / .2)
    if k > 0: arr = (arr * (1 - k) + 255 * k).astype(np.uint8)
    if t < .3: arr = (arr * (t / .3)).astype(np.uint8)
    if t > TOTAL - .4: arr = (arr * max(0, (TOTAL - t) / .4)).astype(np.uint8)
    return arr.tobytes()
def audio(path):
    sr = 24000; a = np.zeros(int(TOTAL * sr), np.float32); rg = np.random.default_rng(1)
    for tt, kind in EVENTS:
        t0 = TA + tt; n = int((.6 if kind != 'f' else .18) * sr); s0 = int(t0 * sr)
        if s0 + n > len(a): continue
        nz = rg.standard_normal(n) * np.exp(-np.arange(n) / (n * (.25 if kind != 'f' else .3)))
        tone = np.sin(2 * np.pi * (55 if kind != 'f' else 110) * np.arange(n) / sr) * np.exp(-np.arange(n) / (n * .3))
        a[s0:s0 + n] += (nz * .5 + tone * .5) * (.55 if kind == 'h' else .3 if kind == 'k' else .22)
    with wave.open(path, 'wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes())
if __name__ == '__main__':
    if len(sys.argv) > 2:
        Image.frombytes('RGB', (W, H), frame(int(float(sys.argv[2]) * FPS))).save(OUT); sys.exit()
    wav = OUT.replace('.mp4', '.wav'); audio(wav)
    p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', wav, '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', OUT], stdin=subprocess.PIPE)
    for n in range(int(TOTAL * FPS)): p.stdin.write(frame(n))
    p.stdin.close(); p.wait(); print('done', OUT)
