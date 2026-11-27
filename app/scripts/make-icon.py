"""Draws the app icon: one carved wooden house holding four seeds (a capture in Anenam).

Run: python3 scripts/make-icon.py
Writes icon.png, the Android adaptive layers, the splash image and the favicon into assets/.
Everything is drawn at 2x and scaled down for smooth edges.
"""

import math
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "assets"
SIZE = 1024
S = 2  # supersampling
W = SIZE * S

WOOD_LIGHT, WOOD_DARK = (184, 122, 60), (106, 58, 22)
BOWL_STOPS = [(0.0, (138, 84, 40)), (0.55, (76, 43, 18)), (0.88, (43, 22, 8)), (1.0, (28, 14, 5))]
LIP_DARK, LIP_LIGHT = (36, 18, 10), (224, 168, 108)
SEED_SHADES = [  # light, mid, dark (same as the board)
    ((241, 239, 231), (166, 164, 152), (92, 90, 81)),
    ((233, 236, 221), (151, 158, 136), (82, 88, 70)),
    ((239, 230, 216), (170, 153, 133), (94, 81, 68)),
]

CENTER = (512, 512)
BOWL_R = 258  # leaves a ring of wood visible inside Android's circular mask (radius ~341)
K = BOWL_R / 318  # seeds below are designed for a 318 bowl; scale them with it
SEEDS = [  # (dx, dy, rx, ry, shade, tilt°): a loose, slightly overlapping handful of four
    (-72, -66, 84, 70, 0, 18),
    (80, -40, 80, 68, 2, -28),
    (-52, 82, 82, 70, 1, -12),
    (74, 92, 78, 66, 0, 34),
]


def lerp(a, b, t):
    return tuple(round(x + (y - x) * t) for x, y in zip(a, b))


def ramp(stops, t):
    for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
        if t <= t1:
            return lerp(c0, c1, (t - t0) / (t1 - t0))
    return stops[-1][1]


def px(v):
    return v * S


def wood():
    img = Image.new("RGB", (W, W))
    d = ImageDraw.Draw(img)
    for y in range(W):  # warm top-left, darker bottom-right
        d.line([(0, y), (W, y)], fill=lerp(WOOD_LIGHT, WOOD_DARK, y / W))
    shade = Image.new("L", (W, W), 0)
    ImageDraw.Draw(shade).polygon([(W, 0), (W, W), (0, W)], fill=70)
    img = Image.composite(Image.new("RGB", (W, W), WOOD_DARK), img, shade.filter(ImageFilter.GaussianBlur(px(300))))

    grain = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    g = ImageDraw.Draw(grain)
    rnd = random.Random(7)
    for _ in range(46):  # long wavy vertical grain lines
        x0 = rnd.uniform(-40, SIZE + 40)
        amp, freq, phase = rnd.uniform(6, 22), rnd.uniform(0.003, 0.008), rnd.uniform(0, 6.28)
        pts = [(px(x0 + amp * math.sin(y * freq + phase)), px(y)) for y in range(-10, SIZE + 10, 8)]
        dark = rnd.random() < 0.75
        g.line(pts, fill=(60, 28, 8, rnd.randint(14, 34)) if dark else (255, 214, 160, rnd.randint(8, 16)),
               width=px(rnd.choice([2, 2, 3, 5])))
    img.paste(grain.filter(ImageFilter.GaussianBlur(px(1.5))), (0, 0), grain.filter(ImageFilter.GaussianBlur(px(1.5))))
    return img


def bowl(layer):
    d = ImageDraw.Draw(layer)
    cx, cy, R = px(CENTER[0]), px(CENTER[1]), px(BOWL_R)
    fx, fy = 0.12 * R, 0.36 * R  # light pools at the lower-right inside a carved bowl
    for r in range(R, 0, -1):
        t = r / R
        ox, oy = fx * (1 - t), fy * (1 - t)
        d.ellipse([cx + ox - r, cy + oy - r, cx + ox + r, cy + oy + r], fill=ramp(BOWL_STOPS, t) + (255,))
    lip = px(14)
    for a in range(0, 360):  # rim: shadowed top-left, catching light bottom-right
        k = (math.cos(math.radians(a - 45)) + 1) / 2
        d.arc([cx - R, cy - R, cx + R, cy + R], a, a + 1.6, fill=lerp(LIP_DARK, LIP_LIGHT, k) + (255,), width=lip)


def seed(layer, shadow, x, y, rx, ry, shade, tilt):
    light, mid, dark = SEED_SHADES[shade]
    sd = ImageDraw.Draw(shadow)
    sx, sy = x + 0.25 * rx, y + 0.42 * ry
    sd.ellipse([sx - rx, sy - ry, sx + rx, sy + ry], fill=(10, 5, 2, 150))

    # Draw the seed upright on its own tile, then tilt it. The highlight is placed so that,
    # after tilting, it still faces the top-left light.
    box = int(max(rx, ry) * 2.4)
    c = box / 2
    tile = Image.new("RGBA", (box, box), (0, 0, 0, 0))
    d = ImageDraw.Draw(tile)
    a = math.radians(tilt)
    lx, ly = -0.36 * rx, -0.42 * ry  # wanted highlight offset on screen
    hx, hy = lx * math.cos(a) - ly * math.sin(a), lx * math.sin(a) + ly * math.cos(a)  # in tile space
    steps = int(max(rx, ry))
    for i in range(steps, 0, -1):
        k = i / steps
        cx, cy = c + hx * (1 - k), c + hy * (1 - k)
        color = ramp([(0.0, light), (0.45, mid), (1.0, dark)], k)
        d.ellipse([cx - rx * k, cy - ry * k, cx + rx * k, cy + ry * k], fill=color + (255,))
    tile = tile.rotate(tilt, resample=Image.BICUBIC)
    layer.alpha_composite(tile, (int(x - c), int(y - c)))


def foreground():
    layer = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    bowl(layer)
    shadows = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    seeds = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    for dx, dy, rx, ry, shade, tilt in sorted(SEEDS, key=lambda s: s[1]):  # back to front
        seed(seeds, shadows, px(CENTER[0] + dx * K), px(CENTER[1] + dy * K), px(rx * K), px(ry * K), shade, tilt)
    layer.alpha_composite(shadows.filter(ImageFilter.GaussianBlur(px(10))))
    layer.alpha_composite(seeds)
    return layer


def monochrome():
    """Android 13+ themed icon: a single-colour silhouette (only alpha matters)."""
    img = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    cx, cy, R = px(CENTER[0]), px(CENTER[1]), px(BOWL_R)
    d.ellipse([cx - R, cy - R, cx + R, cy + R], outline=(255, 255, 255, 255), width=px(30))
    for dx, dy, rx, ry, *_ in SEEDS:
        x, y, rx, ry = px(CENTER[0] + dx * K), px(CENTER[1] + dy * K), px(rx * K - 5), px(ry * K - 5)
        d.ellipse([x - rx, y - ry, x + rx, y + ry], fill=(255, 255, 255, 255))
    return img


def save(img, name, size=SIZE):
    img.resize((size, size), Image.LANCZOS).save(OUT / name)
    print("wrote", name, size)


if __name__ == "__main__":
    bg = wood()
    fg = foreground()
    full = bg.convert("RGBA")
    full.alpha_composite(fg)

    save(full.convert("RGB"), "icon.png")
    save(bg, "android-icon-background.png")
    save(fg, "android-icon-foreground.png")
    save(monochrome(), "android-icon-monochrome.png")
    save(fg, "splash-icon.png")
    save(full.convert("RGB"), "favicon.png", 48)
