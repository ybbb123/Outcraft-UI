"""A still life twice: once in visible light, once as true surface temperature.
heat.webp stores 0..1 = 0..100 degrees C. Glass is opaque in thermal infrared, so it is drawn opaque.
blender -b -P render.py -- <outdir>"""
import bpy, sys, os, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "_lib"))
from common import *
out = sys.argv[sys.argv.index("--") + 1]
os.makedirs(out, exist_ok=True)
sc = reset(1760, 1100, samples=192); sc.render.film_transparent = False
world("interior", 0.25, 1.2)
ROOM = 0.21

def smooth(a, b, x):
    t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t)

def add(name, verts, faces, mat, temp, loc=(0, 0, 0), sub=0):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.update()
    for poly in me.polygons: poly.use_smooth = True
    a = me.attributes.new("temp", "FLOAT", "POINT")
    for i, v in enumerate(verts): a.data[i].value = temp(v[0] + loc[0], v[1] + loc[1], v[2] + loc[2])
    o = bpy.data.objects.new(name, me); o.location = loc; sc.collection.objects.link(o)
    me.materials.append(mat)
    return o

def lathe(name, prof, mat, temp, loc, seg=128):
    # Resample the profile so bends are smooth.
    pts = []
    for (r0, z0), (r1, z1) in zip(prof, prof[1:]):
        n = max(1, int(math.hypot(r1 - r0, z1 - z0) / 0.03))
        pts += [(r0 + (r1 - r0) * k / n, z0 + (z1 - z0) * k / n) for k in range(n)]
    pts.append(prof[-1])
    for _ in range(3): pts = [pts[0]] + [((a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4) for a, b, c in zip(pts, pts[1:], pts[2:])] + [pts[-1]]
    v = [(r * math.cos(2 * math.pi * s / seg), r * math.sin(2 * math.pi * s / seg), z) for r, z in pts for s in range(seg)]
    f = [(i * seg + s, i * seg + (s + 1) % seg, (i + 1) * seg + (s + 1) % seg, (i + 1) * seg + s) for i in range(len(pts) - 1) for s in range(seg)]
    return add(name, v, f, mat, temp, loc)

def tube(name, path, rad, mat, temp, loc, seg=24):
    from mathutils import Vector
    v, f, up = [], [], Vector((0, 1, 0))
    for i, q in enumerate(path):
        t = (Vector(path[min(i + 1, len(path) - 1)]) - Vector(path[max(i - 1, 0)])).normalized()
        s = t.cross(up).normalized()
        for k in range(seg):
            a = 2 * math.pi * k / seg; r = rad(i / (len(path) - 1)) if callable(rad) else rad
            v.append(tuple(Vector(q) + s * math.cos(a) * r + up * math.sin(a) * r * 1.25))
    for i in range(len(path) - 1):
        for k in range(seg): f.append((i * seg + k, i * seg + (k + 1) % seg, (i + 1) * seg + (k + 1) % seg, (i + 1) * seg + k))
    return add(name, v, f, mat, temp, loc)

# --- layout ---
MUG, KETTLE, CANDLE, GLASS, HAND, RING = (0.35, -0.35), (-1.75, 0.75), (2.0, 0.55), (1.55, -0.75), (-0.95, -1.75), (-0.15, 0.55)

def capsule(px, py, ax, ay, bx, by, r):
    dx, dy = bx - ax, by - ay; t = max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
    return math.hypot(px - ax - dx * t, py - ay - dy * t) - r
def hand(x, y):
    # A right hand that was resting on the table a moment ago.
    a = math.radians(18); x, y = x - HAND[0], y - HAND[1]
    x, y = x * math.cos(a) + y * math.sin(a), -x * math.sin(a) + y * math.cos(a); x /= 1.05; y /= 1.75  # stretched against the camera's foreshortening
    d = min(capsule(x, y, -.13, -.12, .13, -.12, .19), capsule(x, y, -.15, .02, .14, .04, .15))
    for ax, bx, by, r in ((-.24, -.33, .43, .062), (-.09, -.12, .6, .068), (.06, .08, .62, .068), (.2, .27, .5, .062)): d = min(d, capsule(x, y, ax, .12, bx, by, r))
    d = min(d, capsule(x, y, .22, -.12, .5, .16, .075))
    return 1 - smooth(-0.09, 0.05, d)

def table_temp(x, y, z):
    t = ROOM
    r = math.hypot(x - MUG[0], y - MUG[1]); t += 0.2 * math.exp(-((max(r - .4, 0)) / .16) ** 2)
    r = math.hypot(x - KETTLE[0], y - KETTLE[1]); t += 0.32 * math.exp(-((max(r - .62, 0)) / .22) ** 2)
    r = math.hypot(x - CANDLE[0], y - CANDLE[1]); t += 0.1 * math.exp(-((max(r - .28, 0)) / .5) ** 2)
    r = math.hypot(x - GLASS[0], y - GLASS[1]); t -= 0.12 * math.exp(-((max(r - .33, 0)) / .13) ** 2)
    r = math.hypot(x - RING[0], y - RING[1]); t += 0.11 * math.exp(-((r - .33) / .05) ** 2) + 0.05 * math.exp(-(r / .3) ** 2)
    return t + 0.14 * hand(x, y)

wood = principled("table", srgb("#3a3532"), rough=0.42)
nt = wood.node_tree; b = nt.nodes["Principled BSDF"]
n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 7; n.inputs["Detail"].default_value = 9
r = nt.nodes.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].color = (*srgb("#2c2826"), 1); r.color_ramp.elements[1].color = (*srgb("#4d4642"), 1)
nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs["Base Color"])
bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = 0.06; nt.links.new(n.outputs[0], bp.inputs["Height"]); nt.links.new(bp.outputs[0], b.inputs["Normal"])
NX, NY = 700, 460
tv = [(-7 + 14 * i / (NX - 1), -3.2 + 9.2 * j / (NY - 1), 0) for j in range(NY) for i in range(NX)]
tf = [(j * NX + i, j * NX + i + 1, (j + 1) * NX + i + 1, (j + 1) * NX + i) for j in range(NY - 1) for i in range(NX - 1)]
add("table", tv, tf, wood, table_temp)
wall = principled("wall", srgb("#7a6f66"), rough=0.9)
add("wall", [(-9, 6, -1), (9, 6, -1), (9, 6, 7), (-9, 6, 7)], [(0, 1, 2, 3)], wall, lambda x, y, z: ROOM - 0.012 + 0.004 * z)

