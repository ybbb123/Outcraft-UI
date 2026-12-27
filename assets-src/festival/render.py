"""
The festival's hill, seen from the grass. The sky is see-through, so the page can put its own weather behind it.
  calm-wide.webp / gale-wide.webp   the same field on a fine day and in a storm, for landscape screens
  calm-tall.webp / gale-tall.webp   the same for upright screens
  tent.webp                         the one tent nobody pegged down, on its own
  cloud-1.webp to cloud-3.webp      fair-weather clouds, each a real volume of mist lit by the same sun
  storm.webp                        a low grey ceiling that repeats sideways without a join
Usage: blender -b -P assets-src/festival/render.py -- <outdir> [preview] [wide] [tall] [tent] [clouds] [storm] [calm] [gale]
Every blade of grass is a mesh and leans with the wind, so calm and gale must be rendered with the same seed.
Everything is procedural and ours. One unit is a metre.
"""
import bpy, math, os, sys
import numpy as np
from mathutils import Vector
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "_lib"))
from common import reset, principled, srgb, render, area, camera

out, *flags = sys.argv[sys.argv.index("--") + 1:]
preview = "preview" in flags
views = [v for v in ("wide", "tall", "tent", "clouds", "storm") if v in flags] or ["wide", "tall", "tent", "clouds", "storm"]
skies = [v for v in ("calm", "gale") if v in flags] or ["calm", "gale"]
os.makedirs(out, exist_ok=True)

def height(x, y):
    """A broad hill that crests in the middle distance, with some lumps."""
    return (2.6 * np.exp(-((y - 30) / 17) ** 2 - ((x - 3) / 46) ** 2) + 0.22 * np.sin(x * 0.33 + 1) * np.cos(y * 0.27) + 0.07 * np.sin(x * 1.3 + y * 0.9) - 0.012 * np.maximum(y - 34, 0) ** 1.5)

def mesh(name, verts, faces, mats, smooth=False, index=None):
    m = bpy.data.meshes.new(name); m.from_pydata([tuple(map(float, v)) for v in verts], [], faces); m.update()
    o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o)
    for k in mats: m.materials.append(k)
    for i, p in enumerate(m.polygons):
        p.use_smooth = smooth
        if index: p.material_index = index[i]
    return o

def cloth(name, hexa):
    """Tent nylon: bright, and lit from inside by whatever is behind it."""
    m = principled(name, srgb(hexa), rough=0.55); b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Transmission Weight"].default_value = 0.0; b.inputs["Sheen Weight"].default_value = 0.3
    b.inputs["Emission Color"].default_value = (*srgb(hexa), 1); b.inputs["Emission Strength"].default_value = 0.07
    return m

def dome(at, r, yaw, a, b, tag):
    """A two-pole dome tent: panels sag between the poles, and there's a door."""
    n, k, v, f, idx = 160, 56, [], [], []
    for j in range(k + 1):
        out_ = 1 - (j / k) ** 1.25   # 1 at the ground, 0 at the top
        for i in range(n):
            u = i / n * math.tau; sq = 1 / max(abs(math.cos(u)), abs(math.sin(u))) ** 0.8
            flat = abs(math.cos(2 * u)) ** 1.2   # 1 in the middle of a side, 0 along a pole
            v.append((r * math.cos(u) * out_ * sq, r * 0.8 * math.sin(u) * out_ * sq, r * 0.86 * ((1 - out_ ** 2.1) - 0.17 * flat * math.sin(out_ * math.pi)) ))
    for j in range(k):
        for i in range(n):
            f.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
            u = (i + 0.5) / n * 4; idx.append(0 if int(u + 0.5) % 2 else 1)
            if abs((i + 0.5) / n - 0.75) < 0.05 * math.sqrt(max(0, 1 - j / 24)) and j < 24: idx[-1] = 2
    o = mesh(tag, v, f, [cloth(tag + "a", a), cloth(tag + "b", b), principled(tag + "d", srgb("#141a22"), rough=0.9)], True, idx)
    o.rotation_euler.z = yaw; o.location = at; return o

