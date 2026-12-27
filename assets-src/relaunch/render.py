"""
The new site's picture: a bowling ball coming straight through ten pins, frozen.
  wide.webp / tall.webp   for landscape and upright screens
  ball.webp               the ball on its own, see-through around it: the one the visitor throws
Usage: blender -b -P assets-src/relaunch/render.py -- <outdir> [preview] [wide] [tall] [ball]
The pin is turned from the true profile. The strike is arranged by eye in BURST, so it flies out from one point the way the glass does.
Everything is procedural and ours. Ten units are a metre.
"""
import bpy, math, os, sys
from mathutils import Vector
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "_lib"))
from common import reset, principled, srgb, render, area, camera

out, *flags = sys.argv[sys.argv.index("--") + 1:]
preview = "preview" in flags
views = [v for v in ("wide", "tall", "ball") if v in flags] or ["wide", "tall", "ball"]
os.makedirs(out, exist_ok=True)
sc = reset(1600, 1000, samples=48 if preview else 256)
sc.render.film_transparent = False

PINK = srgb("#ff7fb4")
# --- a seamless pink room -------------------------------------------------
def sheet():
    pts = [(-60, 0)] + [(40 + 26 * math.sin(a), 26 - 26 * math.cos(a)) for a in [i / 24 * math.pi / 2 for i in range(25)]] + [(66, 90)]
    v, f = [], []
    for y, z in pts: v += [(-110, y, z), (110, y, z)]
    for i in range(len(pts) - 1): f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    m = bpy.data.meshes.new("room"); m.from_pydata(v, [], f)
    for p in m.polygons: p.use_smooth = True
    o = bpy.data.objects.new("room", m); sc.collection.objects.link(o); o.data.materials.append(principled("pink", PINK, rough=0.32, coat=0.25)); return o
sheet()

# --- a pin, turned on a lathe from its real profile (height, diameter in cm) --------
PROFILE = [(0, 5.2), (0.4, 5.6), (1.9, 7.2), (5.7, 9.9), (8.6, 11.3), (11.4, 12.1), (14.9, 11.6), (18.4, 9.5), (22, 6.4), (23.8, 5.2), (25.4, 4.6), (27.6, 4.75), (30.2, 5.6), (32.5, 6.3), (34.3, 6.47), (36.1, 5.8), (37.3, 4.0), (37.9, 2.0), (38.1, 0)]
def pin_mesh():
    c = bpy.data.curves.new("p", "CURVE"); s = c.splines.new("NURBS"); s.points.add(len(PROFILE) - 1)
    for p, (h, d) in zip(s.points, PROFILE): p.co = (d / 20, 0, h / 10, 1)
    s.use_endpoint_u = True; s.order_u = 4; s.resolution_u = 6
    o = bpy.data.objects.new("p", c); sc.collection.objects.link(o); bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.convert(target="MESH"); m = o.modifiers.new("s", "SCREW"); m.steps = m.render_steps = 72; m.use_merge_vertices = True; m.use_normal_calculate = True
    bpy.ops.object.convert(target="MESH"); bpy.ops.object.shade_smooth()
    me = o.data; me.materials.clear()
    ivory = principled("ivory", srgb("#fff6ea"), rough=0.16, coat=1.0); ivory.node_tree.nodes["Principled BSDF"].inputs["Coat Roughness"].default_value = 0.04
    red = principled("stripe", srgb("#e3122e"), rough=0.18, coat=1.0)
    foot = principled("foot", srgb("#3a0b1c"), rough=0.5)
    for x in (ivory, red, foot): me.materials.append(x)
    for poly in me.polygons:
        z = poly.center.z
        poly.material_index = 1 if 2.36 < z < 2.52 or 2.68 < z < 2.86 else 2 if z < 0.035 else 0
    for v in me.vertices: v.co.z -= 1.47   # its balance point
    bpy.data.objects.remove(o); return me
PIN = pin_mesh(); 

bpy.ops.mesh.primitive_uv_sphere_add(segments=160, ring_count=80, radius=1.085); ball = bpy.context.object; bpy.ops.object.shade_smooth()
b = bpy.data.materials.new("ball"); b.use_nodes = True; n = b.node_tree; bs = n.nodes["Principled BSDF"]
wave = n.nodes.new("ShaderNodeTexNoise"); wave.inputs["Scale"].default_value = 1.3; wave.inputs["Detail"].default_value = 6; wave.inputs["Distortion"].default_value = 2.6
ramp = n.nodes.new("ShaderNodeValToRGB"); ramp.color_ramp.elements[0].position = 0.36; ramp.color_ramp.elements[0].color = (*srgb("#2b0012"), 1); ramp.color_ramp.elements[1].position = 0.68; ramp.color_ramp.elements[1].color = (*srgb("#b3063c"), 1)
tc = n.nodes.new("ShaderNodeTexCoord"); n.links.new(tc.outputs["Object"], wave.inputs["Vector"]); n.links.new(wave.outputs[0], ramp.inputs[0]); n.links.new(ramp.outputs[0], bs.inputs["Base Color"]); bs.inputs["Roughness"].default_value = 0.07; bs.inputs["Coat Weight"].default_value = 1
ball.data.materials.append(b)
for x, y in ((-0.16, 0.12), (0.16, 0.12), (0, -0.24)):   # finger holes, facing the camera
    d = Vector((x - 0.3, -1, y + 0.3)).normalized(); bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=0.125, depth=0.9, location=d * 1.0, rotation=d.to_track_quat("Z", "Y").to_euler()); h = bpy.context.object
    m = ball.modifiers.new("h", "BOOLEAN"); m.object = h; m.solver = "EXACT"; bpy.context.view_layer.objects.active = ball; bpy.ops.object.modifier_apply(modifier="h"); bpy.data.objects.remove(h)

