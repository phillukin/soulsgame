#!/usr/bin/env python3
"""The tree house was painted as pixel art, in blocks of 2.835 pixels, and looked blurry and stepped beside everything else. This redraws both of its layers with clean lines:
    background/forest/treehouse.webp, treehouse_front.webp  ->  background/forest/treehouse-smooth.webp, treehouse_front-smooth.webp   (SIZE times as big)
One pixel per block, then four times the size by Real-ESRGAN (x4plus-anime, a network trained on line art), then down to SIZE.
Needs: pip install ncnn scipy, and the folder models out of the wheel realesrgan-ncnn-py:  python3 tools/smooth-house.py <models>
Then: python3 tools/cut-sprites.py forest. A new sheet that comes as pixel art goes the same way: measure its BLOCK first."""
import os, sys
import ncnn
import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); MODEL = os.path.join(sys.argv[1], 'realesrgan-x4plus-anime'); BLOCK, SIZE = 2.835, 1.4
net = ncnn.Net(); net.opt.num_threads = os.cpu_count(); net.opt.use_fp16_packed = net.opt.use_fp16_storage = net.opt.use_fp16_arithmetic = False  # half precision ruins the colours
assert net.load_param(MODEL + '.param') == 0 and net.load_model(MODEL + '.bin') == 0

def run(a):
    own = np.ascontiguousarray(a.astype('f4').transpose(2, 0, 1) / 255); ex = net.create_extractor(); ex.input('data', ncnn.Mat(own).clone()); ok, o = ex.extract('output'); assert ok == 0
    out = np.clip(np.array(o).transpose(1, 2, 0), 0, 1) * 255; back = out.reshape(a.shape[0], 4, a.shape[1], 4, 3).mean((1, 3)); assert np.abs(back - a).mean() < 14, 'a tile came out wrong'; return out
def quad(c, T=160, m=12):  # in tiles, or it eats all the memory
    h, w = c.shape[:2]; o = np.zeros((h * 4, w * 4, 3), 'f4'); p = np.pad(c, ((m, m), (m, m), (0, 0)), 'edge')
    for y in range(0, h, T):
        for x in range(0, w, T):
            r = run(p[y:y + T + 2 * m, x:x + T + 2 * m]); hh, ww = min(T, h - y), min(T, w - x); o[y * 4:(y + hh) * 4, x * 4:(x + ww) * 4] = r[m * 4:(m + hh) * 4, m * 4:(m + ww) * 4]
    return Image.fromarray((o + .5).clip(0, 255).astype('u1'))

for name in ('treehouse', 'treehouse_front'):
    im = Image.open(f'{ROOT}/background/forest/{name}.webp').convert('RGBA'); a = np.asarray(im); low = (round(im.width / BLOCK), round(im.height / BLOCK)); to = (round(im.width * SIZE), round(im.height * SIZE))
    at = ndimage.distance_transform_edt(a[..., 3] < 200, return_distances=False, return_indices=True); c = Image.fromarray(a[..., :3][at[0], at[1]])  # colour runs on under the clear pixels, so no edge gets a halo
    rgb = quad(np.asarray(c.resize(low, Image.LANCZOS))).resize(to, Image.LANCZOS)
    alpha = quad(np.asarray(im.getchannel('A').resize(low, Image.LANCZOS).convert('RGB'))).convert('L').resize(to, Image.LANCZOS).point(lambda v: max(0, min(255, round((v - 70) * 1.65))))
    rgb.putalpha(alpha); rgb.save(f'{ROOT}/background/forest/{name}-smooth.webp', quality=93, alpha_quality=95, method=6); print(name, rgb.size)