def ridge(at, w, l, h, yaw, col, tag):
    """An old canvas ridge tent, with a sag along the top."""
    n, v, f = 10, [], []
    for i in range(n + 1):
        t = i / n; sag = 0.1 * h * math.sin(t * math.pi)
        y = (t - 0.5) * l
        v += [(-w / 2, y, 0), (-w * 0.27, y, h * 0.47 - sag * 0.8), (0, y, h - sag), (w * 0.27, y, h * 0.47 - sag * 0.8), (w / 2, y, 0)]
    for i in range(n):
        for j in range(4): f.append((i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5))
    f += [(0, 1, 2), (n * 5 + 2, n * 5 + 3, n * 5 + 4), (n * 5, n * 5 + 1, n * 5 + 2), (2, 3, 4), (0, 2, 4)]
    o = mesh(tag, v, f, [cloth(tag, col), principled(tag + "d", srgb("#1b1712"), rough=0.9)], False, [0] * (4 * n) + [0, 0, 0, 0, 1])
    o.rotation_euler.z = yaw; o.location = at; return o

def bigtop(at, r):
    """The main stage: striped, with two peaks' worth of swoop."""
    n, k, v, f, idx = 96, 16, [], [], []
    for j in range(k + 1):
        t = j / k; rad = r * (1 - t) + 0.03; z = 1.7 + (r * 0.72) * t ** 1.75
        for i in range(n): v.append((rad * math.cos(i / n * math.tau), rad * 0.8 * math.sin(i / n * math.tau), z + 0.05 * (1 - t) * math.cos(i / n * math.tau * 24)))
    for j in range(k):
        for i in range(n): f.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i)); idx.append((i // 4) % 2)
    base = len(v)
    for z in (0, 1.7):
        for i in range(n): v.append((r * 0.97 * math.cos(i / n * math.tau), r * 0.78 * math.sin(i / n * math.tau), z))
    for i in range(n): f.append((base + i, base + (i + 1) % n, base + n + (i + 1) % n, base + n + i)); idx.append(1 - (i // 4) % 2)
    o = mesh("bigtop", v, f, [cloth("bt1", "#e8322c"), cloth("bt2", "#fff3dc")], True, idx); o.location = at
    bpy.ops.mesh.primitive_cylinder_add(radius=0.05, depth=1.6, location=(at[0], at[1], at[2] + 1.7 + r * 0.72 + 0.6)); bpy.context.object.data.materials.append(principled("mast", srgb("#33302c")))

def grass(gale, tall):
    rng = np.random.default_rng(7); want = 260000 if preview else 1100000
    y = (-0.75 if tall else 1.1) + 44 * rng.random(want) ** 2.3; x = (rng.random(want) - 0.5) * ((3.2 if tall else 1.6) + y * (1.15 if tall else 2.2))
    z = height(x, y); clump = 0.5 + 0.5 * np.sin(x * 2.1 + np.sin(y * 1.7) * 2) * np.cos(y * 2.6 + np.sin(x * 1.3))
    h = (0.09 + 0.13 * rng.random(want) ** 2 + 0.10 * clump) * (1 + y * 0.012); w = 0.0035 * (1 + np.maximum(y, 0) * 0.16)
    a = rng.random(want) * math.tau; lean = (0.95 if gale else 0.16) + 0.35 * rng.random(want) + (0.25 * np.sin(x * 0.9 + y * 0.6) if gale else 0)
    dx = lean * h + np.cos(a) * h * 0.28; dy = np.sin(a) * h * 0.28; up = h * (0.62 if gale else 0.95)
    cx, cy = np.cos(a + 1.57) * w, np.sin(a + 1.57) * w * 0.4; cx = np.where(np.abs(cx) < w * 0.45, w * 0.45, cx)
    P = np.empty((want, 5, 3), np.float32)
    P[:, 0] = np.stack([x - cx, y - cy, z - 0.01], 1); P[:, 1] = np.stack([x + cx, y + cy, z - 0.01], 1)
    P[:, 2] = np.stack([x + dx * 0.36 - cx * 0.75, y + dy * 0.4 - cy, z + up * 0.6], 1); P[:, 3] = np.stack([x + dx * 0.36 + cx * 0.75, y + dy * 0.4 + cy, z + up * 0.6], 1)
    P[:, 4] = np.stack([x + dx, y + dy, z + up], 1)
    base = np.arange(want)[:, None] * 5; tris = (base + np.array([[0, 1, 3, 0, 3, 2, 2, 3, 4]])).reshape(-1)
    m = bpy.data.meshes.new("grass"); m.vertices.add(want * 5); m.vertices.foreach_set("co", P.reshape(-1)); m.loops.add(len(tris)); m.loops.foreach_set("vertex_index", tris.astype(np.int32))
    m.polygons.add(len(tris) // 3); m.polygons.foreach_set("loop_start", np.arange(0, len(tris), 3, dtype=np.int32)); m.update()
    # Colour runs from dark at the root to a paler tip, and differs from blade to blade.
    c = np.ones((want, 5, 4), np.float32); root, tip, dry = np.array(srgb("#1d3d0c")), np.array(srgb("#86b52c")), np.array(srgb("#c9bd5c"))
    mix = rng.random(want)[:, None]; top = tip * (0.6 + 0.6 * mix); top = np.where(rng.random(want)[:, None] < 0.09, dry, top)
    for i, t in enumerate((0, 0, 0.55, 0.55, 1)): c[:, i, :3] = root * (1 - t) + top * t
    m.color_attributes.new("tint", "FLOAT_COLOR", "POINT").data.foreach_set("color", c.reshape(-1))
    o = bpy.data.objects.new("grass", m); bpy.context.scene.collection.objects.link(o)
    g = principled("blade", (0.1, 0.3, 0.02), rough=0.42 if gale else 0.5); nt = g.node_tree; at = nt.nodes.new("ShaderNodeVertexColor"); at.layer_name = "tint"
    nt.links.new(at.outputs[0], nt.nodes["Principled BSDF"].inputs["Base Color"])
    tr = nt.nodes.new("ShaderNodeBsdfTranslucent"); mx = nt.nodes.new("ShaderNodeMixShader"); mx.inputs[0].default_value = 0.35
    nt.links.new(at.outputs[0], tr.inputs[0]); nt.links.new(nt.nodes["Principled BSDF"].outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], nt.nodes["Material Output"].inputs[0])
    m.materials.append(g)

def light(gale):
    sc = bpy.context.scene; w = bpy.data.worlds.new("sky"); sc.world = w; w.use_nodes = True
    w.node_tree.nodes["Background"].inputs[0].default_value = (*srgb("#7d8a99" if gale else "#a9d4ff"), 1); w.node_tree.nodes["Background"].inputs[1].default_value = 0.62 if gale else 0.75
    s = bpy.data.lights.new("sun", "SUN"); s.energy = 0.5 if gale else 4.6; s.angle = 0.6 if gale else 0.012; s.color = srgb("#cfdcec" if gale else "#fff0d2")
    o = bpy.data.objects.new("sun", s); o.rotation_euler = Vector((0.55, -0.42 if not gale else -0.1, -0.62)).to_track_quat("-Z", "Y").to_euler(); sc.collection.objects.link(o)

def field(sky, view):
    gale, tall = sky == "gale", view == "tall"
    W, H = ((1100, 940) if tall else (2400, 900)); s = 0.5 if preview else 1
    sc = reset(int(W * s), int(H * s), samples=24 if preview else 160)
    light(gale)
    n = 200; xs, ys = np.linspace(-80, 80, n), np.linspace(-4, 90, n); X, Y = np.meshgrid(xs, ys); Z = height(X, Y)
    mesh("ground", np.stack([X, Y, Z], -1).reshape(-1, 3), [(j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i) for j in range(n - 1) for i in range(n - 1)], [principled("soil", srgb("#3c5a16"), rough=1)], True)
    grass(gale, tall)
    put = lambda x, y, dz=-0.03: (x, y, float(height(np.float64(x), np.float64(y))) + dz)
    k = 0.42 if tall else 1.0; sx = lambda x: x * k + (0.6 if tall else 0)
    bigtop(put(sx(15.6), 31, -0.2), 4.4 if not tall else 3.0)
    cols = [("#ff7a1a", "#ffd23c"), ("#1f6fe0", "#8fd0ff"), ("#e5316b", "#ff9fc0"), ("#0f9d8a", "#c9f2dc"), ("#7a3fd6", "#e0c2ff"), ("#f0b400", "#fff0b3")]
    rng = np.random.default_rng(12); spots = []
    while len(spots) < 46:   # a crowded campsite along the top of the hill, with a gap for the flagpole
        x, y = rng.uniform(-30, 31), rng.uniform(23.5, 33)
        if abs(x - 15.6) > 5.6 - (y < 26) * 2.4 and not -5.5 < x < -1.5 and all((x - a) ** 2 + ((y - b) * 1.2) ** 2 > 3.4 for a, b in spots): spots.append((x, y))
    for i, (x, y) in enumerate(spots):
        if i % 5 == 3: ridge(put(sx(x), y), 1.7, 2.2, 1.3, 0.4 + i * 1.3, ["#f3ead2", "#d9c9a0", "#e8322c"][i % 3], f"r{i}")
        else: dome(put(sx(x), y), 0.85 + 0.2 * (i % 3), -0.7 + (i * 0.77) % 1.4, *cols[i % 6], f"d{i}")
    camera((0, -1.2, 1.12), (0, 30, 2.75 if not tall else 2.2), lens=30 if not tall else 33)
    if gale: sc.view_settings.exposure = 1.0
    render(os.path.join(out, f"{sky}-{view}.webp"), quality=84)

def cloud(seed, wide):
    """Mist in a box: a flat-bottomed heap, broken up by noise."""
    sc = reset(1100, 520, samples=32 if preview else 220); sc.cycles.volume_bounces = 12; sc.cycles.volume_step_rate = 0.6
    bpy.ops.mesh.primitive_cube_add(size=2, location=(0, 0, 0)); o = bpy.context.object; o.scale = (3.4, 1.7, 1.55); bpy.ops.object.transform_apply(scale=True)
    m = bpy.data.materials.new("mist"); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear(); N = nt.nodes.new; L = nt.links.new
    def math_(op, a, b=None, c=None):
        k = N("ShaderNodeMath"); k.operation = op
        for i, q in enumerate((a, b, c)):
            if q is None: continue
            if isinstance(q, (int, float)): k.inputs[i].default_value = q
            else: L(q, k.inputs[i])
        return k.outputs[0]
    tc = N("ShaderNodeTexCoord"); rng = np.random.default_rng(seed)
    def noise(scale, detail, off):
        mp = N("ShaderNodeMapping"); mp.inputs["Location"].default_value = (off, off * 0.7, seed); L(tc.outputs["Object"], mp.inputs[0])
        k = N("ShaderNodeTexNoise"); k.inputs["Scale"].default_value = scale; k.inputs["Detail"].default_value = detail; k.inputs["Roughness"].default_value = 0.62; L(mp.outputs[0], k.inputs["Vector"]); return k.outputs[0]
    # Heaps: soft balls standing on one flat base, the tallest near the middle.
    heap = None
    for i in range(6):
        x = (i - 2.5) / 2.5 * 2.1 * wide + rng.uniform(-0.25, 0.25); size = (1.15 - 0.62 * abs(x) / 2.6) * rng.uniform(0.75, 1.1); size = max(size, 0.4)
        d = N("ShaderNodeVectorMath"); d.operation = "DISTANCE"; L(tc.outputs["Object"], d.inputs[0]); d.inputs[1].default_value = (x, rng.uniform(-0.3, 0.3), -0.85 + size * 0.55)
        ball = math_("SUBTRACT", size, d.outputs["Value"]); heap = ball if heap is None else math_("SMOOTH_MAX", heap, ball, 0.25)
    sep = N("ShaderNodeSeparateXYZ"); L(tc.outputs["Object"], sep.inputs[0])
    heap = math_("SMOOTH_MIN", heap, math_("ADD", sep.outputs[2], 0.86), 0.2)
    puff = math_("ADD", math_("MULTIPLY", math_("SUBTRACT", noise(1.5, 3, 3.1), 0.5), 1.5), math_("MULTIPLY", math_("SUBTRACT", noise(4.6, 8, 9.7), 0.5), 0.75))
    body = math_("ADD", heap, puff); dens = math_("MULTIPLY", math_("MINIMUM", math_("MAXIMUM", math_("MULTIPLY", body, 5.0), 0.0), 1.0), 17.0)
    v = N("ShaderNodeVolumePrincipled"); v.inputs["Color"].default_value = (1, 1, 1, 1); v.inputs["Anisotropy"].default_value = 0.35; L(dens, v.inputs["Density"])
    L(v.outputs[0], N("ShaderNodeOutputMaterial").inputs["Volume"]); o.data.materials.append(m)
    light(False); bpy.context.scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.85
    bpy.data.objects["sun"].data.energy = 9; bpy.data.objects["sun"].rotation_euler = Vector((0.6, 0.35, -0.72)).to_track_quat("-Z", "Y").to_euler()
    camera((0, -15, -1.6), (0, 0, -0.12), lens=78); render(os.path.join(out, f"cloud-{seed}.webp"), quality=80)

def storm():
    """Noise shaped in frequency space, so its left and right edges meet. Lit from above right by its own slope."""
    W, H = 2400, 900; rng = np.random.default_rng(3)
    fy, fx = np.fft.fftfreq(H * 2)[:, None] * H * 2, np.fft.fftfreq(W)[None] * W
    def field_(stretch, power, low):
        f = np.sqrt((fx / stretch) ** 2 + (fy * 1.15) ** 2); f[0, 0] = 1
        n = np.fft.ifft2(np.fft.fft2(rng.standard_normal((H * 2, W))) * f ** -power * (1 - np.exp(-(f / low) ** 2))).real[:H]; return n / n.std()
    far = np.linspace(0, 1, H)[:, None]   # 0 at the top of the sky, 1 at the horizon
    n = field_(0.62, 1.75, 3) * (1 - far) ** 0.7 + field_(0.24, 1.7, 7) * far ** 0.7
    slope = np.roll(n, 9, 1) - np.roll(n, -9, 1) - np.gradient(n, axis=0) * 18
    v = 0.34 + 0.075 * np.tanh(n * 0.9) - 0.035 * np.tanh(slope * 1.3) + 0.26 * far ** 2.4
    rgb = np.stack([v * 0.90, v * 0.985, v * 1.09], -1).clip(0, 1)
    im = bpy.data.images.new("storm", W, H); im.pixels.foreach_set(np.concatenate([rgb[::-1], np.ones((H, W, 1))], -1).astype(np.float32).ravel())
    im.filepath_raw = os.path.join(out, "storm.webp"); im.file_format = "WEBP"; im.save(quality=78)

for view in views:
    if view == "storm": storm(); continue
    if view == "clouds":
        for seed, wide in ((1, 0.95), (2, 0.6), (3, 1.05)): cloud(seed, wide)
        continue
    if view == "tent":
        sc = reset(640, 560, samples=48 if preview else 200); light(True); sc.view_settings.exposure = 0.3
        t = dome((0, 0, 0), 1.5, 0.35, "#ff7a1a", "#ffd23c", "loose"); t.rotation_euler = (0.5, 0.5, 0.5)
        camera((0.3, -8.6, 0.9), (0.15, 0, 0.45), lens=52); render(os.path.join(out, "tent.webp"), quality=86)
    else:
        for sky in skies: field(sky, view)