# --- the strike, arranged by eye: everything flies out from where the ball came through -----
# (angle on screen from the right, anticlockwise; how far out; how near the camera; lean off its path; feet first?)
BURST = {
    "wide": ((4.3, 0, 4.9), 1.9, [(4, 5.4, -4, 26, 0), (33, 5.6, 5, -30, 1), (63, 4.6, -5, 34, 0), (92, 4.1, 6, -20, 1), (124, 5.2, -2, 40, 0), (158, 5.4, 4, -26, 1), (186, 6.6, -5, 30, 0), (221, 5.6, 13, -34, 1), (290, 4.4, 15, 28, 0), (337, 4.7, 14, -30, 1)]),
    "tall": ((0.4, 0, 5.4), 1.8, [(14, 3.5, -3, 24, 0), (44, 4.6, 5, -30, 1), (76, 5.2, -5, 28, 0), (108, 4.6, 5, -24, 1), (144, 4.4, -2, 38, 0), (182, 3.6, 4, -26, 1), (214, 4.0, 9, 30, 0), (246, 3.9, 16, -40, 1), (296, 3.7, 15, 30, 0), (334, 3.1, 12, -26, 1)]),
}
def strike(view):
    (cx, cy, cz), big, spots = BURST[view]; made = []
    for k, (deg, r, near, lean, feet) in enumerate(spots):
        a = math.radians(deg); o = bpy.data.objects.new("pin", PIN); sc.collection.objects.link(o); made.append(o)
        o.location = (cx + math.cos(a) * r, cy - near, max(1.5, cz + math.sin(a) * r * 0.9))
        d = Vector((math.cos(a + math.radians(lean)), -0.55 if k % 3 == 0 else 0.35 if k % 3 == 1 else -0.15, math.sin(a + math.radians(lean)))) * (-1 if feet else 1)
        o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    ball.location = (cx - 0.2, cy - 7.5, cz - 0.9); ball.scale = (big,) * 3
    return made

# --- light ------------------------------------------------------------------
def aim(loc, to): return (Vector(to) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
for name, loc, size, energy, col, seen in (("key", (-17, -14, 26), 8, 8200, (1, .98, .96), True), ("rim", (22, 8, 20), 8, 5200, (1, .92, .96), True), ("wash", (0, 6, 60), 60, 27000, (1, .95, .97), False), ("back", (0, -50, 40), 50, 6000, (1, .96, .98), False)):
    l = area(name, loc, aim(loc, (0, 2, 4)), size, energy, col); l.visible_glossy = seen
wd = bpy.data.worlds.new("w"); sc.world = wd; wd.use_nodes = True; wd.node_tree.nodes["Background"].inputs[0].default_value = (*srgb("#ffc4dc"), 1); wd.node_tree.nodes["Background"].inputs[1].default_value = 0.42
sc.view_settings.view_transform = "Standard"; sc.view_settings.look = "None"; sc.view_settings.exposure = 0.0

SHOTS = {"wide": ((2400, 1500), (0, -30, 5.2), (0, 0, 5.2), 40), "tall": ((1200, 2400), (0, -36, 6.4), (0, 0, 7.6), 42)}
for v in [v for v in views if v != "ball"]:
    (rw, rh), loc, to, lens = SHOTS[v]; k = 0.4 if preview else 1
    sc.render.resolution_x, sc.render.resolution_y = int(rw * k), int(rh * k)
    pins = strike(v)
    cam = camera(loc, to, lens); cam.data.dof.use_dof = True; cam.data.dof.focus_distance = -loc[1] - 9; cam.data.dof.aperture_fstop = 0.3
    render(os.path.join(os.path.abspath(out), v + ".webp"), quality=88)
    for o in pins: bpy.data.objects.remove(o)
if "ball" in views:
    # Seen from the thrower's side, in the same light. The room stays out of the picture but still colours it.
    ball.location = (0, 0, 8); ball.scale = (1, 1, 1); ball.rotation_euler = (0.5, 0.2, -0.3); bpy.data.objects["room"].visible_camera = False
    sc.render.film_transparent = True; sc.render.resolution_x = sc.render.resolution_y = 256 if preview else 640
    cam = camera((0, -20, 8), (0, 0, 8), 300); cam.data.dof.use_dof = False
    render(os.path.join(os.path.abspath(out), "ball.webp"), quality=90)
