#!/usr/bin/env python3
"""Lays the dying hound down. In the user's art (creatures/hound/death-poses.webp) he dies with his belly still up on half bent legs, so the corpse
seemed to float. This folds the legs flat under him, a little more in every pose, and writes creatures/hound/death.webp in the same layout.
Then: python3 tools/cut-sprites.py creatures hound, and copy the printed boxes into CREATURES.hound.frames.death (js/beasts.js)."""
import os
import numpy as np
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'creatures', 'hound')
# box of the pose, the x that stays put, the line under his chest where the legs begin, how much of their height is left, how far below that line the ground lies
POSES = [((81, 172, 1114, 515), 620, None, 1, 676), ((1356, 291, 1123, 398), 1908, 560, 0.66, 0), ((79, 966, 1139, 401), 620, 1228, 0.42, 0), ((1339, 982, 1163, 394), 1908, 1222, 0.26, 0)]
SOFT = 46  # over so many rows the squeeze comes in, so no leg has a kink

src = Image.open(os.path.join(ROOT, 'death-poses.webp')).convert('RGBA')
out = Image.new('RGBA', src.size, (0, 0, 0, 0))
for (x, y, w, h), ax, line, keep, ay in POSES:
    pic = src.crop((x, y, x + w, y + h))
    if line is None:
        out.paste(pic, (x, y)); print([x, y, w, h, ax, ay]); continue
    a = np.asarray(pic).astype(np.float32); a[..., :3] *= a[..., 3:] / 255
    rows = np.arange(h); rate = 1 - (1 - keep) * np.clip((rows - (line - y - SOFT)) / SOFT, 0, 1)
    at = np.concatenate([[0], np.cumsum(rate)]); H = int(np.ceil(at[-1])); new = np.zeros((H, w, 4), np.float32)
    for r in range(H):  # every new row is the mean of the old rows that fall into it
        lo, hi = np.interp([r, min(r + 1, at[-1])], at, np.arange(h + 1)); i0, i1 = int(lo), min(h, int(np.ceil(hi)))
        wt = np.array([min(hi, i + 1) - max(lo, i) for i in range(i0, i1)], np.float32); new[r] = (a[i0:i1] * wt[:, None, None]).sum(0) / max(wt.sum(), 1e-6)
    al = np.maximum(new[..., 3:], 1e-3); new[..., :3] = np.where(new[..., 3:] > 0.5, new[..., :3] * 255 / al, 0)
    drop = h - H; out.paste(Image.fromarray(np.clip(new + 0.5, 0, 255).astype(np.uint8), 'RGBA'), (x, y + drop))
    under = y + drop + float(np.interp(line - y, np.arange(h + 1), at)); print([x, y + drop, w, H, ax, round(under + (H + y + drop - under) * 0.45)])
out.save(os.path.join(ROOT, 'death.webp'), lossless=True, quality=100, method=6)
