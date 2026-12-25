"""Everything on the loadout screen: the guns without their sights, the parts that go on them, and the gear people carry.
Run in this folder with Blender's Python (pip install bpy). Writes out/gear.glb; pack.mjs turns that into assets/gear.glb."""
import sys; sys.path.insert(0,'.')
from lib import *
import lib, os
random.seed(4)
DEF.update(scopeblack=(None,1,(.004,.004,.004),1,0,0),brickred=(None,1,(.45,.03,.03),.3,0,0),brickyellow=(None,1,(.6,.4,.02),.3,0,0),screen=(None,1,(.01,.01,.013),.12,0,0),chrome=('steel',.6,(1.3,1.3,1.3),.5,1,.4),white=('ceramic',.4,(1,1,1),1,0,.2))
def quick(n):   # materials only need a name here; the game makes the real ones
    if n not in MATS: MATS[n]=bpy.data.materials.new(n)
    return MATS[n]
lib.mat=quick
bpy.ops.wm.read_factory_settings(use_empty=True)
def model(name): grp(name); PAR[0]=None

# ---- parts of guns. Held at the origin: x right, y forward, z up.
def grip(y=.262,m='polymer'):
    box((.032,.042,.1),(0,y,-.09),m,(-18,0,0),bev=.011,seg=3); tube([(0,y+.028,-.058),(0,y+.038,-.085),(0,y+.068,-.09),(0,y+.103,-.085),(0,y+.108,-.058)],.003,'gunmetal',n=6); box((.006,.008,.026),(0,y+.056,-.068),'steel',(-14,0,0),bev=.002,seg=1)
    for i in range(4): box((.0335,.03,.0022),(0,y-.004-i*.0052,-.075-i*.013),m,(-18,0,0),bev=.0008,seg=1)
def rail(y0,n,z=.029):
    L=n*.0138; box((.0215,L,.007),(0,y0+L/2,z),'gunmetal',bev=.001,seg=1)
    for i in range(n): box((.0215,.0065,.0045),(0,y0+.005+i*.0138,z+.0055),'gunmetal',bev=.0008,seg=1)
def front(name,y0,n,z=.029): model('rail_'+name); rail(y0,n,z)   # the rail ahead of the sight comes off the picture when you look through a scope
def barrel(y0,y1,r,z=.002,brake=True):
    cyl(r,y1-y0,(0,(y0+y1)/2,z),'gunmetal',(90,0,0),n=20)
    if brake: lathe([(r,0),(.0125,.003),(.0125,.03),(.0105,.034),(.006,.034),(.006,.02),(0,.02)],(0,y1-.012,z),'gunmetal',(-90,0,0),24)
def port(y,z=.003,x=.0236): box((.003,.062,.02),(x,y,z),'steel',bev=.001,seg=1); box((.004,.07,.004),(x,y,z+.013),'gunmetal',bev=.001,seg=1); box((.012,.012,.012),(x+.002,y-.045,z+.004),'gunmetal',bev=.003,seg=2)
def screw(x,y,z): cyl(.0032,.002,(x,y,z),'steel',(0,90,0),n=10,bev=.0006)
def pins(ys,z,x=.0235):
    for y in ys:
        for s in(-1,1): screw(s*x,y,z)
def slots(y0,n,step,x,z,size=(.004,.018,.01)):
    for i in range(n):
        for s in(-1,1): box(size,(s*x,y0+i*step,z),'rubber',bev=.0012,seg=1)
def lever(x,y,z): cyl(.0055,.005,(x,y,z),'gunmetal',(0,90,0),n=14); box((.004,.022,.006),(x*1.06,y+.008,z),'gunmetal',(24,0,0),bev=.0015,seg=1)
def curved(y,z,w,d,h,bend,m,n=9):  # a magazine that leans forward as it goes down
    for i in range(n):
        t=(i+.5)/n; box((w if i%2 else w*1.05,d,h/n*1.22),(0,y+bend*t*t,z-h*t),m,(math.degrees(math.atan2(2*bend*t,h)),0,0),bev=.004,seg=2)
    box((w*1.18,d*1.1,.012),(0,y+bend*1.02,z-h),m,(math.degrees(math.atan2(2*bend,h)),0,0),bev=.004)

