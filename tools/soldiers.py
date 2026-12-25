"""Turns Microsoft Rocketbox avatars and motion capture (MIT licence, github.com/microsoft/Microsoft-Rocketbox) into
assets/men.glb, assets/men/*.webp and js/moves.js.  python3 tools/soldiers.py <rocketbox folder> <work folder>
then: node tools/pack2.mjs <work>/men.glb assets/men.glb
The hostage is a file of its own: add the word 'hostage' at the end, and pack <work>/men.glb as assets/hostage.glb
Every bone's rest turn is 'none', so the game can work with turns in the person's own space: x its left, y up, z forward."""
import bpy, sys, os, json, struct, math
import numpy as np
from mathutils import Matrix, Quaternion
from PIL import Image, ImageFilter

SRC, WORK = sys.argv[1], sys.argv[2]
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AV, MO = SRC + '/Assets/Avatars/Professions/', SRC + '/Assets/Animations/'
# name in the game, avatar, patches of cloth to put over badges (x0 y0 x1 y1, and from how far to copy; in 500ths of the picture)
MEN = [
  ('attack1', 'Police_Male_02', 'm158', [(214, 126, 286, 162, 0, 34), (194, 208, 244, 236, 0, 34)], None),
  ('attack2', 'Police_Female_01', 'm157', [(212, 208, 266, 236, 0, -30), (56, 256, 96, 280, 0, 30), (408, 256, 448, 280, 0, 34), (252, 412, 294, 488, -38, 0)], None),
  ('defend1', 'Military_Male_01', 'sm002', [(66, 258, 110, 316, 0, 62), (390, 262, 436, 316, 0, 62)], (1.0, 0.80, 0.56)),
  ('defend2', 'Military_Male_03', 'sm004', [(70, 244, 114, 298, -52, 0), (388, 244, 436, 300, 50, 0)], (0.80, 0.78, 0.52)),
  ('defend3', 'Military_Male_04', 'sm005', [(70, 258, 114, 316, 0, 62), (390, 262, 436, 316, 0, 62)], (0.95, 0.73, 0.5)),
]
if 'hostage' in sys.argv: AV = SRC + '/Assets/Avatars/Adults/'; MEN = [('hostage', 'Male_Adult_08', 'm014', [], None)]
KEEP = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [f'{s} {b}' for s in 'LR' for b in ['Clavicle', 'UpperArm', 'Forearm', 'Hand'] + [f'Finger{a}{b}' for a in range(5) for b in ['', '1', '2']] + ['Thigh', 'Calf', 'Foot', 'Toe0']]
TO = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))  # Blender to the person's own space
short = lambda n: n.replace('Bip01 ', '')
game = lambda n: n.replace(' ', '')

def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=path)
    return next(o for o in bpy.data.objects if o.type == 'ARMATURE')
def turn(m): return TO @ m.to_3x3().normalized() @ TO.transposed()

