"""
A mechanical watch seen from straight above, for the Liquid Cursor Reveal section.
  top.webp      the finished watch: white dial, steel case, black strap (transparent background)
  hidden.webp   the same frame without its dial, so the movement shows
  hour, minute, second.webp   the hands, each pointing at 12, centred on their pivot
  frames/*.png  the movement running, cropped to the dial opening: a seamless 4 second loop at 30 fps
Usage: blender -b -P assets-src/watch/render.py -- <outdir> [preview|stills] [top] [hidden] [hands] [frames] [f=<n>]
Then: python assets-src/watch/film.py <outdir> apps/web/public/assets/scenes/watch  (joins the frames into movement.mp4)
Everything is procedural and ours. Units: the dial opening has radius 1; +Z looks at the camera.
"""
import bpy, math, os, random, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "_lib"))
from common import reset, world, area, principled, srgb, render

out, *flags = sys.argv[sys.argv.index("--") + 1:]
preview = "preview" in flags
wants = [f for f in ("top", "hidden", "hands", "frames") if f in flags] or ["top", "hidden", "hands"]
only = [int(f[2:]) for f in flags if f.startswith("f=")]
os.makedirs(os.path.join(out, "frames"), exist_ok=True)
VIEW_H, ASPECT = 6.4, 0.47                       # frame height in dial radii, width / height
PX = 512 if "full" in flags or not preview else 200
if "stills" in flags: PX = 600                     # pixels per dial radius
W, H = round(VIEW_H * ASPECT * PX / 2) * 2, round(VIEW_H * PX / 2) * 2
SAMPLES = 32 if preview else 160
sc = reset(W, H, samples=SAMPLES)
TAU = math.tau

# ── drawing helpers ───────────────────────────────────────────────────────
def link(o, col=None):
    (col or sc.collection).objects.link(o); return o

def collection(name):
    c = bpy.data.collections.new(name); sc.collection.children.link(c); return c

def plate(name, loops, z, thick, bevel, mat, col, at=(0, 0)):
    """Flat part from closed 2D outlines (inner loops become holes); z is its top face."""
    cu = bpy.data.curves.new(name, "CURVE"); cu.dimensions = "2D"; cu.fill_mode = "BOTH"
    cu.extrude = max(thick / 2 - bevel, 1e-4); cu.bevel_depth = bevel; cu.bevel_resolution = 3; cu.offset = -bevel
    for pts in loops:
        s = cu.splines.new("POLY"); s.points.add(len(pts) - 1); s.use_cyclic_u = True
        for p, (x, y) in zip(s.points, pts): p.co = (x, y, 0, 1)
    o = link(bpy.data.objects.new(name, cu), col); o.location = (at[0], at[1], z - thick / 2); cu.materials.append(mat)
    return o

def ring(r, n=128, a0=0.0): return [(r * math.cos(a0 + TAU * i / n), r * math.sin(a0 + TAU * i / n)) for i in range(n)]

def windows(count, r0, r1, spoke):
    """The openings between spokes."""
    loops = []
    for k in range(count):
        a, b = TAU * k / count, TAU * (k + 1) / count
        def arc(r, rev):
            d = math.asin(min(0.99, spoke / 2 / r)); t = np.linspace(a + d, b - d, 24)
            return [(r * math.cos(x), r * math.sin(x)) for x in (t[::-1] if rev else t)]
        loops.append(arc(r1, False) + arc(r0, True))
    return loops

def teeth(n, r, m):
    pts = []
    for k in range(n):
        for f, d in ((-0.5, -1.15), (-0.31, -1.15), (-0.24, 0.0), (-0.13, 0.75), (0.0, 0.95), (0.13, 0.75), (0.24, 0.0), (0.31, -1.15)):
            a = TAU * (k + f) / n; q = r + d * m
            pts.append((q * math.cos(a), q * math.sin(a)))
    return pts

