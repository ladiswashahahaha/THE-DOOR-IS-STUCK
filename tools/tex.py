# Makes every surface texture from maths and drawing: no photos, nothing licensed.
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont
from concurrent.futures import ThreadPoolExecutor
N=1024; OUT='site/tex/'
def noise(seed,beta=2.0,sx=1,sy=1,lo=0,n=N):
    r=np.random.default_rng(seed); f=np.fft.rfft2(r.standard_normal((n,n)))
    fy=np.fft.fftfreq(n)[:,None]*n*sy; fx=np.fft.rfftfreq(n)[None]*n*sx
    k=np.sqrt(fx*fx+fy*fy); k[0,0]=1; a=k**(-beta/2); a[k<lo]=0; a[0,0]=0
    v=np.fft.irfft2(f*a,s=(n,n)); v-=v.mean(); return v/(v.std()+1e-9)
def n01(v,c=2.5): return np.clip(v/(2*c)+.5,0,1)
def mix(a,b,t): t=np.asarray(t)[...,None]; return a*(1-t)+b*t
def col(h): return np.array([int(h[i:i+2],16)/255 for i in (1,3,5)])
def blur(a,r): 
    k=np.fft.fftfreq(N)[:,None]; q=np.fft.rfftfreq(N)[None]
    return np.fft.irfft2(np.fft.rfft2(a)*np.exp(-2*(np.pi*r)**2*(k*k+q*q)),s=(N,N))
def save(name,rgb,height=None,rough=None,strength=1.0,metal=None):
    Image.fromarray((np.clip(rgb,0,1)*255).astype('uint8')).save(f'{OUT}{name}_c.webp',quality=88)
    if height is not None:
        gx=(np.roll(height,-1,1)-np.roll(height,1,1))*strength; gy=(np.roll(height,-1,0)-np.roll(height,1,0))*strength
        n=np.stack([-gx,gy,np.ones_like(gx)],-1); n/=np.linalg.norm(n,axis=-1,keepdims=True)
        Image.fromarray(((n*.5+.5)*255).astype('uint8')).save(f'{OUT}{name}_n.webp',quality=90)
    if rough is not None:
        m=np.zeros_like(rough) if metal is None else metal
        Image.fromarray((np.clip(np.stack([np.ones_like(rough),rough,m],-1),0,1)*255).astype('uint8')).save(f'{OUT}{name}_r.webp',quality=88)
Y,X=np.mgrid[0:N,0:N]/N

def grain(seed,rows=1):
    g=noise(seed,1.6,1,14)*.0+noise(seed,1.7,12,1)   # long streaks along x
    w=noise(seed+1,3.2,3,1)
    rings=np.sin((Y*rows*9+w*.55)*2*np.pi)
    pores=np.clip(noise(seed+2,.7,26,1)-1.1,0,2)
    return n01(g*.6+rings*.45,2.2),pores
