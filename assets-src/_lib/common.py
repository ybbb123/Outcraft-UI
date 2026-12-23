"""Shared Blender helpers for Outcraft asset renders. Run with Blender's bundled Python."""
import bpy, os, math

HDRI_DIR = os.path.join(os.path.dirname(bpy.app.binary_path), "..", "Resources", bpy.app.version_string[:3], "datafiles", "studiolights", "world")

def reset(width, height, samples=96):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    try:
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices: d.use = True
        sc.cycles.device = "GPU"
    except Exception as e:
        print("GPU unavailable, using CPU:", e)
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.render.resolution_x, sc.render.resolution_y = width, height
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = True
    sc.render.image_settings.color_mode = "RGBA"
    try:
        sc.view_settings.view_transform = "AgX"
        sc.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    return sc

def find_hdri(name):
    import glob
    hits = glob.glob(os.path.join(os.path.dirname(bpy.app.binary_path), "..", "Resources", "*", "datafiles", "studiolights", "world", name + ".exr"))
    return os.path.abspath(hits[0])

def world(name="studio", strength=1.0, rotation=0.0):
    sc = bpy.context.scene
    w = bpy.data.worlds.new("World"); sc.world = w
    w.use_nodes = True
    nt = w.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground"); bg.inputs[1].default_value = strength
    env = nt.nodes.new("ShaderNodeTexEnvironment"); env.image = bpy.data.images.load(find_hdri(name))
    mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Rotation"].default_value[2] = rotation
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nt.links.new(tc.outputs["Generated"], mp.inputs["Vector"])
    nt.links.new(mp.outputs["Vector"], env.inputs["Vector"])
    nt.links.new(env.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs[0], out.inputs[0])

def area(name, loc, rot, size, energy, color=(1, 1, 1)):
    d = bpy.data.lights.new(name, "AREA"); d.size = size; d.energy = energy; d.color = color
    o = bpy.data.objects.new(name, d); o.location = loc; o.rotation_euler = rot
    bpy.context.scene.collection.objects.link(o)
    return o

def camera(loc, look_at, lens=50):
    import mathutils
    c = bpy.data.cameras.new("Cam"); c.lens = lens
    o = bpy.data.objects.new("Cam", c); o.location = loc
    bpy.context.scene.collection.objects.link(o)
    d = mathutils.Vector(look_at) - mathutils.Vector(loc)
    o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = o
    return o

def principled(name, color, rough=0.5, metal=0.0, coat=0.0, **extra):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if coat: b.inputs["Coat Weight"].default_value = coat
    for k, v in extra.items():
        try: b.inputs[k].default_value = v
        except Exception as e: print("skip input", k, e)
    return m

def srgb(h):
    h = h.lstrip("#"); v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in v)

def render(path, fmt="WEBP", quality=90, raw=False):
    sc = bpy.context.scene
    sc.render.image_settings.file_format = fmt
    if fmt in ("WEBP", "JPEG"): sc.render.image_settings.quality = quality
    if raw:
        sc.view_settings.view_transform = "Raw"; sc.view_settings.look = "None"
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("wrote", path)

def emission_override(name, build):
    """A material whose output is an emission built by build(nodes, links) -> socket."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    em = nt.nodes.new("ShaderNodeEmission")
    nt.links.new(build(nt.nodes, nt.links), em.inputs["Color"])
    nt.links.new(em.outputs[0], out.inputs[0])
    return m

def normal_depth_material(near, far):
    """RG: camera-space normal xy (0.5 + 0.5n), B: 1 at near → 0 at far."""
    def build(nodes, links):
        geo = nodes.new("ShaderNodeNewGeometry")
        vt = nodes.new("ShaderNodeVectorTransform"); vt.vector_type = "NORMAL"; vt.convert_from = "WORLD"; vt.convert_to = "CAMERA"
        links.new(geo.outputs["Normal"], vt.inputs[0])
        sep = nodes.new("ShaderNodeSeparateXYZ"); links.new(vt.outputs[0], sep.inputs[0])
        cam = nodes.new("ShaderNodeCameraData")
        mr = nodes.new("ShaderNodeMapRange"); mr.inputs[1].default_value = near; mr.inputs[2].default_value = far
        mr.inputs[3].default_value = 1.0; mr.inputs[4].default_value = 0.0
        links.new(cam.outputs["View Distance"], mr.inputs[0])
        def remap(sock):
            n = nodes.new("ShaderNodeMath"); n.operation = "MULTIPLY_ADD"; n.inputs[1].default_value = 0.5; n.inputs[2].default_value = 0.5
            links.new(sock, n.inputs[0]); return n.outputs[0]
        comb = nodes.new("ShaderNodeCombineXYZ")
        links.new(remap(sep.outputs[0]), comb.inputs[0])
        # Camera space y points up in Blender's camera; keep as is (shader flips if needed).
        links.new(remap(sep.outputs[1]), comb.inputs[1])
        links.new(mr.outputs[0], comb.inputs[2])
        return comb.outputs[0]
    return emission_override("NormalDepth", build)