rest = None; glb = []
for name, avatar, tag, patches, tint in MEN:
    arm = load(f'{AV}{avatar}/Export/{avatar}.fbx'); arm.animation_data_clear(); arm.data.pose_position = 'REST'; bpy.context.view_layer.update()
    W = arm.matrix_world; joints = {short(b.name): (TO @ (W @ b.head_local)) for b in arm.data.bones}; turns = {short(b.name): (W @ b.matrix_local).to_3x3().normalized() for b in arm.data.bones}
    rest = rest or (joints, turns); up = {short(b.name): short(b.parent.name) if b.parent else None for b in arm.data.bones}
    def home(n):
        while n not in KEEP: n = up[n]
        return n
    ob = next(o for o in bpy.data.objects if o.type == 'MESH'); me = ob.data; me.calc_loop_triangles(); M = ob.matrix_world; N = M.to_3x3().inverted().transposed()
    groups = {g.index: g.name for g in ob.vertex_groups}; uv = me.uv_layers[0].data; print(name, len(me.loop_triangles), [m.name for m in me.materials], 'uv', min(min(l.uv) for l in uv), max(max(l.uv) for l in uv))
    # one picture for the whole person: body, head, helmet, and the rest sharing the last quarter
    slots = {}; left = [(1024, 1024, 1024, 512), (1024, 1536, 512, 512), (1536, 1536, 512, 512)]
    for m in me.materials:
        k = m.name.split('.')[0].replace(tag + '_', '')
        slots[k] = {'body': (0, 0, 1024, 1024), 'head': (1024, 0, 512, 512), 'helmet': (1024, 512, 1024, 512), 'opacity': (1536, 0, 512, 512)}.get(k)
    # equipment and the few loose things
    spare = [(0, 1024, 1024, 1024), (1024, 1024, 512, 512), (1536, 1024, 512, 512), (1024, 1536, 512, 512)]
    for k in slots: slots[k] = slots[k] or spare.pop(0)
    S = 2048; col = Image.new('RGB', (S, S), (60, 60, 60)); nor = Image.new('RGB', (S, S), (128, 128, 255)); rou = Image.new('L', (S, S), 200)
    T = f'{AV}{avatar}/Textures/{tag}_'
    for k, (x, y, w, h) in slots.items():
        if k == 'opacity' and name == 'hostage': continue
        f = next((p for p in (T + k + '_color_acu.tga', T + k + '_color.tga') if os.path.exists(p)), None); c = Image.open(f).convert('RGB')
        if k == 'body':
            q = c.width / 500
            for x0, y0, x1, y1, dx, dy in patches:
                b = [round(v * q) for v in (x0, y0, x1, y1)]; bit = c.crop((b[0] + round(dx * q), b[1] + round(dy * q), b[2] + round(dx * q), b[3] + round(dy * q))); mask = Image.new('L', bit.size, 0); mask.paste(255, (9, 9, bit.width - 9, bit.height - 9)); c.paste(bit, b[:2], mask.filter(ImageFilter.GaussianBlur(4)))
        if tint and k != 'head':
            a = np.asarray(c).astype(np.float32) / 255; hi, lo = a.max(2), a.min(2); skin = np.clip(((hi - lo) / (hi + 1e-3) - 0.27) * 9, 0, 1) * (a[..., 0] > a[..., 2]); g = a.mean(2, keepdims=True); t = (g * 0.75 + a * 0.25) ** 1.12 * np.array(tint, np.float32); c = Image.fromarray((np.clip(t + (a - t) * skin[..., None], 0, 1) * 255).astype(np.uint8))
        elif k != 'head': c = c.point([min(255, int(v * (0.62 if name == 'hostage' else 1.12))) for v in range(256)] * 3)
        col.paste(c.resize((w, h), Image.LANCZOS), (x, y)); nor.paste(Image.open(T + k + '_normal.tga').convert('RGB').resize((w, h), Image.LANCZOS), (x, y))
        s = Image.open(T + k + '_specular.tga').convert('L').resize((w, h), Image.LANCZOS); base = {'head': 178, 'helmet': 205, 'opacity': 40}.get(k, 232); rou.paste(s.point([max(35, int(base - v * (0.55 if k != 'head' else 0.7))) for v in range(256)]), (x, y))
    os.makedirs(HERE + '/assets/men', exist_ok=True)
    col.save(f'{HERE}/assets/men/{name}_c.webp', quality=82, method=6); nor.resize((1024, 1024), Image.LANCZOS).save(f'{HERE}/assets/men/{name}_n.webp', quality=80, method=6); rou.resize((1024, 1024), Image.LANCZOS).save(f'{HERE}/assets/men/{name}_r.webp', quality=70, method=6)
    weights = []
    for v in me.vertices:
        w = {}
        for g in v.groups:
            if g.weight > 0.004 and groups[g.group].startswith('Bip01'): h = home(short(groups[g.group])); w[h] = w.get(h, 0) + g.weight
        w = sorted(w.items(), key=lambda x: -x[1])[:4]; s = sum(x for _, x in w) or 1; weights.append([(KEEP.index(n), x / s) for n, x in w] or [(0, 1)])
    normals = me.corner_normals; parts = {}
    for t in me.loop_triangles:
        k = me.materials[t.material_index].name.split('.')[0].replace(tag + '_', '')
        if k == 'opacity' and name == 'hostage': continue  # loose strands of hair, not a visor
        x, y, w, h = slots[k]; p = parts.setdefault('visor' if k == 'opacity' else 'man', ({}, []))
        for li in t.loops:
            vi = me.loops[li].vertex_index; u = uv[li].uv; n = (TO @ (N @ normals[li].vector)).normalized(); U = ((x + (u[0] % 1.0 if not 0 <= u[0] <= 1 else u[0]) * w) / S, (y + (1 - (u[1] % 1.0 if not 0 <= u[1] <= 1 else u[1])) * h) / S)
            key = (vi, round(U[0], 5), round(U[1], 5), round(n.x, 2), round(n.y, 2), round(n.z, 2)); p[1].append(p[0].setdefault(key, len(p[0])))
    prims = []
    for part, (verts, idx) in parts.items():
        P, Nn, Uu, Jj, Ww = [], [], [], [], []
        for vi, a, b, *n in verts: P.append(TO @ (M @ me.vertices[vi].co)); Nn.append(n); Uu.append((a, b)); w = weights[vi] + [(0, 0)] * (4 - len(weights[vi])); Jj.append([i for i, _ in w]); Ww.append([x for _, x in w])
        prims.append((part, np.array(P, '<f4'), np.array(Nn, '<f4'), np.array(Uu, '<f4'), np.array(Jj, 'u1'), np.array(Ww, '<f4'), np.array(idx, '<u4'))); print('  ', part, len(P), len(idx) // 3)
    glb.append((name, prims, joints, up))

# ---------- the file ----------
J = {'asset': {'version': '2.0'}, 'scene': 0, 'scenes': [{'nodes': []}], 'nodes': [], 'meshes': [], 'skins': [], 'accessors': [], 'bufferViews': [], 'materials': [], 'buffers': [{}]}; B = bytearray()
def acc(a, kind, target=None, norm=False):
    while len(B) % 4: B.append(0)
    J['bufferViews'].append({'buffer': 0, 'byteOffset': len(B), 'byteLength': a.nbytes, **({'target': target} if target else {})}); B.extend(a.tobytes()); c = {'<f4': 5126, '|u1': 5121, '<u4': 5125}[a.dtype.str]
    d = {'bufferView': len(J['bufferViews']) - 1, 'componentType': c, 'count': len(a), 'type': kind}
    if kind == 'VEC3': d['min'], d['max'] = a.min(0).tolist(), a.max(0).tolist()
    J['accessors'].append(d); return len(J['accessors']) - 1
for name, prims, joints, up in glb:
    first = len(J['nodes'])
    for n in KEEP: J['nodes'].append({'name': game(n), 'children': []})
    for i, n in enumerate(KEEP):
        p = up[n]
        if n in ('L Thigh', 'R Thigh'): p = 'Pelvis'
        if n in ('L Clavicle', 'R Clavicle'): p = 'Spine2'
        at = joints[n] - (joints[p] if p in KEEP else joints[n] * 0); J['nodes'][first + i]['translation'] = list(at)
        if p in KEEP: J['nodes'][first + KEEP.index(p)]['children'].append(first + i)
    for i in range(first, len(J['nodes'])):
        if not J['nodes'][i]['children']: del J['nodes'][i]['children']
    inv = np.array([[1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, *(-joints[n]), 1] for n in KEEP], '<f4'); J['skins'].append({'joints': list(range(first, first + len(KEEP))), 'skeleton': first, 'inverseBindMatrices': acc(inv, 'MAT4')})
    out = []
    for part, P, Nn, U, Jj, Ww, I in prims:
        J['materials'].append({'name': f'{name}_{part}'}); J['meshes'].append({'name': f'{name}_{part}', 'primitives': [{'attributes': {'POSITION': acc(P, 'VEC3', 34962), 'NORMAL': acc(Nn, 'VEC3', 34962), 'TEXCOORD_0': acc(U, 'VEC2', 34962), 'JOINTS_0': acc(Jj, 'VEC4', 34962), 'WEIGHTS_0': acc(Ww, 'VEC4', 34962)}, 'indices': acc(I, 'SCALAR', 34963), 'material': len(J['materials']) - 1}]})
        J['nodes'].append({'name': f'{name}_{part}', 'mesh': len(J['meshes']) - 1, 'skin': len(J['skins']) - 1}); out.append(len(J['nodes']) - 1)
    J['nodes'].append({'name': name, 'children': [first, *out]}); J['scenes'][0]['nodes'].append(len(J['nodes']) - 1)
while len(B) % 4: B.append(0)
J['buffers'][0]['byteLength'] = len(B); j = json.dumps(J).encode(); j += b' ' * (-len(j) % 4)
open(WORK + '/men.glb', 'wb').write(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(B)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(B), b'BIN\0') + B)

