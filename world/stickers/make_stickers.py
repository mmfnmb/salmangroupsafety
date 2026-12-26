# One-time sticker kit in the style of the reference channel: side-view tanks with a soldier in the hatch and the country flag,
# bunkers, pine trees, red arrows. Original artwork (drawn once here); scenes just place these PNGs.
import cairo, math, os, sys
import numpy as np
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
BLK = (.07, .07, .08)
def surf_from_pil(img):
    a = np.array(img.convert('RGBA'))[:, :, [2, 1, 0, 3]].copy(); h, w = a.shape[:2]
    return cairo.ImageSurface.create_for_data(bytearray(a.tobytes()), cairo.FORMAT_ARGB32, w, h, w * 4)
def flag_surface(i, size=240):
    fl = Image.open(os.path.join(ROOT, 'flags', f'{i + 1:03d}.png')).convert('RGB'); sc = max(size / fl.width, size / fl.height)
    fl = fl.resize((int(fl.width * sc) + 1, int(fl.height * sc) + 1), Image.LANCZOS); x, y = (fl.width - size) // 2, (fl.height - size) // 2
    return surf_from_pil(fl.crop((x, y, x + size, y + size)))
def fs(c, col, lw=9, keep=False):
    c.set_source_rgb(*col); c.fill_preserve(); c.set_source_rgb(*BLK); c.set_line_width(lw); c.set_line_join(cairo.LINE_JOIN_ROUND); c.set_line_cap(cairo.LINE_CAP_ROUND); c.stroke()
def poly(c, pts):
    c.move_to(*pts[0]); [c.line_to(*p) for p in pts[1:]]; c.close_path()
def rr(c, x, y, w, h, r):
    c.new_sub_path(); c.arc(x + w - r, y + r, r, -math.pi / 2, 0); c.arc(x + w - r, y + h - r, r, 0, math.pi / 2); c.arc(x + r, y + h - r, r, math.pi / 2, math.pi); c.arc(x + r, y + r, r, math.pi, 1.5 * math.pi); c.close_path()
def shade(col, k): return tuple(max(0, min(1, v * k)) for v in col)
def new(w, h):
    s = cairo.ImageSurface(cairo.FORMAT_ARGB32, w, h); c = cairo.Context(s); c.set_antialias(cairo.ANTIALIAS_BEST); return s, c
# ------------------------------------------------------------------ soldier head (round white face + helmet)
def soldier(c, cx, cy, r, helmet=(.38, .42, .36), look=1):
    c.arc(cx, cy, r, 0, 7); fs(c, (.98, .97, .93), r * .13)
    for sx in (-1, 1):   # eyes
        ex, ey = cx + sx * .34 * r + look * .05 * r, cy - .02 * r
        c.save(); c.translate(ex, ey); c.scale(.2 * r, .28 * r); c.arc(0, 0, 1, 0, 7); c.restore(); c.set_source_rgb(1, 1, 1); c.fill_preserve(); c.set_source_rgb(*BLK); c.set_line_width(r * .06); c.stroke()
        c.arc(ex + look * .06 * r, ey + .02 * r, .09 * r, 0, 7); c.set_source_rgb(*BLK); c.fill()
    c.new_sub_path(); c.arc(cx, cy + .2 * r, .52 * r, .08 * math.pi, .92 * math.pi); c.close_path(); fs(c, (1, 1, 1), r * .06)   # grin with teeth
    for k in range(-2, 3): c.move_to(cx + k * .17 * r, cy + .26 * r); c.line_to(cx + k * .17 * r, cy + .66 * r * (1 - abs(k) * .12)); c.set_source_rgb(*BLK); c.set_line_width(r * .035); c.stroke()
    c.new_sub_path(); c.arc(cx, cy - .12 * r, 1.04 * r, math.pi * 1.02, math.pi * 1.98); c.close_path(); fs(c, helmet, r * .12)   # helmet dome
    rr(c, cx - 1.16 * r, cy - .2 * r, 2.32 * r, .2 * r, r * .1); fs(c, shade(helmet, .8), r * .1)                       # brim
    c.move_to(cx - .75 * r, cy - .62 * r); c.curve_to(cx - .2 * r, cy - .95 * r, cx + .3 * r, cy - .95 * r, cx + .7 * r, cy - .62 * r); c.set_source_rgba(1, 1, 1, .25); c.set_line_width(r * .1); c.stroke()
def save(s, name): s.write_to_png(os.path.join(HERE, name))
def make_soldier():
    s, c = new(240, 240); soldier(c, 120, 128, 88); save(s, 'soldier_head.png')
