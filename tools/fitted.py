"""Kitchen, bathroom and utility pieces nobody scanned: modelled here, then worn, dirtied and photographed flat (baked) so they match the scans.
Run with Blender's Python: python3 fitted.py OUT_FOLDER   and then furniture.py, which picks up OUT/fitted.blend and OUT/sheet_{0..6}_{c,n,r}.png."""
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
material('body', (.4, .4, .38), .32, vary=.12, grime=1, edge=((.17, .08, .04), .85, .2), chips=.45, bump=.06, streak=.4); material('blue paint', (.045, .1, .2), .35, vary=.16, grime=1, edge=((.3, .3, .3), .5, .6), chips=.45, bump=.06, streak=.45); material('alu', (.42, .43, .44), .38, 1, vary=.16, grime=.8, bump=.15, streak=.4)
material('container', (.07, .15, .155), .5, vary=.25, grime=1, edge=((.2, .075, .03), .9, .1), chips=.75, bump=.3, streak=.7); material('tyre', (.018, .018, .019), .9, vary=.3, grime=.9, bump=.5); material('orange', (.55, .16, .01), .22, grime=.4); material('lens', (.6, .62, .64), .1, vary=.05, grime=.5); material('tail', (.3, .008, .006), .18, grime=.5)
material('vend', (.3, .018, .016), .3, vary=.1, grime=.8, edge=((.35, .33, .3), .5, .3), chips=.3, bump=.04, streak=.15); material('yellow', (.5, .33, .02), .4); material('green', (.03, .2, .06), .4); material('foam', (.5, .48, .44), .8, vary=.1); material('redfoam', (.4, .03, .025), .8, vary=.12); material('bluefoam', (.03, .1, .33), .8, vary=.12)
material('panelwood', (.75, .75, .72), .4, grain='walnut', grime=.7, edge=((.24, .16, .1), .7, 0), chips=.4); material('bench', (.62, .56, .46), .6, grain='pine', vary=.25, grime=.8, edge=((.3, .24, .17), .85, 0), chips=.6, bump=.3); material('stone', (.42, .41, .39), .25, vary=.2, grime=.7, bump=.08); material('teal', (.09, .24, .22), .4, vary=.14, grime=1, edge=((.25, .22, .18), .6, .5), chips=.55, streak=.5); material('pumpblue', (.02, .09, .26), .4, vary=.16, grime=1, edge=((.2, .12, .08), .7, .5), chips=.6, streak=.5); material('iron', (.1, .1, .105), .55, .7, vary=.25, grime=1, bump=.5); material('cream enamel', (.35, .34, .31), .35, vary=.1, grime=1, edge=((.25, .2, .15), .7, .3), chips=.4, streak=.45); material('brass', (.5, .33, .12), .35, 1, vary=.2, grime=.9)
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
    def flat(s, mat, pts, want):   # a pane that faces a given way
        n = sum(((V(pts[i]) - V(pts[0])).cross(V(pts[i + 1]) - V(pts[0])) for i in range(1, len(pts) - 1)), V()); s.faces(mat, pts, [tuple(range(len(pts)))[::1 if n.dot(V(want)) > 0 else -1]])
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
        for i, p in enumerate(P): d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); a = d.cross(up).normalized(); up = a.cross(d); q = r[i] if isinstance(r, (list, tuple)) else r; R.append([tuple(p + (a * math.cos(t) - up * math.sin(t)) * q) for t in (2 * math.pi * j / n for j in range(n))])
        s.rings(mat, R, cap)
    def lathe(s, mat, prof, at, axis='z', n=24, cap=(False, False), out=0):   # prof: (radius, along)
        side = max(((a[0] + b[0], b[1] - a[1]) for a, b in zip(prof, prof[1:]) if abs(b[1] - a[1]) > 1e-6), default=(0, 1))[1]   # the widest part tells which way is out
        if (out or side) < 0: prof = prof[::-1]
        f = {'z': lambda r, t, h: (r * math.cos(t), r * math.sin(t), h), 'y': lambda r, t, h: (r * math.cos(t), -h, r * math.sin(t)), 'x': lambda r, t, h: (h, r * math.cos(t), r * math.sin(t))}[axis]; s.rings(mat, [[tuple(V(at) + V(f(max(r, 1e-5), 2 * math.pi * j / n, h))) for j in range(n)] for r, h in prof], cap)
    def prism(s, mat, prof, steps, axis='x', cap=(False, True)):   # an outline (along, up) carried sideways: steps are (how far, how much smaller)
        cx = sum(p[0] for p in prof) / len(prof); cz = sum(p[1] for p in prof) / len(prof); q = [[(cx + (a - cx) * (1 - k), cz + (z - cz) * (1 - k)) for a, z in prof] for _, k in steps]; s.rings(mat, [[(d, a, z) if axis == 'x' else (a, d, z) for a, z in ring] for (d, _), ring in zip(steps, q)], cap, False)
    def wheel(s, at, axis, out, R=.4, W=.22):   # out: which way the hub looks
        k = out; s.lathe('tyre', [(R * .62, k * W * .5), (R * .9, k * W * .5), (R * .98, k * W * .4), (R, k * W * .25), (R, -k * W * .25), (R * .98, -k * W * .5), (R * .4, -k * W * .5)], at, axis, 26); s.lathe('alu', [(R * .62, k * W * .5), (R * .6, k * W * .42), (R * .55, k * W * .3), (R * .3, k * W * .2), (R * .26, k * W * .34), (R * .2, k * W * .4), (0, k * W * .4)], at, axis, 26, out=k)
        for i in range(5): t = 2 * math.pi * i / 5; c = V(at); d = (0, R * .42 * math.cos(t), R * .42 * math.sin(t)) if axis == 'x' else (R * .42 * math.cos(t), 0, R * .42 * math.sin(t)); e = k * W * .32 * (1 if axis == 'x' else -1); c += V(d) + (V((e, 0, 0)) if axis == 'x' else V((0, e, 0))); s.lathe('gap', [(R * .07, 0), (0, k * .001)], c, axis, 8)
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

