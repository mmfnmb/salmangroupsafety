# 12-second STYLE sample only (no story events): round-faced characters with bodies, tanks instead of balls on the map,
# and an illustrative forest scene. Countries are shown by their own flags.
import numpy as np, math, subprocess, sys, cairo
from PIL import Image, ImageDraw, ImageFont
SC = '/tmp/claude-0/-home-user-salmangroupsafety/7ce9c50f-8346-5974-b8fd-8561ff8cce2a/scratchpad/cball'
FONT = SC + '/news/Cairo.ttf'; W, H, FPS = 1280, 720, 24; TOTAL = 12.0
OUT = sys.argv[1] if len(sys.argv) > 1 else SC + '/style_preview.mp4'
def F(s):
    f = ImageFont.truetype(FONT, s, layout_engine=ImageFont.Layout.RAQM); f.set_variation_by_name('Black'); return f
def ease(x): x = min(1, max(0, x)); return x * x * (3 - 2 * x)
def csurf(img):
    a = np.array(img.convert('RGBA'))[:, :, [2, 1, 0, 3]].copy(); h, w = a.shape[:2]
    return cairo.ImageSurface.create_for_data(bytearray(a.tobytes()), cairo.FORMAT_ARGB32, w, h, w * 4)
MAP = Image.open('world_now.png').convert('RGB')
def flag_img(i, w, h):
    fl = Image.open(f'flags/{i + 1:03d}.png').convert('RGB'); sc = max(w / fl.width, h / fl.height)
    fl = fl.resize((int(fl.width * sc) + 1, int(fl.height * sc) + 1), Image.LANCZOS); x, y = (fl.width - w) // 2, (fl.height - h) // 2
    return fl.crop((x, y, x + w, y + h))
CRY, JAB, MET, GOLD = 26, 60, 99, 19
HEAD = {i: csurf(flag_img(i, 240, 240)) for i in (CRY, JAB)}
BANNER = {i: csurf(flag_img(i, 60, 40)) for i in (CRY, JAB, MET, GOLD)}
TXT = {}
def txt(key, s, size, col=(255, 255, 255)):
    if key not in TXT:
        f = F(size); b = f.getbbox(s, stroke_width=5); im = Image.new('RGBA', (b[2] - b[0] + 14, b[3] - b[1] + 14))
        ImageDraw.Draw(im).text((7 - b[0], 7 - b[1]), s, font=f, fill=col, stroke_width=5, stroke_fill=(20, 20, 30)); TXT[key] = np.asarray(im)
    return TXT[key]
def paste(fr, im, x, y):
    h, w = im.shape[:2]; x, y = int(x - w / 2), int(y)
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x1 <= x0 or y1 <= y0: return
    sub = im[y0 - y:y1 - y, x0 - x:x1 - x]; a = sub[..., 3:4] / 255.0
    fr[y0:y1, x0:x1] = (fr[y0:y1, x0:x1] * (1 - a) + sub[..., :3] * a).astype(np.uint8)
BLK = (.08, .08, .1)
def outline(c, lw): c.set_line_width(lw); c.set_source_rgb(*BLK); c.stroke_preserve if False else None
def fillstroke(c, col, lw):
    c.set_source_rgb(*col); c.fill_preserve(); c.set_source_rgb(*BLK); c.set_line_width(lw); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke()
def rrect(c, x, y, w, h, r):
    c.new_sub_path(); c.arc(x + w - r, y + r, r, -math.pi / 2, 0); c.arc(x + w - r, y + h - r, r, 0, math.pi / 2); c.arc(x + r, y + h - r, r, math.pi / 2, math.pi); c.arc(x + r, y + r, r, math.pi, 1.5 * math.pi); c.close_path()
