# Better tanks: 4 types (medium, heavy, light, self-propelled gun), shaded, with rivets, mud, camo patches, soldier in the hatch and the country flag.
import cairo, math, os, random, sys
from PIL import Image
from make_stickers import fs, poly, rr, shade, soldier, flag_surface, new, save, BLK, HERE
def shine(c, draw_path, top=.28, bot=.22):
    """light from above: clip to the shape and lay a soft gradient over it"""
    c.save(); draw_path(); c.clip(); x0, y0, x1, y1 = c.clip_extents()
    g = cairo.LinearGradient(0, y0, 0, y1); g.add_color_stop_rgba(0, 1, 1, 1, top); g.add_color_stop_rgba(.55, 1, 1, 1, 0); g.add_color_stop_rgba(1, 0, 0, 0, bot)
    c.set_source(g); c.paint(); c.restore()
def camo(c, draw_path, col, seed):
    r = random.Random(seed); c.save(); draw_path(); c.clip(); x0, y0, x1, y1 = c.clip_extents()
    for _ in range(5):
        cx, cy = r.uniform(x0, x1), r.uniform(y0, y1); c.save(); c.translate(cx, cy); c.scale(r.uniform(28, 70), r.uniform(10, 22)); c.arc(0, 0, 1, 0, 7); c.restore()
        c.set_source_rgba(*shade(col, .78), .55); c.fill()
    c.restore()
def rivets(c, x, y, n, dx, r=3.6):
    for i in range(n): c.arc(x + i * dx, y, r, 0, 7); c.set_source_rgb(*BLK); c.fill()
def track_set(c, x0, x1, ytop, h, n, wr, big_ends=True):
    rr(c, x0, ytop, x1 - x0, h, h / 2); fs(c, (.2, .2, .22), 10)
    k = int((x1 - x0) / 20)
    for i in range(k):   # tread blocks on top and bottom edges
        x = x0 + 20 + i * 20; c.rectangle(x, ytop - 5, 10, 9); c.set_source_rgb(.12, .12, .13); c.fill(); c.rectangle(x, ytop + h - 4, 10, 9); c.fill()
    cy = ytop + h / 2 + 2; span = (x1 - x0 - 2 * wr - 30) / (n - 1)
    for i in range(n):
        x = x0 + wr + 15 + i * span; rad = wr * (1.12 if (big_ends and i in (0, n - 1)) else 1)
        c.arc(x, cy, rad, 0, 7); fs(c, (.62, .62, .56), 8); c.arc(x, cy, rad * .45, 0, 7); fs(c, (.38, .38, .36), 6)
        for a in range(6): c.arc(x + rad * .72 * math.cos(a * 1.047), cy + rad * .72 * math.sin(a * 1.047), 2.6, 0, 7); c.set_source_rgb(*BLK); c.fill()
    for i in range(n - 1):   # return rollers
        x = x0 + wr + 15 + (i + .5) * span; c.arc(x, ytop + 6, 8, 0, 7); fs(c, (.5, .5, .48), 5)
def mud(c, x0, x1, y, seed):
    r = random.Random(seed)
    for _ in range(26):
        x = r.uniform(x0, x1); yy = y + r.uniform(-14, 4); c.arc(x, yy, r.uniform(2.5, 7), 0, 7); c.set_source_rgba(.32, .22, .12, .6); c.fill()
def flag_roundel(c, flag, x, y, r):
    if flag is None: return
    c.save(); c.arc(x, y, r, 0, 7); c.clip(); c.translate(x - r, y - r); c.scale(2 * r / 240, 2 * r / 240); c.set_source_surface(flag, 0, 0); c.paint(); c.restore()
    c.arc(x, y, r, 0, 7); c.set_source_rgb(*BLK); c.set_line_width(7); c.stroke()
