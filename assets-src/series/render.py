"""Six original pictures shared by the image-driven Originals. Resumable: delete a file to re-render it.
blender -b -P render.py -- <outdir> [only]"""
import bpy, sys, os, math, random
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "_lib"))
from common import *
from mathutils import noise, Vector
args = sys.argv[sys.argv.index("--") + 1:]
out = args[0]; only = args[1] if len(args) > 1 else None
os.makedirs(out, exist_ok=True)

def begin(samples=160):
    sc = reset(1920, 1200, samples=samples); sc.render.film_transparent = False
    return sc
def flat_world(color, strength=1.0):
    w = bpy.data.worlds.new("W"); bpy.context.scene.world = w; w.use_nodes = True
    b = w.node_tree.nodes.get("Background") or w.node_tree.nodes.new("ShaderNodeBackground")
    o = w.node_tree.nodes.get("World Output") or w.node_tree.nodes.new("ShaderNodeOutputWorld")
    w.node_tree.links.new(b.outputs[0], o.inputs[0])
    b.inputs[0].default_value = (*color, 1); b.inputs[1].default_value = strength
def sun(rot, energy, color=(1, 1, 1), angle=0.01):
    d = bpy.data.lights.new("sun", "SUN"); d.energy = energy; d.color = color; d.angle = angle
    o = bpy.data.objects.new("sun", d); o.rotation_euler = [math.radians(a) for a in rot]; bpy.context.scene.collection.objects.link(o)
def grid(name, nx, ny, w, h, fn, mat):
    v = []
    for j in range(ny):
        for i in range(nx):
            x, y = (i / (nx - 1) - .5) * w, (j / (ny - 1) - .5) * h
            v.append(fn(x, y))
    f = [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)]
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update()
    for q in me.polygons: q.use_smooth = True
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat); return o
def mesh(name, v, f, mat, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update()
    if smooth:
        for q in me.polygons: q.use_smooth = True
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat); return o
def box(name, lo, hi, mat):
    x0, y0, z0 = lo; x1, y1, z1 = hi
    return mesh(name, [(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)], [(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)], mat)

def arches():
    begin(); flat_world(srgb("#3f7fd6"), 0.85)
    plaster = principled("plaster", srgb("#ff7a55"), rough=0.95); pale = principled("pale", srgb("#ffd9b8"), rough=0.95)
    def wall(y, depth, openings, x0, x1, top, mat):
        # A wall in the xz plane with arched openings, extruded.
        import bmesh
        cu = bpy.data.curves.new("w", "CURVE"); cu.dimensions = "2D"; cu.fill_mode = "BOTH"; cu.extrude = depth / 2
        def poly(pts):
            s = cu.splines.new("POLY"); s.points.add(len(pts) - 1); s.use_cyclic_u = True
            for p, q in zip(s.points, pts): p.co = (*q, 0, 1)
        poly([(x0, 0), (x1, 0), (x1, top), (x0, top)])
        for cx, r, h in openings:
            poly([(cx - r, 0.001), (cx + r, 0.001)] + [(cx + r * math.cos(a), h + r * math.sin(a)) for a in [math.pi * k / 48 for k in range(49)]])
        o = bpy.data.objects.new("w", cu); o.rotation_euler = (math.radians(90), 0, 0); o.location = (0, y, 0)
        bpy.context.scene.collection.objects.link(o); cu.materials.append(mat)
    for k in range(5):
        y = k * 2.6
        wall(y, 0.7, [(-0.2 + k * 0.42, 1.55 - k * 0.06, 2.2 + k * 0.32)], -9 + k * .3, 9, 6.2 + k * 0.7, plaster if k % 2 == 0 else pale)
    box("floor", (-20, -14, -0.2), (20, 40, 0), pale)
    for i in range(6): box("step", (-0.9 + i * .1 - 1.2, 0.8 + i * 1.6, 0), (3.6, 2.6 + i * 2.2, .22 * (i + 1)), pale if i % 2 else plaster)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.62, location=(-.55, -.9, .62), segments=96, ring_count=48); bpy.ops.object.shade_smooth()
    bpy.context.object.data.materials.append(principled("ball", srgb("#1f3fd6"), rough=.35))
    sun((50, 12, -52), 5.2, (1, .93, .82)); camera((-1.1, -8.4, 1.9), (0.3, 3, 2.35), lens=34)

