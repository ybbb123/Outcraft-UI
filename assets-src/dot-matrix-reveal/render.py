"""
Dot Matrix Reveal hero subject: an original teardrop pendant with a lit opal face in a polished
bezel, on a long chain. Transparent background; the effect draws its own light around it.
Usage: blender -b -P assets-src/dot-matrix-reveal/render.py -- <outdir> [preview]
Procedural; bundled CC0 studio HDRI.
"""
import bpy, math, os, sys, mathutils
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "_lib"))
from common import reset, world, area, camera, principled, srgb, render

out, *flags = sys.argv[sys.argv.index("--") + 1:]
preview = "preview" in flags
os.makedirs(out, exist_ok=True)
sc = reset(1280 if preview else 3200, 560 if preview else 1400, samples=32 if preview else 160)

silver = principled("Silver", (0.86, 0.86, 0.9), rough=0.13, metal=1.0)
face = bpy.data.materials.new("Face"); face.use_nodes = True
nt = face.node_tree; em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (*srgb("#f3f0fb"), 1); em.inputs["Strength"].default_value = 1.15
nt.links.new(em.outputs[0], nt.nodes["Material Output"].inputs[0])

# The drop: a teardrop curve, round below and drawn to a point above.
def drop(n=200, r=0.42):
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        pts.append((math.sin(a) * abs(math.sin(a / 2)) ** 1.35 * 1.22 * r, (0.31 + math.cos(a) * 1.31) * r))
    return pts
OUTLINE = drop()

def tube(name, pts, radius, mat):
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "3D"; cu.bevel_depth = radius; cu.bevel_resolution = 10
    sp = cu.splines.new("POLY"); sp.points.add(len(pts) - 1); sp.use_cyclic_u = True; sp.use_smooth = True
    for p, (x, z) in zip(sp.points, pts): p.co = (x, 0, z, 1)
    o = bpy.data.objects.new(name, cu); sc.collection.objects.link(o); cu.materials.append(mat); return o
tube("Bezel", OUTLINE, 0.04, silver)
tube("Inner", [(x * 0.9 + 0.004, z * 0.9 + 0.012) for x, z in OUTLINE], 0.009, principled("Dark", (0.02, 0.02, 0.025), rough=0.3, metal=1.0))
me = bpy.data.meshes.new("Face"); me.from_pydata([(x * 0.97, 0.0, z * 0.97) for x, z in OUTLINE], [], [list(range(len(OUTLINE)))])
fo = bpy.data.objects.new("Face", me); sc.collection.objects.link(fo); me.materials.append(face)
TOP = 0.42 * 1.62
bpy.ops.mesh.primitive_torus_add(major_radius=0.06, minor_radius=0.017, major_segments=64, minor_segments=24, location=(0.045, 0, TOP + 0.075), rotation=(0, math.radians(62), 0))
bail = bpy.context.active_object; bpy.ops.object.shade_smooth(); bail.data.materials.append(silver)

# Chain: evenly spaced links along two hanging arms, up and out of a very wide frame.
def chain(side):
    curve = lambda t: mathutils.Vector((0.045 + side * t, 0.0, TOP + 0.13 + 0.33 * abs(t) ** 1.35))
    t, step, i, a = 0.0, 0.105, 0, curve(0)
    while t < 3.6:
        u = t
        while (curve(u) - a).length < step: u += 0.002
        b = curve(u); mid, d = (a + b) / 2, b - a
        bpy.ops.mesh.primitive_torus_add(major_radius=0.05, minor_radius=0.0115, major_segments=28, minor_segments=10, location=mid)
        l = bpy.context.active_object
        l.scale = (0.68, 1.36, 1.0)
        l.rotation_euler = d.to_track_quat("Y", "Z").to_euler()
        l.rotation_euler.rotate_axis("Y", math.radians(25 if i % 2 else 100))
        bpy.ops.object.shade_smooth(); l.data.materials.append(silver)
        t, a, i = u, b, i + 1
chain(-1); chain(1)

# Straight on. The drop's centre sits at 36% of the height, with room above for the chain.
camera((0.0, -9.0, 0.44), (0.0, 0.0, 0.44), lens=50)
cam = bpy.context.scene.camera.data; cam.type = "ORTHO"; cam.ortho_scale = 2.75 * 3200 / 1400
world("studio", 0.35, math.radians(30))
area("Key", (-1.8, -2.6, 2.6), (math.radians(50), 0, math.radians(-35)), 1.0, 150)
area("Rim", (2.4, 1.0, 1.2), (math.radians(70), 0, math.radians(115)), 1.0, 160, (0.85, 0.75, 1.0))
render(os.path.join(out, "product.webp"), quality=90)
