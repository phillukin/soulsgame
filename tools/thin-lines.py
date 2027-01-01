#!/usr/bin/env python3
"""The broken house was painted with thick black outlines, which looked pasted on beside everything else (the user noticed). This thins them, in both of its layers:
    background/forest/ruinhouse.webp, ruinhouse_front.webp  ->  background/forest/ruinhouse-thin.webp, ruinhouse_front-thin.webp   (same size, same place)
Round the outside the black is peeled off down to RIM pixels; between the planks the wood grows in until about half of each line is left (CORE), and that turns from black to dark brown.
Worked out at twice the size, or the thin lines come out dashed.
Needs numpy, scipy:  python3 tools/thin-lines.py   then: python3 tools/cut-sprites.py forest"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); RIM, PEEL, CORE, WIDEST = 2.0, 9, .52, 15
ROPES = [(262, 775, 300, 1000), (2185, 755, 2262, 955), (1955, 1180, 1990, 1330)]   # thin and dark all through: these only lose a little of their edge
INK = np.array([40, 27, 20], 'f4')
step = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)
disk = lambda r: np.hypot(*np.mgrid[-r:r + 1, -r:r + 1]) <= r + .3

for name in ('ruinhouse', 'ruinhouse_front'):
    im = Image.open(f'{ROOT}/background/forest/{name}.webp').convert('RGBA'); big = im.convert('RGBa').resize((im.width * 2, im.height * 2), Image.BICUBIC).convert('RGBA')
    a = np.asarray(big).astype('f4'); rgb, al = a[..., :3], a[..., 3]; solid = al > 127; d_out = nd.distance_transform_edt(solid) / 2
    small = np.asarray(im).astype('f4'); L = np.where(small[..., 3] > 127, small[..., :3] @ np.array([.3, .59, .11], 'f4'), 90)
    dip = nd.grey_closing(L, footprint=disk(WIDEST // 2)) - L; up = lambda v: np.asarray(Image.fromarray(v.astype('f4')).resize(big.size, Image.BICUBIC)); L, dip = up(L), up(dip)
    ink = (dip > 14) & (L < 56) & solid   # dark and narrow: a line, not a dark room
    ink = nd.binary_dilation(ink, disk(2)) & solid | solid & (d_out < 3.5)   # with its soft edge, and the blurred rim of the cut-out
    wood = solid & ~ink; wood = nd.binary_opening(wood, disk(1)); d_in, near = nd.distance_transform_edt(~wood, return_indices=True); d_in = nd.gaussian_filter(d_in, 1) / 2
    fill = rgb[near[0], near[1]]; fill = np.stack([nd.gaussian_filter(fill[..., i], 2) for i in range(3)], -1)   # the wood's colour carried on under the lines
    top = nd.gaussian_filter(nd.maximum_filter(np.where(ink, d_in, 0), footprint=disk(9)), 2); rim = solid & (d_out < PEEL + 2)
    core = step(d_in, top * CORE - .35, top * CORE + .35)   # what stays of a line: its middle
    near_rim = nd.gaussian_filter((ink & (d_out < PEEL) & (d_in + d_out < PEEL + 3)).astype('f4'), 1) > .5; core = np.where(near_rim, step(d_in, .5, 1.1), core)
    line = np.maximum(nd.minimum_filter(rgb, (3, 3, 1)), INK); new = fill * (1 - core[..., None]) + line * core[..., None]; w = nd.gaussian_filter(ink.astype('f4'), 1)[..., None]; out = rgb * (1 - w) + new * w
    keep = np.where(rim & ink, np.maximum(step(-d_in, -RIM - .4, -RIM + .4), step(d_out, PEEL - .5, PEEL + .5)), solid.astype('f4')); lab, n = nd.label(keep > .3); size = np.bincount(lab.ravel()); keep = np.where(size[lab] < 1500, 0, keep)   # no crumbs of the old line
    for x0, y0, x1, y1 in ROPES: at = np.s_[y0 * 2:y1 * 2, x0 * 2:x1 * 2]; rope = solid & (d_out > 2.5) | wood; keep[at] = np.maximum(keep, rope)[at]; out[at] = np.maximum(rgb, INK)[at]
    keep = step(nd.gaussian_filter(keep, 1.6), .3, .7)
    pic = Image.fromarray(np.dstack([out, 255 * keep]).clip(0, 255).round().astype('u1'), 'RGBA').convert('RGBa').resize(im.size, Image.BOX).convert('RGBA')
    pic.save(f'{ROOT}/background/forest/{name}-thin.webp', quality=95, alpha_quality=100, method=6); print(name)