# ---- Outside: only one half of each, the game mirrors it.
p = Part(3, 'truck')   # a removal van, front at +x, the side at -y
p.box('blue paint', -3.38, 1.53, -1.19, 0, .66, 2.98, 0, 'bdl'); p.box('alu', -3.4, 1.55, -1.2, -1.12, 2.92, 3.0, .01, 'b'); p.box('alu', -3.4, 1.55, -1.2, -1.12, .62, .7, .008, 'b'); p.box('alu', 1.5, 1.55, -1.2, -1.14, .7, 2.92, .006, 'b'); p.box('alu', -3.4, -3.33, -1.2, -1.1, .7, 2.92, .006, 'b')
for k in range(5): x = -2.55 + k * .8; p.box('alu', x, x + .035, -1.196, -1.189, .7, 2.92, 0, 'bud')
p.box('body', -3.33, 1.5, -1.194, -1.189, 1.24, 1.42, 0, 'blr'); p.box('orange', -3.34, -3.26, -1.206, -1.198, .74, .79, 0, 'b'); p.box('orange', 1.3, 1.38, -1.206, -1.198, .74, .79, 0, 'b')
for k in range(9): p.box('alu', -3.392, -3.38, -1.08, 0, .72 + k * .235, .72 + k * .235 + .222, .004, 'rb')   # roller door at the back
p.box('steel', -3.42, -3.39, -.1, 0, .82, .88, .004, 'b'); p.box('black', -3.46, -3.36, -1.18, 0, .42, .56, .012, 'b'); p.box('tail', -3.475, -3.455, -1.1, -.78, .45, .53, .004, 'r'); p.box('body', -3.47, -3.46, -.26, 0, .43, .54, 0, 'rb')
p.box('iron', -3.2, 1.9, -1.05, -.2, .5, .64, 0, 'bu'); p.box('black', -3.2, 1.2, -1.15, -1.08, .2, .6, .01, 'b'); p.box('alu', -1.55, 1.1, -1.17, -1.15, .25, .55, .006, 'b')
for z in (.33, .43): p.box('gap', -1.5, 1.05, -1.172, -1.169, z, z + .01, 0, 'b')
W3 = [(1.62, .48), (3.28, .48), (3.36, .62), (3.38, 1.15), (3.33, 1.42), (2.98, 2.32), (2.82, 2.42), (1.62, 2.42)]; p.prism('body', W3, [(0, 0), (-.94, 0), (-1.06, .012), (-1.1, .04)], 'y', (False, True)); p.box('black', 1.52, 1.66, -.98, 0, .6, 2.3, 0, 'bdr')
def slope(t, y, o=.004): a, b = V((3.33, 0, 1.42)), V((2.98, 0, 2.32)); n = V((.9, 0, .35)).normalized(); q = a + (b - a) * t + n * o; return (q.x, y, q.z)
p.flat('glass', [slope(.06, 0), slope(.06, -.93), slope(.94, -.89), slope(.94, 0)], (1, 0, .3)); p.flat('black', [slope(.0, 0, .002), slope(.0, -.98, .002), slope(1, -.94, .002), slope(1, 0, .002)], (1, 0, .3))
p.tube('black', [slope(.08, -.1, .02), slope(.1, -.5, .025), slope(.16, -.82, .02)], .008, 6)
G = -1.102
def pane(mat, pts, y): p.flat(mat, [(x, y, z) for x, z in pts], (0, -1, 0))
pane('black', [(2.0, 1.4), (3.08, 1.4), (2.82, 2.24), (2.0, 2.24)], G); pane('glass', [(2.04, 1.44), (3.02, 1.44), (2.79, 2.2), (2.04, 2.2)], G - .002)
for x0, x1, z0, z1 in ((1.93, 1.94, .62, 2.32), (1.93, 2.86, 2.31, 2.32), (3.12, 3.13, .95, 1.4)): p.box('gap', x0, x1, G - .002, G, z0, z1, 0, 'b')
p.box('black', 2.02, 2.16, G - .025, G, 1.24, 1.28, .005, 'b'); p.box('black', 2.98, 3.08, -1.32, -1.2, 1.5, 1.86, .015); p.tube('black', [(2.98, -1.08, 1.92), (3.02, -1.22, 1.92), (3.02, -1.24, 1.8)], .012, 6)
p.box('black', 3.3, 3.42, -1.08, 0, .4, .66, .02, 'b'); p.box('black', 3.36, 3.395, -.62, 0, .8, 1.12, .008, 'lb')
for k in range(4): p.box('alu', 3.39, 3.402, -.6, 0, .83 + k * .07, .86 + k * .07, 0, 'lb')
p.box('black', 3.35, 3.392, -1.03, -.68, .76, 1.02, .01, 'l'); p.box('lens', 3.385, 3.402, -.92, -.7, .78, 1.0, .008, 'l'); p.box('orange', 3.385, 3.4, -1.01, -.94, .78, 1.0, .006, 'l'); p.box('body', 3.42, 3.426, -.27, 0, .46, .57, 0, 'lb')
for x, y0 in ((-2.3, -1.16), (2.4, -1.09)):   # wheel arches and wheels
    p.lathe('gap', [(.53, 0), (0, .001)], (x, G - (.05 if x < 0 else .003), .44), 'y', 24); p.lathe('black', [(.56, 0), (.56, .02), (.525, .025), (.525, 0)], (x, G - (.05 if x < 0 else .001), .44), 'y', 24); p.wheel((x, y0, .44), 'y', 1, .44, .24)