def blob(caps, k=0.07, hole=None, step=0.008):
    """Outline of capsules (x0, y0, r0, x1, y1, r1) melted together: marching squares, longest contour."""
    g = np.arange(-1.7, 1.7, step); X, Y = np.meshgrid(g, g); d = None
    for x0, y0, r0, x1, y1, r1 in caps:
        bx, by = x1 - x0, y1 - y0; l2 = max(bx * bx + by * by, 1e-9)
        t = np.clip(((X - x0) * bx + (Y - y0) * by) / l2, 0, 1)
        q = np.hypot(X - x0 - bx * t, Y - y0 - by * t) - (r0 + (r1 - r0) * t)
        if d is None: d = q
        else:
            h = np.clip(0.5 + 0.5 * (d - q) / k, 0, 1); d = d * (1 - h) + q * h - k * h * (1 - h)
    if hole is not None: d = np.maximum(d, np.hypot(X, Y) - hole)
    ins = d < 0; seg = {}
    def cut(i, j, a, b):
        t = d[i[0], j[0]] / (d[i[0], j[0]] - d[i[1], j[1]])
        return (float(g[j[0]] + (g[j[1]] - g[j[0]]) * t), float(g[i[0]] + (g[i[1]] - g[i[0]]) * t))
    I, J = np.nonzero(ins[:-1, :-1] ^ ins[:-1, 1:] | ins[:-1, 1:] ^ ins[1:, 1:] | ins[1:, 1:] ^ ins[1:, :-1])
    adj, pos = {}, {}
    for i, j in zip(I.tolist(), J.tolist()):
        c = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]; hits = []
        for a in range(4):
            p, q = c[a], c[(a + 1) % 4]
            if ins[p] != ins[q]:
                key = (min(p, q), max(p, q)); pos[key] = cut((key[0][0], key[1][0]), (key[0][1], key[1][1]), 0, 0); hits.append(key)
        for a in range(0, len(hits) - 1, 2):
            adj.setdefault(hits[a], []).append(hits[a + 1]); adj.setdefault(hits[a + 1], []).append(hits[a])
    best, left = [], set(adj)
    while left:
        s = left.pop(); path = [s]; cur = s
        while True:
            nx = [n for n in adj[cur] if n in left]
            if not nx: break
            cur = nx[0]; left.discard(cur); path.append(cur)
        if len(path) > len(best): best = path
    return [pos[k] for k in best]

def lathe(name, profile, mat, col, n=256):
    """Spin an (r, z) profile round the axis."""
    vs = [(r * math.cos(TAU * i / n), r * math.sin(TAU * i / n), z) for i in range(n) for r, z in profile]
    m = len(profile)
    fs = [(i * m + j, ((i + 1) % n) * m + j, ((i + 1) % n) * m + j + 1, i * m + j + 1) for i in range(n) for j in range(m - 1)]
    me = bpy.data.meshes.new(name); me.from_pydata(vs, [], fs); me.materials.append(mat)
    for p in me.polygons: p.use_smooth = True
    o = link(bpy.data.objects.new(name, me), col)
    b = o.modifiers.new("Bevel", "BEVEL"); b.width = 0.008; b.segments = 3; b.limit_method = "ANGLE"; b.angle_limit = 0.5
    o.modifiers.new("Normals", "WEIGHTED_NORMAL")
    return o

# ── materials ─────────────────────────────────────────────────────────────
def bumped(m, build, strength, distance=0.01):
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]; bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = strength; bp.inputs["Distance"].default_value = distance
    nt.links.new(build(nt.nodes, nt.links), bp.inputs["Height"]); nt.links.new(bp.outputs[0], b.inputs["Normal"]); return m

def math_node(nodes, links, op, a, b=None):
    n = nodes.new("ShaderNodeMath"); n.operation = op
    for i, v in enumerate((a, b)):
        if v is None: continue
        if isinstance(v, (int, float)): n.inputs[i].default_value = v
        else: links.new(v, n.inputs[i])
    return n.outputs[0]

def position(nodes, links, angle=0.0):
    g = nodes.new("ShaderNodeNewGeometry"); r = nodes.new("ShaderNodeVectorRotate"); r.rotation_type = "Z_AXIS"; r.inputs["Angle"].default_value = angle
    links.new(g.outputs["Position"], r.inputs["Vector"]); s = nodes.new("ShaderNodeSeparateXYZ"); links.new(r.outputs[0], s.inputs[0]); return s.outputs

def stripes(width, angle):
    """Geneva stripes: each band is a shallow scoop, so light rolls across it."""
    def build(nodes, links):
        x, y, _ = position(nodes, links, angle)
        f = math_node(nodes, links, "FRACT", math_node(nodes, links, "DIVIDE", x, width))
        return math_node(nodes, links, "POWER", f, 1.6)
    return build

