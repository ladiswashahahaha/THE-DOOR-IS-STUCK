import bpy,bmesh,math,random,json
import numpy as np
from mathutils import Vector as V, Matrix as M, Euler, noise as mn
R=math.radians
MATS={}
# name: (texture, metres per tile, tint, rough mult, metal, normal strength)
DEF=dict(
 floor=('floor',1.6,(1,1,1),1,0,1), wallpaper=('wallpaper',1.05,(1,1,1),1,0,.6), paint=('paint',1,(1,1,1),1,0,.5), trim=('paint',.8,(.86,.85,.8),.9,0,.4),
 ceil=('ceil',1.2,(1,1,1),1,0,.8), gyp=('gyp',.7,(1,1,1),1,0,1.2), kwall=('paint',1,(.62,.72,.70),1.2,0,.6), tile=('tile',1.2,(1,1,1),1,0,1),
 walnut=('walnut',.7,(1,1,1),1,0,.6), pine=('pine',.6,(1,1,1),1,0,1), pineold=('pine',.6,(.55,.48,.42),1.1,0,1.2), insul=('insul',.45,(1,1,1),1,0,1.5),
 linen=('linen',.5,(1,1,1),1,0,.8), gingham=('gingham',.16,(1,1,1),1,0,1), mustard=('mustard',.5,(1,1,1),1,0,.8), rug=('rug',1.1,(1,1,1),1,0,1),
 cordura=('cordura',.22,(1,1,1),1,0,1), black=('cordura',.22,(.36,.37,.4),1,0,1), cloth=('cloth',.35,(1,1,1),1,0,1), polymer=('polymer',.25,(1,1,1),1,0,1), helmet=('polymer',.3,(1.9,1.95,1.6),1.15,0,1),
 steel=('steel',.6,(1,1,1),1,1,1), bluesteel=('steel',.6,(.55,.6,.66),1.1,1,1), gunmetal=('gunmetal',.3,(1.5,1.5,1.55),.95,1,1), brass=('brass',.3,(1,1,1),1,1,1), enamel=('enamel',.8,(1,1,1),1,0,.4),
 mint=('enamel',.8,(.42,.63,.57),1,0,.4), redenamel=('enamel',.3,(.55,.07,.05),.8,0,.3), ceramic=('ceramic',.4,(1,1,1),1,0,.3), bluecer=('ceramic',.4,(.16,.26,.42),1,0,.3), gnomered=('ceramic',.4,(.55,.08,.06),2.2,0,.6), gnomeblue=('ceramic',.4,(.1,.2,.4),2.2,0,.6), skin=('ceramic',.4,(.85,.55,.42),2.4,0,.6),
 crust=('gyp',.16,(.72,.36,.1),.6,0,2.4), curtain=('linen',.6,(.42,.2,.16),1,0,.8), glassdark=(None,1,(.012,.014,.018),.06,0,0), rubber=(None,1,(.02,.02,.022),.7,0,0), tape=('linen',.3,(.95,.87,.6),.8,0,.4),
 gold=('brass',.4,(.85,.75,.6),1.3,1,1))
EM=dict(bulb=((1,.62,.28),45),fridgelight=((.72,.9,1),16),tube=((.75,.92,1),10),led=((1,.05,.02),30),nightsky=((.10,.17,.32),1.1),dot=((1,.03,.02),12))
IMG={}
def img(p,nc=False):
    if p not in IMG:
        i=bpy.data.images.load(bpy.path.abspath('./out/tex/'+p)); 
        if nc: i.colorspace_settings.name='Non-Color'
        IMG[p]=i
    return IMG[p]
