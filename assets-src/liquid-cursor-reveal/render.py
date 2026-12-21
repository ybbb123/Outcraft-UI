"""
Liquid Cursor Reveal assets: an original helmet sculpture, rendered twice from one camera.
  top.webp     white plaster study
  hidden.webp  the finished helmet: banded livery, iridescent chrome visor
  nd.webp      RG camera-space normal, B depth (near = 1), A coverage
Usage: blender -b -P assets-src/liquid-cursor-reveal/render.py -- <outdir>
Everything is procedural; lighting uses Blender's bundled CC0 studio HDRI (Poly Haven).
"""
import bpy, bmesh, math, os, sys
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "_lib"))
from common import reset, world, area, camera, principled, srgb, render, normal_depth_material

out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "/tmp/lcr"
os.makedirs(out, exist_ok=True)
W, H = 1200, 1500
reset(W, H, samples=128)

SX, SY, SZ = 0.88, 1.1, 1.0

def window(az, el, grow=0.0):
    return (abs(az) / (1.05 + grow)) ** 4 + (abs(el + 0.05) / (0.27 + grow)) ** 4 < 1.0

def sphere_mesh(name, keep, scale=1.0):
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=128, v_segments=64, radius=1.0)
    kill = []
    for f in bm.faces:
        c = f.calc_center_median()
        el = math.asin(max(-1, min(1, c.z)))
        az = math.atan2(c.x, -c.y)
        if not keep(az, el, c): kill.append(f)
    bmesh.ops.delete(bm, geom=kill, context="FACES")
    for v in bm.verts:
        x, y, z = v.co.x, v.co.y, v.co.z
        # Chin bar pushes forward and down; the back flares into a lip.
        chin = max(0.0, min(1.0, (-z - 0.12) / 0.5)) * max(0.0, -y)
        lip = max(0.0, min(1.0, (-z + 0.05) / 0.6)) * max(0.0, y)
        y = y - 0.2 * chin + 0.1 * lip
        z = z - 0.06 * chin
        x = x * (1.0 - 0.06 * chin)
        v.co.x = x * SX * scale; v.co.y = y * SY * scale; v.co.z = z * SZ * scale
    bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    return o

def finish(o, thickness, levels=3):
    s = o.modifiers.new("Solidify", "SOLIDIFY"); s.thickness = thickness; s.offset = -1; s.use_even_offset = True
    sub = o.modifiers.new("Sub", "SUBSURF"); sub.levels = levels; sub.render_levels = levels
    return o

shell = finish(sphere_mesh("Shell", lambda az, el, c: c.z > -0.64 and not window(az, el)), 0.075)
visor = finish(sphere_mesh("Visor", lambda az, el, c: window(az, el, 0.045), 1.012), 0.014)

# Rear spoiler and visor pivots.
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0.86, 0.6), rotation=(math.radians(-38), 0, 0))
spoiler = bpy.context.active_object; spoiler.scale = (0.62, 0.3, 0.07)
b = spoiler.modifiers.new("Bevel", "BEVEL"); b.width = 0.05; b.segments = 5
s2 = spoiler.modifiers.new("Sub", "SUBSURF"); s2.levels = s2.render_levels = 2
bpy.ops.object.shade_smooth()
pivots = []
for side in (-1, 1):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=0.13, depth=0.05, location=(side * 0.905, -0.12, -0.03), rotation=(0, math.radians(90), 0))
    pv = bpy.context.active_object
    bv = pv.modifiers.new("Bevel", "BEVEL"); bv.width = 0.015; bv.segments = 3
    bpy.ops.object.shade_smooth()
    pivots.append(pv)

# Look: tilt the helmet a touch, as if the rider glanced at you.
for o in [shell, visor, spoiler, *pivots]:
    o.select_set(False)
root = bpy.data.objects.new("Root", None); bpy.context.scene.collection.objects.link(root)
for o in [shell, visor, spoiler, *pivots]:
    o.parent = root