def pearls(size, res=3072):
    """Perlage: rows of small polished spots, each one laid over the last, so they fan the light."""
    h = np.zeros((res, res), np.float32); scale = res / 2.0; rad = size * 0.78; px = int(rad * scale) + 2
    yy, xx = np.mgrid[-px:px + 1, -px:px + 1] / scale; rr = np.hypot(xx, yy); spot = 0.5 + 0.5 * np.sin(rr / rad * 38) * 0.55 - 0.25 * rr / rad; inside = rr < rad
    n = int(1 / size) + 2
    for j in range(-n, n + 1):
        for i in range(-n, n + 1):
            cx = (i + 0.5 * (j % 2)) * size; cy = j * size * 0.87; c, q = int((cx + 1) * scale), int((cy + 1) * scale)
            y0, y1, x0, x1 = max(0, q - px), min(res, q + px + 1), max(0, c - px), min(res, c + px + 1)
            if y0 >= y1 or x0 >= x1: continue
            sy, sx = slice(y0 - q + px, y1 - q + px), slice(x0 - c + px, x1 - c + px); w = inside[sy, sx]
            h[y0:y1, x0:x1][w] = spot[sy, sx][w]
    im = bpy.data.images.new("Perlage", res, res, float_buffer=True, is_data=True); im.pixels.foreach_set(np.repeat(h[:, :, None], 4, 2).astype(np.float32).ravel()); im.update()
    def build(nodes, links):
        g = nodes.new("ShaderNodeNewGeometry"); m = nodes.new("ShaderNodeMapping"); m.inputs["Location"].default_value = (0.5, 0.5, 0); m.inputs["Scale"].default_value = (0.5, 0.5, 1)
        t = nodes.new("ShaderNodeTexImage"); t.image = im; t.interpolation = "Cubic"; links.new(g.outputs["Position"], m.inputs["Vector"]); links.new(m.outputs[0], t.inputs[0]); return t.outputs[0]
    return build

def sunray(n=90.0):
    """Fine brushing that radiates from the part's own centre, so it flashes as the part turns."""
    def build(nodes, links):
        tc = nodes.new("ShaderNodeTexCoord"); sp = nodes.new("ShaderNodeSeparateXYZ"); links.new(tc.outputs["Object"], sp.inputs[0])
        a = math_node(nodes, links, "ARCTAN2", sp.outputs[1], sp.outputs[0]); cb = nodes.new("ShaderNodeCombineXYZ")
        links.new(math_node(nodes, links, "MULTIPLY", math_node(nodes, links, "COSINE", a), n), cb.inputs[0]); links.new(math_node(nodes, links, "MULTIPLY", math_node(nodes, links, "SINE", a), n), cb.inputs[1])
        t = nodes.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value = 1.0; t.inputs["Detail"].default_value = 5; links.new(cb.outputs[0], t.inputs["Vector"]); return t.outputs[0]
    return build

def grain(scale, detail=6):
    def build(nodes, links):
        g = nodes.new("ShaderNodeNewGeometry"); n = nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = detail
        links.new(g.outputs["Position"], n.inputs["Vector"]); return n.outputs[0]
    return build

steel = principled("Steel", (0.62, 0.62, 0.63), 0.13, 1.0)
brushed = bumped(principled("Brushed", (0.5, 0.5, 0.51), 0.3, 1.0), grain(260), 0.02)
rhodium = bumped(principled("Bridge", (0.60, 0.58, 0.56), 0.24, 1.0), stripes(0.105, 0.62), 0.75, 0.018)
mainplate = bumped(principled("Mainplate", (0.17, 0.155, 0.145), 0.30, 1.0), pearls(0.062), 0.30, 0.004)
gold = bumped(principled("Gold", srgb("#e9ab52"), 0.24, 1.0), sunray(), 0.5, 0.012)
rose = bumped(principled("Rose", srgb("#e08a62"), 0.24, 1.0), sunray(), 0.5, 0.012)
baton = principled("Baton", (0.30, 0.30, 0.31), 0.16, 1.0)
blued = principled("Blued", srgb("#1b3f9c"), 0.18, 1.0)
ruby = principled("Ruby", srgb("#c4002c"), 0.04, 0.0, 1.0, **{"Transmission Weight": 0.35, "IOR": 1.76, "Emission Color": (*srgb("#c4002c"), 1), "Emission Strength": 0.16})
brushray = bumped(principled("Sunray", (0.6, 0.6, 0.61), 0.24, 1.0), sunray(), 0.5, 0.012)
dark = principled("Hole", (0.01, 0.01, 0.012), 0.4, 0.4)
enamel = principled("Enamel", srgb("#dcdcda"), 0.36, 0.0, 0.5)
ink = principled("Ink", (0.012, 0.012, 0.014), 0.5)
leather = bumped(principled("Leather", (0.006, 0.006, 0.0065), 0.6, **{"Specular IOR Level": 0.22}), grain(70, 5), 0.32, 0.01)
thread = principled("Thread", (0.05, 0.05, 0.052), 0.8)
lume = principled("Lume", srgb("#f6f5f0"), 0.6)
red = principled("Seconds", srgb("#d4143c"), 0.35, 0.0, 0.6)

