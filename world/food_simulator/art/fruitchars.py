import cairo, math, sys

S = 2  # supersample
CW, CH = 420, 520

def rgb(h):
    h = h.lstrip('#'); return tuple(int(h[i:i+2], 16) / 255 for i in (0, 2, 4))

def shade(h, f):
    r, g, b = rgb(h)
    if f >= 0: return (r + (1 - r) * f, g + (1 - g) * f, b + (1 - b) * f)
    return (r * (1 + f), g * (1 + f), b * (1 + f))

OUT = (0.10, 0.07, 0.07)

def grad_fill(c, base, x0, y0, x1, y1):
    g = cairo.LinearGradient(x0, y0, x1, y1)
    g.add_color_stop_rgb(0, *shade(base, .25)); g.add_color_stop_rgb(.55, *rgb(base)); g.add_color_stop_rgb(1, *shade(base, -.28))
    c.set_source(g)

def outline_fill(c, base, grad=None, lw=7):
    c.save()
    if grad: grad_fill(c, base, *grad)
    else: c.set_source_rgb(*rgb(base))
    c.fill_preserve()
    c.set_source_rgb(*OUT); c.set_line_width(lw); c.set_line_join(cairo.LINE_JOIN_ROUND); c.stroke()
    c.restore()

def limb(c, p0, p1, p2, w, color):
    for ww, col in ((w + 9, OUT), (w, rgb(color))):
        c.set_source_rgb(*col); c.set_line_width(ww); c.set_line_cap(cairo.LINE_CAP_ROUND)
        c.move_to(*p0); c.curve_to(p0[0] + (p1[0] - p0[0]) * .7, p0[1] + (p1[1] - p0[1]) * .7, p1[0] + (p2[0] - p1[0]) * .3, p1[1] + (p2[1] - p1[1]) * .3, *p2); c.stroke()

def glove(c, x, y, r=15):
    c.arc(x, y, r, 0, 7); outline_fill(c, '#ffffff', (x - r, y - r, x + r, y + r), 5)

def shoe(c, x, y, flip=1, color='#2a2a33'):
    c.save(); c.translate(x, y); c.scale(flip, 1)
    c.new_path(); c.move_to(-16, -14); c.curve_to(-16, 8, -10, 16, 8, 16); c.curve_to(34, 16, 38, 2, 24, -6); c.curve_to(14, -12, 8, -14, 8, -18); c.line_to(-16, -18); c.close_path()
    outline_fill(c, color, (-16, -18, 30, 16), 5)
    c.set_source_rgb(1, 1, 1); c.set_line_width(4); c.move_to(-14, 12); c.line_to(28, 12); c.stroke()
    c.restore()

def eye(c, x, y, r, look=(0, 0)):
    c.arc(x, y, r, 0, 7); c.set_source_rgb(1, 1, 1); c.fill_preserve(); c.set_source_rgb(*OUT); c.set_line_width(4); c.stroke()
    c.arc(x + look[0], y + look[1], r * .5, 0, 7); c.set_source_rgb(*OUT); c.fill()
    c.arc(x + look[0] - r * .15, y + look[1] - r * .2, r * .17, 0, 7); c.set_source_rgb(1, 1, 1); c.fill()

def brow(c, x0, y0, x1, y1, w=6):
    c.set_source_rgb(*OUT); c.set_line_width(w); c.set_line_cap(cairo.LINE_CAP_ROUND); c.move_to(x0, y0); c.line_to(x1, y1); c.stroke()

def mouth(c, x, y, w, kind='grin'):
    c.set_source_rgb(*OUT); c.set_line_width(5); c.set_line_cap(cairo.LINE_CAP_ROUND)
    if kind == 'grin':
        c.new_path(); c.move_to(x - w, y - 2); c.curve_to(x - w * .5, y + w * .9, x + w * .5, y + w * .9, x + w, y - 2); c.close_path()
        c.set_source_rgb(.45, .05, .08); c.fill_preserve(); c.set_source_rgb(*OUT); c.stroke()
        c.save(); c.new_path(); c.move_to(x - w * .7, y); c.curve_to(x - w * .4, y + w * .5, x + w * .4, y + w * .5, x + w * .7, y)
        c.set_source_rgb(1, 1, 1); c.set_line_width(5); c.stroke(); c.restore()
    elif kind == 'smirk':
        c.move_to(x - w, y + 4); c.curve_to(x - w * .3, y + 10, x + w * .4, y + 6, x + w, y - 6); c.stroke()
    elif kind == 'shout':
        c.save(); c.translate(x, y); c.scale(1, 1.2); c.arc(0, 0, w * .6, 0, 7); c.restore()
        c.set_source_rgb(.45, .05, .08); c.fill_preserve(); c.set_source_rgb(*OUT); c.stroke()

