"""Procedural, photo-like material textures for the HOKKAI 3D hall."""
import numpy as np
from PIL import Image, ImageFilter
from scipy.ndimage import gaussian_filter, map_coordinates
import os, sys

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)


def tile_noise(n, freq, seed):
    """Seamless value noise: random grid at `freq`, bicubic-upsampled with wrap."""
    r = np.random.default_rng(seed)
    g = r.random((freq, freq))
    g = np.tile(g, (3, 3))
    big = np.array(Image.fromarray((g * 255).astype(np.uint8)).resize((n * 3, n * 3), Image.BICUBIC), dtype=np.float32) / 255
    return big[n:2 * n, n:2 * n]


def fbm(n, base=4, octaves=6, seed=0, gain=0.5):
    out = np.zeros((n, n), np.float32); amp = 1; tot = 0
    for o in range(octaves):
        out += amp * tile_noise(n, base * 2 ** o, seed + o * 31); tot += amp; amp *= gain
    return out / tot


def warp(field, dx, dy, s):
    n = field.shape[0]
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    return map_coordinates(field, [(yy + dy * s) % n, (xx + dx * s) % n], order=1, mode='wrap')


def save(a, name, q=88):
    a = np.clip(a, 0, 1)
    Image.fromarray((a * 255).astype(np.uint8)).save(os.path.join(OUT, name), quality=q, method=6)


def marble(n, base_col, vein_col, vein2_col, seed, vein_scale=2, sharp=9, cloud=0.08, gold=0.0):
    n1 = fbm(n, 2, 6, seed, gain=0.42)
    n2 = fbm(n, 2, 5, seed + 100, gain=0.4)
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32) / n
    # domain-warped sine bands -> branching veins
    t = (xx * 0.6 + yy * 1.0) * vein_scale * np.pi * 2 + n1 * 3.2 + n2 * 1.6
    v = np.abs(np.sin(t))
    veins = np.power(1 - v, sharp)                    # thin, crisp veins
    soft = np.power(1 - v, 2.2) * 0.35                # halo around veins
    t2 = (xx * 1.3 - yy * 0.4) * (vein_scale + 1) * np.pi * 2 + fbm(n, 3, 6, seed + 7, gain=0.55) * 5
    fine = np.power(1 - np.abs(np.sin(t2)), 26) * 0.55
    cl = (fbm(n, 6, 5, seed + 50) - 0.5) * cloud
    base = np.array(base_col, np.float32)[None, None] / 255
    vc = np.array(vein_col, np.float32)[None, None] / 255
    vc2 = np.array(vein2_col, np.float32)[None, None] / 255
    img = base + cl[..., None]
    img = img * (1 - soft[..., None]) + vc2 * soft[..., None]
    img = img * (1 - veins[..., None]) + vc * veins[..., None]
    img = img * (1 - fine[..., None]) + vc2 * fine[..., None]
    if gold:
        g = np.power(1 - np.abs(np.sin(t * 0.5 + 1.3)), 40) * gold
        img = img * (1 - g[..., None]) + np.array([196, 160, 104], np.float32)[None, None] / 255 * g[..., None]
    return img


N = 1024

# --- Calacatta (white marble, grey + faint gold veins) ---
cal = marble(N, (242, 238, 232), (160, 154, 146), (214, 208, 200), 11, vein_scale=1, sharp=9, cloud=0.04, gold=0.35)
save(cal, 'calacatta.webp')

# --- Verde (pale pistachio honed marble) ---
ver = marble(N, (190, 205, 185), (236, 240, 230), (160, 178, 154), 23, vein_scale=2, sharp=10, cloud=0.1)
save(ver, 'verde.webp')

# --- Nero / emperador (dark chocolate marble with cream veins) ---
nero = marble(N, (58, 36, 26), (214, 186, 150), (96, 64, 46), 37, vein_scale=2, sharp=11, cloud=0.12)
save(nero, 'emperador.webp')

# --- Crema marfil (warm cream marble) ---
crema = marble(N, (226, 208, 182), (176, 150, 116), (206, 186, 158), 41, vein_scale=1, sharp=8, cloud=0.08)
save(crema, 'crema.webp')

# --- ICE floor: diagonal checker of calacatta + verde, 2x2 tiles per texture with grout ---
def checker_floor(a, b, n=N, grout=(205, 200, 192), gw=3):
    out = np.zeros((n, n, 3), np.float32)
    h = n // 2
    out[:h, :h] = a[:h, :h]; out[h:, h:] = a[h:, h:]
    out[:h, h:] = b[:h, h:]; out[h:, :h] = b[h:, :h]
    gcol = np.array(grout, np.float32) / 255
    for k in (0, h):
        out[k:k + gw, :] = gcol; out[:, k:k + gw] = gcol
        out[(k - gw) % n:(k - gw) % n + gw, :] = gcol * .97; out[:, (k - gw) % n:(k - gw) % n + gw] = gcol * .97
    # subtle per-tile tone shift so it doesn't look printed
    for (y, x), s in zip([(0, 0), (0, h), (h, 0), (h, h)], rng.normal(0, .015, 4)):
        out[y:y + h, x:x + h] += s
    return out
calf = marble(N, (243, 239, 233), (186, 180, 172), (222, 216, 208), 12, vein_scale=1, sharp=12, cloud=0.035, gold=0.2)
verf = marble(N, (196, 210, 190), (230, 236, 226), (176, 192, 170), 24, vein_scale=2, sharp=13, cloud=0.08)
save(checker_floor(calf, verf), 'floor-ice.webp')

