#!/usr/bin/env python3
"""Light maps for the big scenery: what Gemini painted -> what js/relief.js reads.

    python3 tools/light-maps.py show background/parts/cave_1.webp out.png          the picture to show Gemini (flat blue round it)
    python3 tools/light-maps.py add cave_1 height.jpg [rough.jpg]                   Gemini's answers -> background/light/cave_1_height.webp, cave_1_rough.webp
    python3 tools/light-maps.py build [cave_1 ...]                                  -> background/light/cave_1.webp and its line in data/light-maps.json

`<pack>` is a pack in data/sprite-packs.json or one of the single paintings in LAYERS below.

The finished map is half the size of its picture (a third for FAR ones) and grey: three pictures of it, one under the other.
    1. which way the surface leans, left to right     (128 = straight at you)
    2. the same, top to bottom
    3. 166 to 255: dry, 0 to 70: wet or polished, each by how deep in a crack it lies (255 and 0 = deepest). 86 to 150: a far view, by how near it is.
       Open ground lies next to the far views, so that a soft edge over one, half of each, never reads as a dark crack
Leaning and cracks are worked out from the height, so they always line up. Glowing things (crystals) stay flat.
A map belongs to one version of its pack (`of`, the pack's hash): cut a pack again and its map is ignored until it is made again.
"""
import hashlib, io, json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHAPES = [(1, 1), (3, 2), (2, 3), (3, 4), (4, 3), (4, 5), (5, 4), (9, 16), (16, 9), (21, 9)]  # what Gemini can answer in
GAIN = {'flesh_wall': 0.7, 'flesh_floors': 0.7, 'forest_ruins': 0.7, 'forest_trees': 0.5, 'forest_treehouse': 0.6, 'forest_shack': 0.7, 'arena_front': 0.7, 'blood_pillars': 0.8}  # how strongly the height stands out, if not 1
LAYERS = {      # single paintings: name -> key of LAYERS in js/assets.js, file
    'arena_front': ('fg', 'background/1-0.webp'), 'arena_cathedral': ('bg', 'background/1-1.webp'), 'cave_backdrop': ('caveBg', 'background/2-0.jpeg'), 'forest_backdrop': ('forestBg', 'background/forest/backdrop.webp'),
    'forest_line': ('forestLine', 'background/parts/forest_line.webp'), 'blood_far': ('bloodFar', 'background/parts/blood_far.webp'), 'blood_pillars': ('bloodMid', 'background/parts/blood_pillars.webp')}
FAR = {'arena_cathedral', 'cave_backdrop', 'forest_backdrop', 'forest_line', 'blood_far'}  # no stones to shape, only distance: the lamps of the foreground hardly reach the farthest parts

