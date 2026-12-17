"""Pack the reviewed publisher marks unchanged into a lossless local sprite."""
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from PIL import Image

folder = Path("site/library-logos")
files = sorted(folder.glob("*.png"))
if len(files) != 19:
    raise RuntimeError("Review the sidebar tile map when adding or removing a mark")
sheet = Image.new("RGBA", (200, 160))
for index, file in enumerate(files):
    icon = Image.open(file).convert("RGBA")
    if icon.size != (40, 40):
        raise RuntimeError(f"Unexpected logo dimensions in {file}")
    sheet.paste(icon, ((index % 5) * 40, (index // 5) * 40))
data = BytesIO()
sheet.save(data, "WEBP", lossless=True, exact=True, method=6)
contents = data.getvalue()
filename = f"atlas-{sha256(contents).hexdigest()[:12]}.webp"
out = folder / "sheets"
out.mkdir(exist_ok=True)
(out / filename).write_bytes(contents)
print(filename)
print(", ".join(file.stem for file in files))
