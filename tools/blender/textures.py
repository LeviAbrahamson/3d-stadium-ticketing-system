"""Generates the tiling and one-off textures the Blender stadium model uses.

Usage: python textures.py <output dir>

Every tiling texture is built from periodic (FFT-filtered) noise, so it repeats
without seams. Writes every map as JPEG.
"""
import math
import os
import sys

import numpy as np
from PIL import Image

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)

# Field geometry, in metres, matching the website's constants.
FA, FB, PA = 83.6, 59.9, math.radians(25.4)


def noise(n, beta=2.0, m=None):
    """Seamless fractal noise in [0, 1]: white noise shaped by 1/f^beta in frequency space."""
    m = m or n
    fy = np.fft.fftfreq(n)[:, None]
    fx = np.fft.fftfreq(m)[None, :]
    f = np.sqrt(fx * fx + fy * fy)
    f[0, 0] = 1
    spec = np.fft.fft2(rng.standard_normal((n, m))) / f ** (beta / 2)
    spec[0, 0] = 0
    v = np.real(np.fft.ifft2(spec))
    v -= v.min()
    return v / v.max()


def save_rgb(name, a, q=88):
    Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8), 'RGB').save(os.path.join(OUT, name), quality=q)


def normal_from_height(h, strength):
    """Tangent-space normal map from a height field (wraps at the edges, so it tiles)."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.dstack([-dx, dy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


def save_normal(name, h, strength):
    Image.fromarray((normal_from_height(h, strength) * 255).astype(np.uint8), 'RGB').save(os.path.join(OUT, name), quality=92)


def tint(v, c0, c1):
    v = v[..., None]
    return np.array(c0) * (1 - v) + np.array(c1) * v


N = 1024

# Concrete: soft large-scale mottling, weathering stains and fine pores.
big, mid, fine = noise(N, 3.2), noise(N, 2.2), noise(N, 0.6)
stain = np.clip((noise(N, 3.6) - 0.62) * 3, 0, 1)
v = 0.55 * big + 0.3 * mid + 0.15 * fine
col = tint(v, (0.60, 0.585, 0.55), (0.80, 0.785, 0.75))
col *= (1 - 0.18 * stain)[..., None]
pores = (fine > 0.93).astype(float) * 0.25
col *= (1 - pores)[..., None]
save_rgb('concrete.jpg', col)
save_normal('concrete_n.jpg', 0.6 * mid + 0.4 * fine - pores * 0.4, 3.0)

# Painted concrete for the stepped seating decks: smoother, slightly warmer.
v = 0.6 * noise(N, 3.0) + 0.4 * noise(N, 1.2)
save_rgb('deck.jpg', tint(v, (0.66, 0.65, 0.62), (0.77, 0.76, 0.73)))

# Roof sheeting: white trapezoidal profile running across the texture, light dirt.
x = np.arange(N) / N
prof = np.clip(np.abs(((x * 8) % 1) - 0.5) * 4 - 0.6, 0, 1)  # 8 ribs per tile
h = np.tile(prof, (N, 1))
dirt = noise(N, 3.0)
col = tint(dirt * 0.5, (0.95, 0.95, 0.93), (0.80, 0.80, 0.78))
col *= (0.93 + 0.07 * h)[..., None]
save_rgb('roof.jpg', col)
save_normal('roof_n.jpg', h, 6.0)

# Brick pavers for the plaza: 0.2 x 0.1 m bricks in a stretcher bond, tile = 4 m.
yy, xx = np.mgrid[0:N, 0:N] / N * 4.0
row = np.floor(yy / 0.1)
bx = (xx + (row % 2) * 0.1) % 0.2
by = yy % 0.1
joint = (np.minimum(bx, 0.2 - bx) < 0.006) | (np.minimum(by, 0.1 - by) < 0.006)
brick_id = (np.floor((xx + (row % 2) * 0.1) / 0.2) * 131 + row * 17) % 97
shade = 0.92 + 0.08 * ((brick_id * 0.37) % 1)
col = tint(noise(N, 1.5) * 0.6 + 0.2, (0.50, 0.48, 0.45), (0.63, 0.61, 0.57)) * shade[..., None]
col *= (0.9 + 0.1 * noise(N, 3.5))[..., None]
col[joint] = (0.36, 0.35, 0.33)
save_rgb('paving.jpg', col)
save_normal('paving_n.jpg', (~joint).astype(float) * 0.5 + noise(N, 1.0) * 0.1, 2.0)

# Asphalt.
v = noise(N, 0.4) * 0.5 + noise(N, 2.5) * 0.5
save_rgb('asphalt.jpg', tint(v, (0.17, 0.17, 0.18), (0.30, 0.30, 0.31)))

# Bank grass for the embankments (tile = 4 m).
v = noise(N, 2.4) * 0.6 + noise(N, 0.8) * 0.4
col = tint(v, (0.20, 0.33, 0.12), (0.38, 0.52, 0.22))
dry = np.clip((noise(N, 3.0) - 0.6) * 2.5, 0, 1)[..., None]
col = col * (1 - dry * 0.5) + np.array((0.52, 0.48, 0.30)) * dry * 0.5
save_rgb('lawn.jpg', col)

# General-admission terrace: shallow concrete steps every 0.8 m with a dark bench strip.
yy = np.arange(N) / N * 4.0
step = (yy % 0.8) / 0.8
band = np.tile(((step > 0.15) & (step < 0.3)).astype(float), (N, 1)).T
edge = np.tile((step > 0.94).astype(float), (N, 1)).T
v = 0.6 * noise(N, 2.6) + 0.4 * noise(N, 0.8)
col = tint(v, (0.62, 0.60, 0.56), (0.74, 0.72, 0.68))
col = col * (1 - band[..., None]) + np.array((0.36, 0.27, 0.19)) * band[..., None]
col *= (1 - edge * 0.35)[..., None]
save_rgb('terrace.jpg', col)
save_normal('terrace_n.jpg', -np.tile(step, (N, 1)).T, 4.0)

# Building facade: glazing bays with spandrels; a matching night version with lit windows.
W = 512
img = np.zeros((W, W, 3))
lit = np.zeros((W, W, 3))
img[:] = (0.42, 0.45, 0.47)
cols_, rows_ = 8, 4
for r in range(rows_):
    y0 = r * W // rows_
    img[y0:y0 + 10] = (0.72, 0.73, 0.72)  # slab edge
    for c in range(cols_):
        x0 = c * W // cols_
        g = np.linspace(0.45, 0.22, W // rows_ - 26)[:, None]
        img[y0 + 16:y0 + W // rows_ - 10, x0 + 4:x0 + W // cols_ - 4] = np.dstack([g * 0.75, g * 0.9, g * 1.05])
        if rng.random() < 0.55:
            lit[y0 + 16:y0 + W // rows_ - 10, x0 + 4:x0 + W // cols_ - 4] = (1.0, 0.82 + rng.random() * 0.1, 0.6 + rng.random() * 0.2)
save_rgb('facade.jpg', img)
save_rgb('facade_lit.jpg', lit)

# Outside walls of the stands: 8 m wide x 32 m tall, ground at the bottom of the image.
# Columns every 8 m, a floor slab every 4.5 m, gated openings at ground level,
# precast panels with joints and ribbon windows above.
EW, EH = 512, 2048
px = 8 / EW
yy, xx = np.mgrid[0:EH, 0:EW]
h = (EH - 1 - yy) * px          # metres above the ground
x = xx * px
base = noise(EH, 2.6, EW) * 0.5 + noise(EH, 0.8, EW) * 0.5
col = tint(base, (0.66, 0.64, 0.60), (0.78, 0.76, 0.72))
hgt = np.zeros((EH, EW))
storey = h % 4.5
slab = storey < 0.45
column = (x < 0.35) | (x > 7.65)
ground = h < 4.0
opening = ground & ~column & (h > 0.15) & (h < 3.4) & (x > 0.8) & (x < 7.2)
bars = opening & ((x * 10).astype(int) % 2 == 0) & (((x * 10) % 1) < 0.25)
win = ~ground & ~column & ~slab & (storey > 1.6) & (storey < 2.6) & (x > 0.6) & (x < 7.4)
joint = ~ground & ~column & ~slab & ((np.abs(((x - 0.35) % 1.83) - 0.0) < 0.02) | (np.abs(storey - 3.4) < 0.02))
col[slab] *= 1.06
col[column] *= 1.04
col[opening] = (0.16, 0.16, 0.17)
col[bars] = (0.32, 0.33, 0.34)
glassv = np.linspace(0.36, 0.22, EH)[:, None].repeat(EW, 1)
col[win] = np.dstack([glassv * 0.8, glassv * 0.9, glassv * 1.05])[win]
col[joint] *= 0.7
streak = np.clip((noise(EH, 3.0, EW) - 0.55) * 2, 0, 1) * (1 - np.clip(storey / 4.5, 0, 1))
col *= (1 - 0.12 * streak)[..., None]
hgt[slab | column] = 1
hgt[opening | win] = -1
hgt[joint] = -0.5
save_rgb('exterior.jpg', col)
save_normal('exterior_n.jpg', hgt, 1.5)

# Main field: one texture over the whole oval, with mowing stripes along and across the pitch.
FW, FH = 4096, 3072
RX, RZ = FA - 2.5, FB - 2.5
xs = (np.arange(FW) + 0.5) / FW * 2 * RX - RX
zs = (np.arange(FH) + 0.5) / FH * 2 * RX * FH / FW - RX * FH / FW
X, Z = np.meshgrid(xs, zs)
u = X * math.cos(PA) + Z * math.sin(PA)   # along the pitch
w = -X * math.sin(PA) + Z * math.cos(PA)  # across it
stripe = ((np.floor(u / 5.6) % 2) * 2 - 1) * 0.055 + ((np.floor(w / 5.6) % 2) * 2 - 1) * 0.022
g = noise(FH, 2.2, FW) * 0.55 + noise(FH, 0.7, FW) * 0.45
col = tint(g, (0.17, 0.36, 0.11), (0.29, 0.50, 0.18))
col *= (1 + stripe)[..., None]
# Square: the strip of pitches around the middle is shorter and paler.
sq = np.clip(1.5 - np.maximum(np.abs(u) / 15, np.abs(w) / 13), 0, 1)
col = col * (1 - 0.35 * sq[..., None]) + np.array((0.42, 0.52, 0.26)) * 0.35 * sq[..., None]
# Bowlers' run-ups worn at both ends.
for e in (-1, 1):
    d = np.hypot((u - e * 13.5) / 3.0, w / 1.6)
    wear = np.clip(1 - d, 0, 1) ** 1.5 * 0.5
    col = col * (1 - wear[..., None]) + np.array((0.50, 0.45, 0.30)) * wear[..., None]
# 30-yard circle as dashes.
ring = np.hypot(u / 30, w / 27.4)
ang = np.arctan2(w / 27.4, u / 30)
dash = (np.abs(ring - 1) < 0.0042) & (((ang / (2 * math.pi) * 56) % 1) < 0.5)
col[dash] = (0.93, 0.93, 0.90)
save_rgb('field.jpg', col, 90)

# Pitch strip (3.6 x 22 m): dry, rolled clay with crease lines; long axis is v.
PW, PH = 256, 1536
pv = noise(PH, 2.0, PW) * 0.6 + noise(PH, 0.5, PW) * 0.4
col = tint(pv, (0.66, 0.57, 0.40), (0.82, 0.73, 0.54))
yy = (np.arange(PH)[:, None] + 0.5) / PH * 22 - 11
xx = (np.arange(PW)[None, :] + 0.5) / PW * 3.6 - 1.8
for e in (-1, 1):
    wear = np.clip(1 - np.hypot(xx / 0.9, (yy - e * 8.6) / 2.2), 0, 1)
    col = col * (1 - 0.35 * wear[..., None]) + np.array((0.48, 0.38, 0.24)) * 0.35 * wear[..., None]
grass_edge = np.clip((np.abs(xx) - 1.45) / 0.35, 0, 1)
col = col * (1 - grass_edge[..., None] * 0.6) + np.array((0.38, 0.48, 0.24)) * grass_edge[..., None] * 0.6
white = np.zeros((PH, PW), bool)
for e in (-1, 1):
    y0 = e * 10.06
    yp = y0 - e * 1.22  # popping crease
    white |= np.abs(yy - yp) < 0.025
    white |= (np.abs(yy - y0) < 0.025) & (np.abs(xx) < 1.32)
    for x in (-1.32, 1.32):
        white |= (np.abs(xx - x) < 0.025) & (np.abs(yy - y0) < 1.22 + 0.6) & (np.sign(yy - y0) != e)
col[np.broadcast_to(white, col.shape[:2])] = (0.97, 0.97, 0.94)
save_rgb('pitch.jpg', col, 90)

print('textures written to', OUT)

# Night version of the stand exteriors: some ribbon windows lit, gates lit warm.
# Same layout as exterior.jpg (the website uses it as an emissive map).
lit = np.zeros((EH, EW, 3))
storey_no = (h // 4.5).astype(int)
ex = np.mgrid[0:EH, 0:EW][1] * px  # metres across the bay (x was reused above)
seg = np.clip(((ex - 0.6) / 6.8 * 4).astype(int), 0, 3)  # four panes per bay
for k in range(8):
    for j in range(4):
        if rng.random() < 0.55:
            m = win & (storey_no == k) & (seg == j)
            lit[m] = np.array((1.0, 0.84, 0.6)) * (0.6 + 0.4 * rng.random())
lit[opening & ~bars] = (1.0, 0.78, 0.5)
lit[opening & bars] = (0.35, 0.28, 0.2)
save_rgb('exterior_lit.jpg', lit * 0.9)
