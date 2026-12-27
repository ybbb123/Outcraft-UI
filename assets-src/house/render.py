"""
A timber house on a winter evening, twice: once as the eye sees it, once as true surface temperature.
  wide.webp / tall.webp            the picture, for landscape and upright screens
  wide-heat.webp / tall-heat.webp  the same frame as temperature: black is -20 C, white is +40 C
Usage: blender -b -P assets-src/house/render.py -- <outdir> [preview] [wide] [tall] [heat-only] [light-only]
Everything is procedural and ours. Units are metres; the house stands at the origin with its front facing -Y.
What leaks: the loft (snow has melted off the roof there, and icicles hang below it), the front door,
one old single-glazed window, a radiator on an outside wall. The cat does not leak.
"""
import bpy, math, os, random, sys
import numpy as np
from mathutils import Matrix, Vector
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "_lib"))
from common import reset, principled, srgb, render, emission_override

out, *flags = sys.argv[sys.argv.index("--") + 1:]
preview = "preview" in flags
views = [v for v in ("wide", "tall") if v in flags] or ["wide", "tall"]
os.makedirs(out, exist_ok=True)
sc = reset(1600, 900, samples=48 if preview else 256)
sc.render.film_transparent = False
rnd = random.Random(7)
COLD, HOT = -20.0, 40.0
TURN = Matrix.Rotation(math.radians(-27), 4, "Z")   # the house turns so its right end shows

L, D, EAVE, PITCH = 10.0, 7.0, 3.5, math.radians(43)   # length, depth, eaves height, roof pitch
RIDGE = EAVE + D / 2 * math.tan(PITCH)
OVER = 0.42                                              # roof overhang

def smooth(a, b, x):
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def bump(x, y, cx, cy, rx, ry): return np.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2))

def noise(x, y, scale, seed=0, octaves=4):
    """Smooth value noise, about -1..1."""
    r = np.random.RandomState(seed); g = r.rand(256, 256) * 2 - 1; t, a = 0, 1
    x, y = np.asarray(x, float) / scale, np.asarray(y, float) / scale
    for _ in range(octaves):
        i, j = np.floor(x).astype(int), np.floor(y).astype(int); u, v = x - i, y - j; u, v = u * u * (3 - 2 * u), v * v * (3 - 2 * v)
        G = lambda p, q: g[p & 255, q & 255]
        t = t + a * ((G(i, j) * (1 - u) + G(i + 1, j) * u) * (1 - v) + (G(i, j + 1) * (1 - u) + G(i + 1, j + 1) * u) * v)
        x, y, a = x * 2 + 17.3, y * 2 + 9.1, a * 0.5
    return t / 1.7

# ── objects that know their temperature ───────────────────────────────────
def mesh(name, verts, faces, mat, temp, turn=True, smooth_shade=True):
    verts = np.asarray(verts, float)
    me = bpy.data.meshes.new(name); me.from_pydata(verts.tolist(), [], [list(map(int, f)) for f in faces]); me.update()
    t = temp(verts[:, 0], verts[:, 1], verts[:, 2]) if callable(temp) else temp
    a = me.attributes.new("temp", "FLOAT", "POINT")
    a.data.foreach_set("value", ((np.broadcast_to(t, len(verts)) - COLD) / (HOT - COLD)).astype(np.float32))
    me.polygons.foreach_set("use_smooth", [smooth_shade] * len(me.polygons))
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); me.materials.append(mat)
    if turn: o.matrix_world = TURN
    return o

def grid_faces(nx, ny, keep=None):
    i, j = np.meshgrid(np.arange(nx - 1), np.arange(ny - 1)); i, j = i.ravel(), j.ravel()
    if keep is not None: k = keep.reshape(ny - 1, nx - 1).ravel(); i, j = i[k], j[k]
    a = j * nx + i; return np.stack([a, a + 1, a + nx + 1, a + nx], 1)

def box(name, lo, hi, mat, temp, bevel=0.012, turn=True, step=0.25):
    """A box with enough vertices to carry a temperature."""
    vs, fs = [], []
    for ax in range(3):
        u, v = [k for k in range(3) if k != ax]
        nu, nv = (max(2, int((hi[k] - lo[k]) / step) + 2) for k in (u, v))
        for side in (0, 1):
            U, V = np.meshgrid(np.linspace(lo[u], hi[u], nu), np.linspace(lo[v], hi[v], nv)); p = np.zeros((nu * nv, 3)); p[:, u], p[:, v], p[:, ax] = U.ravel(), V.ravel(), (lo, hi)[side][ax]
            base = sum(len(x) for x in vs); f = grid_faces(nu, nv) + base
            if (side == 1) == (ax == 1): f = f[:, ::-1]
            vs.append(p); fs += f.tolist()
    o = mesh(name, np.concatenate(vs), fs, mat, temp, turn, False)
    w = o.modifiers.new("w", "WELD"); w.merge_threshold = 1e-4
    if bevel: b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 2; b.limit_method = "ANGLE"
    return o

# ── materials ─────────────────────────────────────────────────────────────
def textured(name, a, b, scale, rough, bump_strength=0.2, stretch=(1, 1, 1), detail=8, dist=0.02, **kw):
    m = principled(name, srgb(a), rough=rough, **kw); nt = m.node_tree; p = nt.nodes["Principled BSDF"]
    tc = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value = stretch
    n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = scale; n.inputs["Detail"].default_value = detail
    r = nt.nodes.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].position, r.color_ramp.elements[1].position = 0.32, 0.68
    r.color_ramp.elements[0].color = (*srgb(a), 1); r.color_ramp.elements[1].color = (*srgb(b), 1)
    bp = nt.nodes.new("ShaderNodeBump"); bp.inputs["Strength"].default_value = bump_strength; bp.inputs["Distance"].default_value = dist
    nt.links.new(tc.outputs["Object"], mp.inputs[0]); nt.links.new(mp.outputs[0], n.inputs["Vector"]); nt.links.new(n.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], p.inputs["Base Color"])
    nt.links.new(n.outputs[0], bp.inputs["Height"]); nt.links.new(bp.outputs[0], p.inputs["Normal"]); return m

def glow(name, colour, strength):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; nt.nodes.clear()
    o, e = nt.nodes.new("ShaderNodeOutputMaterial"), nt.nodes.new("ShaderNodeEmission"); e.inputs[0].default_value = (*colour, 1); e.inputs[1].default_value = strength; nt.links.new(e.outputs[0], o.inputs[0]); return m

