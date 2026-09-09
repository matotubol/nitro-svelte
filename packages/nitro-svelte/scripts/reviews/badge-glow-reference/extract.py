"""Rebuild the compact Flash reference crops; requires Pillow only for this script."""

import hashlib
import io
import json
from pathlib import Path
from urllib.request import urlopen

from PIL import Image

COMMIT = "548ea3bade4b4cb9b63fecb533919b3a8c40dd71"
BASE = f"https://raw.githubusercontent.com/ruffle-rs/ruffle/{COMMIT}/"
ROOT = "tests/tests/swfs/visual/filters/"
DESTINATION = Path(__file__).resolve().parent
SOURCES = {
    "blur_fractional/image.png": "aca10084778b93d211847d1f59b5b3caace97a5515a3bec4fffc0f497b002e7b",
    "blur_fractional/output.expected.png": "75452f29d9d51be8308526e50bfbd8297a2d9a942bab20ec3af21f8479eb5d42",
    "blur_quality/output.expected.png": "9b9938e82b6d94848a19b7207cf6d10396e4a8541935d2873bd80db98be0412d",
}
CASES = [
    ("width4-quality1", "blur_fractional", 0, 4, 4, 1),
    ("width8-quality1", "blur_fractional", 0, 8, 8, 1),
    ("width6.2-quality1", "blur_fractional", 2, 6, 6.2, 1),
    ("width4-quality2", "blur_quality", 2, 4, 4, 2),
    ("width8-quality2", "blur_quality", 2, 8, 8, 2),
]


def retrieve(path):
    with urlopen(BASE + path) as response:
        return response.read()


def main():
    originals = {}
    for path, expected in SOURCES.items():
        data = retrieve(ROOT + path)
        actual = hashlib.sha256(data).hexdigest()
        if actual != expected:
            raise ValueError(f"Source hash changed: {path}: {actual}")
        originals[path] = data

    (DESTINATION / "input.png").write_bytes(originals["blur_fractional/image.png"])
    for fixture in ("blur_fractional", "blur_quality"):
        (DESTINATION / f"{fixture}.as").write_bytes(retrieve(ROOT + fixture + "/Test.as"))
    license_text = retrieve("LICENSE.md").decode("utf-8")
    mit_license = license_text.split("## MIT License", 1)[1].split("## Apache License", 1)[0]
    (DESTINATION / "LICENSE.md").write_text("# MIT License\n" + mit_license, encoding="utf-8")

    cases = []
    for name, fixture, column, row, width, quality in CASES:
        source = fixture + "/output.expected.png"
        image = Image.open(io.BytesIO(originals[source]))
        rectangle = (column * 80, row * 80, (column + 1) * 80, (row + 1) * 80)
        crop = image.crop(rectangle)
        crop.save(DESTINATION / f"{name}.png", optimize=True)
        cases.append({
            "name": name,
            "width": width,
            "quality": quality,
            "source": source,
            "rectangle": rectangle,
        })

    metadata = {"commit": COMMIT, "sourceHashes": SOURCES, "cases": cases}
    (DESTINATION / "sources.json").write_text(json.dumps(metadata, indent=4) + "\n")
    print(json.dumps({"cases": len(cases), "sourceHashesVerified": len(SOURCES)}))


if __name__ == "__main__":
    main()