p = Part(4, 'van')   # a panel van, front at -y, the side at -x
W4 = [(2.4, .34), (2.45, .5), (2.43, 1.2), (2.38, 1.95), (2.28, 2.06), (-.75, 2.1), (-1.02, 2.03), (-1.78, 1.27), (-2.28, 1.1), (-2.42, .95), (-2.45, .55), (-2.4, .34)]; p.prism('body', W4[::-1], [(0, 0), (-.84, 0), (-.95, .012), (-.985, .035)], 'x', (False, True)); G = -.987
def pane(mat, pts, x): p.flat(mat, [(x, y, z) for y, z in pts], (-1, 0, 0))
pane('black', [(-.62, 1.3), (-1.6, 1.3), (-1.02, 1.9), (-.62, 1.9)], G); pane('glass', [(-.66, 1.33), (-1.5, 1.33), (-1.0, 1.86), (-.66, 1.86)], G - .002)
def slope(t, x, o=.004): a, b = V((0, -1.78, 1.27)), V((0, -1.02, 2.03)); n = V((0, -1, 1)).normalized(); q = a + (b - a) * t + n * o; return (x, q.y, q.z)
p.flat('black', [slope(.0, 0, .003), slope(.0, -.9, .003), slope(.98, -.84, .003), slope(.98, 0, .003)], (0, -1, 1)); p.flat('glass', [slope(.05, 0, .006), slope(.05, -.85, .006), slope(.93, -.79, .006), slope(.93, 0, .006)], (0, -1, 1)); p.tube('black', [slope(.03, -.05, .02), slope(.1, -.4, .025), slope(.2, -.7, .02)], .008, 6)
for y0, y1, z0, z1 in ((-.56, -.552, .4, 1.98), (-1.66, -1.652, .62, 1.28), (.75, .758, .4, 1.98), (2.1, 2.108, .5, 1.96), (-.56, .75, 1.98, 1.987), (.75, 2.35, 1.28, 1.3)): p.box('gap', G - .002, G, y0, y1, z0, z1, 0, 'r')
for y in (-.72, .56): p.box('black', G - .022, G, y, y + .13, 1.12, 1.16, .005, 'r')
p.box('black', -1.0, -.94, -2.3, 2.35, .36, .5, .01, 'r'); p.box('black', -.95, 0, -2.5, -2.36, .3, .62, .025, 'br'); p.box('black', -.95, 0, 2.4, 2.5, .32, .56, .02, 'fr'); p.box('black', -.52, 0, -2.45, -2.4, .7, .94, .008, 'br')
for k in range(3): p.box('alu', -.5, 0, -2.456, -2.448, .73 + k * .07, .75 + k * .07, 0, 'br')
p.flat('lens', [(-.92, -2.38, .72), (-.56, -2.452, .72), (-.56, -2.43, .98), (-.92, -2.33, 1.02)], (0, -1, 0)); p.box('body', -.27, 0, -2.506, -2.5, .4, .51, 0, 'br'); p.box('body', -.27, 0, 2.5, 2.506, .38, .49, 0, 'fr')
p.box('gap', -.006, 0, 2.38, 2.452, .56, 1.96, 0, 'fr'); p.box('tail', -.96, -.86, 2.36, 2.452, .75, 1.15, .006, 'f'); p.box('orange', -.96, -.86, 2.36, 2.45, 1.17, 1.27, .006, 'f'); p.flat('glass', [(-.78, 2.43, 1.38), (-.1, 2.43, 1.38), (-.1, 2.402, 1.84), (-.78, 2.402, 1.84)], (0, 1, 0)); p.box('black', -.12, -.04, 2.43, 2.465, 1.05, 1.2, .006, 'f')
p.box('black', -1.17, -1.04, -1.52, -1.44, 1.3, 1.56, .015); p.tube('black', [(-.96, -1.46, 1.34), (-1.06, -1.47, 1.38)], .016, 6)
for y in (-1.62, 1.5): p.lathe('gap', [(.42, 0), (0, -.001)], (G - .001, y, .36), 'x', 24); p.lathe('black', [(.45, 0), (.45, -.018), (.415, -.022), (.415, 0)], (G, y, .36), 'x', 24); p.wheel((-.955, y, .355), 'x', -1, .355, .21)