# mug
glaze = principled("glaze", srgb("#e9e2d6"), rough=0.22, coat=0.5)
def mug_temp(x, y, z):
    return ROOM + 0.36 * smooth(0.98, 0.74, z) + 0.05 * smooth(0.15, 0.4, z)
lathe("mug", [(0, .02), (.33, .02), (.4, .06), (.42, .2), (.42, .92), (.405, .95), (.39, .92), (.385, .2), (.33, .1), (0, .09)], glaze, mug_temp, (*MUG, 0))
hp = [(.4 + .27 * math.sin(math.pi * k / 24), 0, .72 - .46 * k / 24) for k in range(25)]
tube("handle", [(x, 0, z) for x, _, z in hp], .052, glaze, lambda x, y, z: ROOM + 0.1 + 0.16 * smooth(.62, .4, x - MUG[0]), (*MUG, 0))
coffee = principled("coffee", srgb("#20110a"), rough=0.06)
lathe("coffee", [(0, .8), (.386, .8)], coffee, lambda x, y, z: 0.76 - 0.07 * smooth(.2, .38, math.hypot(x - MUG[0], y - MUG[1])), (*MUG, 0))

# kettle
steel = principled("steel", srgb("#c9c4bc"), rough=0.2, metal=1.0)
black = principled("black", srgb("#161514"), rough=0.4)
ktemp = lambda x, y, z: 0.5 + 0.42 * smooth(1.15, .55, z) - 0.05 * smooth(.2, .0, z)
lathe("kettle", [(0, .02), (.62, .02), (.68, .08), (.66, .35), (.5, .95), (.4, 1.18), (.38, 1.22), (.3, 1.27), (.1, 1.31), (0, 1.32)], steel, ktemp, (*KETTLE, 0))
lathe("knob", [(0, 1.3), (.05, 1.31), (.09, 1.39), (.06, 1.46), (0, 1.47)], black, lambda *_: 0.44, (*KETTLE, 0))
def bez(a, b, c, d, n=40):
    return [tuple(((1 - t) ** 3) * a[i] + 3 * t * (1 - t) ** 2 * b[i] + 3 * t * t * (1 - t) * c[i] + t ** 3 * d[i] for i in range(3)) for t in [k / n for k in range(n + 1)]]
tube("spout", bez((.55, 0, .22), (1.05, 0, .15), (.78, 0, .95), (1.12, 0, 1.12)), lambda t: .085 - .05 * t, steel, lambda x, y, z: 0.42 + 0.44 * smooth(1.1, .3, z), (*KETTLE, 0))
tube("khandle", bez((-.42, 0, 1.08), (-1.1, 0, 1.3), (-1.12, 0, .35), (-.6, 0, .3)), .05, black, lambda x, y, z: 0.27 + 0.14 * smooth(-.75, -.45, x - KETTLE[0]), (*KETTLE, 0))

