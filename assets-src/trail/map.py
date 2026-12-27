"""
The trail's mountain, as a printed map and as a shape. Everything is made up: no real survey data.
  map-wide.webp / map-tall.webp   the strip of map the page is printed on, for landscape and upright screens
  land.webp                       the same map with the country either side of the page, for the 3D view
  heights.webp                    how high the ground is: red is the coarse part, green the fine part (lossless)
  light.webp                      where a low morning sun falls, with real cast shadows; mid grey changes nothing
  route.ts                        the path as an SVG path and its stops, in page units (x from the middle, y down, 1 = page height)
The pictures go in apps/web/public/outcraft/trail, route.ts in packages/sections/src/trail.
  view-wide.jpg / view-tall.jpg   not made here: screenshots of the tipped page (1600x1000 and 390x844) with .trail-bar hidden, for browsers without WebGL
Usage: python assets-src/trail/map.py <outdir> [preview]     (needs numpy and pillow; about two minutes)
To make your own: replace `shape()` with any height map, move STOPS, and keep PAGE and LAND in step with the scene's.
"""
import sys, os, json, heapq
import numpy as np
from PIL import Image, ImageDraw, ImageFont

out, preview = sys.argv[1], "preview" in sys.argv
os.makedirs(out, exist_ok=True)
# One unit is the height of the page. The page is a strip down the middle; the land runs on past every edge of it.
LAND = dict(x=0.6, top=-0.30, foot=1.26)              # half width, and where it starts and stops
PAGE = dict(wide=1 / 2.4, tall=1 / 7)                 # page width for each shape
LOW, HIGH = 480.0, 2104.0                             # metres at the car park and the summit
GX, GY = 600, 780                                     # grid; square cells
CELL = 2 * LAND["x"] / GX
rng = np.random.default_rng(27)
xs = -LAND["x"] + (np.arange(GX) + .5) * CELL; ys = LAND["top"] + (np.arange(GY) + .5) * CELL
X, Y = np.meshgrid(xs, ys)

def resize(a, w, h): return np.asarray(Image.fromarray(a.astype(np.float32), "F").resize((w, h), Image.BICUBIC))
def blur(a, r):
    r = max(1, int(r)); k = np.exp(-np.linspace(-2.2, 2.2, 2 * r + 1) ** 2); k /= k.sum()
    for ax in (0, 1):
        p = np.pad(a, [(r, r) if i == ax else (0, 0) for i in (0, 1)], mode="edge")
        a = np.apply_along_axis(lambda v: np.convolve(v, k, "valid"), ax, p)
    return a
def noise(scale, octaves=5, ridged=False, gain=.5):
    """Noise at `scale` cells per unit, summed over octaves. Each octave is turned and bent, so no grid shows."""
    total, amp, norm = np.zeros((GY, GX)), 1.0, 0.0
    for o in range(octaves):
        f = scale * 1.93 ** o; a = .6 + o * 1.1; bx, by, bz, bw = rng.random(4) * 6.28
        x = X + np.sin(Y * f * 2.1 + bx) * .22 / f + np.sin(Y * f * .9 + bz) * .3 / f; y = Y + np.sin(X * f * 1.9 + by) * .22 / f + np.sin(X * f * .8 + bw) * .3 / f
        u, v = (x * np.cos(a) - y * np.sin(a)) * f + 900.5, (x * np.sin(a) + y * np.cos(a)) * f + 900.5
        i, j = u.astype(int), v.astype(int); p, q = u - i, v - j; p, q = p ** 3 * (p * (p * 6 - 15) + 10), q ** 3 * (q * (q * 6 - 15) + 10)
        t = rng.random((256, 256)); g = lambda m, n: t[(j + n) & 255, (i + m) & 255]
        n = ((g(0, 0) * (1 - p) + g(1, 0) * p) * (1 - q) + (g(0, 1) * (1 - p) + g(1, 1) * p) * q) * 2 - 1
        if ridged: n = (1 - np.abs(n)) ** 2 * 2 - 1
        total += n * amp; norm += amp; amp *= gain
    return total / norm