model('gun_rifle')
box((.046,.25,.05),(0,.36,0),'gunmetal',bev=.006,seg=3); box((.042,.22,.04),(0,.35,-.038),'polymer',bev=.007,seg=3); box((.034,.075,.05),(0,.437,-.052),'polymer',(4,0,0),bev=.007,seg=3)
box((.05,.2,.052),(0,.58,.001),'polymer',bev=.012,seg=3); slots(.505,6,.03,.0255,.004); slots(.52,5,.03,.0215,-.019,(.006,.018,.006))
rail(.24,13); barrel(.67,.785,.0085); port(.38); pins((.29,.45),-.036,.021); pins((.3,),.006); lever(-.0225,.285,-.032); grip()
cyl(.013,.12,(0,.18,-.002),'gunmetal',(90,0,0),n=18); box((.036,.06,.118),(0,.092,-.032),'polymer',bev=.012,seg=3); box((.03,.11,.034),(0,.15,.006),'polymer',bev=.01); box((.022,.075,.022),(0,.14,-.03),'polymer',(-20,0,0),bev=.007); box((.038,.012,.122),(0,.06,-.033),'rubber',bev=.004)
lathe([(0,0),(.011,0),(.012,.003),(.012,.04),(.0155,.05),(.0155,.07),(.0135,.071),(.012,.066),(0,.064)],(-.036,.57,.006),'gunmetal',(-90,0,0),22); box((.014,.03,.016),(-.027,.59,.006),'gunmetal',seg=1)
front('rifle',.24+13*.0138,17)
model('mag_rifle'); curved(.432,-.05,.024,.058,.155,.03,'polymer')

model('gun_smg')
box((.042,.3,.052),(0,.37,0),'gunmetal',bev=.014,seg=3); box((.036,.17,.034),(0,.335,-.036),'polymer',bev=.007); box((.03,.05,.05),(0,.425,-.045),'polymer',bev=.006)
lathe([(0,0),(.021,0),(.022,.004),(.022,.18),(.019,.186),(.008,.186),(.008,.17),(0,.17)],(0,.51,.002),'gunmetal',(-90,0,0),28); box((.046,.13,.034),(0,.56,-.012),'polymer',bev=.012,seg=3); slots(.515,4,.026,.0232,-.012,(.003,.014,.008))
rail(.24,12); port(.4,.006,.0205); box((.008,.05,.018),(-.024,.42,.008),'steel',bev=.002,seg=1); pins((.28,.4),-.034,.018); lever(-.0195,.29,-.03); grip(); barrel(.69,.72,.0085)
for s in(-1,1): tube([(s*.016,.23,.004),(s*.016,.12,.004),(s*.016,.09,-.01)],.004,'steel',n=6)
box((.044,.02,.1),(0,.085,-.03),'polymer',bev=.008); box((.046,.008,.1),(0,.073,-.03),'rubber',bev=.003)
front('smg',.24+12*.0138,8)
model('mag_smg'); curved(.424,-.055,.02,.036,.17,.012,'gunmetal')

