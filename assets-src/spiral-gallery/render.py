"""
Spiral Gallery works: twelve original still lifes (procedural objects on coloured sweeps),
720×540 each. Bundled CC0 studio HDRI. Usage: blender -b -P render.py -- <outdir>
"""
import bpy, math, os, sys, random
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "_lib"))
from common import reset, world, area, camera, principled, srgb, render

out = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "/tmp/sg"
os.makedirs(out, exist_ok=True)

WORKS = [
    ("orb", "#ff5a2e", "#f4efe6"), ("knot", "#315bff", "#e9edff"), ("pebbles", "#d9d2c3", "#3b3a36"),
    ("blob", "#0f0f12", "#c9d2e6"), ("ring", "#7b3dff", "#f3e9ff"), ("pill", "#ffd37a", "#ff5a2e"),
    ("cube", "#12b886", "#e8fff6"), ("ribbon", "#111827", "#ff3d8b"), ("torus", "#f2efe8", "#315bff"),
    ("stack", "#ff3d8b", "#ffe4ef"), ("drop", "#0b1240", "#8fa6ff"), ("cone", "#141518", "#ff5a2e"),
]

def sweep(color):
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0))
    floor = bpy.context.active_object; floor.scale = (12, 12, 1)
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 4, 4), rotation=(math.radians(90), 0, 0))
    wall = bpy.context.active_object; wall.scale = (12, 8, 1)
    m = principled("Sweep", srgb(color), rough=0.85)
    for o in (floor, wall): o.data.materials.append(m)

def obj(kind, color):
    hero = principled("Hero", srgb(color), rough=0.25, coat=0.6)
    chrome = principled("Chrome", (0.9, 0.9, 0.92), rough=0.06, metal=1.0)
    glass = principled("Glass", srgb(color), rough=0.05, **{"Transmission Weight": 1.0, "IOR": 1.45})
    add = bpy.ops.mesh
    if kind == "orb": add.primitive_uv_sphere_add(segments=96, ring_count=48, radius=0.8, location=(0, 0, 0.8)); m = hero
    elif kind == "knot":
        add.primitive_torus_add(major_radius=0.7, minor_radius=0.22, major_segments=160, minor_segments=32, location=(0, 0, 1.0), rotation=(math.radians(70), 0, math.radians(20)))
        o = bpy.context.active_object
        tw = o.modifiers.new("Twist", "SIMPLE_DEFORM"); tw.deform_method = "TWIST"; tw.angle = math.radians(240)
        m = hero
    elif kind == "pebbles":
        for i, (r, z) in enumerate([(0.75, 0.35), (0.55, 0.95), (0.38, 1.4)]):
            add.primitive_uv_sphere_add(segments=64, ring_count=32, radius=r, location=(0.05 * i, 0, z))
            p = bpy.context.active_object; p.scale = (1.2, 1.0, 0.55); bpy.ops.object.shade_smooth(); p.data.materials.append(hero)
        return
    elif kind == "blob":
        mb = bpy.data.metaballs.new("Blob"); mo = bpy.data.objects.new("Blob", mb); bpy.context.scene.collection.objects.link(mo)
        mb.resolution = 0.03; mb.render_resolution = 0.02; mb.threshold = 0.35
        rnd = random.Random(7)
        for _ in range(7):
            e = mb.elements.new(); e.co = (rnd.uniform(-0.42, 0.42), rnd.uniform(-0.2, 0.2), rnd.uniform(0.65, 1.25)); e.radius = rnd.uniform(0.6, 0.85)
        mo.data.materials.append(chrome); return
    elif kind == "ring": add.primitive_torus_add(major_radius=0.75, minor_radius=0.12, major_segments=160, minor_segments=32, location=(0, 0, 0.95), rotation=(math.radians(80), math.radians(15), 0)); m = chrome
    elif kind == "pill": add.primitive_cylinder_add(vertices=96, radius=0.32, depth=1.2, location=(0, 0, 0.9), rotation=(0, math.radians(60), math.radians(30))); m = hero
    elif kind == "cube": add.primitive_cube_add(size=1.1, location=(0, 0, 0.85), rotation=(math.radians(35), math.radians(30), math.radians(15))); m = glass
    elif kind == "ribbon":
        add.primitive_plane_add(size=1, location=(0, 0, 1.0)); o = bpy.context.active_object; o.scale = (2.0, 0.35, 1)
        bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.subdivide(number_cuts=60); bpy.ops.object.mode_set(mode="OBJECT")
        tw = o.modifiers.new("Twist", "SIMPLE_DEFORM"); tw.deform_method = "TWIST"; tw.angle = math.radians(300); tw.deform_axis = "X"
        sd = o.modifiers.new("Solid", "SOLIDIFY"); sd.thickness = 0.03
        o.rotation_euler = (0, math.radians(-25), math.radians(30)); m = hero
    elif kind == "torus": add.primitive_torus_add(major_radius=0.6, minor_radius=0.3, major_segments=128, minor_segments=48, location=(0, 0, 0.9), rotation=(math.radians(60), 0, math.radians(25))); m = hero
    elif kind == "stack":
        for i in range(4):
            add.primitive_cylinder_add(vertices=96, radius=0.7 - i * 0.13, depth=0.22, location=(0, 0, 0.11 + i * 0.24))
            c = bpy.context.active_object; bv = c.modifiers.new("Bevel", "BEVEL"); bv.width = 0.05; bv.segments = 4
            bpy.ops.object.shade_smooth(); c.data.materials.append(hero if i % 2 == 0 else chrome)
        return
    elif kind == "drop":
        add.primitive_uv_sphere_add(segments=96, ring_count=48, radius=0.6, location=(0, 0, 0.62)); o = bpy.context.active_object
        sd = o.modifiers.new("Taper", "SIMPLE_DEFORM"); sd.deform_method = "TAPER"; sd.factor = -0.9; sd.deform_axis = "Z"
        o.scale = (1, 1, 1.5); m = glass
    else: add.primitive_cone_add(vertices=96, radius1=0.65, depth=1.5, location=(0, 0, 0.75)); m = hero
    o = bpy.context.active_object; bpy.ops.object.shade_smooth(); o.data.materials.append(m)

for i, (kind, bg, fg) in enumerate(WORKS):
    target = os.path.join(out, f"work-{i:02d}.webp")
    if os.path.exists(target): continue  # resumable: delete a file to re-render it
    sc = reset(720, 540, samples=96); sc.render.film_transparent = False
    sweep(bg); obj(kind, fg)
    camera((0, -5.2, 1.9), (0, 0, 0.9), lens=55)
    world("studio", 0.6, math.radians(60 + i * 25))
    area("Key", (-2.5, -2.0, 3.5), (math.radians(40), 0, math.radians(-40)), 2.4, 600)
    area("Fill", (2.5, -1.5, 1.5), (math.radians(70), 0, math.radians(55)), 2.0, 140)
    render(target, quality=86)