def face(c, x, y, s=1.0, mood='brave', look=(0, 0)):
    eye(c, x - 24 * s, y, 13 * s, look); eye(c, x + 24 * s, y, 13 * s, look)
    if mood == 'brave': brow(c, x - 40 * s, y - 22 * s, x - 12 * s, y - 16 * s); brow(c, x + 40 * s, y - 22 * s, x + 12 * s, y - 16 * s); mouth(c, x, y + 30 * s, 20 * s, 'grin')
    elif mood == 'angry': brow(c, x - 40 * s, y - 28 * s, x - 10 * s, y - 14 * s); brow(c, x + 40 * s, y - 28 * s, x + 10 * s, y - 14 * s); mouth(c, x, y + 32 * s, 22 * s, 'shout')
    elif mood == 'cool': brow(c, x - 38 * s, y - 20 * s, x - 10 * s, y - 20 * s); brow(c, x + 38 * s, y - 20 * s, x + 10 * s, y - 20 * s); mouth(c, x, y + 30 * s, 20 * s, 'smirk')
    c.arc(x - 44 * s, y + 20 * s, 9 * s, 0, 7); c.set_source_rgba(1, .45, .5, .45); c.fill()
    c.arc(x + 44 * s, y + 20 * s, 9 * s, 0, 7); c.fill()

# ---------- weapons (drawn around origin, pointing +x) ----------
def w_sword(c):
    c.new_path(); c.move_to(20, -9); c.line_to(150, -9); c.line_to(172, 0); c.line_to(150, 9); c.line_to(20, 9); c.close_path(); outline_fill(c, '#c9d3dc', (0, -9, 0, 9), 5)
    c.set_source_rgb(1, 1, 1); c.set_line_width(3); c.move_to(26, -2); c.line_to(150, -2); c.stroke()
    c.rectangle(12, -26, 12, 52); outline_fill(c, '#e3b023', (12, -26, 24, 26), 5)
    c.rectangle(-26, -7, 38, 14); outline_fill(c, '#7a3d1a', (-26, -7, 12, 7), 5)
    c.arc(-30, 0, 9, 0, 7); outline_fill(c, '#e3b023', (-39, -9, -21, 9), 5)

def w_rpg(c):
    c.rectangle(-70, -13, 150, 26); outline_fill(c, '#4b5a3a', (0, -13, 0, 13), 5)
    c.rectangle(-70, -13, 20, 26); outline_fill(c, '#2a2f22', (0, -13, 0, 13), 5)
    c.new_path(); c.move_to(80, -22); c.line_to(130, -22); c.curve_to(165, -22, 185, -8, 195, 0); c.curve_to(185, 8, 165, 22, 130, 22); c.line_to(80, 22); c.close_path(); outline_fill(c, '#d83a2e', (0, -22, 0, 22), 5)
    c.rectangle(60, -18, 24, 36); outline_fill(c, '#7a7f86', (0, -18, 0, 18), 5)
    c.rectangle(10, 12, 16, 34); outline_fill(c, '#2a2f22', (10, 12, 26, 46), 5)
    c.rectangle(-30, -30, 28, 17); outline_fill(c, '#2a2f22', (0, -30, 0, -13), 5)