def tank(c, x, y, s, col, trim, t, flipx=1, flag=None, turret=0.0, head=None, head_t=0.0):
    c.save(); c.translate(x, y); c.scale(s * flipx, s)
    # tracks + wheels
    rrect(c, -80, -34, 160, 36, 17); fillstroke(c, (.22, .22, .25), 5)
    for k in range(5):
        wx = -58 + k * 29; c.arc(wx, -16, 12, 0, 7); fillstroke(c, (.5, .5, .55), 4)
        a = t * 5 + k; c.move_to(wx, -16); c.line_to(wx + 8 * math.cos(a), -16 + 8 * math.sin(a)); c.set_source_rgb(*BLK); c.set_line_width(3); c.stroke()
    # hull
    c.move_to(-68, -34); c.line_to(-52, -62); c.line_to(52, -62); c.line_to(70, -34); c.close_path(); fillstroke(c, col, 5)
    c.move_to(-52, -50); c.line_to(52, -50); c.set_source_rgb(*trim); c.set_line_width(7); c.stroke()
    # turret + barrel
    rrect(c, 12, -96, 100 if False else 74, 34, 14)
    c.set_source_rgb(*col); c.fill_preserve(); c.set_source_rgb(*BLK); c.set_line_width(5); c.stroke()
    c.save(); c.translate(80, -80); c.rotate(turret); rrect(c, 0, -7, 86, 14, 5); fillstroke(c, trim, 4); c.restore()
    c.arc(-12 + 36, -96, 12, math.pi, 2 * math.pi); fillstroke(c, (.35, .35, .4), 4)   # hatch
    if head is not None:   # the commander peeks out of the hatch
        hx, hy = 24, -118 - 6 * abs(math.sin(head_t * 2))
        c.save(); c.translate(hx, hy); c.scale(1 / s / flipx if False else 1, 1)
        c.restore()
    if flag is not None:
        c.move_to(-60, -62); c.line_to(-60, -118); c.set_source_rgb(*BLK); c.set_line_width(4); c.stroke()
        c.save(); c.translate(-60, -118); c.scale(.62, .62); c.set_source_surface(flag, 0, 0); c.rectangle(0, 0, 60, 40); c.fill(); c.restore()
        c.rectangle(-60, -118, 37, 25); c.set_source_rgb(*BLK); c.set_line_width(3); c.stroke()
    c.restore()
def face(c, cx, cy, r, look, blink, mood):
    for sx in (-1, 1):
        ex, ey = cx + sx * .34 * r, cy - .08 * r; ry = (.3 if not blink else .04) * r
        c.save(); c.translate(ex, ey); c.scale(.25 * r, max(ry, .01)); c.arc(0, 0, 1, 0, 7); c.restore()
        c.set_source_rgb(1, 1, 1); c.fill_preserve(); c.set_source_rgb(*BLK); c.set_line_width(.045 * r); c.stroke()
        if not blink:
            c.arc(ex + look[0] * .09 * r, ey + look[1] * .09 * r, .1 * r, 0, 7); c.set_source_rgb(*BLK); c.fill()
            c.arc(ex + look[0] * .09 * r - .03 * r, ey + look[1] * .09 * r - .04 * r, .03 * r, 0, 7); c.set_source_rgb(1, 1, 1); c.fill()
        if mood == 'angry':
            c.move_to(ex - sx * .3 * r, ey - .42 * r + (0 if sx < 0 else 0)); c.line_to(ex + sx * .3 * r, ey - .24 * r - .13 * r); c.set_source_rgb(*BLK); c.set_line_width(.06 * r); c.stroke()
    c.new_sub_path(); c.arc(cx, cy + .22 * r, .38 * r, .12 * math.pi, .88 * math.pi); c.close_path()
    c.set_source_rgb(.55, .08, .12); c.fill_preserve(); c.set_source_rgb(*BLK); c.set_line_width(.045 * r); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke()
def head(c, cx, cy, r, flag, look, blink, mood='happy'):
    c.save(); c.arc(cx, cy, r, 0, 7); c.clip(); c.save(); c.translate(cx - r, cy - r); c.scale(2 * r / 240, 2 * r / 240); c.set_source_surface(flag, 0, 0); c.paint(); c.restore(); c.reset_clip(); c.restore()
    c.arc(cx, cy, r, 0, 7); c.set_source_rgb(*BLK); c.set_line_width(r * .11); c.stroke()
    c.new_sub_path(); c.arc(cx, cy, r * .9, 0, 7); c.set_source_rgba(1, 1, 1, .0); c.fill()
    # white face plate so the eyes read on any flag
    c.save(); c.arc(cx, cy + .02 * r, .66 * r, 0, 7); c.set_source_rgba(1, 1, 1, .85); c.fill(); c.restore()
    face(c, cx, cy, r, look, blink, mood)