red = textured("red boards", "#7e2218", "#97301f", 3, 0.85, 0.35, (9, 9, 0.7))
white = textured("white paint", "#e4e2da", "#f1efe8", 5, 0.6, 0.12, (6, 6, 1))
stone = textured("stone", "#5a5a5c", "#85827d", 5, 0.9, 0.8, dist=0.05)
tiles = textured("tiles", "#6a3526", "#9a5438", 7, 0.42, 0.3)
brick = textured("brick", "#5d3226", "#7c4735", 9, 0.9, 0.6, dist=0.03)
timber = textured("timber", "#3a2c22", "#6b5442", 4, 0.9, 0.5, (8, 8, 1))
logend = textured("log ends", "#8a6a48", "#c39d6f", 14, 0.85, 0.3)
green = textured("door", "#20352f", "#29443c", 3, 0.45, 0.1, (8, 8, 1))
snow = textured("snow", "#e9eef6", "#f7f9fd", 26, 0.62, 0.22, detail=12, dist=0.012, **{"Subsurface Weight": 0.35, "Subsurface Scale": 0.05})
ice = principled("ice", (0.86, 0.94, 1), rough=0.08, **{"Transmission Weight": 0.85, "IOR": 1.31})
glass = bpy.data.materials.new("glass"); glass.use_nodes = True
_n = glass.node_tree; _n.nodes.clear(); _o, _m, _t, _g, _f = (_n.nodes.new("ShaderNode" + k) for k in ("OutputMaterial", "MixShader", "BsdfTransparent", "BsdfGlossy", "Fresnel"))
_g.inputs["Roughness"].default_value = 0.02; _n.links.new(_f.outputs[0], _m.inputs[0]); _n.links.new(_t.outputs[0], _m.inputs[1]); _n.links.new(_g.outputs[0], _m.inputs[2]); _n.links.new(_m.outputs[0], _o.inputs[0])
room = principled("room", srgb("#d8bf97"), rough=0.95); cloth = principled("curtain", srgb("#f1e4cf"), rough=0.9, **{"Transmission Weight": 0.0, "Subsurface Weight": 0.5, "Subsurface Scale": 0.1})
red_plain = principled("book", srgb("#8c3a24"), rough=0.8)
fur = principled("fur", srgb("#1d1b1c"), rough=0.95)

# ── where the heat goes: surface temperature in degrees ───────────────────
OUT = -8.0
DOOR = (-0.52, 0.52, 0.42, 2.52)                                    # x0, x1, z0, z1 on the front wall
FRONT = [(-4.15, 1.25, 1.15, 1.45, "old"), (-2.45, 1.25, 1.15, 1.45, "new"), (1.3, 1.25, 1.15, 1.45, "new"), (3.0, 1.25, 1.15, 1.45, "new")]   # x, z, w, h
END = [(-2.3, 1.25, 1.15, 1.45, "new"), (1.1, 1.25, 1.15, 1.45, "new"), (-0.575, 4.15, 1.15, 1.35, "open")]                                     # y, z, w, h
UP = (-0.6, 4.05, 1.2, 1.3, "new")                                   # the window in the front gable
RAD = (3.57, 0.92)                                                   # the radiator, under the last front window

def studs(u): return np.exp(-((((u + 0.3) % 0.6) - 0.3) / 0.045) ** 2)
def wall_temp(u, z, end=False):
    t = OUT + 2.4 + 0.9 * studs(u) + 1.6 * np.exp(-((z - 0.5) / 0.16) ** 2) + 0.35 * noise(u, z, 1.1, 5)
    for x, zz, w, h, kind in (END if end else FRONT + [UP]):
        d = np.hypot(np.maximum(np.abs(u - x - w / 2) - w / 2, 0), np.maximum(np.abs(z - zz - h / 2) - h / 2, 0)); k = {"old": 5.5, "new": 1.8, "open": 7}[kind]
        t = t + k * np.exp(-(d / 0.13) ** 2) + (k * 0.8) * bump(u, z, x + w / 2, zz + h + 0.12, w * 0.45, 0.35)
    if end: return t + 1.4 * smooth(3.2, 3.6, z) * (1 - smooth(3.6, 4.0, z))
    t = t + 3.4 * smooth(EAVE - 0.5, EAVE, z)
    t = t + 13.5 * smooth(0.62, 0.42, np.abs(u - RAD[0])) * smooth(0.4, 0.28, np.abs(z - RAD[1])) * (0.86 + 0.14 * np.cos(u * 42)) + 4 * bump(u, z, RAD[0], RAD[1] + 0.35, 0.75, 0.6)
    d = np.hypot(np.maximum(np.abs(u) - 0.52, 0), np.maximum(np.abs(z - 1.47) - 1.05, 0))
    return t + 9 * np.exp(-(d / 0.12) ** 2) + 5.5 * bump(u, z, 0, 2.72, 0.5, 0.38)
def patch(u, v):
    """How bare the front roof slope is, 0..1. u runs along the ridge, v from ridge (0) to eaves (1)."""
    d = np.hypot((u - 3.05) / 1.35, (v - 0.43) / 0.27) + 0.16 * noise(u, v * 5, 0.5, 11)
    return 1 - smooth(0.84, 1.0, d + 0.06 * noise(u, v * 5, 0.16, 12))
def roof_temp(u, v): return OUT - 1.5 + 0.4 * noise(u, v * 5, 0.8, 3) + 17.5 * patch(u, v) * (0.55 + 0.45 * bump(u, v, 3.05, 0.4, 0.95, 0.2)) + 2.6 * bump(u, v, 3.05, 0.78, 1.0, 0.3)

# ── walls ─────────────────────────────────────────────────────────────────
def lines(a, b, cuts, step=0.035):
    pts = sorted({a, b, *[c for c in cuts if a < c < b]}); r = []
    for p, q in zip(pts, pts[1:]): r += np.linspace(p, q, max(2, int((q - p) / step) + 1))[:-1].tolist()
    return np.array(r + [b])
def wall(name, u0, u1, top, holes, place, end=False):
    zmax = max(float(np.max(top(np.linspace(u0, u1, 200)))), EAVE)
    U, Z = lines(u0, u1, [c for h in holes for c in (h[0], h[0] + h[2])]), lines(0.45, zmax, [c for h in holes for c in (h[1], h[1] + h[3])])
    uu, zz = np.meshgrid(U, Z); cu, cz = (U[1:] + U[:-1]) / 2, (Z[1:] + Z[:-1]) / 2; CU, CZ = np.meshgrid(cu, cz)
    keep = CZ < top(CU) + 0.03
    for x, z, w, h, *_ in holes: keep &= ~((CU > x) & (CU < x + w) & (CZ > z) & (CZ < z + h))
    zz = np.minimum(zz, top(uu)); t = wall_temp(uu, zz, end).ravel()
    mesh(name, place(uu.ravel(), zz.ravel(), 0.0), grid_faces(len(U), len(Z), keep), red, t, smooth_shade=False)
    # Cover battens, broken wherever an opening is.
    for u in np.arange(u0 + 0.12, u1 - 0.05, 0.24):
        cuts = [(0.45, float(top(np.array([u]))[0]))]
        for x, z, w, h, *_ in holes:
            if x - 0.1 < u < x + w + 0.1: cuts = [s for a, b in cuts for s in ((a, min(b, z - 0.1)), (max(a, z + h + 0.1), b)) if s[1] - s[0] > 0.05]
        for a, b in cuts:
            zs = np.linspace(a, b, max(2, int((b - a) / 0.12))); n = len(zs); prof = [(-0.026, 0.0), (-0.022, 0.028), (0.022, 0.028), (0.026, 0.0)]
            v = np.concatenate([place(np.full(n, u + du), zs, dn) for du, dn in prof]); f = [(k * n + i, (k + 1) * n + i, (k + 1) * n + i + 1, k * n + i + 1) for k in range(3) for i in range(n - 1)]
            mesh("batten", v, f, red, np.tile(wall_temp(np.full(n, u), zs, end) - 0.5, 4), smooth_shade=False)

