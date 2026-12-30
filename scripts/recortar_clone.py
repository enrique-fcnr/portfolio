"""Cuts the front-facing bust out of its cream background -> public/boneco-clone.webp

The positions of the mouth and the eyes in components/talking-head.tsx and components/eyes.tsx
are pixels of the result, counted from x = ORIGIN, so a new picture or another CROP needs new positions.
From the chest down he turns blue and dissolves, so no arm and no chest is ever cut.
"""
import cv2, numpy as np
from scipy import ndimage as nd
from PIL import Image

S = 2  # works enlarged for a finer edge, saves at the original size
CROP = (0, 80, 896, 1040)
im = cv2.imread("assets/clone-original.jpg")
im = cv2.resize(im, None, fx=S, fy=S, interpolation=cv2.INTER_LANCZOS4)
h, w = im.shape[:2]
f = im.astype(np.float32)
mn, sat = f.min(2), f.max(2) - f.min(2)

m = np.full((h, w), cv2.GC_PR_FGD, np.uint8)
light = (mn > 195) & (sat < 30)
m[light] = cv2.GC_PR_BGD
m[nd.binary_erosion(light, iterations=6 * S)] = cv2.GC_BGD
m[mn < 140] = cv2.GC_FGD
m[300 * S:480 * S, 340 * S:570 * S] = cv2.GC_FGD  # the whites of the eyes
cv2.grabCut(im, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
fg = (m == 1) | (m == 3)
lab, n = nd.label(fg)
fg = lab == (np.argmax(nd.sum(fg, lab, range(1, n + 1))) + 1)
holes, hn = nd.label(~fg)
for i, size in enumerate(nd.sum(~fg, holes, range(1, hn + 1)), 1):
    if size < 60 * S * S:
        fg[holes == i] = True

# the background near each pixel, taken from where nothing else is
far = nd.binary_erosion(~fg, iterations=5 * S)
idx = nd.distance_transform_edt(~far, return_distances=False, return_indices=True)
back = cv2.GaussianBlur(f[idx[0], idx[1]], (0, 0), 6 * S)
# clean colours pulled outward, so no cream fringe survives at the edge
sure = nd.binary_erosion(fg, iterations=2 * S)
idx = nd.distance_transform_edt(~sure, return_distances=False, return_indices=True)
clean = f[idx[0], idx[1]]
# in the edge band, alpha = how far the pixel is from the background towards the clean colour
d = clean - back
a = np.clip(((f - back) * d).sum(2) / np.maximum((d * d).sum(2), 1), 0, 1)
soft = cv2.GaussianBlur(fg.astype(np.float32), (0, 0), 0.8 * S)
band = nd.binary_dilation(fg, iterations=2 * S)
a = np.where(sure, 1, np.where(band, np.minimum(a, np.clip(soft * 2, 0, 1)), 0))
# cream caught between strands of hair
yy = np.mgrid[0:h, 0:w][0] / S
trapped = (yy < 330) & (sat < 60) & (nd.distance_transform_edt(fg) < 16 * S)
a = np.where(trapped, a * np.clip((175 - mn) / 95, 0, 1), a)

rgb = np.where((sure & ~trapped)[..., None], f, clean)
out = np.dstack([rgb[..., ::-1] * a[..., None], a * 255])  # premultiplied while it shrinks
x0, y0, x1, y1 = CROP
out = cv2.resize(out[y0 * S:y1 * S, x0 * S:x1 * S], (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA)
alpha = out[..., 3:] / 255
out[..., :3] = np.where(alpha > 0.004, out[..., :3] / np.maximum(alpha, 0.004), 0)


def step(a, b, x):
    x = np.clip((x - a) / (b - a), 0, 1)
    return x * x * (3 - 2 * x)


line = np.arange(out.shape[0])[:, None]
blue = 0.85 * step(640, 930, line)[..., None]
out[..., :3] = out[..., :3] * (1 - blue) + np.array([47, 91, 255]) * blue
out[..., 3] *= 1 - step(690, 950, line)
Image.fromarray(out.clip(0, 255).astype(np.uint8)).save("public/boneco-clone.webp", quality=92, exact=True)
print(out.shape)
