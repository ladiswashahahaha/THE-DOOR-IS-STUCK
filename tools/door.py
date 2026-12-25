"""The front door on the loading screen and between "Go in" and a round: assets/ui/wall.webp (the brick wall, with a hole
where the door goes) and assets/ui/leaf.webp (the door itself, cut out). Run: python tools/door.py [samples] with bpy and
Pillow installed. Both come from the same camera, so they lie exactly on top of each other."""
import math, os, sys
import bpy, bmesh
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__)); TEX = os.path.join(HERE, '../assets/tex/'); OUT = os.path.join(HERE, '../assets/ui/'); os.makedirs(OUT, exist_ok=True)
SAMPLES = int(sys.argv[1]) if len(sys.argv) > 1 else 96
W, H = 1920, 1080
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.samples = SAMPLES; S.cycles.use_denoising = True
S.render.resolution_x, S.render.resolution_y = W, H; S.render.film_transparent = True; S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = 0.2

def mat(name, tex, scale, tint=(1, 1, 1), rough=1.0, metal=0, bump=1.0, dirt=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; L = nt.links.new; N = nt.nodes.new; b.inputs['Metallic'].default_value = metal
    c = N('ShaderNodeTexCoord'); mp = N('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (1 / scale,) * 3; L(c.outputs['Object'], mp.inputs[0])
    def pic(kind, data):
        t = N('ShaderNodeTexImage'); t.image = bpy.data.images.load(TEX + tex + kind + '.webp'); t.projection = 'BOX'; t.projection_blend = 0.1; L(mp.outputs[0], t.inputs[0])
        if data: t.image.colorspace_settings.name = 'Non-Color'
        return t
    x = N('ShaderNodeVectorMath'); x.operation = 'MULTIPLY'; x.inputs[1].default_value = tint; L(pic('_c', False).outputs[0], x.inputs[0]); col = x.outputs[0]
    if dirt: # years of hands, boots and weather
        n = N('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 5; n.inputs['Detail'].default_value = 9; n.inputs['Roughness'].default_value = 0.68; L(c.outputs['Object'], n.inputs['Vector']); r = N('ShaderNodeMapRange'); r.inputs[1].default_value = 0.46; r.inputs[2].default_value = 0.72; r.inputs[4].default_value = dirt; L(n.outputs[0], r.inputs[0])
        k = N('ShaderNodeMix'); k.data_type = 'RGBA'; k.inputs[7].default_value = (0.018, 0.013, 0.009, 1); L(r.outputs[0], k.inputs[0]); L(col, k.inputs[6]); col = k.outputs[2]
    L(col, b.inputs['Base Color']); s = N('ShaderNodeSeparateColor'); L(pic('_r', True).outputs[0], s.inputs[0]); mu = N('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = rough; L(s.outputs[1], mu.inputs[0]); L(mu.outputs[0], b.inputs['Roughness'])
    g = N('ShaderNodeRGBToBW'); L(pic('_c', False).outputs[0], g.inputs[0]); bu = N('ShaderNodeBump'); bu.inputs['Strength'].default_value = 0.45 * bump; bu.inputs['Distance'].default_value = 0.012; L(g.outputs[0], bu.inputs['Height']); L(bu.outputs[0], b.inputs['Normal'])
    return m
BRICK = mat('brick', 'brick', 1.5, (0.8, 0.74, 0.72), 1, 0, 1.6, 0.5); GREEN = mat('green', 'paint', 0.9, (0.055, 0.15, 0.115), 0.62, 0, 0.8, 0.75); FRAME = mat('frame', 'paint', 0.8, (0.62, 0.59, 0.52), 0.9, 0, 0.7, 0.8); BRASS = mat('brass', 'brass', 0.3, (1, 0.86, 0.62), 0.8, 1, 0.3, 0.3); STONE = mat('stone', 'concrete', 1.4, (0.8, 0.78, 0.74), 1, 0, 1, 0.6)
sets = {'wall': [], 'leaf': []}
def add(o, m, who): o.data.materials.append(m); sets[who].append(o); bpy.context.collection.objects.link(o); return o
def box(x0, x1, y0, y1, z0, z1, m, who, bev=0.003):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = ((x0 if v.co.x < 0 else x1), (y0 if v.co.y < 0 else y1), (z0 if v.co.z < 0 else z1))
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bev, segments=3, affect='EDGES', profile=0.5); me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free(); return add(bpy.data.objects.new('b', me), m, who)
def lathe(prof, at, m, who, n=48): # turned round the y axis, towards the camera
    bm = bmesh.new(); rings = [[bm.verts.new((at[0] + r * math.cos(k * math.tau / n), at[1] - y, at[2] + r * math.sin(k * math.tau / n))) for k in range(n)] for r, y in prof]
    for a, b in zip(rings, rings[1:]):
        for k in range(n): bm.faces.new((a[k], a[(k + 1) % n], b[(k + 1) % n], b[k]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); me = bpy.data.meshes.new('l'); bm.to_mesh(me); bm.free(); me.shade_smooth(); return add(bpy.data.objects.new('l', me), m, who)

# the opening: x -0.46 to 0.46, up to 2.0. The camera looks along +y.
D, T = 0.46, 2.0
for a in ((-4, -D - 0.07, 0, 3.4), (D + 0.07, 4, 0, 3.4), (-D - 0.07, D + 0.07, T + 0.07, 3.4)): box(a[0], a[1], 0, 0.3, a[2], a[3], BRICK, 'wall', 0.001)
box(-D - 0.2, D + 0.2, -0.025, 0.1, T + 0.07, T + 0.25, STONE, 'wall', 0.006)
for x in (-1, 1): box(min(x * D, x * (D + 0.07)), max(x * D, x * (D + 0.07)), 0.05, 0.2, 0, T + 0.07, FRAME, 'wall', 0.006); box(min(x * (D + 0.03), x * (D + 0.075)), max(x * (D + 0.03), x * (D + 0.075)), 0.03, 0.06, 0, T + 0.07, FRAME, 'wall', 0.005)
box(-D, D, 0.05, 0.2, T, T + 0.07, FRAME, 'wall', 0.006)
# the leaf: stiles, rails, and panels set back with a moulding round each
g, y = 0.004, 0.085
box(-D + g, D - g, y + 0.026, y + 0.045, 0.01, T - g, GREEN, 'leaf', 0.002)
cols, rows = [(-D + g, -0.335), (-0.06, 0.06), (0.335, D - g)], [(0.01, 0.24), (0.86, 1.06), (1.62, 1.72), (1.885, T - g)]
for a, b in cols: box(a, b, y, y + 0.03, 0.01, T - g, GREEN, 'leaf')
for a, b in rows:
    for l, r in ((-0.337, -0.058), (0.058, 0.337)): box(l, r, y + 0.0004, y + 0.03, a, b, GREEN, 'leaf')
for (_, z0), (z1, _) in zip(rows, rows[1:]):
    for x0, x1 in ((-0.335, -0.06), (0.06, 0.335)):
        w = 0.016
        for q in ((x0, x1, z0, z0 + w), (x0, x1, z1 - w, z1), (x0, x0 + w, z0 + w, z1 - w), (x1 - w, x1, z0 + w, z1 - w)): box(q[0], q[1], y + 0.007, y + 0.03, q[2], q[3], GREEN, 'leaf', 0.006)
        box(x0 + 0.045, x1 - 0.045, y + 0.012, y + 0.03, z0 + 0.045, z1 - 0.045, GREEN, 'leaf', 0.011)
K = 0.397 # brass: knob, lock, letterbox, number
lathe([(0, 0.004), (0.034, 0.004), (0.036, 0), (0.036, 0)], (K, y, 0.96), BRASS, 'leaf'); lathe([(0.013, 0), (0.011, 0.022), (0.02, 0.034), (0.03, 0.046), (0.032, 0.058), (0.027, 0.07), (0.014, 0.077), (0, 0.078)], (K, y, 0.96), BRASS, 'leaf')
lathe([(0.027, 0), (0.026, 0.007), (0.02, 0.012), (0.012, 0.013), (0.011, 0.01), (0, 0.01)], (K, y, 1.27), BRASS, 'leaf'); box(K - 0.0018, K + 0.0018, y - 0.0125, y, 1.264, 1.277, STONE, 'leaf', 0.0005)
box(-0.14, 0.14, y - 0.005, y, 0.918, 1.002, BRASS, 'leaf', 0.003); box(-0.115, 0.115, y - 0.011, y - 0.003, 0.938, 0.982, BRASS, 'leaf', 0.004)
t = bpy.data.curves.new('n', 'FONT'); t.body = '14'; t.size = 0.125; t.extrude = 0.004; t.bevel_depth = 0.0012; t.align_x = 'CENTER'; o = bpy.data.objects.new('n', t); o.location = (0, y - 0.004, 1.625); o.rotation_euler = (math.pi / 2, 0, 0); add(o, BRASS, 'leaf')

c = bpy.data.cameras.new('c'); cam = bpy.data.objects.new('c', c); bpy.context.collection.objects.link(cam); S.camera = cam; cam.location = (0, -6, 1.36); cam.rotation_euler = (math.pi / 2, 0, 0); c.sensor_width = 36; c.lens = 36 * 6 / 2.9; c.shift_x = -0.18
def light(kind, at, to, power, col, size):
    l = bpy.data.lights.new('l', kind); l.energy = power; l.color = col; o = bpy.data.objects.new('l', l); bpy.context.collection.objects.link(o); o.location = at
    if kind == 'AREA': l.size = size
    if kind == 'SUN': l.angle = size
    if kind == 'POINT': l.shadow_soft_size = size
    from mathutils import Vector; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
light('POINT', (0.8, -0.95, 2.2), (0, 0, 0), 62, (1, 0.62, 0.3), 0.035); light('AREA', (-1.6, -2.2, 1.5), (0, 0, 1.2), 5, (0.45, 0.62, 1), 0.6); light('SUN', (-3, -3, 4), (0, 0, 1), 0.3, (0.5, 0.68, 1), 0.02)
wd = bpy.data.worlds.new('w'); S.world = wd; wd.use_nodes = True; wd.node_tree.nodes['Background'].inputs[0].default_value = (0.02, 0.035, 0.07, 1); wd.node_tree.nodes['Background'].inputs[1].default_value = 0.5
for who in sets:
    for k, l in sets.items():
        for o in l: o.visible_camera = k == who
    S.render.filepath = f'/tmp/door_{who}.png'; bpy.ops.render.render(write_still=True); im = Image.open(S.render.filepath).convert('RGBA'); 
    if who == 'leaf': print('leaf at', im.getchannel('A').getbbox())
    im.save(OUT + who + '.webp', quality=82, method=6)