def w_katana(c):
    c.new_path(); c.move_to(18, -5); c.curve_to(90, -12, 150, -30, 200, -62); c.line_to(204, -54); c.curve_to(152, -12, 92, 6, 18, 5); c.close_path(); outline_fill(c, '#d5dde4', (0, -30, 0, 8), 4)
    c.set_source_rgb(1, 1, 1); c.set_line_width(2.5); c.move_to(28, -2); c.curve_to(90, -8, 145, -26, 190, -55); c.stroke()
    c.arc(12, 0, 17, 0, 7); outline_fill(c, '#d9a521', (-5, -17, 29, 17), 5)
    c.rectangle(-70, -7, 76, 14); outline_fill(c, '#222831', (0, -7, 0, 7), 5)
    c.set_source_rgb(.8, .1, .1); c.set_line_width(3)
    for xx in range(-62, 0, 14): c.move_to(xx, -7); c.line_to(xx + 8, 7); c.stroke()

def w_cannon(c):
    c.new_path(); c.move_to(-30, -26); c.curve_to(40, -34, 110, -30, 150, -22); c.line_to(150, 22); c.curve_to(110, 30, 40, 34, -30, 26); c.curve_to(-48, 22, -48, -22, -30, -26); outline_fill(c, '#3a3d46', (0, -34, 0, 34), 6)
    c.rectangle(142, -30, 20, 60); outline_fill(c, '#5a5e69', (142, -30, 162, 30), 5)
    c.arc(155, 0, 14, 0, 7); c.set_source_rgb(.05, .05, .07); c.fill()
    c.arc(30, 48, 26, 0, 7); outline_fill(c, '#7a4a22', (4, 22, 56, 74), 6)
    c.arc(30, 48, 9, 0, 7); outline_fill(c, '#3a3d46', (21, 39, 39, 57), 4)
    c.arc(-30, -14, 9, 0, 7); c.set_source_rgb(.95, .55, .1); c.fill()

def w_mg(c):
    c.rectangle(-34, -16, 94, 32); outline_fill(c, '#3b3f48', (0, -16, 0, 16), 5)
    c.rectangle(60, -8, 120, 16); outline_fill(c, '#2a2d34', (0, -8, 0, 8), 5)
    c.rectangle(170, -14, 22, 28); outline_fill(c, '#4a4e57', (170, -14, 192, 14), 5)
    c.rectangle(0, 14, 28, 44); outline_fill(c, '#b8892a', (0, 14, 28, 58), 5)
    c.rectangle(-46, -6, 18, 12); outline_fill(c, '#2a2d34', (0, -6, 0, 6), 5)
    c.rectangle(40, 14, 12, 26); outline_fill(c, '#2a2d34', (0, 14, 0, 40), 5)
    c.set_source_rgb(1, .85, .2)
    for i in range(3): c.arc(204 + i * 14, -2 + (i % 2) * 5, 4, 0, 7); c.fill()

def w_trident(c):
    c.rectangle(-130, -6, 260, 12); outline_fill(c, '#8a5a2b', (0, -6, 0, 6), 5)
    c.new_path(); c.move_to(110, -36); c.curve_to(150, -36, 162, -22, 170, -10); c.line_to(170, 10); c.curve_to(162, 22, 150, 36, 110, 36)
    c.set_source_rgb(*OUT); c.set_line_width(14); c.stroke_preserve(); c.set_source_rgb(.95, .78, .2); c.set_line_width(7); c.stroke()
    for yy in (-36, 0, 36):
        c.new_path(); c.move_to(108, yy - 9); c.line_to(176, yy); c.line_to(108, yy + 9); c.close_path(); outline_fill(c, '#f2c62e', (108, yy - 9, 176, yy + 9), 4)
    c.rectangle(92, -14, 16, 28); outline_fill(c, '#d9a521', (92, -14, 108, 14), 4)

# ---------- bodies ----------
def at(c, x, y, rot, fn, sc=1):
    c.save(); c.translate(x, y); c.rotate(rot); c.scale(sc, sc); fn(c); c.restore()

def legs(c, x, y, color, spread=34, h=40):
    for sgn in (-1, 1):
        limb(c, (x + sgn * spread * .6, y), (x + sgn * spread, y + h * .5), (x + sgn * spread, y + h), 16, color)
        shoe(c, x + sgn * spread + (6 if sgn > 0 else -6), y + h + 6, sgn)

