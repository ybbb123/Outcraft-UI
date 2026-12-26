"""
The loop for the speaker section: eight bars of slow dub in F minor, written and synthesised here from nothing.
Usage: python assets-src/bass/loop.py <outdir>      needs numpy and ffmpeg

What makes a loop suit this section: the low notes are far apart, with silence between them, so the liquid can fall
flat and rise again. Nothing else in the mix goes below 180 Hz. The file holds the loop with one spare bar at each end,
copied from the loop itself, because MP3 adds a little silence that differs between browsers: loop from BAR to 9 * BAR.
"""
import subprocess, sys, os, wave
import numpy as np

SR, BPM = 48000, 76
BEAT = 60 / BPM; BAR = 4 * BEAT; BARS = 8
N = int(round(BAR * BARS * SR)); rng = np.random.default_rng(4)
mix = np.zeros((N, 2))
hz = lambda n: 440 * 2 ** ((n - 69) / 12)

def put(sig, at, gain=1.0, pan=0.0, bus=None):
    """Add a sound at a time in beats. What runs past the end comes round to the start."""
    bus = mix if bus is None else bus
    i = (int(round(at * BEAT * SR)) + np.arange(len(sig))) % N
    for ch, g in enumerate((np.cos((pan + 1) * np.pi / 4), np.sin((pan + 1) * np.pi / 4))): np.add.at(bus[:, ch], i, sig * gain * g)

def fft_filter(x, lo=None, hi=None, order=4):
    """Periodic filtering, so the loop still joins up."""
    X = np.fft.rfft(x, axis=0); f = np.fft.rfftfreq(len(x), 1 / SR); g = np.ones_like(f)
    if lo: g *= 1 / np.sqrt(1 + (lo / np.maximum(f, 1e-3)) ** (2 * order))
    if hi: g *= 1 / np.sqrt(1 + (f / hi) ** (2 * order))
    return np.fft.irfft(X * (g[:, None] if x.ndim > 1 else g), n=len(x), axis=0)

def bass(midi, beats, slide=None):
    n = int(beats * BEAT * SR); t = np.arange(n) / SR
    f = np.full(n, hz(midi))
    if slide: k = np.clip((t / t[-1] - 0.45) / 0.2, 0, 1); f = hz(midi) * (hz(slide) / hz(midi)) ** (k * k * (3 - 2 * k))
    ph = 2 * np.pi * np.cumsum(f) / SR
    env = np.minimum(t / 0.012, 1) * np.exp(-t * 0.85) * np.clip((t[-1] - t) / 0.07, 0, 1)
    # A sine, warmed until it has just enough overtones to be followed on small speakers.
    return np.tanh((np.sin(ph) + 0.10 * np.sin(2 * ph) + 0.05 * np.sin(3 * ph)) * 1.5) * env

def kick():
    t = np.arange(int(.32 * SR)) / SR; f = hz(29) + 120 * np.exp(-t * 38)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 11) + rng.normal(size=len(t)) * np.exp(-t * 320) * .12

def noise(length, decay, lo, hi):
    n = int(length * SR); x = rng.normal(size=n); X = np.fft.rfft(x); f = np.fft.rfftfreq(n, 1 / SR); X[(f < lo) | (f > hi)] = 0
    return np.fft.irfft(X, n) * np.exp(-np.arange(n) / SR * decay)

def rim():
    t = np.arange(int(.2 * SR)) / SR
    return (np.sin(2 * np.pi * 415 * t) * .5 + np.sin(2 * np.pi * 1730 * t) * .5) * np.exp(-t * 55) + noise(.2, 34, 900, 6500) * .5

def chord(notes, length=.34):
    """A soft electric-piano stab: two-operator FM, one voice a little sharp of the other."""
    t = np.arange(int(1.1 * SR)) / SR; out = 0
    for m in notes:
        for det in (-.035, .035):
            f = hz(m + det); out = out + np.sin(2 * np.pi * f * t + 1.5 * np.exp(-t * 9) * np.sin(2 * np.pi * f * t) + .5 * np.exp(-t * 26) * np.sin(2 * np.pi * f * 7 * t))
    return out * np.minimum(t / .004, 1) * np.exp(-t * 5) * np.clip((length + .5 - t) / .5, 0, 1) / len(notes) / 2

