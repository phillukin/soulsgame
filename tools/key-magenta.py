#!/usr/bin/env python3
"""Cut a flat magenta (#FF00FF) background out of a Gemini sheet and save it as a see-through lossless WebP.

    python3 tools/key-magenta.py sheet.jpg background/forest/doors.webp

Like tools/key-blue.py: magenta is unmixed from every edge pixel and what spilled onto the outlines is taken out, so nothing keeps a pink edge.
Cold grey-blue rock is safe (its green is above its red); art on such a sheet must have no pink or purple of its own.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

def key(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; k = np.minimum(r, b) - g                       # how magenta: 255 for the background, below 10 for stone, wood and leaves
    alpha = 1 - np.clip((k - 26) / (232 - 26), 0, 1); alpha[alpha < 0.09] = 0
    q = np.maximum(alpha, 0.09); un = lambda c, bg: (c - (1 - alpha) * bg) / q; edge = k > 26
    R, G, B = np.where(edge, un(r, 255), r), np.where(edge, un(g, 0), g), np.where(edge, un(b, 255), b)
    R, G, B = (np.clip(c, 0, 255) for c in (R, G, B))
    rim = np.asarray(Image.fromarray(((alpha < 0.98) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(13))) > 0   # light of the background on the outlines
    pink = np.maximum(np.minimum(R, B) - G * 1.02 - 2, 0) * (rim | (k > 8))                 # whatever red and blue have in common beyond green
    warm = R > G * 1.12                                                                       # leaves, roots, wood keep their red and lose the blue; stone loses both
    B, R, G = B - pink * 1.15, np.where(warm, R, R - pink), np.where(warm, G + pink * 0.5, G)   # a leaf the light turned crimson is orange again
    crimson = (R > G * 1.6) & (B > G * 0.72); G, B = np.where(crimson, np.maximum(G, R * 0.46), G), np.where(crimson, G * 0.62, B)   # vines and leaves the light has dyed through and through
    return Image.fromarray(np.clip(np.dstack([R, G, B, alpha * 255]), 0, 255).astype(np.uint8), 'RGBA')

if __name__ == '__main__':
    im = key(sys.argv[1]); im.save(sys.argv[2], 'WEBP', lossless=True, quality=90, method=5); print(sys.argv[2], im.size)
