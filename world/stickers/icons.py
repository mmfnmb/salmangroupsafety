# One-time icon stickers for the Nile war video: oil barrel, bolt, wifi, missiles, plane, treaty scroll, AA launcher, dam (closed/open), well.
import cairo, math, os, sys
from PIL import Image
from make_stickers import fs, poly, rr, shade, new, save, flag_surface, BLK, HERE
def barrel():
    s, c = new(200, 250); rr(c, 38, 36, 124, 190, 34); fs(c, (.72, .2, .16), 9)
    for y in (78, 184): c.move_to(40, y); c.line_to(160, y); c.set_source_rgb(*BLK); c.set_line_width(9); c.stroke()
    c.move_to(100, 100); c.curve_to(70, 130, 74, 168, 100, 168); c.curve_to(126, 168, 130, 130, 100, 100); fs(c, (.08, .08, .1), 4)
    c.arc(88, 148, 7, 0, 7); c.set_source_rgba(1, 1, 1, .4); c.fill(); save(s, 'icon_barrel.png')
def bolt():
    s, c = new(170, 230); poly(c, [(100, 10), (28, 128), (84, 128), (56, 220), (146, 92), (92, 92), (130, 10)]); fs(c, (1, .85, .15), 10); save(s, 'icon_bolt.png')
def wifi():
    s, c = new(240, 200); cx, cy = 120, 168
    for r in (50, 92, 134):
        c.arc(cx, cy, r, -2.35, -.79); c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_source_rgb(*BLK); c.set_line_width(28); c.stroke()
    for r in (50, 92, 134):
        c.arc(cx, cy, r, -2.35, -.79); c.set_source_rgb(.25, .62, 1); c.set_line_width(14); c.stroke()
    c.arc(cx, cy, 20, 0, 7); fs(c, (.25, .62, 1), 8); save(s, 'icon_wifi.png')
def missile(name, body, nose, symbol=None):
    s, c = new(620, 170)
    poly(c, [(110, 56), (40, 6), (160, 56)]); fs(c, shade(nose, .85), 8); poly(c, [(110, 114), (40, 164), (160, 114)]); fs(c, shade(nose, .85), 8)
    rr(c, 70, 52, 400, 66, 30); fs(c, body, 10)
    c.move_to(470, 52); c.curve_to(540, 56, 590, 76, 604, 85); c.curve_to(590, 94, 540, 114, 470, 118); c.close_path(); fs(c, nose, 10)
    rr(c, 330, 52, 22, 66, 4); fs(c, nose, 6)
    if symbol == 'rad':
        c.arc(240, 85, 30, 0, 7); fs(c, (1, .85, .15), 7)
        for a in (90, 210, 330):
            c.move_to(240, 85); c.arc(240, 85, 24, math.radians(a - 30), math.radians(a + 30)); c.close_path(); c.set_source_rgb(*BLK); c.fill()
        c.arc(240, 85, 6, 0, 7); c.set_source_rgb(*BLK); c.fill()
    elif symbol == 'gas':
        c.arc(240, 85, 28, 0, 7); fs(c, (.75, 1, .45), 7); c.arc(228, 80, 6, 0, 7); c.arc(252, 80, 6, 0, 7); c.set_source_rgb(*BLK); c.fill(); c.move_to(226, 98); c.line_to(254, 98); c.set_line_width(5); c.stroke()
    save(s, name)
def plane(name, color, flag):
    s, c = new(460, 190); c.save(); c.translate(0, 8)
    poly(c, [(36, 98), (14, 30), (96, 60), (130, 98)]); fs(c, shade(color, .8), 8)
    c.move_to(26, 104); c.curve_to(120, 70, 330, 68, 440, 98); c.curve_to(330, 128, 120, 128, 26, 104); fs(c, color, 9)
    poly(c, [(200, 100), (130, 158), (232, 158), (310, 104)]); fs(c, shade(color, .75), 8)
    c.save(); c.translate(318, 84); c.scale(44, 15); c.arc(0, 0, 1, 0, 7); c.restore(); fs(c, (.62, .85, 1), 7)
    if flag is not None:
        c.save(); c.arc(216, 98, 15, 0, 7); c.clip(); c.translate(201, 83); c.scale(30 / 240, 30 / 240); c.set_source_surface(flag, 0, 0); c.paint(); c.restore(); c.arc(216, 98, 15, 0, 7); c.set_source_rgb(*BLK); c.set_line_width(5); c.stroke()
    c.restore(); save(s, name)
def scroll():
    s, c = new(440, 520); rr(c, 70, 60, 300, 390, 8); fs(c, (.97, .91, .73), 9)
    for k in range(7): c.move_to(110, 150 + k * 40); c.line_to(330 - (k % 3) * 40, 150 + k * 40); c.set_source_rgba(.35, .28, .18, .7); c.set_line_width(9); c.stroke()
    rr(c, 40, 30, 360, 56, 28); fs(c, (.85, .7, .42), 9); rr(c, 40, 430, 360, 56, 28); fs(c, (.85, .7, .42), 9)
    c.arc(220, 398, 36, 0, 7); fs(c, (.75, .1, .12), 8); c.arc(220, 398, 17, 0, 7); c.set_source_rgba(1, 1, 1, .35); c.set_line_width(5); c.stroke(); save(s, 'icon_scroll.png')
