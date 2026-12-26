"""Relight one river picture as day, dusk and night, so all three line up exactly.

Each picture is divided by its own light (a smooth fit of the sky, the usual
brightness of each row of water, one warm colour for the ground). What is left
is only shape and texture, and that is lit again with a new sky.

  python3 -m venv /tmp/light && /tmp/light/bin/pip install numpy pillow scipy
  /tmp/light/bin/python scripts/light.py
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as blur, median_filter

WEB = Path(__file__).parent.parent / "apps/web/public"


def linear(c):
    c = np.asarray(c, float)
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def screen(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def rgb(h):
    return np.array([int(h[i : i + 2], 16) / 255 for i in (1, 3, 5)])


def lum(c):
    return c @ np.array([0.2126, 0.7152, 0.0722])


# Colours match the sky gradients of .scene and .tint in style.css. "land" lights the ground.
LIGHTS = {
    "day": dict(high="#fbf3e6", low="#f7cdb8", sea="#edbda9", near="#c99e90", land="#f0b795", tint=1.0, dark=1.0, lamps=0.0, glint=0.8),
    "dusk": dict(high="#59567c", low="#e39a80", sea="#c98578", near="#584660", land="#a06a72", tint=0.75, dark=1.3, lamps=0.55, glint=0.6),
    "night": dict(high="#0b1b22", low="#143a4f", sea="#123344", near="#0c2029", land="#34586b", tint=0.3, dark=1.35, lamps=1.0, glint=0.0),
}
SCENES = {
    # The first picture keeps its own day.
    "river": dict(src="river/day.jpg", out=("", "river/dusk.jpg", "river/night.jpg"),
        horizon=0.876, sun=(0.424, 0.795), moon=0.757, boat=(0.77, 0.955), land=[], lamps=None),
    "bench": dict(src="2026.jpg", out=("river/bench-day.jpg", "river/bench-dusk.jpg", "river/bench-night.jpg"),
        horizon=0.697, sun=(0.482, 0.613), moon=0.482, boat=(0.10, 0.275),
        land=[
            [(0, .938), (.06, .925), (.12, .915), (.2, .902), (.28, .888), (.4, .871), (.5, .858), (.575, .85), (.7, .84), (.83, .834), (.9, .8), (1.01, .8), (1.01, 1.01), (0, 1.01)],
            [(.566, .772), (.58, .77), (.82, .77), (.829, .78), (.828, .796), (.815, .801), (.816, .86), (.822, .9), (.76, .9), (.765, .86), (.762, .805), (.622, .802), (.622, .86), (.626, .9), (.572, .9), (.575, .802), (.566, .795)],
            [(.70, .771), (.706, .753), (.741, .756), (.739, .771)],
            [(.90, .5), (.9, .62), (.886, .72), (.86, .78), (.82, .835), (1.01, .84), (1.01, .5)],
        ],
        lamps=0.661),
}


def fit_sky(im, horizon, sun):
    """The sky as it would be with nothing in front of it."""
    H, W, _ = im.shape
    y, x = np.mgrid[0:H, 0:W]
    x, y = x / W, y / H
    halo = np.exp(-(((x - sun[0]) / 0.09) ** 2 + ((y - sun[1]) / 0.13) ** 2))
    wide = np.exp(-(((x - sun[0]) / 0.3) ** 2 + ((y - sun[1]) / 0.3) ** 2))
    v = np.minimum(y, horizon)
    A = np.stack([np.ones_like(x), x, x * x, v, v * v, v**3, x * v, halo, wide], -1)
    disc = np.hypot((x - sun[0]) * W / H, y - sun[1]) < 0.035
    ok = (y < horizon - 0.02) & ~disc
    small = np.zeros_like(ok)
    small[::4, ::4] = True
    L = np.log(im + 1e-4)
    for _ in range(12):
        use = ok & small
        c = np.linalg.lstsq(A[use], L[use], rcond=None)[0]
        fit = A @ c
        ok = (y < horizon - 0.02) & ~disc & (lum(L - fit) > -0.05)
    return np.exp(fit)


def render(name, s):
    src = Image.open(WEB / s["src"]).convert("RGB")
    im = linear(np.asarray(src) / 255)
    H, W, _ = im.shape
    yy, xx = np.mgrid[0:H, 0:W]
    x, y = xx / W, yy / H
    hz, sun = s["horizon"], s["sun"]
    px = W / 1122
    rng = np.random.default_rng(7)
    sky = np.minimum(im / fit_sky(im, hz, sun), 1.04)
    hole = np.clip(2.2 - np.hypot((x - sun[0]) * W / H, y - sun[1]) / 0.024, 0, 1)[..., None]
    sky = sky * (1 - hole) + hole
    # Each row of water against its usual brightness.
    clear = (np.abs(x[0] - sun[0]) > 0.07) & ((x[0] < s["boat"][0]) | (x[0] > s["boat"][1])) & (x[0] < (0.55 if s["land"] else 1))
    row = np.median(im[:, clear], 1)
    last = int(H * (0.86 if s["land"] else 1))
    row[last:] = row[last - 1]
    row = np.stack([blur(row[:, k], 7 * px, mode="nearest") for k in range(3)], -1)
    first = int(H * hz) + int(12 * px)
    row[:first] = row[first]
    sea = im / row[:, None]
    column = np.exp(-(((x - sun[0]) / (0.045 + 0.02 * (y - hz))) ** 4))[..., None]
    usual = np.stack([blur(sea[..., k], (16 * px, 9 * px)) for k in range(3)], -1)
    calm = sea * (1 - column) + (sea / np.maximum(usual, 1)) * column
    glitter = np.clip(lum(sea) - 1.05, 0, 3)
    land = Image.new("L", (W * 2, H * 2))
    for shape in s["land"]:
        ImageDraw.Draw(land).polygon([(a * W * 2, b * H * 2) for a, b in shape], fill=255)
    land = blur(np.asarray(land.resize((W, H), Image.LANCZOS)) / 255.0, 1.2 * px)
    if s["land"]:
        # Higher up, the trunk melts into its branches with no edge to follow.
        land = np.maximum(land, np.clip((x - 0.86) / 0.06, 0, 1) * np.clip((0.52 - y) * 100, 0, 1))
    land = land[..., None]
    water = np.clip((y - hz) * H / (2 * px) + 0.5, 0, 1)[..., None]
    # Lamps on the bridge and the far shore, found where they exist.
    R = im[..., 0]
    if s["lamps"] is None:
        lamp = np.clip(R - median_filter(R, int(13 * px)) - 0.05, 0, 1) * (im[..., 0] > 2.2 * im[..., 2])
        lamp *= (y > hz - 0.06) & (y < hz + 0.002)
    else:
        lamp = np.zeros((H, W))
        for i in range(64):
            a = 0.005 + i * 0.0098 + rng.uniform(-0.002, 0.002)
            b = s["lamps"] + (0.004 + a * 0.012 if a < 0.35 else 0.021 + rng.uniform(-0.004, 0.004))
            if a > 0.35 and rng.random() < 0.35:
                continue
            lamp[int(b * H), int(a * W)] = rng.uniform(2, 13)
        lamp = blur(lamp, 1.0 * px)
    bloom = lamp * 1.2 + blur(lamp, 2.2 * px) * 2.2 + blur(lamp, 8 * px) * 3
    line = blur(lamp.sum(0), 1.6 * px)
    drop = np.clip(y - hz, 0, 1)
    texture = np.clip(lum(calm) - 0.86, 0, 0.5) * 3
    streak = line[None] * np.exp(-drop / 0.05) * (drop > 0) * texture * (1 - land[..., 0])
    for (light, l), out in zip(LIGHTS.items(), s["out"]):
        if not out:
            continue
        t = np.clip((y - 0.2) / (hz - 0.05 - 0.2), 0, 1)[..., None]
        above = linear(rgb(l["high"]) * (1 - t) + rgb(l["low"]) * t)
        d = np.clip((y - hz) / (1 - hz if not s["land"] else 0.2), 0, 1)[..., None]
        below = linear(rgb(l["sea"]) * (1 - d) + rgb(l["near"]) * d)
        glow = np.exp(-(((x - sun[0]) / 0.3) ** 2 + ((y - hz) / 0.13) ** 2))[..., None]
        if light == "day":
            above = above + glow * linear(rgb("#ff9c4a")) * 0.22
        if light == "dusk":
            above = above + glow * linear(rgb("#ff8a3c")) * 0.5
            below = below + glow * linear(rgb("#ff8a3c")) * 0.16

        def shade(r, power):
            grey = lum(np.clip(r, 0, 4))[..., None]
            return np.clip(grey + (r - grey) * l["tint"], 0, 4) ** power

        a = above * shade(sky, l["dark"])
        w = below * shade(calm + (sea - calm) * l["glint"], 1.15)
        # Leaves, stone and bark keep a little of their own colour.
        warm = linear(rgb("#f6b48c"))
        g = linear(rgb(l["land"])) * shade(im / warm, 1.0 if light == "day" else 1.08)
        pic = (a * (1 - water) + w * water) * (1 - land) + g * land
        if light == "day":
            disc = np.clip((0.021 - np.hypot((x - sun[0]) * W / H, y - sun[1])) * H / 2, 0, 1)[..., None]
            pic = pic * (1 - disc) + linear(rgb("#fff3c4")) * disc
        if light == "night":
            path = np.exp(-(((x - s["moon"]) / (0.02 + 0.05 * drop)) ** 2))
            silver = np.minimum(glitter, 1.4) * path * (drop > 0)
            pic = pic + silver[..., None] * linear(rgb("#f3ecd2")) * 0.5 * (1 - land)
        pic = pic + ((bloom * (1 - land[..., 0]) + streak * (0.5 if s["lamps"] is None else 0.3)) * l["lamps"])[..., None] * linear(rgb("#ffb35c"))
        # A breath of grain keeps the dark sky from banding.
        grain = rng.normal(0, 0.9 / 255, (H, W, 1))
        Image.fromarray((np.clip(screen(pic) + grain, 0, 1) * 255 + 0.5).astype("uint8")).save(
            WEB / out, quality=88, optimize=True, progressive=True)
        print(out, (WEB / out).stat().st_size)


for name, scene in SCENES.items():
    render(name, scene)