case, dial, works, hands = (collection(n) for n in ("Case", "Dial", "Works", "Hands"))

# ── the case, lugs, crown and strap ───────────────────────────────────────
lathe("Bezel", [(1.0, -0.36), (1.0, -0.02), (1.012, 0.06), (1.05, 0.15), (1.10, 0.185), (1.155, 0.175), (1.20, 0.10), (1.205, 0.07)], steel, case)
lathe("Middle", [(1.19, 0.085), (1.265, 0.075), (1.29, 0.04), (1.295, -0.34)], brushed, case)
for sx in (-1, 1):
    for sy in (-1, 1):
        t = np.linspace(0, 1, 40); y = 0.80 + 0.56 * t; half = 0.135 - 0.050 * t ** 1.6; mid = 0.800 - 0.045 * t ** 2
        tip = [(mid[-1] + half[-1] * math.cos(q), y[-1] + half[-1] * 0.8 * math.sin(q)) for q in np.linspace(0, math.pi, 20)[1:-1]]
        arm = [(sx * a, sy * b) for a, b in [*zip(mid + half, y), *tip, *zip((mid - half)[::-1], y[::-1])]]
        plate("Lug", [arm], 0.0, 0.32, 0.045, steel, case)
crown = [(1.0, 0)]
for i in range(2):
    pass
me = bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=0.13, depth=0.15, location=(1.375, 0, -0.13), rotation=(0, math.pi / 2, 0))
c = bpy.context.object; c.data.materials.append(steel)
for col in list(c.users_collection): col.objects.unlink(c)
case.objects.link(c)
b = c.modifiers.new("Bevel", "BEVEL"); b.width = 0.02; b.segments = 3
for i in range(26):
    a = TAU * i / 26
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.011, depth=0.125, location=(1.375, 0.13 * math.cos(a), -0.13 + 0.13 * math.sin(a)), rotation=(0, math.pi / 2, 0))
    k = bpy.context.object; k.data.materials.append(steel)
    for col in list(k.users_collection): col.objects.unlink(k)
    case.objects.link(k)

def strap(sy):
    nx, ny = 40, 160; vs, fs = [], []
    y0, y1 = 1.24, 3.6
    for j in range(ny + 1):
        t = j / ny; half = 0.662 - 0.10 * min(1, max(0, t - 0.12) * 1.2)
        for i in range(nx + 1):
            u = i / nx * 2 - 1; edge = math.sqrt(1.23 ** 2 - (u * half) ** 2); y = edge + (y1 - edge) * t; pad = (1 - abs(u) ** 5) * 0.09 * (0.55 + 0.45 * math.exp(-t * 3.0))
            vs.append((u * half, sy * y, -0.20 + pad - 0.10 * t * t))
    for j in range(ny):
        for i in range(nx):
            a = j * (nx + 1) + i; q = (a, a + 1, a + nx + 2, a + nx + 1); fs.append(q if sy > 0 else q[::-1])
    me = bpy.data.meshes.new("Strap"); me.from_pydata(vs, [], fs); me.materials.append(leather)
    for p in me.polygons: p.use_smooth = True
    link(bpy.data.objects.new("Strap", me), case)
    n = 44
    for side in (-1, 1):
        for j in range(n):
            t = (j + 0.6) / n; y = y0 + (y1 - y0) * t; half = 0.662 - 0.10 * min(1, max(0, t - 0.12) * 1.2)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=1, location=(side * (half - 0.075), sy * y, -0.20 + 0.075 * (0.55 + 0.45 * math.exp(-t * 3)) - 0.10 * t * t))
            s = bpy.context.object; s.scale = (0.0075, 0.019, 0.006); s.data.materials.append(thread)
            for col in list(s.users_collection): col.objects.unlink(s)
            case.objects.link(s)
strap(1); strap(-1)