STOPS = dict(top=(.016, .200), elbow=(.036, .345), tarn=(-.030, .505), hut=(.030, .655), trees=(-.022, .800), park=(.012, .955))
TARN = (.022, .512, .030, .017)                       # centre and half sizes

def shape():
    d = lambda x, y, sx, sy: np.hypot((X - x) / sx, (Y - y) / sy)
    wx, wy = noise(3.2, 3) * .05, noise(3.2, 3) * .05
    peak = lambda x, y, r, h, p=1.25: h * np.exp(-(np.hypot(X + wx - x, Y + wy - y) / r) ** p)
    h = .95 * np.clip((1.02 - Y) / .85, 0, 1) ** 1.12 * (1 - .5 * np.clip(np.abs(X - .016) / .6, 0, 1) ** .9) * np.exp(-((Y < .2) * (.2 - Y) / .26) ** 2)
    h = np.maximum(h * .8, 0) + peak(.016, .19, .13, .42) + peak(-.36, .10, .13, .34) + peak(.40, .04, .15, .40) + peak(-.17, .33, .10, .08) + peak(.22, .40, .12, .10) + peak(.50, .42, .14, .26) + peak(-.50, .46, .14, .28)
    high = np.clip(h, 0, 1)
    h += noise(5, 6, True, .52) * (.05 + .17 * high) + noise(4, 5) * .05
    # A spur comes down the middle: that is what the path climbs.
    spine = .012 * np.sin(Y * 17) + .012
    h += .075 * np.exp(-((X - spine) / .05) ** 2) * np.clip((Y - .22) / .1, 0, 1) * np.clip((1 - Y) / .4, 0, 1)
    return h