if 'hostage' in sys.argv: sys.exit()

# ---------- recorded movement ----------
JT, TU = rest; r4 = lambda v: [round(x, 4) for x in v]
def read(clip, count, loop=True):
    path = next(f'{MO}{d}/m_{clip}.max.fbx' for d in sorted(os.listdir(MO)) if os.path.exists(f'{MO}{d}/m_{clip}.max.fbx')); arm = load(path); a, b = arm.animation_data.action.frame_range; sc = bpy.context.scene; out = []
    for i in range(count):
        f = a + (b - a) * i / (count if loop else count - 1); sc.frame_set(int(f), subframe=f % 1); W = arm.matrix_world; g = {}
        for n in ('Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'L Clavicle', 'R Clavicle', 'L UpperArm', 'R UpperArm', 'L Forearm', 'R Forearm', 'L Foot', 'R Foot', 'L Calf', 'R Calf', 'L Toe0', 'R Toe0'):
            m = W @ arm.pose.bones['Bip01 ' + n].matrix; q = (TO @ (m.to_3x3().normalized() @ TU[n].transposed()) @ TO.transposed()).to_quaternion(); g[n] = (TO @ m.to_translation(), q)
        out.append(g)
    return out, (b - a) / sc.render.fps
def flat(q): return [round(v, 3) for v in (q.x, q.y, q.z, q.w)]
moves = {}
for key, clip in [('slow', 'walk_slow_01'), ('walk', 'walk_neutral_01'), ('fast', 'walk_fast_01'), ('jog', 'run_slow_01'), ('run', 'run_neutral_01'), ('sprint', 'run_fast_01')]:
    N = 32; F, T = read(clip, N); long = (F[-1]['Pelvis'][0].z - F[0]['Pelvis'][0].z) * N / (N - 1); start = max(range(N), key=lambda i: F[i]['L Foot'][0].z - F[i]['Pelvis'][0].z); mx = sum(f['Pelvis'][0].x for f in F) / N; rows = []
    for i in range(N):
        k = (i + start) % N; f = F[k]; z0 = F[0]['Pelvis'][0].z + long * k / N; row = [f['Pelvis'][0].x - mx, f['Pelvis'][0].y, f['Pelvis'][0].z - z0]; row = r4(row)
        for n in ('Pelvis', 'Spine2', 'Head'): row += flat(f[n][1])
        for s in 'LR': a = f[s + ' Foot'][0]; row += r4([a.x - mx, a.y, a.z - z0]) + flat(f[s + ' Foot'][1]) + flat(f[s + ' Foot'][1].inverted() @ f[s + ' Toe0'][1])
        rows.append(row)
    off = sum(r[15 + k] for r in rows for k in (2, 13)) / 2 / N  # feet around the middle of the body
    moves[key] = {'long': round(long, 3), 'time': round(T, 3), 'rows': rows}; print(key, 'stride', round(long, 2), 'm/s', round(long / T, 2), 'feet centre', round(off, 3))
F, T = read('idle_breathe_01', 48); base = F[0]
moves['idle'] = {'time': round(T, 3), 'rows': [r4(f['Pelvis'][0] - base['Pelvis'][0]) + flat(f['Pelvis'][1] @ base['Pelvis'][1].inverted()) + flat(f['Spine2'][1] @ base['Spine2'][1].inverted()) + flat(f['Head'][1] @ base['Head'][1].inverted()) for f in F]}; print('idle', T)
open(HERE + '/js/moves.js', 'w').write('// Recorded human movement, from Microsoft Rocketbox (MIT licence). Made by tools/soldiers.py.\n// Per step of a stride: hips x y z, turns of hips, chest and head, then for the left and right foot: x y z, its turn, and how the toes bend.\nexport const MOVES = ' + json.dumps(moves, separators=(',', ':')) + ';\n')
