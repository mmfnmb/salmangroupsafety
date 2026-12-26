# Fast build: one still image per scene (+ subtitle) with the narration audio, instead of rendering every animation frame.
import sys, os, subprocess
from multiprocessing import Pool
from PIL import Image
import ep8_video as E
OUT = sys.argv[1]; TMP = os.path.join(os.path.dirname(OUT), 'stills'); os.makedirs(TMP, exist_ok=True)
def still(i):
    p = f'{TMP}/s_{i:03d}.png'
    if i < 0: im = E.scene(E.SEC[0], E.KIDX[0], 1.0, E.SCD[0])
    else:
        im = E.scene(E.SEC[i], E.KIDX[i], min(E.SCD[i] * .8, 1.6), E.SCD[i]); E.V.subtitle(im, E.LINES[i])
    im.convert('RGB').save(p); return p
if __name__ == '__main__':
    n = int(sys.argv[2]) if len(sys.argv) > 2 else len(E.LINES)
    with Pool(4) as pool: files = pool.map(still, range(-1, n))
    durs = [E.T0] + [E.SCD[i] for i in range(n)]
    with open(f'{TMP}/list.txt', 'w') as f:
        for p, d in zip(files, durs): f.write(f"file '{p}'\nduration {d:.3f}\n")
        f.write(f"file '{files[-1]}'\n")
    if n == len(E.LINES):
        wav = OUT.replace('.mp4', '.wav'); E.mix(wav)
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', f'{TMP}/list.txt', '-i', wav, '-vf', 'fps=24,format=yuv420p', '-c:v', 'libx264', '-preset', 'ultrafast', '-tune', 'stillimage', '-crf', '24', '-c:a', 'aac', '-b:a', '160k', '-shortest', OUT], check=True)
        print('done', OUT)
    else: print('stills only', len(files))