model('gun_shotgun')
box((.044,.22,.062),(0,.34,-.006),'gunmetal',bev=.01,seg=3); cyl(.0115,.44,(0,.66,.012),'gunmetal',(90,0,0),n=20); cyl(.0125,.36,(0,.61,-.016),'gunmetal',(90,0,0),n=20); box((.03,.012,.05),(0,.78,-.002),'gunmetal',bev=.003,seg=1); lathe([(0,0),(.004,0),(.004,.004),(0,.005)],(0,.86,.024),'brass',n=10); rail(.26,10,.0265)
grip(); box((.034,.2,.05),(0,.16,-.012),'walnut',(6,0,0),bev=.014,seg=3); box((.038,.03,.12),(0,.06,-.03),'rubber',bev=.01,seg=3); box((.003,.06,.024),(.0215,.36,.004),'steel',bev=.001,seg=1); pins((.27,.43),-.022,.0218)
for i in range(4): cyl(.0095,.05,(-.03,.3+i*.024,-.002),'brickred',n=12); cyl(.0098,.014,(-.03,.3+i*.024,-.024),'brass',n=12)
box((.012,.1,.03),(-.024,.336,-.004),'polymer',bev=.003,seg=1)
front('shotgun',.26+10*.0138,4,.0265)
model('mag_shotgun'); lathe([(0,0),(.02,0),(.024,.006),(.024,.05),(.026,.055),(.026,.09),(.024,.095),(.024,.13),(.02,.136),(0,.136)],(0,.5,-.016),'walnut',(-90,0,0),24)
for i in range(6): lathe([(.0242,0),(.026,.002),(.026,.006),(.0242,.008)],(0,.515+i*.018,-.016),'walnut',(-90,0,0),20)

model('gun_marksman') # a long one with a plastic stock and a cheek piece
box((.048,.29,.056),(0,.37,0),'gunmetal',bev=.006,seg=3); box((.042,.23,.04),(0,.35,-.042),'polymer',bev=.007,seg=3); box((.036,.09,.045),(0,.445,-.055),'polymer',bev=.006,seg=3)
box((.046,.27,.048),(0,.65,.002),'gunmetal',bev=.014,seg=3); slots(.545,9,.027,.0235,.004,(.004,.016,.012)); rail(.24,12,.031); barrel(.78,.965,.0098); box((.026,.022,.03),(0,.8,.004),'gunmetal',bev=.005)
port(.39,.003,.0246); pins((.29,.46),-.04,.021); lever(-.0225,.285,-.034); grip(.262)
box((.034,.2,.034),(0,.16,.002),'polymer',bev=.01,seg=3); box((.03,.12,.03),(0,.13,-.05),'polymer',(-14,0,0),bev=.009,seg=3); box((.036,.05,.13),(0,.055,-.032),'polymer',bev=.011,seg=3); box((.036,.11,.018),(0,.13,.027),'polymer',bev=.007,seg=3); box((.039,.014,.132),(0,.026,-.032),'rubber',bev=.005)
for s in(-1,1): cyl(.007,.004,(s*.0165,.14,.012),'gunmetal',(0,90,0),n=14)
for s in(-1,1): tube([(s*.014,.77,-.03),(s*.017,.7,-.038),(s*.017,.6,-.04)],.0048,'gunmetal',n=8); cyl(.0068,.018,(s*.017,.592,-.04),'rubber',(90,0,0),n=12)
box((.04,.026,.018),(0,.77,-.028),'gunmetal',bev=.004)
front('marksman',.24+12*.0138,26,.031)
model('mag_marksman'); box((.026,.074,.1),(0,.446,-.105),'gunmetal',(3,0,0),bev=.005,seg=2); box((.03,.08,.012),(0,.448,-.155),'polymer',(3,0,0),bev=.004)
for i in range(3): box((.0275,.05,.004),(0,.446,-.085-i*.02),'gunmetal',(3,0,0),bev=.001,seg=1)

