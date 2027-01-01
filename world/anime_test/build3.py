import numpy as np, math, wave, subprocess, os, random
from PIL import Image, ImageEnhance, ImageDraw
W,H,FPS=1280,720,12; DUR=11.7
def L(k): 
    im=Image.open(k+'.png').convert('RGB').resize((1536,864),Image.LANCZOS); im=ImageEnhance.Contrast(im).enhance(1.12); return ImageEnhance.Color(im).enhance(1.1)
S={k:L(k) for k in ('n_street','w1','w2','s3','s4','s5','mouth','victims')}
TL=[(0,5.0,'crowd'),(5.0,6.2,'s3'),(6.2,7.8,'s4'),(7.8,8.5,'s5'),(8.5,9.4,'mouth'),(9.4,10.8,'victims')]
ST={k:s for s,e,k in TL}
def cam(im,u,z0,z1,x0,x1,y0,y1,shake=0,pr=None):
    z=z0+(z1-z0)*u; cx=x0+(x1-x0)*u; cy=y0+(y1-y0)*u; iw,ih=im.size; bw,bh=iw/z*.8,ih/z*.8
    x=cx*iw-bw/2+(pr.uniform(-1,1)*shake if shake else 0); y=cy*ih-bh/2+(pr.uniform(-1,1)*shake if shake else 0)
    x=min(max(x,0),iw-bw); y=min(max(y,0),ih-bh); return im.crop((int(x),int(y),int(x+bw),int(y+bh))).resize((W,H),Image.LANCZOS)
def speed_lines(img,t,st,c=(.5,.5)):
    ov=Image.new('RGBA',(W,H),(0,0,0,0)); d=ImageDraw.Draw(ov); rg=random.Random(int(t*FPS)); cx,cy=c[0]*W,c[1]*H
    for _ in range(int(60*st)):
        a=rg.uniform(0,6.283); r0=rg.uniform(180,420)+(1-st)*200; r1=r0+rg.uniform(250,700); d.line((cx+math.cos(a)*r0,cy+math.sin(a)*r0*.7,cx+math.cos(a)*r1,cy+math.sin(a)*r1*.7),fill=(255,255,255,int(150+80*st)),width=int(rg.uniform(1,5)))
    img=img.convert('RGBA'); img.alpha_composite(ov); return img.convert('RGB')
def grade(img,vig=.35):
    a=np.asarray(img).astype(np.float32); yy,xx=np.mgrid[0:H,0:W]; d=np.sqrt(((xx-W/2)/(W/2))**2+((yy-H/2)/(H/2))**2); a*=(1-vig*np.clip(d-.4,0,1))[...,None]; return Image.fromarray(np.clip(a,0,255).astype(np.uint8))
def grain(img,rg): a=np.asarray(img).astype(np.float32); a+=rg.normal(0,5,a.shape); return Image.fromarray(np.clip(a,0,255).astype(np.uint8))
def heat(img,t,amp):
    a=np.asarray(img); yy=np.arange(H); dx=(amp*np.sin(yy/14.0+t*30)).astype(int); idx=(np.arange(W)[None,:]-dx[:,None])%W; return Image.fromarray(a[yy[:,None],idx])

import numpy as np
from PIL import Image
import scipy.ndimage as ndi
def cut(path,tol=90):
    im=Image.open(path).convert('RGB'); a=np.array(im).astype(int)
    border=np.concatenate([a[0],a[-1],a[:,0],a[:,-1]]); bg=np.median(border,0)
    near=(np.abs(a-bg).sum(2)<tol); lab,n=ndi.label(near); keep=np.zeros_like(near)
    for l in set(lab[0,:])|set(lab[-1,:])|set(lab[:,0])|set(lab[:,-1]):
        if l: keep|=(lab==l)
    al=ndi.binary_opening(~keep,iterations=2); al=ndi.binary_fill_holes(al); lab2,n2=ndi.label(al)
    if n2>1: sz=ndi.sum(al,lab2,range(1,n2+1)); al=lab2==(np.argmax(sz)+1)
    out=im.convert('RGBA'); out.putalpha(Image.fromarray((al*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.7)))
    return out.crop(out.getchannel('A').point(lambda p:255 if p>30 else 0).getbbox())
