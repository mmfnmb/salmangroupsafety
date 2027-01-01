# Split episodes into ~160 s vertical (9:16) parts, each starting with a label chip ("الحلقة N | الجزء الأول").
import sys, os, subprocess, json
from multiprocessing import Pool
from PIL import Image, ImageDraw
import ep5_video as E5, ep6_video as E6, ep7_video as E7, ep8_video as E8, side_video as ES
import war_video as V
EPS = [('ep5', 'الحلقة 5', 'videos/ep5_news.mp4', E5), ('ep6', 'الحلقة 6', 'videos/ep6_train.mp4', E6), ('ep7', 'الحلقة 7', 'videos/ep7_water.mp4', E7), ('ep8', 'الحلقة 8', 'videos/ep8_gold_weapons.mp4', E8), ('side', 'الحلقة الجانبية', 'videos/side_safe_experiments.mp4', ES)]
ORD = ['الأول', 'الثاني', 'الثالث', 'الرابع', 'الخامس', 'السادس']
TARGET, MAXLEN, MINTAIL = 160.0, 180.0, 45.0
def dur(p): return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]).decode())
def plan(path, mod):
    total = dur(path); ends = [mod.START[i] + mod.DUR[i] + .35 for i in range(len(mod.DUR))]
    cuts = []; cur = 0.0
    while total - cur > TARGET + 1:
        c = max([e for e in ends if cur + 60 < e <= cur + TARGET] or [cur + TARGET]); cuts.append((cur, c)); cur = c
    tail = (cur, total)
    if cuts and total - cur < MINTAIL and (total - cuts[-1][0]) <= MAXLEN: cuts[-1] = (cuts[-1][0], total)
    else: cuts.append(tail)
    return cuts
def label_png(text, path):
    f = V.font(54); b = f.getbbox(text); w, h = b[2] - b[0] + 70, b[3] - b[1] + 50
    im = Image.new('RGBA', (w, h), (0, 0, 0, 0)); d = ImageDraw.Draw(im); d.rounded_rectangle((0, 0, w - 1, h - 1), radius=26, fill=(15, 20, 35, 230)); d.text((w / 2, h / 2), text, font=f, fill=(255, 215, 90), anchor='mm'); im.save(path)
def run(job):
    name, title, path, s, e, idx, n = job
    out = f'videos/shorts/{name}_p{idx + 1}.mp4'; lab = f'videos/shorts/.{name}_p{idx + 1}.png'
    label_png(f'{title} | الجزء {ORD[idx]}' if n > 1 else title, lab)
    fg = "[0:v]split=2[a][b];[a]scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,boxblur=20:2[bg];[b]scale=720:-2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2[v0];[v0][1:v]overlay=(W-w)/2:150:enable='lt(t,5)'[v]"
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-ss', f'{s:.2f}', '-t', f'{e - s:.2f}', '-i', path, '-i', lab, '-filter_complex', fg, '-map', '[v]', '-map', '0:a', '-r', '24', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '24', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-threads', '1', out], check=True)
    os.remove(lab); return out, round(e - s)
if __name__ == '__main__':
    jobs = []
    for name, title, path, mod in EPS:
        c = plan(path, mod)
        for i, (s, e) in enumerate(c): jobs.append((name, title, path, s, e, i, len(c)))
    print(len(jobs), 'parts', flush=True)
    with Pool(4) as p:
        for o, d in p.imap_unordered(run, jobs): print(o, d, flush=True)
