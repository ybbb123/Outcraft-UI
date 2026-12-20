"""Pack actual local browser captures; no generated art or remote images.

Usage: python scripts/pack-preview-posters.py CAPTURES dist/data/gallery.json
Each capture is a 16:9 PNG named <library>--<component>.png. Old sheets not
referenced by the manifest can be removed after checking the diff.
"""
import json
import re
import sys
from collections import defaultdict
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from PIL import Image, ImageChops

captures = Path(sys.argv[1])
catalogue = json.loads(Path(sys.argv[2]).read_text())
site = Path("site")
out = site / "posters"
out.mkdir(exist_ok=True)
batch = defaultdict(list)
for row in catalogue["components"]:
    lib, name = row["id"].split("/", 1)
    if not re.fullmatch(r"[a-z0-9-]+", lib) or not re.fullmatch(r"[a-z0-9-]+", name):
        continue
    png = captures / f"{lib}--{name}.png"
    if not png.is_file():
        continue
    im = Image.open(png).convert("RGB").resize((288,162),Image.Resampling.LANCZOS)
    difference = ImageChops.difference(im, Image.new("RGB", im.size, im.getpixel((0,0))))
    occupied = sum(n for i,n in enumerate(difference.convert("L").histogram()) if i>5)
    if occupied < 15:
        print("Blank capture:", row["id"], file=sys.stderr)
        continue
    batch[lib].append((name, im))

manifest = {}
for lib, frames in sorted(batch.items()):
    for start in range(0,len(frames),12):
        rows = frames[start:start+12]
        cols = min(4,len(rows))
        sheet = Image.new("RGB",(cols*288, ((len(rows)+cols-1)//cols)*162), (255,255,255))
        for i, (_, im) in enumerate(rows):
            sheet.paste(im, ((i%cols)*288, (i//cols)*162))
        f = BytesIO()
        sheet.save(f,format="WEBP",quality=80,method=6)
        buf = f.getvalue()
        filename = f"{lib}-{sha256(buf).hexdigest()[:10]}.webp"
        (out / filename).write_bytes(buf)
        for i,(name,_) in enumerate(rows):
            manifest[f"{lib}/{name}"] = [filename, (i%cols)*288, (i//cols)*162, *sheet.size]
(site/"preview-posters.mjs").write_text("// Generated from actual rendered local demos. See scripts/pack-preview-posters.py.\nexport default "+json.dumps(manifest,separators=(",",":"))+";\n")
print(f"Packed {len(manifest)} live demo captures.")
