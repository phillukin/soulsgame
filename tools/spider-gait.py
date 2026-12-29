#!/usr/bin/env python3
"""Build the spider's walk from one still picture: creatures/spider/walk-poses.webp -> creatures/spider/walk.webp (8 frames, 4 x 2).

    python3 tools/spider-gait.py          (needs: pip install pillow numpy opencv-python-headless)

Each lower leg is lifted off the first pose, the body behind it is filled in, and the legs are turned at the knee and ankle.
Then run `python3 tools/cut-sprites.py creatures`. Only needed again if walk-poses.webp changes.
"""
import math, os
import cv2, numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/creatures/spider/'
CELL_W, CELL_H, FRAMES, STEP, GROUND = 1288, 745, 8, 54, 0.6   # STEP: half a stride in pixels. GROUND: share of the cycle a foot is down
# outline of the lower leg, knee, ankle, foot, phase, near side?
LEGS = [
    ([(385,468),(435,470),(428,500),(400,560),(388,605),(370,605),(366,540),(380,490)], (408,462), None, (382,596), .25, False),
    ([(625,488),(670,488),(666,540),(645,595),(630,595),(628,520)], (647,480), None, (641,588), .75, False),
    ([(863,511),(880,518),(893,525),(891,540),(866,598),(850,598),(858,560)], (882,490), None, (860,590), .25, False),
    ([(1012,425),(1055,416),(1080,438),(1080,490),(1062,560),(1030,614),(1012,614),(1026,530),(1028,480),(1014,452)], (1043,426), None, (1024,606), .75, False),
    ([(272,350),(290,343),(307,362),(307,380),(285,397),(262,428),(262,470),(218,520),(210,560),(175,662),(130,662),(130,500),(165,448),(262,360)], (298,345), (185,485), (157,648), 0, True),
    ([(368,342),(414,342),(417,352),(405,375),(386,400),(367,430),(355,452),(346,470),(343,503),(345,545),(325,585),(310,700),(262,700),(258,500),(288,474),(305,458),(321,433),(339,401),(361,374),(367,352)], (395,335), (315,490), (295,686), .5, True),
    ([(529,338),(579,338),(581,358),(564,381),(554,403),(544,440),(531,470),(530,500),(540,522),(525,585),(510,715),(460,715),(455,520),(470,500),(473,479),(491,464),(504,434),(516,399),(529,360)], (556,330), (505,505), (496,706), 0, True),
    ([(734,337),(784,337),(786,352),(783,370),(791,400),(801,430),(809,455),(823,470),(836,490),(840,560),(818,715),(782,715),(768,560),(768,480),(771,455),(764,430),(754,400),(747,375),(736,352)], (760,330), (800,490), (794,708), .5, True),
    ([(1070,306),(1080,290),(1118,290),(1127,310),(1163,350),(1208,420),(1242,470),(1245,652),(1190,652),(1180,500),(1150,440),(1140,402),(1103,350),(1078,326)], (1088,292), (1180,435), (1207,642), 0, True),
]
KNEES = [((300,331),(19,19)), ((407,308),(37,38)), ((563,302),(36,37)), ((752,303),(33,37)), ((1080,262),(37,38))]   # stay put, and hide the joints
OUTER = (298, 1043, 1088)   # knees (by x) that stick out beyond the body
BELLY = [(300,395),(340,428),(370,447),(400,457),(450,468),(530,475),(600,490),(700,490),(770,474),(850,470)]        # below this line there is nothing behind a leg

def mask(poly, grow=0):
    m = np.zeros((CELL_H, CELL_W), np.uint8); cv2.fillPoly(m, [np.int32(poly)], 255)
    return cv2.dilate(m, np.ones((3, 3), np.uint8), iterations=grow) if grow else m
def lift(img, m):
    return img * (cv2.GaussianBlur(m, (3, 3), 0)[..., None] / 255.0)
def turn(p, c, a):
    x, y = p[0] - c[0], p[1] - c[1]; return (c[0] + x * math.cos(a) - y * math.sin(a), c[1] + x * math.sin(a) + y * math.cos(a))
def matrix(c, a, tx=0, ty=0):
    k, s = math.cos(a), math.sin(a); return np.array([[k, -s, c[0] - k * c[0] + s * c[1] + tx], [s, k, c[1] - s * c[0] - k * c[1] + ty], [0, 0, 1]])
def warp(img, m): return np.clip(cv2.warpAffine(img, m[:2], (CELL_W, CELL_H), flags=cv2.INTER_CUBIC), 0, 255)
def over(a, b): return b + a * (1 - b[..., 3:] / 255.0)

