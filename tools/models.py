import sys; sys.path.insert(0,'.')
from lib import *
import lib, os
random.seed(4)
DEF.update(white=('ceramic',.4,(1,1,1),1,0,.2),carpaint=('ceramic',.8,(.12,.05,.05),1.2,0,.2),vanpaint=('ceramic',.8,(.62,.63,.6),1.6,0,.2),leaf=('grass',.5,(1,1.1,.8),1,0,2),bark=('walnut',.5,(1.4,1.3,1.2),1.8,0,2),
 screen=(None,1,(.01,.01,.013),.12,0,0),book1=('cordura',.3,(2.2,.6,.5),.8,0,.6),book2=('cordura',.3,(.7,1.1,1.9),.8,0,.6),book3=('linen',.3,(.75,.66,.45),.9,0,.6),tyre=(None,1,(.018,.018,.018),.85,0,0),chrome=('steel',.6,(1.3,1.3,1.3),.5,1,.4),
 sofa=('linen',.35,(.26,.34,.27),1,0,1.2),leather=('polymer',.4,(4.5,2.2,1.3),.75,0,1.2),bedding=('linen',.6,(.95,.97,1.05),1,0,.7),blanket=('cloth',.4,(1.6,.8,.7),1,0,1),cardboard=('pine',2,(.95,.82,.68),1.4,0,.3),hivis=('cordura',.3,(4.6,5.2,.7),.8,0,.6),work=('cordura',.25,(3.4,3.0,2.3),1,0,1),
 bin=('polymer',.4,(1.2,2.0,1.4),1,0,1),terracotta=('gyp',.4,(.62,.3,.18),1,0,.8),dial=('ceramic',.3,(.95,.93,.86),.9,0,.1),brickred=(None,1,(.45,.03,.03),.3,0,0),brickblue=(None,1,(.03,.1,.4),.3,0,0),brickyellow=(None,1,(.6,.4,.02),.3,0,0),olive=('cloth',.35,(1.05,1.0,.7),1,0,1))
EM.update(carlamp=((1,.9,.7),1),display=((.3,1,.5),2))
def quick(n):   # materials only need a name here; the game makes the real ones
    if n not in MATS: MATS[n]=bpy.data.materials.new(n)
    return MATS[n]
lib.mat=quick
bpy.ops.wm.read_factory_settings(use_empty=True)
RAT={}
def model(name,ratio=1): grp(name); RAT[name]=ratio; PAR[0]=None
def legs(w,d,h,m='walnut',t=.045,ins=.05):
    for sx in(-1,1):
        for sy in(-1,1): box((t,t,h),(sx*(w/2-ins),sy*(d/2-ins),h/2),m,bev=.005,seg=1)
def drawers(w,z0,z1,y,rows,cols,m,knob='brass',gap=.012):
    cw=w/cols; rh=(z1-z0)/rows
    for r in range(rows):
        for c in range(cols):
            x=-w/2+cw*(c+.5); z=z0+rh*(r+.5); box((cw-gap,.022,rh-gap),(x,y,z),m,bev=.006,seg=1); lathe([(0,0),(.007,0),(.007,.012),(.015,.018),(.012,.027),(0,.03)],(x,y-.01,z),knob,(90,0,0),10)
def goosecasserole(z,x=0,y=0,rot=0):
    PAR[0]=M.Translation((x,y,z))@Euler((0,0,R(rot))).to_matrix().to_4x4()
    box((.42,.30,.02),(0,0,.01),'pine',bev=.004,seg=1)
    def oval(prof,m): o=lathe(prof,(0,0,0),m,n=36); o.data.transform(M.Diagonal((1.35,1,1,1))); place(o,(0,0,.02),(0,0,0),PAR[0]); return o
    oval([(0,.004),(.105,.0),(.118,.012),(.130,.085),(.140,.088),(.141,.094),(.130,.096),(.122,.092),(.112,.02),(0,.014)],'bluecer')
    o=oval([(0,.09),(.05,.093),(.09,.088),(.115,.078),(.122,.07)],'crust')
    for s in(-1,1): tube([(s*.18,-.035,.1),(s*.228,-.03,.103),(s*.234,0,.103),(s*.228,.03,.103),(s*.18,.035,.1)],.009,'bluecer',n=6)
    PAR[0]=None
def plate(x,y,z,m='ceramic',s=1): lathe([(0,.003),(.07*s,.003),(.08*s,.003),(.13*s,.02),(.132*s,.0225),(.128*s,.0225),(.082*s,.008),(0,.007)],(x,y,z),m,n=28)
def cup(x,y,z,m='mint'): lathe([(0,0),(.026,0),(.034,.105),(.032,.105),(.0265,.008),(0,.007)],(x,y,z),m,n=18)
def cushion(c,s,m,vox=.02,disp=.006):
    a,b,h=s; r=h*.5; pr=[]
    for t in(-1,0,1): pr.append(((c[0]-a/2+r,c[1]+t*(b/2-r),c[2]),r,(c[0]+a/2-r,c[1]+t*(b/2-r),c[2]),r))
    for t in(-1,1): pr.append(((c[0]+t*(a/2-r),c[1]-b/2+r,c[2]),r,(c[0]+t*(a/2-r),c[1]+b/2-r,c[2]),r))
    for t in(-.33,.33): pr.append(((c[0]-a/2+r,c[1]+t*b,c[2]),r,(c[0]+a/2-r,c[1]+t*b,c[2]),r))
    return blob(pr,m,vox=vox,smooth=5,disp=disp,dscale=9,dec=.3)
def books(x0,x1,z,y,d):
    x=x0
    while x<x1-.05:
        w=random.uniform(.02,.05); h=random.uniform(.19,.27)
        if random.random()<.12: x+=random.uniform(.05,.15); continue
        box((w,d*random.uniform(.65,.85),h),(x+w/2,y,z+h/2),random.choice(['book1','book2','book3','mustard','black']),(0,random.uniform(-2,2),0),bev=.002,seg=1); x+=w+.002
# ---- kitchen
def counter(name,w,hob=False,sink=False):
    model(name); box((w,.56,.82),(0,.02,.47),'mint',bev=.004,seg=1); box((w,.5,.08),(0,.04,.04),'black',bev=0); n=max(1,round(w/.6)); cw=w/n
    for i in range(n):
        x=-w/2+cw*(i+.5); box((cw-.012,.022,.56),(x,-.27,.4),'mint',bev=.01,seg=2); box((cw-.012,.022,.17),(x,-.27,.78),'mint',bev=.01,seg=2); box((.16,.018,.014),(x,-.295,.78),'steel',bev=.005,seg=1); box((.014,.018,.16),(x+cw/2-.06,-.295,.6),'steel',bev=.005,seg=1)
    box((w,.62,.04),(0,0,.9),'walnut',bev=.006)
    if hob:
        box((.6,.5,.012),(-.5,0,.925),'screen',bev=.003,seg=1)
        for a in(-.65,-.35):
            for b in(-.12,.12): lathe([(.075,0),(.085,.004),(.07,.006),(.06,.002)],(a,b,.93),'gunmetal',n=24)
        lathe([(0,0),(.09,0),(.1,.02),(.1,.12),(.104,.122),(.096,.122),(.095,.02),(0,.01)],(-.35,.12,.935),'redenamel',n=28); box((.02,.16,.012),(-.35,-.05,1.04),'polymer',bev=.003,seg=1)
        box((.09,.09,.24),(.75,.18,1.04),'pine',bev=.01,seg=1)
        for i in range(4): box((.018,.03,.1),(.72+i*.02,.15+.02*(i%2),1.2),'black',(-14,0,0),bev=.003,seg=1)
        goosecasserole(.92,.3,.02,8)
    elif sink:
        box((.56,.42,.01),(0,0,.923),'chrome',bev=.003,seg=1); box((.48,.34,.02),(0,0,.926),'gunmetal',bev=.004,seg=1); tube([(0,.22,.92),(0,.22,1.16),(0,.17,1.22),(0,.08,1.2),(0,.06,1.13)],.011,'chrome',n=8); plate(-.45,0,.92); plate(-.45,0,.935)
    else:
        lathe([(0,0),(.08,0),(.09,.02),(.095,.12),(.06,.17),(.02,.185),(.018,.2),(0,.205)],(.3,.05,.92),'redenamel',n=24); cup(-.3,.1,.92); cup(-.4,.05,.92,'ceramic'); box((.3,.2,.2),(-.85,.1,1.02),'steel',bev=.03); 
counter('counter',2.4); counter('counter_hob',2.6,hob=True); counter('counter_sink',1.3,sink=True)
model('fridge')
for s in(-1,1): box((.05,.62,1.8),(s*.35,0,.98),'enamel',bev=.012)
box((.75,.62,.06),(0,0,1.87),'enamel',bev=.012); box((.75,.62,.1),(0,0,.09),'enamel',bev=.01,seg=1); box((.66,.03,1.7),(0,.29,.98),'enamel',bev=0); box((.5,.03,.05),(0,-.05,1.8),'fridgelight',bev=.004,seg=1); box((.6,.012,1.5),(0,.27,1.0),'fridgelight',bev=0)
for z in(.4,.75,1.1,1.45): box((.64,.5,.008),(0,.02,z),'chrome',bev=.002,seg=1)
for x,z,w,h,m in((-.2,.755,.1,.24,'ceramic'),(-.07,.755,.09,.2,'redenamel'),(.12,.755,.2,.12,'bluecer'),(-.12,1.105,.26,.1,'pine'),(.17,1.105,.12,.18,'mustard'),(-.1,.405,.3,.16,'ceramic'),(.16,.405,.16,.24,'mint'),(0,1.455,.34,.1,'ceramic')): box((w,.22,h),(x,-.05,z+h/2),m,bev=.012)
PAR[0]=M.Translation((.375,-.32,0))@Euler((0,0,R(84))).to_matrix().to_4x4(); box((.72,.06,1.8),(-.36,.03,.98),'enamel',bev=.018); PAR[0]=None
model('island'); box((2.0,.75,.86),(0,0,.45),'mint',bev=.006,seg=1); box((2.2,.95,.05),(0,0,.915),'walnut',bev=.01)
for s in(-1,1):
    for i in range(4): box((.46,.02,.66),(-.74+i*.493,s*.38,.46),'mint',bev=.01,seg=1)
