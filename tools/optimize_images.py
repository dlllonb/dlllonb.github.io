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

Optional per-entry keys (also allowed inside "variants"):
  "crop": [l, t, r, b]   fractions of the original to keep
  "max": 1600            largest width to write
  "quality": 85 / "lossless": true   (lossless suits plots and screenshots)
  "variants": [{"id", "src", "label", ...}]   other versions of the same image
  Animated GIFs also get <id>-anim.webp ("anim_max" width, default 960; "poster" frame for the stills).
  A src starting with "@originals/" is read from the repo's gitignored _originals/ folder.
Every other key is copied into the data file as-is.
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


def resolve(src_root: Path, src: str) -> Path:
    """'@originals/x' is read from the repo's gitignored _originals/ folder; anything else from source_root."""
    if src.startswith("@originals/"):
        return REPO / "_originals" / src[len("@originals/"):]
    return src_root / src


def frame_box(size, crop):
    """crop is [left, top, right, bottom] as fractions of the original."""
    w, h = size
    if not crop:
        return (0, 0, w, h)
    l, t, r, b = crop
    return (round(l * w), round(t * h), round(r * w), round(b * h))


def render(src: Path, stem: str, out_dir: Path, widths, opts, force: bool, expected: set) -> dict:
    """Write <stem>-<w>.webp for each width (plus <stem>-anim.webp for animated GIFs). Returns the record fields."""
    with Image.open(src) as probe:
        ow, oh = probe.size
        # only GIF/WebP/PNG can be real animations: phone JPEGs (MPO) also report extra frames (a depth map, a preview)
        frames = getattr(probe, "n_frames", 1) if probe.format in ("GIF", "WEBP", "PNG") else 1
        if probe.getexif().get(0x0112) in (5, 6, 7, 8):   # EXIF says rotated 90 degrees: to_srgb_rgb turns it upright
            ow, oh = oh, ow
    box = frame_box((ow, oh), opts.get("crop"))
    cw, ch = box[2] - box[0], box[3] - box[1]
    cap = opts.get("max", widths[-1])
    top = min(cw, cap)
    targets = sorted(set([w for w in widths if w <= cw * 0.85 and w < top] + [top]))
    outs = [out_dir / f"{stem}-{w}.webp" for w in targets]
    anim = frames > 1 and opts.get("anim", True)
    anim_w = min(cw, opts.get("anim_max", 960))
    anim_out = out_dir / f"{stem}-anim.webp"
    all_outs = outs + ([anim_out] if anim else [])
    expected.update(o.name for o in all_outs)

    quality = opts.get("quality", 80)
    save_kw = {"lossless": True, "quality": 90, "method": 6} if opts.get("lossless") else {"quality": quality, "method": 6}
    stale = force or any(not o.exists() or o.stat().st_mtime < src.stat().st_mtime for o in all_outs)
    if stale:
        with Image.open(src) as im:
            if frames > 1:
                im.seek(opts.get("poster", 0))
            still = to_srgb_rgb(im.copy() if frames > 1 else im).crop(box)
            for w, o in zip(targets, outs):
                still.resize((w, round(ch * w / cw)), Image.LANCZOS).save(o, "WEBP", **save_kw)
            if anim:
                seq, durs = [], []
                for i in range(frames):
                    im.seek(i)
                    fr = im.convert("RGB").crop(box)
                    seq.append(fr.resize((anim_w, round(ch * anim_w / cw)), Image.LANCZOS))
                    durs.append(im.info.get("duration", 100) or 100)
                seq[0].save(anim_out, "WEBP", save_all=True, append_images=seq[1:], duration=durs,
                            loop=0, quality=opts.get("anim_quality", 72), method=4)
        sizes = ", ".join(f"{o.stat().st_size // 1024}KB" for o in all_outs)
        print(f"  built    {stem:<26} {sizes}")
    else:
        print(f"  ok       {stem}")
    rec = {"widths": targets, "aspect": round(cw / ch, 4)}
    if anim:
        rec["anim"] = True
    return rec


OPT_KEYS = ("src", "crop", "max", "quality", "lossless", "anim", "anim_max", "anim_quality", "poster")


def build(name: str, force: bool, prune: bool = False) -> None:
    mpath = MANIFESTS / f"{name}.json"
    m = json.loads(mpath.read_text(encoding="utf-8"))
    src_root = (REPO / m["source_root"]).resolve()
    out_dir = REPO / m["out_dir"]
    out_dir.mkdir(parents=True, exist_ok=True)
    widths = sorted(m.get("widths", [960, 1600, 2560]))
    defaults = {"quality": m.get("quality", 80)}

    records, expected = [], set()
    for entry in m["images"]:
        src = resolve(src_root, entry["src"])
        if not src.is_file():
            print(f"  MISSING  {entry['src']}", file=sys.stderr)
            continue
        opts = {**defaults, **{k: entry[k] for k in OPT_KEYS if k in entry}}
        rec = {k: v for k, v in entry.items() if k not in OPT_KEYS and k != "variants"}
        rec.update(render(src, entry["id"], out_dir, widths, opts, force, expected))
        if entry.get("variants"):
            rec["variants"] = []
            for v in entry["variants"]:
                vsrc = resolve(src_root, v["src"])
                if not vsrc.is_file():
                    print(f"  MISSING  {v['src']}", file=sys.stderr)
                    continue
                vopts = {**defaults, **{k: v[k] for k in OPT_KEYS if k in v}}
                vrec = {k: val for k, val in v.items() if k not in OPT_KEYS}
                vrec.update(render(vsrc, v["id"], out_dir, widths, vopts, force, expected))
                rec["variants"].append(vrec)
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
        if "types" in m:
            payload["types"] = m["types"]
        data.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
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
