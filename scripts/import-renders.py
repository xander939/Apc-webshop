#!/usr/bin/env python3
"""Import AI lifestyle renders into the catalog.

Reads <folder>/manifest.json, writes optimized WebP files under
public/media/renders/, and sets renderImage / renderThumb on matching
products in data/catalog.json. Safe to run again when a new batch is added:
a slug already in the catalog is updated in place. If a source image changed,
the WebP files are rewritten so improved renders replace the previous ones.

Usage:
  npm run import-renders -- /path/to/apc-renders
  python3 scripts/import-renders.py /path/to/apc-renders --force
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CATALOG = ROOT / "data" / "catalog.json"
OUT_DIR = ROOT / "public" / "media" / "renders"
SLUG_RE = re.compile(r"^[a-z0-9][a-z0-9-]*$")
FULL_MAX = 1200
THUMB_MAX = 600
FULL_QUALITY = 82
THUMB_QUALITY = 78


def load_json(path: Path):
    return json.loads(path.read_text(encoding="utf-8"))


def save_catalog(catalog: dict) -> None:
    CATALOG.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


def safe_source(folder: Path, relative: str) -> Path | None:
    if not relative or relative.startswith("/") or ".." in Path(relative).parts:
        return None
    source = (folder / relative).resolve()
    try:
        source.relative_to(folder.resolve())
    except ValueError:
        return None
    return source


def source_digest(source: Path) -> str:
    digest = hashlib.sha256()
    with source.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def write_webp(source: Path, dest: Path, max_side: int, quality: int, force: bool) -> str:
    """Rewrite the WebP when the source image changed, so a later re-run replaces improved renders."""
    digest = source_digest(source)
    stamp = dest.with_suffix(dest.suffix + ".sha256")
    if (
        not force
        and dest.exists()
        and dest.stat().st_size > 400
        and stamp.is_file()
        and stamp.read_text(encoding="utf-8").strip() == digest
    ):
        return "kept"
    with Image.open(source) as image:
        image = image.convert("RGB")
        image.thumbnail((max_side, max_side), Image.Resampling.LANCZOS)
        dest.parent.mkdir(parents=True, exist_ok=True)
        image.save(dest, "WEBP", quality=quality, method=6)
    stamp.write_text(digest + "\n", encoding="utf-8")
    return "wrote"


def main() -> int:
    parser = argparse.ArgumentParser(description="Import APC lifestyle renders into the catalog.")
    parser.add_argument("folder", help="Folder with manifest.json and render images")
    parser.add_argument("--force", action="store_true", help="Rewrite WebP files even when they are newer than the source")
    args = parser.parse_args()

    folder = Path(args.folder).expanduser().resolve()
    manifest_path = folder / "manifest.json"
    if not manifest_path.is_file():
        print(f"manifest.json ontbreekt in {folder}", file=sys.stderr)
        return 1

    manifest = load_json(manifest_path)
    if not isinstance(manifest, list):
        print("manifest.json moet een lijst zijn", file=sys.stderr)
        return 1

    catalog = load_json(CATALOG)
    by_slug = {product["slug"]: product for product in catalog["products"]}

    matched = 0
    updated = 0
    wrote = 0
    kept = 0
    missing_slug = []
    missing_file = []
    invalid = []

    for entry in manifest:
        slug = str(entry.get("slug") or "").strip()
        relative = str(entry.get("render") or "").strip()
        if not SLUG_RE.match(slug):
            invalid.append(slug or "(lege slug)")
            continue
        product = by_slug.get(slug)
        if product is None:
            missing_slug.append(slug)
            continue
        source = safe_source(folder, relative)
        if source is None or not source.is_file():
            missing_file.append(slug)
            continue

        full_name = f"{slug}.webp"
        thumb_name = f"{slug}-thumb.webp"
        full_path = OUT_DIR / full_name
        thumb_path = OUT_DIR / thumb_name
        full_status = write_webp(source, full_path, FULL_MAX, FULL_QUALITY, args.force)
        thumb_status = write_webp(source, thumb_path, THUMB_MAX, THUMB_QUALITY, args.force)
        wrote += (full_status == "wrote") + (thumb_status == "wrote")
        kept += (full_status == "kept") + (thumb_status == "kept")

        render_image = f"/media/renders/{full_name}"
        render_thumb = f"/media/renders/{thumb_name}"
        if product.get("renderImage") != render_image or product.get("renderThumb") != render_thumb:
            product["renderImage"] = render_image
            product["renderThumb"] = render_thumb
            updated += 1
        matched += 1

    save_catalog(catalog)

    with_render = sum(1 for product in catalog["products"] if product.get("renderImage"))
    print(f"manifest {len(manifest)}")
    print(f"matched {matched}")
    print(f"catalog updated {updated}")
    print(f"webp written {wrote}, unchanged {kept}")
    print(f"products with render {with_render} / {len(catalog['products'])}")
    if missing_slug:
        print("geen product voor slug: " + ", ".join(missing_slug))
    if missing_file:
        print("renderbestand ontbreekt: " + ", ".join(missing_file))
    if invalid:
        print("ongeldige slug: " + ", ".join(invalid))
    return 1 if missing_slug or missing_file or invalid else 0


if __name__ == "__main__":
    raise SystemExit(main())
