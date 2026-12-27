"""The README's moving pictures: the best few seconds of each film as a small animated WebP.
   python assets-src/films/readme.py      needs ffmpeg and Pillow"""
import pathlib, subprocess, sys, tempfile
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parents[2]
FPS = 12
# slug: where to start, how long, quality
CUTS = {"watch": (0.3, 6.6, 62), "house": (0.2, 6.6, 60), "live-build": (0, 6.6, 60), "bass": (2.2, 5.5, 60), "optician": (0.2, 7, 60), "relaunch": (0.8, 4.2, 48), "festival": (1.2, 6.2, 44), "trail": (1.5, 7, 40)}

for slug in sys.argv[1:] or CUTS:
    start, length, quality = CUTS[slug]
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["ffmpeg", "-loglevel", "error", "-ss", str(start), "-t", str(length), "-i", ROOT / f"apps/web/public/films/{slug}.mp4", "-vf", f"fps={FPS},scale=640:-2:flags=lanczos", f"{tmp}/%04d.png"], check=True)
        frames = [Image.open(f).convert("RGB") for f in sorted(pathlib.Path(tmp).glob("*.png"))]
        out = ROOT / f"docs/media/{slug}.webp"
        # Hold the last frame, so the finished moment is seen.
        frames[0].save(out, save_all=True, append_images=frames[1:], duration=[1000 // FPS] * (len(frames) - 1) + [1400], loop=0, quality=quality, method=6)
        print(slug, len(frames), "frames", out.stat().st_size // 1024, "KB")