model('gun_lmg')
box((.056,.3,.062),(0,.37,-.002),'gunmetal',bev=.007,seg=3); box((.058,.17,.018),(0,.395,.026),'gunmetal',bev=.006,seg=2); box((.044,.2,.04),(0,.34,-.046),'polymer',bev=.007,seg=3); rail(.26,10,.037)
box((.054,.19,.05),(0,.6,-.004),'polymer',bev=.012,seg=3); slots(.53,6,.029,.0275,.002); barrel(.52,.86,.0125,.006)
for i in range(9): lathe([(.0125,0),(.0155,.002),(.0155,.007),(.0125,.009)],(0,.705+i*.014,.006),'gunmetal',(-90,0,0),18)
cyl(.008,.17,(0,.77,-.02),'gunmetal',(90,0,0),n=16); box((.024,.02,.05),(0,.845,-.004),'gunmetal',bev=.004); tube([(-.02,.5,.04),(-.03,.5,.07),(-.03,.56,.075),(-.02,.57,.045)],.0055,'gunmetal',n=8)
port(.33,.002,.0285); pins((.27,.46),-.04,.0225); grip()
box((.04,.2,.036),(0,.16,0),'polymer',bev=.012,seg=3); box((.04,.06,.13),(0,.075,-.034),'polymer',bev=.012,seg=3); box((.03,.1,.03),(0,.14,-.045),'polymer',(-22,0,0),bev=.008); box((.043,.012,.134),(0,.042,-.034),'rubber',bev=.004)
for s in(-1,1): tube([(s*.012,.83,-.03),(s*.03,.74,-.045),(s*.034,.6,-.05)],.005,'gunmetal',n=8); cyl(.0075,.022,(s*.034,.59,-.05),'rubber',(90,0,0),n=12)
front('lmg',.26+10*.0138,8,.037)
model('mag_lmg'); box((.075,.13,.12),(-.012,.41,-.125),'helmet',bev=.012,seg=3); box((.079,.02,.1),(-.012,.41,-.125),'helmet',bev=.004,seg=1); box((.03,.06,.03),(0,.41,-.062),'helmet',bev=.006)
for i in range(7): cyl(.0042,.045,(-.038-.001*i,.41,-.056+i*.0098),'brass',(90,0,0),n=10); cyl(.0032,.02,(-.038-.001*i,.44,-.056+i*.0098),'steel',(90,0,0),n=8,r2=.001)

def slide(y,l,h=.034,w=.03):
    box((w,l,h),(0,y,0),'gunmetal',bev=.005,seg=3)
def pgrip(m='polymer'): box((.03,.046,.11),(0,.272,-.085),m,(-14,0,0),bev=.01,seg=3); [box((.0312,.034,.0024),(0,.276-i*.0033,-.06-i*.0125),m,(-14,0,0),bev=.0008,seg=1) for i in range(6)]; tube([(0,.3,-.04),(0,.31,-.066),(0,.335,-.07),(0,.36,-.064),(0,.365,-.04)],.003,m,n=6); box((.006,.008,.022),(0,.322,-.05),'steel',(-14,0,0),bev=.002,seg=1)
def irons(y1,z=.0215):
    for s in(-1,1): box((.005,.008,.011),(s*.0075,.272,z),'gunmetal',bev=.001,seg=1)
    box((.004,.008,.011),(0,y1,z),'gunmetal',bev=.001,seg=1); cyl(.0018,.002,(0,y1-.0045,z+.0015),'dot',(90,0,0),n=8)
model('gun_pistol'); slide(.36,.2); box((.027,.17,.024),(0,.355,-.028),'polymer',bev=.004); port(.375,.008,.0148)
for i in range(6): box((.0315,.004,.024),(0,.275+i*.009,.0),'gunmetal',bev=.0005,seg=1)
box((.02,.06,.006),(0,.41,-.041),'polymer',bev=.001,seg=1); pgrip(); cyl(.0065,.01,(0,.462,.002),'gunmetal',(90,0,0),n=16); irons(.45)
model('mag_pistol'); box((.022,.034,.012),(0,.258,-.142),'gunmetal',(-14,0,0),bev=.003,seg=1); box((.02,.03,.09),(0,.268,-.09),'steel',(-14,0,0),bev=.002,seg=1)

