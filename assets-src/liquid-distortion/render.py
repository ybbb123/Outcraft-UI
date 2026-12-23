"""Folded satin, lit like a fabric campaign. blender -b -P render.py -- <outdir>"""
import bpy, sys, os, math
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "_lib"))
from common import *
out = sys.argv[sys.argv.index("--") + 1]
os.makedirs(out, exist_ok=True)
sc = reset(1920, 1200, samples=256); sc.render.film_transparent = False
world("studio", 0.35, 0.6)

from mathutils import noise, Vector
NX, NY, W, H = 720, 480, 9.0, 6.0
def height(x, y):
    # Folds: ridged sines whose phase wanders, so they pinch and open like cloth pulled at a corner.
    w = noise.noise(Vector((x * 0.32, y * 0.32, 1.7))) * 1.9 + noise.noise(Vector((x * 0.75, y * 0.6, 8.1))) * 0.55
    a = x * 0.85 + y * 0.62 + w * 1.6
    f = math.sin(a * 1.55)
    g = math.sin(a * 3.4 + noise.noise(Vector((x * 0.5, y * 0.5, 4.0))) * 3.0)
    amp = 0.55 + 0.45 * noise.noise(Vector((x * 0.28, y * 0.28, 12.0)))
    return amp * (0.62 * (1 - math.sqrt(f * f + 0.05)) * 1.25 + 0.13 * g) + 0.05 * noise.noise(Vector((x * 1.4, y * 1.4, 3.0)))
verts = [((i / (NX - 1) - .5) * W, (j / (NY - 1) - .5) * H, 0) for j in range(NY) for i in range(NX)]
verts = [(x, y, height(x, y)) for x, y, _ in verts]
faces = [(j * NX + i, j * NX + i + 1, (j + 1) * NX + i + 1, (j + 1) * NX + i) for j in range(NY - 1) for i in range(NX - 1)]
me = bpy.data.meshes.new("cloth"); me.from_pydata(verts, [], faces); me.update()
for poly in me.polygons: poly.use_smooth = True
ob = bpy.data.objects.new("cloth", me); sc.collection.objects.link(ob)

m = principled("satin", (1, 1, 1), rough=0.46, metal=0.45)
nt = m.node_tree; b = nt.nodes["Principled BSDF"]
geo = nt.nodes.new("ShaderNodeNewGeometry"); sep = nt.nodes.new("ShaderNodeSeparateXYZ"); nt.links.new(geo.outputs["Position"], sep.inputs[0])
mix = nt.nodes.new("ShaderNodeMath"); mix.operation = "MULTIPLY_ADD"; mix.inputs[1].default_value = 0.115
nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 0.32
nt.links.new(sep.outputs[0], mix.inputs[0]); nt.links.new(nz.outputs[0], mix.inputs[2])
ramp = nt.nodes.new("ShaderNodeValToRGB"); cr = ramp.color_ramp
stops = [(0.05, "#1c2be0"), (0.32, "#6a4cff"), (0.5, "#ff5a8a"), (0.68, "#ff4214"), (0.95, "#ffb04a")]
cr.elements[0].position = stops[0][0]; cr.elements[0].color = (*srgb(stops[0][1]), 1)
cr.elements[1].position = stops[-1][0]; cr.elements[1].color = (*srgb(stops[-1][1]), 1)
for pos, c in stops[1:-1]:
    e = cr.elements.new(pos); e.color = (*srgb(c), 1)
nt.links.new(mix.outputs[0], ramp.inputs[0]); nt.links.new(ramp.outputs[0], b.inputs["Base Color"])
ob.data.materials.append(m)
area("key", (-5, 4, 5), (math.radians(-42), math.radians(-45), 0), 3, 900)
area("rim", (6, -3, 3.2), (math.radians(35), math.radians(62), 0), 2, 420, (1, 0.86, 0.76))
area("top", (0, 6, 4), (math.radians(-60), 0, 0), 5, 260, (0.8, 0.86, 1))
camera((0, -0.9, 9.2), (0, 0, 0), lens=58)
render(os.path.join(out, "satin.webp"), quality=88)
