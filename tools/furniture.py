"""Scanned furniture and plants from Poly Haven (CC0): slimmed down, sized to the game's furniture, and all in one picture.
Run with Blender's Python: python3 furniture.py FOLDER_WITH_1K_GLTF OUT_FOLDER   then pack2.mjs OUT/furniture.glb assets/furniture.glb
Writes OUT/furniture.glb and assets/tex/scan_{c,n,r}.webp, leaf_c.webp."""
import bpy, bmesh, re, sys, os, glob, math, random
import numpy as np
from mathutils import Matrix as MX, Vector as V
from PIL import Image, ImageFilter
SRC, OUT = sys.argv[1:3]; HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/assets/'; os.makedirs(OUT, exist_ok=True); random.seed(5)
W, H, T = 4096, 4096, 512; free = [(x, y) for y in range(0, H, T) for x in range(0, W, T)]; blocks = [(x, 2048) for x in (0, 1024, 2048)] + [(x, 3072) for x in range(0, W, 1024)]; free = [(x, y) for x, y in free if y < 2048 or (y < 3072 and x >= 3072)]
colour, normal, rough = Image.new('RGB', (W, H), (90, 90, 90)), Image.new('RGB', (W // 2, H // 2), (128, 128, 255)), Image.new('RGB', (W // 2, H // 2), (255, 200, 0)); slots = {}
bpy.ops.wm.read_factory_settings(use_empty=True); scan = bpy.data.materials.new('scan'); made = {}; loaded = {}
def picture(node, size, plain):
    if not node: return Image.new('RGB', (size, size), plain)
    i = node.image; return Image.open(bpy.path.abspath(i.filepath)).convert('RGB').resize((size, size), Image.LANCZOS)
def found(m, socket):   # the picture behind an input of a material
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'); todo = [l.from_node for l in b.inputs[socket].links]
    while todo:
        n = todo.pop()
        if n.type == 'TEX_IMAGE': return n
        todo += [l.from_node for i in n.inputs for l in i.links]
SMALL = ('kettle', 'cutting_board', 'brass_p', 'pot_enamel', 'bleach', 'wooden_bowl', 'microwave'); quarters = []
def tile(m):
    t = found(m, 'Base Color'); key = t.image.filepath if t else m.name
    if key in slots: return slots[key]
    small = any(k in key for k in SMALL)   # things you can hold share a tile between four
    if small and not quarters: a, b = free.pop(0); quarters.extend((a + i, b + j) for j in (0, T // 2) for i in (0, T // 2))
    size = T // 2 if small else T; x, y = (quarters if small else free).pop(0); slots[key] = x, y, size
    for img, socket, k, plain in ((colour, 'Base Color', 1, (90, 90, 90)), (normal, 'Normal', 2, (128, 128, 255)), (rough, 'Roughness', 2, (255, 180, 0))):
        q = picture(found(m, socket), size // k - 8 // k, plain); e = 4 // k
        if img is colour and 'CoffeeTable' in key: q = Image.fromarray(np.clip(np.asarray(q.convert('L'))[..., None] * np.array((.62, .4, .27)), 0, 255).astype(np.uint8))   # turquoise paint does not suit these rooms
        if img is colour and ('wicker_basket_02' in key or 'electric_stove' in key): q = q.point(lambda v: int(v * .78))   # too bright under a flashlight
        big = Image.fromarray(np.pad(np.asarray(q), ((e, e), (e, e), (0, 0)), 'edge')); img.paste(big, (x // k, y // k))
    return slots[key]
def load(name, only=None):
    """One mesh of a downloaded model, welded, with its pictures already in the big one."""
    key = (name, only)
    if key in loaded: return loaded[key].copy()
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{SRC}/{name}/{name}.gltf'); new = [o for o in bpy.data.objects if o not in before]; bpy.context.view_layer.update(); bm = bmesh.new(); uv = None
    for o in sorted(new, key=lambda o: o.name):
        if o.type != 'MESH' or (only and not re.search(only, o.name)): continue
        me = o.data.copy(); me.transform(o.matrix_world); mats = [s.material for s in o.material_slots]; layer = me.uv_layers[0].data
        for p in me.polygons:
            x, y, size = tile(mats[p.material_index]); us = [layer[i].uv.copy() for i in p.loop_indices]; fx, fy = (math.floor(sum(u[k] for u in us) / len(us)) for k in (0, 1)); s = size - 8
            for i, u in zip(p.loop_indices, us): a, b = min(1, max(0, u[0] - fx)), min(1, max(0, u[1] - fy)); layer[i].uv = ((x + 4 + a * s) / W, 1 - (y + 4 + (1 - b) * s) / H)
            p.material_index = 0
        while len(me.uv_layers) > 1: me.uv_layers.remove(me.uv_layers[1])
        me.uv_layers[0].name = 'UVMap'
        for a in [a.name for a in me.attributes if a.name not in ('position', 'UVMap', 'material_index', '.edge_verts', '.corner_vert', '.corner_edge')]:
            try: me.attributes.remove(me.attributes[a])
            except Exception: pass
        bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.clear(); me.materials.append(scan)
    for o in new: bpy.data.objects.remove(o)
    loaded[key] = me; return me.copy()
def fit(me, size=None, tris=None, turn=0, at=(0, 0, 0)):
    if turn: me.transform(MX.Rotation(math.radians(turn), 4, 'Z'))
    P = np.array([v.co[:] for v in me.vertices]); lo, hi = P.min(0), P.max(0); s = [(size[k] / (hi[k] - lo[k])) if size and size[k] else None for k in range(3)]; one = next((x for x in s if x), 1); s = [x or one for x in s]
    me.transform(MX.Diagonal((*s, 1)) @ MX.Translation((-(lo[0] + hi[0]) / 2, -(lo[1] + hi[1]) / 2, -lo[2])))
    now = sum(len(p.vertices) - 2 for p in me.polygons)
    if tris and now > tris:
        o = bpy.data.objects.new('d', me); bpy.context.scene.collection.objects.link(o); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = tris / now; d.use_collapse_triangulate = True; bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); bpy.data.objects.remove(o)
    me.validate(); me.transform(MX.Translation(at)); me.shade_smooth(); me.set_sharp_from_angle(angle=math.radians(50)); return me
BOOKS = []
def books(width, height, at):   # a row of scanned books, each a plain block with the picture of its real spine, top and sides
    if not BOOKS:
        for n in range(20):
            before = set(bpy.data.objects)
            if n == 0: bpy.ops.import_scene.gltf(filepath=f'{SRC}/book_encyclopedia_set_01/book_encyclopedia_set_01.gltf'); books.src = sorted((o for o in bpy.data.objects if o not in before and o.type == 'MESH'), key=lambda o: o.name); bpy.context.view_layer.update()
            if n >= len(books.src): break
            o = books.src[n]; me = o.data; W4 = o.matrix_world; P = np.array([(W4 @ v.co)[:] for v in me.vertices]); lo, hi = P.min(0), P.max(0); layer = me.uv_layers[0].data; sides = {}
            for want, axes in (((0, -1, 0), (0, 2)), ((0, 0, 1), (0, 1)), ((-1, 0, 0), (1, 2)), ((1, 0, 0), (1, 2))):
                A, B = [], []
                for p in me.polygons:
                    if (W4.to_3x3() @ p.normal).normalized().dot(V(want)) > .75:
                        x, y, size = tile(o.material_slots[p.material_index].material); s = size - 8
                        for i, vi in zip(p.loop_indices, p.vertices): u = layer[i].uv; A.append([(P[vi][a] - lo[a]) / (hi[a] - lo[a]) for a in axes] + [1]); B.append(((x + 4 + u[0] * s) / W, 1 - (y + 4 + (1 - u[1]) * s) / H))
                sides[want] = (axes, np.linalg.lstsq(np.array(A), np.array(B), rcond=None)[0]) if len(A) > 3 else None
            BOOKS.append((hi - lo, sides))
        for o in books.src: bpy.data.objects.remove(o)
    me = bpy.data.meshes.new('books'); vs, fs, uv = [], [], []; x = 0
    while True:
        size, sides = random.choice(BOOKS); k = height / .24 * random.uniform(.8, 1); w, d, h = size[0] * random.uniform(.9, 1.5), size[1] * 1.05, size[2] * k
        if x + w > width: break
        back = random.uniform(-.012, .012)
        for want, got in sides.items():
            if not got: continue
            axes, fitted = got; flat = next(i for i in range(3) if want[i]); q = [(0, 0), (1, 0), (1, 1), (0, 1)]; q = q[::-1] if want == (-1, 0, 0) else q; i0 = len(vs)
            for a, b in q: c = [0, 0, 0]; c[axes[0]], c[axes[1]] = a, b; c[flat] = 1 if want[flat] > 0 else 0; vs.append((x + c[0] * w + at[0], (c[1] - .5) * d + back + at[1], c[2] * h + at[2])); uv.append(np.array([a, b, 1]) @ fitted)
            fs.append(tuple(range(i0, i0 + 4)))
        x += w + .001
    me.from_pydata(vs, [], fs); l = me.uv_layers.new(name='UVMap'); me.materials.append(scan)
    for i, q in enumerate(uv): l.data[i].uv = q
    return me
def model(name, *meshes):
    os_ = [bpy.data.objects.new(name, m) for m in meshes]
    for o in os_: bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    for o in bpy.context.view_layer.objects: o.select_set(o in os_)
    bpy.context.view_layer.objects.active = os_[0]
    if len(os_) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = o.data.name = name; made[name] = o; print(name, sum(len(p.vertices) - 2 for p in o.data.polygons), end='; ')
def boards(me, low=.05):   # how high the shelves of a rack are
    z = {}
    for p in me.polygons:
        if p.normal.z > .9: k = round(p.center.z / .02); z[k] = z.get(k, 0) + p.area
    top = max(z.values()); out = []
    for k in sorted(z):
        if z[k] > top * .3 and (not out or k * .02 - out[-1] > .12): out.append(k * .02)
    return [h for h in out if h > low]

model('sofa', fit(load('sofa_03'), (2.3, .95, .92), 5000)); model('armchair', fit(load('ArmChair_01'), (.92, .88, .98), 2800)); model('coffee', fit(load('CoffeeTable_01'), (1.3, .65, .42), 2200))
model('chair', fit(load('painted_wooden_chair_02'), (.46, .46, .95), 1000)); model('officechair', fit(load('dining_chair_02'), (.48, .52, 1.02), 1600)); model('table', fit(load('dining_table'), (2.4, 1.1, .78), 1048))
model('dresser', fit(load('painted_wooden_cabinet'), (1.3, .47, 1.05), 1500)); model('dresser_bed', fit(load('GothicCommode_01'), (1.3, .45, 1.0), 1800)); model('console', fit(load('ClassicConsole_01'), (1.1, .32, .82), 2600))
model('night', fit(load('ClassicNightstand_01'), (.45, .42, .55), 1000)); model('ottoman', fit(load('Ottoman_01'), (.8, .5, .45), 1200)); model('stool', fit(load('wooden_stool_01'), (.38, .38, .68), 900))
model('bed', fit(load('GothicBed_01'), (1.7, 2.12, 1.35), 5500)); model('box', fit(load('cardboard_box_01'), (.8, .6, .7), 700, turn=90)); model('gnome', fit(load('garden_gnome'), (.24, .2, .5), 3200)); model('car', fit(load('covered_car'), (1.8, 4.25, 1.42), 4200))
model('tv', fit(load('modern_wooden_cabinet'), (2.0, .45, .5), 1500), fit(load('Television_01'), (.68, None, None), 1300, at=(-.1, 0, .5)))
model('desk', fit(load('metal_office_desk'), (1.6, .75, .76), 1800), fit(load('classic_laptop'), (.36, None, None), 1400, at=(.05, -.02, .76)))
f = fit(load('wooden_bookshelf_worn'), (1.5, .36, 2.0), 1800); rows = boards(f); print('shelves', rows); full = [f]
for a, b in zip(rows, rows[1:] + [2.0]):
    room = b - a - .03
    if room < .13 or a > 1.85: continue
    x = -.66
    while x < .5:
        w = min(random.choice((.3, .45, .62)), .67 - x)
        if random.random() < .9: full.append(books(w, min(room * .95, .26), (x, -.03, a)))
        x += w + random.choice((.0, .03, .12))
model('shelf', *full)
r = fit(load('worn_metal_rack'), (.95, .42, 2.0), 900); rows = boards(r); print('rack', rows); full = []
for sx in (-.475, .475):
    k = r.copy(); k.transform(MX.Translation((sx, 0, 0))); full.append(k)
    for a, b in zip(rows, rows[1:] + [2.3]):
        x = sx - .4
        while x < sx + .2:
            w = random.uniform(.24, .4); h = min(b - a - .06, random.uniform(.16, .32))
            if x + w > sx + .43: break
            if random.random() < .8: full.append(fit(load('cardboard_box_01'), (w, .32, h), 130, turn=random.choice((0, 90, 180, 270)), at=(x + w / 2, random.uniform(-.02, .02), a)))
            x += w + .03
model('shelf_junk', *full)

# ---- Kitchens, bathrooms, bins and lockers from fitted.py: seven pictures of 1024 of their own, and scanned things on top.
with bpy.data.libraries.load(OUT + '/fitted.blend') as (there, here): here.meshes = [n for n in there.meshes if n.startswith('fit_')]
for i, (x, y) in enumerate(blocks):
    for img, kind, k in ((colour, 'c', 1), (normal, 'n', 2), (rough, 'r', 2)): q = np.asarray(Image.open(f'{OUT}/sheet_{i}_{kind}.png').convert('RGB').resize(((1024 - 8) // k,) * 2, Image.LANCZOS)); img.paste(Image.fromarray(np.pad(q, ((4 // k,) * 2, (4 // k,) * 2, (0, 0)), 'edge')), (x // k, y // k))
def own(name, at=(0, 0, 0), size=(1, 1, 1), turn=0, cut=None):   # cut: keep only what is between two planes along x or y
    me = bpy.data.meshes['fit_' + name].copy(); x, y = blocks[me['sheet']]; me.uv_layers[0].name = 'UVMap'
    for u in me.uv_layers[0].data: a, b = u.uv; u.uv = ((x + 4 + a * 1016) / W, 1 - (y + 4 + (1 - b) * 1016) / H)
    for a in [a.name for a in me.attributes if a.name not in ('position', 'UVMap', 'sharp_edge', 'sharp_face', 'material_index', '.edge_verts', '.corner_vert', '.corner_edge')]:
        try: me.attributes.remove(me.attributes[a])
        except Exception: pass
    if cut:
        axis, lo, hi = cut; bm = bmesh.new(); bm.from_mesh(me)
        for v, s in ((lo, -1), (hi, 1)): n = [0, 0, 0]; n[axis] = s; c = [0, 0, 0]; c[axis] = v; bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=c, plane_no=n, clear_outer=True)
        bm.to_mesh(me); bm.free()
    me.materials.clear(); me.materials.append(scan)
    for p in me.polygons: p.material_index = 0
    me.transform(MX.Translation(at) @ MX.Rotation(math.radians(turn), 4, 'Z') @ MX.Diagonal((*size, 1))); return me
def flip(me): me.flip_normals(); return me
def ends(w, k=1): return own('side', (-w, 0, 0), (1, k, 1)), flip(own('side', (w, 0, 0), (-1, k, 1)))
def core(size, at, m='foliage'): me = bpy.data.meshes.new('core'); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); bmesh.ops.scale(bm, verts=bm.verts, vec=size); bmesh.ops.translate(bm, verts=bm.verts, vec=at); bm.to_mesh(me); bm.free(); me.uv_layers.new(name='UVMap'); me.materials.append(bpy.data.materials.get(m) or bpy.data.materials.new(m)); return me
mug = lambda x, y, z: fit(load('pot_enamel_01'), (.16, None, None), 260, turn=200, at=(x, y, z))
model('counter', own('drawers', (-.9, 0, 0)), own('door', (-.3, 0, 0)), own('door', (.3, 0, 0)), own('door', (.9, 0, 0)), own('top'), *ends(1.2), fit(load('vintage_microwave'), (.52, .36, .27), 420, at=(-.8, .08, .92)), fit(load('vintage_electric_kettle'), (.26, None, None), 700, turn=30, at=(.2, .05, .92)), fit(load('wooden_cutting_board'), (.4, None, None), 200, turn=8, at=(.8, -.05, .92)))
k = .667 / .6; model('counter_hob', own('drawers', (-.967, 0, 0), (k, 1, 1)), own('door', (-.3, 0, 0), (k, 1, 1)), fit(load('electric_stove'), (.6, .62, .935), 1500, at=(.333, .0, 0)), own('door', (.967, 0, 0), (k, 1, 1)), own('top', (-.1, 0, 0), cut=(0, -1.2, .133)), own('top', (.1, 0, 0), cut=(0, .533, 1.2)), *ends(1.3), fit(load('brass_pot_01'), (.24, None, None), 500, at=(.2, .1, .935)), fit(load('brass_pan_01'), (.3, None, None), 400, turn=160, at=(.48, -.06, .935)), mug(-.95, .1, .92))
model('counter_sink', own('doors', (-.325, 0, 0)), own('doors', (.325, 0, 0)), own('sinktop'), *ends(.65), fit(load('bleach_bottle'), (None, None, .25), 260, turn=20, at=(.58, .24, .92)), mug(-.4, 0, .927))
c4 = [own('drawers' if (i, s) in ((0, 0), (3, 1)) else 'door', ((-.795 + i * .53) * (1, -1)[s], (-.156, .156)[s], .015), (.53 / .6, 1, 1), 180 * s, (1, -.4, .13)) for i in range(4) for s in (0, 1)]
model('island', *c4, *[flip(own('side', (s * 1.06, 0, .015), (-s, 1.45, 1))) if s > 0 else own('side', (-1.06, 0, .015), (1, 1.45, 1)) for s in (-1, 1)], own('islandtop'), fit(load('wooden_bowl_01'), (.34, None, None), 500, at=(.5, .1, .94)), fit(load('wooden_cutting_board'), (.42, None, None), 200, turn=100, at=(-.5, -.1, .94)), fit(load('brass_pan_01'), (.28, None, None), 400, turn=250, at=(-.05, .15, .94)))
model('fridge', own('fridge')); model('washer', own('washer')); model('toilet', own('toilet')); model('bath', own('bath')); model('basin', own('basin'), own('mirrorframe')); model('locker', own('locker')); model('wheelie', own('wheelie')); model('bins', own('wheelie', (0, -.36, 0), turn=-90), own('wheelie', (.02, .36, 0), turn=-86))
model('wardrobe', fit(load('GothicCabinet_01'), (1.8, .6, 2.1), 2600)); model('bench', fit(load('tool_cart'), (.95, .6, .95), 1600), fit(load('metal_tool_chest'), (.5, .34, None), 1100, turn=4, at=(-.12, .06, .72)))
model('bin', fit(load('metal_trash_can', '^metal_trash_can(_handle.*)?$'), (.4, .38, .62), 700), fit(load('metal_trash_can', '^metal_trash_can_lid'), (.37, .37, .08), 300, at=(0, 0, .59))); model('basket', fit(load('wicker_basket_02', 'base'), (.46, .42, .5), 1000), fit(load('wicker_basket_02', 'lid'), (.47, .43, .12), 500, turn=9, at=(0, 0, .46))); model('crate', *[own('crateside', turn=t * 90) for t in range(4)], own('cratetop'))

both = lambda name, *axis: [own(name), flip(own(name, size=tuple(-1 if i in axis else 1 for i in range(3))))]   # one half, and its mirror image
model('truck', *both('truck', 1)); model('van', *both('van', 0)); X = lambda me: (me.transform(MX.Diagonal((-1, -1, 1, 1))), me)[1]
model('container', *[own('cside', (-2.175 + i * 1.45, 0, 0)) for i in range(4)], *[X(own('cside', (-2.175 + i * 1.45, 0, 0))) for i in range(4)], own('crail'), X(own('crail')), *both('cpost', 1), *[X(q) for q in both('cpost', 1)], *[q for x in (-1.45, 1.45) for m in both('croof', 1) for q in [(m.transform(MX.Translation((x, 0, 0))), m)[1]]], *both('cdoor', 1), *[(m.transform(MX.Translation((-1.83, y, 0)) @ MX.Rotation(-math.pi / 2, 4, 'Z') @ MX.Diagonal((.76, 1, 1, 1))), m)[1] for y, m in ((-.55, own('cside')), (.55, own('cside')))])
glow = lambda size, at: core(size, at, 'tube')
model('vending', own('vending'), glow((.56, .02, .02), (-.112, -.345, 1.68)))
model('reception', own('reception'), fit(load('classic_laptop'), (.36, None, None), 1000, turn=180, at=(-.2, .1, .76)))
for n in ('turnstile', 'lifeguard', 'pump', 'cubicle', 'cloak', 'bleacher', 'floats', 'shower', 'marble', 'filter', 'pipes', 'boiler'): model(n, own(n))

# ---- Leaves. Twigs are photographed flat, and hedges, trees and planters are built from those pictures.
leaf = bpy.data.materials.new('leaves'); SPR = 512; sheet = Image.new('RGBA', (SPR * 2, SPR * 2)); 
def snap(name, spot, part, tint=(1, 1, 1)):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{SRC}/{name}/{name}.gltf'); new = [o for o in bpy.data.objects if o not in before]; ms = sorted((o for o in new if o.type == 'MESH'), key=lambda o: o.name); bpy.context.view_layer.update()
    P = np.array([(o.matrix_world @ v.co)[:] for o in ms for v in o.data.vertices]); xs = np.sort(P[:, 0]); gaps = [i for i in range(len(xs) - 1) if xs[i + 1] - xs[i] > .008]; cutx = [xs[0]] + [xs[i + 1] for i in gaps] + [1e9]; pieces = [(a, b) for a, b in zip(cutx, cutx[1:])]; big = sorted(pieces, key=lambda q: -((P[:, 0] >= q[0]) & (P[:, 0] < q[1])).sum())[part % len(pieces)]
    Q = P[(P[:, 0] >= big[0]) & (P[:, 0] < big[1])]; lo, hi = Q.min(0), Q.max(0); s = bpy.context.scene; cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; size = max(hi[0] - lo[0], hi[2] - lo[2]) * (1.02 if name[0] == 'f' else .78); cam.ortho_scale = size; co = bpy.data.objects.new('c', cam); s.collection.objects.link(co); s.camera = co; co.location = ((lo[0] + hi[0]) / 2, lo[1] - 5, (lo[2] + size / 2) if name[0] == 'f' else (hi[2] - size / 2)); co.rotation_euler = (math.pi / 2, 0, 0)
    hidden = [o for o in made.values()]; [setattr(o, 'hide_render', True) for o in hidden]
    w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[1].default_value = 1.6; s.render.film_transparent = True; s.render.engine = 'CYCLES'; s.cycles.samples = 24; s.cycles.use_denoising = False; s.cycles.max_bounces = 4; s.render.resolution_x = s.render.resolution_y = SPR; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.view_settings.view_transform = 'Standard'; s.render.filepath = f'{OUT}/leaf{spot}.png'; bpy.ops.render.render(write_still=True)
    a = np.asarray(Image.open(f'{OUT}/leaf{spot}.png').convert('RGBA')).astype(np.float32); a[..., :3] *= np.array(tint); im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA'); sheet.paste(im, (spot % 2 * SPR, spot // 2 * SPR)); print('leaf', spot, name, len(pieces), round(float((a[..., 3] > 128).mean()), 2))
    for o in new + [co]: bpy.data.objects.remove(o)
    for o in hidden: o.hide_render = False
G = (1.5, 2.1, 1.25); snap('shrub_04', 0, 0, G); snap('shrub_04', 1, 1, G); snap('shrub_04', 2, 2, G); snap('fern_02', 3, 0, (4, 3.6, 3.6))
a = np.asarray(sheet).copy(); solid = a[..., 3] > 100; rgb = Image.fromarray(np.where(solid[..., None], a[..., :3], 0).astype(np.uint8)); m = Image.fromarray((solid * 255).astype(np.uint8)); fill = np.asarray(rgb).astype(np.float32)   # leaves bleed outwards so far-away ones don't get dark rims
for r_ in (2, 6, 20, 60): b = np.asarray(rgb.filter(ImageFilter.GaussianBlur(r_))).astype(np.float32); k = np.asarray(m.filter(ImageFilter.GaussianBlur(r_))).astype(np.float32)[..., None] / 255; ok = (k > .02) & (fill.sum(2, keepdims=True) == 0); fill = np.where(ok, b / np.maximum(k, .02), fill)
Image.fromarray(np.dstack([np.clip(fill, 0, 255), a[..., 3]]).astype(np.uint8), 'RGBA').save(HERE + 'tex/leaf_c.webp', quality=78, method=6, alpha_quality=80)
def cards(spots, out, kinds=(0, 1, 2)):   # spots: (place, which way is out, size)
    me = bpy.data.meshes.new('leaves'); vs, fs, uv, ns = [], [], [], []
    for p, n, s in spots:
        n = V(n).normalized(); face = (n + V((random.gauss(0, .55), random.gauss(0, .55), random.gauss(0, .45)))).normalized(); up = (V((0, 0, 1)) * .7 + n * .5 + V((random.gauss(0, .5), random.gauss(0, .5), random.gauss(0, .3)))); side = up.cross(face).normalized(); up = face.cross(side).normalized(); k = random.choice(kinds); u0, v0 = k % 2 * .5, 1 - (k // 2 + 1) * .5; c = V(p); i = len(vs)
        for a, b in ((-.5, -.3), (.5, -.3), (.5, .7), (-.5, .7)): vs.append(c + side * a * s + up * b * s); uv.append((u0 + (a + .5) * .5, v0 + (b + .3) * .5)); ns.append((n + V((0, 0, .35))).normalized())
        fs.append((i, i + 1, i + 2, i + 3))
    me.from_pydata(vs, [], fs); l = me.uv_layers.new(name='UVMap'); me.materials.append(leaf)
    for p in me.polygons: p.use_smooth = True
    for i, q in enumerate(uv): l.data[i].uv = q
    me.normals_split_custom_set_from_vertices(ns); return me
sp = []; hx, hy, hz = 2.24, .33, 1.06
for i in range(1700):
    side = random.choices(('f', 'b', 't', 'l', 'r'), (4.6, 4.6, 3.2, .8, .8))[0]; x, y, z = random.uniform(-hx, hx), random.uniform(-hy, hy), random.uniform(.04, hz); bump = .035 * math.sin(x * 5 + z * 3) + random.uniform(-.05, .03)
    if side in 'fb': s = -1 if side == 'f' else 1; sp.append(((x, s * (hy + bump), z), (0, s, .15), random.uniform(.2, .32)))
    elif side == 't': sp.append(((x, y, hz + bump), (0, y, 1), random.uniform(.2, .32)))
    else: s = -1 if side == 'l' else 1; sp.append(((s * (hx + bump), y, z), (s, 0, .15), random.uniform(.2, .32)))
model('hedge', core((4.4, .6, 1.02), (0, 0, .51)), cards(sp, None))
sp = []
for _ in range(900):
    d = V((random.gauss(0, 1), random.gauss(0, 1), random.gauss(0, .85))).normalized(); r_ = random.uniform(.55, 1) ** .5; lump = 1 + .16 * math.sin(d.x * 5 + 1) + .13 * math.sin(d.y * 6 + d.z * 4); sp.append(((d.x * 1.45 * r_ * lump, d.y * 1.45 * r_ * lump, 3.75 + d.z * 1.3 * r_ * lump), tuple(d), random.uniform(.5, .85)))
def limb(a, b, r0, r1, n=9):
    a, b = V(a), V(b); me = bpy.data.meshes.new('limb'); bm = bmesh.new(); bmesh.ops.create_cone(bm, segments=n, radius1=r0, radius2=r1, depth=(b - a).length, cap_ends=False); q = V((0, 0, 1)).rotation_difference(b - a); bmesh.ops.transform(bm, matrix=MX.Translation((a + b) / 2) @ q.to_matrix().to_4x4(), verts=bm.verts); bm.to_mesh(me); bm.free(); me.shade_smooth(); l = me.uv_layers.new(name='UVMap'); me.materials.append(bpy.data.materials.get('bark') or bpy.data.materials.new('bark'))
    for p in me.polygons:
        for i in p.loop_indices: c = me.vertices[me.loops[i].vertex_index].co; l.data[i].uv = (c.z / .5, (math.atan2(c.y - a.y, c.x - a.x) * r0) / .5)
    return me
model('tree', limb((0, 0, 0), (.05, .02, 2.2), .17, .11, 12), *[limb((.05, .02, 2.0 + .1 * i), (math.cos(i * 1.3) * .95, math.sin(i * 1.3) * .95, 3.5 + .22 * i), .075, .025) for i in range(5)], cards(sp, None))
sp = [((random.uniform(-.52, .52), random.uniform(-.17, .17), random.uniform(.4, .5)), (random.uniform(-.5, .5), random.uniform(-.7, .7), 1), random.uniform(.24, .36)) for _ in range(70)]
model('planter', fit(load('planter_box_01'), (1.2, .5, .46), 700), cards(sp, None))
sp = [((random.uniform(-.05, .05), random.uniform(-.05, .05), random.uniform(.42, .62)), (math.cos(i * 2.4) * .9, math.sin(i * 2.4) * .9, .5), random.uniform(.5, .72)) for i in range(26)]
model('plant', fit(load('planter_pot_clay'), (.4, .4, .4), 700), cards(sp, None, (3,)))

print('\nroom left', len(free)); colour.save(HERE + 'tex/scan_c.webp', quality=80, method=6); normal.save(HERE + 'tex/scan_n.webp', quality=82, method=6); rough.save(HERE + 'tex/scan_r.webp', quality=74, method=6); bpy.context.view_layer.update()
for o in bpy.data.objects: o.select_set(o in made.values())
bpy.ops.export_scene.gltf(filepath=OUT + '/furniture.glb', export_format='GLB', export_yup=True, use_selection=True, export_animations=False, export_image_format='NONE')