model('gun_autopistol'); slide(.355,.21,.04,.032); box((.028,.2,.028),(0,.365,-.032),'polymer',bev=.004)
for i in range(5): box((.0335,.005,.026),(0,.268+i*.011,0),'gunmetal',bev=.0006,seg=1)
for i in range(4): box((.022,.008,.002),(0,.405+i*.013,.0205),'rubber',bev=.0006,seg=1)
port(.355,.01,.0158); pgrip(); cyl(.0085,.05,(0,.48,.003),'gunmetal',(90,0,0),n=18); lathe([(.0085,0),(.0125,.003),(.0125,.03),(.0105,.033),(.006,.033),(.006,.02),(0,.02)],(0,.485,.003),'gunmetal',(-90,0,0),20); irons(.445,.0245); box((.024,.06,.012),(0,.43,-.05),'polymer',bev=.003)
model('mag_autopistol'); box((.021,.033,.19),(0,.246,-.142),'gunmetal',(-14,0,0),bev=.003,seg=1); box((.025,.038,.012),(0,.224,-.234),'polymer',(-14,0,0),bev=.004)

model('gun_revolver'); box((.018,.09,.075),(0,.335,-.014),'chrome',bev=.006,seg=3); cyl(.0098,.13,(0,.43,.006),'chrome',(90,0,0),n=22); box((.014,.12,.018),(0,.43,-.013),'chrome',bev=.004,seg=2); box((.008,.13,.008),(0,.425,.0185),'chrome',bev=.002,seg=1)
lathe([(.0095,0),(.0095,.002),(.0045,.002),(.0045,-.02),(0,-.02)],(0,.495,.006),'gunmetal',(-90,0,0),20); box((.004,.014,.01),(0,.482,.0255),'brickred',bev=.001,seg=1)
box((.012,.018,.024),(0,.284,.018),'gunmetal',(30,0,0),bev=.003); box((.014,.03,.012),(0,.3,.022),'chrome',bev=.003); box((.027,.044,.105),(0,.268,-.082),'walnut',(-20,0,0),bev=.013,seg=3); tube([(0,.3,-.045),(0,.31,-.068),(0,.335,-.072),(0,.36,-.064),(0,.366,-.044)],.0032,'chrome',n=8); box((.006,.007,.024),(0,.326,-.05),'steel',(-10,0,0),bev=.002,seg=1)
for s in(-1,1): box((.005,.008,.009),(s*.0065,.292,.029),'gunmetal',bev=.001,seg=1)
model('mag_revolver'); lathe([(0,0),(.019,0),(.0205,.003),(.0205,.044),(.0185,.048),(0,.048)],(0,.312,-.004),'chrome',(-90,0,0),30)
for i in range(6): a=R(60*i+30); box((.006,.03,.005),(.0205*math.cos(a),.342,-.004+.0205*math.sin(a)),'gunmetal',(0,-math.degrees(a)+90,0),bev=.002,seg=1)

# ---- what goes on them. A sight's foot is at the origin and you look through it 33 mm up.
def ring(hw,hh,cut,c,y0,y1,m,p=.6):
    ho=[(hw*math.copysign(abs(math.cos(a))**p,math.cos(a)),hh*math.copysign(abs(math.sin(a))**p,math.sin(a))+c) for a in np.linspace(0,2*math.pi,40,endpoint=False)]; hi=[(x*cut[0],(q-c)*cut[1]+c) for x,q in ho]
    o=poly(ho,y0,y1,m,[hi]); bv=o.modifiers.new('b','BEVEL'); bv.width=.0014; bv.segments=2; bv.limit_method='ANGLE'; apply_mods(o); flat_keep(o,45); return o