def limb(c, pts, lw):
    c.move_to(*pts[0]); [c.line_to(*p) for p in pts[1:]]; c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND); c.set_source_rgb(*BLK); c.set_line_width(lw); c.stroke()
def person(c, x, ground, s, flag, t, wave_arm=1, look=(0, 0), mood='happy', phase=0.0):
    bob = math.sin(t * 3 + phase) * 4 * s; r = 62 * s; hip = (x, ground - 110 * s + bob); neck = (x, hip[1] - 86 * s); hc = (x, neck[1] - r * .92)
    legs = 10 * s
    limb(c, [hip, (x - 30 * s, ground - 50 * s), (x - 40 * s - legs, ground)], 11 * s); limb(c, [hip, (x + 30 * s, ground - 50 * s), (x + 40 * s + legs, ground)], 11 * s)
    for fx in (-1, 1):   # shoes
        c.arc(x + fx * (40 * s + legs) + fx * 6 * s, ground - 4 * s, 9 * s, 0, 7); fillstroke(c, (1, 1, 1), 4 * s)
    limb(c, [neck, hip], 12 * s)
    sh = (x, neck[1] + 12 * s); wv = math.sin(t * 7 + phase)
    limb(c, [sh, (x - 44 * s, sh[1] + 40 * s), (x - 50 * s, sh[1] + 86 * s)], 10 * s)
    ha = (x + 48 * s, sh[1] - 40 * s - 22 * s * wv) if wave_arm else (x + 44 * s, sh[1] + 40 * s)
    limb(c, [sh, (x + 42 * s, sh[1] + 10 * s), ha], 10 * s)
    for hnd in ((x - 50 * s, sh[1] + 90 * s), ha):
        c.arc(hnd[0], hnd[1], 11 * s, 0, 7); fillstroke(c, (1, 1, 1), 4 * s)
    blink = (t * 1.0 + phase) % 3.2 < .12
    head(c, hc[0], hc[1], r, flag, look, blink, mood)
def tree(c, x, base, s, sway):
    c.rectangle(x - 9 * s, base - 70 * s, 18 * s, 70 * s); fillstroke(c, (.5, .33, .2), 4)
    for dx, dy, rr in ((0, -100, 52), (-34, -78, 38), (34, -78, 38)):
        c.arc(x + dx * s + sway, base + dy * s, rr * s, 0, 7); fillstroke(c, (.2, .58, .26), 4)
def scene_forest(c, t):
    g = cairo.LinearGradient(0, 0, 0, H); g.add_color_stop_rgb(0, .55, .8, .98); g.add_color_stop_rgb(1, .85, .94, .85); c.set_source(g); c.paint()
    c.arc(1050, 120, 55, 0, 7); fillstroke(c, (1, .9, .4), 5)
    for k, (col, base, amp) in enumerate(((.5, .78, .62), (.35, .62, .48), (.25, .5, .38))):   # hills
        c.move_to(0, H)
        for x in range(0, W + 40, 40): c.line_to(x, 430 + k * 28 + 22 * math.sin(x / 150 + k * 2))
        c.line_to(W, H); c.close_path(); c.set_source_rgb(.18 + k * .04, .5 + k * .05, .25 + k * .03); c.fill_preserve(); c.set_source_rgb(*BLK); c.set_line_width(4); c.stroke()
    for i, x in enumerate(range(60, W, 120)): tree(c, x + (i % 2) * 30, 470 + (i % 3) * 8, .75, 3 * math.sin(t * 1.5 + i))
    c.rectangle(0, 560, W, H - 560); c.set_source_rgb(.3, .68, .3); c.fill_preserve(); c.set_source_rgb(*BLK); c.set_line_width(5); c.stroke()
    for i, x in enumerate(range(-20, W, 150)): tree(c, x + 40, 580, 1.15, 4 * math.sin(t * 1.5 + i * 2))
