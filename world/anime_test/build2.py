import numpy as np, math, wave, subprocess, os, random
from PIL import Image, ImageEnhance, ImageDraw
W,H,FPS=1280,720,12; DUR=12.0
def L(k): 
    im=Image.open(k+'.png').convert('RGB').resize((1536,864),Image.LANCZOS); im=ImageEnhance.Contrast(im).enhance(1.12); return ImageEnhance.Color(im).enhance(1.1)
S={k:L(k) for k in ('n_street','w1','w2','s3','s4','s5','mouth','victims')}
TL=[(0,2.4,'n_street'),(2.4,5.4,'walk'),(5.4,6.6,'s3'),(6.6,8.2,'s4'),(8.2,8.9,'s5'),(8.9,9.8,'mouth'),(9.8,11.2,'victims')]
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
def frame(i):
    t=i/FPS; rg=np.random.default_rng(i); pr=random.Random(i)
    for (s,e,k) in TL:
        if s<=t<e: break
    else: return Image.new('RGB',(W,H),(0,0,0)) if t>=11.6 else Image.new('RGB',(W,H),(255,255,255))
    u=(t-s)/(e-s)
    if k=='n_street': f=cam(S[k],u,1.05,1.25,.42,.58,.55,.52)
    elif k=='walk':
        pose=S['w1'] if int(i/2)%2==0 else S['w2']; f=cam(pose,u,1.0,1.06,.5,.5,.5,.5)
        dy=int(7*abs(math.sin(i*1.1))); f=f.transform((W,H),Image.AFFINE,(1,0,0,0,1,-dy))
    elif k=='s3': f=cam(S[k],u**2,1.0,1.45,.5,.5,.5,.45,shake=3*u,pr=pr)
    elif k=='s4': f=cam(S[k],u,1.0,1.6,.5,.5,.5,.35,shake=4+10*u,pr=pr); f=speed_lines(f,t,.5+.5*u,(.5,.3))
    elif k=='s5': f=cam(S[k],u**2,1.0,1.7,.5,.5,.5,.5,shake=14*u,pr=pr); f=speed_lines(f,t,1.0)
    elif k=='mouth': f=cam(S[k],u,1.0,1.5,.5,.55,.55,.6,shake=6+8*u,pr=pr)
    else:
        f=cam(S[k],u,1.0,1.15,.5,.5,.5,.5,shake=5,pr=pr); f=heat(f,t,6+14*u)
        a=np.asarray(f).astype(np.float32); w=min(1.0,(u**1.6)*1.1); a=a*(1-w)+255*w; f=Image.fromarray(np.clip(a,0,255).astype(np.uint8))
    f=grade(f) if k!='victims' else f
    return grain(f,rg)
os.makedirs('fr2',exist_ok=True)
for i in range(int(DUR*FPS)): frame(i).save(f'fr2/{i:04d}.png')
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
sw=np.clip((tt-4.5)/5.3,0,1)**1.5*np.where(tt<9.8,1,np.exp(-(tt-9.8)*1.5)); a+=(pad*sw*.05).astype(np.float32)
# soft footsteps 0-5.4
for t0 in np.arange(.5,5.4,.5):
    m=T(.06); add(t0,(rg.standard_normal(m)*np.exp(-np.arange(m)/(m*.18))*.18).astype(np.float32))
# heartbeat accelerating 6.0-9.6
t0=6.0; gap=.9
while t0<9.6:
    for off,gg in ((0,.9),(.18,.6)):
        m=T(.18); x=np.sin(2*np.pi*55*np.arange(m)/SR)*np.exp(-np.arange(m)/(m*.25)); add(t0+off,x.astype(np.float32),gg*(.5+.5*(t0-6)/3.6))
    t0+=gap; gap=max(.38,gap*.88)
# missile: rising filtered noise whoosh 6.6-9.8
m=T(3.2); n=rg.standard_normal(m); k=np.convolve(n,np.ones(40)/40,'same'); ramp=(np.arange(m)/m)**2; add(6.6,(k*ramp*.6).astype(np.float32))
# screams (CC-BY, Bonsaiheldin), low-passed + echo, from 8.9 s
for j,(t0,gg) in enumerate(((8.9,.55),(9.35,.5),(9.9,.5))):
    x=load(f'/tmp/claude-0/oga/au/aargh/aargh{[1,4,6][j]}.ogg'); x=np.convolve(x,np.ones(5)/5,'same'); add(t0,x,gg); add(t0+.12,x,gg*.35)
# impact boom (CC-BY hjm) + sub, then tinnitus ring and silence
bm=load('/tmp/claude-0/oga/au/big-low-frequency-explosion-boom.wav'); add(9.8,bm/np.max(np.abs(bm)),.9)
m=T(1.2); add(9.8,(np.sin(2*np.pi*42*np.arange(m)/SR)*np.exp(-np.arange(m)/SR*3)*.9).astype(np.float32))
m=T(2.2); add(10.1,(np.sin(2*np.pi*6800*np.arange(m)/SR)*np.exp(-np.arange(m)/SR*1.4)*.05).astype(np.float32))
a=np.tanh(a*1.1)
with wave.open('a2.wav','wb') as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((a*32767).astype(np.int16).tobytes())
subprocess.run(['ffmpeg','-y','-v','error','-framerate',str(FPS),'-i','fr2/%04d.png','-i','a2.wav','-vf','fps=24,format=yuv420p','-c:v','libx264','-preset','fast','-crf','20','-c:a','aac','-b:a','160k','-shortest','anime2.mp4'],check=True)
print('built')
