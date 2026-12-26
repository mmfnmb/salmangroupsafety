# Limited-animation anime assembly from AI-drawn stills: camera moves, walking bob, speed lines, impact frames, grain, sound.
import numpy as np, math, wave, subprocess, os, random
from PIL import Image, ImageFilter, ImageEnhance, ImageDraw
W,H,FPS=1280,720,12; DUR=10.0
S={k:Image.open(f'{k}.png').convert('RGB').resize((1536,864),Image.LANCZOS) for k in ('s1','s2','s3','s4','s5')}
for k in S: S[k]=ImageEnhance.Contrast(S[k]).enhance(1.12); S[k]=ImageEnhance.Color(S[k]).enhance(1.1)
# timeline: (start,end,shot)
TL=[(0,2.6,'s1'),(2.6,5.0,'s2'),(5.0,6.4,'s3'),(6.4,8.4,'s4'),(8.4,9.3,'s5')]
def cam(im,u,zoom0,zoom1,x0,x1,y0,y1,shake=0,rng=None):
    z=zoom0+(zoom1-zoom0)*u; cx=x0+(x1-x0)*u; cy=y0+(y1-y0)*u
    w=int(W/z*1.0)+0; h=int(H/z)
    iw,ih=im.size; sx=iw/W
    bw,bh=W/z*sx*0.8,H/z*sx*0.8
    x=cx*iw-bw/2+(rng.uniform(-1,1)*shake if shake else 0); y=cy*ih-bh/2+(rng.uniform(-1,1)*shake if shake else 0)
    x=min(max(x,0),iw-bw); y=min(max(y,0),ih-bh)
    return im.crop((int(x),int(y),int(x+bw),int(y+bh))).resize((W,H),Image.LANCZOS)
def speed_lines(img,t,strength,center=(.5,.5)):
    ov=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(ov); rg=random.Random(int(t*FPS)); cx,cy=center[0]*W,center[1]*H
    for _ in range(int(60*strength)):
        a=rg.uniform(0,6.283); r0=rg.uniform(180,420)+ (1-strength)*200; r1=r0+rg.uniform(250,700); wd=rg.uniform(1,5)
        d.line((cx+math.cos(a)*r0,cy+math.sin(a)*r0*.7,cx+math.cos(a)*r1,cy+math.sin(a)*r1*.7),fill=(255,255,255,int(150+80*strength)),width=int(wd))
    img=img.convert('RGBA'); img.alpha_composite(ov); return img.convert('RGB')
def grade(img,vig=.35):
    a=np.asarray(img).astype(np.float32); yy,xx=np.mgrid[0:H,0:W]; d=np.sqrt(((xx-W/2)/(W/2))**2+((yy-H/2)/(H/2))**2); a*=(1-vig*np.clip(d-.4,0,1))[...,None]
    return Image.fromarray(np.clip(a,0,255).astype(np.uint8))
def grain(img,rg):
    a=np.asarray(img).astype(np.float32); a+=rg.normal(0,5,a.shape); return Image.fromarray(np.clip(a,0,255).astype(np.uint8))
def frame(i):
    t=i/FPS; rg=np.random.default_rng(i); pr=random.Random(i)
    for (s,e,k) in TL:
        if s<=t<e: break
    else: return Image.new('RGB',(W,H),(0,0,0))
    u=(t-s)/(e-s); im=S[k]
    if k=='s1': f=cam(im,u,1.05,1.2,.4,.58,.5,.5)
    elif k=='s2': f=cam(im,u,1.08,1.18,.62,.42,.52,.5)
    elif k=='s3': f=cam(im,u**2,1.0,1.45,.5,.5,.5,.45,shake=3*u,rng=pr)
    elif k=='s4': f=cam(im,u,1.0,1.6,.5,.5,.5,.35,shake=4+10*u,rng=pr); f=speed_lines(f,t,.5+.5*u,(.5,.3))
    else: f=cam(im,u**2,1.0,1.7,.5,.5,.5,.5,shake=14*u,rng=pr); f=speed_lines(f,t,1.0)
    if k=='s2':  # walking bob (on twos)
        dy=int(6*abs(math.sin(i*1.3))); f=f.transform((W,H),Image.AFFINE,(1,0,0,0,1,-dy))
    f=grade(f); f=grain(f,rg)
    if 9.3<=t<9.55: f=Image.new('RGB',(W,H),(255,255,255))                       # impact frame
    elif 9.55<=t<9.7: f=Image.eval(Image.new('RGB',(W,H),(255,255,255)),lambda v:255-v) if False else Image.new('RGB',(W,H),(0,0,0))
    elif 9.7<=t: a=min(1,(t-9.7)/.3); f=Image.blend(Image.new('RGB',(W,H),(255,255,255)),Image.new('RGB',(W,H),(0,0,0)),a)
    return f
os.makedirs('fr',exist_ok=True)
N=int(DUR*FPS)
for i in range(N): frame(i).save(f'fr/{i:04d}.png')
# audio: street ambience, footsteps (0-5 s), sting at 5.0, rising whistle 6.4-9.3, boom at 9.3
SR=44100; a=np.zeros(int(DUR*SR),np.float32); rg=np.random.default_rng(3)
n=rg.standard_normal(len(a)).astype(np.float32); lp=np.convolve(n,np.ones(60)/60,'same'); a+=lp*0.25*np.where(np.arange(len(a))/SR<9.3,1,0)
for t0 in np.arange(.4,5.0,.52):
    k=int(t0*SR); m=int(.05*SR); a[k:k+m]+=(rg.standard_normal(m)*np.exp(-np.arange(m)/(m*.15))*0.5).astype(np.float32)
k=int(5.0*SR); m=int(.5*SR); tt=np.arange(m)/SR; a[k:k+m]+=(np.sin(2*np.pi*90*tt)*np.exp(-tt*8)*.7+np.sin(2*np.pi*660*tt)*np.exp(-tt*10)*.3).astype(np.float32)
k=int(6.4*SR); m=int(2.9*SR); tt=np.arange(m)/SR; f=400+2200*(tt/2.9)**2; ph=2*np.pi*np.cumsum(f)/SR; a[k:k+m]+=(np.sin(ph)*(0.15+0.45*(tt/2.9))).astype(np.float32)
k=int(9.3*SR); m=int(.7*SR); tt=np.arange(m)/SR; a[k:k+m]+=(rg.standard_normal(m)*np.exp(-tt*5)*.9+np.sin(2*np.pi*50*tt)*np.exp(-tt*4)).astype(np.float32)
a=np.clip(a,-1,1)
with wave.open('a.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a*32767).astype(np.int16).tobytes())
subprocess.run(['ffmpeg','-y','-v','error','-framerate',str(FPS),'-i','fr/%04d.png','-i','a.wav','-vf','fps=24,format=yuv420p','-c:v','libx264','-preset','fast','-crf','20','-c:a','aac','-b:a','160k','-shortest','anime_10s.mp4'],check=True)
print('built')