def aa():
    s, c = new(460, 340); c.translate(0, 40)
    c.save(); c.translate(150, 170); c.rotate(-.9); rr(c, 0, -22, 230, 44, 10); fs(c, (.5, .52, .5), 9)
    for k in range(3): rr(c, 18 + k * 66, -34, 54, 16, 6); fs(c, (.9, .9, .85), 6)
    c.restore()
    rr(c, 40, 170, 340, 60, 12); fs(c, (.34, .46, .3), 10); rr(c, 300, 128, 100, 70, 14); fs(c, (.38, .5, .34), 10); rr(c, 318, 142, 56, 30, 6); fs(c, (.62, .85, 1), 6)
    for x in (90, 170, 250, 340): c.arc(x, 246, 30, 0, 7); fs(c, (.2, .2, .22), 9); c.arc(x, 246, 12, 0, 7); fs(c, (.6, .6, .56), 5)
    save(s, 'icon_aa.png')
def skull(c, cx, cy, r):
    for sx in (-1, 1):   # crossbones
        c.move_to(cx - sx * r * 1.2, cy + r * .9); c.line_to(cx + sx * r * 1.2, cy + r * 1.5); c.set_source_rgb(*BLK); c.set_line_width(r * .5); c.set_line_cap(cairo.LINE_CAP_ROUND); c.stroke()
        c.move_to(cx - sx * r * 1.2, cy + r * .9); c.line_to(cx + sx * r * 1.2, cy + r * 1.5); c.set_source_rgb(.95, .95, .9); c.set_line_width(r * .28); c.stroke()
    c.arc(cx, cy, r, 0, 7); fs(c, (.97, .96, .9), r * .16)
    for sx in (-1, 1): c.arc(cx + sx * r * .38, cy - r * .08, r * .26, 0, 7); c.set_source_rgb(*BLK); c.fill()
    poly(c, [(cx - r * .1, cy + r * .2), (cx + r * .1, cy + r * .2), (cx, cy + r * .02)]); c.set_source_rgb(*BLK); c.fill()
    rr(c, cx - r * .55, cy + r * .5, r * 1.1, r * .5, r * .12); fs(c, (.97, .96, .9), r * .12)
    for k in range(-1, 2): c.move_to(cx + k * r * .3, cy + r * .5); c.line_to(cx + k * r * .3, cy + r * 1.0); c.set_source_rgb(*BLK); c.set_line_width(r * .08); c.stroke()
def badrojin():
    s, c = new(700, 260)
    for k, (x, y, r) in enumerate(((60, 150, 34), (30, 176, 26), (92, 188, 22), (14, 140, 20))):   # toxic gas leaking from the tail
        c.arc(x, y + 10, r, 0, 7); c.set_source_rgba(.5, 1, .25, .85); c.fill_preserve(); c.set_source_rgba(*BLK, .9); c.set_line_width(7); c.stroke()
    poly(c, [(150, 110), (110, 40), (210, 110)]); fs(c, (.25, .3, .25), 8); poly(c, [(150, 190), (110, 260 - 20), (210, 190)]); fs(c, (.25, .3, .25), 8)
    rr(c, 120, 100, 250, 100, 40); fs(c, (.2, .25, .2), 10)                                   # dark body
    for k in range(5):                                                                        # hazard stripes
        x = 150 + k * 44; poly(c, [(x, 102), (x + 22, 102), (x + 2, 198), (x - 20, 198)]); c.set_source_rgb(1, .85, .1); c.fill()
    rr(c, 120, 100, 250, 100, 40); c.set_source_rgb(*BLK); c.set_line_width(10); c.stroke()
    c.arc(480, 150, 112, 0, 7); fs(c, (.45, .92, .2), 11)                                    # bulbous gas tank warhead
    c.save(); c.arc(480, 150, 112, 0, 7); c.clip(); c.arc(440, 110, 70, 0, 7); c.set_source_rgba(1, 1, 1, .22); c.fill(); c.restore()
    c.arc(480, 150, 112, 0, 7); c.set_source_rgb(*BLK); c.set_line_width(11); c.stroke()
    rr(c, 360, 118, 26, 64, 6); fs(c, (.35, .35, .38), 7)                                    # valve collar
    skull(c, 488, 138, 40)
    c.move_to(560, 70); c.curve_to(600, 40, 640, 60, 620, 90); c.set_source_rgb(*BLK); c.set_line_width(7); c.stroke()   # valve pipe
    for k, (x, y, r) in enumerate(((628, 60, 16), (660, 36, 20), (690, 62, 14))):
        c.arc(x, y, r, 0, 7); c.set_source_rgba(.5, 1, .25, .9); c.fill_preserve(); c.set_source_rgba(*BLK, .9); c.set_line_width(5); c.stroke()
    save(s, 'missile_badrojin.png')