def erode(h, drops=900_000 if not preview else 250_000, batch=30_000, steps=46):
    """Rain: many drops at once, each carrying ground downhill and leaving it where the slope eases."""
    h = h * 60.0; n = GX * GY
    for _ in range(drops // batch):
        px, py = rng.random(batch) * (GX - 3) + 1, rng.random(batch) * (GY - 3) + 1
        vx = np.zeros(batch); vy = np.zeros(batch); water = np.ones(batch); mud = np.zeros(batch); speed = np.ones(batch)
        for _ in range(steps):
            ix, iy = px.astype(int), py.astype(int); fx, fy = px - ix, py - iy
            a, b, c, d = h[iy, ix], h[iy, ix + 1], h[iy + 1, ix], h[iy + 1, ix + 1]
            gx = (b - a) * (1 - fy) + (d - c) * fy; gy = (c - a) * (1 - fx) + (d - b) * fx
            here = a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy
            vx = vx * .12 - gx; vy = vy * .12 - gy; l = np.hypot(vx, vy) + 1e-9; vx /= l; vy /= l
            nx, ny = np.clip(px + vx, 1, GX - 2.01), np.clip(py + vy, 1, GY - 2.01)
            jx, jy = nx.astype(int), ny.astype(int); ex, ey = nx - jx, ny - jy
            there = h[jy, jx] * (1 - ex) * (1 - ey) + h[jy, jx + 1] * ex * (1 - ey) + h[jy + 1, jx] * (1 - ex) * ey + h[jy + 1, jx + 1] * ex * ey
            fall = there - here
            room = np.maximum(-fall, .01) * speed * water * 5.0
            drop = np.where(fall > 0, np.minimum(fall, mud), np.where(mud > room, (mud - room) * .3, -np.minimum((room - mud) * .26, np.maximum(-fall, 0))))
            moved = np.zeros(n)
            for qx, qy, w in ((ix, iy, (1 - fx) * (1 - fy)), (ix + 1, iy, fx * (1 - fy)), (ix, iy + 1, (1 - fx) * fy), (ix + 1, iy + 1, fx * fy)): moved += np.bincount(qy * GX + qx, drop * w * .5, n)
            h += np.clip(moved, -.05, .05).reshape(GY, GX)  # many drops share a stream; no one step may dig a pit
            mud -= drop; speed = np.sqrt(np.maximum(speed ** 2 - fall * 3, 0.01)); water *= .97; px, py = nx, ny
    return h / 60.0

def flow(h, drops=400_000, steps=260):
    """Where water gathers: how many drops pass through each cell."""
    g = blur(h, 1); gx = np.gradient(g, axis=1); gy = np.gradient(g, axis=0); hits = np.zeros(GX * GY); alive = np.ones(drops, bool); g = blur(h, 1)
    px, py = rng.random(drops) * (GX - 2), rng.random(drops) * (GY - 2); vx = vy = 0
    for _ in range(steps):
        ix, iy = px.astype(int), py.astype(int); hits += np.bincount((iy * GX + ix)[alive], minlength=GX * GY); was = g[iy, ix]
        vx = vx * .5 - gx[iy, ix]; vy = vy * .5 - gy[iy, ix]; l = np.hypot(vx, vy) + 1e-9
        px = np.clip(px + vx / l * .8, 0, GX - 1.01); py = np.clip(py + vy / l * .8, 0, GY - 1.01); vx, vy = vx / l * .02, vy / l * .02; alive &= g[py.astype(int), px.astype(int)] < was + .03
    return hits.reshape(GY, GX)

print("shape"); H = erode(shape()); H = H * .72 + blur(H, 1) * .28
# The summit is the highest ground on the page, and everything is measured in metres from here on.
at = lambda p: (int((p[1] - LAND["top"]) / CELL), int((p[0] + LAND["x"]) / CELL))
sy, sx = at(STOPS["top"]); r = np.hypot(X - STOPS["top"][0], Y - STOPS["top"][1])
H += .10 * np.exp(-(r / .035) ** 1.4)
near = r < .05; k = np.unravel_index(np.argmax(np.where(near, H, -9)), H.shape); STOPS["top"] = (float(xs[k[1]]), float(ys[k[0]]))
floor = np.percentile(H[int((.96 - LAND["top"]) / CELL)], 30); M = LOW + (H - floor) / (H[k] - floor) * (HIGH - LOW)
M = np.where(M < LOW, LOW - (LOW - M) * .35, M)
# A tarn lies flat in a hollow.
tx, ty, ta, tb = TARN; wob = noise(26, 3) * .28; q = np.hypot((X - tx) / ta, (Y - ty) / tb) + wob
level = float(np.percentile(M[q < 1.1], 22)); lake = q < 1
edge = np.clip((1.9 - q) / .9, 0, 1); edge = edge * edge * (3 - 2 * edge); M = M * (1 - edge) + np.where(lake, level, np.maximum(level + (q - 1) * 34, np.minimum(M, level + (q - 1) * 200))) * edge
print("tarn at", round(level), "m; highest", round(M.max()), "m")

def climb():
    """The path a walker would take: short, but never steeper than it has to be. That is where the zigzags come from."""
    lim = [i for i, x in enumerate(xs) if abs(x) < .056]; x0, x1 = lim[0], lim[-1]; path = []
    names = ["park", "trees", "hut", "tarn", "elbow", "top"]; cellm = 6200 * CELL
    hops = [(a, b) for a in range(-3, 4) for b in range(-3, 4) if np.gcd(a, b) == 1]
    for p, q_ in zip(names, names[1:]):
        s, g = at(STOPS[p]), at(STOPS[q_]); best, frm, heap = {s: 0.0}, {}, [(0.0, s)]
        while heap:
            c, n = heapq.heappop(heap)
            if n == g: break
            if c > best[n] + 1e-9: continue
            for a, b in hops:
                m = (n[0] + a, n[1] + b)
                if not (x0 <= m[1] <= x1 and 0 < m[0] < GY) or lake[m]: continue
                run = np.hypot(a, b) * cellm; grade = abs(M[m] - M[n]) / run
                v = c + run * (1 + (grade / .22) ** 2 * 1.6)
                if v < best.get(m, 1e18): best[m] = v; frm[m] = n; heapq.heappush(heap, (v, m))
        leg = [g]
        while leg[-1] != s: leg.append(frm[leg[-1]])
        path += leg[::-1][(1 if path else 0):]
    p = np.array([(xs[c], ys[r_]) for r_, c in path])
    for _ in range(3): p[1:-1] = p[1:-1] * .5 + (p[:-2] + p[2:]) * .25
    d = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]; t = np.linspace(0, d[-1], 420)
    return np.stack([np.interp(t, d, p[:, i]) for i in (0, 1)], 1)
