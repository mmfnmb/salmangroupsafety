# Badrojin missile = "Cherry Blast" (PolygonDan, CC0) recoloured green with a skull; magnetic missile = "Mini Rocket" (David W CG, CC0). Rendered from the 3D models.
import numpy as np, os, sys, cairo
from PIL import Image, ImageFilter
from icons import skull
from make_stickers import new
R = sys.argv[1]; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'found')
def crop(im, pad=14):
    b = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox(); im = im.crop(b); out = Image.new('RGBA', (im.width + 2 * pad, im.height + 2 * pad)); out.paste(im, (pad, pad), im); return out
def outline(im, px=7):
    a = im.getchannel('A').point(lambda v: 255 if v > 8 else 0); big = Image.new('RGBA', (im.width + 4 * px, im.height + 4 * px)); a2 = Image.new('L', big.size); a2.paste(a, (2 * px, 2 * px))
    d = a2.filter(ImageFilter.MaxFilter(2 * px + 1)); blk = Image.new('RGBA', big.size, (18, 18, 22, 255)); blk.putalpha(d); blk.alpha_composite(im, (2 * px, 2 * px)); return blk
def green(im):
    hsv = np.array(im.convert('RGB').convert('HSV')).astype(np.float32); hsv[..., 0] = 82; hsv[..., 1] = np.clip(hsv[..., 1] * 1.25 + 25, 0, 255)
    rgb = Image.fromarray(hsv.astype(np.uint8), 'HSV').convert('RGB'); out = rgb.convert('RGBA'); out.putalpha(im.getchannel('A')); return out
# Badrojin: front view of the egg-shaped missile (nose up) -> green, skull on the body, turned so the nose points right
m = Image.open(os.path.join(R, 'cherry_front.png')).convert('RGBA'); m = green(crop(m, 4))
s, c = new(400, 400); skull(c, 200, 190, 100); sk = Image.frombuffer('RGBA', (400, 400), bytes(s.get_data()), 'raw', 'BGRA', 0, 1); sk = crop(sk, 2)
k = m.width * .58 / sk.width; sk = sk.resize((int(sk.width * k), int(sk.height * k)), Image.LANCZOS); m.alpha_composite(sk, (int((m.width - sk.width) / 2), int(m.height * .34)))
m = outline(m.rotate(-90, expand=True, resample=Image.BICUBIC)); m.thumbnail((620, 620), Image.LANCZOS); m.save(os.path.join(OUT, 'missile_badrojin.png'))
# magnetic missile: side view (nose is on the left) -> flip so the nose points right
g = Image.open(os.path.join(R, 'mini_side.png')).convert('RGBA'); g = outline(crop(g, 4).transpose(Image.FLIP_LEFT_RIGHT)); g.thumbnail((620, 620), Image.LANCZOS); g.save(os.path.join(OUT, 'missile_magnetic.png'))
sheet = Image.new('RGB', (1300, 420), (120, 160, 215)); x = 20
for n in ('missile_badrojin', 'missile_magnetic'):
    im = Image.open(os.path.join(OUT, n + '.png')); sheet.paste(im, (x, 20), im); x += im.width + 40
n = Image.open(os.path.join(os.path.dirname(OUT), 'missile_nuke.png')).convert('RGBA'); n.thumbnail((560, 300)); sheet.paste(n, (x, 20), n); sheet.save(os.path.join(R, '..', 'found_missiles.png')); print('ok')