# ------------------------------------------------------------------ tank (side view, faces right)
def tank(c, body, lower, flag, ox=0, oy=0, scale=1.0, turret_col=None, helmet=(.38, .42, .36)):
    c.save(); c.translate(ox, oy); c.scale(scale, scale); tc = turret_col or body
    # tracks and wheels
    rr(c, 60, 268, 570, 104, 50); fs(c, (.2, .2, .22), 10)
    for k in range(18): c.arc(104 + k * 31, 276, 4.5, 0, 7); c.set_source_rgb(.45, .45, .48); c.fill()   # track links
    for i in range(7):
        x = 112 + i * 78; c.arc(x, 322, 35, 0, 7); fs(c, (.66, .66, .6), 8); c.arc(x, 322, 14, 0, 7); fs(c, (.4, .4, .38), 6)
        for a in range(5): c.move_to(x, 322); c.line_to(x + 24 * math.cos(a * 1.257), 322 + 24 * math.sin(a * 1.257)); c.set_source_rgb(*BLK); c.set_line_width(4); c.stroke()
    # lower hull (rust) and upper hull
    poly(c, [(86, 272), (150, 222), (572, 222), (640, 272)]); fs(c, lower, 10)
    poly(c, [(126, 224), (176, 170), (528, 170), (586, 224)]); fs(c, body, 10)
    for x in (230, 300, 430): c.move_to(x, 176); c.line_to(x, 220); c.set_source_rgb(*BLK); c.set_line_width(5); c.stroke()
    rr(c, 100, 190, 54, 34, 6); fs(c, shade(body, .72), 7)           # rear stowage box
    c.arc(486, 196, 11, 0, 7); fs(c, (.25, .25, .27), 5)              # driver port
    # turret
    poly(c, [(232, 172), (264, 104), (440, 104), (486, 172)]); fs(c, tc, 10)
    rr(c, 468, 120, 48, 46, 10); fs(c, shade(tc, .78), 8)            # mantlet
    rr(c, 506, 134, 176, 22, 9); fs(c, shade(tc, .7), 8); rr(c, 668, 126, 30, 38, 8); fs(c, shade(tc, .55), 8)   # barrel + muzzle brake
    c.save(); c.translate(332, 104); c.scale(44, 15); c.arc(0, 0, 1, 0, 7); c.restore(); fs(c, (.18, .18, .2), 7)   # hatch
    soldier(c, 332, 72, 44, helmet)
    rr(c, 316, 100, 32, 12, 4); fs(c, shade(tc, .85), 5)             # hatch rim in front of the soldier
    # flag roundel on the turret side
    if flag is not None:
        c.save(); c.arc(366, 140, 27, 0, 7); c.clip(); c.translate(366 - 27, 140 - 27); c.scale(54 / 240, 54 / 240); c.set_source_surface(flag, 0, 0); c.paint(); c.restore()
        c.arc(366, 140, 27, 0, 7); c.set_source_rgb(*BLK); c.set_line_width(7); c.stroke()
    c.restore()
COUNTRIES = {'cry': (26, (.82, .72, .45), (.16, .27, .62)), 'jab': (60, (.82, .72, .45), (.55, .12, .16)), 'met': (99, (.55, .75, .72), (.12, .5, .5)), 'gold': (19, (.88, .62, .32), (.62, .35, .12))}
def make_tanks():
    for name, (idx, body, lower) in COUNTRIES.items():
        s, c = new(720, 400); tank(c, body, lower, flag_surface(idx)); save(s, f'tank_{name}.png')
# ------------------------------------------------------------------ bunker, pine tree, arrow
def make_bunker():
    s, c = new(380, 300); c.save(); c.translate(185, 105); c.rotate(-.42); rr(c, 0, -12, 150, 24, 9); fs(c, (.45, .42, .36), 9); c.restore()
    c.move_to(40, 270); c.curve_to(40, 120, 120, 70, 180, 70); c.curve_to(250, 70, 320, 120, 320, 270); c.close_path(); fs(c, (.78, .74, .6), 11)
    rr(c, 90, 150, 180, 38, 16); fs(c, (.12, .12, .14), 8)
    for x in (130, 180, 230): c.move_to(x, 158); c.line_to(x, 182); c.set_source_rgb(.4, .4, .45); c.set_line_width(5); c.stroke()
    c.move_to(50, 232); c.line_to(310, 232); c.set_source_rgba(0, 0, 0, .25); c.set_line_width(5); c.stroke(); save(s, 'bunker.png')
def pine(c, x, base, h, col=(.16, .5, .26)):
    w = h * .42; rr(c, x - w * .09, base - h * .2, w * .18, h * .2, 3); fs(c, (.45, .3, .18), max(4, h * .03))
    for k in range(3):
        bot = base - h * (.1 + k * .24); top = bot - h * .38; ww = w * (1 - k * .2)
        poly(c, [(x - ww / 2, bot), (x + ww / 2, bot), (x, top)]); fs(c, shade(col, 1 + .12 * k), max(4, h * .03))
def make_pines():
    s, c = new(200, 330); pine(c, 100, 320, 300); save(s, 'pine.png')
    s, c = new(900, 420)
    for x, b, h in ((120, 400, 250), (260, 410, 330), (400, 400, 280), (520, 412, 360), (660, 402, 290), (790, 408, 240)): pine(c, x, b, h)
    save(s, 'pine_cluster.png')
def make_arrow():
    s, c = new(700, 220)
    c.move_to(20, 100); c.curve_to(200, 70, 380, 70, 520, 80); c.line_to(520, 20); c.line_to(690, 112); c.line_to(520, 205); c.line_to(520, 142); c.curve_to(380, 150, 200, 150, 20, 130); c.close_path()
    g = cairo.LinearGradient(0, 20, 0, 205); g.add_color_stop_rgb(0, .85, .1, .08); g.add_color_stop_rgb(.5, 1, .45, .15); g.add_color_stop_rgb(1, .8, .08, .06)
    c.set_source(g); c.fill_preserve(); c.set_source_rgba(.35, .02, .02, .9); c.set_line_width(7); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke(); save(s, 'arrow_red.png')
if __name__ == '__main__':
    make_soldier(); make_tanks(); make_bunker(); make_pines(); make_arrow()
    names = ['tank_cry', 'tank_jab', 'tank_met', 'tank_gold', 'soldier_head', 'bunker', 'pine', 'pine_cluster', 'arrow_red']
    sheet = Image.new('RGB', (1500, 900), (125, 160, 215)); x = y = 10; rowh = 0
    for n in names:
        im = Image.open(os.path.join(HERE, n + '.png')).convert('RGBA'); im.thumbnail((470, 330))
        if x + im.width > 1490: x = 10; y += rowh + 12; rowh = 0
        sheet.paste(im, (x, y), im); x += im.width + 12; rowh = max(rowh, im.height)
    sheet.save(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'sheet.png')); print('ok')