model('sight_dot'); box((.03,.062,.012),(0,0,.006),'gunmetal',bev=.003); ring(.0225,.0205,(.86,.85),.033,.008,.032,'polymer'); box((.034,.04,.014),(0,-.008,.0145),'polymer',bev=.004); cyl(.006,.008,(.021,-.006,.017),'gunmetal',(0,90,0),n=16)
model('sight_holo'); box((.032,.09,.012),(0,-.004,.006),'gunmetal',bev=.003); box((.036,.07,.016),(0,-.012,.013),'gunmetal',bev=.004); ring(.027,.0215,(.87,.84),.0345,.012,.042,'gunmetal',.34); box((.005,.03,.024),(.0265,.02,.021),'gunmetal',bev=.002); box((.005,.03,.024),(-.0265,.02,.021),'gunmetal',bev=.002)
for s in(-1,1): cyl(.0045,.004,(s*.0075,-.0475,.013),'rubber',(90,0,0),n=12)
cyl(.008,.006,(.0195,-.02,.008),'gunmetal',(0,90,0),n=16)
model('sight_scope'); box((.03,.07,.012),(0,0,.006),'gunmetal',bev=.003); box((.02,.05,.024),(0,0,.02),'gunmetal',bev=.003)
lathe([(.0185,-.036),(.0212,-.038),(.0225,-.036),(.0225,-.024),(.0205,-.02),(.0205,.012),(.0235,.02),(.0235,.038),(.022,.04),(.0208,.038),(.0208,-.034),(.0185,-.036)],(0,0,.047),'gunmetal',(-90,0,0),36); lathe([(.0187,-.0355),(.0195,.012),(.0207,.0385),(.0209,.0385),(.0197,.012),(.0189,-.0355),(.0187,-.0355)],(0,0,.047),'scopeblack',(-90,0,0),36); cyl(.0085,.012,(0,-.002,.0725),'gunmetal',n=20); cyl(.0085,.012,(.0255,-.002,.047),'gunmetal',(0,90,0),n=20); cyl(.0095,.006,(0,-.002,.0805),'polymer',n=20)
model('muzzle_suppressor'); lathe([(.006,0),(.014,0),(.0175,.004),(.0175,.03),(.0165,.032),(.0165,.036),(.0175,.038),(.0175,.158),(.016,.163),(.0055,.163),(.0055,.14),(0,.14)],(0,-.03,0),'gunmetal',(-90,0,0),32)
model('muzzle_brake'); lathe([(.006,0),(.0135,.002),(.0145,.006),(.0145,.016),(.011,.018),(.011,.024),(.0145,.026),(.0145,.036),(.011,.038),(.011,.044),(.0145,.046),(.0145,.058),(.013,.06),(.0062,.06),(.0062,.04),(0,.04)],(0,-.02,0),'steel',(-90,0,0),28)
model('grip_vertical'); box((.022,.04,.012),(0,0,-.006),'polymer',bev=.003); lathe([(0,0),(.013,0),(.0155,.004),(.0135,.03),(.014,.055),(.0155,.075),(.013,.082),(0,.082)],(0,0,-.092),'polymer',n=22)
model('grip_laser'); box((.024,.052,.022),(0,0,.011),'polymer',bev=.004); box((.012,.012,.003),(0,-.014,.0235),'rubber',bev=.001,seg=1); cyl(.0055,.006,(.004,.027,.011),'gunmetal',(90,0,0),n=16); cyl(.0032,.002,(.004,.031,.011),'dot',(90,0,0),n=10,bev=.0003)
model('grip_stop'); box((.022,.075,.01),(0,0,-.005),'polymer',bev=.003); box((.02,.05,.034),(0,.014,-.022),'polymer',(-32,0,0),bev=.009,seg=3)

# ---- gear. Stands on z = 0.
model('flash'); lathe([(0,0),(.019,0),(.021,.003),(.021,.01),(.019,.013),(.019,.1),(.021,.103),(.021,.11),(.018,.114),(.009,.116),(.009,.126),(0,.126)],(0,0,0),'gunmetal',n=26)
for k in range(3):
    for i in range(8): a=R(45*i+22*k); cyl(.0042,.002,(.0186*math.cos(a),.0186*math.sin(a),.032+.025*k),'rubber',(0,90,math.degrees(a)),n=10,bev=.0003)