def gas_cloud():
    s, c = new(520, 340)
    for x, y, r in ((130, 210, 90), (240, 150, 110), (360, 210, 95), (200, 240, 80), (320, 250, 75), (420, 250, 60)):
        c.arc(x, y, r, 0, 7); c.set_source_rgb(*BLK); c.set_line_width(14); c.stroke_preserve(); c.set_source_rgba(.5, 1, .28, 1); c.fill()
    for x, y, r in ((130, 210, 90), (240, 150, 110), (360, 210, 95), (200, 240, 80), (320, 250, 75), (420, 250, 60)):
        c.arc(x, y, r, 0, 7); c.set_source_rgba(.5, 1, .28, 1); c.fill()
    for x, y, r in ((200, 120, 26), (330, 190, 20)): c.arc(x, y, r, 0, 7); c.set_source_rgba(1, 1, 1, .3); c.fill()
    skull(c, 260, 215, 42); save(s, 'gas_cloud.png')
def dam(open_):
    s, c = new(680, 330); c.rectangle(0, 170, 680, 160); c.set_source_rgb(.3, .62, .95); c.fill()
    c.rectangle(0, 170, 680, 160); c.set_source_rgb(*BLK); c.set_line_width(8); c.stroke()
    rr(c, 150, 60, 170, 230, 10); fs(c, (.62, .62, .6), 10); rr(c, 360, 60, 170, 230, 10); fs(c, (.62, .62, .6), 10)
    for y in (100, 150, 200, 250):
        for x0 in (150, 360): c.move_to(x0 + 8, y); c.line_to(x0 + 162, y); c.set_source_rgba(0, 0, 0, .35); c.set_line_width(4); c.stroke()
    if open_:
        c.rectangle(320, 170, 40, 120); c.set_source_rgb(.3, .62, .95); c.fill()
        for k in range(6): c.move_to(326, 190 + k * 18); c.line_to(356, 190 + k * 18); c.set_source_rgb(1, 1, 1); c.set_line_width(5); c.stroke()
        rr(c, 318, 20, 44, 120, 6); fs(c, (.25, .25, .28), 9)
        for x in range(540, 680, 30): c.move_to(x, 215); c.curve_to(x + 8, 205, x + 18, 225, x + 28, 215); c.set_source_rgb(1, 1, 1); c.set_line_width(5); c.stroke()
    else:
        rr(c, 318, 60, 44, 230, 6); fs(c, (.25, .25, .28), 9)
    save(s, 'icon_dam_open.png' if open_ else 'icon_dam_closed.png')
def well():
    s, c = new(240, 280); c.move_to(34, 120); c.line_to(34, 240); c.curve_to(34, 262, 206, 262, 206, 240); c.line_to(206, 120); c.close_path(); fs(c, (.62, .6, .56), 10)
    c.save(); c.translate(120, 120); c.scale(86, 26); c.arc(0, 0, 1, 0, 7); c.restore(); fs(c, (.2, .5, .85), 10)
    for k in range(4): c.move_to(34, 150 + k * 28); c.line_to(206, 150 + k * 28); c.set_source_rgba(0, 0, 0, .3); c.set_line_width(4); c.stroke()
    for x in (40, 200): c.move_to(x, 120); c.line_to(x, 30); c.set_source_rgb(*BLK); c.set_line_width(12); c.stroke()
    poly(c, [(14, 40), (120, 4), (226, 40)]); fs(c, (.7, .25, .2), 9)
    c.move_to(120, 40); c.line_to(120, 96); c.set_source_rgb(*BLK); c.set_line_width(5); c.stroke(); rr(c, 104, 96, 32, 26, 6); fs(c, (.5, .33, .2), 6); save(s, 'icon_well.png')
if __name__ == '__main__':
    barrel(); bolt(); wifi(); missile('missile_nuke.png', (.93, .93, .9), (.8, .15, .15), 'rad'); missile('missile_gas.png', (.55, .78, .4), (.35, .5, .25), 'gas'); missile('missile_small.png', (.9, .9, .85), (.3, .5, .85))
    plane('plane_jab.png', (.62, .14, .18), flag_surface(60)); plane('plane_cry.png', (.2, .35, .75), flag_surface(26)); scroll(); aa(); dam(False); dam(True); well(); badrojin(); gas_cloud()
    names = ['icon_barrel', 'icon_bolt', 'icon_wifi', 'missile_nuke', 'missile_badrojin', 'gas_cloud', 'missile_small', 'plane_jab', 'plane_cry', 'icon_scroll', 'icon_aa', 'icon_dam_closed', 'icon_dam_open', 'icon_well']
    sheet = Image.new('RGB', (1500, 900), (125, 160, 215)); x = y = 10; rowh = 0
    for n in names:
        im = Image.open(os.path.join(HERE, n + '.png')).convert('RGBA'); im.thumbnail((340, 240))
        if x + im.width > 1490: x = 10; y += rowh + 12; rowh = 0
        sheet.paste(im, (x, y), im); x += im.width + 12; rowh = max(rowh, im.height)
    sheet.save(sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, 'sheet_icons.png')); print('ok')
