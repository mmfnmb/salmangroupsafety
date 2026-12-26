# Short end clip appended to every world video: "rule a city" call to action.
import numpy as np, math, subprocess, cv2, sys
from PIL import Image, ImageDraw, ImageFont
SC = '/tmp/claude-0/-home-user-salmangroupsafety/7ce9c50f-8346-5974-b8fd-8561ff8cce2a/scratchpad/cball'
D = SC + '/short1'; FONT = SC + '/news/Cairo.ttf'
W, H = 1280, 720; FPS = int(sys.argv[1]) if len(sys.argv) > 1 else 30; GAP = 0.3
FC = {}
def F(s, w='Black'):
    if (s, w) not in FC:
        f = ImageFont.truetype(FONT, s, layout_engine=ImageFont.Layout.RAQM); f.set_variation_by_name(w); FC[(s, w)] = f
    return FC[(s, w)]
def dur(p): return float(subprocess.check_output(['ffprobe', '-v', '0', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]))
LINES = [l.strip().split('|')[1] for l in open(D + '/lines.txt', encoding='utf-8') if l.strip()]
DUR = [dur(f'{D}/s_{i}.wav') for i in range(len(LINES))]
START = []; t = 0.4
for d in DUR: START.append(t); t += d + GAP
TOTAL = t + 0.8
BASE = cv2.cvtColor(cv2.imread('world_base.png'), cv2.COLOR_BGR2RGB)
grid = np.load('world_grid.npy'); ys, xs = np.nonzero(np.isin(grid, [19, 11, 60, 2, 3, 0, 99, 27, 26, 254])); ISL = (xs.mean() * 2, ys.mean() * 2)
def ease(x): x = min(1, max(0, x)); return x * x * (3 - 2 * x)
TI = {}
def txt(key, s, size, col=(255, 255, 255), stroke=6, sc=(10, 10, 25), w='Black'):
    if key not in TI:
        f = F(size, w); b = f.getbbox(s, stroke_width=stroke); im = Image.new('RGBA', (b[2] - b[0] + 12, b[3] - b[1] + 12))
        ImageDraw.Draw(im).text((6 - b[0], 6 - b[1]), s, font=f, fill=col, stroke_width=stroke, stroke_fill=sc); TI[key] = np.asarray(im)
    return TI[key]
def paste(fr, im, x, y, a=1.0, center=True):
    h, w = im.shape[:2]; x = int(x - w / 2 if center else x); y = int(y)
    x0, y0, x1, y1 = max(0, x), max(0, y), min(W, x + w), min(H, y + h)
    if x1 <= x0 or y1 <= y0 or a <= 0: return
    sub = im[y0 - y:y1 - y, x0 - x:x1 - x]; al = sub[..., 3:4].astype(np.float32) / 255 * min(1, a)
    fr[y0:y1, x0:x1] = (fr[y0:y1, x0:x1] * (1 - al) + sub[..., :3] * al).astype(np.uint8)
def crown(fr, cx, cy, s, t):
    cy += math.sin(t * 4) * 5
    pts = (np.array([(-1, .5), (-1, -.5), (-.5, 0), (0, -.8), (.5, 0), (1, -.5), (1, .5)]) * s + (cx, cy)).astype(np.int32)
    cv2.fillPoly(fr, [pts], (255, 200, 40), cv2.LINE_AA); cv2.polylines(fr, [pts], True, (150, 90, 0), 3, cv2.LINE_AA)
    for px, py in [(-1, -.5), (0, -.8), (1, -.5)]: cv2.circle(fr, (int(cx + px * s), int(cy + py * s)), int(s * .12), (230, 40, 60), -1, cv2.LINE_AA)