lathe([(0,0),(.09,0),(.16,.07),(.17,.075),(.16,.08),(.09,.012),(0,.01)],(.5,.05,.94),'bluecer',n=36)
for i in range(5): lathe([(0,0),(.025,.006),(.038,.035),(.03,.065),(.006,.07),(0,.062)],(.5+.07*math.cos(i*1.26),.05+.07*math.sin(i*1.26),.965),'redenamel' if i%2 else 'mustard',n=14)
box((.4,.26,.02),(-.4,-.05,.95),'pine',(0,0,12),bev=.004,seg=1); box((.2,.035,.003),(-.36,-.05,.964),'steel',(0,0,30),bev=0); box((.12,.028,.02),(-.5,-.135,.968),'black',(0,0,30),bev=.005,seg=1)
model('stool'); lathe([(0,.62),(.17,.62),(.18,.64),(.18,.66),(.16,.68),(0,.68)],(0,0,0),'walnut',n=28); 
for i in range(4): a=i*1.571+.785; tube([(math.cos(a)*.1,math.sin(a)*.1,.63),(math.cos(a)*.17,math.sin(a)*.17,0)],.014,'gunmetal',n=6)
lathe([(.135,.24),(.143,.25),(.135,.26),(.128,.25),(.135,.24)],(0,0,0),'gunmetal',n=28)
model('bin'); lathe([(0,0),(.16,0),(.17,.02),(.17,.55),(.175,.555),(.175,.6),(.1,.645),(0,.65)],(0,0,0),'steel',n=32)
# ---- dining
TW,TD,TH=2.4,1.1,.76
model('table'); box((TW,TD,.034),(0,0,TH-.017),'walnut',bev=.01); 
for s in(-1,1): box((TW-.2,.02,.09),(0,s*(TD/2-.1),TH-.078),'walnut',bev=.003,seg=1); box((.02,TD-.2,.09),(s*(TW/2-.1),0,TH-.078),'walnut',bev=.003,seg=1)
for sx in(-1,1):
    for sy in(-1,1): lathe([(0,0),(.018,0),(.022,.03),(.02,.06),(.03,.2),(.036,.38),(.026,.47),(.038,.5),(.026,.53),(.036,.56),(.036,.73),(0,.73)],(sx*(TW/2-.12),sy*(TD/2-.12),0),'walnut',n=16)
box((.44,TD+.012,.004),(.0,0,TH+.002),'linen',bev=0)
for s in(-1,1): box((.44,.004,.24),(0,s*(TD/2+.006),TH-.12),'linen',(s*2,0,0),bev=0)
goosecasserole(TH+.004,0,-.02,4)
for x,y in((-.7,.32),(.62,.32),(-.6,-.32),(.88,-.3)): plate(x,y,TH); plate(x,y,TH+.01,'bluecer',.68); cup(x+.2,y*.6,TH); box((.012,.19,.003),(x-.17,y,TH+.003),'chrome',bev=0); box((.016,.2,.003),(x+.165,y,TH+.003),'chrome',bev=0)
for x in(-.3,.33): lathe([(0,0),(.05,0),(.052,.006),(.014,.02),(.012,.1),(.02,.11),(.022,.14),(0,.14)],(x,.1,TH),'brass',n=18); cyl(.0105,.15,(x,.1,TH+.2),'ceramic',n=10)
def chair(name):
    model(name); box((.44,.42,.03),(0,0,.45),'walnut',bev=.01); blob([((-.15,-.12,.475),.045,(.15,-.12,.475),.045,(1,1,.42)),((-.15,.12,.475),.045,(.15,.12,.475),.045,(1,1,.42)),((-.15,0,.478),.06,(.15,0,.478),.06,(1,1.4,.38))],'mustard',vox=.014,smooth=5,dec=.35)
    for sx in(-1,1): box((.036,.036,.45),(sx*.19,-.18,.225),'walnut',(2,0,0),seg=1); box((.036,.036,.97),(sx*.19,.19,.48),'walnut',(-5,0,0),bev=.006,seg=1); box((.02,.34,.022),(sx*.19,0,.2),'walnut',seg=1)
    for z in(.62,.75,.89): box((.36,.018,.06),(0,.19+(z-.5)*.09,z),'walnut',(-5,0,0),bev=.006)
chair('chair')
def gnome(loc,a,s=1):
    PAR[0]=M.Translation(loc)@Euler((0,0,R(a))).to_matrix().to_4x4()@M.Scale(s,4)
    lathe([(0,0),(.075,0),(.08,.012),(.07,.02),(0,.02)],(0,0,0),'gyp',n=20)
    for sx in(-1,1): blob([((sx*.03,-.02,.035),.022,(sx*.034,-.06,.032),.02),((sx*.03,0,.04),.024,(sx*.03,0,.09),.028)],'rubber',vox=.008,smooth=3,dec=.3)
    blob([((0,0,.1),.056,(0,0,.17),.05,(1,.88,1)),((-.055,-.005,.17),.02,(-.075,-.02,.12),.018),((.055,-.005,.17),.02,(.075,-.02,.12),.018),((-.075,-.02,.12),.018,(-.045,-.055,.115),.016),((.075,-.02,.12),.018,(.045,-.055,.115),.016)],'gnomeblue',vox=.008,smooth=3,dec=.3)
    lathe([(.054,-.008),(.058,-.008),(.058,.008),(.054,.008),(.054,-.008)],(0,0,.118),'rubber',n=20); box((.02,.006,.018),(0,-.052,.118),'brass',seg=1)
    blob([((0,-.004,.222),.04,(0,-.004,.224),.04),((0,-.046,.218),.011,(0,-.05,.217),.011),((-.04,0,.22),.01,(.04,0,.22),.01)],'skin',vox=.007,smooth=2,dec=.3)
    blob([((-.03,-.022,.21),.018,(-.016,-.045,.15),.02),((.03,-.022,.21),.018,(.016,-.045,.15),.02),((0,-.04,.19),.022,(0,-.052,.125),.007),((-.004,-.047,.204),.009,(-.026,-.046,.198),.006),((.004,-.047,.204),.009,(.026,-.046,.198),.006)],'ceramic',vox=.006,smooth=2,dec=.3)
    blob([((0,0,.248),.046,(0,.002,.29),.034),((0,.002,.29),.034,(.004,.012,.36),.012),((.004,.012,.36),.012,(.012,.03,.385),.006)],'gnomered',vox=.007,smooth=3,dec=.3)
    lathe([(0,0),(.0145,0),(.0155,.004),(.0155,.013),(.0125,.0145),(.0115,.009),(0,.008)],(.0165,-.036,.236),'gunmetal',(90,0,0),16); lathe([(0,.0),(.011,0),(.0,.005)],(.0165,-.0445,.236),'glassdark',(90,0,0),14); blob([((-.0165,-.041,.234),.0058,(-.0165,-.042,.234),.0058)],'rubber',vox=.003,smooth=1,dec=.3); PAR[0]=None
model('gnome'); gnome((0,0,0),0,1.25)
model('gnomecam'); gnome((0,0,0),0,1.0); lathe([(0,0),(.0035,0),(0,.003)],(.0165,-.049,.2475),'led',(90,0,0),8)
def dresser(name,w,h,d,rows,cols,top=None):
    model(name); box((w,d,.04),(0,0,h-.02),'walnut',bev=.01); box((w-.06,d-.04,h-.16),(0,.01,(h-.04+.12)/2),'walnut',bev=.004,seg=1); drawers(w-.1,.15,h-.05,-d/2+.025,rows,cols,'walnut')
    for sx in(-1,1):
        for sy in(-1,1): box((.05,.05,.13),(sx*(w/2-.07),sy*(d/2-.06),.065),'walnut',seg=1)
    if top=='vase': lathe([(0,0),(.05,0),(.07,.03),(.085,.1),(.06,.17),(.035,.2),(.045,.225),(.04,.225),(.03,.2),(.055,.165),(0,.02)],(.3,0,h),'bluecer',n=28); plate(-.35,0,h); gnome((-.02,0,h),10,.9)
    if top=='mirror': box((.7,.03,.8),(0,d/2-.03,h+.42),'walnut',bev=.01); box((.6,.012,.7),(0,d/2-.05,h+.42),'chrome',bev=.002,seg=1); cup(.45,0,h,'brass')
