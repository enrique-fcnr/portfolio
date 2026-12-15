"""Cuts the full-body characters out of their white background.

python scripts/recortar_corpo.py trofeu|meditando|jiujitsu  ->  public/boneco-<name>.webp
"""
import sys
import cv2, numpy as np
from scipy import ndimage as nd
from PIL import Image

# Coordinates are pixels of assets/<name>-original.jpg. White shoes on a white,
# shadowed floor cannot be told apart by colour, so below `floor` they are traced.
CONFIG = {
    "trofeu": dict(
        floor=912,
        traced=[
            [(290,912),(281,920),(270,935),(262,948),(253,959),(251,968),(255,977),(265,985),(280,996),(292,1007),(303,1020),(310,1029),(325,1036),(345,1040),(370,1041),(383,1039),(387,1031),(387,1020),(382,1009),(372,1004),(361,1000),(357,990),(352,978),(346,964),(342,953),(345,940)],
            [(476,1005),(478,1030),(480,1050),(482,1064),(487,1070),(510,1071),(540,1067),(560,1064),(580,1059),(600,1053),(615,1045),(630,1037),(636,1030),(634,1020),(628,1014),(620,1008),(600,1010),(590,1008),(583,1003),(570,997),(555,989),(546,984),(538,980)],
        ],
        trousers_until=1022,
        earbuds=[[(379, 264), (388, 260), (396, 268), (402, 297), (395, 301), (388, 281), (380, 277)]],
        shine=(320, 315, 26, 30),
        hair=(338, 200),
        crop=(150, 90, 642, 1074),
    ),
    "meditando": dict(
        floor=890,
        traced=[[(187,888),(200,897),(210,902),(238,916),(230,923),(224,935),(221,948),(221,962),(224,978),(229,988),(237,995),(248,998),(262,998),(275,996),(295,990),(315,986),(335,984),(352,983),(361,980),(366,974),(372,973),(380,971),(405,983),(428,993),(434,993),(438,985),(443,973),(475,984),(484,987),(486,992),(495,994),(520,994),(540,997),(560,1001),(580,1004),(605,1004),(622,1001),(633,994),(639,982),(641,965),(640,945),(634,930),(620,918),(650,903),(662,898),(680,888)]],
        trousers_until=0,
        earbuds=[
            [(334,344),(347,342),(348,385),(340,384),(336,370),(333,355)],
            [(517,343),(527,345),(532,354),(529,372),(525,382),(517,384)],
        ],
        shine=None,
        hair=(310, 300),
        crop=(64, 136, 800, 1010),
    ),
    # the white gi is darker than the background, so a higher `white` level separates them
    "jiujitsu": dict(
        floor=870,
        traced=[
            [(234,862),(234,872),(235,880),(237,895),(235,910),(234,920),(235,935),(236,945),(239,952),(245,958),(252,962),(247,967),(238,974),(228,980),(218,986),(208,990),(200,995),(196,1000),(194,1005),(195,1010),(200,1015),(206,1018),(213,1020),(222,1021),(232,1020),(239,1016),(250,1015),(260,1011),(270,1005),(280,1002),(295,1000),(308,998),(315,994),(318,985),(318,978),(315,968),(313,960),(313,952),(317,949),(320,944),(321,935),(323,920),(323,905),(324,890),(326,880),(326,862)],
            [(527,862),(528,870),(531,887),(535,900),(540,918),(545,936),(550,954),(553,970),(556,986),(561,990),(572,994),(583,995),(584,1004),(585,1011),(584,1019),(582,1029),(584,1039),(590,1051),(599,1062),(608,1070),(617,1074),(626,1075),(634,1073),(637,1071),(643,1073),(650,1071),(652,1068),(659,1069),(664,1066),(670,1064),(673,1059),(672,1051),(668,1046),(660,1037),(649,1029),(640,1016),(632,1006),(631,997),(629,988),(638,983),(645,977),(645,973),(642,959),(641,943),(638,925),(634,905),(630,880),(627,862)],
        ],
        trousers_until=0,
        earbuds=[],
        shine=None,
        white=240,
        gaps=[(430, 830)],
        hair=(0, 200),
        crop=(186, 96, 682, 1082),
    ),
}
NAME = sys.argv[1]
C = CONFIG[NAME]
S = 2
im = cv2.imread(f"assets/{NAME}-original.jpg")
im = cv2.resize(im, None, fx=S, fy=S, interpolation=cv2.INTER_LANCZOS4)
h, w = im.shape[:2]
f = im.astype(np.float32)
mn, sat = f.min(2), f.max(2) - f.min(2)
yy, xx = np.mgrid[0:h, 0:w] / S