GRID = {CRY: (506, 966), JAB: (838, 937), MET: (695, 918), GOLD: (1067, 930)}
NAMES = {CRY: 'دوقية البلور', JAB: 'مملكة جبالون', MET: 'إمبراطورية النيزك', GOLD: 'إمبراطورية الذهب'}
TCOL = {CRY: ((.18, .3, .65), (1, .8, .25)), JAB: ((.6, .12, .16), (1, .85, .3)), MET: ((.1, .6, .55), (.2, .3, .8)), GOLD: ((.9, .55, .2), (1, .9, .4))}
def frame(n):
    t = n / FPS; surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, W, H); c = cairo.Context(surf); c.set_antialias(cairo.ANTIALIAS_BEST)
    names = []
    if t < 6.0:   # top-down map with little tanks instead of balls
        u = t / 6; w = 760 - 70 * ease(u); h = w * 9 / 16; cx = 560 + 340 * ease(u); x0, y0 = cx - w / 2, 940 - h / 2
        crop = MAP.crop((int(x0 * 2), int(y0 * 2), int((x0 + w) * 2), int((y0 + h) * 2))).resize((W, H), Image.LANCZOS)
        c.set_source_surface(csurf(crop), 0, 0); c.paint()
        for i, (gx, gy) in GRID.items():
            sx, sy = (gx - x0) * W / w, (gy - y0) * H / h
            if -80 < sx < W + 80:
                col, trim = TCOL[i]; tank(c, sx + 8 * math.sin(t * 1.3 + i), sy + 100 + 3 * math.sin(t * 6 + i), .8, col, trim, t, 1 if i != GOLD else -1, BANNER[i], .06 * math.sin(t * 2 + i))
    else:
        lt = t - 6.0; scene_forest(c, t)
        tx = 930 + 520 * (1 - ease(lt / 1.4)); person(c, 330, 600, 1.25, HEAD[CRY], t, 1, (.8, 0), 'happy', 0.0)
        tank(c, tx, 628, 1.45, TCOL[JAB][0], TCOL[JAB][1], t * (1.0 if lt > 1.4 else 3.0), -1, BANNER[JAB], .1 * math.sin(t * 2))
        r = 52 * 1.1; hx, hy = tx - 35, 628 - 150 * 1.45 + 6 * math.sin(t * 3)   # commander in the hatch
        head(c, hx, hy, r, HEAD[JAB], (.8, 0), (t % 3.2) < .12, 'happy')
        limb(c, [(hx - 30, hy + r * .85), (hx - 80, hy + r * .35 - 14 * math.sin(t * 7))], 9); c.arc(hx - 84, hy + r * .3 - 14 * math.sin(t * 7), 10, 0, 7); fillstroke(c, (1, 1, 1), 4)
        if lt > 1.4:
            names.append((330, 622, NAMES[CRY])); names.append((tx - 20, 640 + 40, NAMES[JAB]))
    buf = np.frombuffer(surf.get_data(), np.uint8).reshape(H, W, 4); fr = buf[:, :, [2, 1, 0]].copy()
    for x, y, s in names: paste(fr, txt(s, s, 30), x, y)
    paste(fr, txt('wm', 'معاينة ستايل فقط', 24, (255, 255, 255)), W - 130, H - 52)
    k = max(0.0, 1 - abs(t - 6.0) / .2)
    if k > 0: fr = (fr * (1 - k) + 255 * k).astype(np.uint8)
    if t < .3: fr = (fr * (t / .3)).astype(np.uint8)
    if t > TOTAL - .4: fr = (fr * max(0, (TOTAL - t) / .4)).astype(np.uint8)
    return fr.tobytes()
if __name__ == '__main__':
    only = int(sys.argv[2]) if len(sys.argv) > 2 else None
    if only is not None:
        from PIL import Image as I; I.frombytes('RGB', (W, H), frame(only)).save(OUT); sys.exit()
    p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', OUT], stdin=subprocess.PIPE)
    for n in range(int(TOTAL * FPS)): p.stdin.write(frame(n))
    p.stdin.close(); p.wait(); print('done', OUT)
