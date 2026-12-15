"""Makes the site icons from the signature: white, on the cobalt of the site.

Usage: python scripts/icones.py
"""
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
COBALT = (47, 91, 255)
BIG = 1536  # everything is drawn at this size, then reduced

source = np.array(Image.open(ROOT / "assets/assinatura-original.png").convert("RGBA")).astype(float)
ink = (source[..., 3] * (1 - source[..., :3].mean(axis=2) / 255)).astype(np.uint8)

# the picture ends at x = 1400 and cuts three strokes: give them round ends
edge = ink[:, 1398] > 127
changes = np.flatnonzero(np.diff(np.r_[0, edge.astype(int), 0]))
for top, bottom in zip(changes[::2], changes[1::2]):
    cv2.circle(ink, (1399, int(top + bottom) // 2), int(bottom - top) // 2, 255, -1, cv2.LINE_AA)

ys, xs = np.where(ink > 127)
ink = ink[ys.min() : ys.max() + 1, xs.min() : xs.max() + 1]


def icon(size, bolder, fill, radius):
    """bolder: extra stroke width in pixels of the original; fill: share of the height it takes."""
    pad = bolder
    mark = cv2.copyMakeBorder(ink, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=0)
    if bolder:
        mark = cv2.dilate(mark, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (bolder + 1, bolder + 1)))
    h = round(BIG * fill)
    w = round(mark.shape[1] * h / mark.shape[0])
    mask = Image.fromarray(mark).resize((w, h), Image.LANCZOS)
    tile = Image.new("RGBA", (BIG, BIG), (0, 0, 0, 0))
    ImageDraw.Draw(tile).rounded_rectangle((0, 0, BIG - 1, BIG - 1), BIG * radius, fill=COBALT)
    tile.paste((255, 255, 255, 255), ((BIG - w) // 2, (BIG - h) // 2), mask)
    return tile.resize((size, size), Image.LANCZOS)


# the smaller the icon, the bolder the line, or it fades away
small = [icon(16, 62, 0.94, 0.2), icon(32, 34, 0.88, 0.2), icon(48, 22, 0.86, 0.2)]
small[-1].save(ROOT / "app/favicon.ico", sizes=[i.size for i in small], append_images=small[:-1])
# phones round the corners by themselves
icon(180, 8, 0.74, 0).convert("RGB").save(ROOT / "app/apple-icon.png", optimize=True)