box((.008,.012,.02),(0,0,.134),'steel',bev=.002); box((.009,.004,.085),(.021,0,.1),'steel',(0,-8,0),bev=.001,seg=1); tube([(-.01+.012*math.cos(a),.0,.138+.012*math.sin(a)) for a in np.linspace(0,2*math.pi,14,endpoint=False)],.0012,'steel',n=5,closed=True)
model('smoke'); lathe([(0,0),(.028,0),(.03,.003),(.03,.112),(.028,.116),(.012,.118),(.01,.128),(0,.128)],(0,0,0),'helmet',n=30); lathe([(.0302,.07),(.0306,.07),(.0306,.088),(.0302,.088)],(0,0,0),'white',n=30)
for i in range(4): a=R(90*i+45); cyl(.004,.002,(.018*math.cos(a),.018*math.sin(a),.1175),'rubber',n=10,bev=.0003)
box((.009,.013,.022),(0,0,.136),'steel',bev=.002); box((.01,.004,.1),(.031,0,.096),'steel',(0,-6,0),bev=.001,seg=1); tube([(-.012+.013*math.cos(a),.0,.14+.013*math.sin(a)) for a in np.linspace(0,2*math.pi,14,endpoint=False)],.0013,'steel',n=5,closed=True)
model('frag'); lathe([(0,0),(.012,.001),(.024,.01),(.0315,.028),(.0325,.042),(.029,.058),(.019,.07),(.011,.074),(.011,.082),(0,.082)],(0,0,0),'helmet',n=30); lathe([(.0322,.036),(.0332,.037),(.0332,.04),(.0322,.041)],(0,0,0),'helmet',n=30); lathe([(.0245,.0655),(.0235,.069),(.0228,.0685),(.0236,.065)],(0,0,0),'brickyellow',n=30)
box((.009,.013,.02),(0,0,.09),'steel',bev=.002); tube([(.004,0,.1),(.022,0,.098),(.034,0,.075),(.0365,0,.04)],.0028,'steel',n=6); tube([(-.012+.013*math.cos(a),.0,.092+.013*math.sin(a)) for a in np.linspace(0,2*math.pi,14,endpoint=False)],.0013,'steel',n=5,closed=True)
model('ram'); lathe([(0,0),(.052,0),(.056,.004),(.056,.03),(.044,.038),(.04,.05),(.04,.5),(.036,.51),(0,.51)],(0,-.26,.08),'redenamel',(-90,0,0),30)
for y in(-.1,.15): tube([(0,y-.05,.118),(0,y-.045,.165),(0,y+.045,.165),(0,y+.05,.118)],.009,'gunmetal',n=8)
model('mic'); lathe([(0,0),(.03,0),(.033,.004),(.033,.012),(.024,.018),(.01,.02),(0,.02)],(0,.03,.07),'gunmetal',(90,0,0),28); lathe([(.026,-.002),(.033,-.002),(.034,.002),(.026,.003)],(0,.03,.07),'rubber',(90,0,0),28); tube([(0,.01,.07),(0,-.03,.075),(.03,-.05,.05),(.06,-.04,.03)],.0028,'rubber',n=6); box((.06,.03,.09),(.085,-.03,.045),'polymer',bev=.007,seg=3); box((.042,.002,.024),(.085,-.0455,.062),'screen',bev=0); box((.03,.002,.003),(.085,-.0468,.062),'display',bev=0); cyl(.006,.006,(.07,-.046,.028),'gunmetal',(90,0,0),n=14); cyl(.006,.006,(.1,-.046,.028),'gunmetal',(90,0,0),n=14)
model('spikes')
r2=random.Random(5); tips=[V((0,0,1)),V((.943,0,-.333)),V((-.471,.816,-.333)),V((-.471,-.816,-.333))]
for i in range(16):
    a=r2.uniform(0,6.28); rr=.58*math.sqrt(r2.uniform(.02,1)); c=V((rr*math.cos(a),rr*math.sin(a),.017)); q=M.Rotation(r2.uniform(0,6.28),3,'Z')
    for t in tips: d=q@t; e=d.to_track_quat('Z','Y').to_euler(); lathe([(0,0),(.0046,0),(.0038,.03),(0,.05)],c+d*.0,'steel',[math.degrees(v) for v in e],6,ang=20)
