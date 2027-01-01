#!/usr/bin/env python3
"""Cut the white background out of a Gemini armor sheet: python3 tools/key-white.py in.jpg character/<sheet>.webp [solid]
    solid: nothing in the sheet has a hole you can see through (chests). Else the brightest glints on steel and ice are taken for paper

White joined to the border goes, and closed white holes (between straps, bones, twigs). The art has dark outlines, so the thin edge
where outline and white mix becomes see-through outline instead of a pale rim."""
import sys
import numpy as np
from PIL import Image, ImageOps
from scipy import ndimage as nd

a = np.asarray(ImageOps.exif_transpose(Image.open(sys.argv[1])).convert('RGB')).astype('f4'); low = a.min(-1); L = a.mean(-1)
lab, n = nd.label(low > 218); edge = np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]]); back = np.isin(lab, edge[edge > 0])
size = np.bincount(lab.ravel()); flat = nd.mean(low, lab, np.arange(n + 1)); top = nd.maximum(low, lab, np.arange(n + 1))
holes = [i for i in range(1, n + 1) if i not in edge and (size[i] > 40 and flat[i] > 244 or size[i] > 9 and top[i] > 249 and flat[i] > 236)] # paper is whiter than any painted glint
if 'solid' in sys.argv[3:]: holes = []
back |= np.isin(lab, holes)
band = nd.binary_dilation(back, iterations=4) & ~back
dark = nd.minimum_filter(np.where(back, 255, L), 7); at = nd.distance_transform_edt(~(~back & (L <= dark + 6)), return_distances=False, return_indices=True)
alpha = np.where(back, 0, 1.); mix = np.clip((250 - L) / np.maximum(250 - dark, 1), 0, 1); near = nd.binary_dilation(back, iterations=2)
soft = band & (near | (low > 150)) & (dark < 110); alpha[soft] = mix[soft]; rgb = np.where(soft[..., None], a[at[0], at[1]], a); alpha[alpha < .06] = 0; rgb[alpha == 0] = 0
Image.fromarray(np.dstack([rgb, alpha * 255]).round().astype('u1'), 'RGBA').save(sys.argv[2], 'WEBP', quality=94, alpha_quality=100, method=6)
print(sys.argv[2], a.shape, len(holes), 'holes', [(i, int(size[i]), [int(v) for v in nd.center_of_mass(lab == i)][::-1]) for i in holes])