def dunes():
    begin(); flat_world(srgb("#6a4bd0"), .7)
    m = principled("sand", srgb("#ff8f4d"), rough=.85)
    def f(x, y):
        a = x * .34 + y * .26 + noise.noise(Vector((x * .1, y * .1, 2))) * 2.4
        z = 0
        # An asymmetric wave (long windward slope, short slip face) summed from harmonics, so crests stay soft.
        for k in range(1, 6): z += math.sin(2 * math.pi * k * a + .5 * k) / (k ** 1.75)
        z = z * .42 * (.75 + .6 * noise.noise(Vector((x * .09, y * .09, 7))))
        z += .007 * math.sin((x * .6 + y * 1.7 + noise.noise(Vector((x * .5, y * .5, 1))) * 1.6) * 14)
        return (x, y, z)
    grid("dunes", 1500, 1100, 26, 26, f, m)
    sun((66, 0, -58), 5.5, (1, .72, .5), .02); camera((0, -11.5, 4.6), (0, -1.5, .3), lens=48)

def petals():
    begin(200); flat_world(srgb("#0b3b2a"), .9)
    m = principled("petal", srgb("#ff2f4d"), rough=.42, **{"Subsurface Weight": .5, "Subsurface Scale": .25, "Sheen Weight": .4})
    n = m.node_tree; b = n.nodes["Principled BSDF"]; at = n.nodes.new("ShaderNodeAttribute"); at.attribute_name = "t"
    r = n.nodes.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].color = (*srgb("#ffc23d"), 1); r.color_ramp.elements[0].position = .02
    r.color_ramp.elements[1].color = (*srgb("#ff8fb0"), 1); e = r.color_ramp.elements.new(.38); e.color = (*srgb("#ff2a45"), 1)
    n.links.new(at.outputs["Fac"], r.inputs[0]); n.links.new(r.outputs[0], b.inputs["Base Color"])
    rnd = random.Random(5); k = 0
    for ring, cnt in enumerate((7, 9, 12, 15, 18)):
        for i in range(cnt):
            a = 2 * math.pi * (i + ring * .37) / cnt + rnd.uniform(-.06, .06); L = 1.0 + ring * .62; W = .62 + ring * .2; open_ = .35 + ring * .3
            v = []; NU, NV = 44, 30
            for q in range(NV):
                t = q / (NV - 1)
                for p_ in range(NU):
                    s = p_ / (NU - 1) * 2 - 1
                    w = W * (math.sin(math.pi * min(1, t * .93 + .04)) ** .55) * (1 - .1 * t)
                    x = s * w; ang = open_ * 1.25 * t ** .8 + .12
                    out_ = L * t * math.sin(ang) + .1 + .05 * ring; up = L * t * math.cos(ang) + (.34 * (s * s) * (1 - t * .3))
                    ruff = .07 * math.sin(s * 9 + k) * t ** 3 * (1 + ring * .3)
                    v.append(((out_) * math.cos(a) - x * math.sin(a), (out_) * math.sin(a) + x * math.cos(a), up + ruff - ring * .16))
            f = [(q * NU + p_, q * NU + p_ + 1, (q + 1) * NU + p_ + 1, (q + 1) * NU + p_) for q in range(NV - 1) for p_ in range(NU - 1)]
            o = mesh("petal", v, f, m, True); att = o.data.attributes.new("t", "FLOAT", "POINT")
            for idx in range(len(v)): att.data[idx].value = (idx // NU) / (NV - 1)
            o.modifiers.new("s", "SOLIDIFY").thickness = .018; k += 1
    area("key", (-3.5, -3, 6), (math.radians(28), math.radians(-28), 0), 2.2, 620, (1, .94, .88)); area("rim", (4.5, 3.5, 2.5), (math.radians(-60), math.radians(50), 0), 2.5, 420, (1, .7, .8))
    c = camera((.35, -2.7, 6.1), (.35, -.12, .3), lens=62); c.data.dof.use_dof = True; c.data.dof.focus_distance = 5.4; c.data.dof.aperture_fstop = 2.2

def glass():
    sc = begin(256); flat_world(srgb("#ffd9c9"), .5)
    m = principled("bg", srgb("#ff6b3d"), rough=.6); nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeNewGeometry"); sp = nt.nodes.new("ShaderNodeSeparateXYZ"); mr = nt.nodes.new("ShaderNodeMapRange"); mr.inputs[1].default_value = -4.5; mr.inputs[2].default_value = 4.5
    r = nt.nodes.new("ShaderNodeValToRGB"); cr = r.color_ramp; cr.elements[0].color = (*srgb("#ff3d1a"), 1); cr.elements[1].color = (*srgb("#2b2bff"), 1)
    for pos, c in ((.36, "#ff9ab8"), (.6, "#ffd7a8")): e = cr.elements.new(pos); e.color = (*srgb(c), 1)
    nt.links.new(tc.outputs["Position"], sp.inputs[0]); nt.links.new(sp.outputs[0], mr.inputs[0]); nt.links.new(mr.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], b.inputs["Base Color"])
    mesh("bg", [(-14, 3.2, -9), (14, 3.2, -9), (14, 3.2, 9), (-14, 3.2, 9)], [(0, 1, 2, 3)], m)
    g = principled("glass", (1, 1, 1), rough=.0, **{"Transmission Weight": 1, "IOR": 1.42, "Dispersion": 1.0} )
    for x, y, z, rad in ((-1.7, 0, .1, 1.35), (.95, .7, .62, 1.05), (1.75, -.9, -.95, .72), (-.35, -1.2, -1.05, .5), (3.0, .9, .3, .6), (-3.35, .8, -.9, .62), (.1, .3, 1.65, .36)):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=rad, location=(x, y, z), segments=128, ring_count=64); bpy.ops.object.shade_smooth(); bpy.context.object.data.materials.append(g)
    area("key", (-4, -4, 5), (math.radians(48), math.radians(-36), 0), 2.4, 700); area("strip", (5, -3, 1), (math.radians(80), 0, math.radians(58)), 1.6, 300, (.85, .9, 1)); area("wash", (0, 0, 7), (0, 0, 0), 6, 500)
    camera((0, -9.5, 0), (0, 0, 0), lens=52)