def floor():
    rows=8; row=(Y*rows).astype(int); rgb=np.zeros((N,N,3)); H=np.zeros((N,N)); R=np.zeros((N,N))
    g,p=grain(3); g2,p2=grain(9); r=np.random.default_rng(5)
    for i in range(rows):
        cuts=np.sort((r.random(2)*.35+np.array([.05,.55])))
        m=row==i; u=X; seg=np.where((u>cuts[0])&(u<cuts[1]),0,1)
        for s in (0,1):
            q=m&(seg==s); sh=r.integers(0,N); gg=np.roll(g if (i+s)%2 else g2,(sh,sh//2),(0,1)); pp=np.roll(p,sh,1)
            a=mix(col('#4a2c18'),col('#8d5e36'),np.clip(gg,0,1))*(.74+.42*r.random())*(1-.3*np.clip(pp,0,1))[...,None]
            rgb[q]=a[q]; H[q]=(gg*.25-pp*.3)[q]+r.random()*.15; R[q]=(.36+.16*gg+.15*np.clip(pp,0,1))[q]
        e=np.minimum(abs(u-cuts[0]),abs(u-cuts[1])); gap=m&(e<.0014); rgb[gap]*=.18; H[gap]-=2; R[gap]=.9
    d=np.abs((Y*rows)%1-.5); gap=d>.489; rgb[gap]*=.18; H[gap]-=2; R[gap]=.9
    wear=n01(noise(21,2.6)); scr=np.clip(noise(22,.9,1,18)-2.2,0,1)+np.clip(noise(23,.9,20,1)-2.2,0,1)
    save('floor',rgb*(.86+.25*wear)[...,None],blur(H,.7),np.clip(R+.2*(wear-.5)+scr*.25,.12,1),1.3)
def wood(name,a,b,seed,rough):
    g,p=grain(seed); save(name,mix(col(a),col(b),g)*(1-.35*np.clip(p,0,1))[...,None],blur(g*.3-p*.4,.6),rough+.15*g+.1*n01(noise(seed+7,2)),1.0)
def wallpaper():
    S=2; im=Image.new('L',(N*S,N*S),0); d=ImageDraw.Draw(im)
    def goose(cx,cy,s,f=1):
        def P(pts): return [((cx+f*x*s),(cy+y*s)) for x,y in pts]
        def E(x,y,a,b): 
            x0=cx+f*x*s; d.ellipse([x0-a*s,cy+y*s-b*s,x0+a*s,cy+y*s+b*s],fill=255)
        E(0,0,.62,.36); d.polygon(P([(-.45,-.1),(-1.0,-.38),(-.5,.22)]),fill=255)
        d.line(P([(.42,-.12),(.62,-.42),(.6,-.78),(.7,-1.02)]),fill=255,width=int(.2*s),joint='curve'); E(.72,-1.05,.17,.14)
        d.polygon(P([(.84,-1.13),(1.12,-1.0),(.84,-.95)]),fill=255)
        d.line(P([(-.05,.3),(-.08,.62),(.1,.64)]),fill=255,width=int(.07*s)); d.line(P([(.15,.3),(.18,.62),(.36,.64)]),fill=255,width=int(.07*s))
        d.arc([cx-.42*s,cy-.22*s,cx+.36*s,cy+.24*s],10 if f>0 else 20,160,fill=0,width=max(1,int(.05*s)))
    def leaf(cx,cy,a,L):
        x1,y1=cx+np.cos(a)*L,cy+np.sin(a)*L; d.line([cx,cy,x1,y1],fill=255,width=5*S//2)
        for t in (.3,.5,.7,.9):
            for sg in(-1,1):
                bx,by=cx+(x1-cx)*t,cy+(y1-cy)*t; b=a+sg*.8; l=L*.24
                px,py=bx+np.cos(b)*l,by+np.sin(b)*l; w=l*.24
                d.polygon([(bx,by),((bx+px)/2-np.sin(b)*w,(by+py)/2+np.cos(b)*w),(px,py),((bx+px)/2+np.sin(b)*w,(by+py)/2-np.cos(b)*w)],fill=255)
    c=N*S/4
    for i in range(4):
        for j in range(4):
            x=(i+.5)*c; y=(j+.5)*c
            if (i+j)%2==0: goose(x,y+.12*c,c*.27,1 if j%2 else -1)
            else:
                for a in (-1.57,-.75,-2.39,1.57,.75,2.39): leaf(x,y,a,c*.4)
    m=np.asarray(im.resize((N,N),Image.LANCZOS))/255.
    paper=noise(31,1.2,1,3); st=n01(noise(32,2.7))
    rgb=mix(col('#33443d'),col('#7d8a6c'),m*.62)*(.88+.2*st)[...,None]*(1+.03*paper)[...,None]
    seam=(X<.0016); rgb[seam]*=.8
    save('wallpaper',rgb,blur(m*.5+paper*.08,.8),np.clip(.72-.2*m+.05*paper,0,1),.9)
def simple(name,a,b,seed,rough,beta=2.2,hb=1.4,s=.12,rv=.12):
    v=n01(noise(seed,beta)); h=noise(seed+3,hb); save(name,mix(col(a),col(b),v),blur(h,.6),np.clip(rough+rv*noise(seed+5,2)*.5,.03,1),s)
def weave(name,a,b,seed,thr,rough,s,check=False):
    u=(X*thr)%1; v=(Y*thr)%1; o=((X*thr).astype(int)+(Y*thr).astype(int))%2
    h=np.where(o,np.sin(u*np.pi)*.7+.3*np.sin(v*np.pi),np.sin(v*np.pi)*.7+.3*np.sin(u*np.pi))
    f=n01(noise(seed,2.4)); base=mix(col(a),col(b),np.clip(h*.6+f*.5-.1,0,1))
    if check:
        cx=((X*8).astype(int)%2); cy=((Y*8).astype(int)%2); t=(cx+cy)/2; base=mix(col('#d8cfbf'),col('#8e1f1c'),t*.95)*(.6+.45*h)[...,None]*(.75+.35*f)[...,None]
        q=np.minimum(abs((X*4+Y*4)%1-.5),abs((X*4-Y*4)%1-.5)); h=h*.25+np.clip(q*9,0,1)*2.2
    save(name,base,h+noise(seed+2,2.4)*.15,np.clip(rough+.08*(1-h),0,1),s)
def metal(name,a,b,seed,r,sc=1.0):
    st=noise(seed,1.2,1,1); br=noise(seed+1,.8,30,1); s1=np.clip(noise(seed+2,.9,1,22)-2.1,0,1)+np.clip(noise(seed+3,.9,22,1)-2.1,0,1)
    sm=n01(noise(seed+4,2.6)); save(name,mix(col(a),col(b),n01(st*.5+br*.5))*(1+.5*s1*sc)[...,None]*(.8+.25*sm)[...,None],br*.12-s1*.5,np.clip(r+.22*(sm-.5)+.06*br-.1*s1,.06,1),.5)
def insulation():
    h=noise(71,1.5); f=noise(72,1.0,6,1)+noise(73,1.0,1,6); v=n01(h+f*.4)
    save('insul',mix(col('#8a4a52'),col('#e0a3a3'),v),blur(h*1.2+f*.6,1),np.full((N,N),.97),1.3)
def tiles():
    c=((X*4).astype(int)+(Y*4).astype(int))%2; e=np.minimum(np.abs(((X*4)%1)-.5),1); g=np.maximum(np.abs((X*4)%1-.5),np.abs((Y*4)%1-.5))>.488
    v=n01(noise(81,2)); m=mix(col('#b9b5a6'),col('#3d4a46'),c)*(.8+.25*v)[...,None]; m[g]=col('#4a463e')
    save('tile',m,blur(np.where(g,-1.5,0.)+noise(82,2)*.05,1),np.where(g,.9,.22+.2*v),1.2)
def rug():
    g=n01(noise(91,1.0)); d=np.abs((X*4)%1-.5)+np.abs((Y*4)%1-.5); k=(np.abs(d-.38)<.06)|(d<.12); k2=np.abs(d-.24)<.03
    m=mix(col('#4a1a1a'),col('#a88b5c'),k*.8); m=mix(m,col('#1d2b3a'),k2*.85); save('rug',m*(.6+.55*g)[...,None],noise(92,.6)*.5,np.full((N,N),.96),1.2)
def portrait():
    W,Hh=768,1024; im=Image.new('RGB',(W,Hh),'#2a2117'); d=ImageDraw.Draw(im)
    for i in range(40): 
        t=i/40; d.ellipse([W*.5-520*(1-t),420-560*(1-t),W*.5+520*(1-t),420+560*(1-t)],fill=(int(42+46*t),int(33+37*t),int(23+22*t)))
    # a goose in uniform, painted as an officer
    d.polygon([(90,1024),(130,800),(270,700),(500,700),(640,800),(690,1024)],fill='#1c2638')
    d.polygon([(300,700),(470,700),(430,800),(385,1024),(345,800)],fill='#d9d2c0'); d.polygon([(370,730),(400,730),(415,1000),(385,1024),(352,1000)],fill='#6d1a1c')
    d.polygon([(255,705),(330,690),(372,1024),(300,1024)],fill='#273349'); d.polygon([(520,705),(450,690),(400,1024),(470,1024)],fill='#273349')
    for y in range(0,340,4):
        t=y/340; w=62+30*t**2; x=392-26*np.sin(t*2.6); s=1-.45*np.clip((np.linspace(0,1,9)),0,1)
        for k in range(16):
            u=k/15; sh=.55+.5*np.sin((u*.85+.05)*np.pi)*(1-.35*u); c=tuple(int(q*sh) for q in (232,226,210)); xx=x-w+2*w*u; d.rectangle([xx,370+y,xx+2*w/15+1,374+y],fill=c)
    for k in range(60):
        t=k/60; r=1-t; d.ellipse([384-98*r-18*t,232-t*16,384+98*r-18*t+0,420-t*110],fill=tuple(int(q*(.55+.45*t)) for q in (236,230,214)))
    d.polygon([(290,300),(170,352),(178,372),(300,392)],fill='#b8651f'); d.polygon([(290,300),(170,352),(178,358),(292,330)],fill='#d98a38'); d.line([(180,362),(300,358)],fill='#5b2c0c',width=4)
    d.ellipse([326,290,352,316],fill='#0d0b09'); d.ellipse([331,294,338,301],fill='#e8e2d2')
    d.polygon([(268,262),(300,170),(470,160),(510,250),(400,235)],fill='#1c2638'); d.polygon([(262,262),(400,232),(420,250),(300,284),(240,290)],fill='#0f1118'); d.ellipse([350,182,392,224],fill='#b2913f')
    for i,c in enumerate(['#7b2323','#2f5a3a','#2b4170','#84672a']): d.rectangle([520+i*26,800,542+i*26,822],fill=c); d.ellipse([518+i*26,824,544+i*26,850],fill='#a98a41')
    d.rectangle([140,790,250,806],fill='#a98a41'); d.rectangle([560,775,650,790],fill='#a98a41')
    a=np.asarray(im.filter(ImageFilter.GaussianBlur(2))).astype(float)/255; r=np.random.default_rng(4)
    # brush strokes: sample the picture along short random dabs
    out=Image.fromarray((a*255).astype('uint8')); dd=ImageDraw.Draw(out)
    for size,n in((26,2600),(13,7000),(6,16000)):
        for _ in range(n):
            x,y=r.integers(0,W),r.integers(0,Hh); th=r.normal(1.0,.7); c=np.clip(a[y,x]*(1+r.normal(0,.07)),0,1)
            near=a[max(0,y-size//2):y+size//2+1,max(0,x-size//2):x+size//2+1].reshape(-1,3).std(0).max()
            if near>.09: continue
            dd.line([x-np.cos(th)*size,y-np.sin(th)*size,x+np.cos(th)*size,y+np.sin(th)*size],fill=tuple(int(v*255) for v in c),width=max(2,size//3))
    out.filter(ImageFilter.GaussianBlur(.8)).save(OUT+'portrait_c.webp',quality=88)
def font(sz,b=True): return ImageFont.truetype('fonts/bc.ttf',sz)
def stencil():
    im=Image.new('L',(1024,512),0); d=ImageDraw.Draw(im)
    d.text((512,170),'PLEASE',font=font(170),fill=255,anchor='mm'); d.text((512,350),'KNOCK',font=font(200),fill=255,anchor='mm')
    a=np.asarray(im)/255.; q=n01(noise(101,1.8))[:512]; a=a*np.clip((q-.28)*5,0,1)
    o=np.zeros((512,1024,4)); o[...,:3]=col('#c9c2ae'); o[...,3]=a*.85; Image.fromarray((o*255).astype('uint8')).save(OUT+'stencil_c.webp',quality=90)
def dust():
    d=np.hypot((X-.5)*2,(Y-.5)*2); e=n01(noise(111,2.4)); f=n01(noise(112,1.1)); a=np.clip((1.05-d+(e-.5)*.9)*1.3,0,1)**1.5*(.45+.55*f)
    sp=(noise(113,.4)>2.6)*np.clip(1.2-d,0,1); a=np.clip(a*.8+sp*.7,0,.92)*np.clip((1-d)*6,0,1)
    o=np.zeros((N,N,4)); o[...,:3]=col('#c4beb1'); o[...,3]=a; Image.fromarray((o*255).astype('uint8')).save(OUT+'dust_c.webp',quality=85)
jobs=[floor,lambda:wood('walnut','#24130b','#5d3820',41,.38),lambda:wood('pine','#8a6638','#c79e66',45,.62),wallpaper,
 lambda:simple('paint','#9d9a8c','#b9b6a8',51,.42,s=.05),lambda:simple('ceil','#a9a69c','#b8b5ab',55,.9,hb=.9,s=.25),lambda:simple('gyp','#a8a49a','#dedace',59,.95,1.6,1.1,.6),
 lambda:simple('ceramic','#cfcabd','#ddd8cc',63,.16,s=.02),lambda:simple('polymer','#17181a','#222426',67,.52,1.2,.5,.16),
 lambda:weave('cordura','#22251f','#3d4236',121,128,.88,.35),lambda:weave('cloth','#262c36','#48525f',125,160,.93,.3),lambda:weave('linen','#8f887a','#cfc7b4',129,140,.92,.3),lambda:weave('gingham','#fff000','#ffffff',133,128,.92,.5,True),lambda:weave('mustard','#6b4a14','#a87a2c',137,100,.93,.4),
 lambda:metal('steel','#77797b','#a3a5a6',141,.38),lambda:metal('gunmetal','#1d1f22','#33363a',145,.42,.8),lambda:metal('brass','#8a6a2a','#c0994a',149,.3),lambda:metal('enamel','#cfd0cb','#dcdcd6',153,.28,.1),
 insulation,tiles,rug,portrait,stencil,dust]
with ThreadPoolExecutor(4) as ex: list(ex.map(lambda f:f(),jobs))