model('firstaid'); box((.24,.15,.1),(0,0,.052),'redenamel',bev=.03,seg=4); box((.242,.152,.006),(0,0,.056),'black',bev=.002,seg=1); tube([(-.05,0,.1),(-.045,0,.128),(.045,0,.128),(.05,0,.1)],.006,'black',n=8); box((.074,.003,.024),(0,-.0752,.028),'white',bev=0); box((.024,.004,.074),(0,-.0754,.052),'white',bev=0); box((.074,.004,.024),(0,-.0754,.052),'white',bev=0); box((.008,.006,.014),(.09,-.076,.054),'steel',bev=.001,seg=1)
model('extinguisher'); lathe([(0,0),(.055,0),(.06,.006),(.06,.27),(.052,.31),(.026,.335),(.017,.34),(.017,.36),(0,.36)],(0,0,0),'redenamel',n=36); lathe([(.0602,.1),(.0606,.1),(.0606,.2),(.0602,.2)],(0,0,0),'white',n=36); box((.03,.045,.03),(0,0,.37),'gunmetal',bev=.005); box((.02,.12,.008),(0,-.045,.395),'gunmetal',(8,0,0),bev=.003); box((.02,.11,.008),(0,-.045,.372),'gunmetal',(-4,0,0),bev=.003); cyl(.013,.01,(.02,0,.37),'brass',(0,90,0),n=18); tube([(0,.02,.37),(0,.07,.36),(0,.085,.28),(0,.078,.16)],.008,'rubber',n=8); lathe([(.008,0),(.011,.01),(.017,.08),(.015,.08),(.008,.02)],(0,.078,.17),'rubber',(180,0,0),18)
model('wedge'); w=box((.07,.16,.05),(0,0,.025),'brickyellow',bev=.004)
for v in w.data.vertices:
    if v.co.z>0: v.co.z=.025-(.04*(v.co.y+.08)/.16)
for i in range(5): box((.066,.006,.004),(0,-.055+i*.024,.0475-i*.006),'rubber',(-14,0,0),bev=.001,seg=1)
box((.03,.03,.012),(0,-.075,.03),'gunmetal',bev=.003)
model('tripwire')
for s in(-1,1): cyl(.005,.16,(s*.6,0,.08),'steel',n=10); cyl(.011,.006,(s*.6,0,.003),'steel',n=12)
cyl(.0011,1.2,(0,0,.13),'steel',(0,90,0),n=5,bev=0.0003); lathe([(0,0),(.021,0),(.022,.004),(.022,.1),(.02,.104),(.008,.106),(.008,.116),(0,.116)],(.57,.0,.03),'gunmetal',n=22); box((.05,.012,.012),(.585,0,.1),'black',bev=.002,seg=1); box((.05,.012,.012),(.585,0,.05),'black',bev=.002,seg=1)

tot=0
for g,L in OBJ.items():
    for o in L: boxuv(o.data,None,grain=True)
    for o in L: o.data.transform(o.matrix_world); o.matrix_world=M()
    for o in bpy.context.view_layer.objects: o.select_set(False)
    for o in L: o.select_set(True)
    bpy.context.view_layer.objects.active=L[0]
    if len(L)>1: bpy.ops.object.join()
    j=bpy.context.view_layer.objects.active; j.name=g; j.data.name=g; n=sum(len(p.vertices)-2 for p in j.data.polygons); tot+=n; print(g,n,end='; ')
    for k in list(j.keys()): del j[k]
print('\nTOTAL',tot)
os.makedirs('out',exist_ok=True)
bpy.ops.export_scene.gltf(filepath='./out/gear.glb',export_format='GLB',export_yup=True,export_apply=False,export_animations=False,export_materials='EXPORT',export_image_format='NONE',export_tangents=False)