GW, GTOP = 1.75, 5.05                                                  # the front gable: half width, height of its eaves
gable = lambda u: np.where(np.abs(u) < GW, GTOP + (GW - np.abs(u)) * math.tan(PITCH), EAVE)
front = lambda u, z, n: np.stack([u, np.full_like(u, -D / 2) - n, z], 1)
right = lambda u, z, n: np.stack([np.full_like(u, L / 2) + n, u, z], 1)
left = lambda u, z, n: np.stack([np.full_like(u, -L / 2) - n, u, z], 1)
endtop = lambda u: EAVE + (D / 2 - np.abs(u)) * math.tan(PITCH)
doorhole = (DOOR[0], DOOR[2], DOOR[1] - DOOR[0], DOOR[3] - DOOR[2])
wall("front", -L / 2, L / 2, gable, FRONT + [UP, doorhole], front)
wall("end", -D / 2, D / 2, endtop, END, right, end=True)
wall("far end", -D / 2, D / 2, endtop, [], left, end=True)
box("foundation", (-L / 2 - 0.05, -D / 2 - 0.05, -0.6), (L / 2 + 0.05, D / 2 + 0.05, 0.46), stone, lambda x, y, z: OUT + 4.5 + 2 * noise(x + y, z, 0.6, 8) - 2 * smooth(0.2, -0.1, z), bevel=0.03)
for x, y in ((-L / 2, -D / 2), (L / 2, -D / 2), (L / 2, D / 2)): box("corner board", (x - 0.075, y - 0.075, 0.45), (x + 0.075, y + 0.075, EAVE + 0.05), white, OUT + 2.0)
for s in (-1, 1): box("gable board", (s * GW - 0.07, -D / 2 - 0.045, EAVE), (s * GW + 0.07, -D / 2 + 0.05, GTOP + 0.03), white, OUT + 2.4)
box("backdrop", (-L / 2 + 0.05, -0.6, 0.3), (L / 2 - 0.05, -0.5, EAVE), room, 0.0, bevel=0)
dark = principled("furniture", srgb("#4b3020"), rough=0.6); teal = principled("teal", srgb("#2f4b4c"), rough=0.8)
for x, z, w, h, m in ((-3.95, 1.75, 0.62, 0.8, dark), (-3.9, 1.8, 0.52, 0.7, teal), (0.1, 1.85, 0.46, 0.6, dark), (0.15, 1.9, 0.36, 0.5, cloth), (1.55, 0.4, 0.95, 2.05, dark)): box("backdrop thing", (x, -0.66 if m is dark else -0.67, z), (x + w, -0.6, z + h), m, 0.0, 0.004)
for k in range(16): box("backdrop book", (1.62 + (k % 8) * 0.1, -0.74, 1.4 + (k // 8) * 0.42), (1.69 + (k % 8) * 0.1, -0.6, 1.62 + (k // 8) * 0.42 + 0.05 * math.sin(k * 3)), (teal, red_plain, cloth)[k % 3], 0.0, 0)
for x in (-3.4, 1.95): 
    bpy.ops.mesh.primitive_cone_add(radius1=0.24, radius2=0.1, depth=0.2, vertices=40); o = bpy.context.object; o.name = "backdrop shade"; o.data.materials.append(glow("shade", (1, 0.72, 0.4), 9)); o.matrix_world = TURN @ Matrix.Translation((x, -1.9, 2.42))

for s in (-1, 1):   # the dormer's cheeks, where it stands clear of the roof
    n = 24; yb = -(RIDGE - GTOP) / math.tan(PITCH); ys = np.linspace(-D / 2, yb, n); lo = np.minimum(EAVE + (ys + D / 2) * math.tan(PITCH) - 0.05, GTOP + 0.06)
    mesh("cheek", np.concatenate([np.stack([np.full(n, s * GW), ys, lo], 1), np.stack([np.full(n, s * GW), ys, np.full(n, GTOP + 0.06)], 1)]), [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], red, OUT + 2.6, smooth_shade=False)
for x in (-L / 2 + 0.12,): box("backdrop side", (x, -D / 2 + 0.3, 0.4), (x + 0.05, -0.5, EAVE - 0.1), room, 0.0, bevel=0)
# ── windows ───────────────────────────────────────────────────────────────
def window(spec, place, n0, seed):
    """Frame, casing, glazing bars, glass, curtains and something in the window."""
    x, z, w, h, kind = spec; r = random.Random(seed)
    def bar(u0, u1, z0, z1, a, b, mat, t, bevel=0.008):
        c = place(np.array([u0, u1]), np.array([z0, z1]), a); d = place(np.array([u0, u1]), np.array([z0, z1]), b); p = np.concatenate([c, d])
        return box("window part", p.min(0), p.max(0), mat, t, bevel)
    ft = {"old": 1.5, "new": -2.5, "open": 3.0}[kind]
    for a, b, c, d in ((x - 0.11, x, z - 0.02, z + h + 0.11), (x + w, x + w + 0.11, z - 0.02, z + h + 0.11), (x, x + w, z + h, z + h + 0.11)): bar(a, b, c, d, -0.02, 0.05, white, ft - 1.5)
    bar(x - 0.16, x + w + 0.16, z - 0.09, z - 0.02, -0.02, 0.12, white, ft - 1.0)
    bar(x - 0.14, x + w + 0.14, z - 0.022, z + 0.03 + r.random() * 0.02, 0.03, 0.115, snow, OUT - 0.5, 0.02)
    for a, b, c, d in ((x, x + 0.06, z, z + h), (x + w - 0.06, x + w, z, z + h), (x, x + w, z, z + 0.06), (x, x + w, z + h - 0.06, z + h), (x + w / 2 - 0.035, x + w / 2 + 0.035, z, z + h)): bar(a, b, c, d, -0.09, -0.03, white, ft)
    for k in (1, 2): bar(x + 0.05, x + w - 0.05, z + h * k / 3 - 0.014, z + h * k / 3 + 0.014, -0.08, -0.045, white, ft + 0.5, 0.004)
    us, zs = np.linspace(x, x + w, 40), np.linspace(z, z + h, 50); uu, zz = np.meshgrid(us, zs); f = (zz - z) / h; c = 1 - ((uu - x - w / 2) / (w / 2)) ** 4
    pane = {"old": 13.5, "new": 1.8, "open": 8.0}[kind]
    t = pane + (2.2 if kind == "old" else 1.0) * (0.5 - f) + 1.4 * c - 1.4 + 0.5 * noise(uu * 3, zz * 3, 1.0, seed)
    if kind == "open": t = np.where(uu > x + w * 0.5, 17.5 - 2 * f, t)
    mesh("pane", place(uu.ravel(), zz.ravel(), -0.065), grid_faces(40, 50), glass, t.ravel())
    # Curtains, gathered at the sides.
    for s in (0, 1):
        cu = np.linspace(0, w * 0.2, 40); cz = np.linspace(z - 0.05, z + h + 0.05, 12); CU, CZ = np.meshgrid(cu, cz); edge = CU * (1 - 0.25 * smooth(z, z + h, CZ) * 0) ; uu2 = x + edge if s == 0 else x + w - edge
        v = np.stack([uu2.ravel(), np.zeros(CU.size), CZ.ravel()], 1); dep = -0.22 + 0.022 * np.sin(CU.ravel() * 75)
        mesh("curtain", np.concatenate([place(v[i:i + 1, 0], v[i:i + 1, 2], dep[i]) for i in range(len(v))]), grid_faces(40, 12), cloth, 18.0)
    return x + w / 2, z, w, h

def advent(cx, z, place):
    """Seven small lights on a wooden arch."""
    for k in range(7):
        u = (k - 3) * 0.105; h = 0.1 + 0.2 * (1 - abs(k - 3) / 3)
        a, b = place(np.array([cx + u - 0.011]), np.array([z + 0.04]), -0.2)[0], place(np.array([cx + u + 0.011]), np.array([z + h]), -0.17)[0]
        box("candle", np.minimum(a, b), np.maximum(a, b), cloth, 18.0, 0)
        bpy.ops.mesh.primitive_uv_sphere_add(radius=0.02, segments=12, ring_count=8, location=(0, 0, 0)); o = bpy.context.object; o.scale = (1, 1, 1.7); o.data.materials.append(glow("flame", (1, 0.62, 0.24), 38))
        o.matrix_world = TURN @ Matrix.Translation(Vector(place(np.array([cx + u]), np.array([z + h + 0.035]), -0.185)[0])) @ Matrix.Diagonal((1, 1, 1.7, 1))
    a, b = place(np.array([cx - 0.36]), np.array([z + 0.02]), -0.21)[0], place(np.array([cx + 0.36]), np.array([z + 0.055]), -0.16)[0]
    box("arch", np.minimum(a, b), np.maximum(a, b), timber, 18.0, 0.004)

for i, s in enumerate(FRONT + [UP]):
    window(s, front, 0, 20 + i)
    if i in (1, 2): advent(s[0] + s[2] / 2, s[1] + 0.03, front)
for i, s in enumerate(END): window(s, right, 0, 40 + i)
advent(UP[0] + UP[2] / 2, UP[1] + 0.03, front)

def lamp(kind, loc, energy, colour, size, rot=(0, 0, 0)):
    d = bpy.data.lights.new("lamp", kind); d.energy = energy; d.color = colour
    if kind == "AREA": d.shape = "RECTANGLE"; d.size, d.size_y = size
    elif kind == "SUN": d.angle = size
    else: d.shadow_soft_size = size
    o = bpy.data.objects.new("lamp", d); sc.collection.objects.link(o); o.matrix_world = TURN @ Matrix.Translation(Vector(loc)) @ Matrix.Rotation(rot[2], 4, "Z") @ Matrix.Rotation(rot[0], 4, "X"); return o
WARM = (1.0, 0.66, 0.33)
for x in (-3.4, -1.6, 1.95, 3.6): lamp("POINT", (x, -1.9, 2.26), 46, WARM, 0.12)
for y in (-1.6, 1.7): lamp("POINT", (3.5, y, 2.5), 60, WARM, 0.18)
lamp("POINT", (0, -2.2, 5.0), 34, WARM, 0.15); lamp("POINT", (3.9, 0, 4.9), 22, WARM, 0.15)
box("upper floor", (-L / 2 + 0.1, -D / 2 + 0.1, 3.3), (L / 2 - 0.1, D / 2 - 0.1, 3.4), room, 0.0, bevel=0)
box("upper back", (-1.2, -1.2, 3.4), (1.2, -1.1, 5.45), room, 0.0, bevel=0); box("upper side", (2.9, -0.9, 3.4), (3.0, 0.9, 5.7), room, 0.0, bevel=0)

# ── front door, step, porch, lantern ──────────────────────────────────────
def door_temp(x, y, z):
    e = np.minimum(np.minimum(x - DOOR[0], DOOR[1] - x), DOOR[3] - z); gap = z - DOOR[2]
    return -1.5 + 8 * np.exp(-(np.maximum(e, 0) / 0.05) ** 2) + 16.5 * np.exp(-(np.maximum(gap, 0) / 0.1) ** 2) + 5 * np.exp(-(np.maximum(gap, 0) / 0.4) ** 2)
box("door", (DOOR[0], -D / 2 + 0.05, DOOR[2]), (DOOR[1], -D / 2 + 0.1, DOOR[3]), green, door_temp, step=0.03)
for z0, z1 in ((0.62, 1.12), (1.2, 1.62)):
    for x0 in (-0.42, 0.05): box("panel", (x0, -D / 2 + 0.03, z0), (x0 + 0.37, -D / 2 + 0.06, z1), green, door_temp, 0.012, step=0.03)
for x0 in (-0.42, -0.13, 0.16):
    box("door light", (x0, -D / 2 + 0.02, 1.74), (x0 + 0.26, -D / 2 + 0.055, 2.36), glow("door glow", (1, 0.62, 0.3), 1.1), 4.5, 0.004)
box("handle", (0.4, -D / 2 - 0.02, 1.36), (0.43, -D / 2 + 0.05, 1.52), principled("brass", srgb("#a98545"), rough=0.3, metal=1), 3.0, 0.006)
for a, b, c, d in ((DOOR[0] - 0.13, DOOR[0], DOOR[2], DOOR[3] + 0.13), (DOOR[1], DOOR[1] + 0.13, DOOR[2], DOOR[3] + 0.13), (DOOR[0], DOOR[1], DOOR[3], DOOR[3] + 0.13)): box("door casing", (a, -D / 2 - 0.05, c), (b, -D / 2 + 0.08, d), white, 1.5)
box("step", (-1.15, -D / 2 - 1.15, -0.4), (1.15, -D / 2 - 0.05, 0.4), stone, lambda x, y, z: OUT + 1.5 + 13 * bump(x, y, 0, -D / 2, 0.55, 0.3) * smooth(0.2, 0.4, z), 0.03, step=0.06)
box("lower step", (-0.85, -D / 2 - 1.55, -0.4), (0.85, -D / 2 - 1.15, 0.2), stone, OUT + 0.6, 0.03)
for s in (-1, 1):
    box("post", (s * 1.0 - 0.055, -D / 2 - 1.05, 0.4), (s * 1.0 + 0.055, -D / 2 - 0.94, 2.72), white, OUT + 0.8)
    box("rail", (min(s * 1.0, s * 1.05), -D / 2 - 1.0, 1.2), (max(s * 1.0, s * 1.05), -D / 2, 1.27), white, OUT + 0.8)
    for k in range(7): box("baluster", (s * 1.02 - 0.015, -D / 2 - 0.88 + k * 0.13, 0.42), (s * 1.02 + 0.015, -D / 2 - 0.85 + k * 0.13, 1.2), white, OUT + 0.6, 0.004)
box("porch beam", (-1.15, -D / 2 - 1.08, 2.7), (1.15, -D / 2 - 0.92, 2.84), white, OUT + 1.0)
box("lantern", (0.78, -D / 2 - 0.16, 1.98), (0.9, -D / 2 - 0.05, 2.2), glow("lantern glow", (1, 0.6, 0.27), 16), 12.0, 0.01)
box("lantern cap", (0.76, -D / 2 - 0.18, 2.2), (0.92, -D / 2 - 0.03, 2.23), principled("iron", srgb("#141414"), rough=0.5), 6.0, 0.006)
lamp("POINT", (0.84, -D / 2 - 0.28, 2.05), 16, WARM, 0.06)

# ── roofs: tiles under snow ───────────────────────────────────────────────
def slope(name, a, b, c, d, bare=None, temp=None, depth=0.26, seed=1, nu=180, nv=110, under=0.07):
    """A roof plane a-b (top edge) to d-c (bottom edge), with a snow blanket that thins where it is bare."""
    a, b, c, d = map(Vector, (a, b, c, d)); U, V = np.meshgrid(np.linspace(0, 1, nu), np.linspace(0, 1, nv))
    P = np.array(a)[None] * ((1 - U) * (1 - V)).ravel()[:, None] + np.array(b)[None] * (U * (1 - V)).ravel()[:, None] + np.array(c)[None] * (U * V).ravel()[:, None] + np.array(d)[None] * ((1 - U) * V).ravel()[:, None]
    n = np.array((b - a).cross(d - a).normalized()); n = n if n[2] > 0 else -n
    wide, tall = (b - a).length, (d - a).length; bareness = bare(P) if bare else np.zeros(len(P)); T = temp(P) if temp else np.full(len(P), OUT - 1.5)
    # Pantiles: a rolled profile along the ridge, stepped down the slope.
    ripple = 0.045 * np.abs(np.sin(U.ravel() * wide / 0.24 * math.pi)) ** 0.7 + 0.04 * ((V.ravel() * tall / 0.34) % 1)
    mesh(name + " tiles", P + n * ripple[:, None], grid_faces(nu, nv), tiles, T)
    mesh(name + " boards", np.concatenate([np.array([a, b, c, d]) - n * 0.005, np.array([a, b, c, d]) - n * under]), [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], white, OUT + 1.0, smooth_shade=False)
    e = np.minimum(np.minimum(U, 1 - U) * wide, np.minimum(V + 0.4, 1 - V) * tall).ravel(); edge = np.sqrt(np.clip(1 - (1 - np.clip(e / 0.2, 0, 1)) ** 2, 0, 1))
    h = depth * edge * (1 + 0.28 * noise(U.ravel() * wide, V.ravel() * tall, 0.9, seed)) * (1 - bareness) - 0.03 * bareness - 0.02 * (e < 1e-6)
    S = P + n * h[:, None] + np.array((0, 0, -1))[None] * (0.09 * smooth(0.86, 1, V.ravel()) * edge * (1 - bareness))[:, None]
    mesh(name + " snow", S, grid_faces(nu, nv), snow, T)

tp = math.tan(PITCH); ez = EAVE - OVER * tp; X = L / 2 + 0.38; Y = D / 2 + OVER
main_u = lambda P: P[:, 0]; main_v = lambda P: (P[:, 1] * -1) / Y
bare = lambda P: patch(main_u(P), main_v(P)); rt = lambda P: roof_temp(main_u(P), main_v(P))
slope("front roof", (-X, 0, RIDGE), (X, 0, RIDGE), (X, -Y, ez), (-X, -Y, ez), bare, rt, seed=2, nu=520, nv=260)
slope("back roof", (X, 0, RIDGE), (-X, 0, RIDGE), (-X, Y, ez), (X, Y, ez), seed=3)
gr = GTOP + GW * tp; gx = GW + 0.32; gz = GTOP - 0.32 * tp; back = -(RIDGE - gr) / tp
for s in (-1, 1): slope("gable roof", (0, -D / 2 - 0.36, gr), (0, back, gr), (s * gx, -(RIDGE - gz) / tp, gz), (s * gx, -D / 2 - 0.36, gz), depth=0.2, seed=4 + s, nu=100, nv=70)
for s in (-1, 1): slope("porch roof", (0, -D / 2 - 1.3, 3.42), (0, -D / 2 + 0.02, 3.42), (s * 1.36, -D / 2 + 0.02, 2.78), (s * 1.36, -D / 2 - 1.3, 2.78), depth=0.17, seed=8 + s, nu=70, nv=50)
mesh("porch gable", [(-1.2, -D / 2 - 1.12, 2.82), (1.2, -D / 2 - 1.12, 2.82), (0, -D / 2 - 1.12, 3.38)], [(0, 1, 2)], white, OUT + 1.0)
def verge(p, q, w=0.17, t=0.035):
    p, q = Vector(p), Vector(q); y = Vector((0, 0, -w)); 
    return p, q, y, t
def board(p, q, axis, w=0.19, t=0.04, temp=OUT + 1.2):
    p, q, k = np.array(p, float), np.array(q, float), np.array(axis, float) * t; dn = np.array((0, 0, -w)); v = [p, q, q + dn, p + dn]; v = v + [x + k for x in v]
    mesh("bargeboard", v, [(0, 1, 2, 3), (7, 6, 5, 4), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)], white, temp, smooth_shade=False)
for s in (-1, 1):
    board((X, 0, RIDGE + 0.02), (X, s * Y, ez + 0.02), (1, 0, 0)); board((0, -D / 2 - 0.36, gr + 0.02), (s * gx, -D / 2 - 0.36, gz + 0.02), (0, -1, 0)); board((0, -D / 2 - 1.3, 3.44), (s * 1.36, -D / 2 - 1.3, 2.8), (0, -1, 0), 0.13)
board((-X, -Y, ez + 0.02), (-gx + 0.1, -Y, ez + 0.02), (0, -1, 0), 0.15); board((gx - 0.1, -Y, ez + 0.02), (X, -Y, ez + 0.02), (0, -1, 0), 0.15, temp=lambda x, y, z: OUT + 1.2 + 4 * bump(x, 0, 3.05, 0, 0.9, 1))
# Icicles hang where the melt refreezes.
for k in range(46):
    x = 3.05 + rnd.gauss(0, 0.75)
    if not gx + 0.1 < x < X - 0.05: continue
    ln = rnd.uniform(0.1, 0.62) * math.exp(-((x - 3.05) / 1.2) ** 2); r = 0.012 + ln * 0.028; n = 10
    ring = [(q, r * (1 - q) ** 0.8 + 0.001) for q in np.linspace(0, 1, 7)]; v = [(x + rr * math.cos(a) + 0.006 * math.sin(q * 9 + k), -Y - 0.02 + rr * math.sin(a), ez - 0.1 - q * ln) for q, rr in ring for a in np.linspace(0, math.tau, n, endpoint=False)]
    mesh("icicle", v, [(i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j) for i in range(6) for j in range(n)], ice, -0.5)
# Chimney.
cx = -2.6
box("chimney", (cx - 0.42, -0.35, RIDGE - 0.8), (cx + 0.42, 0.35, RIDGE + 1.25), brick, lambda x, y, z: 5 + 17 * smooth(RIDGE - 0.2, RIDGE + 1.2, z), 0.015, step=0.08)
box("chimney crown", (cx - 0.5, -0.43, RIDGE + 1.25), (cx + 0.5, 0.43, RIDGE + 1.38), brick, 25.0, 0.015); box("chimney snow", (cx - 0.49, -0.42, RIDGE + 1.37), (cx - 0.18, 0.42, RIDGE + 1.47), snow, 6.0, 0.05)
for x in (cx - 0.05, cx + 0.27): 
    bpy.ops.mesh.primitive_cylinder_add(radius=0.12, depth=0.4, vertices=32); o = bpy.context.object; o.data.materials.append(brick); o.matrix_world = TURN @ Matrix.Translation((x, 0, RIDGE + 1.55)); o["flat"] = 36.0

# ── the woodpile and the cat ──────────────────────────────────────────────
for row in range(7):
    for k in range(13 - (row % 2)):
        y = -0.6 + 0.165 * k + (0.082 if row % 2 else 0); r = rnd.uniform(0.066, 0.082)
        if y > 3.0: continue
        for nm, rr, x0, x1, m in (("log", r, L / 2 + 0.1, L / 2 + 0.55, timber), ("cut", r * 0.9, L / 2 + 0.3, L / 2 + 0.556, logend)):
            a = np.linspace(0, math.tau, 14, endpoint=False); z = 0.12 + row * 0.143
            v = [(x, y + rr * math.cos(q), z + rr * math.sin(q)) for x in (x0, x1) for q in a]; mesh(nm, v, [(i, (i + 1) % 14, 14 + (i + 1) % 14, 14 + i) for i in range(14)] + [tuple(range(14, 28))], m, OUT + rnd.uniform(-0.3, 0.8), smooth_shade=False)
box("woodpile snow", (L / 2 + 0.06, -0.72, 1.08), (L / 2 + 0.62, 1.55, 1.24), snow, OUT - 1.0, 0.07)

def cat(at, scale=1.0, facing=0.0):
    """A cat sitting, melted together from spheres."""
    mb = bpy.data.metaballs.new("cat"); mb.resolution = mb.render_resolution = 0.018; mb.threshold = 0.3; o = bpy.data.objects.new("cat", mb); sc.collection.objects.link(o)
    for x, y, z, r, s in [(0, 0.02, 0.13, 0.2, (1, 1.1, 1)), (0, -0.02, 0.24, 0.165, (0.9, 0.9, 1)), (0, -0.05, 0.33, 0.125, (0.85, 0.85, 1)), (0, -0.085, 0.435, 0.118, (1.05, 1, 0.92)), (0, -0.15, 0.415, 0.05, (1, 1, 0.8)), (-0.05, -0.12, 0.06, 0.055, (1, 1, 2.6)), (0.05, -0.12, 0.06, 0.055, (1, 1, 2.6)), (-0.105, 0.0, 0.07, 0.1, (0.8, 1.2, 1)), (0.105, 0.0, 0.07, 0.1, (0.8, 1.2, 1))] + [(0.1 + 0.11 * math.sin(k / 9 * 2.2), 0.13 - 0.25 * k / 9, 0.035, 0.042, (1, 1, 1)) for k in range(10)]:
        e = mb.elements.new(); e.type = "ELLIPSOID"; e.co = (x, y, z); e.radius = r * 1.45; e.size_x, e.size_y, e.size_z = s
    bpy.context.view_layer.update(); me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    v = np.array([p.co for p in me.vertices]); f = [tuple(p.vertices) for p in me.polygons]
    for s in (-1, 1):
        b = len(v); v = np.concatenate([v, [(s * 0.03, -0.08, 0.5), (s * 0.085, -0.075, 0.485), (s * 0.068, -0.085, 0.59), (s * 0.06, -0.04, 0.49)]]); f += [(b, b + 1, b + 2), (b + 1, b + 3, b + 2), (b + 3, b, b + 2)]
    t = 13 + 9 * smooth(0.36, 0.46, v[:, 2]) + 8 * bump(v[:, 0], v[:, 2], 0, 0.44, 0.07, 0.05) * (v[:, 1] < -0.1) - 2 * smooth(0.52, 0.58, v[:, 2])
    M = Matrix.Translation(Vector(at)) @ Matrix.Rotation(facing, 4, "Z") @ Matrix.Scale(scale, 4); w = np.array([M @ Vector(p) for p in v])
    mesh("cat", w, f, fur, t)
cat((-0.62, -D / 2 - 0.86, 0.4), 1.0, math.radians(24))

# ── the ground: undisturbed snow, one line of footprints, a drift against the wall ─
W2H = np.array(TURN.inverted())[:3, :3]
def path_at(s): return np.array([0.2 + 1.5 * math.sin(s * 1.5) * s, -D / 2 - 1.7 - 13.5 * s])      # in house coordinates, s 0..1
prints = []
for k in range(36):
    s = k / 35; p, q = path_at(s), path_at(s + 0.01); d = (q - p) / np.linalg.norm(q - p); side = 1 if k % 2 else -1
    prints.append((*(p + np.array([-d[1], d[0]]) * 0.13 * side), math.atan2(d[1], d[0])))
def ground(x, y):
    hx, hy = W2H[0, 0] * x + W2H[0, 1] * y, W2H[1, 0] * x + W2H[1, 1] * y
    h = 0.34 * noise(x, y, 9, 1, 3) + 0.05 * noise(x, y, 1.6, 2, 4)
    d = np.hypot(np.maximum(np.abs(hx) - L / 2, 0), np.maximum(np.abs(hy) - D / 2, 0)); h = h * smooth(0, 7, d) + 0.17 * np.exp(-d / 0.8) + 0.05 * noise(x, y, 0.8, 6) * np.exp(-d)
    t = OUT - 1.2 + 3.2 * np.exp(-d / 0.35) + 0.4 * noise(x, y, 2.2, 4)
    clear = bump(hx, hy, 0, -D / 2 - 1.5, 1.25, 0.8); h = h * (1 - 0.8 * clear) - 0.1 * clear
    for px, py, a in prints:
        near = (np.abs(hx - px) < 0.4) & (np.abs(hy - py) < 0.4)
        if not near.any(): continue
        u = (hx[near] - px) * math.cos(a) + (hy[near] - py) * math.sin(a); v = -(hx[near] - px) * math.sin(a) + (hy[near] - py) * math.cos(a); r = np.hypot(u / 0.17, v / 0.075)
        h[near] += -0.13 * smooth(1.15, 0.75, r) + 0.025 * np.exp(-((r - 1.45) / 0.3) ** 2); t[near] += 4.5 * smooth(1.1, 0.5, r)
    return h, t
def ground_patch(name, x0, x1, y0, y1, step, drop=0.0):
    nx, ny = int((x1 - x0) / step) + 1, int((y1 - y0) / step) + 1; X, Y = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(y0, y1, ny)); h, t = ground(X.ravel(), Y.ravel())
    mesh(name, np.stack([X.ravel(), Y.ravel(), h - drop], 1), grid_faces(nx, ny), snow, t, turn=False)
ground_patch("snow near", -14, 14, -27, 9, 0.05 if preview else 0.032); ground_patch("snow far", -90, 90, -30, 120, 0.7, 0.12)

# ── spruces ───────────────────────────────────────────────────────────────
def foliage(name, dark, light, lo, hi):
    """Dark needles with snow lying wherever a branch faces up."""
    m = principled(name, srgb(dark), rough=0.95); nt = m.node_tree; pb = nt.nodes["Principled BSDF"]
    at = nt.nodes.new("ShaderNodeAttribute"); at.attribute_name = "snow"; nz = nt.nodes.new("ShaderNodeTexNoise"); nz.inputs["Scale"].default_value = 2.4; nz.inputs["Detail"].default_value = 6
    tc = nt.nodes.new("ShaderNodeTexCoord"); nt.links.new(tc.outputs["Object"], nz.inputs["Vector"]); ad = nt.nodes.new("ShaderNodeMath"); nt.links.new(at.outputs["Fac"], ad.inputs[0]); nt.links.new(nz.outputs[0], ad.inputs[1])
    rp = nt.nodes.new("ShaderNodeValToRGB"); nt.links.new(ad.outputs[0], rp.inputs[0]); a, b = rp.color_ramp.elements; a.position, b.position = lo, hi; a.color, b.color = (*srgb(dark), 1), (*srgb(light), 1)
    nt.links.new(rp.outputs[0], pb.inputs["Base Color"]); return m
needles = foliage("spruce", "#101c18", "#dfe8f4", 0.82, 0.98)
def spruce(seed, height=10.0):
    """Whorls of drooping boughs, each a spine hung with short twigs."""
    r = np.random.RandomState(seed); V, F, SN = [], [], []; base = 0; whorls = 44
    for k in range(whorls):
        q = (k / (whorls - 1)) ** 0.92; z = height * (0.045 + 0.94 * q); reach = height * 0.215 * (1 - q) ** 0.9 + 0.1; n = int(9 * (1 - q) + 5)
        for j in range(n):
            a = math.tau * (j + r.rand() * 0.8) / n + k * 2.4; ln = reach * r.uniform(0.7, 1.18); droop = ln * r.uniform(0.2, 0.42); lift = r.uniform(-0.1, 0.1); m = max(5, int(ln / 0.085))
            ca, sa = math.cos(a), math.sin(a); side = np.array((-sa, ca, 0)); out_ = np.array((ca, sa, 0))
            spine = lambda t: out_ * ln * t + np.array((0, 0, z + lift - droop * t ** 1.3 + 0.16 * ln * t ** 4))
            for i in range(m):
                t = (i + 0.6) / m; p = spine(t); tw = (0.09 + 0.30 * ln * (1 - t) ** 0.75 * min(1, 0.4 + t * 2.5)) * r.uniform(0.75, 1.2)
                for sgn in (-1, 1):
                    d = side * sgn * 0.8 + out_ * 0.62; tip = p + d * tw + np.array((0, 0, -tw * r.uniform(0.3, 0.62))); mid = (p + tip) / 2 + np.array((0, 0, 0.02 + tw * 0.07)); w = out_ * (0.034 + 0.10 * tw)
                    V += [p - w * 0.4, p + w * 0.6, mid - w * 0.75 - np.array((0, 0, 0.03)), mid + w * 0.75, tip]; SN += [0.62, 0.52, 0.3, 0.42, 0.16]
                    F += [(base, base + 1, base + 3, base + 2), (base + 2, base + 3, base + 4)]; base += 5
    n = 8; tr = [(0.13 * (1 - q) + 0.02) for q in (0, 1)]
    V += [np.array((tr[h] * math.cos(a), tr[h] * math.sin(a), h * height)) for h in (0, 1) for a in np.linspace(0, math.tau, n, endpoint=False)]; F += [(base + i, base + (i + 1) % n, base + n + (i + 1) % n, base + n + i) for i in range(n)]; SN += [0] * (2 * n)
    o = mesh("spruce", np.array(V), F, needles, OUT + 0.3, turn=False, smooth_shade=False); at = o.data.attributes.new("snow", "FLOAT", "POINT"); at.data.foreach_set("value", np.array(SN, np.float32)); return o
kinds = [spruce(s) for s in (1, 2, 3)]
def plant(x, y, h, k):
    o = bpy.data.objects.new("tree", kinds[k % 3].data); sc.collection.objects.link(o); s = h / 10; o.matrix_world = Matrix.Translation((x, y, float(ground(np.array([x]), np.array([y]))[0][0]) - 0.2)) @ Matrix.Rotation(k * 1.7, 4, "Z") @ Matrix.Diagonal((s * 0.95, s * 0.95, s, 1))
for o in kinds: o.location = (0, -400, 0)
spots = [(-10.2, 8, 6.4), (-12.6, 10.5, 7.2), (-15.4, 9, 5.4), (-18.2, 13, 7.6), (-21, 10, 6.2), (-7.4, 12, 9.0), (8.8, 8.5, 10.6), (11.4, 6.5, 8.0), (14.2, 9.5, 11.8), (5.6, 13, 12.4), (1, 15, 10.4), (18, 11, 10.5), (-2.6, 14.5, 9.8), (-8.9, 4.6, 2.6), (12.6, 2.0, 2.4), (-13.6, 5.2, 1.7)]
spots += [(x + rnd.uniform(-1.2, 1.2), rnd.uniform(19, 30), rnd.uniform(6.5, 9.5) + max(0, x) * 0.18) for x in np.arange(-44, 46, 2.7)] + [(x + rnd.uniform(-1, 1), rnd.uniform(36, 48), rnd.uniform(9, 13) + max(0, x) * 0.12) for x in np.arange(-60, 62, 3.0)]
for k, (x, y, h) in enumerate(spots): plant(x, y, h, k)

# ── air, sky, light ───────────────────────────────────────────────────────
bpy.ops.mesh.primitive_ico_sphere_add(radius=0.016, subdivisions=1, location=(0, -400, 0)); flake = bpy.context.object; flake.data.materials.append(glow("flake", (0.62, 0.74, 1.0), 0.42)); flakes = []
for k in range(1500):
    y = rnd.uniform(-25, 4); o = bpy.data.objects.new("flake", flake.data); s = rnd.uniform(0.6, 1.5); o.location = (rnd.uniform(-15, 15), y, rnd.uniform(0.2, 15)); o.scale = (s, s, s); sc.collection.objects.link(o); flakes.append(o)
w = bpy.data.worlds.new("Dusk"); sc.world = w; w.use_nodes = True; nt = w.node_tree; nt.nodes.clear()
O, B, C, S, R, V = (nt.nodes.new("ShaderNode" + k) for k in ("OutputWorld", "Background", "TexCoord", "SeparateXYZ", "ValToRGB", "TexVoronoi"))
nt.links.new(C.outputs["Generated"], S.inputs[0]); nt.links.new(S.outputs[2], R.inputs[0]); e = R.color_ramp.elements
e[0].position, e[0].color = 0.0, (*srgb("#6f86ad"), 1); e[1].position, e[1].color = 1.0, (*srgb("#0b1430"), 1)
for p, c in ((0.06, "#4f6c9c"), (0.16, "#2f4a7d"), (0.34, "#1a2d58")): q = e.new(p); q.color = (*srgb(c), 1)
V.inputs["Scale"].default_value = 210; nt.links.new(C.outputs["Generated"], V.inputs["Vector"]); st, mu, ad = (nt.nodes.new("ShaderNodeMath") for _ in range(3)); st.operation = "LESS_THAN"; st.inputs[1].default_value = 0.055; nt.links.new(V.outputs["Distance"], st.inputs[0])
mu.operation = "MULTIPLY"; nt.links.new(st.outputs[0], mu.inputs[0]); sx = nt.nodes.new("ShaderNodeSeparateColor"); nt.links.new(V.outputs["Color"], sx.inputs[0]); pw = nt.nodes.new("ShaderNodeMath"); pw.operation = "POWER"; pw.inputs[1].default_value = 7; nt.links.new(sx.outputs[0], pw.inputs[0]); nt.links.new(pw.outputs[0], mu.inputs[1])
mx = nt.nodes.new("ShaderNodeMix"); mx.data_type = "RGBA"; mx.blend_type = "ADD"; mx.inputs[0].default_value = 1.0; nt.links.new(R.outputs[0], mx.inputs[6]); nt.links.new(mu.outputs[0], mx.inputs[7]); nt.links.new(mx.outputs[2], B.inputs[0]); B.inputs[1].default_value = 0.62; nt.links.new(B.outputs[0], O.inputs[0])
moon = lamp("SUN", (0, 0, 20), 0.5, (0.66, 0.79, 1.0), math.radians(6)); moon.matrix_world = Matrix.Rotation(math.radians(-38), 4, "Z") @ Matrix.Rotation(math.radians(58), 4, "X")
if hasattr(sc, "eevee"): pass
sc.view_settings.exposure = 0.55

# ── cameras ───────────────────────────────────────────────────────────────
import mathutils
def camera(view):
    c = bpy.data.cameras.new(view); c.sensor_fit = "HORIZONTAL"; c.sensor_width = 36; o = bpy.data.objects.new(view, c); sc.collection.objects.link(o); sc.camera = o
    o.location = (0, -31, 2.1); o.rotation_euler = (math.radians(90), 0, 0)
    if view == "wide": size = (2560, 1600); c.lens = 45; c.shift_x, c.shift_y = -0.125, 0.085
    else: size = (1200, 2400); c.lens = 73; c.shift_x, c.shift_y = 0.005, 0.14
    k = 0.42 if preview else 1; sc.render.resolution_x, sc.render.resolution_y = (round(v * k) for v in size)
    for f in flags:
        if f.startswith("crop="):
            x0, y0, x1, y1 = map(float, f[5:].split(",")); sc.render.use_border = sc.render.use_crop_to_border = True; sc.render.border_min_x, sc.render.border_max_x, sc.render.border_min_y, sc.render.border_max_y = x0, x1, 1 - y1, 1 - y0; sc.render.resolution_x, sc.render.resolution_y = size
    c.dof.use_dof = True; c.dof.focus_distance = 28; c.dof.aperture_fstop = 1.6
    return o

def heat_node(nodes, links):
    at = nodes.new("ShaderNodeAttribute"); at.attribute_name = "temp"
    # Surfaces seen edge-on radiate a little less, which gives real thermal pictures their soft modelling.
    lw = nodes.new("ShaderNodeLayerWeight"); lw.inputs[0].default_value = 0.3
    mr = nodes.new("ShaderNodeMapRange"); mr.inputs[3].default_value = 0.0; mr.inputs[4].default_value = -0.045; links.new(lw.outputs["Facing"], mr.inputs[0])
    ad = nodes.new("ShaderNodeMath"); ad.use_clamp = True; links.new(at.outputs["Fac"], ad.inputs[0]); links.new(mr.outputs[0], ad.inputs[1]); return ad.outputs[0]

cams = {v: camera(v) for v in views}
def use(v): bpy.data.objects.remove(cams[v]); cams[v] = camera(v)
if "heat-only" not in flags:
    for v in views: use(v); render(os.path.join(out, f"{v}.webp"), quality=88)
if "light-only" not in flags:
    heat = emission_override("Heat", heat_node)
    for o in list(sc.objects):
        if o in flakes or o.name.startswith(("flake", "flame", "candle", "arch", "curtain", "backdrop", "upper")): o.hide_render = True
        elif o.type == "MESH":
            if "temp" not in o.data.attributes:
                a = o.data.attributes.new("temp", "FLOAT", "POINT"); a.data.foreach_set("value", [(o.get("flat", OUT) - COLD) / (HOT - COLD)] * len(a.data))
            o.data.materials.clear(); o.data.materials.append(heat)
        elif o.type == "LIGHT": o.hide_render = True
    B.inputs[1].default_value = 0; nt.links.remove(B.inputs[0].links[0]); B.inputs[0].default_value = (0, 0, 0, 1)
    sc.view_settings.exposure = 0; sc.cycles.samples = 24 if preview else 64; sc.cycles.use_denoising = False
    for v in views: use(v); sc.camera.data.dof.use_dof = False; render(os.path.join(out, f"{v}-heat.webp"), quality=94, raw=True)
