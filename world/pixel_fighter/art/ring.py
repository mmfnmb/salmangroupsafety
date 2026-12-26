from PIL import Image, ImageDraw
import math, numpy as np
def ring_frame(size,rot,teeth=12,glow=0):
    # flat 2D ring facing the screen: serrated outer edge, hollow centre, pixel palette
    S=size;c=S/2
    im=Image.new('RGBA',(S,S),(0,0,0,0));px=im.load()
    R_out=S*0.46;R_in=S*0.22;depth=S*0.14
    for y in range(S):
        for x in range(S):
            dx=x+0.5-c;dy=y+0.5-c;r=math.hypot(dx,dy);a=math.atan2(dy,dx)
            f=(((a-rot)*teeth/(2*math.pi))%1.0)
            ro=R_out-depth*f
            if R_in<=r<=ro:
                t=(r-R_in)/max(1e-6,(ro-R_in))
                if r>ro-1.1 or r<R_in+1.1:col=(20,40,110,255)                    # dark outline
                elif t>0.6:col=(255,255,255,255)                                # bright outer rim
                elif t>0.3:col=(150,215,255,255)
                else:col=(60,140,235,255)
                # a lighter sweep that rotates with the ring (gives the spin impression)
                pass
                px[x,y]=col
    if glow:
        g=Image.new('RGBA',(S,S),(0,0,0,0));gp=g.load()
        for y in range(S):
            for x in range(S):
                r=math.hypot(x+0.5-c,y+0.5-c)
                if R_out<r<R_out+glow and px[x,y][3]==0:gp[x,y]=(140,200,255,90)
        g.alpha_composite(im);im=g
    return im
# 1) spin cycle: 8 frames at full size (teeth rotate by 1/8 tooth step -> loops seamlessly)
step=(2*math.pi/12)/4
spin=[ring_frame(48,i*step,glow=0) for i in range(4)]
# 2) grow cycle: small -> large (while spinning)
sizes=[14,20,28,36,44,48]
grow=[ring_frame(s,i*step*1.5,glow=0) for i,s in enumerate(sizes)]
SC=8
def strip(frames,gap=10):
    W=sum(f.width for f in frames)+gap*(len(frames)+1);H=max(f.height for f in frames)
    s=Image.new('RGBA',(W,H+2*gap),(0,0,0,0));x=gap
    for f in frames:s.alpha_composite(f,(x,gap+(H-f.height)//2));x+=f.width+gap
    return s
spin_s=strip(spin);grow_s=strip(grow)
spin_s.save('ring_spin_1x.png');grow_s.save('ring_grow_1x.png')
def prev(s,name):
    big=s.resize((s.width*SC,s.height*SC),Image.NEAREST);bg=Image.new('RGB',big.size,(60,70,110));bg.paste(big,(0,0),big);bg.save(name)
prev(spin_s,'ring_spin_prev.png');prev(grow_s,'ring_grow_prev.png')