# ── the dial ──────────────────────────────────────────────────────────────
plate("Dial", [ring(0.999, 256)], 0.0, 0.03, 0.003, enamel, dial)
for i in range(60):
    a = TAU * i / 60; five = i % 5 == 0; r0, r1, w = (0.915, 0.965, 0.0055) if five else (0.935, 0.965, 0.003)
    ca, sa = math.cos(a), math.sin(a)
    q = [(r0, -w), (r1, -w), (r1, w), (r0, w)]
    plate("Tick", [[(x * ca - y * sa, x * sa + y * ca) for x, y in q]], 0.0025, 0.004, 0.0005, ink, dial)
for h in range(12):
    a = math.pi / 2 - TAU * h / 12; ca, sa = math.cos(a), math.sin(a)
    for off in ((-0.032, 0.032) if h == 0 else (0.0,)):
        # A baton with a ridge down its middle, so one side is always lit.
        L0, L1, w, top = 0.70, 0.875, 0.018, 0.034
        local = [(L0, off - w, 0), (L1, off - w, 0), (L1, off + w, 0), (L0, off + w, 0), (L0, off - w, top * 0.5), (L1, off - w, top * 0.5), (L1, off + w, top * 0.5), (L0, off + w, top * 0.5), (L0 + w * 0.8, off, top), (L1 - w * 0.8, off, top)]
        me = bpy.data.meshes.new("Index"); me.from_pydata([(x * ca - y * sa, x * sa + y * ca, z) for x, y, z in local], [], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 9, 8), (6, 7, 8, 9), (5, 6, 9), (7, 4, 8)])
        me.materials.append(baton); link(bpy.data.objects.new("Index", me), dial)
FONT = bpy.data.fonts.load(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "node_modules", "geist", "dist", "fonts", "geist-sans", "Geist-Medium.ttf"))
def words(text, size, y, spacing=1.0):
    cu = bpy.data.curves.new("Words", "FONT"); cu.body = text; cu.size = size; cu.align_x = "CENTER"; cu.space_character = spacing; cu.extrude = 0.0006; cu.font = FONT
    cu.materials.append(ink); o = link(bpy.data.objects.new("Words", cu), dial); o.location = (0, y, 0.002)
words("Outcraft", 0.105, 0.40)
words("mechanical", 0.052, -0.47, 1.08)

# ── the movement ──────────────────────────────────────────────────────────
FRAMES, FPS, BEATS, STEP = 120, 30, 16, 12           # one loop; every wheel advances 12 teeth, which is exactly one spoke
M = 0.0084
plate("Mainplate", [ring(1.0, 256)], -0.24, 0.05, 0.002, mainplate, works)
lathe("Rim", [(0.965, -0.24), (0.965, -0.15), (1.0, -0.145)], steel, works)

def wheel(name, n, at, z, mat, rim=0.028, spoke=0.034, hub=0.055, phase=0.0, windows_n=None):
    r = n * M / 2; k = windows_n or n // 12
    o = plate(name, [teeth(n, r, M)] + windows(k, hub, r - M * 1.2 - rim, spoke), z, 0.022, 0.0025, mat, works, at)
    plate(name + "Hub", [ring(0.028, 48)], z + 0.03, 0.06, 0.004, steel, works, at)
    o["n"], o["phase"] = n, phase
    return o
def meshes(a, b):
    """Phase for wheel b so that its teeth fall between those of wheel a, for any rotation of a."""
    phi = math.atan2(b.location.y - a.location.y, b.location.x - a.location.x)
    return lambda ta: phi + math.pi + (phi - ta) * a["n"] / b["n"] + math.pi / b["n"]
def beside(o, n, deg):
    d = (o["n"] + n) * M / 2; return (o.location.x + d * math.cos(math.radians(deg)), o.location.y + d * math.sin(math.radians(deg)))

B = wheel("Barrel", 96, (-0.36, 0.42), -0.125, gold, rim=0.05, spoke=0.05, hub=0.20)
C = wheel("Centre", 72, beside(B, 72, -35), -0.125, gold)
D = wheel("Third", 60, beside(C, 60, 60), -0.125, rose)
F = wheel("Small", 48, beside(B, 48, -112), -0.125, rose)
toC, toD, toF = meshes(B, C), meshes(C, D), meshes(B, F)

ratchet = plate("Ratchet", [teeth(36, 0.165, 0.011)], -0.06, 0.03, 0.004, brushray, works, B.location[:2])
E_AT, BAL_AT, FORK_AT = (0.665, -0.235), (-0.10, -0.515), (0.335, -0.375)
def escape_teeth(n, r):
    pts = []
    for k in range(n):
        for f, q in ((0.0, r), (0.10, r * 0.985), (0.42, r * 0.80), (0.86, r * 0.78)): pts.append((q * math.cos(TAU * (k + f) / n), q * math.sin(TAU * (k + f) / n)))
    return pts