p = Part(4, 'cside'); w = 1.45 / 5   # a stretch of ridged container wall, four of them make a side
P_ = []
for k in range(5): x = -.725 + k * w; P_ += [(x, 0), (x + w * .35, 0), (x + w * .5, -.035), (x + w * .85, -.035)]
P_.append((.725, 0)); p.faces('container', [(x, y - 1.18, z) for z in (.12, 2.5) for x, y in P_], [(i, i + 1, len(P_) + i + 1, len(P_) + i) for i in range(len(P_) - 1)])
p = Part(4, 'crail'); p.box('container', -2.93, 2.93, -1.22, -1.12, 0, .14, .006, 'lrb'); p.box('container', -2.93, 2.93, -1.22, -1.14, 2.48, 2.59, .006, 'lrb')
for x in (-1.2, .9): p.box('gap', x, x + .3, -1.2215, -1.22, .03, .1, 0, 'b')
p = Part(4, 'cpost'); p.box('container', 2.9, 3.05, -1.22, -1.08, .12, 2.48, .008, 'ud')
for z in (0, 2.48): p.box('iron', 2.87, 3.052, -1.222, -1.05, z, z + .12, .008); p.box('gap', 2.92, 3.0, -1.2235, -1.222, z + .03, z + .09, 0, 'b'); p.box('gap', 3.052, 3.0535, -1.18, -1.1, z + .03, z + .09, 0, 'l')
p = Part(4, 'croof'); p.box('container', -1.5, 1.5, -1.14, 0, 2.5, 2.57, 0, 'bdlrf')
for k in range(6): p.box('container', -1.4 + k * .5, -1.2 + k * .5, -1.0, 0, 2.57, 2.585, .008, 'bd')
p = Part(4, 'cdoor')   # half of the end with the doors
p.box('container', 2.98, 3.0, -1.08, -.006, .14, 2.48, .003, 'lu'); p.box('container', 2.95, 3.03, -1.1, 0, .02, .14, .006, 'lb'); p.box('container', 2.95, 3.03, -1.1, 0, 2.48, 2.58, .006, 'lb')
for k in range(5): p.box('container', 3.0, 3.018, -1.02, -.07, .22 + k * .46, .5 + k * .46, .008, 'l')
for y in (-.82, -.28):
    p.tube('alu', [(3.045, y, .06), (3.045, y, 2.55)], .017, 8)
    for z in (.1, .7, 1.75, 2.5): p.box('iron', 3.0, 3.065, y - .045, y + .045, z - .03, z + .03, .004, 'l')
    p.box('alu', 3.055, 3.07, y - .02, y + .34, 1.1, 1.14, .004)
for z in (.4, 1.0, 1.65, 2.25): p.box('iron', 2.99, 3.045, -1.13, -1.03, z - .05, z + .05, .005, 'l')
p.box('paper', 3.02, 3.0215, -.62, -.42, 1.7, 1.95, 0, 'l')