def chr_apple(c):
    X, Y = 200, 240
    legs(c, X, Y + 110, '#e8c9a0')
    limb(c, (X - 80, Y + 10), (X - 112, Y + 50), (X - 106, Y + 94), 18, '#e8c9a0'); glove(c, X - 104, Y + 100)
    c.new_path(); c.move_to(X, Y - 100); c.curve_to(X - 40, Y - 130, X - 120, Y - 100, X - 112, Y - 10); c.curve_to(X - 108, Y + 70, X - 60, Y + 128, X - 22, Y + 118); c.curve_to(X - 8, Y + 112, X + 8, Y + 112, X + 22, Y + 118); c.curve_to(X + 60, Y + 128, X + 108, Y + 70, X + 112, Y - 10); c.curve_to(X + 120, Y - 100, X + 40, Y - 130, X, Y - 100); c.close_path()
    outline_fill(c, '#d62828', (X - 90, Y - 100, X + 90, Y + 120), 8)
    c.save(); c.new_path(); c.arc(X - 55, Y - 55, 16, 0, 7); c.set_source_rgba(1, 1, 1, .45); c.fill(); c.restore()
    c.set_source_rgb(*OUT); c.set_line_width(10); c.set_line_cap(cairo.LINE_CAP_ROUND); c.move_to(X, Y - 98); c.curve_to(X + 2, Y - 120, X + 6, Y - 134, X + 14, Y - 146); c.stroke()
    c.set_source_rgb(.45, .27, .12); c.set_line_width(5); c.move_to(X, Y - 98); c.curve_to(X + 2, Y - 120, X + 6, Y - 134, X + 14, Y - 146); c.stroke()
    c.new_path(); c.move_to(X + 10, Y - 120); c.curve_to(X + 30, Y - 160, X + 70, Y - 150, X + 82, Y - 134); c.curve_to(X + 60, Y - 114, X + 30, Y - 110, X + 10, Y - 120); outline_fill(c, '#43a047', (X, Y - 160, X + 80, Y - 110), 5)
    face(c, X, Y - 10, 1.15, 'brave')
    limb(c, (X + 82, Y + 8), (X + 112, Y - 10), (X + 108, Y - 52), 18, '#e8c9a0')
    at(c, X + 108, Y - 52, -1.05, w_sword, 1.0); glove(c, X + 108, Y - 52)

def chr_watermelon(c):
    X, Y = 200, 250
    legs(c, X, Y + 108, '#e8c9a0')
    c.save(); c.translate(X, Y); c.scale(1.12, 1); c.new_path(); c.arc(0, 0, 110, 0, 7); c.restore()
    outline_fill(c, '#3f9b3a', (X - 120, Y - 110, X + 120, Y + 110), 8)
    c.save(); c.translate(X, Y); c.scale(1.12, 1)
    c.set_source_rgba(.06, .35, .1, .75); c.set_line_width(13)
    for a in (-1.3, -.78, -.26, .26, .78, 1.3):
        c.move_to(0, -104); c.curve_to(a * 90, -50, a * 118, 50, 0, 104); c.stroke()
    c.restore()
    c.save(); c.translate(X, Y + 20); c.scale(1.05, 1); c.new_path(); c.arc(0, 0, 80, 0, 7); c.set_source_rgb(.99, .35, .4); c.fill_preserve(); c.set_source_rgb(*OUT); c.set_line_width(5); c.stroke(); c.restore()
    c.save(); c.translate(X, Y + 20); c.scale(1.05, 1); c.new_path(); c.arc(0, 0, 70, 0, 7); c.set_source_rgb(1, .55, .58); c.set_line_width(5); c.stroke(); c.restore()
    c.new_path(); c.arc(X - 10, Y - 90, 14, 0, 7); c.set_source_rgba(1, 1, 1, .35); c.fill()
    # face on red flesh
    face(c, X, Y + 14, 1.05, 'angry')
    # arms: left down, right bracing RPG on shoulder
    limb(c, (X - 104, Y + 20), (X - 128, Y + 58), (X - 118, Y + 98), 18, '#e8c9a0'); glove(c, X - 116, Y + 104)
    at(c, X + 20, Y - 62, -.28, w_rpg, .9)
    limb(c, (X + 100, Y + 14), (X + 126, Y - 6), (X + 70, Y - 40), 18, '#e8c9a0'); glove(c, X + 70, Y - 40)

