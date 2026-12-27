"""
Turns the rendered frames into the looping film, and its first frame into the still.
The film only covers the dial opening, so its rim fades into top.webp and no seam shows on the case.
Usage: python assets-src/watch/film.py <render outdir> <public dir>      (needs Pillow, numpy and ffmpeg)
"""
import os, subprocess, sys
import numpy as np
from PIL import Image

src, dst = sys.argv[1:3]
FRAME_H, FILM = 6.4, 2.08                            # both in dial radii, as in render.py
top = Image.open(os.path.join(src, "top.webp")).convert("RGBA")
half = FILM / 2 * top.height / FRAME_H; cx, cy = top.width / 2, top.height / 2
names = sorted(n for n in os.listdir(os.path.join(src, "frames")) if n.endswith(".png"))
side = Image.open(os.path.join(src, "frames", names[0])).width
rim = np.asarray(top.convert("RGB").resize((side, side), Image.LANCZOS, box=(cx - half, cy - half, cx + half, cy + half)), np.float32)
g = ((np.arange(side) + 0.5) / side - 0.5) * FILM
t = np.clip((np.hypot(*np.meshgrid(g, g)) - 0.985) / 0.04, 0, 1); t = (t * t * (3 - 2 * t))[..., None]
ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{side}x{side}", "-r", "30", "-i", "-",
    "-vf", "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p", "-c:v", "libx264", "-profile:v", "high", "-preset", "veryslow", "-crf", "27", "-g", "30",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", os.path.join(dst, "movement.mp4")], stdin=subprocess.PIPE)
for i, n in enumerate(names):
    f = np.asarray(Image.open(os.path.join(src, "frames", n)).convert("RGB"), np.float32)
    f = np.uint8(np.clip(f * (1 - t) + rim * t + 0.5, 0, 255)); ff.stdin.write(f.tobytes())
    if i == 0: Image.fromarray(f).save(os.path.join(dst, "movement.webp"), quality=84, method=6)
ff.stdin.close(); sys.exit(ff.wait())