escape = plate("Escape", [escape_teeth(20, 0.175)] + windows(5, 0.04, 0.115, 0.02), -0.15, 0.018, 0.002, steel, works, E_AT)
plate("EscapeHub", [ring(0.022, 32)], -0.12, 0.06, 0.003, steel, works, E_AT)
fa = math.atan2(E_AT[1] - FORK_AT[1], E_AT[0] - FORK_AT[0])
def along(d, s): return (d * math.cos(fa) - s * math.sin(fa), d * math.sin(fa) + s * math.cos(fa))
fork = plate("Fork", [blob([(*along(-0.17, 0), 0.012, *along(0.08, 0), 0.020), (*along(0.08, 0), 0.02, *along(0.17, 0.10), 0.014), (*along(0.08, 0), 0.02, *along(0.17, -0.10), 0.014)], 0.03, step=0.004)], -0.13, 0.022, 0.003, steel, works, FORK_AT)
for s in (0.10, -0.10):
    p = along(0.175, s); j = plate("Pallet", [ring(0.013, 20)], -0.125, 0.03, 0.002, ruby, works, p); j.parent = fork; j.location = (p[0], p[1], 0.0)

BR = 0.37
balance = plate("Balance", [ring(BR, 160)] + windows(3, 0.05, BR - 0.045, 0.036), -0.035, 0.04, 0.006, gold, works, BAL_AT)
for i in range(12):
    a = TAU * i / 12 + 0.26; s = plate("Weight", [ring(0.017, 24)], 0, 0.052, 0.004, gold if i % 2 else blued, works, ((BR - 0.022) * math.cos(a), (BR - 0.022) * math.sin(a))); s.parent = balance; s.location.z = 0.004
spring = bpy.data.curves.new("Hairspring", "CURVE"); spring.dimensions = "3D"; spring.bevel_depth = 0.0028; spring.bevel_resolution = 2
S_N, S_TURNS = 520, 9
sp = spring.splines.new("POLY"); sp.points.add(S_N - 1); spring.materials.append(blued)
so = link(bpy.data.objects.new("Hairspring", spring), works); so.location = (*BAL_AT, -0.012)
def wind(angle):
    """The outer end stays pinned while the inner end turns with the balance, so the coils breathe."""
    for i, p in enumerate(sp.points):
        t = i / (S_N - 1); r = 0.045 + 0.205 * t; a = TAU * S_TURNS * t + angle * (1 - t) ** 1.2
        p.co = (r * math.cos(a), r * math.sin(a), 0, 1)

def jewel(x, y, z, r=0.034, chaton=True):
    if chaton: plate("Chaton", [ring(r * 1.55, 64), ring(r * 0.98, 64)], z + 0.004, 0.02, 0.004, gold, works, (x, y))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1, location=(x, y, z - 0.004)); o = bpy.context.object
    o.scale = (r, r, 0.012); o.data.materials.append(ruby)
    for p in o.data.polygons: p.use_smooth = True
    for col in list(o.users_collection): col.objects.unlink(o)
    works.objects.link(o)
    plate("Pivot", [ring(r * 0.26, 24)], z + 0.012, 0.012, 0.002, steel, works, (x, y))
def screw(x, y, z, r=0.036, seed=0.0):
    plate("Sink", [ring(r * 1.22, 48)], z + 0.0012, 0.004, 0.0005, dark, works, (x, y))
    ca, sa = math.cos(seed), math.sin(seed); w = r * 0.13
    slot = [(x0 * ca - y0 * sa, x0 * sa + y0 * ca) for x0, y0 in ((-r * 0.9, -w), (r * 0.9, -w), (r * 0.9, w), (-r * 0.9, w))]
    plate("Screw", [ring(r, 48), slot], z + 0.010, 0.012, 0.0035, blued, works, (x, y))
    plate("Slot", [ring(r * 0.95, 32)], z + 0.002, 0.004, 0.0005, dark, works, (x, y))

