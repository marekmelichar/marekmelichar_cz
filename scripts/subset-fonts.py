#!/usr/bin/env python3
"""Build the trimmed Literata files in src/assets/fonts/ from the @fontsource-variable/literata package.

The stock files carry every weight (200-900), every optical size (7-72) and the whole Latin Extended
block, about 400 kB for the four files a Czech page needs. This keeps what the site uses:
- weights 400-700 (the CSS uses 400, 500, 600 and 650),
- optical sizes 9-48 (9.5pt print text up to the ~42px name heading; the browser clamps outside it),
- the stock "latin" range, plus a small file with only the Czech and Slovak letters from Latin Extended.

Run it again after upgrading @fontsource-variable/literata, then commit the output:
    pip install fonttools brotli
    python3 scripts/subset-fonts.py
"""

import io
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "node_modules/@fontsource-variable/literata/files"
OUT = ROOT / "src/assets/fonts"

AXES = {"wght": (400, 700), "opsz": (9, 48)}
# Letters outside Latin-1 used in Czech and Slovak; keep in sync with the unicode-range in src/styles/fonts.css
CS_LETTERS = "ČčĎďĚěĹĺĽľŇňŔŕŘřŠšŤťŮůŽž"


def trim(src: Path, text: str | None) -> bytes:
    font = instancer.instantiateVariableFont(TTFont(src), AXES)
    # Reload before subsetting: the instancer leaves stale glyph variation entries behind
    buf = io.BytesIO()
    font.flavor = None
    font.save(buf)
    buf.seek(0)
    font = TTFont(buf)

    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    options.notdef_outline = True
    subsetter = subset.Subsetter(options)
    if text is None:
        subsetter.populate(unicodes=font.getBestCmap().keys())
    else:
        subsetter.populate(text=text)
    subsetter.subset(font)

    out = io.BytesIO()
    font.flavor = "woff2"
    font.save(out)
    return out.getvalue()


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for style in ("normal", "italic"):
        jobs = {
            f"literata-latin-{style}.woff2": (SRC / f"literata-latin-opsz-{style}.woff2", None),
            f"literata-cs-{style}.woff2": (SRC / f"literata-latin-ext-opsz-{style}.woff2", CS_LETTERS),
        }
        for name, (src, text) in jobs.items():
            data = trim(src, text)
            (OUT / name).write_bytes(data)
            print(f"{name}: {len(data) // 1024} kB (from {src.stat().st_size // 1024} kB)")


if __name__ == "__main__":
    main()