def chr_banana(c):
    X, Y = 200, 250
    legs(c, X, Y + 112, '#2b2b33', 30, 38)
    limb(c, (X - 56, Y + 10), (X - 100, Y + 60), (X - 92, Y + 100), 16, '#2b2b33'); glove(c, X - 90, Y + 106)
    c.new_path(); c.move_to(X - 78, Y - 110); c.curve_to(X + 10, Y - 140, X + 110, Y - 70, X + 90, Y + 50); c.curve_to(X + 82, Y + 105, X + 30, Y + 125, X - 4, Y + 118); c.curve_to(X + 30, Y + 80, X + 38, Y - 20, X - 78, Y - 110)
    c.curve_to(X - 100, Y - 110, X - 120, Y - 60, X - 104, Y + 20); c.curve_to(X - 96, Y + 80, X - 60, Y + 118, X - 4, Y + 118); c.curve_to(X - 60, Y + 90, X - 90, Y - 40, X - 78, Y - 110); c.close_path()
    # simpler plump banana body
    c.new_path(); c.move_to(X - 52, Y - 118); c.curve_to(X + 70, Y - 130, X + 120, Y - 20, X + 62, Y + 82); c.curve_to(X + 36, Y + 124, X - 22, Y + 130, X - 54, Y + 112); c.curve_to(X - 100, Y + 80, X - 100, Y - 70, X - 52, Y - 118); c.close_path()
    outline_fill(c, '#f9d71c', (X - 100, Y - 100, X + 100, Y + 120), 8)
    c.set_source_rgba(.75, .55, .05, .5); c.set_line_width(5)
    c.move_to(X - 30, Y - 100); c.curve_to(X + 60, Y - 60, X + 70, Y + 20, X + 30, Y + 100); c.stroke()
    c.rectangle(X - 44, Y - 134, 34, 22); outline_fill(c, '#6b4a1f', (X - 44, Y - 134, X - 10, Y - 112), 6)
    # ninja mask
    c.new_path(); c.move_to(X - 90, Y - 46); c.curve_to(X - 20, Y - 62, X + 40, Y - 60, X + 92, Y - 40); c.line_to(X + 94, Y + 4); c.curve_to(X + 40, Y + 22, X - 20, Y + 22, X - 92, Y + 6); c.close_path(); outline_fill(c, '#25252d', (X, Y - 60, X, Y + 20), 7)
    c.new_path(); c.move_to(X - 78, Y - 22); c.curve_to(X - 40, Y - 34, X - 10, Y - 20, X - 14, Y - 4); c.curve_to(X - 40, Y + 4, X - 66, Y + 2, X - 78, Y - 22); c.close_path(); c.set_source_rgb(1, 1, 1); c.fill_preserve(); c.set_source_rgb(*OUT); c.set_line_width(4); c.stroke()
    c.new_path(); c.move_to(X + 82, Y - 22); c.curve_to(X + 44, Y - 34, X + 14, Y - 20, X + 18, Y - 4); c.curve_to(X + 44, Y + 4, X + 70, Y + 2, X + 82, Y - 22); c.close_path(); c.set_source_rgb(1, 1, 1); c.fill_preserve(); c.set_source_rgb(*OUT); c.stroke()
    for ex in (X - 42, X + 50): c.arc(ex, Y - 14, 8, 0, 7); c.set_source_rgb(*OUT); c.fill()
    brow(c, X - 72, Y - 38, X - 16, Y - 26, 6); brow(c, X + 76, Y - 38, X + 22, Y - 26, 6)
    c.set_source_rgb(.85, .1, .1); c.set_line_width(8); c.move_to(X + 90, Y - 28); c.curve_to(X + 126, Y - 36, X + 140, Y - 10, X + 160, Y - 36); c.stroke()
    mouth(c, X + 4, Y + 66, 16, 'smirk')
    limb(c, (X + 76, Y + 20), (X + 112, Y + 4), (X + 100, Y - 36), 16, '#2b2b33')
    at(c, X + 98, Y - 36, -.95, w_katana, .95); glove(c, X + 98, Y - 38)