dresser('dresser',1.3,1.05,.45,3,2,'vase'); dresser('dresser_bed',1.3,1.0,.45,4,2,'mirror'); dresser('night',.45,.55,.42,2,1)
# ---- living
def sofa(name,w,h,d,m,seats):
    model(name,.5); box((w,d-.05,.18),(0,.0,.2),m,bev=.03); 
    for s in(-1,1): cushion((s*(w/2-.1),0,.42),(.2,d,.28) if False else (.22,d-.02,.24),m); box((.19,d-.06,.36),(s*(w/2-.1),0,.27),m,bev=.03)
    iw=w-.42; sw=iw/seats
    for i in range(seats): x=-iw/2+sw*(i+.5); cushion((x,-.06,.37),(sw-.01,d-.2,.17),m); cushion((x,d/2-.2,.64),(sw-.01,.24,.24),m); 
    for i in range(seats): x=-iw/2+sw*(i+.5); box((sw-.03,.17,.36),(x,d/2-.18,.6),m,(-10,0,0),bev=.07,seg=4)
    box((w-.02,.12,h-.12),(0,d/2-.07,(h-.12)/2+.08),m,bev=.04,seg=3)
    for sx in(-1,1):
        for sy in(-1,1): box((.05,.05,.1),(sx*(w/2-.1),sy*(d/2-.1),.05),'walnut',seg=1)
sofa('sofa',2.3,.86,.95,'sofa',3); cushion((-.7,-.02,.58),(.4,.14,.3),'mustard'); sofa('armchair',.95,.9,.9,'leather',1)
model('coffee'); box((1.3,.65,.035),(0,0,.4),'walnut',bev=.01); box((1.1,.5,.02),(0,0,.14),'walnut',seg=1); legs(1.3,.65,.39); box((.24,.17,.012),(.3,.05,.424),'book1',(0,0,14),bev=.002,seg=1); box((.22,.16,.018),(.3,.05,.44),'book3',(0,0,-6),bev=.002,seg=1); cup(-.3,-.1,.418,'ceramic'); box((.05,.16,.018),(-.1,.12,.427),'black',(0,0,30),bev=.005,seg=1)
model('tv'); box((2.0,.45,.36),(0,0,.25),'walnut',bev=.008,seg=1); drawers(1.9,.1,.42,-.23,1,4,'walnut'); box((2.02,.46,.03),(0,0,.45),'walnut',bev=.008); box((1.4,.04,.8),(0,.08,.95),'polymer',bev=.008,seg=1); box((1.36,.006,.76),(0,.057,.95),'screen',bev=0); box((.4,.22,.02),(0,.08,.475),'polymer',seg=1); box((.1,.05,.12),(0,.1,.53),'polymer',seg=1); gnome((.85,0,.465),-20,.8)
def shelf(name,w,h,d,m,what):
    model(name); 
    for s in(-1,1): box((.03,d,h),(s*(w/2-.015),0,h/2),m,bev=.003,seg=1)
    box((w,.015,h),(0,d/2-.01,h/2),m,bev=0); n=5
    for i in range(n+1): 
        z=.06+i*(h-.09)/n; box((w-.05,d-.01,.026),(0,0,z),m,bev=.003,seg=1)
        if i<n:
            if what=='books': books(-w/2+.05,w/2-.05,z+.013,0,d*.8)
            else:
                x=-w/2+.2
                while x<w/2-.15: 
                    s=random.uniform(.16,.3); hh=random.uniform(.14,.28); mm=random.choice(['cardboard','cardboard','redenamel','steel','bin','mustard'])
                    if random.random()<.35: lathe([(0,0),(.08,0),(.085,.01),(.085,.17),(.08,.18),(0,.18)],(x,0,z+.013),random.choice(['steel','redenamel','bluecer','enamel']),n=18)
                    else: box((s,d*.7,hh),(x,0,z+.013+hh/2),mm,(0,0,random.uniform(-6,6)),bev=.004,seg=1)
                    x+=s+random.uniform(.06,.16)
shelf('shelf',1.5,2.0,.36,'walnut','books'); shelf('shelf_junk',1.9,2.0,.42,'steel','junk')
model('lamp'); lathe([(0,0),(.14,0),(.15,.012),(.14,.025),(.02,.04),(.014,.06),(.014,1.25),(0,1.25)],(0,0,0),'brass',n=28); lathe([(.17,1.2),(.12,1.52),(.118,1.52),(.168,1.2)],(0,0,0),'linen',n=36); lathe([(0,1.26),(.03,1.3),(.025,1.36),(0,1.38)],(0,0,0),'bulb',n=14)
model('plant'); lathe([(0,0),(.14,0),(.18,.3),(.19,.32),(.17,.32),(.16,.28),(0,.28)],(0,0,0),'terracotta',n=28)
for i in range(16):
    a=i*2.4; L=random.uniform(.5,.95); t=random.uniform(.12,.2); bm=bmesh.new(); pr=[]
    for k in range(7):
        q=k/6; rr=t*2.2*q**1.5; z=.3+L*q*(1-.12*q); w=.045*math.sin(min(1,q*1.05+.05)*math.pi)+.004; c=V((math.cos(a)*rr,math.sin(a)*rr,z)); e=V((-math.sin(a),math.cos(a),0)); pr.append((bm.verts.new(c+e*w),bm.verts.new(c+V((0,0,-.012))),bm.verts.new(c-e*w)))
    for p,q in zip(pr,pr[1:]): bm.faces.new((p[0],p[1],q[1],q[0])); bm.faces.new((p[1],p[2],q[2],q[1]))
    me=bpy.data.meshes.new('l'); bm.to_mesh(me); bm.free(); o=mk(me,'leaf','l'); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.002; apply_mods(o)
model('console'); box((1.0,.32,.03),(0,0,.805),'walnut',bev=.008); box((.92,.27,.12),(0,0,.73),'walnut',seg=1); legs(1.0,.32,.79,t=.035,ins=.045); drawers(.88,.67,.79,-.14,1,2,'walnut'); lathe([(0,0),(.09,0),(.13,.05),(.135,.05),(.09,.008),(0,.006)],(-.2,0,.82),'brass',n=26); lathe([(0,0),(.04,0),(.055,.06),(.03,.14),(.02,.2),(.028,.21),(.018,.2),(0,.05)],(.25,.03,.82),'ceramic',n=22)
model('coats'); box((1.1,.03,.12),(0,.12,1.65),'walnut',seg=1)
for i in range(4):
    x=-.4+i*.27; tube([(x,.11,1.66),(x,.05,1.65),(x,.04,1.69)],.006,'brass',n=6)
    if i!=2: blob([((x,.04,1.6),.05,(x-.03,.03,1.3),.1,(1,.6,1)),((x-.03,.03,1.3),.1,(x-.02,.03,.85),.12,(1,.55,1)),((x+.06,.03,1.5),.05,(x+.09,.03,.98),.05)],['cloth','blanket','','olive'][i],vox=.02,smooth=4,disp=.012,dscale=10,dec=.5)
# ---- garage
def wheel(x,y,r,w):
    s=1 if x>0 else -1; lathe([(r*.62,-w/2),(r*.95,-w/2),(r,-w/2+.02),(r,w/2-.02),(r*.95,w/2),(r*.62,w/2)],(x,y,r),'tyre',(0,90,0),28); lathe([(0,w*.32),(r*.2,w*.34),(r*.3,w*.2),(r*.55,w*.24),(r*.64,w*.44),(r*.66,w*.2),(r*.62,-w*.3)],(x,y,r),'chrome',(0,90*s,0),20)
def shell(prof,wids,m,name='shell'):   # car body: side outline swept between two sides, pulled in towards the top
    pass