# --- wood grain (for walnut / oak) ---
def wood(n, w, h, dark, light, seed, rings=26, figure=1.0):
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
    nz = np.array(Image.fromarray((fbm(max(w, h), 3, 6, seed) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255
    nz2 = np.array(Image.fromarray((fbm(max(w, h), 8, 5, seed + 3) * 255).astype(np.uint8)).resize((w, h), Image.BICUBIC), np.float32) / 255
    t = xx / w * rings + nz * 1.6 * figure + np.sin(yy / h * np.pi * 2 + nz * 2) * 0.25
    ring = 0.5 + 0.5 * np.sin(t * np.pi * 2)
    ring = np.power(ring, 3)
    pores = (np.array(Image.fromarray((np.random.default_rng(seed).random((h // 6 + 1, w)) * 255).astype(np.uint8)).resize((w, h), Image.BILINEAR), np.float32) / 255)
    m = 0.55 * ring + 0.3 * nz2 + 0.15 * pores
    d = np.array(dark, np.float32) / 255; l = np.array(light, np.float32) / 255
    return d[None, None] * m[..., None] + l[None, None] * (1 - m[..., None])

# walnut panel (vertical grain), seamless-ish vertically
wal = wood(512, 512, 1024, (52, 30, 18), (118, 76, 46), 5, rings=22, figure=1.4)
save(wal, 'walnut.webp')

# --- CHOC floor: herringbone oak parquet (seamless: 8 plank widths per tile) ---
def herringbone(n=N):
    from PIL import Image as I
    Wp = n // 8; Lp = Wp * 4
    strip = wood(Lp * 6, Lp * 6, Wp * 3, (64, 38, 22), (150, 100, 62), 9, rings=6, figure=0.5)
    strip = np.transpose(wood(Wp * 3, Wp * 3, Lp * 6, (64, 38, 22), (150, 100, 62), 9, rings=5, figure=0.5), (1, 0, 2))
    canvas = np.zeros((n, n, 3), np.float32)
    r = np.random.default_rng(4)
    def plank():
        x = r.integers(0, strip.shape[1] - Lp); y = r.integers(0, strip.shape[0] - Wp)
        p = strip[y:y + Wp, x:x + Lp].copy() * (1 + r.normal(0, .07))
        if r.random() < .5: p = p[:, ::-1]
        # bevelled edges
        yy, xx = np.mgrid[0:Wp, 0:Lp]
        e = np.minimum(np.minimum(yy, Wp - 1 - yy), np.minimum(xx, Lp - 1 - xx)).astype(np.float32)
        p *= (0.6 + 0.4 * np.clip(e / 3.0, 0, 1))[..., None]
        return p
    def put(img, x0, y0):
        h, w = img.shape[:2]
        ys = (np.arange(y0, y0 + h) % n); xs = (np.arange(x0, x0 + w) % n)
        canvas[np.ix_(ys, xs)] = img
    for m in range(-4, 6):
        for i in range(-10, 20):
            ox, oy = i * Wp + m * Lp, i * Wp - m * Lp
            put(plank(), ox, oy)
            put(np.transpose(plank(), (1, 0, 2)), ox + Lp, oy - (Lp - Wp))
    return canvas
save(herringbone(), 'floor-choc.webp')

# --- plaster (subtle limewash) greyscale, used as a tinted map ---
pl = 0.86 + (fbm(512, 3, 6, 60) - 0.5) * 0.18 + (fbm(512, 24, 3, 61) - 0.5) * 0.05
save(np.repeat(pl[..., None], 3, 2), 'plaster.webp')

# --- flute normal map (vertical reeding), 256 x 64 tile = one flute every 64px ---
def flute_normal(w=256, h=64, flutes=4):
    x = np.linspace(0, flutes * np.pi * 2, w, endpoint=False)
    # rounded reeds: |sin|-ish profile
    prof = np.sqrt(np.clip(np.abs(np.sin(x / 2)), 0, 1))
    dx = np.gradient(prof) * w / (flutes * 2.2)
    nx = -dx; ny = np.zeros_like(nx); nz = np.ones_like(nx)
    l = np.sqrt(nx ** 2 + ny ** 2 + nz ** 2)
    n = np.stack([nx / l, ny / l, nz / l], -1)
    n = np.tile(n[None], (h, 1, 1))
    return n * 0.5 + 0.5
save(flute_normal(), 'flute-n.webp', q=95)
# colour version of the reeding (mipmaps average it cleanly at a distance, no shimmer)
x = np.linspace(0, 4 * np.pi * 2, 256, endpoint=False)
shade = 0.86 + 0.14 * np.sqrt(np.clip(np.abs(np.sin(x / 2)), 0, 1)) - 0.1 * (np.abs(np.sin(x / 2)) < 0.12)
save(np.repeat(np.tile(shade[None], (8, 1))[..., None], 3, 2), 'flute-c.webp', q=95)

# --- cream micro-texture normal map (for gelato / foam) ---
def noise_normal(n=256, strength=2.2, seed=90, base=8):
    hgt = fbm(n, base, 5, seed)
    gy, gx = np.gradient(hgt)
    nx = -gx * strength * n / 16; ny = -gy * strength * n / 16; nz = np.ones_like(nx)
    l = np.sqrt(nx ** 2 + ny ** 2 + nz ** 2)
    return np.stack([nx / l, ny / l, nz / l], -1) * 0.5 + 0.5
save(noise_normal(), 'cream-n.webp', q=95)
save(noise_normal(256, 4.0, 91, 16), 'cocoa-n.webp', q=95)

# --- soft blob shadow ---
yy, xx = np.mgrid[-1:1:256j, -1:1:256j]
d = np.sqrt(xx ** 2 + yy ** 2)
a = np.clip(1 - d, 0, 1) ** 2.2
img = np.zeros((256, 256, 4), np.uint8); img[..., 3] = (a * 255).astype(np.uint8)
Image.fromarray(img).save(os.path.join(OUT, 'shadow.png'))
print('done')