def chr_orange(c):
    X, Y = 190, 250
    legs(c, X, Y + 104, '#e8c9a0')
    c.new_path(); c.arc(X, Y, 108, 0, 7); outline_fill(c, '#ff9a1f', (X - 100, Y - 100, X + 100, Y + 100), 8)
    c.set_source_rgba(.85, .45, .0, .5)
    import random; random.seed(3)
    for _ in range(26):
        a = random.random() * 6.28; r = random.random() * 96; c.arc(X + math.cos(a) * r, Y + math.sin(a) * r, 2.4, 0, 7); c.fill()
    c.new_path(); c.arc(X - 50, Y - 55, 18, 0, 7); c.set_source_rgba(1, 1, 1, .4); c.fill()
    c.new_path(); c.move_to(X, Y - 106); c.curve_to(X + 6, Y - 126, X + 40, Y - 150, X + 66, Y - 132); c.curve_to(X + 50, Y - 106, X + 20, Y - 100, X, Y - 106); outline_fill(c, '#43a047', (X, Y - 150, X + 60, Y - 100), 5)
    face(c, X, Y - 8, 1.1, 'cool')
    limb(c, (X - 94, Y + 14), (X - 122, Y + 52), (X - 106, Y + 92), 18, '#e8c9a0'); glove(c, X - 104, Y + 98)
    at(c, X + 40, Y + 46, -.12, w_cannon, .92)
    limb(c, (X + 92, Y + 10), (X + 110, Y + 36), (X + 68, Y + 60), 18, '#e8c9a0'); glove(c, X + 68, Y + 60)

def chr_strawberry(c):
    X, Y = 190, 250
    legs(c, X, Y + 108, '#e8c9a0', 30, 36)
    c.new_path(); c.move_to(X, Y + 124); c.curve_to(X - 40, Y + 112, X - 112, Y + 40, X - 108, Y - 30); c.curve_to(X - 104, Y - 98, X - 40, Y - 104, X, Y - 90); c.curve_to(X + 40, Y - 104, X + 104, Y - 98, X + 108, Y - 30); c.curve_to(X + 112, Y + 40, X + 40, Y + 112, X, Y + 124); c.close_path()
    outline_fill(c, '#e8283c', (X - 90, Y - 100, X + 90, Y + 120), 8)
    c.set_source_rgb(1, .86, .45)
    for (sx, sy) in [(-64, -48), (-20, -62), (30, -60), (68, -40), (-84, 8), (60, 14), (-44, 62), (6, 84), (46, 56), (-76, 40)]:
        c.save(); c.translate(X + sx, Y + sy); c.scale(.7, 1); c.arc(0, 0, 5, 0, 7); c.restore(); c.fill()
    c.new_path(); c.arc(X - 60, Y - 40, 14, 0, 7); c.set_source_rgba(1, 1, 1, .4); c.fill()
    # leaf crown
    for i, a in enumerate((-.9, -.45, 0, .45, .9)):
        c.save(); c.translate(X, Y - 92); c.rotate(a); c.new_path(); c.move_to(0, 0); c.curve_to(-18, -26, -8, -58, 0, -64); c.curve_to(8, -58, 18, -26, 0, 0); outline_fill(c, '#3faa4d' if i % 2 else '#2f8f3f', (0, -64, 0, 0), 5); c.restore()
    face(c, X, Y - 20, 1.1, 'angry')
    limb(c, (X - 92, Y + 6), (X - 120, Y + 40), (X - 104, Y + 78), 17, '#e8c9a0'); glove(c, X - 102, Y + 84)
    at(c, X + 78, Y + 34, -.08, w_mg, .88)
    limb(c, (X + 92, Y + 0), (X + 116, Y + 30), (X + 74, Y + 46), 17, '#e8c9a0'); glove(c, X + 72, Y + 46)
    limb(c, (X + 70, Y + 40), (X + 40, Y + 56), (X + 44, Y + 46), 1, '#e8c9a0')

