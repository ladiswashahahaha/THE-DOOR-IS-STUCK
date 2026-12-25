import re
src=open('tex.py').read().split('jobs=[')[0]; exec(src)
OUT='./out/tex/'
def brick():
    rows=14; cols=4; r=np.random.default_rng(8); y=Y*rows; ri=y.astype(int); x=X*cols+(ri%2)*.5; ci=np.floor(x).astype(int)%cols
    tone=r.random((rows,cols)); t=tone[ri,ci]; ex=np.minimum(x%1,1-x%1)/cols*N; ey=np.minimum(y%1,1-y%1)/rows*N; wob=noise(12,1.6)*1.2; e=np.minimum(ex,ey)+wob; m=np.clip((e-3.2)/2.5,0,1)
    v=n01(noise(13,1.4)); b=mix(col('#4a2720'),col('#8a4a38'),np.clip(t*.75+v*.35,0,1))*(.75+.4*v)[...,None]; rgb=mix(col('#77726a')*np.ones_like(b)*(.75+.4*v)[...,None],b,m)
    save('brick',rgb,blur(m*3+noise(14,1.2)*.35*m,.8),.86+.1*v,1.0)
def siding():
    rows=8; y=(Y*rows)%1; h=y*2.4; g,p=grain(17); e=(y>.965)|(y<.012); v=n01(noise(18,2)); rgb=mix(col('#6f7a78'),col('#8b9692'),v)*(1-.12*g)[...,None]; rgb[e]*=.35; streak=n01(noise(19,2,1,.15)); rgb*=(.8+.3*streak)[...,None]
    save('siding',rgb,blur(h+g*.15,1),.6+.2*v,1.6)
def grass():
    h=sum(n01(noise(200+i,.9,.35+.9*(i%3),1.2-.35*(i%3))) for i in range(3))/3; v=n01(noise(210,2.4)); f=np.clip((h-.3)*2.2,0,1); save('grass',mix(mix(col('#1c2612'),col('#4d5f2a'),f),col('#6d6a3a')*np.ones((N,N,3)),np.clip(v-.55,0,1)*.8*f),blur(h*3.2,.8),np.full((N,N),.95),1.6)
def carpet():
    h=noise(220,.35); v=n01(noise(221,2.6)); save('carpet',mix(col('#5c4a44'),col('#8d7a6c'),n01(h))*(.8+.3*v)[...,None],blur(h*.8,.8),np.full((N,N),.97),1.2)
def concrete():
    v=n01(noise(230,2.2)); s=n01(noise(231,1.1)); cr=np.clip(1-np.abs(noise(232,2.6))*28,0,1)*(noise(233,2.4)>.5); st=np.clip(n01(noise(234,2.8))-.6,0,1)*2
    save('concrete',mix(col('#605e5a'),col('#8f8c85'),v*.6+s*.4)*(1-.6*cr)[...,None]*(1-.45*st)[...,None],blur(s*.6-cr*2,.7),np.clip(.85-.35*st,0,1),1)
def shingle():
    rows=8; y=Y*rows; ri=y.astype(int); x=X*6+(ri%2)*.5; ci=np.floor(x).astype(int)%6; t=np.random.default_rng(9).random((rows,6))[ri,ci]; g=n01(noise(240,.5)); e=np.minimum(x%1,1-x%1)<.02; rgb=mix(col('#26282b'),col('#4a4a48'),t*.6+g*.4); rgb[e]*=.3; rgb[(y%1)<.05]*=.35
    save('shingle',rgb,blur((y%1)*-3+g*.6-e*2.,.8),np.full((N,N),.93),1)
def pines():  # a second wallpaper: pine cones and moths, for the bedroom
    S=2; im=Image.new('L',(N*S,N*S),0); d=ImageDraw.Draw(im); c=N*S/4
    for i in range(4):
        for j in range(4):
            x=(i+.5)*c; y=(j+.5)*c
            if (i+j)%2==0:
                for k in range(7):
                    w=c*.13*np.sin((k+.8)/7.6*np.pi); yy=y-c*.2+k*c*.062
                    for a in np.linspace(-1,1,5): d.pieslice([x+a*w-c*.035,yy-c*.03,x+a*w+c*.035,yy+c*.045],20,160,fill=255)
                d.line([x,y-c*.2,x,y-c*.34],fill=255,width=6)
                for s in(-1,1):
                    for q in range(6): d.line([x,y-c*.24-q*c*.012,x+s*c*(.2-q*.012),y-c*.2-q*c*.035],fill=255,width=4)
            else:
                for s in(-1,1):
                    d.polygon([(x,y-c*.03),(x+s*c*.2,y-c*.14),(x+s*c*.17,y+c*.03),(x,y+c*.04)],fill=255); d.polygon([(x,y+c*.02),(x+s*c*.12,y+c*.06),(x+s*c*.07,y+c*.15),(x,y+c*.06)],fill=255); d.ellipse([x+s*c*.12-9,y-c*.06-9,x+s*c*.12+9,y-c*.06+9],fill=0); d.arc([x+min(0,s*c*.1),y-c*.16,x+max(0,s*c*.1),y],180 if s<0 else 270,270 if s<0 else 360,fill=255,width=4)
                d.ellipse([x-c*.018,y-c*.07,x+c*.018,y+c*.12],fill=255)
    m=np.asarray(im.resize((N,N),Image.LANCZOS))/255.; paper=noise(35,1.2,1,3); st=n01(noise(36,2.7)); rgb=mix(col('#4a2f33'),col('#a08068'),m*.55)*(.85+.25*st)[...,None]*(1+.03*paper)[...,None]
    save('pines',rgb,blur(m*.5+paper*.08,.8),np.clip(.74-.2*m,0,1),.9)
with ThreadPoolExecutor(4) as ex: list(ex.map(lambda f:f(),[brick,siding,grass,carpet,concrete,shingle,pines]))
