"""
Dot Matrix Reveal hero subject: an original orb pendant (frosted glass, silver bezel) on a
chain, over a violet-to-ember horizon glow. Procedural; bundled CC0 studio HDRI.
Usage: blender -b -P assets-src/dot-matrix-reveal/render.py -- <outdir>
"""
import bpy, math, os, sys, mathutils
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "_lib"))
from common import reset, world, area, camera, principled, srgb, render

out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "/tmp/dmr"
os.makedirs(out, exist_ok=True)
sc = reset(1600, 1000, samples=160)
sc.render.film_transparent = False

def link(o):
    bpy.context.scene.collection.objects.link(o) if o.name not in bpy.context.scene.collection.objects else None

silver = principled("Silver", (0.92, 0.92, 0.94), rough=0.12, metal=1.0)
glass = principled("Opal", srgb("#f4f1ff"), rough=0.32, **{"Transmission Weight": 1.0, "IOR": 1.45, "Thin Film Thickness": 300.0, "Thin Film IOR": 1.3})
core = bpy.data.materials.new("Core"); core.use_nodes = True
nt = core.node_tree; em = nt.nodes.new("ShaderNodeEmission"); em.inputs["Color"].default_value = (*srgb("#d8c8ff"), 1); em.inputs["Strength"].default_value = 2.0
nt.links.new(em.outputs[0], nt.nodes["Material Output"].inputs[0])

# Pendant: bezel ring, frosted orb, a glowing core, and a bail.
bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=0.42, location=(0, 0, 0))
orb = bpy.context.active_object; bpy.ops.object.shade_smooth(); orb.data.materials.append(glass)
bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=0.12, location=(0, 0, 0))
cr = bpy.context.active_object; bpy.ops.object.shade_smooth(); cr.data.materials.append(core)
bpy.ops.mesh.primitive_torus_add(major_radius=0.44, minor_radius=0.045, major_segments=128, minor_segments=32, location=(0, 0, 0), rotation=(math.radians(90), 0, 0))
bezel = bpy.context.active_object; bpy.ops.object.shade_smooth(); bezel.data.materials.append(silver)
bpy.ops.mesh.primitive_torus_add(major_radius=0.09, minor_radius=0.025, major_segments=64, minor_segments=24, location=(0, 0, 0.53), rotation=(0, math.radians(90), 0))
bail = bpy.context.active_object; bpy.ops.object.shade_smooth(); bail.data.materials.append(silver)

# Chain: links along two catenary arms up and out of frame.
def chain(side):
    pts = []
    for i in range(34):
        t = i / 33
        x = side * (0.06 + t * 2.6)
        z = 0.6 + 2.4 * (math.cosh(t * 1.25) - 1) + t * 0.4
        pts.append(mathutils.Vector((x, 0.0, z)))
    for i in range(len(pts) - 1):
        a, b = pts[i], pts[i + 1]
        mid = (a + b) / 2; d = (b - a)
        seg = d.length
        bpy.ops.mesh.primitive_torus_add(major_radius=seg * 0.36, minor_radius=0.011, major_segments=24, minor_segments=8, location=mid)
        l = bpy.context.active_object
        l.scale = (0.62, 0.62, 1.0)
        rot = d.to_track_quat("Z", "Y").to_euler()
        l.rotation_euler = rot
        l.rotation_euler.rotate_axis("Z", math.radians(90 * (i % 2)))
        bpy.ops.object.shade_smooth(); l.data.materials.append(silver)
chain(-1); chain(1)

# Backdrop: a big curved card with a vertical glow gradient (violet → ember at the horizon).
bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 3.0, -0.2), rotation=(math.radians(90), 0, 0))
bd = bpy.context.active_object; bd.scale = (14, 9, 1)
m = bpy.data.materials.new("Backdrop"); m.use_nodes = True
nt = m.node_tree; nodes, links = nt.nodes, nt.links; nodes.clear()
outn = nodes.new("ShaderNodeOutputMaterial"); em = nodes.new("ShaderNodeEmission")
tc = nodes.new("ShaderNodeTexCoord"); sep = nodes.new("ShaderNodeSeparateXYZ")
links.new(tc.outputs["Generated"], sep.inputs[0])
ramp = nodes.new("ShaderNodeValToRGB")
els = ramp.color_ramp.elements
els[0].position = 0.36; els[0].color = (*srgb("#ff8a3d"), 1)
els[1].position = 1.0; els[1].color = (*srgb("#020207"), 1)
for pos, col in [(0.41, "#e8457e"), (0.47, "#7a2fe0"), (0.54, "#23167a"), (0.62, "#07061a"), (0.7, "#020207")]:
    e = els.new(pos); e.color = (*srgb(col), 1)
links.new(sep.outputs["Y"], ramp.inputs["Fac"])
# Radial falloff so the glow pools in the middle of the horizon.
grad = nodes.new("ShaderNodeTexGradient"); grad.gradient_type = "SPHERICAL"
mp = nodes.new("ShaderNodeMapping"); mp.inputs["Location"].default_value = (0.0, 0.5, 0); mp.inputs["Scale"].default_value = (1.4, 2.4, 1)
links.new(tc.outputs["Object"], mp.inputs["Vector"]); links.new(mp.outputs[0], grad.inputs[0])
mul = nodes.new("ShaderNodeMixRGB"); mul.blend_type = "MULTIPLY"; mul.inputs["Fac"].default_value = 1.0
links.new(ramp.outputs["Color"], mul.inputs[1]); links.new(grad.outputs["Color"], mul.inputs[2])
links.new(mul.outputs[0], em.inputs["Color"]); em.inputs["Strength"].default_value = 2.2
links.new(em.outputs[0], outn.inputs[0])
bd.data.materials.append(m)

camera((0.0, -5.6, 0.45), (0.0, 0.0, 0.3), lens=60)
world("studio", 0.25, math.radians(30))
area("Key", (-1.8, -2.4, 2.6), (math.radians(50), 0, math.radians(-35)), 1.2, 260)
area("Rim", (2.2, 1.0, 1.2), (math.radians(70), 0, math.radians(115)), 1.0, 180, (0.85, 0.7, 1.0))
area("Under", (0, -1.0, -1.4), (math.radians(-130), 0, 0), 2.0, 80, (1.0, 0.55, 0.35))
render(os.path.join(out, "product.webp"), quality=90)