def loft(sections,m,sub=1,ang=60):
    bm=bmesh.new(); rs=[[bm.verts.new(p) for p in s] for s in sections]
    for a,b in zip(rs,rs[1:]):
        for i in range(len(a)): bm.faces.new((a[i],a[(i+1)%len(a)],b[(i+1)%len(a)],b[i]))
    bm.faces.new(rs[0][::-1]); bm.faces.new(rs[-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('loft'); bm.to_mesh(me); bm.free(); o=mk(me,m,'loft')
    if sub: s=o.modifiers.new('s','SUBSURF'); s.levels=sub+1; apply_mods(o)
    flat_keep(o,ang); return place(o,parent=PAR[0])
def sec(y,w,z0,z1,t=.86): # rounded box section
    return [(-w/2*t,y,z0),(-w/2,y,z0+.1),(-w/2,y,(z0+z1)/2),(-w/2*t,y,z1),(w/2*t,y,z1),(w/2,y,(z0+z1)/2),(w/2,y,z0+.1),(w/2*t,y,z0)]
def car():
    model('car'); W=1.72
    loft([sec(-2.08,W*.86,.34,.62),sec(-2.02,W*.96,.26,.74),sec(-1.4,W,.22,.86),sec(-.8,W,.22,.92),sec(.6,W,.22,.93),sec(1.5,W,.22,.92),sec(2.02,W*.96,.28,.86),sec(2.08,W*.88,.38,.72)],'carpaint')
    loft([sec(-.95,W*.9,.85,.9,.9),sec(-.35,W*.86,.85,1.34,.8),sec(.1,W*.86,.85,1.42,.8),sec(.8,W*.86,.85,1.4,.8),sec(1.45,W*.84,.85,1.22,.8),sec(1.9,W*.88,.85,.9,.9)],'screen'); loft([sec(-.3,W*.72,1.33,1.38,.95),sec(.1,W*.74,1.38,1.43,.95),sec(.8,W*.74,1.36,1.41,.95),sec(1.25,W*.7,1.26,1.31,.95)],'carpaint')
    for s in(-1,1):
        for a,b in(((s*.76,-.92,.9),(s*.62,-.3,1.37)),((s*.8,.3,.9),(s*.655,.3,1.4)),((s*.76,1.85,.9),(s*.6,1.25,1.3))): tube([a,tuple((p+q)/2+(0 if i<2 else .02) for i,(p,q) in enumerate(zip(a,b))),b],.03,'carpaint',n=8)
        for y in(-1.32,1.3): wheel(s*.76,y,.31,.2)
        lathe([(0,0),(.09,0),(.1,-.03),(0,-.03)],(s*.6,-2.06,.62),'chrome',(90,0,0),20); lathe([(0,.004),(.08,.0)],(s*.6,-2.07,.62),'white',(90,0,0),18); box((.22,.03,.1),(s*.62,2.07,.68),'brickred',bev=.01,seg=1); box((.05,.12,.09),(s*.93,-.62,.95),'carpaint',bev=.02)
        box((.12,.016,.02),(s*.865,.1,.78),'chrome',(0,0,90),bev=.004,seg=1)
    box((1.6,.1,.12),(0,-2.06,.36),'chrome',bev=.03); box((1.6,.1,.12),(0,2.06,.38),'chrome',bev=.03); box((.9,.04,.12),(0,-2.07,.6),'black',bev=.01,seg=1); box((.5,.01,.11),(0,2.12,.42),'ceramic',seg=1)
car()
model('box'); box((.8,.6,.7),(0,0,.35),'cardboard',bev=.006,seg=1); box((.06,.605,.002),(0,0,.702),'tape',bev=0); box((.06,.002,.2),(0,-.302,.6),'tape',bev=0)
model('bench'); box((.9,.6,.05),(0,0,.925),'pine',bev=.005,seg=1); legs(.9,.6,.9,'pine',.07); box((.8,.5,.03),(0,0,.3),'pine',seg=1); box((.34,.18,.16),(-.15,.05,1.03),'redenamel',bev=.01); tube([(-.27,.05,1.1),(-.15,.05,1.17),(-.03,.05,1.1)],.008,'steel',n=6); box((.03,.24,.02),(.2,-.05,.96),'steel',(0,0,25),seg=1); box((.3,.3,.25),(0,0,.45),'cardboard',seg=1)
# ---- bath and laundry
model('bath'); 
bm=bmesh.new(); rings=[]
for w,d,z in((1.66,.66,0),(1.7,.7,.04),(1.72,.72,.52),(1.75,.75,.55),(1.75,.75,.58),(1.6,.6,.58),(1.5,.5,.5),(1.35,.4,.16),(1.1,.28,.12)):
    rr=[]
    for i in range(48): a=i/48*6.2832; ca,sa=math.cos(a),math.sin(a); e=.32; rr.append(bm.verts.new((w/2*math.copysign(abs(ca)**e,ca),d/2*math.copysign(abs(sa)**e,sa),z)))
    rings.append(rr)
for a,b in zip(rings,rings[1:]):
    for i in range(48): bm.faces.new((a[i],a[(i+1)%48],b[(i+1)%48],b[i]))
bm.faces.new(rings[-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); flat_keep(mk(me,'white','b'),50)
tube([(.7,.0,.58),(.7,0,.72),(.62,0,.76),(.56,0,.7)],.014,'chrome',n=8)
for s in(-1,1): lathe([(0,0),(.012,0),(.012,.05),(.03,.055),(.03,.075),(0,.08)],(.72,s*.12,.58),'chrome',n=12)
blob([((-.2,-.02,.6),.05,(-.12,-.02,.6),.045),((-.09,-.02,.66),.03,(-.09,-.02,.665),.03),((-.06,-.02,.655),.012,(-.045,-.02,.65),.01)],'mustard',vox=.008,smooth=2)
model('toilet'); lathe([(0,0),(.12,0),(.11,.05),(.09,.2),(.16,.34),(.19,.4),(.185,.42),(0,.42)],(0,-.06,0),'white',n=32); lathe([(0,.425),(.19,.425),(.2,.44),(.19,.455),(0,.46)],(0,-.07,0),'white',n=32); box((.38,.17,.36),(0,.2,.6),'white',bev=.025,seg=3); box((.4,.19,.03),(0,.2,.785),'white',bev=.01); cyl(.02,.01,(0,.2,.805),'chrome',n=14)
model('basin'); box((.6,.4,.7),(0,.01,.4),'white',bev=.006,seg=1); drawers(.58,.08,.72,-.2,1,2,'white','chrome'); box((.7,.45,.09),(0,0,.81),'white',bev=.025,seg=3); lathe([(0,0),(.12,.0),(.17,.012),(.18,.012)],(0,-.03,.847),'chrome',n=28); tube([(0,.16,.85),(0,.16,.98),(0,.1,1.0),(0,.06,.96)],.012,'chrome',n=8); box((.6,.02,.75),(0,.21,1.5),'chrome',bev=.004,seg=1)
model('washer'); box((.62,.6,.86),(0,.01,.44),'enamel',bev=.015); lathe([(0,.0),(.13,.0),(.15,.01),(.2,.012),(.205,.03),(.19,.04),(.15,.035),(.12,.02),(0,.03)],(0,-.29,.42),'chrome',(90,0,0),32); lathe([(0,.035),(.14,.03)],(0,-.29,.42),'screen',(90,0,0),24); box((.58,.012,.1),(0,-.295,.78),'white',bev=.004,seg=1); cyl(.03,.03,(.2,-.31,.78),'chrome',(90,0,0),n=20); box((.12,.01,.035),(0,-.303,.78),'display',bev=0)
model('basket'); lathe([(0,0),(.17,0),(.22,.38),(.235,.385),(.235,.4),(.21,.4),(.17,.03),(0,.03)],(0,0,0),'pine',n=24); blob([((-.08,0,.36),.1,(.08,.03,.38),.1),((0,-.07,.42),.08,(.05,.05,.46),.07)],'gingham',vox=.02,smooth=3,disp=.02,dscale=12,dec=.6)
# ---- bedroom and study
model('bed',.6); box((1.7,.08,.62 if False else 1.05),(0,1.01,.525),'walnut',bev=.02); box((1.66,2.0,.2),(0,0,.24),'walnut',bev=.01,seg=1); box((1.6,1.94,.22),(0,-.02,.42),'bedding',bev=.07,seg=4); 
for s in(-1,1): cushion((s*.4,.72,.6),(.66,.4,.16),'bedding')
bm=bmesh.new(); g=[]
for i in range(41):
    row=[]
    for j in range(41):
        u=(i/40-.5)*2.02; v=j/40*1.62-1.09; hx=max(0,abs(u)-.83); x=math.copysign(min(abs(u),.83+hx*.12),u); z=.55-hx+.018*mn.noise(V((u*4,v*4,0)))+.012*mn.noise(V((u*11,v*9,3))); hy=max(0,-(v+.99)); z-=hy*1.2; row.append(bm.verts.new((x*1.01,max(v,-1.0),z+.005)))
    g.append(row)
for a,b in zip(g,g[1:]):
    for j in range(40): bm.faces.new((a[j],a[j+1],b[j+1],b[j]))
bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('q'); bm.to_mesh(me); bm.free(); o=mk(me,'blanket','q'); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.03; s.offset=0; apply_mods(o)
model('wardrobe'); box((1.8,.56,2.0),(0,.01,1.06),'walnut',bev=.008,seg=1); box((1.86,.6,.05),(0,0,2.08),'walnut',bev=.015); box((1.8,.54,.08),(0,0,.04),'walnut',seg=1)
for i in range(3): x=-.59+i*.59; box((.57,.022,1.86),(x,-.28,1.07),'walnut',bev=.006,seg=1); box((.42,.012,.8),(x,-.293,1.5),'walnut',bev=.006,seg=1); box((.42,.012,.7),(x,-.293,.58),'walnut',bev=.006,seg=1); lathe([(0,0),(.008,0),(.018,.018),(.012,.03),(0,.03)],(x+.24*(1 if i!=2 else -1),-.293,1.05),'brass',(90,0,0),12)
model('ottoman'); cushion((0,0,.33),(.8,.5,.2),'leather'); box((.74,.44,.22),(0,0,.2),'leather',bev=.03); legs(.74,.44,.1)
model('desk'); box((1.6,.75,.04),(0,0,.74),'walnut',bev=.01); 
for s in(-1,1): box((.42,.66,.66),(s*.56,.02,.39),'walnut',seg=1); drawers2=[box((.38,.02,.19),(s*.56,-.32,.17+i*.21),'walnut',bev=.006,seg=1) for i in range(3)]
box((.62,.04,.36),(0,.18,1.06),'polymer',bev=.008,seg=1); box((.58,.006,.32),(0,.158,1.06),'display' if False else 'screen',bev=0); box((.2,.16,.015),(0,.18,.768),'polymer',seg=1); box((.05,.03,.14),(0,.2,.83),'polymer',seg=1); box((.42,.14,.02),(0,-.1,.77),'polymer',bev=.005,seg=1); box((.3,.21,.01),(-.5,-.05,.766),'ceramic',(0,0,8),bev=0); lathe([(0,0),(.08,0),(.085,.012),(.01,.03),(.008,.3),(0,.3)],(.6,.15,.76),'brass',n=20); lathe([(.09,.27),(.1,.28),(.06,.37),(.02,.39),(.055,.36),(.09,.27)],(.6,.1,.76),'mint',n=24)
model('officechair'); cushion((0,-.02,.48),(.5,.48,.12),'leather'); box((.44,.09,.52),(0,.2,.79),'leather',(-8,0,0),bev=.04,seg=4); cyl(.025,.34,(0,0,.27),'chrome',n=14)
for i in range(5): a=i*1.2566; tube([(0,0,.11),(math.cos(a)*.15,math.sin(a)*.15,.09),(math.cos(a)*.24,math.sin(a)*.24,.06)],.018,'polymer',n=6); lathe([(0,-.02),(.028,-.02),(.028,.02),(0,.02)],(math.cos(a)*.24,math.sin(a)*.24,.028),'rubber',(90,0,0),10)
for s in(-1,1): tube([(s*.24,.05,.46),(s*.28,.05,.62),(s*.28,-.12,.66)],.016,'polymer',n=6)
# ---- outside
model('van'); W=2.0
loft([sec(-2.42,W*.9,.4,.8),sec(-2.36,W*.97,.3,1.0),sec(-1.75,W,.28,1.12),sec(-1.15,W*.99,.28,1.95),sec(-.9,W*.99,.28,2.08),sec(1.5,W*.99,.28,2.1),sec(2.36,W*.98,.3,2.08),sec(2.42,W*.95,.36,2.0)],'vanpaint',1); 
box((1.55,.02,.66),(0,-1.5,1.5),'screen',(-37,0,0),bev=.004,seg=1)
for s in(-1,1):
    box((.02,.8,.5),(s*.985,-.95,1.45),'screen',bev=.01,seg=1); box((.012,2.4,.34),(s*1.0,.9,1.35),'redenamel',bev=0); box((.004,.01,1.5),(s*1.002,-.35,1.1),'black',bev=0); box((.02,.16,.025),(s*1.0,-.6,1.05),'black',bev=.004,seg=1)
    for y in(-1.55,1.5): wheel(s*.88,y,.36,.24)
    lathe([(0,0),(.1,0),(.11,-.03),(0,-.03)],(s*.74,-2.42,.72),'white',(90,0,0),20); box((.12,.03,.3),(s*.86,2.42,1.0),'brickred',bev=.01,seg=1); box((.06,.1,.24),(s*1.1,-1.35,1.35),'black',bev=.02)
box((1.9,.12,.2),(0,-2.44,.42),'black',bev=.03); box((1.9,.12,.18),(0,2.44,.42),'black',bev=.03); box((1.0,.03,.2),(0,-2.44,.74),'black',seg=1)
for y in(-.5,.6,1.7): box((1.5,.05,.05),(0,y,2.14),'gunmetal',seg=1)
box((.3,2.6,.06),(.3,.6,2.2),'steel',bev=.01,seg=1)
def foliage(parts,vox,dec,amp=.08,sc=5): 
    o=blob(parts,'leaf',vox=vox,smooth=1,disp=amp,dscale=sc,dec=dec); me=o.data
    for v in me.vertices: v.co+=V((random.gauss(0,.022),random.gauss(0,.022),random.gauss(0,.022)))
    return o
def leaves(pts,n,s): # loose leaves so the outline isn't smooth
    bm=bmesh.new()
    for i in range(n):
        c,nn=random.choice(pts); c=c+nn*random.uniform(-.02,.07); a=V((random.gauss(0,1),random.gauss(0,1),random.gauss(0,1))).normalized(); b=a.cross(nn).normalized() if a.cross(nn).length>.01 else V((1,0,0)); d=(nn*.6+a*.7).normalized(); k=s*random.uniform(.6,1.3)
        q=[bm.verts.new(c-b*k*.45),bm.verts.new(c+d*k*.55-b*k*.3),bm.verts.new(c+d*k*1.2),bm.verts.new(c+d*k*.55+b*k*.3)] ; bm.faces.new(q)
    me=bpy.data.meshes.new('lv'); bm.to_mesh(me); bm.free(); mk(me,'leaf','lv')
def hedge(name,w,d,h):
    model(name); pr=[]; k=int(w/.5)
    for i in range(k+1): 
        x=-w/2+d*.45+(w-d*.9)*i/k; pr+=[((x,-d*.12,.3),d*.42,(x,-d*.12,h-d*.42),d*.4),((x,d*.12,.3),d*.42,(x,d*.12,h-d*.42),d*.4)]
    o=foliage(pr,.07,.7); leaves([(v.co.copy(),v.normal.copy()) for v in o.data.vertices if v.co.z>.05],2600,.07)
hedge('hedge',4.6,.8,1.15)
model('tree'); tube([(0,0,0),(.05,.02,1.2),(-.05,.05,2.4),(.05,0,3.6)],.15,'bark',n=10)
br=[(.9,.3,3.1),(-.8,.6,3.4),(-.3,-.9,3.2),(.5,-.6,3.9),(0,.4,4.5)]
for b in br: tube([(0,.03,2.2),(b[0]*.5,b[1]*.5,2.7),b],.05,'bark',n=6)
o=foliage([(b,.85+random.uniform(-.1,.2),(b[0]*.7,b[1]*.7,b[2]+.4),.7) for b in br],.16,.8,.25,2); leaves([(v.co.copy(),v.normal.copy()) for v in o.data.vertices],4200,.14)
model('shed'); 
for s in(-1,1): box((.06,2.2,1.8),(s*1.27,0,.95),'pine',bev=0); 
box((2.6,.06,1.8),(0,1.07,.95),'pineold',bev=0)
for i in range(13): 
    x=-1.2+i*.2
    if abs(x)>.45: box((.19,.04,1.85),(x,-1.07,.95),'pineold',bev=.004,seg=1)
box((.9,.04,1.8),(0,-1.08,.95),'pine',bev=.004,seg=1); box((.9,.03,.1),(0,-1.11,.4),'pineold',seg=1); box((.9,.03,.1),(0,-1.11,1.5),'pineold',seg=1); box((.05,.05,.07),(.36,-1.13,1.0),'brass',bev=.008)
for s in(-1,1): box((1.5,2.4,.05),(s*.68,0,2.03),'black',(0,s*17,0),bev=0)
def wheelie(x,y): box((.5,.55,.85),(x,y,.5),'bin',bev=.03,taper=None); box((.56,.66,.06),(x,y-.02,.96),'bin',bev=.02); cyl(.09,.05,(x-.24,y+.27,.09),'rubber',(0,90,0),n=16); cyl(.09,.05,(x+.24,y+.27,.09),'rubber',(0,90,0),n=16)
model('bins'); PAR[0]=Euler((0,0,R(90))).to_matrix().to_4x4()@M.Identity(4); wheelie(-.4,0); wheelie(.35,.02); PAR[0]=None
model('wheelie'); wheelie(0,0)
model('grill'); lathe([(0,0),(.2,.02),(.3,.15),(.31,.2),(.3,.2),(.2,.04),(0,.03)],(0,0,.62),'redenamel',n=32); lathe([(.31,.0),(.29,.12),(.18,.2),(0,.23)],(0,0,.825),'redenamel',n=32); tube([(-.05,0,1.05),(-.05,0,1.09),(.05,0,1.09),(.05,0,1.05)],.008,'pine',n=6); 
for i in range(3): a=i*2.094; tube([(math.cos(a)*.15,math.sin(a)*.12,.65),(math.cos(a)*.36,math.sin(a)*.24,.0)],.013,'steel',n=6)
model('planter'); box((1.2,.5,.42),(0,0,.21),'pineold',bev=.01,seg=1); 
o=foliage([((-.4,0,.45),.17,(.4,0,.45),.17)],.05,.7,.05); leaves([(v.co.copy(),v.normal.copy()) for v in o.data.vertices],500,.05)
# ---- things with a job
model('pendant'); lathe([(.035,.21),(.05,.2),(.09,.17),(.2,.06),(.235,0),(.232,0),(.197,.058),(.087,.167),(.045,.195),(.03,.2)],(0,0,0),'mint',n=40); lathe([(.035,.21),(.02,.25),(.012,.27),(0,.27)],(0,0,0),'brass',n=20); lathe([(0,.0),(.02,.008),(.034,.035),(.03,.07),(.014,.1),(0,.1)],(0,0,.045),'bulb',n=18); tube([(0,0,.26),(.004,0,.4),(0,0,.62)],.004,'rubber',n=6); lathe([(0,0),(.05,0),(.055,.02),(0,.025)],(0,0,.6),'brass',n=20)
model('tube'); box((1.2,.09,.05),(0,0,-.025),'enamel',bev=.01,seg=1); box((1.14,.035,.03),(0,0,-.06),'tube',bev=.01,seg=1)
model('dome'); lathe([(0,-.09),(.1,-.075),(.15,-.03),(.155,0)],(0,0,0),'domeglass',n=32); lathe([(.155,-.02),(.17,-.02),(.17,0)],(0,0,0),'brass',n=32)
model('thermostat'); box((.16,.03,.2),(0,-.015,0),'dial',bev=.012,seg=3); lathe([(0,0),(.055,0),(.058,.006),(.052,.022),(.046,.025),(0,.025)],(0,-.03,.02),'brass',(90,0,0),36); lathe([(0,.0),(.042,.0),(0,.002)],(0,-.056,.02),'dial',(90,0,0),32); box((.004,.003,.034),(0,-.059,.034),'brickred',bev=0); box((.07,.004,.016),(0,-.031,-.066),'display',bev=0)
model('charge'); box((.34,.03,.5),(0,-.02,0),'polymer',bev=.012); box((.3,.02,.46),(0,-.04,0),'tape',bev=.01,seg=1); 
for z in(-.16,0,.16): box((.36,.012,.04),(0,-.052,z),'black',bev=.004,seg=1)
box((.1,.03,.07),(0,-.065,.08),'gunmetal',bev=.008); box((.02,.01,.02),(.02,-.083,.09),'led',bev=0); tube([(-.03,-.075,.06),(-.1,-.09,0),(-.05,-.07,-.12)],.004,'brickred',n=5); tube([(.03,-.075,.06),(.11,-.09,-.02),(.05,-.07,-.12)],.004,'brickblue',n=5); lathe([(.02,0),(.045,.005),(.05,.02),(.04,.03),(.02,.03),(.015,.01),(.02,0)],(0,-.055,-.13),'brass',(90,0,0),24)
model('horn'); lathe([(0,0),(.032,0),(.034,.006),(.034,.11),(.026,.125),(.012,.13),(0,.13)],(0,0,0),'brickred',n=24); lathe([(.034,.04),(.0346,.04),(.0346,.08),(.034,.08)],(0,0,0),'ceramic',n=24); tube([(0,0,.13),(0,0,.15),(.02,0,.155)],.008,'polymer',n=8); lathe([(.008,0),(.014,.05),(.04,.09),(.042,.09),(.02,.05),(0,.03)],(.02,0,.155),'brickred',(0,90,0),24)
model('tin'); box((.2,.13,.09),(0,0,.045),'enamel',bev=.02,seg=3); box((.05,.132,.016),(0,0,.045),'brickred',bev=0); box((.07,.09,.002),(0,0,.0905),'enamel',bev=0); box((.07,.02,.003),(0,0,.0915),'brickred',bev=0); box((.02,.07,.003),(0,0,.0916),'brickred',bev=0)
model('bricks')
for i in range(17):
    a=random.uniform(0,6.28); rr=random.uniform(.05,.55); m=['brickred','brickblue','brickyellow'][i%3]; PAR[0]=M.Translation((rr*math.cos(a),rr*math.sin(a),.012))@Euler((0 if i%4 else R(90),0,random.uniform(0,6))).to_matrix().to_4x4(); box((.032*(1+i%2),.016,.011),(0,0,0),m,bev=.0008,seg=1)
    for k in range(4 if i%2 else 2): cyl(.0025*1.6,.003,((k-(1.5 if i%2 else .5))*.014,0,.007),m,n=8)
PAR[0]=None
model('panel') # steel trays, two metres of them, 2.7 high; seen from -y, wall at y=0
for x in(-.99,-.34,.34,.99): box((.04,.03,2.68),(x,-.02,1.35),'bluesteel',bev=.003,seg=1)
for z in(.05,.7,1.36,2.02,2.66): box((2.0,.02,.045),(0,-.04,z),'bluesteel',bev=.003,seg=1)
def tray(x,z,w,h,a,m):
    bm=bmesh.new()
    def ring(ins,y,r=.03):
        pts=[]
        for cx,cz,a0 in((w/2-ins-r,h/2-ins-r,0),(-w/2+ins+r,h/2-ins-r,90),(-w/2+ins+r,-h/2+ins+r,180),(w/2-ins-r,-h/2+ins+r,270)):
            for k in range(4): q=R(a0+k*30); pts.append(bm.verts.new((cx+r*math.cos(q),y,cz+r*math.sin(q))))
        return pts
    rs=[ring(0,-.004),ring(.002,-.009),ring(.014,-.009),ring(.026,.012),ring(.04,.013)]
    for p,q in zip(rs,rs[1:]):
        for i in range(16): bm.faces.new((p[i],p[(i+1)%16],q[(i+1)%16],q[i]))
    bm.faces.new(rs[-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('t'); bm.to_mesh(me); bm.free(); o=mk(me,m,'tray'); flat_keep(o,40); place(o,(x,-.056,z),(0,a,0)); m4=o.matrix_world.copy()
    for a1 in(-1,1):
        for b1 in(-1,1): lathe([(0,0),(.011,0),(.011,.002),(.0085,.003),(.0085,.008),(0,.009)],m4@V((a1*(w/2-.035),-.008,b1*(h/2-.035))),'steel',(90,0,random.uniform(0,60)),6,ang=20)
for r in range(4):
    for c in range(3): tray(-.665+c*.665,.375+r*.655,.65,.64,random.uniform(-1.2,1.2),('steel','bluesteel','steel','gunmetal')[(r*3+c*2)%4])
def curtain(name,s):
    model(name); bm=bmesh.new(); cols=44; rows=12; g=[]
    for j in range(rows+1):
        t=j/rows; row=[]
        for i in range(cols+1): u=i/cols; pull=1-.38*math.sin(min(1,t*1.35)*math.pi)*.8; row.append(bm.verts.new((s*(.52*u)*pull,-.05-.034*math.sin(u*math.pi*13+math.sin(t*3)*.6)*(1-.25*t),2.3-t*2.12)))
        g.append(row)
    for a,b in zip(g,g[1:]):
        for i in range(cols): bm.faces.new((a[i],a[i+1],b[i+1],b[i]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('c'); bm.to_mesh(me); bm.free(); o=mk(me,'curtain','c'); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.004; apply_mods(o)
curtain('curtain_l',1); curtain('curtain_r',-1)
model('fluff',.5); blob([((-.05,0,-.05),.07,(.03,.01,.05),.075),((.04,-.02,-.02),.06,(.05,.02,.06),.05)],'insul',vox=.014,smooth=3,disp=.022,dscale=14,dec=.35)
model('chunk'); bm=bmesh.new(); q=[bm.verts.new((r*math.cos(a),r*math.sin(a),0)) for r,a in((.05,0),(.04,.9),(.055,1.7),(.035,2.7),(.05,3.6),(.045,4.4),(.055,5.4))]; f=bm.faces.new(q); ex=bmesh.ops.extrude_face_region(bm,geom=[f]); bmesh.ops.translate(bm,verts=[v for v in ex['geom'] if isinstance(v,bmesh.types.BMVert)],vec=(0,0,.013)); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('ch'); bm.to_mesh(me); bm.free(); mk(me,'gyp','ch',smooth=False)
model('splinter')
for i in range(7): box((random.uniform(.004,.012),random.uniform(.006,.02),random.uniform(.06,.2)),(-.02+i*.0065,random.uniform(-.02,.02),.06),'pine',(random.uniform(-7,7),random.uniform(-7,7),0),bev=0,jit=.002)
# ---- people. Everything faces -y. Vertex groups say which bone moves what.
SK={}
def bones(o,f):
    vs=o.matrix_world; gs={}
    for v in o.data.vertices:
        for b,w in f(vs@v.co).items():
            if w<=.001: continue
            if b not in gs: gs[b]=o.vertex_groups.get(b) or o.vertex_groups.new(name=b)
            gs[b].add([v.index],w,'REPLACE')
    return o
def all_to(b): return lambda p:{b:1}
def st(a,b,x): t=max(0,min(1,(x-a)/(b-a))); return t*t*(3-2*t)
def trousers(p):
    s='L' if p.x>0 else 'R'; hip=1-st(.80,.95,p.z); 
    if abs(p.x)<.03 and p.z>.7: hip*=.5+abs(p.x)/.06
    shin=1-st(.44,.6,p.z); return {'pelvis':1-hip,'thigh'+s:hip*(1-shin),'shin'+s:hip*shin}
def upper(p): return {'pelvis':1-st(.95,1.14,p.z),'spine':st(.95,1.14,p.z)}
def person(name,kit):
    model(name,.42); PAR[0]=None; B=M()
    J,T,V_,G,CU=kit['jacket'],kit['trousers'],kit['vest'],kit['glove'],kit['cuff']; first=len(OBJ.get(name,[]))
    def reg(f): 
        L=OBJ[name]
        for o in L:
            if not o.get('done'): bones(o,f); o['done']=1
    blob([((-.09,.02,.93),.125,(.09,.02,.93),.125),((-.1,.0,.9),.11,(-.13,-.03,.52),.082),((-.13,-.03,.52),.08,(-.14,.03,.13),.068),((.1,.0,.9),.11,(.13,-.03,.52),.082),((.13,-.03,.52),.08,(.14,.03,.13),.068)],T,vox=.017,smooth=6,disp=.014,dscale=8,dec=.3)
    for s in(-1,1):
        x,y=s*.14,.03; blob([((x,y+.02,.13),.062,(x,y+.02,.05),.06),((x,y,.05),.055,(x+s*.01,y-.15,.045),.048,(1,1,.9))],kit.get('boot','rubber'),vox=.014,smooth=4,dec=.6); blob([((s*.13,-.1,.47),.05,(s*.13,-.1,.57),.05,(1.1,.5,1))],'polymer',vox=.014,smooth=3,dec=.6)
        if kit.get('pocket'): box((.05,.13,.17),(s*.205,.0,.68),T,(0,s*3,0),bev=.012)
    reg(trousers)
    Rs,Re,Rh=(-.215,.0,1.44),(-.33,-.13,1.2),(-.115,-.31,1.30); Ls,Le,Lh=(.215,-.03,1.44),(.27,-.31,1.24),(-.02,-.56,1.335)
    blob([((0,.02,1.0),.15,(0,0,1.36),.165,(1.12,.78,1)),((-.16,.0,1.45),.095,(.16,.0,1.45),.095),((0,.0,1.45),.09,(0,-.01,1.56),.07),(Rs,.088,Re,.066),(Re,.066,Rh,.048)],J,vox=.016,smooth=5,disp=.0125,dscale=11,dec=.32); reg(upper)
    blob([(Ls,.088,Le,.066),(Le,.066,Lh,.048)],J,vox=.016,smooth=5,disp=.012,dscale=11,dec=.4); reg(all_to('armL'))
    blob([((-.09,-.135,1.2),.06,(-.09,-.135,1.40),.055,(1,.5,1)),((.09,-.135,1.2),.06,(.09,-.135,1.40),.055,(1,.5,1)),((0,-.14,1.14),.07,(0,-.14,1.4),.06,(1.4,.45,1)),((-.09,.13,1.18),.07,(-.09,.13,1.42),.06,(1,.5,1)),((.09,.13,1.18),.07,(.09,.13,1.42),.06,(1,.5,1)),((-.1,-.09,1.46),.03,(-.1,.09,1.48),.03,(1.2,1,.6)),((.1,-.09,1.46),.03,(.1,.09,1.48),.03,(1.2,1,.6)),((-.15,0,1.18),.055,(.15,0,1.18),.055,(1,2.6,.9))],V_,vox=.014,smooth=3,dec=.45)
    for x in(-.105,-.035,.035,.105): box((.062,.034,.13),(x,-.196,1.16),V_,(4,0,0),bev=.008); box((.064,.04,.045),(x,-.2,1.215),'black',(6,0,0),bev=.008)
    box((.115,.03,.09),(.075,-.178,1.345),'black',(8,0,0),bev=.008); box((.11,.012,.032),(-.075,-.176,1.39),'tape',(8,0,4),bev=.003,seg=1); box((.05,.032,.12),(-.14,-.15,1.36),'polymer',(6,0,8),bev=.007); tube([(-.15,-.155,1.42),(-.155,-.15,1.52),(-.16,-.13,1.6)],.0045,'rubber',n=5)
    if kit.get('band'): 
        for z in(1.25,1.37): box((.3,.012,.03),(0,.178,z),'tape',bev=0)
        box((.24,.02,.12),(0,.172,1.31),kit['band'],bev=.004,seg=1)
    if kit.get('pack'): box((.26,.12,.34),(0,.215,1.3),kit['pack'],bev=.03,seg=3); box((.2,.05,.15),(0,.29,1.22),kit['pack'],bev=.02)
    reg(all_to('spine'))
    blob([((-.17,.02,.99),.03,(.17,.02,.99),.03,(1,4.6,.75))],'black',vox=.014,smooth=3,dec=.5); box((.075,.1,.17),(-.215,.0,.88),'polymer',(0,-6,0),bev=.014); reg(all_to('pelvis'))
    H=(.0,-.045,1.665)
    blob([((H[0],H[1]+.01,H[2]+.02),.092,(H[0],H[1]+.025,H[2]+.03),.095,(.86,1,1.06)),((H[0],H[1]-.03,H[2]-.05),.06,(H[0],H[1]-.045,H[2]-.075),.05),((0,.0,1.52),.066,(0,-.02,1.62),.064)],kit.get('hood','black'),vox=.012,smooth=3,dec=.5)
    if kit.get('mask'):
        blob([((H[0],H[1]-.085,H[2]-.045),.043,(H[0],H[1]-.1,H[2]-.06),.036),((-.042,H[1]-.09,H[2]-.07),.026,(-.052,H[1]-.105,H[2]-.078),.026),((.042,H[1]-.09,H[2]-.07),.026,(.052,H[1]-.105,H[2]-.078),.026)],'rubber',vox=.008,smooth=2)
        for s in(-1,1): lathe([(0,0),(.029,0),(.031,.004),(.031,.02),(.027,.024),(.024,.02),(0,.02)],(s*.056,H[1]-.108,H[2]-.08),'polymer',(100,0,s*38),18)
    blob([((-.045,H[1]-.078,H[2]+.018),.036,(.045,H[1]-.078,H[2]+.018),.036,(1,.75,1))],'rubber',vox=.008,smooth=2); blob([((-.042,H[1]-.092,H[2]+.018),.029,(.042,H[1]-.092,H[2]+.018),.029,(1,.72,1))],'glassdark',vox=.007,smooth=3)
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=32,v_segments=22,radius=.128)
    for v in bm.verts: v.co.x*=.93; v.co.y*=1.1
    def keep(c): a=math.atan2(c.x,-c.y); lim=.018 if abs(a)<.95 else (.018-.075*min(1,(abs(a)-.95)/.5) if abs(a)<1.9 else -.062); return c.z>lim
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not keep(v.co)],context='VERTS'); me=bpy.data.meshes.new('helm'); bm.to_mesh(me); bm.free(); o=mk(me,kit['helmet'],'helm'); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.009; s.offset=1; apply_mods(o); flat_keep(o,50); place(o,(H[0],H[1]+.012,H[2]+.035),(3,0,0))
    for s in(-1,1): box((.012,.11,.026),(s*.128,H[1]+.02,H[2]+.045),'polymer',(3,0,0),bev=.004,seg=1); blob([((s*.1,H[1]+.03,H[2]-.01),.036,(s*.108,H[1]+.03,H[2]-.01),.034,(.7,1,1.15))],'rubber',vox=.01,smooth=2)
    box((.046,.016,.05),(0,H[1]-.133,H[2]+.092),'polymer',(-22,0,0),bev=.005,seg=1); reg(all_to('head'))
    for h,fr,to,th,b in((Rh,Re,(-.075,-.375,1.325),(-.105,-.35,1.375),'spine'),(Lh,Le,(-.03,-.665,1.355),(-.085,-.585,1.385),'armL')):
        h=V(h); d=(h-V(fr)).normalized(); k=1 if G=='gingham' else .8; blob([(h-d*.075,.063*k,h-d*.02,.058*k),(h-d*.02,.058*k,V(to),.05*k),(h,.034*k,V(th),.026*k)],G,vox=.012,smooth=4,dec=.6); q=h-d*.09; blob([(q,.066*k,q+d*.012,.066*k)],CU,vox=.012,smooth=2,dec=.6); reg(all_to(b))
RAT.setdefault('x',1)
person('defender',dict(jacket='cloth',trousers='cordura',vest='cordura',glove='gingham',cuff='redenamel',helmet='helmet',mask=1,pocket=1))
person('attacker',dict(jacket='work',trousers='black',vest='black',glove='black',cuff='black',helmet='black',hood='olive',pack='black',band='hivis',pocket=1,boot='bark'))
# ---- guns, held at the origin: x right, y forward, z up. The same shapes for your hands and for everybody else.
def sight(y=.36,z=.036):
    PAR[0]=M.Translation((0,y,z)); box((.03,.062,.012),(0,0,.006),'gunmetal',bev=.003)
    ho=[(.0225*math.copysign(abs(math.cos(a))**.6,math.cos(a)),.0205*math.copysign(abs(math.sin(a))**.6,math.sin(a))+.033) for a in np.linspace(0,2*math.pi,32,endpoint=False)]; hi=[(x*.86,(q-.033)*.85+.033) for x,q in ho]
    o=poly(ho,.008,.032,'polymer',[hi]); bv=o.modifiers.new('b','BEVEL'); bv.width=.0016; bv.segments=2; bv.limit_method='ANGLE'; apply_mods(o); flat_keep(o,45); place(o,parent=PAR[0]); box((.034,.04,.014),(0,-.008,.0145),'polymer',bev=.004); cyl(.006,.008,(.021,-.006,.017),'gunmetal',(0,90,0),n=16); PAR[0]=None
def grip(): box((.032,.042,.1),(0,.262,-.09),'polymer',(-18,0,0),bev=.011,seg=3); tube([(0,.29,-.058),(0,.3,-.085),(0,.33,-.09),(0,.365,-.085),(0,.37,-.058)],.003,'gunmetal',n=6); box((.006,.008,.026),(0,.318,-.068),'steel',(-14,0,0),bev=.002,seg=1)
def rail(y0,n,z=.029):
    L=n*.0138; box((.0215,L,.007),(0,y0+L/2,z),'gunmetal',bev=.001,seg=1)
    for i in range(n): box((.0215,.0065,.0045),(0,y0+.005+i*.0138,z+.0055),'gunmetal',bev=.0008,seg=1)
def barrel(y0,y1,r,z=.002,brake=True):
    cyl(r,y1-y0,(0,(y0+y1)/2,z),'gunmetal',(90,0,0),n=20)
    if brake: lathe([(r,0),(.0145,.004),(.0145,.02),(.012,.022),(.012,.028),(.0145,.03),(.0145,.065),(.0125,.068),(.006,.068),(.006,.05),(0,.05)],(0,y1-.02,z),'gunmetal',(-90,0,0),24)
def light(): lathe([(0,0),(.011,0),(.012,.003),(.012,.04),(.0155,.05),(.0155,.07),(.0135,.071),(.012,.066),(0,.064)],(-.036,.57,.006),'gunmetal',(-90,0,0),22); box((.014,.03,.016),(-.027,.59,.006),'gunmetal',seg=1)
model('gun_rifle')
box((.046,.25,.05),(0,.36,0),'gunmetal',bev=.006,seg=3); box((.042,.22,.04),(0,.35,-.038),'polymer',bev=.007,seg=3); box((.05,.2,.052),(0,.58,.001),'polymer',bev=.012,seg=3)
for i in range(6):
    for s in(-1,1): box((.004,.018,.012),(s*.0255,.505+i*.03,.004),'rubber',bev=.001,seg=1)
rail(.24,30); barrel(.67,.79,.0085); box((.008,.05,.02),(.0245,.38,.004),'steel',bev=.002,seg=1); box((.02,.012,.008),(.03,.275,.012),'gunmetal',bev=.002,seg=1); grip(); cyl(.013,.12,(0,.18,-.002),'gunmetal',(90,0,0),n=18); box((.036,.06,.11),(0,.1,-.03),'polymer',bev=.012,seg=3); box((.028,.1,.03),(0,.16,.008),'polymer',bev=.01); sight(); light(); box((.0012,.085,.02),(-.0236,.345,.001),'tape',(2,0,0),bev=0)
model('mag_rifle'); box((.024,.058,.15),(0,.44,-.115),'polymer',(12,0,0),bev=.006,seg=3)
for i in range(5): box((.026,.05,.004),(0,.436-.001*i,-.085-.022*i),'polymer',(12,0,0),bev=.001,seg=1)
model('gun_smg')
box((.042,.3,.052),(0,.37,0),'gunmetal',bev=.014,seg=3); box((.036,.16,.03),(0,.33,-.036),'polymer',bev=.006); lathe([(0,0),(.021,0),(.022,.004),(.022,.21),(.019,.216),(.006,.216),(.006,.2),(0,.2)],(0,.51,.002),'gunmetal',(-90,0,0),28); box((.046,.13,.034),(0,.55,-.012),'polymer',bev=.012,seg=3)
rail(.24,20); grip(); box((.008,.05,.018),(-.024,.42,.008),'steel',bev=.002,seg=1)
for s in(-1,1): tube([(s*.016,.23,.004),(s*.016,.12,.004),(s*.016,.09,-.01)],.004,'steel',n=6)
box((.044,.02,.1),(0,.085,-.03),'polymer',bev=.008); sight(.34); box((.0012,.07,.018),(-.0216,.33,.004),'tape',(-3,0,0),bev=0)
model('mag_smg'); box((.02,.036,.19),(0,.425,-.13),'gunmetal',(4,0,0),bev=.004)
model('gun_shotgun')
box((.044,.22,.062),(0,.34,-.006),'gunmetal',bev=.01,seg=3); cyl(.0115,.44,(0,.66,.012),'gunmetal',(90,0,0),n=20); cyl(.0125,.36,(0,.61,-.016),'gunmetal',(90,0,0),n=20); lathe([(.006,.0),(.009,0),(.013,.004),(.013,.01),(0,.01)],(0,.87,.012),'gunmetal',(-90,0,0),16); box((.03,.012,.05),(0,.78,-.002),'gunmetal',bev=.003,seg=1); lathe([(0,0),(.004,0),(.004,.004),(0,.005)],(0,.86,.024),'brass',n=10); box((.018,.14,.008),(0,.36,.028),'gunmetal',bev=.002,seg=1); grip(); box((.034,.2,.05),(0,.16,-.012),'walnut',(6,0,0),bev=.014,seg=3); box((.038,.03,.12),(0,.06,-.03),'rubber',bev=.01,seg=3); box((.01,.05,.022),(.022,.36,.002),'steel',bev=.002,seg=1); sight(.34,.03)
for i in range(4): cyl(.0095,.05,(-.03,.3+i*.024,-.002),'brickred',n=12); cyl(.0098,.014,(-.03,.3+i*.024,-.024),'brass',n=12)
model('mag_shotgun'); lathe([(0,0),(.02,0),(.024,.006),(.024,.05),(.026,.055),(.026,.09),(.024,.095),(.024,.13),(.02,.136),(0,.136)],(0,.5,-.016),'walnut',(-90,0,0),24)
for i in range(6): lathe([(.0242,0),(.026,.002),(.026,.006),(.0242,.008)],(0,.515+i*.018,-.016),'walnut',(-90,0,0),20)
model('gun_pistol')
box((.03,.2,.034),(0,.36,.0),'gunmetal',bev=.005,seg=3); box((.027,.17,.024),(0,.355,-.028),'polymer',bev=.004); 
for i in range(6): box((.0315,.004,.024),(0,.275+i*.009,.0),'gunmetal',bev=.0005,seg=1)
box((.03,.046,.11),(0,.272,-.085),'polymer',(-14,0,0),bev=.01,seg=3); tube([(0,.3,-.04),(0,.31,-.066),(0,.335,-.07),(0,.36,-.064),(0,.365,-.04)],.003,'polymer',n=6); box((.006,.008,.022),(0,.322,-.05),'steel',(-14,0,0),bev=.002,seg=1); cyl(.0065,.01,(0,.462,.002),'gunmetal',(90,0,0),n=16)
for s in(-1,1): box((.005,.008,.011),(s*.0075,.272,.0215),'gunmetal',bev=.001,seg=1)
box((.004,.008,.011),(0,.45,.0215),'gunmetal',bev=.001,seg=1); cyl(.0018,.002,(0,.4455,.023),'dot',(90,0,0),n=8)
model('mag_pistol'); box((.022,.034,.012),(0,.258,-.142),'gunmetal',(-14,0,0),bev=.003,seg=1); box((.02,.03,.09),(0,.268,-.09),'steel',(-14,0,0),bev=.002,seg=1)
# hands
def hand(parts,m,v=.0045): return blob(parts,m,vox=v,smooth=4,disp=.0011,dscale=90,dec=.6)
def hands(tag,gl,sl,cu):
    model('handL_'+tag); pr=[((-.028,.5,-.052),.024,(-.012,.575,-.045),.024),((-.03,.5,-.05),.026,(-.045,.44,-.072),.025)]
    for y in(.522,.545,.568,.590): pr+=[((-.018,y,-.046),.0125,(.012,y+.004,-.044),.0118),((.012,y+.004,-.044),.0118,(.034,y+.006,-.024),.0108),((.034,y+.006,-.024),.0108,(.034,y+.006,.002),.0098)]
    pr+=[((-.036,.505,-.044),.0145,(-.041,.545,-.012),.0128),((-.041,.545,-.012),.0128,(-.036,.585,.016),.0112)]; hand(pr,gl); blob([((-.05,.425,-.078),.031,(-.058,.4,-.088),.033)],cu,vox=.007,smooth=3); blob([((-.058,.405,-.086),.037,(-.15,.16,-.19),.056),((-.15,.16,-.19),.056,(-.24,-.06,-.3),.07)],sl,vox=.009,smooth=5,disp=.007,dscale=24,dec=.5)
    model('handR_'+tag); pr=[((.0,.215,-.085),.027,(.004,.225,-.125),.025),((.006,.21,-.09),.027,(.02,.15,-.13),.026)]
    for z in(-.088,-.108,-.127): pr+=[((.022,.24,z),.0125,(.024,.285,z+.004),.0118),((.024,.285,z+.004),.0118,(.0,.302,z+.006),.011),((.0,.302,z+.006),.011,(-.022,.29,z+.004),.01)]
    pr+=[((.022,.235,-.066),.0135,(.027,.29,-.048),.0118),((.027,.29,-.048),.0118,(.027,.345,-.044),.0098),((-.008,.215,-.07),.015,(-.026,.25,-.05),.0125),((-.026,.25,-.05),.0125,(-.027,.29,-.046),.011)]; hand(pr,gl); blob([((.024,.14,-.138),.032,(.032,.115,-.15),.034)],cu,vox=.007,smooth=3); blob([((.03,.12,-.147),.039,(.11,-.06,-.25),.06)],sl,vox=.009,smooth=5,disp=.007,dscale=24,dec=.5)
hands('attack','black','work','hivis'); hands('defend','gingham','cloth','redenamel')
# ---------------------------------------------------------------- finish: UVs, join, skin, export
tot=0; keepers=[]
for g,L in OBJ.items():
    for o in L:
        if o['uv']!='keep': boxuv(o.data,None,grain=True)
        if RAT.get(g,1)<1: d=o.modifiers.new('d','DECIMATE'); d.ratio=RAT[g]; apply_mods(o)
    for o in L: o.data.transform(o.matrix_world); o.matrix_world=M()
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in L: o.select_set(True)
    bpy.context.view_layer.objects.active=L[0]
    if len(L)>1: bpy.ops.object.join()
    j=bpy.context.view_layer.objects.active; j.name=g; j.data.name=g; n=sum(len(p.vertices)-2 for p in j.data.polygons); tot+=n; print(g,n,end='; ',flush=True); keepers.append(j)
    for k in list(j.keys()): del j[k]
print('\nTOTAL',tot)
JO=dict(pelvis=((0,.02,.95),None),spine=((0,.02,1.05),'pelvis'),head=((0,0,1.55),'spine'),armL=((.215,-.03,1.44),'spine'),thighL=((.1,0,.9),'pelvis'),shinL=((.13,-.03,.52),'thighL'),thighR=((-.1,0,.9),'pelvis'),shinR=((-.13,-.03,.52),'thighR'))
for w in('defender','attacker'):
    a=bpy.data.armatures.new(w+'_rig'); r=bpy.data.objects.new(w+'_rig',a); bpy.context.scene.collection.objects.link(r); bpy.context.view_layer.objects.active=r; bpy.ops.object.mode_set(mode='EDIT')
    for n,(p,par) in JO.items(): b=a.edit_bones.new(n); b.head=p; b.tail=(p[0],p[1],p[2]+.1); b.parent=a.edit_bones[par] if par else None
    bpy.ops.object.mode_set(mode='OBJECT'); o=bpy.data.objects[w]; o.parent=r; m=o.modifiers.new('a','ARMATURE'); m.object=r
bpy.ops.export_scene.gltf(filepath='./out/models.glb',export_format='GLB',export_yup=True,export_apply=False,export_animations=False,export_materials='EXPORT',export_image_format='NONE',export_skins=True,export_tangents=False)
json.dump({'mats':DEF,'glow':EM},open('./out/mats.json','w'))
print(os.path.getsize('./out/models.glb')/1e6)