def frame(n):
    t = n / FPS; li = max([i for i in range(len(START)) if t >= START[i] - .05] or [0]); lt = t - START[li]; pop = ease(lt / .25)
    tgt = ISL if li == 4 else (2000 + t * 30, 1150)
    vw = 1500 if li == 4 else 3400; z = W / vw
    M = np.float32([[z, 0, W / 2 - tgt[0] * z], [0, z, H / 2 - tgt[1] * z]])
    fr = (cv2.warpAffine(BASE, M, (W, H), flags=cv2.INTER_AREA, borderMode=cv2.BORDER_CONSTANT, borderValue=(95, 150, 210)) * .55).astype(np.uint8)
    paste(fr, txt('hook', 'عايز تحكم مدينة في عالمنا؟', 56, (255, 215, 70)), W / 2, 30, ease(t / .3))
    crown(fr, W / 2, 175, 55, t)
    if li == 1:
        paste(fr, txt('99', '99 دولة  ·  100 مدينة مستنية حكامها', 54), W / 2, 300, pop)
    if li == 2:
        pressed = lt > 1.2; s = 1 - .08 * math.exp(-((lt - 1.2) * 8) ** 2); bw, bh = int(230 * s), int(62 * s); cx, cy = W // 2, 350
        cv2.rectangle(fr, (cx - bw, cy - bh), (cx + bw, cy + bh), (90, 90, 90) if pressed else (220, 30, 30), -1, cv2.LINE_AA)
        im = txt('s2' if pressed else 's1', 'تم الاشتراك' if pressed else 'اشترك', 60); paste(fr, im, cx, cy - im.shape[0] / 2, pop)
        hx, hy = cx + 150 - min(1, lt / 1.1) * 60, cy + 120 - min(1, lt / 1.1) * 80
        cv2.circle(fr, (int(hx), int(hy)), 30 if pressed else 24, (255, 255, 255), 5, cv2.LINE_AA)
    if li == 3:
        x0, y0 = 240, 270; cv2.rectangle(fr, (x0, y0), (W - x0, y0 + 170), (248, 248, 248), -1, cv2.LINE_AA); cv2.circle(fr, (W - x0 - 50, y0 + 55), 30, (60, 120, 220), -1, cv2.LINE_AA)
        full = 'اسمي: ......   عايز أحكم مدينة: ......'; k = int(len(full) * min(1, max(0, (lt - .3) / (DUR[3] * .7))))
        if k: paste(fr, txt(('ty', k), full[:k], 36, (25, 25, 25), 0, w='Bold'), W / 2, y0 + 95)
        paste(fr, txt('cm', 'الكومنتات', 34, (40, 40, 40), 0), W - x0 - 160, y0 + 20)
    if li == 4:
        X, Y = W // 2, 400; r = int(130 * pop)
        cv2.circle(fr, (X, Y), r, (230, 40, 40), 12, cv2.LINE_AA); cv2.line(fr, (int(X - r * .7), int(Y - r * .7)), (int(X + r * .7), int(Y + r * .7)), (230, 40, 40), 12, cv2.LINE_AA)
        paste(fr, txt('isl', 'جزيرة الماريثون ممنوعة', 56, (255, 110, 100)), W / 2, 545, pop)
    if li == 5:
        paste(fr, txt('end', 'واحنا تحت أمرك', 90, (255, 215, 70)), W / 2, 300, pop)
    if li > 0 and t < START[li] + DUR[li] + .2:
        paste(fr, txt(('sub', li), LINES[li], 34, w='Bold', stroke=4), W / 2, H - 80)
    if t < .3: fr = (fr * (t / .3)).astype(np.uint8)
    return fr.tobytes()
if __name__ == '__main__':
    aud = D + '/end_audio.wav'
    parts = ''.join(f"[{j}:a]adelay={int(START[j] * 1000)}|{int(START[j] * 1000)}[a{j}];" for j in range(len(LINES)))
    subprocess.run(['ffmpeg', '-y', '-v', 'error'] + sum([['-i', f'{D}/s_{j}.wav'] for j in range(len(LINES))], []) + ['-filter_complex', parts + ''.join(f'[a{j}]' for j in range(len(LINES))) + f'amix=inputs={len(LINES)}:normalize=0,apad,atrim=0:{TOTAL}[o]', '-map', '[o]', '-ar', '44100', '-ac', '2', aud], check=True)
    out = f'{D}/end_{FPS}.mp4'
    p = subprocess.Popen(['ffmpeg', '-y', '-v', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-', '-i', aud,
                          '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-shortest', out], stdin=subprocess.PIPE)
    for n in range(int(TOTAL * FPS)): p.stdin.write(frame(n))
    p.stdin.close(); p.wait(); print('done', TOTAL, out)