print("route"); ROUTE = climb()

def sample(a, x, y):
    u = (np.asarray(x) + LAND["x"]) / CELL - .5; v = (np.asarray(y) - LAND["top"]) / CELL - .5; i, j = np.clip(u.astype(int), 0, GX - 2), np.clip(v.astype(int), 0, GY - 2); f, g = u - i, v - j
    return a[j, i] * (1 - f) * (1 - g) + a[j, i + 1] * f * (1 - g) + a[j + 1, i] * (1 - f) * g + a[j + 1, i + 1] * f * g
RH = sample(M, ROUTE[:, 0], ROUTE[:, 1])
metres = np.hypot(np.hypot(*np.diff(ROUTE, axis=0).T) * 6200, np.diff(RH)).sum() * 1.35
stops = {}
for n, p in STOPS.items():
    i = int(np.argmin(np.hypot(ROUTE[:, 0] - p[0], ROUTE[:, 1] - p[1]))); stops[n] = dict(x=round(float(ROUTE[i, 0]), 4), y=round(float(ROUTE[i, 1]), 4), along=round(i / 419, 3), metres=int(round(RH[i])))
ts = json.dumps(dict(path="M" + "L".join(f"{x * 1000:.1f} {y * 1000:.1f}" for x, y in ROUTE), heights=[int(v) for v in RH[::7]], stops=stops, km=round(metres / 1000, 1)), separators=(",", ":"))
open(f"{out}/route.ts", "w").write("/** Written by assets-src/trail/map.py: the path in page units, its height at even steps, and the stops. */\nexport const ROUTE = " + ts + ";\n")
print(json.dumps(stops), round(metres / 1000, 1), "km")

rain = flow(M); streams = np.clip((np.log(rain + 1) - 4.6) / 2.6, 0, 1) * (M < 1700)
wood = blur(np.clip((1010 - M) / 180 + noise(7, 4) * 2.1 - .1, 0, 1) * (np.hypot(X - STOPS["park"][0], Y - STOPS["park"][1]) > .022), 1)
snow = np.clip((M - 1640) / 170 + noise(14, 4) * 1.3, 0, 1)
RELIEF = .30 / (HIGH - LOW)                            # page heights per metre, as the scene lifts it

def sunlight():
    """Low sun from over your left shoulder, with shadows that fall across the valleys, and open sky filling them with blue."""
    h = M * RELIEF; gy, gx = np.gradient(h, CELL); n = np.sqrt(gx ** 2 + gy ** 2 + 1); el, az = np.radians(30), np.radians(152)
    s = np.array([np.cos(el) * np.cos(az), np.cos(el) * np.sin(az), np.sin(el)]); lam = np.clip((-gx * s[0] - gy * s[1] + s[2]) / n, 0, 1)
    lit = np.ones_like(h); J, I = np.mgrid[0:GY, 0:GX].astype(float); dx, dy = s[0] / np.cos(el), s[1] / np.cos(el)
    for k_ in range(1, 230):
        u, v = np.clip(I + dx * k_, 0, GX - 1.01), np.clip(J + dy * k_, 0, GY - 1.01); a, b = u.astype(int), v.astype(int)
        up = h[b, a] - (h + k_ * CELL * np.tan(el)); lit = np.minimum(lit, np.clip(1 - up / (.0012 + k_ * .00006), 0, 1))
    lit = blur(lit, 1); sky = np.clip(1 - (blur(h, 14) - h) * 11, .55, 1.15) * np.clip(1 - (blur(h, 4) - h) * 26, .6, 1.12)
    sun = lam * lit / np.sin(el) * .62
    rgb = np.stack([sun * 1.00 + sky * .43, sun * .90 + sky * .475, sun * .70 + sky * .63], -1)
    return rgb
print("light"); LIGHT = sunlight()

def font(size, italic=False):
    for f, i in ((("/System/Library/Fonts/Supplemental/GillSans.ttc", 5 if italic else 0),) + (("/System/Library/Fonts/Supplemental/Arial.ttf", 0),)):
        try: return ImageFont.truetype(f, int(size), index=i)
        except OSError: pass
    return ImageFont.load_default(int(size))