F, Ab, Bb, C, Db, Eb = 29, 32, 34, 24, 25, 27
line = [  # (beat, note, length in beats, slide to)
    (0, F, 1.4), (2.5, F, .4), (3, Ab, .8),            (4, F, 1.9), (7, Eb, .8),
    (8, Db, 1.4), (10.5, Db, .4), (11, F, .8),         (12, Eb, 1.4), (14, C, 1.6, Eb),
    (16, F, 1.4), (18.5, F, .4), (19, Ab, .4), (19.5, Bb, .4), (20, F, 1.9), (22.5, C, .4), (23, Eb, .8),
    (24, Db, 1.9), (26.5, Ab, .4), (27, F, .8),        (28, C, 2.6, F),
]
low = np.zeros((N, 2))
for b in line: put(bass(b[1], b[2], b[3] if len(b) > 3 else None), b[0], .62, bus=low)
for bar in range(BARS):
    put(kick(), bar * 4, .42, bus=low)
    if bar % 2: put(kick(), bar * 4 + 2.5, .3, bus=low)

top = np.zeros((N, 2)); send = np.zeros((N, 2))
fm, dbm, eb, cm = (65, 68, 72, 75), (61, 65, 68, 72), (63, 67, 70, 74), (60, 63, 67, 70)
for bar, ch in enumerate((fm, fm, dbm, eb, fm, fm, dbm, cm)):
    for at, g in ((1.5, .30), (3.5, .19)) if bar % 2 == 0 else ((1.5, .30),):
        s = chord(ch); put(s, bar * 4 + at, g, -.25, top); put(s, bar * 4 + at, g, .3, send)
    put(rim(), bar * 4 + 2, .20, .1, top); put(rim(), bar * 4 + 2, .09, 0, send)
    for q in range(8):
        swing = .06 if q % 2 else 0
        put(noise(.12, 60 if q % 4 != 3 else 26, 7000, 15000), bar * 4 + q / 2 + swing, .055 if q % 2 else .035, .35, top)
melody = [(9.5, 80), (10, 79), (10.5, 75), (25.5, 84), (26, 82), (26.5, 79), (27.5, 75)]
for at, m in melody: s = chord((m,)); put(s, at, .10, .2, top); put(s, at, .12, -.4, send)

# A tape echo, three quarters of a beat apart, each repeat darker than the last; it goes round the loop too.
echo = send.copy(); wet = np.zeros_like(send); step = int(round(.75 * BEAT * SR))
for k in range(1, 8): echo = fft_filter(np.roll(echo, step, 0)[:, ::-1] * .66, 260, 3600 - 260 * k, 1); wet += echo
# A small room, from decaying noise.
n = int(1.6 * SR); t = np.arange(n) / SR; ir = np.zeros((N, 2)); ir[:n] = rng.normal(size=(n, 2)) * np.exp(-t * 4.2)[:, None]
room = np.fft.irfft(np.fft.rfft(send + wet * .5, axis=0) * np.fft.rfft(ir, axis=0), n=N, axis=0)
hiss = rng.normal(size=(N, 2)) * .0012
top = fft_filter(top + wet * .8 + room / np.abs(room).max() * .07 + hiss, 180, 15500, 3)
mix = fft_filter(low, 24, 420, 3) + top
mix = np.tanh(mix / np.abs(mix).max() * 1.25); mix *= .89 / np.abs(mix).max()

B = int(round(BAR * SR)); full = np.concatenate([mix[-B:], mix, mix[:B]])
out = sys.argv[1]; os.makedirs(out, exist_ok=True); wav = os.path.join(out, "loop.wav")
with wave.open(wav, "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((full * 32767).astype("<i2").tobytes())
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-c:a", "libmp3lame", "-b:a", "128k", os.path.join(out, "loop.mp3")], check=True); os.remove(wav)
lp = fft_filter(mix.mean(1), None, 110); r = np.sqrt((lp[: N // 1024 * 1024].reshape(-1, 1024) ** 2).mean(1))
print(f"bar {BAR:.4f} s, loop {BAR * BARS:.3f} s; low end rms: median {np.median(r):.3f}, 95% {np.quantile(r, .95):.3f}, 10% {np.quantile(r, .1):.4f}")
