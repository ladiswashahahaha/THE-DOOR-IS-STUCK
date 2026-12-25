# The ten people, your own arms and the drone. Run with Blender's Python from tools/; writes out/people.glb.
import sys; sys.path.insert(0, __import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from lib import *
from lib import boxuv,flat_keep,apply_mods
random.seed(5)
DEF.update(olive=('cloth',.35,(.7,.7,.5),1,0,1),hivis=('cordura',.3,(1,1,1),.8,0,.6),chrome=('steel',.6,(1.3,1.3,1.3),.5,1,.4),tyre=(None,1,(.018,.018,.018),.85,0,0))
RAT={}
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
def model(n): grp(n)
def st(a,b,x): t=max(0,min(1,(x-a)/(b-a))); return t*t*(3-2*t)
def fin(o,f):
    for v in o.data.vertices:
        for b,w in f(o.matrix_world@v.co).items():
            if w>.002: (o.vertex_groups.get(b) or o.vertex_groups.new(name=b)).add([v.index],w,'REPLACE')
    o['done']=1
def skin(name,f):
    for o in OBJ[name]:
        if not o.get('done'): fin(o,f)
def only(b): return lambda p:{b:1}
def folds(o,segs,amp=.005,base=.3):
    """creases in cloth: they run across a limb, bunch up at the joints and wander about. segs: [(a,b,joint at a,joint at b)]"""
    me=o.data; me.update(); ns=[v.normal.copy() for v in me.vertices]; S=[(V(a),V(b),ja,jb) for a,b,ja,jb in segs]
    for v,n in zip(me.vertices,ns):
        p=v.co; best=None
        for a,b,ja,jb in S:
            d=b-a; t=max(0,min(1,(p-a).dot(d)/d.length_squared)); q=(p-(a+d*t)).length
            if best is None or q<best[0]: best=(q,t,d.length,ja,jb,d.normalized())
        q,t,L,ja,jb,ax=best; s=t*L; k=base+(1-base)*max(ja*math.exp(-(s/.075)**2),jb*math.exp(-((L-s)/.075)**2))
        w=mn.noise(p*7)*2.6+mn.noise(p*16+V((3,1,7)))*.9; f=math.sin((p.dot(ax))*95+w*2.4); f=(1-abs(f))**2*1.5-.55; v.co+=n*(amp*k*f+.0015*mn.noise(p*5.5))
def cloth(parts,m,segs,vox=.0105,amp=.005,dec=.34,base=.3,smooth=6):
    o=blob(parts,m,vox=vox,smooth=smooth); o.data.transform(o.matrix_world); o.matrix_world=M(); folds(o,segs,amp,base)
    if dec<1: d=o.modifiers.new('d','DECIMATE'); d.ratio=dec; apply_mods(o); o.data.shade_smooth()
    return o
def loft(rows,m,n=36,cap=True,ang=45,exp=2.6,thick=0):
    """stacked rounded rectangles: (z, half width, half depth, y centre)"""
    bm=bmesh.new(); R_=[]
    for z,rx,ry,cy in rows:
        r=[]
        for i in range(n):
            a=2*math.pi*i/n; c,s=math.cos(a),math.sin(a); r.append(bm.verts.new((rx*math.copysign(abs(c)**(2/exp),c),cy+ry*math.copysign(abs(s)**(2/exp),s),z)))
        R_.append(r)
    for a,b in zip(R_,R_[1:]):
        for i in range(n): bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i]))
    if cap: bm.faces.new(R_[0][::-1]); bm.faces.new(R_[-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('l'); bm.to_mesh(me); bm.free(); o=mk(me,m,'loft')
    if thick: q=o.modifiers.new('s','SOLIDIFY'); q.thickness=thick; q.offset=1; apply_mods(o)
    flat_keep(o,ang); return o
JO=dict(pelvis=(0,.02,.95),spine=(0,.02,1.08),chest=(0,.01,1.26),head=(0,.005,1.53),upL=(.182,.0,1.435),foL=(.302,-.012,1.178),upR=(-.182,.0,1.435),foR=(-.302,-.012,1.178),
 thighL=(.095,.005,.92),shinL=(.108,-.012,.5),footL=(.112,.03,.095),thighR=(-.095,.005,.92),shinR=(-.108,-.012,.5),footR=(-.112,.03,.095))
PA=dict(pelvis=None,spine='pelvis',chest='spine',head='chest',upL='chest',foL='upL',upR='chest',foR='upR',thighL='pelvis',shinL='thighL',footL='shinL',thighR='pelvis',shinR='thighR',footR='shinR')
WR=(.362,-.062,.932)
def mir(p,s): return (p[0]*s,p[1],p[2])
def person(name,k):
    model(name); PAR[0]=None; J,T,VE,GE=k['jacket'],k['trousers'],k['vest'],k['gear']
    # legs: loose trousers, bloused over the boots
    parts=[((-.052,.012,.95),.108,(.052,.012,.95),.108,(1,1,.95)),((-.06,.04,.9),.09,(.06,.04,.9),.09)]; segs=[((0,.0,.86),(0,.01,1.02),0,0)]
    for s in(-1,1):
        h,kn,an=(s*.092,.008,.9),(s*.108,-.008,.5),(s*.112,.026,.17); parts+=[(h,.094,(s*.104,-.004,.62),.072),((s*.104,-.004,.62),.072,kn,.064),(kn,.064,(s*.112,.022,.36),.066),((s*.112,.022,.36),.066,(s*.112,.026,.22),.061),((s*.112,.026,.22),.061,an,.056)]; segs+=[(h,kn,.7,1),(kn,an,1,1)]
    cloth(parts,T,segs,amp=.0062)
    for s in(-1,1): box((.035,.125,.155),(s*.187,.004,.7),T,(0,s*2,0),bev=.012,seg=3); box((.04,.13,.045),(s*.19,.004,.765),T,(0,s*4,0),bev=.01)
    def legs(p):
        s='L' if p.x>0 else 'R'; hip=1-st(.82,.96,p.z); hip*=st(-.01,.035,abs(p.x)) if p.z>.8 else 1; sh=1-st(.445,.555,p.z); return {'pelvis':1-hip,'thigh'+s:hip*(1-sh),'shin'+s:hip*sh}
    skin(name,legs)
    for s in(-1,1):
        L='L' if s>0 else 'R'; x=s*.112
        blob([((s*.108,-.062,.5),.043,(s*.108,-.058,.545),.04,(1.05,.55,1)),((s*.108,-.062,.5),.043,(s*.109,-.052,.455),.038,(1.05,.55,1))],'polymer',vox=.009,smooth=3,dec=.35); box((.075,.012,.012),(s*.108,-.092,.5),'rubber',(0,0,0),bev=.004)
        for z in(.538,.462):
            o=loft([(z-.009,.069,.072,.0),(z+.009,.069,.072,.0)],'black',n=20,cap=False,exp=2); o.data.transform(M.Translation((s*.108,-.006,0)))
        skin(name,only('shin'+L))
        blob([((x,.03,.2),.05,(x,.032,.07),.045),((x,.03,.066),.044,(x+s*.004,-.05,.055),.045,(1,1,.92)),((x+s*.004,-.05,.052),.045,(x+s*.012,-.125,.045),.036,(1.12,1.1,.85))],k['boot'],vox=.0085,smooth=3,dec=.35)
        out=[(-.035,.08),(.035,.08),(.043,.03),(.04,-.03),(.052,-.09),(.05,-.14),(.03,-.168),(-.02,-.17),(-.042,-.14),(-.044,-.08),(-.036,-.02),(-.04,.03)]
        bm=bmesh.new(); lo=[bm.verts.new((x+s*a,b,.0)) for a,b in out]; hi=[bm.verts.new((x+s*a*.97,b*.985,.026)) for a,b in out]; N=len(out)
        for i in range(N): bm.faces.new((lo[i],lo[(i+1)%N],hi[(i+1)%N],hi[i]))
        bm.faces.new(lo); bm.faces.new(hi); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('sole'); bm.to_mesh(me); bm.free(); mk(me,'rubber','sole',smooth=False)
        for i in range(5): box((.05-.004*i,.004,.004),(x,-.022-.018*i,.112-.0105*i),'black',(18,0,random.uniform(-14,14)),bev=0)
        skin(name,only('foot'+L))
    # jacket
    parts=[((-.05,.015,1.0),.112,(.05,.015,1.0),.112,(1,.98,1)),((-.058,.012,1.05),.108,(.058,.012,1.2),.108),((.058,.012,1.05),.108,(-.058,.012,1.2),.108),((-.07,.012,1.25),.108,(.07,.012,1.25),.108,(1,1.05,1)),((-.085,.01,1.35),.1,(.085,.01,1.35),.1,(1,1.05,1)),((-.14,.008,1.425),.062,(.14,.008,1.425),.062),((-.07,.012,1.47),.055,(.07,.012,1.47),.055),((0,.012,1.46),.07,(0,.0,1.54),.06)]; segs=[((0,.01,1.0),(0,.01,1.42),1,0)]
    for s in(-1,1):
        a,b,c=mir(JO['upL'],s),mir(JO['foL'],s),mir(WR,s); m1=tuple(V(a).lerp(V(b),.45)); parts+=[(a,.07,m1,.06),(m1,.06,b,.053),(b,.053,tuple(V(b).lerp(V(c),.3)),.052),(tuple(V(b).lerp(V(c),.3)),.052,c,.038)]; segs+=[(a,b,.7,1),(b,c,1,.8)]
    cloth(parts,J,segs,amp=.0055)
    ud=(V(JO['foL'])-V(JO['upL'])).normalized(); fd=(V(WR)-V(JO['foL'])).normalized()
    def top(p):
        s=1 if p.x>0 else -1; L='L' if s>0 else 'R'; q=V((abs(p.x),p.y,p.z)); arm=st(-.055,.075,(q-V(JO['upL'])).dot(ud)) if q.x>.12 else 0; arm*=st(.118,.175,q.x); fo=st(-.05,.05,(q-V(JO['foL'])).dot((ud+fd).normalized())); lo=st(.96,1.13,p.z); hi=st(1.14,1.31,p.z)
        return {'pelvis':(1-arm)*(1-lo),'spine':(1-arm)*lo*(1-hi),'chest':(1-arm)*lo*hi,'up'+L:arm*(1-fo),'fo'+L:arm*fo}
    skin(name,top)
    for s in(-1,1):
        L='L' if s>0 else 'R'; b=mir(JO['foL'],s); d=(V(mir(WR,s))-V(b)).normalized(); q=V(b)-d*.0+V((s*.012,.034,0))
        blob([(tuple(q-V((0,0,-.03))),.034,tuple(q-V((0,0,.035))),.032,(1,.55,1))],'polymer',vox=.009,smooth=3,dec=.35); skin(name,only('fo'+L))
        if k.get('arm'): a=V(mir(JO['upL'],s)); e=V(b); u=(e-a).normalized(); c=a.lerp(e,.42); rot=(0,0,0); o=cyl(.066,.05,(0,0,0),k['arm'],n=22,bev=.004); o.matrix_world=M.Translation(c)@u.to_track_quat('Z','Y').to_matrix().to_4x4(); skin(name,only('up'+L))
    # plate carrier: soft shell, plates, straps, pouches
    loft([(1.07,.166,.13,.012),(1.075,.172,.136,.012),(1.2,.18,.142,.01),(1.205,.174,.136,.01)],VE,cap=False,thick=.004)
    for z in(1.09,1.125,1.16): loft([(z,.178,.143,.011),(z+.021,.179,.144,.011)],GE,cap=False,thick=.002)
    for y,s in((-.128,1),(.152,-1)):
        bm=bmesh.new(); prof=[(-.125,1.06),(.125,1.06),(.135,1.09),(.135,1.3),(.1,1.415),(.075,1.43),(-.075,1.43),(-.1,1.415),(-.135,1.3),(-.135,1.09)]; F=[]
        for off,sc in((.0,.98),(-.008*s,1),(-.03*s,1),(-.038*s,.95)): F.append([bm.verts.new((x*sc,y+off+s*.9*x*x,1.245+(z-1.245)*sc)) for x,z in prof])
        for a,b in zip(F,F[1:]):
            for i in range(10): bm.faces.new((a[i],a[(i+1)%10],b[(i+1)%10],b[i]))
        bm.faces.new(F[-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('pl'); bm.to_mesh(me); bm.free(); flat_keep(mk(me,VE,'plate'),40)
        for z in(1.28,1.315,1.35): box((.2,.005,.02),(0,y-.039*s,z),GE,bev=.001,seg=1)
    for s in(-1,1):
        o=tube([(s*.092,-.158,1.36),(s*.1,-.135,1.44),(s*.105,-.06,1.497),(s*.107,.02,1.508),(s*.105,.1,1.487),(s*.098,.17,1.42),(s*.092,.178,1.36)],.024,VE,n=10); 
        for v in o.data.vertices: pass
    for x in(-.082,0,.082):
        box((.072,.036,.125),(x,-.192,1.135),VE,(3,0,0),bev=.009,seg=3); box((.024,.05,.02),(x+.004,-.19,1.21),'polymer',(3,0,0),bev=.004); box((.05,.008,.05),(x,-.212,1.17),GE,(3,0,0),bev=.002,seg=1); box((.012,.007,.03),(x,-.218,1.13),GE,(3,0,0),bev=.002,seg=1)
    box((.1,.026,.075),(.06,-.182,1.36),GE,(6,0,0),bev=.007,seg=3); box((.09,.01,.03),(-.068,-.172,1.392),'tape',(6,0,0),bev=.002,seg=1)
    box((.045,.034,.105),(-.128,-.155,1.33),'polymer',(4,0,12),bev=.008); tube([(-.138,-.158,1.385),(-.146,-.15,1.47),(-.152,-.12,1.58)],.0038,'rubber',n=5); tube([(-.12,-.17,1.375),(-.09,-.19,1.42),(-.07,-.13,1.5),(-.09,-.04,1.6)],.003,'rubber',n=5)
    if k.get('pack'):
        box((.25,.1,.32),(0,.24,1.27),k['pack'],bev=.035,seg=4); box((.19,.05,.15),(0,.3,1.2),k['pack'],bev=.02,seg=3); box((.2,.012,.02),(0,.292,1.33),GE,bev=.003); tube([(-.03,.24,1.425),(-.02,.24,1.46),(.02,.24,1.46),(.03,.24,1.425)],.007,GE,n=6)
        for x in(-.07,.07): box((.02,.012,.3),(x,.294,1.28),GE,bev=.003,seg=1)
    else: box((.17,.045,.25),(0,.215,1.25),VE,bev=.02,seg=3); box((.12,.03,.06),(0,.235,1.13),GE,bev=.01)
    if k.get('band'): box((.2,.006,.05),(0,.354 if False else (.293 if k.get('pack') else .24),1.385 if k.get('pack') else 1.3),k['band'],bev=.001,seg=1)
    skin(name,only('chest'))
    loft([(.955,.158,.128,.016),(.96,.164,.134,.016),(1.0,.163,.133,.016),(1.005,.157,.127,.016)],GE,cap=False,thick=.004); box((.05,.02,.045),(0,-.122,.98),'polymer',bev=.005)
    for x,y,r,w in((.13,-.09,38,.06),(.172,.02,88,.09),(.12,.125,140,.08),(-.11,.13,-145,.08),(-.03,.152,180,.09)): box((w,.045,.1),(x,y,.955),GE,(0,0,r),bev=.01,seg=3); box((w*.9,.05,.03),(x,y,.997),VE,(0,0,r),bev=.007)
    skin(name,only('pelvis'))
    box((.032,.085,.17),(-.2,.0,.78),'polymer',(0,-3,0),bev=.012,seg=3); box((.03,.034,.08),(-.21,.022,.885),'gunmetal',(-14,-3,0),bev=.007); 
    for z in(.73,.81):
        o=loft([(z-.012,.088,.092,.0),(z+.012,.09,.094,.0)],'black',n=22,cap=False,exp=2); o.data.transform(M.Translation((-.1,.004,0)))
    skin(name,only('thighR'))
    # head
    H=(0,-.03,1.665); hood=k['hood']
    blob([((0,H[1]+.012,H[2]+.018),.09,(0,H[1]+.026,H[2]+.03),.092,(.84,1,1.08)),((0,H[1]-.028,H[2]-.045),.062,(0,H[1]-.042,H[2]-.078),.048,(.95,1,1)),((0,.012,1.5),.063,(0,-.008,1.62),.058)],hood,vox=.0085,smooth=3,dec=.4)
    loft([(1.5,.072,.074,.012),(1.515,.077,.079,.01),(1.54,.074,.076,.006),(1.545,.066,.068,.006)],hood,cap=False)
    if k.get('mask'):
        blob([((0,H[1]-.085,H[2]-.045),.04,(0,H[1]-.1,H[2]-.062),.034),((-.04,H[1]-.088,H[2]-.07),.024,(-.05,H[1]-.103,H[2]-.078),.024),((.04,H[1]-.088,H[2]-.07),.024,(.05,H[1]-.103,H[2]-.078),.024)],'rubber',vox=.007,smooth=2,dec=.6)
        for s in(-1,1): lathe([(0,0),(.027,0),(.029,.004),(.029,.02),(.025,.024),(.022,.02),(0,.02)],(s*.054,H[1]-.105,H[2]-.08),'polymer',(100,0,s*38),18)
    else:
        blob([((0,H[1]-.082,H[2]-.012),.014,(0,H[1]-.098,H[2]-.036),.016),((-.03,H[1]-.078,H[2]-.068),.018,(.03,H[1]-.078,H[2]-.068),.018)],hood,vox=.007,smooth=3,dec=.6); tube([(.1,H[1]+.01,H[2]-.03),(.085,H[1]-.06,H[2]-.075),(.03,H[1]-.112,H[2]-.075)],.003,'rubber',n=6); blob([((.03,H[1]-.112,H[2]-.075),.009,(.018,H[1]-.112,H[2]-.075),.009)],'rubber',vox=.005,smooth=1)
    blob([((-.043,H[1]-.074,H[2]+.016),.034,(.043,H[1]-.074,H[2]+.016),.034,(1,.75,.95))],'rubber',vox=.007,smooth=2,dec=.6); blob([((-.041,H[1]-.087,H[2]+.016),.027,(.041,H[1]-.087,H[2]+.016),.027,(1,.72,.95))],'glassdark',vox=.006,smooth=3,dec=.6)
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=36,v_segments=24,radius=.122)
    for v in bm.verts: v.co.x*=.93; v.co.y*=1.13
    def keep(c): a=math.atan2(c.x,-c.y); lim=.016 if abs(a)<.95 else (.016-.07*min(1,(abs(a)-.95)/.5) if abs(a)<1.9 else -.06); return c.z>lim
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not keep(v.co)],context='VERTS'); me=bpy.data.meshes.new('helm'); bm.to_mesh(me); bm.free(); o=mk(me,k['helmet'],'helm'); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.009; q.offset=1; apply_mods(o); flat_keep(o,50); place(o,(0,H[1]+.014,H[2]+.034),(3,0,0))
    for s in(-1,1): box((.01,.11,.024),(s*.121,H[1]+.022,H[2]+.045),'polymer',(3,0,0),bev=.004,seg=1); blob([((s*.094,H[1]+.03,H[2]-.012),.033,(s*.103,H[1]+.03,H[2]-.012),.031,(.7,1,1.15))],'rubber',vox=.008,smooth=2,dec=.5)
    for s in(-1,1): tube([(s*.09,H[1]-.03,H[2]+.03),(s*.082,H[1]-.045,H[2]-.05),(s*.03,H[1]-.06,H[2]-.12)],.0045,'black',n=6)
    box((.044,.014,.046),(0,H[1]-.132,H[2]+.088),'polymer',(-22,0,0),bev=.005,seg=1); box((.07,.02,.03),(0,H[1]+.16,H[2]+.07),'polymer',(20,0,0),bev=.006); box((.045,.004,.026),(0,H[1]+.156,H[2]+.105),k.get('band','tape'),(-62,0,0),bev=0,seg=1); skin(name,only('head'))
person('defender',dict(jacket='cloth',trousers='cordura',vest='cordura',gear='black',helmet='helmet',mask=1,hood='black',boot='rubber'))
person('attacker',dict(jacket='olive',trousers='black',vest='black',gear='black',helmet='black',hood='black',pack='black',band='hivis',boot='rubber',arm='hivis'))
# hands: in the gun's own space (x right, y forward, z up), so they always sit on the grips
def glove(parts,m,near,dec): return blob(parts,m,vox=.0042 if near else .0062,smooth=4 if near else 3,disp=.001 if near else 0,dscale=90,dec=dec)
def left():
    p=[((-.028,.5,-.052),.0235,(-.012,.575,-.045),.0235),((-.03,.5,-.05),.0255,(-.045,.44,-.072),.0245)]
    for y in(.522,.545,.568,.590): p+=[((-.018,y,-.046),.0122,(.012,y+.004,-.044),.0114),((.012,y+.004,-.044),.0114,(.034,y+.006,-.024),.0104),((.034,y+.006,-.024),.0104,(.034,y+.006,.002),.0094)]
    return p+[((-.036,.505,-.044),.014,(-.041,.545,-.012),.0124),((-.041,.545,-.012),.0124,(-.036,.585,.016),.0108)]
def right():
    p=[((.0,.215,-.085),.0265,(.004,.225,-.125),.0245),((.006,.21,-.09),.0265,(.02,.15,-.13),.0255)]
    for z in(-.088,-.108,-.127): p+=[((.022,.24,z),.0122,(.024,.285,z+.004),.0114),((.024,.285,z+.004),.0114,(.0,.302,z+.006),.0106),((.0,.302,z+.006),.0106,(-.022,.29,z+.004),.0096)]
    return p+[((.022,.235,-.066),.0132,(.027,.29,-.048),.0114),((.027,.29,-.048),.0114,(.027,.345,-.044),.0094),((-.008,.215,-.07),.0146,(-.026,.25,-.05),.0122),((-.026,.25,-.05),.0122,(-.027,.29,-.046),.0106)]
def hands(tag,gl,sl,cu,hard):
    for near in(1,0):
        n='hand' if near else 'glove'
        model(n+'L_'+tag); glove(left(),gl,near,.6 if near else .4); blob([((-.05,.428,-.077),.03,(-.058,.4,-.088),.032)],cu,vox=.006,smooth=3,dec=.6)
        if hard and near:
            for y in(.522,.545,.568,.590): blob([((-.03,y,-.054),.0085,(-.016,y+.002,-.059),.009)],hard,vox=.0035,smooth=2,dec=.6)
        if near:
            a,b,c=(-.06,.402,-.09),(-.2,.13,-.215),(-.33,-.16,-.09); cloth([(a,.036,(-.11,.3,-.135),.047),((-.11,.3,-.135),.047,b,.055),(b,.055,c,.068)],sl,[(a,b,1,1),(b,c,1,0)],vox=.0078,amp=.0052,dec=.45,smooth=5,base=.45)
        model(n+'R_'+tag); glove(right(),gl,near,.6 if near else .4); blob([((.024,.142,-.137),.031,(.032,.115,-.15),.033)],cu,vox=.006,smooth=3,dec=.6)
        if hard and near:
            for z in(-.088,-.108,-.127): blob([((.034,.245,z),.0085,(.036,.262,z+.002),.0085)],hard,vox=.0035,smooth=2,dec=.6)
        if near:
            a,b,c=(.033,.115,-.152),(.15,-.1,-.3),(.12,-.36,-.12); cloth([(a,.037,(.075,.035,-.205),.047),((.075,.035,-.205),.047,b,.055),(b,.055,c,.068)],sl,[(a,b,1,1),(b,c,1,0)],vox=.0078,amp=.0052,dec=.45,smooth=5,base=.45)
hands('attack','black','olive','black','polymer'); hands('defend','gingham','cloth','redenamel',None)
# the drone: a toy truck with a camera taped to it. drives towards -y here, stands on z=0
model('drone'); box((.105,.2,.032),(0,0,.062),'redenamel',bev=.01,seg=3); box((.09,.085,.036),(0,.02,.095),'redenamel',bev=.014,seg=3,taper=(.8,.75)); box((.084,.05,.022),(0,-.004,.098),'glassdark',bev=.006); box((.11,.012,.016),(0,-.103,.055),'chrome',bev=.004); box((.11,.012,.016),(0,.103,.055),'chrome',bev=.004)
for y in(-.066,.066): cyl(.006,.15,(0,y,.045),'gunmetal',(0,90,0),n=12)
for s in(-1,1): box((.026,.07,.006),(s*.06,-.066,.09),'redenamel',(8,0,0),bev=.002); box((.026,.07,.006),(s*.06,.066,.09),'redenamel',(-8,0,0),bev=.002); cyl(.009,.004,(s*.037,-.102,.068),'bulb',(90,0,0),n=12)
box((.042,.05,.036),(0,-.025,.135),'polymer',bev=.006); lathe([(0,0),(.012,0),(.0145,.004),(.0145,.016),(.012,.018),(.0105,.012),(0,.012)],(0,-.05,.136),'gunmetal',(90,0,0),20); cyl(.01,.002,(0,-.0625,.136),'glassdark',(90,0,0),n=16); box((.094,.018,.004),(0,-.02,.1535),'tape',(0,0,4),bev=0); box((.004,.018,.05),(.0225,-.02,.13),'tape',bev=0); box((.004,.018,.05),(-.0225,-.02,.13),'tape',bev=0); tube([(.03,.07,.09),(.031,.08,.17),(.03,.1,.26)],.0016,'rubber',n=5); box((.005,.005,.005),(.013,-.044,.156),'led',bev=0)
model('drone_wheel'); lathe([(.018,-.016),(.034,-.017),(.0405,-.012),(.042,0),(.0405,.012),(.034,.017),(.018,.016)],(0,0,0),'tyre',(0,90,0),26)
for i in range(16): a=i/16*2*math.pi; box((.03,.008,.006),(0,.0415*math.cos(a),.0415*math.sin(a)),'tyre',(math.degrees(a)+90,0,0),bev=0)
for s in(-1,1): lathe([(0,.009),(.006,.011),(.017,.005),(.02,.013),(.0205,0)],(0,0,0),'chrome',(0,90*s,0),16)
model('flap'); box((.3,.008,.27),(0,-.026,.155),'polymer',bev=.004); box((.24,.012,.215),(0,-.0275,.145),'rubber',bev=.003)
tot=0
for g,L in OBJ.items():
    for o in L:
        if o['uv']!='keep': boxuv(o.data,None,grain=True)
        o.data.transform(o.matrix_world); o.matrix_world=M()
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in L: o.select_set(True)
    bpy.context.view_layer.objects.active=L[0]
    if len(L)>1: bpy.ops.object.join()
    j=bpy.context.view_layer.objects.active; j.name=g; j.data.name=g; n=sum(len(p.vertices)-2 for p in j.data.polygons); tot+=n; print(g,n,end='; ',flush=True)
    for q in list(j.keys()): del j[q]
print('\nTOTAL',tot)
for w in('defender','attacker'):
    a=bpy.data.armatures.new(w+'_rig'); r=bpy.data.objects.new(w+'_rig',a); bpy.context.scene.collection.objects.link(r); bpy.context.view_layer.objects.active=r; bpy.ops.object.mode_set(mode='EDIT')
    for n,p in JO.items(): b=a.edit_bones.new(n); b.head=p; b.tail=(p[0],p[1],p[2]+.1); b.parent=a.edit_bones[PA[n]] if PA[n] else None
    bpy.ops.object.mode_set(mode='OBJECT'); o=bpy.data.objects[w]; o.parent=r; m=o.modifiers.new('a','ARMATURE'); m.object=r
import os; os.makedirs('out',exist_ok=True)
bpy.ops.export_scene.gltf(filepath='./out/people.glb',export_format='GLB',export_yup=True,export_apply=False,export_animations=False,export_materials='EXPORT',export_image_format='NONE',export_skins=True,export_tangents=False)
