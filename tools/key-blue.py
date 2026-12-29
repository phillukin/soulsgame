#!/usr/bin/env python3
"""Cut a flat pure-blue (#0000FF) background out of a Gemini sheet and save it as a see-through lossless WebP.

    python3 tools/key-blue.py sheet.jpg background/forest/trees.webp

Blue is unmixed from every edge pixel, so leaves, ropes and glows keep soft edges with no blue fringe. Art on such a sheet must have no blue of its own.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

def key(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]; k = b - np.maximum(r, g)                      # how blue: 255 for the background, about 20 for grey stone
    alpha = 1 - np.clip((k - 34) / (238 - 34), 0, 1); alpha[alpha < 0.07] = 0
    q = np.maximum(alpha, 0.07); R, G = r / q, g / q; edge = k > 34
    R, G = np.where(edge, R, r), np.where(edge, G, g)
    B = np.where(edge, (b - (1 - alpha) * 254) / q, b); B = np.minimum(B, np.maximum(R, G) * 1.05 + 4)
    rim = np.asarray(Image.fromarray(((alpha < 0.98) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(11))) > 0  # blue light spilled onto the outlines
    B = np.where(rim | (k > 14), np.minimum(B, G * 1.04 + 3), np.minimum(B, G * 1.3 + 14))
    return Image.fromarray(np.clip(np.dstack([R, G, B, alpha * 255]), 0, 255).astype(np.uint8), 'RGBA')

if __name__ == '__main__':
    im = key(sys.argv[1]); im.save(sys.argv[2], 'WEBP', lossless=True, quality=90, method=5); print(sys.argv[2], im.size)
