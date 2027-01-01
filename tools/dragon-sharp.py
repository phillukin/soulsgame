#!/usr/bin/env python3
"""Redraws the dragon's sheet at twice the size, so that Sangrath, who is shown bigger than his art, has clean lines instead of a blur, and lays his body down.
    effects/dragon-form.webp  ->  effects/dragon-form-2x.webp   every box of DRAKE_ART, doubled by waifu2x (a network trained on line art, noise level 1)
    effects/dragonling.webp   ->  effects/dread-dead.webp       the dragonling's lying pose, four times the size, folded flat: hips, belly, legs, tail and chin on the ground
Needs: pip install ncnn scipy, and the folder models-cunet out of the wheel waifu2x-ncnn-py:  python3 tools/dragon-sharp.py <models-cunet>
Then: python3 tools/cut-sprites.py arts, and python3 tools/cut-sprites.py crimson. The game itself loads neither of the two sheets."""
import json, os, re, sys
import ncnn
import numpy as np
from PIL import Image
from scipy import ndimage

Image.MAX_IMAGE_PIXELS = None; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); MODEL = os.path.join(sys.argv[1], 'noise1_scale2.0x_model')
net = ncnn.Net(); net.opt.num_threads = os.cpu_count(); net.opt.use_fp16_packed = net.opt.use_fp16_storage = net.opt.use_fp16_arithmetic = net.opt.use_packing_layout = False  # half precision ruins the colours
assert net.load_param(MODEL + '.param') == 0 and net.load_model(MODEL + '.bin') == 0

def run(a):
    h, w = a.shape[:2]; H, W = (h + 3) // 4 * 4, (w + 3) // 4 * 4; p = np.pad(a, ((18, 18 + H - h), (18, 18 + W - w), (0, 0)), 'edge').astype('f4') / 255
    own = np.ascontiguousarray(p.transpose(2, 0, 1)); inp = ncnn.Mat(own).clone(); ex = net.create_extractor(); ex.input('Input1', inp); ok, o = ex.extract('Eltwise4'); assert ok == 0  # a Mat only borrows the array: without its own copy it reads freed memory, and the picture is full of noise
    out = (np.clip(np.array(o).transpose(1, 2, 0)[:h * 2, :w * 2], 0, 1) * 255 + .5).astype('u1'); back = out.astype('f4').reshape(h, 2, w, 2, 3).mean((1, 3)); assert np.abs(back - a).mean() < 6, 'a tile came out wrong'; return out
def double(im, T=288, m=8):  # in tiles, or it eats all the memory. Colour is spread out under the clear pixels first, so no edge gets a halo
    a = np.asarray(im.convert('RGBA')); at = ndimage.distance_transform_edt(a[..., 3] < 90, return_distances=False, return_indices=True); c = a[..., :3][at[0], at[1]]; h, w = c.shape[:2]; o = np.zeros((h * 2, w * 2, 3), 'u1')
    for y in range(0, h, T):
        for x in range(0, w, T):
            y0, x0 = max(0, y - m), max(0, x - m); r = run(c[y0:y + T + m, x0:x + T + m]); hh, ww = min(T, h - y), min(T, w - x); o[y * 2:(y + hh) * 2, x * 2:(x + ww) * 2] = r[(y - y0) * 2:(y - y0 + hh) * 2, (x - x0) * 2:(x - x0 + ww) * 2]
    return Image.fromarray(np.dstack([o, np.asarray(im.getchannel('A').resize((w * 2, h * 2), Image.BICUBIC))]), 'RGBA')
def trim(im): return im.crop(im.getchannel('A').point(lambda v: 255 if v > 24 else 0).getbbox())

def lay_down(im):
    """At x (key), old height -> new height; between two keys the one goes over into the other. Heights above 340 (the wings) are pressed to 74%"""
    KEYS = {0: [(560, 560), (800, 628), (968, 790)], 150: [(560, 600), (800, 662), (968, 792)], 650: [(560, 632), (800, 686), (968, 796)], 760: [(640, 692), (900, 768), (968, 800)],
            1000: [(640, 650), (900, 768), (968, 800)], 1300: [(660, 660), (900, 772), (968, 800)], 1560: [(500, 452), (660, 614), (968, 922)], 1796: [(500, 452), (660, 614), (968, 922)]}
    a = np.asarray(im).astype('f4'); a[..., :3] *= a[..., 3:] / 255; h, w = a.shape[:2]; xs = sorted(KEYS); ys = np.arange(0, h + 1, 4); out = np.zeros_like(a)
    def new(k, y): d = max(0, k[0][1] - k[0][0]); return np.where(y < 340, 340 - (340 - y) * .74 + d, np.interp(y, [340] + [p[0] for p in k], [340 + d] + [p[1] for p in k]))
    for x in range(w):
        i = max(0, min(len(xs) - 2, np.searchsorted(xs, x) - 1)); u = (x - xs[i]) / (xs[i + 1] - xs[i]); u = u * u * (3 - 2 * u); to = new(KEYS[xs[i]], ys) * (1 - u) + new(KEYS[xs[i + 1]], ys) * u
        src = np.interp(np.arange(h + 1), to, ys, left=0, right=h); sums = np.vstack([np.zeros((1, 4)), np.cumsum(a[:, x], 0)]); at = np.stack([np.interp(src, np.arange(h + 1), sums[:, c]) for c in range(4)], 1); d = np.diff(src)[:, None]
        out[:, x] = np.where(d > 1e-3, np.diff(at, axis=0) / np.maximum(d, 1e-3), 0)
    out[..., :3] = np.where(out[..., 3:] > .5, out[..., :3] * 255 / np.maximum(out[..., 3:], 1e-3), 0); return trim(Image.fromarray(np.clip(out + .5, 0, 255).astype('u1'), 'RGBA'))

if __name__ == '__main__':
    im = Image.open(f'{ROOT}/effects/dragonling.webp').convert('RGBA'); w = im.width // 4
    lay_down(double(double(trim(im.crop((2 * w, 3 * w, 3 * w, 4 * w)))))).save(f'{ROOT}/effects/dread-dead.webp', quality=94, method=6)
    im = Image.open(f'{ROOT}/effects/dragon-form.webp').convert('RGBA'); out = Image.new('RGBA', (im.width * 2, im.height * 2))
    for b in json.loads(re.search(r'^const DRAKE_ART = (.*);$', open(f'{ROOT}/js/greatsword-arts.js').read(), re.M).group(1)).values(): out.paste(double(im.crop((b[0], b[1], b[0] + b[2], b[1] + b[3]))), (b[0] * 2, b[1] * 2))
    out.save(f'{ROOT}/effects/dragon-form-2x.webp', quality=88, alpha_quality=95, method=4)