# background: near-white areas touching the border, plus the gaps inside the handles.
# The earbud and the shine on the cup are just as white, so they are protected.
keep = np.zeros((h, w), np.uint8)
for earbud in C["earbuds"]:
    cv2.fillPoly(keep, [np.int32(np.array(earbud) * S)], 255)
if C["shine"]:
    cx, cy, rx, ry = C["shine"]
    cv2.ellipse(keep, (cx * S, cy * S), (rx * S, ry * S), 0, 0, 360, 255, -1)
lab, n = nd.label((mn > C.get("white", 222)) & (sat < 24) & (keep == 0))
size = nd.sum(np.ones_like(mn), lab, range(1, n + 1))
border = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])) - {0}
if "gaps" in C:
    parts = list(border | {lab[y * S, x * S] for x, y in C["gaps"]} - {0})
else:
    parts = [i for i, s in enumerate(size, 1) if i in border or s > 120]
fg = ~np.isin(lab, parts)

shoes = np.zeros((h, w), np.uint8)
for poly in C["traced"]:
    cv2.fillPoly(shoes, [np.int32(np.array(poly) * S)], 255)
shoes = cv2.GaussianBlur(shoes, (0, 0), 3) > 127
fg = np.where(yy < C["floor"], fg, shoes | (mn < 110) & (yy < C["trousers_until"]))
if NAME == "meditando":
    # slivers of floor between the traced line and the knees
    fg &= ~((yy > 884) & (yy < 917) & (mn > 120) & ((xx < 236) | (xx > 622)))
lab, n = nd.label(fg)
fg = lab == (np.argmax(nd.sum(fg, lab, range(1, n + 1))) + 1)

sure = nd.binary_erosion(fg, iterations=3)
idx = nd.distance_transform_edt(~sure, return_distances=False, return_indices=True)
clean = f[idx[0], idx[1]]
d = 255 - clean
a = np.clip(((255 - f) * d).sum(2) / np.maximum((d * d).sum(2), 1), 0, 1)
soft = cv2.GaussianBlur(fg.astype(np.float32), (0, 0), 1.2)
pale = (d.sum(2) < 200) | (shoes & (mn > 110)) | nd.binary_dilation(shoes, iterations=4) & (clean.min(2) > 110)
a = np.where(pale, soft, np.minimum(a, np.clip(soft * 1.8, 0, 1)))
a = np.where(sure, 1, np.where(nd.binary_dilation(fg, iterations=3), a, 0))
# white trapped between hair strands, only close to the outline
near_edge = nd.distance_transform_edt(fg) < 28
hair = (yy < C["hair"][1]) & (xx > C["hair"][0]) & (sat < 45) & near_edge
a = np.where(hair, a * np.clip((170 - mn) / 90, 0, 1), a)
rgb = np.where(sure[..., None], f, clean)
out = np.dstack([rgb[..., ::-1], a * 255]).clip(0, 255).astype(np.uint8)
x0, y0, x1, y1 = (v * S for v in C["crop"])
out = out[y0:y1, x0:x1]
Image.fromarray(out).save(f"public/boneco-{NAME}.webp", quality=90, exact=True)
print(out.shape)

if NAME == "meditando":
    # the same eyelids without lashes: shown under the eye while it opens
    lids = out[350:424, 596:884, :3].copy()
    ly, lx = np.mgrid[350:424, 596:884]
    lash = (lids.min(2) < 105) & (ly > 378) & (ly < 410)
    lash = nd.binary_dilation(lash, iterations=5).astype(np.uint8)
    lids = cv2.inpaint(lids, lash, 7, cv2.INPAINT_TELEA)
    Image.fromarray(lids).save("public/boneco-meditando-palpebras.webp", quality=92)