from PIL import ImageFilter
_c0=cut('back0.png'); _c1=cut('back1.png'); SPR=[_c0,_c1,_c0.transpose(Image.FLIP_LEFT_RIGHT),_c1.transpose(Image.FLIP_LEFT_RIGHT)]
BASE=Image.open('n_street.png').convert('RGB').resize((1536,864),Image.LANCZOS); BASE=ImageEnhance.Color(ImageEnhance.Contrast(BASE).enhance(1.12)).enhance(1.1)
K=1536/704; VP=(275,272); HOR=270
def walker(canvas,spr,foot,hpx,phase):
    w=max(2,int(spr.width*hpx/spr.height)); h=max(2,int(hpx)); s=spr.resize((w,h),Image.LANCZOS)
    hip=int(h*.52); up=s.crop((0,0,w,hip)); lo=s.crop((0,hip,w,h)); mid=w//2; l=lo.crop((0,0,mid,lo.height)); r=lo.crop((mid,0,w,lo.height))
    d=h*.07; ol=-d*max(0,math.sin(phase)); orr=-d*max(0,-math.sin(phase)); bob=-h*.015*abs(math.sin(phase)); sway=h*.01*math.sin(phase)
    x0=int(foot[0]-w/2+sway); y0=int(foot[1]-h+bob)
    canvas.paste(l,(x0,int(y0+hip+ol-bob*0)),l); canvas.paste(r,(x0+mid,int(y0+hip+orr)),r); canvas.paste(up,(x0,y0),up)
STARTS=[(150,397),(250,398),(375,396),(470,398)]; DELAY=[0.0,.5,.25,.8]
def crowd(t):
    c=BASE.copy().convert('RGBA'); items=[]
    for i,(sx,sy) in enumerate(STARTS):
        u=max(0,(t-DELAY[i])/4.6); u=min(u,1)*.9
        x=sx+(VP[0]-sx)*u; y=sy+(VP[1]-sy)*u; hpx=190*(y-HOR)/(400-HOR)
        items.append((y,i,x,y,hpx))
    for y,i,x,yy,hpx in sorted(items): walker(c,SPR[i],(x*K,yy*K),hpx*K,t*2*math.pi*1.7+i*1.3)
    return c.convert('RGB')

def frame(i):
    t=i/FPS; rg=np.random.default_rng(i); pr=random.Random(i)
    for (s,e,k) in TL:
        if s<=t<e: break
    else: return Image.new('RGB',(W,H),(0,0,0)) if t>=11.1 else Image.new('RGB',(W,H),(255,255,255))
    u=(t-s)/(e-s)
    if k=='crowd': f=cam(crowd(t),u,1.0,1.18,.46,.43,.62,.6)
    elif k=='s3': f=cam(S[k],u**2,1.0,1.45,.5,.5,.5,.45,shake=3*u,pr=pr)
    elif k=='s4': f=cam(S[k],u,1.0,1.6,.5,.5,.5,.35,shake=4+10*u,pr=pr); f=speed_lines(f,t,.5+.5*u,(.5,.3))
    elif k=='s5': f=cam(S[k],u**2,1.0,1.7,.5,.5,.5,.5,shake=14*u,pr=pr); f=speed_lines(f,t,1.0)
    elif k=='mouth': f=cam(S[k],u,1.0,1.5,.5,.55,.55,.6,shake=6+8*u,pr=pr)
    else:
        f=cam(S[k],u,1.0,1.15,.5,.5,.5,.5,shake=5,pr=pr); f=heat(f,t,6+14*u)
        a=np.asarray(f).astype(np.float32); w=min(1.0,(u**1.6)*1.1); a=a*(1-w)+255*w; f=Image.fromarray(np.clip(a,0,255).astype(np.uint8))
    f=grade(f) if k!='victims' else f
    return grain(f,rg)
