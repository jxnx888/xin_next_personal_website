"""Subset Noto Sans SC for the generated share images (lib/og/fonts/).

ImageResponse (Satori) ships Latin glyphs only, so Chinese text in share cards
rendered as boxes. Full Noto Sans SC is ~8.5 MB per weight; this keeps the 6,763
GB2312 hanzi (everyday Simplified Chinese) plus Latin, punctuation and symbols.

Usage (needs fonttools: `pip install fonttools`):

    python scripts/og-fonts/subset.py <dir with NotoSansSC-Regular.otf and NotoSansSC-Bold.otf>

Source: https://github.com/notofonts/noto-cjk/tree/main/Sans/SubsetOTF/SC (SIL OFL 1.1).
"""

import sys
from pathlib import Path

from fontTools import subset

OUT = Path(__file__).resolve().parents[2] / "lib" / "og" / "fonts"


def gb2312() -> str:
    """Every character of GB2312 levels 1 and 2 (rows 0xB0-0xF7)."""
    chars = []
    for hi in range(0xB0, 0xF8):
        for lo in range(0xA1, 0xFF):
            try:
                chars.append(bytes([hi, lo]).decode("gb2312"))
            except UnicodeDecodeError:
                pass
    return "".join(chars)


def extra() -> str:
    ranges = [
        (0x20, 0x7E),      # ASCII
        (0xA0, 0xFF),      # Latin-1 supplement (é, ×, ·)
        (0x2010, 0x2027),  # dashes, quotes, ellipsis
        (0x3000, 0x303F),  # CJK punctuation (、。「」【】)
        (0xFF01, 0xFF5E),  # full-width forms (，！？：)
    ]
    return "".join(chr(c) for a, b in ranges for c in range(a, b + 1)) + "•™©®←→↑↓★☆♥"


def main(src: Path) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    text = gb2312() + extra()
    covered = None
    for weight in ("Regular", "Bold"):
        options = subset.Options()
        options.layout_features = ["*"]
        options.name_IDs = ["*"]
        options.notdef_outline = True
        font = subset.load_font(str(src / f"NotoSansSC-{weight}.otf"), options)
        subsetter = subset.Subsetter(options)
        subsetter.populate(text=text)
        subsetter.subset(font)
        out = OUT / f"NotoSansSC-{weight}.subset.otf"
        subset.save_font(font, str(out), options)
        cmap = set(font.getBestCmap())
        covered = cmap if covered is None else covered & cmap
        print(f"{out.name}: {out.stat().st_size / 1024:.0f} KB, {len(font.getGlyphOrder())} glyphs")

    # The share-image code filters text against this list: next/og fetches any glyph
    # missing from the supplied fonts from Google Fonts (and emoji from a CDN), which
    # would send visitors' greetings to a third party. Only what both weights cover.
    charset = "".join(sorted(chr(c) for c in covered))
    (OUT / "charset.txt").write_text(charset, encoding="utf-8")
    print(f"charset.txt: {len(charset)} characters")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(Path(sys.argv[1]))
