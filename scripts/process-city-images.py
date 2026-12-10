"""Re-encode downloaded city photos for the site and record their final size.

The popup shows each photo as a 16:10 crop, so anything taller than 4:3 is
center-cropped to 4:3 and everything is capped at 960px wide, then saved as a
progressive JPEG. Updates width and height in data/city-images.json.

Usage: python3 -I scripts/process-city-images.py <download-dir>
Needs Pillow.
"""

import json
import pathlib
import sys

from PIL import Image, ImageOps

MAX_WIDTH = 960
MAX_HEIGHT_RATIO = 3 / 4
QUALITY = 78

root = pathlib.Path(__file__).resolve().parent.parent
src_dir = pathlib.Path(sys.argv[1])
out_dir = root / "public" / "cities"
out_dir.mkdir(parents=True, exist_ok=True)
manifest_path = root / "data" / "city-images.json"
manifest = json.loads(manifest_path.read_text(encoding="utf-8"))

downloads = {int(p.name.split("-", 1)[0]): p for p in src_dir.iterdir() if p.is_file()}
total = 0
for entry in manifest:
    src = downloads[entry["rank"]]
    with Image.open(src) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        if im.width > MAX_WIDTH:
            im = im.resize((MAX_WIDTH, round(im.height * MAX_WIDTH / im.width)), Image.LANCZOS)
        max_height = round(im.width * MAX_HEIGHT_RATIO)
        if im.height > max_height:
            top = (im.height - max_height) // 2
            im = im.crop((0, top, im.width, top + max_height))
        out = root / "public" / entry["file"]
        im.save(out, "JPEG", quality=QUALITY, optimize=True, progressive=True)
        entry["width"], entry["height"] = im.width, im.height
        total += out.stat().st_size

manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"{len(manifest)} photos written to public/cities, {total / 1_048_576:.1f} MB total")