def printed(x0, x1, y0, y1, w, line, names=True, route=False):
    """Draws the map of one rectangle, `w` pixels wide. `line` is the thickness of a contour in pixels."""
    h_ = int(round(w * (y1 - y0) / (x1 - x0))); per = w / (x1 - x0)
    box = tuple(v / CELL for v in (x0 + LAND["x"], y0 - LAND["top"], x1 + LAND["x"], y1 - LAND["top"]))
    up = lambda a: np.asarray(Image.fromarray(a.astype(np.float32), "F").resize((w, h_), Image.BICUBIC, box=box))
    m = up(blur(M, 1)); hexa = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)], float)
    tint = np.zeros((h_, w, 3)); marks = [(400, "#c9e6a6"), (760, "#dcedb4"), (1080, "#e6eeb4"), (1420, "#f3e7b8"), (1620, "#e6dcd8"), (1800, "#e9eef5"), (2120, "#ffffff")]
    for i in range(3): tint[..., i] = np.interp(m, [a for a, _ in marks], [hexa(b)[i] for _, b in marks])
    def lay(a, colour): tint[:] = tint * (1 - a[..., None]) + hexa(colour) * a[..., None]
    # Woods: a flat green, then small round trees.
    t = np.clip((up(wood) - .42) * 9, 0, 1); lay(t * .85, "#a5d38f")
    pitch = line * 7.5; j, i = np.mgrid[0:h_, 0:w]; ci, cj = np.floor(i / pitch), np.floor(j / pitch); rnd = lambda k_: np.modf(np.abs(np.sin(ci * 127.1 + cj * 311.7 + k_) * 43758.5))[0]
    dx, dy = i / pitch - ci - .3 - .4 * rnd(1), j / pitch - cj - .3 - .4 * rnd(2); rad = .17 + .13 * rnd(3)
    lay(np.clip((rad - np.hypot(dx, dy)) * pitch * .8, 0, 1) * (t > .95) * (rnd(4) < .72) * .75, "#5fae6b")
    lay(np.clip(up(snow), 0, 1) * .8, "#fbfdff")
    gy, gx = np.gradient(m); g = np.hypot(gx, gy) + 1e-6
    # A light hill shade, as printed maps have.
    shade = np.clip((-gx * .75 - gy * .55) / (g + .45 * (1500 / per)), -1, 1); lay(np.clip(-shade, 0, 1) * .20, "#5d6c9c"); lay(np.clip(shade, 0, 1) * .25, "#fffdf4")
    # Crags: a grey wash where it is too steep to stand.
    steep = np.clip((g * per / 6200 - .95) * 2.6, 0, 1); lay(steep * .24, "#8b8592")
    water = np.clip((1 - up(q)) * per * .02, 0, 1); s = up(streams) * (1 - water); lay(np.clip((s - .34) * 5, 0, 1) * .85, "#4fa9dc")
    for step, wide, a, minor in ((20, 1, .62, True), (100, 2.1, .95, False)):
        d = np.abs(np.modf(m / step + .5)[0] - .5) * step / g; crowd = np.clip(step / g / (line * 2.6) - .25, 0, 1) if minor else 1
        lay(np.clip(line * wide * .5 + .5 - d, 0, 1) * a * crowd * (1 - water), "#b8683a" )
    lay(water, "#8fd0ef"); shore = np.clip(1 - np.abs(up(q) - 1) * per * TARN[3] / (line * 1.3), 0, 1); lay(shore, "#2a86c2")
    # The survey grid.
    for axis, n0 in ((i, x0), (j, y0)):
        u = (axis / per + n0) / .1; lay(np.clip(line * .5 + .5 - np.abs(u - np.round(u)) * .1 * per, 0, 1) * .30, "#3d6fae")
    im = Image.fromarray(np.clip(tint, 0, 255).astype(np.uint8)); put = np.random.default_rng(5)
    def text(s, x, y, size, colour, angle=0, italic=False, halo=None, space=0):
        f = font(size * 2, italic); wid = sum(f.getlength(c) + space * 2 for c in s); tile = Image.new("L", (int(wid + size), int(size * 3))); d_ = ImageDraw.Draw(tile); cx = size / 2
        for c in s: d_.text((cx, size * .3), c, 255, f); cx += f.getlength(c) + space * 2
        tile = tile.resize((tile.width // 2, tile.height // 2), Image.LANCZOS).rotate(angle, Image.BICUBIC, expand=True); pos = (int((x - x0) * per - tile.width / 2), int((y - y0) * per - tile.height / 2))
        if halo:
            soft = tile.filter(__import__("PIL.ImageFilter", fromlist=["x"]).MaxFilter(2 * max(1, int(size * .13)) + 1)); im.paste(Image.new("RGB", tile.size, halo), pos, soft.point(lambda v: int(v * .8)))
        im.paste(Image.new("RGB", tile.size, colour), pos, tile)
    # Heights along the thick contours, reading uphill.
    done_ = [tuple(v[:2]) for v in STOPS.values()]
    for _ in range(9000):
        x, y = put.uniform(x0, x1), put.uniform(y0, y1); c, r_ = int((x - x0) * per), int((y - y0) * per)
        if not (0 < c < w - 1 and 0 < r_ < h_ - 1) or water[r_, c] > 0: continue
        v = round(m[r_, c] / 100) * 100; 
        if v < 500 or abs(m[r_, c] - v) / g[r_, c] > 1 or 20 / g[r_, c] < line * 3.4 or any(np.hypot(x - a, y - b) < .052 * (line / 1.4 * 4800 / per) ** .5 for a, b in done_): continue
        done_.append((x, y)); ang = np.degrees(np.arctan2(gx[r_, c], gy[r_, c])) + 180; ang = ang - 360 if ang > 180 else ang; ang = ang + 180 if abs(ang) > 95 else ang; text(str(v), x, y, line * 8.5, "#a4562a", ang, halo="#f4ecc8")
    if names:
        big = line * 15
        for s, x, y, k_, ang in (("Lesser Aunt", -.36, .155, 1.2, 0), ("Uncle", .40, .105, 1.3, 0), ("The Widow’s Peak", .52, .47, 1, 0), ("Old Argument", -.50, .52, 1.1, 0), ("Sock Ridge", -.15, .30, 1, 28), ("Dropped Glove", .15, .43, 1, -24), ("Nephews’ Wood", -.13, .87, 1, 8), ("Wet Bottom", .14, .93, 1, -6)): text(s, x, y, big * k_, "#1d2b3a", ang, halo="#ffffff", space=line * .8)
        for s, x, y, ang in (("Long Sigh Beck", -.10, .66, -62), ("Cold Feet Burn", .125, .70, 66)): text(s, x, y, big * .9, "#1f77b4", ang, True, "#ffffff")
    if route:
        d_ = ImageDraw.Draw(im); d_.line([((x - x0) * per, (y - y0) * per) for x, y in ROUTE], "#e0103a", int(line * 3))
    return im
print("printing"); half = .5 if preview else 1
save = lambda im, n, q_: (im.save(f"{out}/{n}.webp", quality=q_, method=6), print(n, im.size, os.path.getsize(f"{out}/{n}.webp") // 1024, "KB"))
a = PAGE["wide"] / 2; save(printed(-a, a, 0, 1, int(2000 * half), 1.4 * half, route=preview), "map-wide", 50)
a = PAGE["tall"] / 2; save(printed(-a, a, 0, 1, int(1000 * half), 2.1 * half, route=preview), "map-tall", 50)
save(printed(-LAND["x"], LAND["x"], LAND["top"], LAND["foot"], int(3200 * half), 1.0 * half + .25, route=preview), "land", 50)
v = np.clip((resize(M, 300, 390) - 300) / (2200 - 300), 0, 1) * 65535; v = v.astype(np.uint16)
Image.fromarray(np.stack([v >> 8, v & 255, v >> 8], -1).astype(np.uint8)).save(f"{out}/heights.webp", lossless=True, quality=100, method=6, exact=True); print("heights", os.path.getsize(f"{out}/heights.webp") // 1024, "KB")
save(Image.fromarray(np.clip(LIGHT * 127.5, 0, 255).astype(np.uint8)).resize((900, 1170), Image.BICUBIC), "light", 86)