def frame(w, h):
    """The blue canvas round a picture: the smallest in one of SHAPES"""
    def size(a, b): W = max(w, -(-h * a // b)); return W, max(h, round(W * b / a))
    return min((size(*s) for s in SHAPES), key=lambda s: s[0] * s[1])

def show(src, out):
    im = Image.open(src).convert('RGBA'); W, H = frame(*im.size); s = Image.new('RGBA', (W, H), (0, 0, 255, 255)); s.alpha_composite(im, ((W - im.width) // 2, (H - im.height) // 2)); s.convert('RGB').save(out); print(out, s.size)

def packs(): return json.load(open(f'{ROOT}/data/sprite-packs.json'))

def source(name): return f'{ROOT}/' + (LAYERS[name][1] if name in LAYERS else packs()[name]['file'])

def add(name, *pics):
    w, h = Image.open(source(name)).size; W, H = frame(w, h); x, y = (W - w) // 2, (H - h) // 2; os.makedirs(f'{ROOT}/background/light', exist_ok=True)
    for kind, pic in zip(('height', 'rough'), pics):
        im = Image.open(pic).convert('L'); off = abs(im.width / im.height / (W / H) - 1); assert off < 0.02, f'{pic} has another shape than the picture shown ({off:.1%})'
        im.resize((W, H), Image.LANCZOS).crop((x, y, x + w, y + h)).save(f'{ROOT}/background/light/{name}_{kind}.webp', quality=90, method=6); print(name, kind)

def spread(a, inside, n):
    """Carry the values at the rim outwards, so that an outline is no cliff"""
    at = nd.distance_transform_edt(~inside, return_distances=False, return_indices=True); out = a[tuple(at)]; return np.where(inside, a, nd.gaussian_filter(out, n))

def piece(art, height, rough, gain):
    """One piece of a pack, at half size -> its three planes"""
    a = art[..., 3] / 255.; inside = a > 0.5
    if not inside.any(): return np.stack([np.full(a.shape, 128.), np.full(a.shape, 128.), np.full(a.shape, 166.)])
    core = nd.binary_erosion(inside, iterations=4, border_value=1); h = spread(height / 255., core if core.any() else inside, 2); rgb = art[..., :3].astype(float); hi = rgb.max(2); cold = np.minimum(rgb[..., 1], rgb[..., 2]) - rgb[..., 0]
    glow = nd.gaussian_filter(np.clip((cold - 34) / 40, 0, 1) * np.clip((hi - 90) / 60, 0, 1), 1.2)   # crystals and their light
    lean = [0., 0.]
    for blur, k in ((0.8, 2.6), (2.5, 8.), (7, 15.)):   # chips and cracks, the edges of stones, the round of whole blocks
        s = nd.gaussian_filter(h, blur); lean[0] = lean[0] - nd.sobel(s, 1) / 8 * k; lean[1] = lean[1] - nd.sobel(s, 0) / 8 * k
    nx, ny = (v * gain * (1 - glow) for v in lean); steep = np.sqrt(nx * nx + ny * ny) + 1e-6; cap = np.tanh(steep / 1.3) * 1.3 / steep; nx, ny = nx * cap, ny * cap   # the edge of something near is no wall
    long = np.sqrt(nx * nx + ny * ny + 1); nx, ny = nx / long, ny / long
    deep = sum(k * np.clip(nd.gaussian_filter(h, b) - h, 0, 1) for b, k in ((4, 2.4), (14, 1.8))); air = np.clip(1 - deep, 0.25, 1); air = air + (1 - air) * glow
    dry = nd.median_filter(rough, 5) >= 84 if rough is not None else np.ones(a.shape, bool)   # a dark crack is not wet
    dry = nd.median_filter((dry & (glow < 0.5)).astype(np.uint8), 7) > 0   # crystal is smooth, also where Gemini left it out. In whole patches: single specks glitter
    thin = nd.gaussian_filter((~nd.binary_dilation(nd.binary_opening(a > 0.96, iterations=2, border_value=1), iterations=4)).astype(float), 2); nx, ny, air, dry = nx * (1 - thin), ny * (1 - thin), air + (1 - air) * thin, dry | (thin > 0.5)   # smoke and fading edges have no surface
    return np.stack([nx * 127 + 128, ny * 127 + 128, np.where(dry, 255 - air * 89, air * 70)])

def build(names):
    os.chdir(ROOT); P = packs(); path = 'data/light-maps.json'; L = json.load(open(path)) if os.path.exists(path) else {}
    for name in names or sorted(f[:-12] for f in os.listdir('background/light') if f.endswith('_height.webp')):
        pics = [Image.open(f).convert('L') if os.path.exists(f) else None for f in (f'background/light/{name}_{k}.webp' for k in ('height', 'rough'))]
        def save(out, size, more, tail=''):
            buf = io.BytesIO(); Image.fromarray(np.clip(out.reshape(3 * size[1], size[0]), 0, 255).round().astype(np.uint8)).save(buf, 'WEBP', quality=88, method=6); data = buf.getvalue(); file = f'background/light/{name}{tail}.webp'
            open(file, 'wb').write(data); print(file, size, len(data) // 1024, 'KB'); return {'file': file, 'hash': hashlib.sha1(data).hexdigest()[:8], 'size': size, **more}
        if name in LAYERS:
            key, file = LAYERS[name]; art = Image.open(file).convert('RGBA'); k = 3 if name in FAR else 2; to = (art.width // k, art.height // k); cut = lambda im: None if im is None else np.asarray(im.resize(to, Image.BOX)).astype(float)
            if name in FAR: h = nd.gaussian_filter(nd.grey_closing(cut(pics[0]), 7), 1); q = np.stack([np.full(h.shape, 128.), np.full(h.shape, 128.), 86 + h / 255 * 64])
            else: q = piece(cut(art), cut(pics[0]), cut(pics[1]), GAIN.get(name, 1))
            L[name] = save(q, list(to), {'layer': key, 'from': list(art.size)}); continue
        def pack(p, tail=''):
            art = Image.open(p['file']).convert('RGBA'); W, H = art.width // 2 + 1, art.height // 2 + 1; out = np.zeros((3, H, W)); out[:2] = 128; out[2] = 166
            for (x, y, w, h, *_), (x0, y0, w0, h0, *_) in zip(p['parts'], P[name]['parts']): # each by itself, so that no neighbour bleeds in. The smaller set for phones takes its shapes from the big one
                to = (max(1, w // 2), max(1, h // 2)); cut = lambda im: None if im is None else np.asarray(im.crop((x0, y0, x0 + w0, y0 + h0)).resize(to, Image.BOX)).astype(float)
                out[:, y // 2:y // 2 + to[1], x // 2:x // 2 + to[0]] = piece(np.asarray(art.crop((x, y, x + w, y + h)).resize(to, Image.BOX)), cut(pics[0]), cut(pics[1]), GAIN.get(name, 1))
            return save(out, [W, H], {'of': p['hash']}, tail)
        L[name] = pack(P[name])
        if 'small' in P[name]: L[name]['small'] = pack(P[name]['small'], '_s')
    json.dump(L, open(path, 'w'), indent=1, sort_keys=True); open(path, 'a').write('\n')

if __name__ == '__main__':
    {'show': lambda a: show(*a), 'add': lambda a: add(*a), 'build': build}[sys.argv[1]](sys.argv[2:])