def bridge(name, caps, z, thick=0.05, k=0.09): return plate(name, [blob(caps, k, 0.955)], z, thick, 0.011, rhodium, works)
c, d, f = C.location, D.location, F.location
bridge("TrainBridge", [(c.x, c.y, 0.085, d.x, d.y, 0.085), (d.x, d.y, 0.085, 0.86, 0.30, 0.13)], -0.055)
jewel(c.x, c.y, -0.055, 0.036); jewel(d.x, d.y, -0.055, 0.032); screw(0.79, 0.33, -0.055, 0.04, 0.5)
bridge("BarrelBridge", [(-0.62, 0.80, 0.11, 0.06, 0.95, 0.12), (0.06, 0.95, 0.12, 0.13, 0.80, 0.07)], -0.055)
screw(-0.50, 0.785, -0.055, 0.036, 1.1); screw(0.07, 0.86, -0.055, 0.036, 0.2)
bridge("LeftBridge", [(-0.92, 0.02, 0.17, f.x, f.y, 0.08), (-0.92, 0.02, 0.17, -0.80, -0.42, 0.16)], -0.055)
jewel(f.x, f.y, -0.055, 0.030); screw(-0.84, 0.05, -0.055, 0.04, 2.0); screw(-0.80, -0.38, -0.055, 0.04, 0.9)
bridge("EscapeBridge", [(E_AT[0], E_AT[1], 0.055, 0.93, -0.17, 0.09)], -0.075, 0.04)
jewel(*E_AT, -0.075, 0.024); screw(0.865, -0.185, -0.075, 0.03, 1.4)
bridge("ForkBridge", [(FORK_AT[0], FORK_AT[1], 0.045, 0.56, -0.74, 0.12)], -0.085, 0.04)
jewel(*FORK_AT, -0.085, 0.020); screw(0.535, -0.70, -0.085, 0.034, 0.3)
bridge("BalanceCock", [(*BAL_AT, 0.07, -0.42, -0.82, 0.12), (-0.42, -0.82, 0.12, -0.30, -0.92, 0.10)], 0.028, 0.045)
jewel(*BAL_AT, 0.028, 0.040); screw(-0.42, -0.79, 0.028, 0.036, 2.4)
jewel(-0.36, 0.42, -0.052, 0.040, True)
for i in range(3):
    a = 0.5 + TAU * i / 3; screw(-0.36 + 0.105 * math.cos(a), 0.42 + 0.105 * math.sin(a), -0.058, 0.019, a)
random.seed(4)
for x, y in ((0.30, 0.86), (-0.02, 0.22), (0.72, 0.62), (0.40, -0.10), (0.16, -0.90)): jewel(x, y, -0.236, 0.022, True)

def beat(t):
    """Progress in beats: each one snaps forward, then rests."""
    k = math.floor(t); f = min(1.0, (t - k) / 0.42); return k + 1 - (1 - f) ** 3
def pose(frame):
    u = (frame % FRAMES) / FRAMES + math.floor(frame / FRAMES); t = u * BEATS; q = beat(t) / BEATS
    tb = q * STEP * TAU / 96; tc = toC(tb)
    B.rotation_euler.z = tb; C.rotation_euler.z = tc; D.rotation_euler.z = toD(tc); F.rotation_euler.z = toF(tb); ratchet.rotation_euler.z = tb
    escape.rotation_euler.z = -q * 8 * TAU / 20
    fork.rotation_euler.z = 0.11 * math.tanh(4.0 * math.cos(math.pi * t))
    swing = math.radians(125) * math.sin(math.pi * t + 0.35)
    balance.rotation_euler.z = swing; return swing
moving = (B, C, D, F, ratchet, escape, fork, balance)
for fr in range(-1, FRAMES + 2):
    pose(fr)
    for o in moving: o.keyframe_insert("rotation_euler", index=2, frame=fr)
for o in moving:
    act = o.animation_data.action
    curves = act.fcurves if hasattr(act, "fcurves") else [fc for l in act.layers for s in l.strips for b in s.channelbags for fc in b.fcurves]
    for fc in curves:
        for kp in fc.keyframe_points: kp.interpolation = "LINEAR"

# ── the hands (drawn pointing at 12) ──────────────────────────────────────
def hand(name, length, w0, w1, tail, z, mat, fill=None):
    objs = [plate(name, [[(-w0, -tail), (w0, -tail), (w1, length * 0.985), (0, length), (-w1, length * 0.985)]], z, 0.022, 0.005, mat, hands)]
    if fill: objs.append(plate(name + "Fill", [[(-w0 * 0.42, length * 0.34), (w0 * 0.42, length * 0.34), (w1 * 0.42, length * 0.93), (-w1 * 0.42, length * 0.93)]], z + 0.002, 0.004, 0.0006, fill, hands))
    objs.append(plate(name + "Boss", [ring(w0 * 1.9 if fill else 0.030, 64)], z + 0.002, 0.024, 0.005, mat, hands)); return objs
