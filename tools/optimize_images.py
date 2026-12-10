"""
Image pipeline for the site.

Reads full-resolution originals (kept OUTSIDE the repo) and writes web-sized
WebP copies into the repo. Source files are only ever opened for reading.

Usage (from the repo root):
    python tools/optimize_images.py slides            # build one manifest
    python tools/optimize_images.py slides --force    # rebuild even if up to date
    python tools/optimize_images.py slides --prune    # also delete outputs no longer listed
    python tools/optimize_images.py --all

Each manifest in tools/manifests/<name>.json looks like:
{
  "source_root": "../../Astrophotography/Finals",   # relative to the repo root
  "out_dir": "assets/img/slides",
  "data_file": "data/slides.json",                   # list the site reads
  "widths": [960, 1600, 2560],
  "quality": 80,
  "images": [
    {"id": "andromeda", "src": "Galaxies/Andromeda/2026/Andromeda26.png",
     "title": "Andromeda Galaxy (M31)"}
  ]
}
Outputs: <out_dir>/<id>-<width>.webp for each width (never upscaled).
"""

import argparse
import io
import json
import sys
from pathlib import Path

from PIL import Image, ImageCms, ImageOps

Image.MAX_IMAGE_PIXELS = None  # astro originals can be very large

REPO = Path(__file__).resolve().parent.parent
MANIFESTS = REPO / "tools" / "manifests"
SRGB = ImageCms.createProfile("sRGB")


def to_srgb_rgb(im: Image.Image) -> Image.Image:
    """Normalize any mode (16-bit, palette, alpha, ICC-tagged) to 8-bit sRGB RGB."""
    im = ImageOps.exif_transpose(im)
    icc = im.info.get("icc_profile")
    if im.mode in ("I;16", "I;16B", "I;16L", "I"):
        im = im.point(lambda v: v / 256).convert("L")
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        bg = Image.new("RGB", im.size, (0, 0, 0))
        bg.paste(im, mask=im.split()[-1])
        im = bg
    if im.mode != "RGB":
        im = im.convert("RGB")
    if icc:
        try:
            src = ImageCms.ImageCmsProfile(io.BytesIO(icc))
            im = ImageCms.profileToProfile(im, src, SRGB, outputMode="RGB")
        except Exception:
            pass  # bad/unsupported profile: keep pixels as-is
    return im


def build(name: str, force: bool, prune: bool = False) -> None:
    mpath = MANIFESTS / f"{name}.json"
    m = json.loads(mpath.read_text(encoding="utf-8"))
    src_root = (REPO / m["source_root"]).resolve()
    out_dir = REPO / m["out_dir"]
    out_dir.mkdir(parents=True, exist_ok=True)
    widths = sorted(m.get("widths", [960, 1600, 2560]))
    quality = m.get("quality", 80)

    records, expected = [], set()
    for entry in m["images"]:
        src = src_root / entry["src"]
        if not src.is_file():
            print(f"  MISSING  {entry['src']}", file=sys.stderr)
            continue
        with Image.open(src) as probe:
            ow, oh = probe.size
        # Smaller sizes only if meaningfully smaller than the original; then the largest size.
        targets = [w for w in widths if w <= ow * 0.85] + [min(ow, widths[-1])]
        targets = sorted(set(targets))
        outs = [out_dir / f"{entry['id']}-{w}.webp" for w in targets]
        expected.update(o.name for o in outs)

        stale = force or any(
            not o.exists() or o.stat().st_mtime < src.stat().st_mtime for o in outs
        )
        if stale:
            with Image.open(src) as im:
                im = to_srgb_rgb(im)
                for w, o in zip(targets, outs):
                    h = round(oh * w / ow)
                    im.resize((w, h), Image.LANCZOS).save(
                        o, "WEBP", quality=quality, method=6
                    )
            sizes = ", ".join(f"{o.stat().st_size // 1024}KB" for o in outs)
            print(f"  built    {entry['id']:<22} {sizes}")
        else:
            print(f"  ok       {entry['id']}")

        rec = {k: v for k, v in entry.items() if k != "src"}
        rec.update(widths=targets, aspect=round(ow / oh, 4))
        records.append(rec)

    # Generated files no longer in the manifest. Only touches out_dir (repo copies), never sources.
    for f in out_dir.glob("*.webp"):
        if f.name not in expected:
            if prune:
                f.unlink()
                print(f"  pruned   {f.relative_to(REPO)}")
            else:
                print(f"  orphan   {f.relative_to(REPO)} (rerun with --prune to delete)")

    if m.get("data_file"):
        data = REPO / m["data_file"]
        data.parent.mkdir(parents=True, exist_ok=True)
        payload = {"base": "/" + m["out_dir"].strip("/") + "/", "images": records}
        data.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
        print(f"  wrote    {data.relative_to(REPO)} ({len(records)} images)")


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("manifest", nargs="?", help="manifest name in tools/manifests/")
    ap.add_argument("--all", action="store_true", help="build every manifest")
    ap.add_argument("--force", action="store_true",
                    help="rebuild even if outputs are newer (use after changing an entry's src)")
    ap.add_argument("--prune", action="store_true",
                    help="delete generated files in out_dir that the manifest no longer lists")
    a = ap.parse_args()
    names = [p.stem for p in MANIFESTS.glob("*.json")] if a.all else [a.manifest]
    if not names or names == [None]:
        ap.error("give a manifest name or --all")
    for n in names:
        print(f"[{n}]")
        build(n, a.force, a.prune)


if __name__ == "__main__":
    main()
