"""Pack fixed-canvas gallery art from normal 512x288 rendered fixtures."""
import json
import sys
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageChops

captures = Path(sys.argv[1])
rows = []
for png in sorted(captures.glob("*--*.png")):
    im = Image.open(png).convert("RGB")
    if im.size != (512, 288):
        raise ValueError(f"Unexpected capture dimensions for {png}")
    diff = ImageChops.difference(im, Image.new("RGB", im.size, im.getpixel((0, 0))))
    if sum(diff.convert("L").histogram()[6:]) < 50:
        print("Skipped blank capture:", png.name)
        continue
    rows.append((png.stem.replace("--", "/", 1), im))

site = Path("site")
manifest = {}
for start in range(0, len(rows), 8):
    batch = rows[start:start + 8]
    sheet = Image.new("RGB", (min(4, len(batch)) * 288, (1 + (len(batch) - 1) // 4) * 162), "white")
    for i, (_, im) in enumerate(batch):
        sheet.paste(im.resize((288, 162), Image.Resampling.LANCZOS), (i % 4 * 288, i // 4 * 162))
    out = BytesIO()
    sheet.save(out, "WEBP", quality=84, method=6)
    data = out.getvalue()
    name = f"canvas-{sha256(data).hexdigest()[:10]}.webp"
    (site / "posters" / name).write_bytes(data)
    for i, (key, _) in enumerate(batch):
        manifest[key] = [name, i % 4 * 288, i // 4 * 162, *sheet.size]
(site / "canvas-posters.mjs").write_text(
    "// Generated from local 512×288 fixture renders. See scripts/pack-canvas-posters.py.\n"
    "export default " + json.dumps(manifest, separators=(",", ":")) + ";\n"
)
# The static homepage shows these before modules start. Match their exact
# canvas, without forcing that first paint to download a large shared sheet.
for key, im in rows:
    if key in {"magic-ui/retro-grid", "shoelace/color-picker"}:
        im.save(site / "thumbnails" / (key.split("/")[1] + "-canvas.webp"), "WEBP", quality=89, method=6)
print(f"Packed {len(manifest)} gallery stills.")
