#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Generate KarYar PWA icons (PNG) from a simple vector-like drawing.

Run: python scripts/make-icons.py
Out: packaging/pwa/icons/{icon-192,icon-512,icon-maskable-512,apple-touch-icon-180,favicon-32}.png
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "packaging" / "pwa" / "icons"
OUT.mkdir(parents=True, exist_ok=True)

FONT_CANDIDATES = [
    r"C:\Windows\Fonts\tahomabd.ttf",
    r"C:\Windows\Fonts\tahoma.ttf",
    r"C:\Windows\Fonts\segoeuib.ttf",
    r"C:\Windows\Fonts\arialbd.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]


def pick_font(size):
    for f in FONT_CANDIDATES:
        if Path(f).exists():
            try:
                return ImageFont.truetype(f, size)
            except Exception:
                continue
    return ImageFont.load_default()


def gradient(size, c1=(79, 70, 229), c2=(124, 92, 255)):
    img = Image.new("RGB", (size, size))
    px = img.load()
    for y in range(size):
        for x in range(size):
            t = (x + y) / (2 * size - 2)
            px[x, y] = (
                int(c1[0] + (c2[0] - c1[0]) * t),
                int(c1[1] + (c2[1] - c1[1]) * t),
                int(c1[2] + (c2[2] - c1[2]) * t),
            )
    return img


def rounded_mask(size, radius):
    m = Image.new("L", (size, size), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([0, 0, size - 1, size - 1], radius=radius, fill=255)
    return m


def draw_icon(size, maskable=False):
    scale = 2  # supersample
    S = size * scale
    g = gradient(S)
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    if maskable:
        img.paste(g, (0, 0))
    else:
        img.paste(g, (0, 0), rounded_mask(S, int(S * 0.22)))

    d = ImageDraw.Draw(img)
    # letter "ک" (U+06A9)
    font = pick_font(int(S * (0.52 if maskable else 0.60)))
    ch = "\u06a9"
    bbox = d.textbbox((0, 0), ch, font=font)
    w, h = bbox[2] - bbox[0], bbox[3] - bbox[1]
    x = (S - w) / 2 - bbox[0]
    y = (S - h) / 2 - bbox[1] - S * 0.01
    # soft shadow
    d.text((x + S * 0.012, y + S * 0.018), ch, font=font, fill=(20, 16, 60, 90))
    d.text((x, y), ch, font=font, fill=(255, 255, 255, 255))
    return img.resize((size, size), Image.LANCZOS)


def main():
    targets = [
        ("icon-192.png", 192, False),
        ("icon-512.png", 512, False),
        ("icon-maskable-512.png", 512, True),
        ("apple-touch-icon-180.png", 180, True),
        ("favicon-32.png", 32, False),
    ]
    for name, size, maskable in targets:
        img = draw_icon(size, maskable)
        img.save(OUT / name)
        print(f"  + {name:<26} {size}x{size}")

    # Windows .ico (multi-size) for shortcuts / installer
    ico = draw_icon(256, False)
    ico_path = OUT / "karyar.ico"
    ico.save(ico_path, sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
    print(f"  + {'karyar.ico':<26} multi-size")


if __name__ == "__main__":
    main()