# candle
wax = principled("wax", srgb("#efe4cf"), rough=0.45, **{"Subsurface Weight": 0.4, "Subsurface Scale": 0.12})
lathe("candle", [(0, .0), (.27, .0), (.28, .03), (.28, .78), (.26, .82), (.2, .79), (.08, .76), (0, .755)], wax, lambda x, y, z: ROOM + 0.02 + 0.33 * smooth(.45, .82, z), (*CANDLE, 0))
tube("wick", [(0, 0, .74 + .02 * k) for k in range(8)], .011, black, lambda *_: 0.9, (*CANDLE, 0))
flame = bpy.data.materials.new("flame"); flame.use_nodes = True
fnt = flame.node_tree; fnt.nodes.clear(); fo = fnt.nodes.new("ShaderNodeOutputMaterial"); fe = fnt.nodes.new("ShaderNodeEmission"); fe.inputs[0].default_value = (1, .5, .14, 1); fe.inputs[1].default_value = 22
fnt.links.new(fe.outputs[0], fo.inputs[0])
lathe("flame", [(0, .84), (.045, .88), (.058, .96), (.04, 1.08), (.015, 1.19), (0, 1.24)], flame, lambda *_: 1.0, (*CANDLE, 0))
fl = bpy.data.lights.new("flamelight", "POINT"); fl.energy = 26; fl.color = (1, .55, .22); fl.shadow_soft_size = .08
flo = bpy.data.objects.new("flamelight", fl); flo.location = (CANDLE[0], CANDLE[1], 1.12); sc.collection.objects.link(flo)

# glass with ice
glass = principled("glass", (1, 1, 1), rough=0.0, **{"Transmission Weight": 1.0, "IOR": 1.45})
water = principled("water", (.93, .97, 1), rough=0.0, **{"Transmission Weight": 1.0, "IOR": 1.33})
ice = principled("ice", (.96, .985, 1), rough=0.12, **{"Transmission Weight": 0.92, "IOR": 1.31})
cold = lambda x, y, z: 0.05 + 0.13 * smooth(.62, .98, z)
lathe("glass", [(0, .0), (.3, .0), (.32, .02), (.35, 1.0), (.335, 1.0), (.305, .09), (0, .08)], glass, cold, (*GLASS, 0))
lathe("water", [(0, .085), (.302, .095), (.327, .72), (0, .72)], water, lambda *_: 0.03, (*GLASS, 0))
import random
rnd = random.Random(4)
for k in range(5):
    bpy.ops.mesh.primitive_cube_add(size=.22, location=(GLASS[0] + rnd.uniform(-.13, .13), GLASS[1] + rnd.uniform(-.13, .13), .5 + k * .075), rotation=[rnd.uniform(0, 3) for _ in range(3)])
    o = bpy.context.object; mod = o.modifiers.new("b", "BEVEL"); mod.width = .035; mod.segments = 4
    bpy.ops.object.modifier_apply(modifier="b"); bpy.ops.object.shade_smooth()
    a = o.data.attributes.new("temp", "FLOAT", "POINT")
    for d in a.data: d.value = 0.0
    o.data.materials.append(ice)

# lighting: late evening, one window
area("window", (-5.5, -1.5, 4.6), (math.radians(28), math.radians(-52), 0), 2.6, 520, (.82, .9, 1))
area("fill", (4.5, -4.5, 3.4), (math.radians(52), math.radians(38), 0), 3, 80, (1, .82, .66))
cam = camera((0.1, -6.6, 3.15), (0.1, 0.0, 0.5), lens=46)
cam.data.dof.use_dof = True; cam.data.dof.focus_distance = 6.7; cam.data.dof.aperture_fstop = 5.6
if "--heat-only" not in sys.argv: render(os.path.join(out, "scene.webp"), quality=88)

# --- thermal pass ---
cam.data.dof.use_dof = False
def build(nodes, links):
    at = nodes.new("ShaderNodeAttribute"); at.attribute_name = "temp"
    # Emissivity drops at grazing angles, which is what gives real thermal images their soft modelling.
    lw = nodes.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value = 0.35
    mr = nodes.new("ShaderNodeMapRange"); mr.inputs[1].default_value = 0; mr.inputs[2].default_value = 1; mr.inputs[3].default_value = 1; mr.inputs[4].default_value = 0.8
    links.new(lw.outputs["Facing"], mr.inputs[0])
    mu = nodes.new("ShaderNodeMath"); mu.operation = "MULTIPLY"; links.new(at.outputs["Fac"], mu.inputs[0]); links.new(mr.outputs[0], mu.inputs[1])
    return mu.outputs[0]
heat = emission_override("Heat", build)
for o in sc.objects:
    if o.type == "MESH":
        o.data.materials.clear(); o.data.materials.append(heat)
sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0 if "Background" in sc.world.node_tree.nodes else 0
sc.cycles.samples = 48; sc.cycles.use_denoising = False
render(os.path.join(out, "heat.webp"), quality=92, raw=True)