def chr_pineapple(c):
    X, Y = 200, 260
    legs(c, X, Y + 108, '#e8c9a0')
    # crown
    for i, a in enumerate((-.95, -.6, -.28, 0, .28, .6, .95)):
        c.save(); c.translate(X, Y - 96); c.rotate(a); c.new_path(); c.move_to(-12, 0); c.curve_to(-22, -46, -6, -92, 0, -112 + abs(a) * 24); c.curve_to(6, -92, 22, -46, 12, 0); outline_fill(c, '#3faa4d' if i % 2 else '#2c8c3c', (0, -112, 0, 0), 5); c.restore()
    c.save(); c.translate(X, Y); c.scale(.95, 1.14); c.new_path(); c.arc(0, 0, 96, 0, 7); c.restore()
    outline_fill(c, '#f5b82a', (X - 100, Y - 110, X + 100, Y + 110), 8)
    c.save(); c.translate(X, Y); c.scale(.95, 1.14); c.new_path(); c.arc(0, 0, 96, 0, 7); c.clip()
    c.set_source_rgba(.65, .38, .04, .8); c.set_line_width(4)
    for k in range(-8, 9):
        c.move_to(k * 24 - 120, -120); c.line_to(k * 24 + 120, 120); c.stroke(); c.move_to(k * 24 + 120, -120); c.line_to(k * 24 - 120, 120); c.stroke()
    c.restore()
    c.save(); c.translate(X, Y + 2); c.new_path(); c.arc(0, 0, 66, 0, 7); c.set_source_rgb(1, .88, .45); c.fill_preserve(); c.set_source_rgb(*OUT); c.set_line_width(5); c.stroke(); c.restore()
    face(c, X, Y - 6, 1.0, 'brave')
    limb(c, (X - 92, Y + 8), (X - 120, Y + 44), (X - 108, Y + 82), 17, '#e8c9a0'); glove(c, X - 106, Y + 88)
    at(c, X + 108, Y - 30, -1.2, w_trident, .78)
    limb(c, (X + 86, Y + 10), (X + 118, Y + 6), (X + 108, Y - 28), 17, '#e8c9a0'); glove(c, X + 108, Y - 30)
    # tiny minion
    mx, my = X - 150, Y + 118
    c.new_path(); c.arc(mx, my, 20, 0, 7); outline_fill(c, '#a8e063', (mx - 20, my - 20, mx + 20, my + 20), 4)
    eye(c, mx - 7, my - 4, 6); eye(c, mx + 7, my - 4, 6); c.set_source_rgb(*OUT); c.set_line_width(3); c.move_to(mx - 8, my + 8); c.line_to(mx + 8, my + 8); c.stroke()
    for sgn in (-1, 1): shoe(c, mx + sgn * 8, my + 26, sgn, '#2a2a33')

CHARS = [('تفاحة', chr_apple), ('بطيخة', chr_watermelon), ('موزة', chr_banana), ('برتقالة', chr_orange), ('فراولة', chr_strawberry), ('أناناس', chr_pineapple)]

def render_all(path, cols=3):
    rows = (len(CHARS) + cols - 1) // cols
    surf = cairo.ImageSurface(cairo.FORMAT_ARGB32, CW * cols * S, CH * rows * S); c = cairo.Context(surf); c.scale(S, S)
    c.set_antialias(cairo.ANTIALIAS_BEST)
    g = cairo.LinearGradient(0, 0, 0, CH * rows); g.add_color_stop_rgb(0, .55, .8, .95); g.add_color_stop_rgb(1, .75, .9, .6)
    c.set_source(g); c.paint()
    for i, (n, fn) in enumerate(CHARS):
        c.save(); c.translate((i % cols) * CW, (i // cols) * CH)
        c.save(); c.translate(200, 450); c.scale(1.7, .24); c.arc(0, 0, 80, 0, 7); c.restore(); c.set_source_rgba(0, 0, 0, .22); c.fill()
        fn(c); c.restore()
    surf.write_to_png(path)

if __name__ == '__main__':
    render_all(sys.argv[1] if len(sys.argv) > 1 else 'fruitchars.png')