def barrel(c, x, y, length, th, col, brake=True, double=False):
    def p(): rr(c, x, y - th / 2, length, th, th * .4)
    p(); fs(c, shade(col, .72), 8); shine(c, p, .3, .25)
    if double: rr(c, x + length * .45, y - th / 2 - 5, length * .1, th + 10, 5); fs(c, shade(col, .6), 6)
    if brake: rr(c, x + length - 24, y - th * .9, 34, th * 1.8, 8); fs(c, shade(col, .55), 8); [ (c.move_to(x + length - 12 + k * 9, y - th * .9), c.line_to(x + length - 12 + k * 9, y + th * .9), c.set_source_rgb(*BLK), c.set_line_width(3), c.stroke()) for k in range(2) ]
    c.arc(x + length + 11, y, th * .22, 0, 7); c.set_source_rgb(*BLK); c.fill()   # bore
def drawtank(c, kind, body, lower, flag, seed=1, helmet=(.38, .42, .36)):
    c.save(); c.translate(0, 46)
    c.save(); c.translate(360, 392); c.scale(310, 13); c.arc(0, 0, 1, 0, 7); c.restore(); c.set_source_rgba(0, 0, 0, .28); c.fill()   # ground shadow
    if kind == 'medium':
        track_set(c, 60, 640, 268, 104, 7, 34); mud(c, 80, 620, 366, seed)
        hp = lambda: poly(c, [(84, 272), (150, 222), (572, 222), (644, 272)]); hp(); fs(c, lower, 10); shine(c, hp)
        up = lambda: poly(c, [(126, 224), (176, 170), (528, 170), (590, 224)]); up(); fs(c, body, 10); camo(c, up, body, seed); shine(c, up)
        for x in (232, 304, 432): c.move_to(x, 176); c.line_to(x, 220); c.set_source_rgb(*BLK); c.set_line_width(5); c.stroke()
        rivets(c, 190, 184, 12, 28); rr(c, 96, 188, 58, 36, 6); fs(c, shade(body, .72), 7)
        c.move_to(108, 188); c.curve_to(300, 250, 420, 250, 520, 205); c.set_source_rgb(.15, .15, .15); c.set_line_width(5); c.stroke()   # tow cable
        tur = lambda: (c.move_to(232, 172), c.curve_to(236, 130, 262, 104, 312, 104), c.line_to(412, 104), c.curve_to(452, 104, 476, 140, 488, 172), c.close_path())
        tur(); fs(c, body, 10); camo(c, tur, body, seed + 3); shine(c, tur)
        rr(c, 470, 118, 48, 48, 12); fs(c, shade(body, .78), 8); barrel(c, 510, 142, 180, 22, body)
        hatch = (336, 104); rr(c, 250, 96, 40, 14, 5); fs(c, shade(body, .8), 6); c.move_to(196, 130); c.line_to(196, 60); c.set_source_rgb(*BLK); c.set_line_width(3); c.stroke()   # antenna
        flag_roundel(c, flag, 372, 142, 27)
    elif kind == 'heavy':
        track_set(c, 40, 668, 262, 118, 9, 29, False); mud(c, 60, 650, 374, seed)
        hp = lambda: poly(c, [(70, 268), (130, 214), (588, 214), (660, 268)]); hp(); fs(c, lower, 10); shine(c, hp)
        up = lambda: poly(c, [(108, 216), (150, 156), (540, 156), (610, 216)]); up(); fs(c, body, 10); camo(c, up, body, seed); shine(c, up)
        for k in range(4): rr(c, 118 + k * 128, 292, 118, 28, 6); fs(c, shade(lower, .85), 7); rivets(c, 130 + k * 128, 306, 4, 28, 3.2)   # side skirts over the wheels
        rivets(c, 170, 170, 14, 26)
        tur = lambda: poly(c, [(220, 158), (250, 82), (450, 82), (500, 158)]); tur(); fs(c, body, 11); camo(c, tur, body, seed + 3); shine(c, tur)
        rr(c, 486, 96, 56, 56, 12); fs(c, shade(body, .78), 8); barrel(c, 538, 124, 150, 30, body, True, True)
        rr(c, 276, 66, 78, 22, 7); fs(c, shade(body, .8), 7); hatch = (316, 66)
        flag_roundel(c, flag, 380, 124, 31)
    elif kind == 'light':
        track_set(c, 110, 600, 274, 96, 5, 36); mud(c, 120, 590, 366, seed)
        hp = lambda: poly(c, [(130, 278), (176, 232), (540, 232), (590, 278)]); hp(); fs(c, lower, 10); shine(c, hp)
        up = lambda: poly(c, [(160, 234), (200, 188), (500, 188), (548, 234)]); up(); fs(c, body, 10); camo(c, up, body, seed); shine(c, up)
        tur = lambda: (c.arc(340, 170, 66, math.pi, 2 * math.pi), c.line_to(406, 190), c.line_to(274, 190), c.close_path()); tur(); fs(c, body, 10); shine(c, tur)
        barrel(c, 398, 150, 150, 15, body, True); barrel(c, 394, 178, 70, 9, shade(body, .9), False)   # main gun + machine gun
        rr(c, 306, 94, 50, 16, 6); fs(c, shade(body, .8), 6); hatch = (330, 100); c.move_to(250, 152); c.line_to(236, 70); c.set_source_rgb(*BLK); c.set_line_width(3); c.stroke()
        flag_roundel(c, flag, 346, 168, 24)
    else:   # spg: self-propelled gun, boxy casemate and a very long barrel
        track_set(c, 60, 640, 268, 104, 7, 34); mud(c, 80, 620, 366, seed)
        hp = lambda: poly(c, [(84, 272), (150, 222), (572, 222), (644, 272)]); hp(); fs(c, lower, 10); shine(c, hp)
        cs = lambda: poly(c, [(150, 224), (150, 106), (430, 106), (520, 224)]); cs(); fs(c, body, 11); camo(c, cs, body, seed); shine(c, cs)
        rr(c, 170, 128, 150, 60, 8); fs(c, shade(body, .78), 7); rivets(c, 176, 118, 10, 26)
        rr(c, 120, 196, 36, 34, 6); fs(c, shade(body, .72), 7); c.move_to(100, 222); c.line_to(60, 240); c.set_source_rgb(*BLK); c.set_line_width(10); c.stroke()   # spade
        rr(c, 440, 130, 56, 62, 14); fs(c, shade(body, .78), 8); barrel(c, 492, 160, 220, 26, body, True)
        hatch = (270, 106); rr(c, 232, 98, 76, 14, 5); fs(c, shade(body, .8), 6)
        flag_roundel(c, flag, 372, 174, 28)
    soldier(c, hatch[0], hatch[1] - 30, 42, helmet); rr(c, hatch[0] - 34, hatch[1] - 4, 68, 14, 5); fs(c, shade(body, .85), 6)
    c.restore()
COUNTRIES = {'cry': (26, (.62, .7, .86), (.16, .27, .62)), 'jab': (60, (.78, .68, .42), (.55, .12, .16)), 'met': (99, (.5, .74, .7), (.12, .5, .5)), 'gold': (19, (.9, .64, .34), (.62, .35, .12))}
KINDS = ['medium', 'heavy', 'light', 'spg']
def main(sheet_path):
    for name, (idx, body, lower) in COUNTRIES.items():
        fl = flag_surface(idx)
        for kind in KINDS:
            s, c = new(740, 470); drawtank(c, kind, body, lower, fl, seed=idx); save(s, f'tank2_{kind}_{name}.png')
    sheet = Image.new('RGB', (1500, 1000), (125, 160, 215)); x = y = 8
    for kind in KINDS:
        for name in ('cry', 'jab'):
            im = Image.open(os.path.join(HERE, f'tank2_{kind}_{name}.png')).convert('RGBA'); im.thumbnail((486, 270))
            if x + im.width > 1496: x = 8; y += 255
            sheet.paste(im, (x, y), im); x += 494
    sheet.save(sheet_path); print('ok')
if __name__ == '__main__': main(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'sheet_tanks2.png'))