os.makedirs('fr3',exist_ok=True)
for i in range(int(DUR*FPS)): frame(i).save(f'fr3/{i:04d}.png')
# ---- audio
SR=44100
def load(p):
    subprocess.run(['ffmpeg','-y','-v','error','-i',p,'-ar',str(SR),'-ac','1','-f','wav','/tmp/_t.wav'],check=True)
    with wave.open('/tmp/_t.wav') as w: return np.frombuffer(w.readframes(w.getnframes()),np.int16).astype(np.float32)/32768
a=np.zeros(int(DUR*SR),np.float32); rg=np.random.default_rng(5); T=lambda t: int(t*SR)
def add(t0,x,g=1.0):
    k=T(t0); e=min(len(a),k+len(x)); a[k:e]+=x[:e-k]*g
dr=load('/tmp/claude-0/oga/au/drone.flac'); dr=dr[:min(len(dr),T(DUR))]; env=np.minimum(1,np.arange(len(dr))/SR/1.5); add(0,dr*env,0.55)
# choir-like pad (A minor), swelling toward the impact
tt=np.arange(T(DUR))/SR; pad=np.zeros_like(tt)
for f,g in ((110,1),(164.8,.8),(220,.7),(261.6,.6),(329.6,.4)): pad+=g*np.sin(2*np.pi*f*tt+.6*np.sin(2*np.pi*5.2*tt))
sw=np.clip((tt-ST['s3'])/(ST['victims']-ST['s3']),0,1)**1.5*np.where(tt<ST['victims'],1,np.exp(-(tt-ST['victims'])*1.5)); a+=(pad*sw*.05).astype(np.float32)
# soft footsteps 0-5.4
for t0 in np.arange(.5,5.0,.5):
    m=T(.06); add(t0,(rg.standard_normal(m)*np.exp(-np.arange(m)/(m*.18))*.18).astype(np.float32))
# heartbeat accelerating 6.0-9.6
t0=ST["s3"]+.6; gap=.9
while t0<ST["mouth"]+.8:
    for off,gg in ((0,.9),(.18,.6)):
        m=T(.18); x=np.sin(2*np.pi*55*np.arange(m)/SR)*np.exp(-np.arange(m)/(m*.25)); add(t0+off,x.astype(np.float32),gg*(.5+.5*(t0-ST["s3"]-.6)/3.6))
    t0+=gap; gap=max(.38,gap*.88)
# missile: rising filtered noise whoosh 6.6-9.8
m=T(3.2); n=rg.standard_normal(m); k=np.convolve(n,np.ones(40)/40,'same'); ramp=(np.arange(m)/m)**2; add(ST["s4"],(k*ramp*.6).astype(np.float32))
# screams (CC-BY, Bonsaiheldin), low-passed + echo, from 8.9 s
for j,(t0,gg) in enumerate(((ST["mouth"],.55),(ST["mouth"]+.45,.5),(ST["victims"]+.1,.5))):
    x=load(f'/tmp/claude-0/oga/au/aargh/aargh{[1,4,6][j]}.ogg'); x=np.convolve(x,np.ones(5)/5,'same'); add(t0,x,gg); add(t0+.12,x,gg*.35)
# impact boom (CC-BY hjm) + sub, then tinnitus ring and silence
bm=load('/tmp/claude-0/oga/au/big-low-frequency-explosion-boom.wav'); add(ST["victims"],bm/np.max(np.abs(bm)),.9)
m=T(1.2); add(ST["victims"],(np.sin(2*np.pi*42*np.arange(m)/SR)*np.exp(-np.arange(m)/SR*3)*.9).astype(np.float32))
m=T(2.2); add(ST["victims"]+.3,(np.sin(2*np.pi*6800*np.arange(m)/SR)*np.exp(-np.arange(m)/SR*1.4)*.05).astype(np.float32))
a=np.tanh(a*1.1)
with wave.open('a3.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a*32767).astype(np.int16).tobytes())
subprocess.run(['ffmpeg','-y','-v','error','-framerate',str(FPS),'-i','fr3/%04d.png','-i','a3.wav','-vf','fps=24,format=yuv420p','-c:v','libx264','-preset','fast','-crf','20','-c:a','aac','-b:a','160k','-shortest','anime3.mp4'],check=True)
print('built')