root.rotation_euler = (math.radians(7), 0, math.radians(-36))

camera((0.0, -5.6, 0.25), (0.0, 0.0, -0.06), lens=55)
world("studio", 0.55, math.radians(140))
area("Key", (-3.2, -1.6, 2.4), (math.radians(58), 0, math.radians(-62)), 1.6, 330)
area("Rim", (2.8, 1.8, 1.6), (math.radians(65), 0, math.radians(125)), 1.4, 420, (0.85, 0.9, 1.0))
area("Top", (0, 0, 3.4), (0, 0, 0), 3.0, 260)

# Materials.
def clay():
    m = principled("Clay", srgb("#cdc7bc"), rough=0.58, **{"Subsurface Weight": 0.08})
    nt = m.node_tree
    n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 180; n.inputs["Detail"].default_value = 6
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = 0.035
    nt.links.new(n.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], nt.nodes["Principled BSDF"].inputs["Normal"])
    return m

def livery():
    m = principled("Livery", (1, 1, 1), rough=0.28, coat=1.0, **{"Coat Roughness": 0.04})
    nt = m.node_tree; nodes, links = nt.nodes, nt.links
    tc = nodes.new("ShaderNodeTexCoord")
    wave = nodes.new("ShaderNodeTexWave"); wave.wave_type = "BANDS"; wave.bands_direction = "DIAGONAL"
    wave.inputs["Scale"].default_value = 0.55; wave.inputs["Distortion"].default_value = 7.5
    wave.inputs["Detail"].default_value = 2.5; wave.inputs["Detail Scale"].default_value = 0.6
    links.new(tc.outputs["Object"], wave.inputs["Vector"])
    ramp = nodes.new("ShaderNodeValToRGB"); ramp.color_ramp.interpolation = "CONSTANT"
    stops = [(0.0, "#0d0e12"), (0.22, "#315bff"), (0.43, "#f2efe8"), (0.5, "#ff5a2e"), (0.58, "#f2efe8"), (0.7, "#0d0e12"), (0.86, "#315bff")]
    els = ramp.color_ramp.elements
    els[0].position = stops[0][0]; els[0].color = (*srgb(stops[0][1]), 1)
    els[1].position = stops[1][0]; els[1].color = (*srgb(stops[1][1]), 1)
    for pos, col in stops[2:]:
        e = els.new(pos); e.color = (*srgb(col), 1)
    links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], nodes["Principled BSDF"].inputs["Base Color"])
    return m

def visor_mat():
    return principled("Visor", (0.62, 0.6, 0.58), rough=0.05, metal=1.0, **{"Thin Film Thickness": 380.0, "Thin Film IOR": 1.45})

def assign(o, mats):
    o.data.materials.clear()
    for m in mats: o.data.materials.append(m)

interior = principled("Interior", srgb("#1a1a1c"), rough=0.9)
CLAY = clay()

def set_look(final):
    shell_m = livery() if final else CLAY
    assign(shell, [shell_m])
    assign(visor, [visor_mat() if final else CLAY])
    assign(spoiler, [principled("Ink", srgb("#0d0e12"), rough=0.3, coat=1.0) if final else CLAY])
    for pv in pivots: assign(pv, [principled("Chrome", (0.9, 0.9, 0.92), rough=0.08, metal=1.0) if final else CLAY])

set_look(False); render(os.path.join(out, "top.webp"), quality=88)
set_look(True); render(os.path.join(out, "hidden.webp"), quality=88)

# Normal + depth for refraction and parallax.
nd = normal_depth_material(4.4, 6.8)
for o in [shell, visor, spoiler, *pivots]: assign(o, [nd])
sc = bpy.context.scene
sc.world = None
for l in [o for o in sc.objects if o.type == "LIGHT"]: l.hide_render = True
sc.cycles.samples = 16; sc.cycles.use_denoising = False
sc.render.resolution_percentage = 50
render(os.path.join(out, "nd.webp"), quality=92, raw=True)
