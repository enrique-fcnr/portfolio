"""Cuts the character out of its white background -> public/boneco.webp"""
import cv2, numpy as np
from scipy import ndimage as nd
from PIL import Image
S = 2
im = cv2.imread("assets/boneco-original.jpg")
im = cv2.resize(im, None, fx=S, fy=S, interpolation=cv2.INTER_LANCZOS4)
h, w = im.shape[:2]
f = im.astype(np.float32)
mn, sat = f.min(2), f.max(2) - f.min(2)
m = np.full((h, w), cv2.GC_PR_FGD, np.uint8)
light = (mn > 200) & (sat < 26)
m[light] = cv2.GC_PR_BGD
m[(mn > 247)] = cv2.GC_BGD
m[(mn < 150)] = cv2.GC_FGD
# white earbuds would otherwise be read as background
for (cx, cy, rx, ry, a) in [(245, 431, 7, 20, -8), (446, 451, 4, 18, 6)]:
    cv2.ellipse(m, (cx*S, cy*S), (rx*S, ry*S), a, 0, 360, cv2.GC_FGD, -1)
cv2.grabCut(im, m, None, np.zeros((1, 65)), np.zeros((1, 65)), 4, cv2.GC_INIT_WITH_MASK)
fg = (m == 1) | (m == 3)
lab, n = nd.label(fg)
fg = lab == (np.argmax(nd.sum(fg, lab, range(1, n + 1))) + 1)
# fill small holes only (the gap between arm and torso stays open)
hl, hn = nd.label(~fg)
sz = nd.sum(~fg, hl, range(1, hn + 1))
for i, s in enumerate(sz, 1):
    if s < 500 * S: fg[hl == i] = True
sure = nd.binary_erosion(fg, iterations=3)
# pull clean colours outward, so no white fringe survives at the edge
idx = nd.distance_transform_edt(~sure, return_distances=False, return_indices=True)
clean = f[idx[0], idx[1]]
# inside the edge band, alpha = how far the pixel is from white towards the clean colour
d = 255 - clean
a = np.clip(((255 - f) * d).sum(2) / np.maximum((d * d).sum(2), 1), 0, 1)
bright = d.sum(2) < 150
soft = cv2.GaussianBlur(fg.astype(np.float32), (0, 0), 1.2)
a = np.where(bright, soft, a)
band = nd.binary_dilation(fg, iterations=3)
a = np.where(sure, 1, np.where(band, np.minimum(a, np.clip(soft * 1.8, 0, 1)), 0))
yy, xx = np.mgrid[0:h, 0:w] / S
# white trapped between hair strands, and the grey table shadow under the elbow
# (only near the outline: further in, pale skin and hair shine look the same)
near_edge = nd.distance_transform_edt(fg) < 28
hair = (yy < 345) & (sat < 70) & near_edge
a = np.where(hair, a * np.clip((170 - mn) / 90, 0, 1), a)
shadow = (yy > 924) & (xx < 312) & (sat < 45)
a = np.where(shadow, a * np.clip((75 - mn) / 25, 0, 1), a)
rgb = np.where(sure[..., None], f, clean)
out = np.dstack([rgb[..., ::-1], a * 255]).clip(0, 255).astype(np.uint8)
# crop in source pixels: x 40-850, y 190-980
out = out[190*S:980*S, 40*S:850*S]
Image.fromarray(out).save("public/boneco.webp", quality=90, exact=True)
print(out.shape)
