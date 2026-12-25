"""Kitchen, bathroom and utility pieces nobody scanned: modelled here, then worn, dirtied and photographed flat (baked) so they match the scans.
Run with Blender's Python: python3 fitted.py OUT_FOLDER   and then furniture.py, which picks up OUT/fitted.blend and OUT/sheet_{0,1,2}_{c,n,r}.png."""
import bpy, bmesh, sys, os, math
from mathutils import Matrix as MX, Vector as V
OUT = sys.argv[1]; HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/assets/tex/'; os.makedirs(OUT, exist_ok=True); SIZE = int(os.environ.get('SIZE', 1016))
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; mats, ends, order = {}, {}, []

def material(name, colour, rough, metal=0, vary=.18, grime=.7, edge=None, chips=.5, bump=.15, grain=None, streak=0):
    """Colour with patches, dirt in the corners and near the floor, and edges rubbed down to what is below."""
    m = bpy.data.materials.new(name); m.use_nodes = True; T = m.node_tree; N, L = T.nodes, T.links; N.clear(); mats[name] = m; order.append(m)
    def node(kind, **kw):
        n = N.new('ShaderNode' + kind)
        for k, v in kw.items(): setattr(n, k, v)
        return n
    def calc(op, a, b=0., c=None):
        n = node('Math', operation=op, use_clamp=op in ('SUBTRACT', 'MULTIPLY_ADD'))
        for i, x in enumerate((a, b, c)):
            if x is None: continue
            if isinstance(x, (int, float)): n.inputs[i].default_value = x
            else: L.new(x, n.inputs[i])
        return n.outputs[0]
    def span(x, a, b): n = node('MapRange', interpolation_type='SMOOTHSTEP'); L.new(x, n.inputs[0]); n.inputs[1].default_value = a; n.inputs[2].default_value = b; return n.outputs[0]
    def mix(f, a, b, how='MIX'):
        n = node('MixRGB', blend_type=how); 
        for i, x in enumerate((f, a, b)):
            if isinstance(x, (int, float)): n.inputs[i].default_value = (x, x, x, 1) if i else x
            elif isinstance(x, tuple): n.inputs[i].default_value = (*x, 1)
            else: L.new(x, n.inputs[i])
        return n.outputs[0]
    at = node('TexCoord').outputs['Object']
    def noise(scale, detail=4, stretch=None):
        w = at
        if stretch: q = node('Mapping'); q.inputs['Scale'].default_value = stretch; L.new(at, q.inputs[0]); w = q.outputs[0]
        n = node('TexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = detail; L.new(w, n.inputs['Vector']); return n.outputs[0]
    broad, fine, runs = noise(3.1), noise(38, 5), noise(9, 3, (1, 1, .09)); ao = node('AmbientOcclusion', samples=8); ao.inputs['Distance'].default_value = .07; deep = calc('SUBTRACT', 1., ao.outputs[1]); z = node('SeparateXYZ'); L.new(at, z.inputs[0]); low = calc('SUBTRACT', 1., span(z.outputs[2], 0., .3))
    if grain:
        i = node('TexImage', projection='BOX', projection_blend=.1, image=bpy.data.images.load(HERE + grain + '_c.webp', check_existing=True)); q = node('Mapping'); q.inputs['Scale'].default_value = (1.1, 1.1, 1.1); q.inputs['Rotation'].default_value = (0, 0, math.pi / 2); L.new(at, q.inputs[0]); L.new(q.outputs[0], i.inputs[0]); body = mix(1., i.outputs[0], colour, 'MULTIPLY')
    else: body = colour
    c = mix(1., body, mix(1., (1 - vary,) * 3, mix(span(broad, .3, .7), (0, 0, 0), (2 * vary,) * 3), 'ADD'), 'MULTIPLY')
    dirt = calc('MULTIPLY_ADD', deep, calc('ADD', .45, fine), calc('MULTIPLY', low, calc('MULTIPLY', span(broad, .3, .65), .8)))
    if streak: dirt = calc('ADD', dirt, calc('MULTIPLY', span(runs, .5, .75), streak))
    dirt = calc('MULTIPLY_ADD', dirt, grime, 0.); c = mix(dirt, c, mix(1., c, (.2, .16, .12), 'MULTIPLY')); r = calc('ADD', calc('ADD', rough, calc('MULTIPLY', calc('ADD', calc('MULTIPLY_ADD', broad, .6, calc('MULTIPLY', fine, .4)), -.5), .35)), calc('MULTIPLY', dirt, .25)); me = metal
    if edge:   # paint rubs off on edges first
        b = node('Bevel', samples=8); b.inputs[0].default_value = .006; g = node('NewGeometry'); d = node('VectorMath', operation='DOT_PRODUCT'); L.new(b.outputs[0], d.inputs[0]); L.new(g.outputs['True Normal'], d.inputs[1]); worn = calc('MULTIPLY', span(calc('SUBTRACT', 1., d.outputs['Value']), .02, .16), span(calc('ADD', calc('MULTIPLY', broad, .6), calc('MULTIPLY', fine, .5)), .68 - chips * .35, .78 - chips * .35)); c = mix(worn, c, edge[0]); r = mix(worn, r, edge[1]); me = mix(worn, metal, edge[2])
    orm = node('CombineColor'); orm.inputs[0].default_value = 1
    for i, x in ((1, r), (2, me)): L.new(x, orm.inputs[i]) if not isinstance(x, (int, float)) else setattr(orm.inputs[i], 'default_value', x)
    em = node('Emission', name='em'); L.new(c, em.inputs[0]) if not isinstance(c, tuple) else None; pr = node('BsdfPrincipled', name='pr'); u = node('Bump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = .002; L.new(calc('ADD', fine, calc('MULTIPLY', broad, 2.)), u.inputs['Height']); L.new(u.outputs[0], pr.inputs['Normal'])
    node('OutputMaterial', name='out'); node('TexImage', name='to'); ends[name] = {'c': c, 'r': orm.outputs[0]}
def show(m, what):
    T = m.node_tree; N = T.nodes
    if what == 'n': T.links.new(N['pr'].outputs[0], N['out'].inputs[0])
    else: T.links.new(ends[m.name][what], N['em'].inputs[0]); T.links.new(N['em'].outputs[0], N['out'].inputs[0])

WOOD = ((.33, .24, .16), .8, 0)
material('sage', (.15, .19, .16), .48, streak=.2, edge=WOOD, chips=.35); material('cream', (.44, .4, .33), .45, streak=.2, edge=WOOD, chips=.35); material('gap', (.012, .011, .01), .9, vary=0); material('top', (.8, .86, .86), .42, grain='walnut', grime=.5, edge=((.2, .13, .08), .7, 0), chips=.2)
material('steel', (.55, .55, .54), .3, 1, vary=.1, grime=.5, bump=.05); material('chrome', (.72, .73, .74), .12, 1, vary=.04, grime=.5, bump=.02); material('white', (.5, .51, .5), .3, vary=.05, grime=.8, edge=((.32, .3, .28), .5, .3), chips=.3, bump=.05, streak=.3); material('ceramic', (.56, .56, .53), .14, vary=.06, grime=.8, bump=.03, streak=.3)
material('black', (.02, .02, .022), .45, vary=.2, grime=.2); material('glass', (.012, .014, .017), .08, vary=.1, grime=.1, bump=.02); material('rubber', (.028, .028, .03), .85, vary=.3); material('bin', (.028, .05, .036), .55, vary=.35, grime=.5, edge=((.12, .14, .12), .8, 0), chips=.4, bump=.4, streak=.5)
material('locker', (.17, .21, .24), .42, vary=.16, edge=((.3, .27, .24), .5, .8), chips=.55, streak=.35); material('crate', (.4, .35, .28), .8, grain='pine', vary=.3, grime=1, edge=((.3, .24, .17), .9, 0), chips=.6, bump=.5); material('batten', (.32, .27, .21), .82, grain='pine', vary=.35, grime=1, edge=((.28, .22, .16), .9, 0), chips=.7, bump=.6); material('paper', (.55, .52, .44), .9, vary=.1); material('red', (.42, .03, .025), .4); material('blue', (.04, .1, .3), .4); material('seat', (.5, .48, .43), .26, vary=.04, grime=.6, bump=.02); material('print', (.2, .2, .22), .8, vary=.5)
index = {m.name: i for i, m in enumerate(order)}

parts = []   # (sheet, name, mesh)
class Part:
    def __init__(s, sheet, name): s.bm = bmesh.new(); s.name = name; parts.append((sheet, name, s.bm))
    def faces(s, mat, vs, fs, smooth=False):
        q = [s.bm.verts.new(v) for v in vs]
        for f in fs:
            try: g = s.bm.faces.new([q[i] for i in f]); g.material_index = index[mat]; g.smooth = smooth
            except ValueError: pass
        return q
    def box(s, mat, x0, x1, y0, y1, z0, z1, b=.002, omit=''):   # omit: sides nobody can see, b(ack) f(ront) d(own) u(p) l r
        n = bmesh.new(); bmesh.ops.create_cube(n, size=1); bmesh.ops.transform(n, matrix=MX.Translation(((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)) @ MX.Diagonal((x1 - x0, y1 - y0, z1 - z0, 1)), verts=n.verts)
        if b: bmesh.ops.bevel(n, geom=n.edges[:], offset=b, segments=1, affect='EDGES')
        n.normal_update(); d = {'b': (0, 1, 0), 'f': (0, -1, 0), 'd': (0, 0, -1), 'u': (0, 0, 1), 'l': (-1, 0, 0), 'r': (1, 0, 0)}; bmesh.ops.delete(n, geom=[f for f in n.faces if any(f.normal.dot(V(d[o])) > .5 for o in omit)], context='FACES'); s.add(n, mat)
    def add(s, n, mat, smooth=False):
        n.verts.index_update(); s.faces(mat, [v.co[:] for v in n.verts], [[v.index for v in f.verts] for f in n.faces], smooth); n.free()
    def rings(s, mat, rings, cap=(True, True), smooth=True, close=True):
        k = len(rings[0]); vs = [p for r in rings for p in r]; fs = [(i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j) for i in range(len(rings) - 1) for j in range(k if close else k - 1)]
        if cap[0]: fs.append(tuple(range(k))[::-1])
        if cap[1]: fs.append(tuple((len(rings) - 1) * k + j for j in range(k)))
        s.faces(mat, vs, fs, smooth)
    def front(s, mat, x0, x1, z0, z1, prof): s.rings(mat, [[(x0 + i, y, z0 + i), (x1 - i, y, z0 + i), (x1 - i, y, z1 - i), (x0 + i, y, z1 - i)] for i, y in prof], (False, True), False)   # a door or drawer facing you: (how far in from the edge, y)
    def loft(s, mat, sections, n=28, cap=(False, True)): s.rings(mat, [[(cx + rx * math.copysign(abs(math.cos(t)) ** (2 / p), math.cos(t)), cy + ry * math.copysign(abs(math.sin(t)) ** (2 / p), math.sin(t)), z) for t in (2 * math.pi * j / n for j in range(n))] for z, cx, cy, rx, ry, p in sections], cap)
    def tube(s, mat, pts, r, n=8, cap=(True, True)):
        P = [V(p) for p in pts]; R = []; up = V((0, 0, 1)) if abs((P[1] - P[0]).normalized().z) < .9 else V((1, 0, 0))
        for i, p in enumerate(P): d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); a = d.cross(up).normalized(); up = a.cross(d); q = r[i] if isinstance(r, (list, tuple)) else r; R.append([tuple(p + (a * math.cos(t) + up * math.sin(t)) * q) for t in (2 * math.pi * j / n for j in range(n))])
        s.rings(mat, R, cap)
    def lathe(s, mat, prof, at, axis='z', n=24, cap=(False, False)):   # prof: (radius, along)
        f = {'z': lambda r, t, h: (r * math.cos(t), r * math.sin(t), h), 'y': lambda r, t, h: (r * math.cos(t), -h, r * math.sin(t)), 'x': lambda r, t, h: (h, r * math.cos(t), r * math.sin(t))}[axis]; s.rings(mat, [[tuple(V(at) + V(f(max(r, 1e-5), 2 * math.pi * j / n, h))) for j in range(n)] for r, h in prof], cap)
    def bar(s, x0, x1, y, z, up=False, mat='steel'):   # a door handle
        a, b = ((x0, y, z), (x1, y, z)) if not up else ((x0, y, z), (x0, y, x1)); o = .03; s.tube(mat, [V(a) + V((0, -o, 0)), V(b) + V((0, -o, 0))], .006, 8); d = (V(b) - V(a)).normalized() * .02
        for p in (V(a) + d, V(b) - d): s.tube(mat, [p, p + V((0, -o, 0))], .005, 6, (False, False))

SHAKER = [(0, -.265), (0, -.287), (.002, -.289), (.058, -.289), (.062, -.281)]; SLAB = [(0, -.265), (0, -.287), (.002, -.289)]
def cabinet(name, kind, mat='sage', sheet=0, W=.6):
    p = Part(sheet, name); h = W / 2; p.box('gap', -h, h, -.264, .3, .1, .875, 0, 'bdulr'); p.box(mat, -h, h, -.225, .3, 0, .1, 0, 'bdulr'); g = .002
    if kind == 'drawers':
        for z0, z1 in ((.103, .4), (.404, .7), (.704, .872)): p.front(mat, -h + g, h - g, z0, z1, SHAKER if z1 < .8 else SLAB); p.bar(-.09, .09, -.289, z1 - (.03 if z1 < .8 else .08))
    else:
        p.front(mat, -h + g, h - g, .724, .872, SLAB); p.bar(-.09, .09, -.289, .798)
        if kind == 'door': p.front(mat, -h + g, h - g, .103, .72, SHAKER); p.bar(h - .032, .69, -.289, .52, True)
        else:
            for s in (-1, 1): p.front(mat, *sorted((s * g / 2, s * (h - g))), .103, .72, SHAKER); p.bar(s * .032, .69, -.289, .52, True)
    return p
cabinet('drawers', 'drawers'); cabinet('door', 'door'); cabinet('doors', 'doors', W=.65)
p = Part(0, 'side'); p.box('sage', 0, .02, -.288, .31, 0, .88, .001, 'bdur')
p = Part(0, 'top'); p.box('top', -1.2, 1.2, -.31, .31, .88, .92, .004, 'bd')
p = Part(0, 'islandtop'); p.box('top', -1.1, 1.1, -.475, .475, .895, .94, .005, 'd')
p = Part(0, 'sinktop'); a, b, c, d = -.02, .52, -.23, .17   # a hole in the top, and a steel basin hung in it
for x0, x1, y0, y1, o in ((-.65, a, -.31, .31, 'bdr'), (b, .65, -.31, .31, 'bdl'), (a, b, -.31, c, 'dlrb'), (a, b, d, .31, 'bdlrf')): p.box('top', x0, x1, y0, y1, .88, .92, 0, o)
def sq(i, z): return [(a + i, c + i, z), (b - i, c + i, z), (b - i, d - i, z), (a + i, d - i, z)]
def rr(i, z, r=.05, n=4): return [(cx + r * math.cos(t), cy + r * math.sin(t), z) for cx, cy, k in ((b - i - r, d - i - r, 0), (a + i + r, d - i - r, 1), (a + i + r, c + i + r, 2), (b - i - r, c + i + r, 3)) for t in (math.pi / 2 * (k + j / n) for j in range(n + 1))]
p.rings('steel', [rr(-.018, .9205), rr(-.016, .923), rr(.004, .923), rr(.01, .915), rr(.014, .79, .06), rr(.05, .755, .05)], (False, True)); p.lathe('gap', [(.03, .7565), (0, .757)], (.25, -.03, 0), n=12); p.lathe('chrome', [(.045, .7555), (.032, .758)], (.25, -.03, 0), n=16)
for k in range(6): p.box('steel', -.6 + k * .09, -.585 + k * .09, -.22, .16, .9205, .926, 0, 'd')   # draining grooves
p.tube('chrome', [(.25, .235, .92), (.25, .235, 1.16)] + [(.25, .235 - .085 * (1 - math.cos(t)), 1.16 + .085 * math.sin(t)) for t in (math.pi * i / 8 for i in range(1, 9))] + [(.25, .065, 1.11)], .012, 10); p.lathe('chrome', [(.028, .92), (.026, .95), (.014, .955)], (.25, .235, 0), n=14); p.tube('chrome', [(.262, .235, .985), (.32, .225, 1.0)], [.008, .005], 8)

p = Part(1, 'fridge'); W, D = .372, .30; p.box('white', -W, W, -.27, .335, .05, 1.9, .006, 'bdf'); p.box('black', -W + .02, W - .02, -.24, .3, 0, .05, 0, 'bdu')
for z0, z1 in ((.075, .67), (.682, 1.892)):
    p.box('gap', -W + .006, W - .006, -.279, -.27, z0 + .006, z1 - .006, 0, 'b'); p.rings('white', [[(sx * (W - i), y, zz) for sx, zz in ((-1, z0 + i), (1, z0 + i), (1, z1 - i), (-1, z1 - i))] for i, y in ((0, -.279), (0, -.318), (.003, -.326), (.012, -.331))], (False, True), False)
for a_, b_ in ((.3, .63), (.75, 1.3)): p.bar(-W + .05, b_, -.331, a_, True, 'chrome')
for x, z, w, h_, m in ((.05, 1.42, .148, .21, 'paper'), (.22, 1.5, .09, .09, 'paper'), (-.1, 1.5, .1, .148, 'print')): p.box(m, x, x + w, -.3325, -.331, z, z + h_, 0, 'b'); p.lathe('red' if m == 'print' else 'blue', [(.011, 0), (.011, .005), (0, .006)], (x + w / 2, -.3325, z + h_ - .02), 'y', 10)
p.box('steel', -.05, .05, -.3322, -.331, 1.78, 1.8, 0, 'b')

p = Part(1, 'washer'); p.box('white', -.3, .3, -.285, .31, .02, .87, .008, 'bd'); p.box('black', -.28, .28, -.26, .3, 0, .02, 0, 'bdu'); p.front('white', -.292, -.09, .752, .862, [(0, -.285), (0, -.291), (.004, -.294)]); p.box('black', -.07, .285, -.2875, -.285, .752, .862, 0, 'b'); p.box('gap', -.3, .3, -.2855, -.285, .742, .746, 0, 'b')
at = (0, -.285, .43); p.lathe('white', [(.232, 0), (.232, .008), (.222, .014)], at, 'y', 36); p.lathe('chrome', [(.222, .014), (.218, .03), (.19, .042), (.168, .034), (.16, .02)], at, 'y', 36); p.lathe('glass', [(.161, .02), (.15, .03), (.11, .04), (.05, .044), (0, .045)], at, 'y', 36); p.box('chrome', -.226, -.196, -.334, -.318, .395, .465, .003)
p.lathe('steel', [(.036, 0), (.034, .02), (.03, .024), (0, .024)], (.03, -.2875, .807), 'y', 24); p.box('glass', .1, .2, -.289, -.2875, .785, .83, 0, 'b')
for k in range(3): p.lathe('steel', [(.007, 0), (.006, .004), (0, .004)], (.222 + k * .022, -.2875, .807), 'y', 10)
p.front('white', -.28, -.18, .05, .12, [(0, -.285), (.002, -.288)])

def wheelie():   # a two-wheeled bin, lid hinge at the back (+y)
    p = Part(1, 'wheelie'); q = 5.5; p.loft('bin', [(.045, 0, .0, .2, .23, q), (.05, 0, 0, .21, .24, q), (.35, 0, -.01, .232, .265, q), (.355, 0, -.01, .238, .272, q), (.375, 0, -.01, .238, .272, q), (.38, 0, -.01, .234, .268, q), (.86, 0, -.02, .262, .305, q), (.865, 0, -.02, .285, .33, q), (.905, 0, -.02, .288, .334, q)], 32, (True, False))
    p.loft('bin', [(.908, 0, -.02, .284, .33, q), (.91, 0, -.025, .298, .345, q), (.935, 0, -.025, .3, .347, q), (.955, 0, -.025, .285, .33, q), (.985, 0, -.01, .2, .25, 4), (.992, 0, -.01, .1, .13, 3)], 32, (True, True))
    p.tube('bin', [(-.27, .3, .87), (-.27, .37, .895), (.27, .37, .895), (.27, .3, .87)], .016, 8)
    for s in (-1, 1): p.lathe('rubber', [(.0, -.022), (.085, -.022), (.1, -.016), (.1, .016), (.085, .022), (.0, .022)], (s * .245, .235, .1), 'x', 20); p.lathe('bin', [(.06, 0), (.05, .008), (0, .01)] if s > 0 else [(.06, 0), (.05, -.008), (0, -.01)], (s * .267, .235, .1), 'x', 14); p.box('bin', *sorted((s * .16, s * .225)), .15, .3, .08, .2, .01)
    for x in (-.12, .12): p.box('bin', x - .012, x + .012, -.31, -.255, .4, .85, .004, 'bd')
    p.box('paper', -.05, .05, -.327, -.3, .6, .7, 0, 'b'); return p
wheelie()

p = Part(1, 'locker'); p.box('locker', -.6, .6, -.235, .25, .08, 1.9, .002, 'bdf'); p.box('gap', -.598, .598, -.2345, -.23, .08, 1.898, 0, 'b'); p.box('black', -.58, .58, -.2, .25, 0, .08, 0, 'bdu')
for k in (-1, 0, 1):
    x = k * .4; p.front('locker', x - .197, x + .197, .085, 1.893, [(0, -.234), (0, -.2475), (.0025, -.25), (.02, -.25), (.024, -.247)])
    for z0 in (.25, 1.52):
        for j in range(6): z = z0 + j * .035; p.rings('locker', [[(x - .09, -.2475, z), (x + .09, -.2475, z)], [(x - .09, -.258, z + .004), (x + .09, -.258, z + .004)], [(x - .09, -.2475, z + .02), (x + .09, -.2475, z + .02)]], (False, False), False, False); p.box('gap', x - .088, x + .088, -.2478, -.247, z - .008, z, 0, 'b')
    p.box('gap', x + .115, x + .165, -.2482, -.247, .95, 1.13, 0, 'b'); p.box('steel', x + .13, x + .15, -.266, -.248, .98, 1.1, .003, 'b'); p.box('paper', x - .05, x + .05, -.2485, -.247, 1.78, 1.83, 0, 'b'); p.lathe('steel', [(.009, 0), (.009, .008), (0, .008)], (x + .14, -.2482, 1.16), 'y', 10)

p = Part(2, 'toilet'); p.loft('ceramic', [(0, 0, -.02, .115, .2, 2.6), (.02, 0, -.02, .112, .197, 2.6), (.12, 0, -.0, .1, .175, 2.4), (.24, 0, -.01, .125, .2, 2.2), (.33, 0, -.045, .17, .235, 2.1), (.385, 0, -.055, .182, .25, 2.1), (.4, 0, -.055, .18, .248, 2.1)], 32, (False, True)); p.loft('ceramic', [(.36, 0, .19, .17, .1, 5), (.4, 0, .19, .175, .11, 5), (.405, 0, .2, .17, .1, 5)], 24)
p.loft('seat', [(.402, 0, -.055, .184, .252, 2.15), (.408, 0, -.055, .188, .256, 2.15), (.42, 0, -.055, .188, .256, 2.15), (.4235, 0, -.055, .183, .251, 2.15), (.4245, 0, -.055, .183, .251, 2.15), (.427, 0, -.055, .19, .258, 2.15), (.441, 0, -.055, .19, .258, 2.15), (.449, 0, -.055, .178, .245, 2.15), (.453, 0, -.055, .12, .18, 2.1)], 32)
p.loft('ceramic', [(.44, 0, .215, .175, .08, 6), (.45, 0, .213, .185, .088, 6), (.76, 0, .208, .195, .097, 6), (.762, 0, .208, .19, .092, 6)], 28, (True, False)); p.loft('ceramic', [(.762, 0, .208, .19, .092, 6), (.764, 0, .206, .202, .103, 6), (.79, 0, .206, .202, .103, 6), (.8, 0, .206, .192, .093, 6)], 28); p.lathe('chrome', [(.024, .8), (.022, .806), (0, .806)], (0, .206, 0), n=16)
for s in (-1, 1): p.tube('chrome', [(s * .07, .165, .43), (s * .11, .165, .43)], .011, 8)
p.tube('steel', [(-.15, .27, .2), (-.15, .25, .3), (-.13, .22, .45)], .007, 6)

p = Part(2, 'bath'); o = lambda z, g, q=4.2: (z, 0, 0, .875 - g, .375 - g, q)   # panelled outside, a rolled rim, and down again on the inside
p.loft('ceramic', [o(0, .05), o(.02, .035), o(.5, .012), o(.53, .012), o(.545, .0), o(.565, 0), o(.578, .008), o(.58, .03), o(.572, .055), (.53, 0, 0, .81, .305, 3.8), (.3, .02, 0, .77, .275, 3.4), (.16, .03, 0, .7, .23, 3), (.125, .03, 0, .6, .17, 2.6)], 44); p.lathe('chrome', [(.03, .1265), (.022, .13)], (.45, 0, 0), n=14); p.lathe('gap', [(.022, .129), (0, .1285)], (.45, 0, 0), n=14); p.lathe('chrome', [(.03, 0), (.028, -.012), (0, -.013)], (.792, 0, .45), 'x', 16)
p.box('chrome', .775, .835, -.1, .1, .578, .6, .006, 'd'); p.tube('chrome', [(.8, 0, .59), (.8, 0, .7), (.785, 0, .735), (.745, 0, .745), (.69, 0, .725)], [.018, .016, .015, .014, .014], 12)
for s in (-1, 1): p.lathe('chrome', [(.014, .6), (.014, .63), (.026, .636), (.026, .652), (.01, .66), (0, .66)], (.805, s * .075, 0), n=12)

p = Part(2, 'basin'); p.box('cream', -.34, .34, -.182, .24, .08, .8, .002, 'bduf'); p.box('gap', -.338, .338, -.182, -.17, .08, .8, 0, 'b'); p.box('gap', -.32, .32, -.16, .24, 0, .08, 0, 'bdu')
for s in (-1, 1): p.front('cream', *sorted((s * .0015, s * .338)), .084, .775, [(i, y + .084) for i, y in SHAKER]); p.lathe('chrome', [(.005, 0), (.005, .012), (.013, .018), (.012, .024), (0, .026)], (s * .035, -.205, .55), 'y', 12)
q = 7; p.loft('ceramic', [(.795, 0, .015, .345, .225, q), (.8, 0, .015, .35, .23, q), (.85, 0, .015, .35, .23, q), (.86, 0, .015, .343, .223, q), (.861, 0, -.02, .25, .16, 2.6), (.855, 0, -.02, .24, .15, 2.6), (.79, 0, -.02, .2, .12, 2.4), (.755, 0, -.02, .1, .06, 2)], 36); p.lathe('chrome', [(.02, .757), (0, .759)], (0, -.02, 0), n=12)
p.lathe('chrome', [(.026, .86), (.022, .866), (.017, .87), (.016, .97), (.012, .975), (0, .975)], (0, .19, 0), n=16); p.tube('chrome', [(0, .185, .945), (0, .1, .965), (0, .06, .95)], [.012, .011, .01], 10); p.tube('chrome', [(0, .19, .975), (0, .2, .985), (0, .16, 1.01)], [.007, .007, .005], 8)
p = Part(2, 'mirrorframe')
for x0, x1, z0, z1 in ((-.3, .3, 1.15, 1.18), (-.3, .3, 1.85, 1.88), (-.3, -.27, 1.18, 1.85), (.27, .3, 1.18, 1.85)): p.box('steel', x0, x1, .21, .235, z0, z1, .002, 'b')
p.box('chrome', -.27, .27, .222, .23, 1.18, 1.85, 0, 'blrud')
p = Part(2, 'crateside'); w = (1.04 - .008) / 6   # planks between battens, one side and the top; the game turns the side round four times
for i in range(6): x = -.52 + i * (w + .0016); p.box('crate', x, x + w, -.522 + (i * 7 % 3) * .0015, -.5, .03, 1.07, .003, 'bdu')
p.box('gap', -.52, .52, -.505, -.5, .03, 1.07, 0, 'bdulr')
for x0, x1, z0, z1, o in ((-.55, .55, 0, .11, 'b'), (-.55, .55, .99, 1.1, 'b'), (-.55, -.44, .11, .99, 'bdu'), (.44, .55, .11, .99, 'bdu')): p.box('batten', x0, x1, -.55, -.52, z0, z1, .004, o)
a, b, h = V((-.44, 0, .11)), V((.44, 0, .99)), .05; d = V((b.z - a.z, 0, a.x - b.x)).normalized() * h; p.rings('batten', [[tuple(q + V((0, y, 0))) for q in (a + V((h * 1.4, 0, 0)), b - V((0, 0, h * 1.4)), b, b - V((h * 1.4, 0, 0)), a + V((0, 0, h * 1.4)), a)] for y in (-.52, -.543)], (False, True), False)
for x in (-.495, .495):
    for z in (.03, .08, .3, .55, .8, 1.02, 1.07): p.lathe('steel', [(.006, 0), (.005, .0015), (0, .002)], (x + .02 * (z in (.08, 1.02)), -.55, z), 'y', 6)
p = Part(2, 'cratetop')
for i in range(6): y = -.55 + i * .1836; p.box('crate', -.55, .55, y, y + .182, 1.085 - (i * 5 % 3) * .002, 1.105, .003, 'd')
for x in (-.42, .42): p.box('batten', x - .05, x + .05, -.5, .5, 1.105, 1.12, .003, 'd')

S.render.engine = 'CYCLES'; S.cycles.samples = int(os.environ.get('SPP', 24)); S.cycles.use_denoising = False; S.render.bake.margin = 6; S.view_settings.view_transform = 'Raw'; S.render.bake.use_clear = True
for sheet in range(3):
    mine = [(n, b) for s, n, b in parts if s == sheet]; big = bmesh.new(); tag = big.faces.layers.int.new('part')
    for k, (n, b) in enumerate(mine):
        b.normal_update(); vs = [big.verts.new(v.co + V((k * 5, 0, 0))) for v in b.verts]; b.verts.index_update()
        for f in b.faces: g = big.faces.new([vs[v.index] for v in f.verts]); g.material_index = f.material_index; g.smooth = f.smooth; g[tag] = k
    bmesh.ops.remove_doubles(big, verts=big.verts, dist=1e-6); me = bpy.data.meshes.new('sheet'); big.to_mesh(me); big.free(); [me.materials.append(m) for m in order]; me.uv_layers.new(name='UVMap'); me.set_sharp_from_angle(angle=math.radians(38)); o = bpy.data.objects.new('sheet', me); S.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(55), island_margin=.0, area_weight=0, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT'); at = me.uv_layers[0].data; few = {index[k] for k in ('gap', 'black', 'glass')}; share = {'fridge': .8, 'wheelie': .6, 'locker': .85, 'bath': .7, 'crateside': .85, 'cratetop': .75}
    for q in me.polygons:   # plain and hidden things need fewer dots
        k = .15 if q.material_index in few else share.get(mine[me.attributes['part'].data[q.index].value][0], 1)
        for i in q.loop_indices: at[i].uv *= k
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(udim_source='CLOSEST_UDIM', rotate=True, scale=True, margin_method='ADD', margin=.0025, shape_method='CONCAVE'); bpy.ops.object.mode_set(mode='OBJECT')
    uv = me.uv_layers[0].data; area = sum(abs(sum((uv[p.loop_indices[i]].uv.x * uv[p.loop_indices[(i + 1) % p.loop_total]].uv.y - uv[p.loop_indices[(i + 1) % p.loop_total]].uv.x * uv[p.loop_indices[i]].uv.y) for i in range(p.loop_total))) / 2 for p in me.polygons); real = sum(p.area for p in me.polygons); print(f'\nsheet {sheet}: {len(me.polygons)} faces, {real:.1f} m2, filled {area:.2f}, {SIZE * math.sqrt(area / real):.0f} dots a metre')
    for what in 'crn':
        im = bpy.data.images.new(what, SIZE, SIZE, alpha=False, float_buffer=False); im.colorspace_settings.name = 'sRGB' if what == 'c' else 'Non-Color'
        for m in order: show(m, what); t = m.node_tree.nodes['to']; t.image = im; m.node_tree.nodes.active = t
        bpy.ops.object.bake(type='NORMAL' if what == 'n' else 'EMIT'); im.filepath_raw = f'{OUT}/sheet_{sheet}_{what}.png'; im.file_format = 'PNG'; im.save()
    part = me.attributes['part'].data
    for k, (n, _) in enumerate(mine):   # and apart again
        b = bmesh.new(); b.from_mesh(me); t = b.faces.layers.int['part']; bmesh.ops.delete(b, geom=[f for f in b.faces if f[t] != k], context='FACES'); bmesh.ops.translate(b, verts=b.verts, vec=(-k * 5, 0, 0)); b.faces.layers.int.remove(t); q = bpy.data.meshes.new('fit_' + n); b.to_mesh(q); b.free(); q['sheet'] = sheet; q.use_fake_user = True; print(n, sum(len(p.vertices) - 2 for p in q.polygons), end='; ')
    bpy.data.objects.remove(o)
for m in list(bpy.data.materials): bpy.data.materials.remove(m)
for i in list(bpy.data.images): bpy.data.images.remove(i)
bpy.ops.wm.save_as_mainfile(filepath=OUT + '/fitted.blend')