def mat(n):
    if n in MATS: return MATS[n]
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; L=nt.links.new
    if n in EM:
        c,s=EM[n]; b.inputs['Emission Color'].default_value=(*c,1); b.inputs['Emission Strength'].default_value=s; b.inputs['Base Color'].default_value=(0,0,0,1)
    elif n in('portrait','stencil','dust'):
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=img(n+'_c.webp'); L(t.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.55 if n=='portrait' else .95
        if n!='portrait': L(t.outputs[1],b.inputs['Alpha'])
    else:
        t,sc,tint,r,me,ns=DEF[n]; b.inputs['Metallic'].default_value=me
        if t is None: b.inputs['Base Color'].default_value=(*tint,1); b.inputs['Roughness'].default_value=r
        else:
            a=nt.nodes.new('ShaderNodeTexImage'); a.image=img(t+'_c.webp'); x=nt.nodes.new('ShaderNodeVectorMath'); x.operation='MULTIPLY'; x.inputs[1].default_value=tint
            L(a.outputs[0],x.inputs[0]); L(x.outputs[0],b.inputs['Base Color'])
            q=nt.nodes.new('ShaderNodeTexImage'); q.image=img(t+'_r.webp',True); s=nt.nodes.new('ShaderNodeSeparateColor'); mu=nt.nodes.new('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.inputs[1].default_value=r
            L(q.outputs[0],s.inputs[0]); L(s.outputs[1],mu.inputs[0]); L(mu.outputs[0],b.inputs['Roughness'])
            w=nt.nodes.new('ShaderNodeTexImage'); w.image=img(t+'_n.webp',True); nm=nt.nodes.new('ShaderNodeNormalMap'); nm.inputs[0].default_value=ns; nm.uv_map='UVMap'; L(w.outputs[0],nm.inputs[1]); L(nm.outputs[0],b.inputs['Normal'])
    MATS[n]=m; return m
OBJ={}   # group -> objects
G=['arch']
def grp(g): G[0]=g
def mk(me,m,name='o',smooth=True,uv='box',up=None):
    """register mesh: UVs from the longest side (grain) or the world, then into the group"""
    o=bpy.data.objects.new(name,me); bpy.context.scene.collection.objects.link(o)
    if m: 
        me.materials.clear(); me.materials.append(mat(m))
    o['uv']=uv; OBJ.setdefault(G[0],[]).append(o)
    if smooth: me.shade_smooth()
    return o
def boxuv(me,world=None,grain=True):
    if 'UVMap' not in me.uv_layers: me.uv_layers.new(name='UVMap')
    uvl=me.uv_layers['UVMap'].data; vs=np.array([v.co[:] for v in me.vertices]); 
    if len(vs)==0: return
    if world is not None: vs=np.array([(world@v.co)[:] for v in me.vertices])
    ext=vs.max(0)-vs.min(0); L=int(ext.argmax()); off=(random.random(),random.random()) if grain else (0,0)
    for p in me.polygons:
        mt=me.materials[p.material_index].name; sc=DEF[mt][1] if mt in DEF else 1
        n=p.normal if world is None else (world.to_3x3()@p.normal); a=int(np.argmax(np.abs(np.array(n[:]))))
        ax=[i for i in range(3) if i!=a]
        if grain and L in ax and ax[0]!=L: ax=ax[::-1]
        for li in p.loop_indices:
            c=vs[me.loops[li].vertex_index]; uvl[li].uv=(c[ax[0]]/sc+off[0],c[ax[1]]/sc+off[1])
def apply_mods(o):
    dg=bpy.context.evaluated_depsgraph_get(); dg.update(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me; return o
def place(o,loc=(0,0,0),rot=(0,0,0),parent=None):
    o.matrix_world=(parent or M())@M.LocRotScale(V(loc),Euler([R(a) for a in rot]),None); return o
PAR=[None]
def box(size,loc,m,rot=(0,0,0),bev=.004,seg=2,taper=None,name='box',sub=None,jit=0):
    bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts:
        v.co=V((v.co.x*size[0],v.co.y*size[1],v.co.z*size[2]))
        if taper and v.co.z>0: v.co.x*=taper[0]; v.co.y*=taper[1]
    if jit:
        for v in bm.verts: v.co+=V((random.gauss(0,jit),random.gauss(0,jit),random.gauss(0,jit)))
    if bev: bmesh.ops.bevel(bm,geom=bm.edges[:]+bm.verts[:],offset=min(bev,min(size)*.45),segments=seg,affect='EDGES',profile=.6)
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o=mk(me,m,name); flat_keep(o); return place(o,loc,rot,PAR[0])
def flat_keep(o,ang=38):
    me=o.data; me.shade_smooth()
    try: me.set_sharp_from_angle(angle=R(ang))
    except Exception: pass
def lathe(prof,loc,m,rot=(0,0,0),n=40,name='lathe',ang=50):
    bm=bmesh.new(); rings=[]
    for r,z in prof: rings.append([bm.verts.new((r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),z)) for i in range(n)] if r>1e-5 else [bm.verts.new((0,0,z))])
    for a,b in zip(rings,rings[1:]):
        for i in range(n):
            j=(i+1)%n
            if len(a)==1 and len(b)==1: continue
            f=[a[0],b[j],b[i]] if len(a)==1 else [a[i],a[j],b[0]] if len(b)==1 else [a[i],a[j],b[j],b[i]]
            bm.faces.new(f)
    if len(rings[0])>1 and prof[0][0]>1e-5: bm.faces.new(rings[0][::-1]) if prof[0]!=prof[-1] else None
    if len(rings[-1])>1 and prof[-1][0]>1e-5 and prof[0]!=prof[-1]: bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o=mk(me,m,name); flat_keep(o,ang); return place(o,loc,rot,PAR[0])
def cyl(r,h,loc,m,rot=(0,0,0),n=28,bev=.002,r2=None): 
    r2=r2 or r; b=min(bev,r*.4,h*.4); return lathe([(0,-h/2),(r-b,-h/2),(r,-h/2+b),(r2,h/2-b),(r2-b,h/2),(0,h/2)],loc,m,rot,n)
def tube(pts,r,m,n=10,closed=False,name='tube'):
    cu=bpy.data.curves.new(name,'CURVE'); cu.dimensions='3D'; sp=cu.splines.new('NURBS'); sp.points.add(len(pts)-1)
    for p,q in zip(sp.points,pts): p.co=(*q,1)
    sp.use_endpoint_u=True; sp.order_u=3; sp.use_cyclic_u=closed; cu.bevel_depth=r; cu.bevel_resolution=max(1,n//4); cu.resolution_u=6; cu.use_fill_caps=True
    t=bpy.data.objects.new('t',cu); bpy.context.scene.collection.objects.link(t); dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(t.evaluated_get(dg)); bpy.data.objects.remove(t)
    return place(mk(me,m,name),parent=PAR[0])
def blob(parts,m,vox=.012,smooth=6,disp=0,dscale=9,name='blob',dec=1.0,fold=0):
    """organic form: spheres swept along bones, fused, smoothed, wrinkled. parts: [(p0,r0,p1,r1[,squash]),...]"""
    bm=bmesh.new()
    for q in parts:
        a,ra,b,rb=V(q[0]),q[1],V(q[2]),q[3]; sq=q[4] if len(q)>4 else None; d=(b-a); k=max(1,int(d.length/(min(ra,rb)*.35)))
        rot=q[5] if len(q)>5 else None
        for i in range(k+1):
            t=i/k; r=ra+(rb-ra)*t; mt=M.Translation(a+d*t)
            if sq: mt=mt@(Euler([R(x) for x in rot]).to_matrix().to_4x4() if rot else M())@M.Diagonal((*sq,1))
            bmesh.ops.create_icosphere(bm,subdivisions=2,radius=r,matrix=mt)
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o=mk(me,m,name)
    r=o.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=vox; r.use_smooth_shade=True
    s=o.modifiers.new('s','SMOOTH'); s.factor=.5; s.iterations=smooth; apply_mods(o)
    if disp:
        me=o.data; ns=[v.normal.copy() for v in me.vertices]
        for v,nn in zip(me.vertices,ns):
            p=v.co*dscale; w=mn.noise(p+V((mn.noise(p*.7),0,mn.noise(p*.5+V((5,1,2)))))*1.6); rid=1-abs(w)*2.2; v.co+=nn*disp*(rid*.8+mn.noise(p*2.3)*.4)
    if dec<1: d=o.modifiers.new('d','DECIMATE'); d.ratio=dec; apply_mods(o)
    o.data.materials.clear(); o.data.materials.append(mat(m)); o.data.shade_smooth(); return place(o,parent=PAR[0])
def poly(outline,y0,y1,m,holes=[],name='poly',axis='xz',smooth=False):
    """slab cut from an outline with ragged holes. outline is in x,z ; thickness along y"""
    from mathutils.geometry import delaunay_2d_cdt
    pts=[];edges=[]
    for ring in [outline]+holes:
        s=len(pts); pts+= [V(p) for p in ring]; edges+=[(s+i,s+(i+1)%len(ring)) for i in range(len(ring))]
    vs,es,fs,*_=delaunay_2d_cdt(pts,edges,[],0,1e-5)
    def inside(p,ring):
        c=False
        for i in range(len(ring)):
            a,b=ring[i],ring[i-1]
            if (a[1]>p[1])!=(b[1]>p[1]) and p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0]: c=not c
        return c
    bm=bmesh.new(); A=[bm.verts.new((v.x,y0,v.y)) for v in vs]
    for f in fs:
        c=sum((V(vs[i]) for i in f),V((0,0)))/len(f)
        if inside(c,outline) and not any(inside(c,h) for h in holes):
            try: bm.faces.new([A[i] for i in f])
            except ValueError: pass
    bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
    ex=bmesh.ops.extrude_face_region(bm,geom=bm.faces[:]); bmesh.ops.translate(bm,verts=[g for g in ex['geom'] if isinstance(g,bmesh.types.BMVert)],vec=(0,y1-y0,0))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); return mk(me,m,name,smooth=smooth)
def ragged(ring,step,amp,seed,push=0):
    """turns an outline into a broken edge"""
    r=random.Random(seed); out=[]; c=V((sum(p[0] for p in ring)/len(ring),sum(p[1] for p in ring)/len(ring)))
    for i in range(len(ring)):
        a,b=V(ring[i]),V(ring[(i+1)%len(ring)]); k=max(1,int((b-a).length/step)); n=V((-(b-a).y,(b-a).x)).normalized()
        for j in range(k):
            p=a.lerp(b,(j+r.uniform(-.3,.3)*(j>0))/k); d=(p-c).normalized(); s=mn.noise(V((p.x*3.1,p.y*3.1,seed)))*amp*1.4+r.uniform(-1,1)*amp*.45
            out.append(p+d*(s+push))
    return [(p.x,p.y) for p in out]
