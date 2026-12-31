#!/usr/bin/env python3
"""Build the walk of the bear and the hound from their first idle pose: creatures/<kind>/idle.webp -> creatures/<kind>/walk.webp (8 frames, 4 x 2).

    python3 tools/beast-gait.py          (needs: pip install pillow numpy opencv-python-headless)

In the drawn walking sheet the hind legs stand still, so feet would slide. Here each leg is lifted off the pose and bent from the hip down: nothing
moves at the top, the paw moves the whole step. Then run `python3 tools/cut-sprites.py creatures`.
"""
import math, os
import cv2, numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/creatures/'
W, H, PAD, FRAMES, GROUND = 1288, 740, 0, 8, 0.6   # GROUND: share of the cycle a paw is down
# outline, where it starts to move, sole, from here down the body has nothing behind it, phase, half a step, where the middle of the step lies, lift, near side?
BEASTS = {
    'bear': dict(bob=6, legs=[
        ([(372, 505), (560, 520), (575, 700), (362, 700)], 530, 668, 548, .50, 52, -22, 24, False),
        ([(752, 500), (900, 462), (1050, 600), (1050, 690), (868, 690), (850, 668), (790, 604), (745, 540)], 500, 678, 530, 0.0, 58, -26, 34, False),
        ([(180, 320), (384, 320), (384, 500), (352, 570), (335, 705), (120, 705), (120, 560), (176, 520)], 330, 692, 560, 0.0, 66, 22, 34, True),
        ([(590, 380), (800, 380), (742, 500), (745, 618), (790, 640), (848, 678), (848, 714), (630, 715), (560, 500)], 390, 706, 530, .50, 66, -4, 40, True)]),
    'hound': dict(bob=5, legs=[
        ([(368, 372), (492, 372), (500, 470), (420, 560), (520, 620), (520, 670), (410, 670), (340, 560), (372, 470)], 384, 658, 384, .50, 60, -14, 26, False),
        ([(752, 440), (868, 420), (1045, 620), (1045, 680), (930, 680), (752, 500)], 440, 666, 456, 0.0, 66, -34, 34, False),
        ([(262, 300), (398, 300), (392, 420), (340, 500), (240, 570), (238, 690), (140, 690), (140, 505), (240, 440)], 320, 680, 470, 0.0, 76, 18, 34, True),
        ([(612, 400), (742, 440), (716, 540), (742, 610), (826, 660), (826, 700), (712, 700), (664, 560), (606, 440)], 380, 690, 462, .50, 76, -10, 38, True)]),
}
def outline(poly):
    m = np.zeros((H, W), np.uint8); cv2.fillPoly(m, [np.int32(poly)], 255); return cv2.GaussianBlur(m, (5, 5), 0).astype(np.float32) / 255
def over(a, b): return b + a * (1 - b[..., 3:] / 255.0)
X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))

for kind, B in BEASTS.items():
    one = np.array(Image.open(HERE + kind + '/idle.webp').convert('RGBA').crop((0, 0, W, H))).astype(np.float32); one[..., :3] *= one[..., 3:] / 255.0
    body = one.copy(); pieces = []
    for poly, top, sole, free, *_ , front in B['legs']:
        m = outline(poly); free = free - np.clip(290 - X, 0, 200) * 1.1   # at the rump nothing may stay behind when the thigh swings forward
        body *= (1 - m * np.clip((Y - free + 14) / 28, 0, 1))[..., None]
        pieces.append(one * (m * (np.clip((Y - top) / 40, 0, 1) if front else 1))[..., None])
    out = np.zeros((H * 2, W * 4, 4), np.float32)
    for f in range(FRAMES):
        far = np.zeros_like(one); near = np.zeros_like(one); bob = B['bob'] * math.cos(4 * math.pi * f / FRAMES)
        for piece, (poly, top, sole, free, phase, step, mid, lift, front) in zip(pieces, B['legs']):
            p = (f / FRAMES + phase) % 1
            if p < GROUND: dx, high = step * (1 - 2 * p / GROUND), 0.0
            else: q = (p - GROUND) / (1 - GROUND); dx, high = -step * math.cos(math.pi * q), math.sin(math.pi * q)
            u = np.clip((Y - top) / (sole - top), 0, 1.0); s = u * u * (3 - 2 * u); knee = np.sin(np.pi * u) * high * step * 0.22   # the knee leads while the paw is in the air
            low = 1 - s   # the body's sway does not reach the sole
            drawn = cv2.remap(piece, X - (dx + mid) * s - knee, Y + lift * high * s + bob * low, cv2.INTER_CUBIC, borderValue=0); drawn = np.clip(drawn, 0, 255); drawn[..., :3] = np.minimum(drawn[..., :3], drawn[..., 3:])
            if front: near = over(near, drawn)
            else: far = over(far, drawn)
        b = np.clip(cv2.remap(body, X, Y + bob, cv2.INTER_CUBIC, borderValue=0), 0, 255); r, c = divmod(f, 4)
        done = over(over(far, b), near); n, lab, stats, _ = cv2.connectedComponentsWithStats((done[..., 3] > 8).astype(np.uint8))
        for i in range(1, n):   # crumbs left between the outlines; the drool under the jaw stays
            if stats[i, 4] < 1500 and stats[i, 0] < 930: done[lab == i] = 0
        out[r * H:(r + 1) * H, c * W:(c + 1) * W] = done
    a = np.clip(out[..., 3:], 0, 255); rgb = np.where(a > 0, out[..., :3] * 255 / np.maximum(a, 1), 0)
    Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a]).round().astype(np.uint8)).save(HERE + kind + '/walk.webp', 'WEBP', lossless=True, quality=60, method=4)
    print(kind, 'walk', out.shape[1], 'x', out.shape[0])