p = Part(5, 'vending'); p.box('vend', -.475, .475, -.3, .4, .07, 1.9, .006, 'bdf'); p.box('black', -.45, .45, -.34, .38, 0, .07, 0, 'bdu')   # a drinks machine, the front at -y
for x0, x1, z0, z1 in ((-.475, -.415, .07, 1.9), (.19, .475, .07, 1.9), (-.415, .19, 1.7, 1.9), (-.415, .19, .07, .52)): p.box('vend', x0, x1, -.4, -.3, z0, z1, .005 if x0 != -.415 else 0, 'b')
p.box('cream enamel', -.415, .19, -.1, -.09, .52, 1.7, 0, 'bdulr')
for x in (-.415, .19): p.flat('cream enamel', [(x, -.39, .52), (x, -.1, .52), (x, -.1, 1.7), (x, -.39, 1.7)], (-x, 0, 0))
import random; random.seed(3)
for r_ in range(5):
    z = .54 + r_ * .232; p.box('alu', -.415, .19, -.36, -.1, z - .012, z, 0, 'blr'); p.box('black', -.415, .19, -.366, -.36, z - .02, z + .018, 0, 'blr'); c = 0
    for k in range(7):
        x = -.365 + k * .085; m = ('red', 'blue', 'yellow', 'green', 'orange', 'lens')[(r_ * 2 + k // 2) % 6]; p.box('paper', x - .015, x + .015, -.367, -.366, z - .012, z + .01, 0, 'b')
        if random.random() < .12: continue
        if r_ in (1, 4): p.lathe(m, [(.026, 0), (.032, .008), (.032, .1), (.026, .13), (.012, .165), (.013, .185), (0, .186)], (x, -.31, z), n=9)
        else: p.lathe(m, [(.026, 0), (.032, .008), (.032, .115)], (x, -.31, z), n=9); p.lathe('alu', [(.032, .115), (.026, .124), (.025, .12), (0, .12)], (x, -.31, z), n=9)
p.box('black', -.36, .13, -.404, -.4, .2, .42, .002, 'b'); p.box('gap', -.34, .11, -.406, -.404, .22, .38, 0, 'b'); p.box('black', .24, .42, -.406, -.4, .95, 1.6, .003, 'b'); p.box('steel', .26, .4, -.411, -.406, .98, 1.2, .002, 'b'); p.box('gap', .315, .345, -.4125, -.411, 1.08, 1.15, 0, 'b'); p.box('gap', .27, .39, -.4125, -.411, 1.0, 1.03, 0, 'b'); p.box('glass', .26, .4, -.409, -.406, 1.5, 1.57, 0, 'b')
for i in range(4):
    for j in range(3): p.box('cream enamel', .267 + j * .045, .302 + j * .045, -.411, -.406, 1.25 + i * .055, 1.292 + i * .055, .003, 'b')
p.box('steel', .43, .455, -.41, -.4, .9, 1.0, .003, 'b'); p.box('cream enamel', -.4, .18, -.4015, -.4, 1.74, 1.86, 0, 'b'); p.box('red', -.36, .14, -.403, -.4015, 1.775, 1.825, 0, 'b')

p = Part(5, 'reception'); p.box('black', -1.32, 1.32, -.27, .1, 0, .08, 0, 'bdu'); p.box('panelwood', -1.36, 1.36, -.3, -.24, .08, 1.06, .002, 'd'); p.box('stone', -1.4, 1.4, -.35, -.02, 1.08, 1.12, .004); p.box('steel', -1.36, 1.36, -.305, -.24, 1.06, 1.08, 0, 'du')
for k in range(27): p.box('panelwood', -1.34 + k * .1, -1.29 + k * .1, -.322, -.3, .1, 1.04, .003, 'b')
for s in (-1, 1): p.box('panelwood', *sorted((s * 1.36, s * 1.33)), -.24, .32, .0, .76, .002, 'd'); p.box('panelwood', *sorted((s * 1.36, s * 1.33)), -.24, -.05, .76, 1.08, .002, 'du')
p.box('panelwood', -1.33, 1.33, -.24, .34, .73, .76, .003); p.box('panelwood', .75, 1.31, -.2, .28, .06, .73, 0, 'ufb')
for k in range(3): p.front('panelwood', -1.3, -.76, .08 + k * .215, .285 + k * .215, [(0, -.28), (0, -.297), (.002, -.299)])
p.lathe('brass', [(.045, 1.12), (.045, 1.13), (.04, 1.133), (.036, 1.155), (.02, 1.17), (.006, 1.172), (.006, 1.18), (0, 1.181)], (-.45, -.2, 0), n=18); p.box('black', .2, .52, -.29, -.08, 1.12, 1.135, .003, 'd'); p.box('paper', .22, .5, -.28, -.09, 1.135, 1.137, 0, 'd'); p.box('paper', .75, .96, -.25, -.1, 1.12, 1.15, 0, 'd')

p = Part(5, 'turnstile'); p.box('alu', -.45, -.15, -.28, .28, .02, 1.0, .012, 'd'); p.box('stone', -.46, -.14, -.29, .29, 1.0, 1.035, .008); p.box('black', -.43, -.17, -.26, .26, 0, .02, 0, 'du'); p.box('glass', -.38, -.22, -.24, -.1, 1.035, 1.04, 0, 'd'); p.box('red', -.35, -.32, -.05, -.02, 1.035, 1.039, 0, 'd'); p.box('green', -.29, -.26, -.05, -.02, 1.035, 1.039, 0, 'd'); p.lathe('steel', [(.09, 0), (.09, .04), (.05, .07), (0, .075)], (-.15, 0, .82), 'x', 18); p.tube('steel', [(-.1, 0, .84), (.36, 0, .86)], .02, 10)
for s in (-1, 1): p.tube('steel', [(-.1, s * .02, .8), (.05, s * .2, .5)], .02, 10)
for y in (-.25, .25): p.tube('steel', [(.42, y, 0), (.42, y, 1.0)], .022, 10)
p.tube('steel', [(.42, -.25, 1.0), (.42, .25, 1.0)], .024, 10); p.tube('steel', [(.42, -.25, .5), (.42, .25, .5)], .014, 8)

p = Part(5, 'lifeguard'); LEG = .021
for s in (-1, 1):
    p.tube('cream enamel', [(s * .4, .42, 0), (s * .37, .4, 1.45), (s * .36, .44, 2.25)], LEG, 8); p.tube('cream enamel', [(s * .4, -.42, 0), (s * .36, -.16, 1.45)], LEG, 8); p.tube('cream enamel', [(s * .37, .4, 1.44), (s * .36, -.16, 1.44)], LEG, 8); p.tube('cream enamel', [(s * .36, .4, 1.72), (s * .36, -.2, 1.72), (s * .36, -.2, 1.45)], .016, 8); p.tube('cream enamel', [(s * .385, .4, .5), (s * .385, -.33, .5)], .014, 6)
for k in range(5): z = .22 + k * .25; y = -.42 + .26 * z / 1.45; p.box('bench', -.38, .38, y - .05, y + .05, z, z + .025, .003)
for k in range(5): y = -.22 + k * .12; p.box('bench', -.38, .38, y, y + .1, 1.455, 1.48, .004)
for k in range(4): z = 1.66 + k * .15; p.box('redfoam', -.38, .38, .375 + k * .008, .395 + k * .008, z, z + .12, .004)

p = Part(6, 'cubicle'); p.box('cream enamel', -.55, -.525, -.5, .55, .14, 2.0, .002); p.box('cream enamel', .525, .55, -.5, .55, .14, 2.0, .002); p.box('cream enamel', -.525, .525, .53, .55, .14, 2.0, .001, 'lr'); p.box('teal', -.44, .44, -.49, -.465, .16, 1.96, .003)   # changing cubicle, door at -y
for s in (-1, 1): p.box('cream enamel', *sorted((s * .525, s * .447)), -.5, -.475, .14, 2.0, .002); p.box('alu', *sorted((s * .55, s * .52)), -.505, -.47, 0, .16, .003, 'd'); p.box('alu', *sorted((s * .55, s * .52)), .5, .535, 0, .16, .003, 'd')
p.box('alu', -.555, .555, -.51, -.465, 1.98, 2.03, .004); p.lathe('steel', [(.028, 0), (.026, .012), (.012, .016), (.012, .02), (0, .02)], (.36, -.49, 1.05), 'y', 16); p.box('red', .335, .385, -.4925, -.49, 1.09, 1.105, 0, 'b')
for z in (.4, 1.7): p.box('steel', -.45, -.42, -.5, -.49, z, z + .1, .002, 'b')
for k in range(3): p.box('bench', -.52, .52, .2 + k * .11, .3 + k * .11, .43, .455, .003)

p = Part(6, 'cloak')
for k in range(4): p.box('bench', -.9, .9, .16 - k * .115 - .1, .16 - k * .115, .42, .447, .004)
for x in (-.78, .78): p.tube('teal', [(x, .2, 0), (x, .2, 1.8)], .02, 8); p.tube('teal', [(x, -.2, 0), (x, -.2, .4), (x, .2, .4)], .018, 8)
p.box('bench', -.9, .9, .165, .19, 1.58, 1.72, .004); p.box('bench', -.9, .9, .165, .19, 1.0, 1.08, .004); p.box('alu', -.86, .86, .0, .2, 1.76, 1.77, 0)
for k in range(8): x = -.8 + k * .228; p.tube('brass', [(x, .165, 1.66), (x, .1, 1.63), (x, .08, 1.66), (x, .085, 1.7)], .006, 6); p.tube('brass', [(x, .165, 1.63), (x, .12, 1.6), (x, .11, 1.62)], .005, 6)
for k, m in ((1, 'bluefoam'), (4, 'foam'), (5, 'redfoam')):   # towels on the hooks
    x = -.8 + k * .228; n = 14; p.rings(m, [[(x + (w := .035 + .1 * min(1, (1.66 - z) * 2.2)) * math.cos(t), .1 + (.022 + .016 * math.sin(3 * t + k)) * math.sin(t) * (1 + min(1, (1.66 - z) * 2)), z + .012 * math.sin(2 * t)) for t in (2 * math.pi * j / n for j in range(n))] for z in (.95 - .05 * (k % 2), 1.2, 1.45, 1.6, 1.66)], (True, True))

p = Part(6, 'bleacher')
for k in range(4): p.box('bench', -1.2, 1.2, -.24 + k * .123, -.135 + k * .123, .425, .46, .005)
for x in (-1.02, 0, 1.02): p.tube('teal', [(x - .12, -.2, 0), (x, -.2, .4), (x, .2, .4), (x - .12, .2, 0)], .018, 8); p.tube('teal', [(x + .12, -.2, 0), (x, -.2, .4)], .018, 8); p.tube('teal', [(x + .12, .2, 0), (x, .2, .4)], .018, 8)

p = Part(6, 'floats')
for x in (-.73, .73):
    for y in (-.21, .21): p.tube('alu', [(x, y, 0), (x, y, 1.35)], .016, 8)
    for z in (.1, .7, 1.33): p.tube('alu', [(x, -.21, z), (x, .21, z)], .012, 6)
for z in (.1, .7):
    for y in (-.2, -.1, 0, .1, .2): p.tube('alu', [(-.73, y, z), (.73, y, z)], .007, 6)
    x = -.68
    while x < .66:
        t = random.uniform(.035, .055); m = random.choice(('redfoam', 'bluefoam', 'foam', 'yellow')); h = random.uniform(.34, .46); y = random.uniform(-.02, .02); lean = random.uniform(-.02, .03)
        if random.random() > .12: p.rings(m, [[(x + o + lean * (zz / h), y + a, z + .008 + zz) for a, zz in ((-.15, 0), (.15, 0), (.15, h * .7), (.1, h * .94), (0, h), (-.1, h * .94), (-.15, h * .7))] for o in (0, t)], (True, True), False)
        x += t + .008

p = Part(6, 'shower'); p.box('cream enamel', .41, .44, -.4, .4, .08, 1.9, .003); p.box('alu', .405, .445, -.4, .4, 1.9, 1.925, .003); p.box('alu', .4, .45, -.36, -.31, 0, .08, .003, 'd'); p.box('alu', .4, .45, .31, .36, 0, .08, .003, 'd')
p.tube('chrome', [(0, .375, 1.0), (0, .375, 1.98), (0, .35, 2.05), (0, .29, 2.075), (0, .14, 2.075), (0, .11, 2.05)], .013, 10); p.lathe('chrome', [(.014, 2.055), (.02, 2.04), (.085, 2.015), (.085, 2.005), (0, 2.004)], (0, .11, 0), n=20); p.box('chrome', -.13, .13, .345, .39, 1.0, 1.045, .01)
for s in (-1, 1): p.lathe('chrome', [(.026, 0), (.028, .03), (.024, .05), (0, .052)], (s * .1, .345, 1.022), 'y', 14)
p.box('alu', -.14, .14, .28, .39, 1.2, 1.208, .002); p.lathe('blue', [(.028, 1.21), (.03, 1.22), (.03, 1.35), (.014, 1.37), (.014, 1.39), (0, 1.39)], (-.07, .33, 0), n=12); p.lathe('steel', [(.05, .004), (.045, .006), (0, .004)], (0, 0, 0), n=14)

p = Part(6, 'marble')
for s in (-1, 1): p.box('stone', *sorted((s * .82, s * .62)), -.22, .22, .06, .42, .006, 'u'); p.box('stone', *sorted((s * .86, s * .58)), -.26, .26, 0, .06, .006, 'd')
p.box('stone', -1, 1, -.3, .3, .42, .5, .012)

p = Part(5, 'pump'); p.box('stone', -.95, .95, -.42, .42, 0, .16, .015, 'd'); p.box('iron', -.85, .85, -.3, .3, .16, .22, .005, 'd')   # motor on the left, the pump house on the right
p.lathe('pumpblue', [(0, -.78), (.2, -.78), (.3, -.75), (.34, -.7), (.34, .02), (.3, .06), (.12, .08), (.1, .16)], (0, 0, .66), 'x', 28)
for k in range(20): t = 2 * math.pi * k / 20; c, s_ = math.cos(t), math.sin(t); n = V((0, -s_, c)) * .006; a = V((-.66, c * .335, .66 + s_ * .335)); b = V((0, c * .4, s_ * .4)) - V((0, c * .335, s_ * .335)); p.faces('pumpblue', [a - n, a - n + b, a + n + b, a + n] + [q + V((.64, 0, 0)) for q in (a - n, a - n + b, a + n + b, a + n)], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (0, 3, 2, 1), (4, 5, 6, 7)])
p.box('pumpblue', -.5, -.2, -.14, .14, 1.0, 1.14, .01, 'd'); p.box('iron', -.52, -.18, -.16, .16, 1.14, 1.155, .003); p.lathe('steel', [(.045, .06), (.045, .3)], (0, 0, .66), 'x', 14); p.lathe('iron', [(.09, .14), (.09, .2), (.045, .2)], (0, 0, .66), 'x', 16)
p.lathe('pumpblue', [(0, -.2), (.3, -.2), (.38, -.15), (.4, -.05), (.4, .05), (.38, .15), (.3, .2), (0, .2)], (.54, 0, .66), 'y', 28); p.lathe('iron', [(.14, .2), (.14, .32), (.21, .32), (.21, .36), (.13, .36), (.12, .3), (0, .3)], (.54, 0, .66), 'y', 20); p.lathe('iron', [(.13, .66), (.13, 1.16), (.2, 1.16), (.2, 1.2), (.17, 1.2), (.17, 1.24), (.2, 1.24), (.2, 1.28), (0, 1.28)], (.77, 0, 0), n=20)
for k in range(8): t = 2 * math.pi * k / 8; p.lathe('steel', [(.014, 1.28), (.014, 1.295), (0, 1.295)], (.77 + .165 * math.cos(t), .165 * math.sin(t), 0), n=6); p.lathe('steel', [(.012, .36), (.012, .375), (0, .375)], (.54 + .17 * math.cos(t), 0, .66 + .17 * math.sin(t)), 'y', 6)
for x in (-.55, -.05, .54): p.box('pumpblue', x - .06, x + .06, -.24, .24, .22, .42, .008, 'ud')
p.box('red', -.38, -.32, -.03, .03, 1.155, 1.18, .004, 'd'); p.box('alu', -.45, -.25, -.341, -.339, .6, .72, 0, 'b')

p = Part(6, 'filter'); p.lathe('teal', [(0, .16), (.35, .17), (.55, .23), (.655, .36), (.66, .42), (.66, 1.72), (.65, 1.8), (.55, 1.94), (.35, 2.03), (.12, 2.07), (.12, 2.14)], (0, 0, 0), n=36)
for z in (.44, 1.7): p.lathe('teal', [(.66, z - .02), (.68, z - .02), (.68, z + .02), (.66, z + .02)], (0, 0, 0), n=36)
p.lathe('iron', [(.12, 2.12), (.19, 2.12), (.19, 2.16), (0, 2.16)], (0, 0, 0), n=20); p.tube('iron', [(0, 0, 2.16), (0, 0, 2.3)], .07, 12); p.lathe('iron', [(.2, .64), (.2, .69), (.24, .69), (.24, .73), (0, .73)], (0, 0, 1.0), 'y', 24)
for k in range(10): t = 2 * math.pi * k / 10; p.lathe('steel', [(.014, .73), (.014, .75), (0, .75)], (.21 * math.cos(t), 0, 1.0 + .21 * math.sin(t)), 'y', 6)
for x, y in ((-.42, -.42), (.42, -.42), (-.42, .42), (.42, .42)): p.tube('teal', [(x, y, 0), (x, y, .5)], .035, 8); p.lathe('iron', [(.08, 0), (.08, .015), (0, .015)], (x, y, 0), n=10)
p.tube('brass', [(.28, -.58, 1.45), (.28, -.68, 1.45)], .012, 6); p.lathe('brass', [(.075, 0), (.075, .035), (.066, .035)], (.28, -.67, 1.45), 'y', 20); p.lathe('paper', [(.066, .03), (0, .03)], (.28, -.67, 1.45), 'y', 20); p.box('gap', .278, .282, -.7012, -.7, 1.45, 1.5, 0, 'b')

p = Part(6, 'pipes')
for y, z, R, m in ((.1, .2, .125, 'teal'), (-.15, .24, .068, 'vend')):
    p.tube(m, [(-1.6, y, z), (1.6, y, z)], R, 16, (False, False))
    for x in (-1.5, -.1, 1.3): p.lathe('iron', [(R, x - .035), (R * 1.35, x - .035), (R * 1.35, x + .035), (R, x + .035)], (0, y, z), 'x', 16); p.lathe('gap', [(R * 1.36, x - .003), (R * 1.36, x + .003)], (0, y, z), 'x', 16)
for x in (-1.0, .7): p.box('iron', x, x + .04, -.24, .24, 0, .05, .003, 'd'); p.box('iron', x, x + .04, -.03, .0, .05, .42, .003, 'd'); p.tube('steel', [(x + .02, .1 + .135 * math.cos(t), .2 + .135 * math.sin(t)) for t in (math.pi * i / 8 for i in range(9))], .008, 6)

p = Part(6, 'boiler'); p.box('cream enamel', -.4, .4, -.39, .4, .1, 1.7, .012, 'd'); p.box('iron', -.42, .42, -.42, .42, 0, .1, .006, 'd'); p.front('cream enamel', -.37, .37, .16, .92, [(0, -.39), (0, -.4), (.004, -.404)]); p.front('cream enamel', -.37, .37, .95, 1.66, [(0, -.39), (0, -.4), (.004, -.404)]); p.box('black', -.28, .28, -.4075, -.404, 1.2, 1.5, .002, 'b')
for x in (-.18, 0): p.lathe('steel', [(.055, 0), (.055, .012), (.048, .012)], (x, -.4075, 1.36), 'y', 20); p.lathe('paper', [(.048, .008), (0, .008)], (x, -.4075, 1.36), 'y', 20); p.box('gap', x - .002, x + .002, -.4165, -.4155, 1.36, 1.395, 0, 'b')
p.lathe('red', [(.03, 0), (.028, .025), (0, .026)], (.17, -.4075, 1.38), 'y', 14)
for k in range(5): p.box('gap', -.24, .24, -.4055, -.404, .3 + k * .05, .315 + k * .05, 0, 'b')
for x, y, m, R in ((-.2, .2, 'brass', .024), (.18, .22, 'brass', .024), (0, -.02, 'cream enamel', .075)): p.tube(m, [(x, y, 1.69), (x, y, 2.7)], R, 12, (False, False)); p.lathe('iron', [(R * 1.8, 1.7), (R * 1.8, 1.72), (R, 1.73)], (x, y, 0), n=12)
p.lathe('brass', [(.04, 2.05), (.045, 2.07), (.045, 2.12), (.04, 2.14)], (-.2, .2, 0), n=12); p.lathe('red', [(.05, 0), (.05, .01), (0, .012)], (-.2, .16, 2.095), 'y', 12)

S.render.engine = 'CYCLES'; S.cycles.samples = int(os.environ.get('SPP', 16)); S.cycles.use_denoising = False; S.render.bake.margin = 6; S.view_settings.view_transform = 'Raw'; S.render.bake.use_clear = True
for sheet in ([int(x) for x in os.environ['ONLY'].split(',')] if 'ONLY' in os.environ else range(7)):
    mine = [(n, b) for s, n, b in parts if s == sheet]; big = bmesh.new(); tag = big.faces.layers.int.new('part')
    for k, (n, b) in enumerate(mine):
        b.normal_update(); vs = [big.verts.new(v.co + V((k * 5, 0, 0))) for v in b.verts]; b.verts.index_update()
        for f in b.faces: g = big.faces.new([vs[v.index] for v in f.verts]); g.material_index = f.material_index; g.smooth = f.smooth; g[tag] = k
    bmesh.ops.remove_doubles(big, verts=big.verts, dist=1e-6); me = bpy.data.meshes.new('sheet'); big.to_mesh(me); big.free(); [me.materials.append(m) for m in order]; me.uv_layers.new(name='UVMap'); me.set_sharp_from_angle(angle=math.radians(38)); o = bpy.data.objects.new('sheet', me); S.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(55), island_margin=.0, area_weight=0, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT'); at = me.uv_layers[0].data; few = {index[k] for k in ('gap', 'black', 'glass')}; share = {'fridge': .8, 'wheelie': .6, 'locker': .85, 'bath': .7, 'crateside': .85, 'cratetop': .75, 'croof': .5, 'lifeguard': .8, 'cubicle': .55, 'filter': .8, 'boiler': .85}; plain = {index['blue paint']: .6, index['iron']: .7, index['alu']: .8}
    for q in me.polygons:   # plain and hidden things need fewer dots
        k = .15 if q.material_index in few else plain.get(q.material_index, 1) * share.get(mine[me.attributes['part'].data[q.index].value][0], 1)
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