blackened = principled("Blackened", (0.02, 0.02, 0.022), 0.22, 1.0)
HANDS = {"hour": hand("Hour", 0.56, 0.036, 0.027, 0.10, 0.07, blackened, lume), "minute": hand("Minute", 0.86, 0.029, 0.020, 0.12, 0.10, blackened, lume), "second": hand("Second", 0.93, 0.0085, 0.0045, 0.26, 0.13, red)}

# ── light and camera ──────────────────────────────────────────────────────
world("studio", 0.55, 0.9)
area("Key", (-3.4, 3.6, 5.2), (math.radians(-36), math.radians(-32), 0), 4.6, 420)
area("Strip", (3.8, 0.6, 3.2), (0, math.radians(52), 0), 1.6, 150)
area("Low", (0.4, -4.4, 3.4), (math.radians(54), 0, 0), 2.4, 120)
# Flat polished faces look straight back up, so a big soft panel hangs above the camera: bright on one side, falling to grey.
panel = bpy.data.materials.new("Panel"); panel.use_nodes = True; pn = panel.node_tree; pn.nodes.clear()
gx, gy, _ = position(pn.nodes, pn.links, 0.7)
ramp = pn.nodes.new("ShaderNodeMapRange"); ramp.inputs[1].default_value = -7; ramp.inputs[2].default_value = 7; ramp.inputs[3].default_value = 0.07; ramp.inputs[4].default_value = 1.0; ramp.interpolation_type = "SMOOTHSTEP"
pn.links.new(gx, ramp.inputs[0]); em = pn.nodes.new("ShaderNodeEmission"); pn.links.new(ramp.outputs[0], em.inputs["Strength"]); po = pn.nodes.new("ShaderNodeOutputMaterial"); pn.links.new(em.outputs[0], po.inputs[0])
pm = bpy.data.meshes.new("Panel"); pm.from_pydata([(-14, -14, 27), (14, -14, 27), (14, 14, 27), (-14, 14, 27)], [], [(0, 3, 2, 1)]); pm.materials.append(panel); link(bpy.data.objects.new("Panel", pm))
cam = bpy.data.cameras.new("Cam"); co = link(bpy.data.objects.new("Cam", cam)); sc.camera = co
DIST = 26.0
co.location = (0, 0, DIST); cam.sensor_fit = "VERTICAL"; cam.sensor_height = 24; cam.lens = 24 * DIST / VIEW_H; cam.clip_end = 100
sc.view_settings.view_transform = "Standard"; sc.view_settings.look = "None"; sc.view_settings.exposure = -0.12

def show(**vis):
    for n, c in (("case", case), ("dial", dial), ("works", works), ("hands", hands)): c.hide_render = not vis.get(n, False)

wind(pose(0)); sc.frame_set(0)
if "top" in wants: show(case=True, dial=True); render(os.path.join(out, "top.webp"), quality=88)
if "hidden" in wants: show(case=True, works=True); render(os.path.join(out, "hidden.webp"), quality=86)
if "hands" in wants:
    show(hands=True)
    side = round(2.1 * PX / 2) * 2; sc.render.resolution_x, sc.render.resolution_y = round(side * 0.16), side
    cam.lens = 24 * DIST / 2.1
    for name, objs in HANDS.items():
        for n, os_ in HANDS.items():
            for o in os_: o.hide_render = n != name
        render(os.path.join(out, name + ".webp"), quality=92)
if "frames" in wants:
    show(case=True, works=True)
    side = 480 if preview else 1080; sc.render.resolution_x = sc.render.resolution_y = side
    cam.lens = 24 * DIST / 2.08                    # the crop: 2.08 dial radii, centred
    sc.cycles.samples = 24 if preview else 40; sc.render.use_persistent_data = True; sc.render.use_motion_blur = True; sc.render.motion_blur_shutter = 0.5
    sc.render.film_transparent = False; sc.render.image_settings.color_mode = "RGB"
    for f in only or range(FRAMES):
        path = os.path.join(out, "frames", f"{f:03d}.png")
        if os.path.exists(path) and not only: continue
        sc.frame_set(f); wind(math.radians(125) * math.sin(math.pi * f / FRAMES * BEATS + 0.35)); render(path, "PNG")