src = np.array(Image.open(HERE + 'walk-poses.webp').convert('RGBA')).astype(np.float32); src[..., :3] *= src[..., 3:] / 255.0   # premultiplied from here on
one = src[:CELL_H, :CELL_W].copy()
for n, l in enumerate(LEGS): assert one[int(l[3][1]) - 12, int(l[3][0])-14:int(l[3][0])+14, 3].max() > 100, f'leg {n} is not where it should be'
line = np.interp(np.arange(CELL_W), *zip(*BELLY)); inside = np.arange(CELL_H)[:, None] < line[None, :]; inside[:, :312] = False; inside[:, 850:] = False
gone = np.zeros((CELL_H, CELL_W), np.uint8)
for l in LEGS:
    m = mask(l[0], 4 if l[5] else 2)
    if not l[5]: top = m[:l[1][1] + 42]; top[one[:l[1][1] + 42, :, :3].min(-1) < 62] = 0                                # dark outlines there belong to whatever is in front of the leg
    if l[5] or l[1][0] in OUTER: cv2.circle(m, l[1], 34, 0, -1)                           # leave the top of the bone in place, so the joint never opens
    gone |= m
fill = (gone > 0) & inside; body = one.copy()
rgb = cv2.inpaint(np.clip(one[..., :3], 0, 255).astype(np.uint8), (fill * 255).astype(np.uint8), 5, cv2.INPAINT_TELEA)
body[gone > 0] = 0; body[fill, :3] = rgb[fill] * 0.8; body[fill, 3] = 255
# the second pose was drawn without the lower half of one leg, so it shows what is really behind it
other = cv2.warpAffine(src, np.float32([[1.008, 0, 1905 - 677 * 1.008], [0, 1.008, 702 - 700 * 1.008]]), (CELL_W, CELL_H), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP)
real = mask(LEGS[5][0], 4) > 0; body[real] = np.clip(other[real], 0, 255)
covers = np.zeros_like(gone); [cv2.ellipse(covers, c, r, 0, 0, 360, 255, -1) for c, r in KNEES]
covers = lift(one, covers)

out = np.zeros((CELL_H * 2, CELL_W * 4, 4), np.float32)
for f in range(FRAMES):
    bob = 5 * math.cos(4 * math.pi * f / FRAMES); up = matrix((0, 0), 0, 0, -bob); far = np.zeros_like(one); near = np.zeros_like(one)
    for poly, knee, ankle, foot, phase, front in LEGS:
        p = (f / FRAMES + phase) % 1; step = STEP * (0.7 if knee[0] in OUTER else 1) if front else STEP * 0.4
        if p < GROUND: dx, high = step * (1 - 2 * p / GROUND), 0.0
        else: q = (p - GROUND) / (1 - GROUND); dx, high = -step * math.cos(math.pi * q), math.sin(math.pi * q)
        piece = lift(one, mask(poly)); long = 1.4 if not front else 1.1 if knee[0] in OUTER else 1   # the outer and far legs were drawn too short to reach the floor
        if ankle:
            shin, claw = math.dist(knee, ankle), math.dist(ankle, foot); a = -dx / (shin + 0.4 * claw); b = -0.6 * a + 0.30 * high
        else: a, b = -dx / math.dist(knee, foot) * 0.8, 0.0
        joint = turn(ankle, knee, a) if ankle else knee; end = turn(foot, knee, a); end = turn(end, joint, b) if ankle else end
        lifted = foot[1] - end[1] - (26 if front else 12) * high              # keep the standing foot on the floor
        most = 7 if knee[0] in OUTER or not front else 26; lifted = max(-most, min(most if front else 0, lifted)); m = matrix(knee, a, 0, lifted)
        if ankle:
            v = np.array(foot) - np.array(ankle); side = ((np.arange(CELL_W)[None] - ankle[0]) * v[0] + (np.arange(CELL_H)[:, None] - ankle[1]) * v[1]) > 0
            low = np.where(side, 255, 0).astype(np.uint8)
            moved_low = warp(lift(piece, low), matrix((joint[0], joint[1] + lifted), b) @ m); moved_up = warp(lift(piece, 255 - low), m)
            drawn = over(moved_low, moved_up)
        else: drawn = warp(piece, m)
        if long > 1: drawn = warp(drawn, np.array([[1, 0, 0], [0, long, knee[1] * (1 - long)], [0, 0, 1.0]]))
        if front: near = over(near, drawn)
        else: far = over(far, drawn)
    frame = over(over(over(far, warp(body, up)), near), warp(covers, up)); r, c = divmod(f, 4)
    out[r * CELL_H:(r + 1) * CELL_H, c * CELL_W:(c + 1) * CELL_W] = frame
a = np.clip(out[..., 3:], 0, 255); rgb = np.where(a > 0, out[..., :3] * 255 / np.maximum(a, 1), 0)
Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a]).round().astype(np.uint8)).save(HERE + 'walk.webp', 'WEBP', lossless=True, quality=60, method=4)
print('creatures/spider/walk.webp', out.shape[1], 'x', out.shape[0])