def chrome():
    begin(200); world("studio", 1.1, 2.1); 
    bg = principled("bg", srgb("#1f3cff"), rough=.5)
    mesh("bg", [(-16, 4, -10), (16, 4, -10), (16, 4, 10), (-16, 4, 10)], [(0, 1, 2, 3)], bg)
    m = principled("chrome", (.95, .95, .97), rough=.045, metal=1)
    N, S = 900, 40; v = []; P = lambda t: Vector(((1.62 + .62 * math.cos(3 * t)) * math.cos(2 * t), (.9 * math.sin(3 * t)), (1.62 + .62 * math.cos(3 * t)) * math.sin(2 * t) * .92))
    for i in range(N):
        t = 2 * math.pi * i / N; p = P(t); T = (P(t + .001) - p).normalized(); A = T.cross(Vector((.3, 1, .2))).normalized(); B = T.cross(A); rad = .43 + .15 * math.sin(5 * t)
        for k in range(S): a = 2 * math.pi * k / S; v.append(tuple(p + (A * math.cos(a) + B * math.sin(a)) * rad))
    f = [(i * S + k, i * S + (k + 1) % S, ((i + 1) % N) * S + (k + 1) % S, ((i + 1) % N) * S + k) for i in range(N) for k in range(S)]
    mesh("knot", v, f, m, True)
    area("key", (-4, -4, 5), (math.radians(45), math.radians(-35), 0), 3, 500); area("warm", (5, -2, -3), (math.radians(110), 0, math.radians(60)), 2.5, 260, (1, .55, .3))
    camera((0, -9.2, 0), (0, 0, 0), lens=50)

def paper():
    begin(); flat_world((1, 1, 1), .5)
    cols = ["#0f3d2e", "#17694a", "#2f9c5f", "#8ccf5a", "#e2ea62", "#fff3b0", "#ffcf4d", "#ff9a3c", "#ff5f3a"]
    for k, c in enumerate(cols):
        m = principled(f"p{k}", srgb(c), rough=.9); base = 2.9 - k * .74; y = -k * .34; v, NX = [], 420
        for i in range(NX):
            x = (i / (NX - 1) - .5) * 14
            z = base + .55 * math.sin(x * .55 + k * 1.15) + .3 * math.sin(x * 1.25 - k * .8) + .12 * math.sin(x * 2.6 + k * 2.2)
            v += [(x, y, z), (x, y, -7)]
        f = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(NX - 1)]
        o = mesh("sheet", v, f, m); o.modifiers.new("s", "SOLIDIFY").thickness = .035
    mesh("back", [(-14, .5, -9), (14, .5, -9), (14, .5, 9), (-14, .5, 9)], [(0, 1, 2, 3)], principled("bk", srgb("#071f1a"), rough=.9))
    area("key", (-5, -6, 7), (math.radians(48), math.radians(-32), 0), 1.6, 1500, (1, .96, .9)); camera((0, -12, 0), (0, 0, -.1), lens=52)

for i, fn in enumerate((arches, glass, dunes, petals, chrome, paper)):
    name = fn.__name__; target = os.path.join(out, name + ".webp")
    if (only and only != name) or os.path.exists(target): continue
    fn(); render(target, quality=86)
