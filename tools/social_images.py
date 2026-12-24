"""
Link-preview images (Open Graph / Twitter cards) for the site's pages.

Writes 1200x630 JPEGs to assets/img/social/<id>.jpg. JPEG rather than WebP because
some apps that show link previews (LinkedIn, some messengers) don't read WebP.

Usage (from the repo root):
    python tools/social_images.py            # build missing ones
    python tools/social_images.py --force    # rebuild all

Each entry: id, src, and "center" [x, y] (fractions of the original) plus "zoom"
(1 = the largest 1.905:1 box that fits; 2 = half that size), or "fit": true to show
the whole image, padded at the sides with the color of its edges. Sources are read
only. A src starting with "@repo/" is read from inside the repo, "@originals/"
from the gitignored _originals/ folder, anything else from Astrophotography/Finals.
"""

import argparse
from pathlib import Path

from PIL import Image

from optimize_images import to_srgb_rgb

Image.MAX_IMAGE_PIXELS = None

REPO = Path(__file__).resolve().parent.parent
FINALS = (REPO / "../../Astrophotography/Finals").resolve()
OUT = REPO / "assets/img/social"
W, H = 1200, 630

IMAGES = [
    # home, about, research and the other general pages
    {"id": "site", "src": "Nebulae/heart2.png", "center": [0.5, 0.5], "zoom": 1.0},
    {"id": "andromeda", "src": "@repo/assets/img/andromeda26/stars_removed.webp", "fit": True},
    {"id": "astrophotography", "src": "Nebulae/Orion M42.jpg", "center": [0.5, 0.5], "zoom": 1.0},
    {"id": "galaxies", "src": "Galaxies/Markarian's Chain.jpg", "center": [0.5, 0.5], "zoom": 1.0},
    {"id": "science", "src": "Nebulae/Eastern Veil.jpg", "center": [0.5, 0.5], "zoom": 1.0},
    {"id": "equipment", "src": "Nebulae/Rosette.jpg", "center": [0.5, 0.5], "zoom": 1.0},
    {"id": "research", "src": "@repo/_originals/pages/grating-sky.png", "center": [0.5, 0.5], "zoom": 1.0},
    {"id": "projects", "src": "@repo/_originals/pages/pcb-board.jpg", "center": [0.5, 0.5], "zoom": 1.0},
    {"id": "about", "src": "@repo/_originals/pages/aurora-chicago.jpg", "center": [0.5, 0.5], "zoom": 1.0},
]


def resolve(src: str) -> Path:
    if src.startswith("@repo/"):
        return REPO / src[len("@repo/"):]
    if src.startswith("@originals/"):
        return REPO / "_originals" / src[len("@originals/"):]
    return FINALS / src


def box(size, center, zoom):
    w, h = size
    aspect = W / H
    bw = min(w, h * aspect) / zoom
    bh = bw / aspect
    cx = min(max(center[0] * w, bw / 2), w - bw / 2)
    cy = min(max(center[1] * h, bh / 2), h - bh / 2)
    return (round(cx - bw / 2), round(cy - bh / 2), round(cx + bw / 2), round(cy + bh / 2))


def fit(im):
    """the whole image at full height, centred on a background matching its left and right edges"""
    w = round(im.width * H / im.height)
    small = im.resize((w, H), Image.LANCZOS)
    strip = [small.getpixel((x, y)) for y in range(0, H, 6) for x in (1, w - 2)]
    bg = tuple(sorted(p[c] for p in strip)[len(strip) // 2] for c in range(3))   # median edge color
    canvas = Image.new("RGB", (W, H), bg)
    # feather the sides so there's no visible seam
    ramp = 60
    rise = Image.linear_gradient("L").rotate(90, expand=True).resize((ramp, H))   # 0 -> 255, left to right
    full = Image.new("L", (w, H), 255)
    full.paste(rise, (0, 0))                                     # transparent at the left edge, opaque going in
    full.paste(rise.transpose(Image.FLIP_LEFT_RIGHT), (w - ramp, 0))
    canvas.paste(small, ((W - w) // 2, 0), full)
    return canvas


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--force", action="store_true")
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    for e in IMAGES:
        dst = OUT / f"{e['id']}.jpg"
        src = resolve(e["src"])
        if dst.exists() and not args.force and dst.stat().st_mtime > src.stat().st_mtime:
            print(f"  ok       {e['id']}")
            continue
        with Image.open(src) as im:
            im = to_srgb_rgb(im)
            if e.get("fit"):
                im = fit(im)
            else:
                im = im.crop(box(im.size, e["center"], e["zoom"])).resize((W, H), Image.LANCZOS)
            im.save(dst, "JPEG", quality=84, optimize=True, progressive=True)
        print(f"  built    {e['id']:18s} {dst.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
