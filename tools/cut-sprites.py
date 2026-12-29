#!/usr/bin/env python3
"""Cut the big art sheets into small ready-made sprite packs. Run after changing any sheet in character/, background/, effects/ or creatures/.

    python3 tools/cut-sprites.py creatures    only the creature sheets, using the frame boxes in js/creatures.js. Leaves every other pack alone
    python3 tools/cut-sprites.py guard        only effects/guard.webp (block ward and parry burst, 4 x 4 frames)
    python3 tools/cut-sprites.py forest       only background/forest (the hub), using the boxes in FOREST below
    python3 tools/cut-sprites.py              everything (needs: pip install playwright pillow, and a Chromium for playwright)

It opens the game with the packs blocked, so the game slices the original sheets itself, then saves exactly those sprites:
    character/parts, background/parts, effects/parts   one lossless WebP per piece of gear, skill effect or cave set
    data/sprite-packs.json                             where each sprite sits in its pack, plus a hash so browsers notice changes
"""
import base64, functools, hashlib, http.server, io, json, os, re, shutil, sys, threading
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
THUMB = 112
GRAB = '''() => {
  const seen = new Map(), out = { names: {}, pixels: [], cave: CAVE_SHEET_DEFS.map(d => d.keys) };
  for (const [kind, set] of [['s', spriteParts], ['c', caveParts]]) for (const name in set) {
    const c = set[name]; if (!c || !c.width) continue;
    if (kind === 's' && CREATURES[name.split('_')[0]]) continue; // cut_creatures() does these
    if (!seen.has(c)) { seen.set(c, out.pixels.length); out.pixels.push(c.toDataURL('image/png')); }
    out.names[kind + ':' + name] = seen.get(c);
  }
  return out;
}'''

def page_on(use):
    """Serve the game, open it with the packs blocked, and return use(page)"""
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    Quiet.extensions_map['.webp'] = 'image/webp'
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=ROOT))
    srv.handle_error = lambda *a: None   # the page is closed while it is still loading other art
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        b = p.chromium.launch(); pg = b.new_page()
        pg.route('**/sprite-packs.json*', lambda r: r.abort())
        pg.goto(f'http://127.0.0.1:{srv.server_port}/index.html', wait_until='commit')
        r = use(pg); b.close()
    srv.shutdown()
    return r

def grab():
    def use(pg):
        pg.wait_for_function('typeof initialLoadDone !== "undefined" && initialLoadDone', timeout=300000, polling=250)
        assert pg.evaluate('Object.keys(sourceSheetImgs).length === Object.keys(SHEET_FILES).length'), 'a sheet is missing'
        return pg.evaluate(GRAB)
    r = page_on(use)
    r['pixels'] = [Image.open(io.BytesIO(base64.b64decode(u.split(',')[1]))).convert('RGBA') for u in r['pixels']]
    return r

def pack_of(name, cave):
    kind, n = name.split(':', 1)
    if kind == 'c':
        return next((f'background/parts/cave_{i + 1}' for i, keys in enumerate(cave) if n in keys), None)
    if n.startswith('blood_'): return 'effects/parts/blood'
    m = re.match(r'vfx_q(\d+)_', n)
    if m: return f'effects/parts/vfx_{m[1]}'
    m = re.match(r'(arms|legs)_(\d+)_', n)
    if m: return f'character/parts/{m[1]}_{m[2]}'
    m = re.match(r'(?:chest|chestside)_(\d+)$', n)
    if m: return f'character/parts/chest_{m[1]}'
    m = re.match(r'(?:sprint)?head_(.+?)(?:_dead)?$', n)
    if m: return f'character/parts/head_{m[1]}'
    if re.match(r'(sword|helmet)_\d+$|shield_s\d+$', n): return 'character/parts/' + n
    return None

def atlas(sprites):
    """Shelf-pack {key: image}; returns the sheet and {key: [x, y, w, h]}"""
    order = sorted(sprites, key=lambda k: (-sprites[k].height, k))
    limit = max(max(i.width for i in sprites.values()), min(2048, int(sum((i.width + 1) * (i.height + 1) for i in sprites.values()) ** 0.5 * 1.15)))
    x = y = row = 0; at = {}
    for k in order:
        i = sprites[k]
        if x and x + i.width > limit: x, y, row = 0, y + row + 1, 0
        at[k] = [x, y, i.width, i.height]; x += i.width + 1; row = max(row, i.height)
    sheet = Image.new('RGBA', (max(a[0] + a[2] for a in at.values()), max(a[1] + a[3] for a in at.values())))
    for k, a in at.items(): sheet.paste(sprites[k], (a[0], a[1]))
    return sheet, at

def cut_creatures():
    """The sheets named in js/creatures.js -> creatures/parts/creature_<kind>.webp, one picture per frame named <kind>_<pose>_<n>"""
    def use(pg):
        pg.wait_for_function('typeof CREATURES !== "undefined"', timeout=60000)
        return pg.evaluate('CREATURES')
    built = {}
    shutil.rmtree(f'{ROOT}/creatures/parts', ignore_errors=True); os.makedirs(f'{ROOT}/creatures/parts')
    for kind, d in page_on(use).items():
        path = f'creatures/parts/creature_{kind}'; art = {}; cut = {}
        for pose, frames in d['frames'].items():
            k = d.get('cutBy', {}).get(pose, d.get('cutTo', 1))
            file = d.get('sheets', {}).get(pose) or d['sheet']
            if file not in art: art[file] = Image.open(f'{ROOT}/{file}').convert('RGBA')
            for i, (x, y, w, h, *_) in enumerate(frames):
                c = art[file].crop((x, y, x + w, y + h))
                cut[f'{kind}_{pose}_{i}'] = c if k == 1 or w < 200 else c.convert('RGBa').resize((round(w * k), round(h * k)), Image.LANCZOS).convert('RGBA')
        for n, c in cut.items(): assert c.getbbox(), n + ' is empty: check its box in js/creatures.js'
        sheet, at = atlas(cut); buf = io.BytesIO(); sheet.save(buf, 'WEBP', lossless=True, quality=90, method=5); data = buf.getvalue()
        open(f'{ROOT}/{path}.webp', 'wb').write(data)
        built[path] = {'file': path + '.webp', 'hash': hashlib.sha1(data).hexdigest()[:8], 'bytes': len(data), 'parts': [[*at[n], n] for n in cut]}
    return built

def cut_guard():
    """effects/guard.webp, 4 x 4 equal frames -> effects/parts/guard.webp as guard_<row>_<column>. Whole frames, so they all share one centre"""
    im = Image.open(f'{ROOT}/effects/guard.webp').convert('RGBa'); c = im.width // 4
    sheet, at = atlas({f'guard_{r}_{i}': im.crop((i * c, r * c, i * c + c, r * c + c)).resize((384, 384), Image.LANCZOS).convert('RGBA') for r in range(4) for i in range(4)})
    buf = io.BytesIO(); sheet.save(buf, 'WEBP', lossless=True, quality=90, method=5); data = buf.getvalue()
    open(f'{ROOT}/effects/parts/guard.webp', 'wb').write(data)
    return {'effects/parts/guard': {'file': 'effects/parts/guard.webp', 'hash': hashlib.sha1(data).hexdigest()[:8], 'bytes': len(data), 'parts': [[*at[n], n] for n in sorted(at)]}}

# The hub's art. New sheets come on flat blue: cut that out first with tools/key-blue.py.
# sheet: { name: [left, top, right, bottom, size] }. Rough boxes: empty margins are trimmed off. `size` shrinks what is only ever shown small.
FOREST = {
    'trees': {'oak': [40, 240, 1040, 1270, 1], 'maple': [1045, 240, 1758, 1270, 1], 'bare_tree': [1762, 240, 2530, 1270, 1]},
    'giant': {'giant_base': [20, 130, 1072, 1400, 1], 'giant_crown': [1488, 110, 2560, 1320, 1]},
    'boughs': {'bough_long': [40, 70, 820, 450, .85], 'bough_mid': [975, 110, 1610, 400, .85], 'bough_short': [1915, 110, 2390, 420, .85], 'bough_moss': [920, 560, 1660, 945, .85],
               'bough_dead': [1800, 560, 2480, 900, .85], 'bough_full': [40, 1050, 820, 1385, .85], 'bough_plank': [990, 1030, 1600, 1415, .85], 'clump': [1910, 1040, 2390, 1390, .85]},
    'ground': {'ground_l': [90, 150, 770, 436, .7], 'ground_mid': [950, 150, 1625, 436, .7], 'ground_r': [1805, 150, 2485, 436, .7], 'ground_flag': [1805, 665, 2485, 920, .7],
               'ground_ledge': [1020, 1065, 1550, 1400, .7], 'mound': [1755, 1175, 2540, 1405, .7]},
    'leaves': {'leaf_0': [100, 80, 540, 430, .12], 'leaf_1': [750, 60, 1190, 445, .12], 'leaf_2': [1385, 90, 1840, 415, .12], 'leaf_3': [2050, 80, 2460, 420, .12],
               'leaf_pile': [40, 620, 610, 925, .55], 'litter': [680, 710, 1260, 905, .5], 'fern': [1335, 560, 1890, 920, .55], 'thorn': [1960, 570, 2520, 910, .6],
               'dry_grass': [40, 1030, 612, 1375, .5], 'mushrooms': [695, 1160, 1240, 1385, .5], 'log': [1325, 1095, 1900, 1390, .6], 'stump': [1970, 1080, 2530, 1395, .5]},
    'ruins': {'arch': [110, 25, 755, 470, 1], 'column': [1110, 30, 1465, 475, 1], 'column_stub': [1940, 170, 2350, 475, .7], 'window_wall': [110, 505, 745, 950, 1], 'low_wall': [920, 655, 1655, 950, .8],
              'steps': [1860, 570, 2430, 950, .8], 'statue': [255, 995, 605, 1420, 1], 'graves': [955, 1085, 1625, 1415, .7], 'rubble': [1800, 1115, 2480, 1415, .7]},
    'camp': {'tent': [60, 25, 805, 465, .9], 'tent_small': [970, 85, 1610, 455, .8], 'bedroll': [1870, 140, 2420, 435, .4], 'fire_pit': [170, 690, 675, 930, .6], 'campfire': [1030, 510, 1535, 930, .6],
             'bench': [1850, 590, 2445, 930, .5], 'pot': [215, 985, 640, 1415, .5], 'lantern': [1165, 990, 1460, 1425, .7], 'chest': [1910, 1050, 2385, 1415, .35]},
    'merchant': {'wagon': [65, 105, 830, 645, 1], 'stall': [950, 105, 1630, 640, .8], 'crates': [1820, 195, 2460, 635, .6], 'board': [125, 810, 735, 1395, .6], 'sign': [1085, 800, 1500, 1395, .6],
                 'cave_mouth': [1740, 810, 2535, 1395, 1.25]},
}
# The tree houses are drawn from a corner, so their floors run downhill both ways. Each half is slid down, column by column, until its floor is level.
# box, x of the front corner, drop per px to its left and right; then what passes IN FRONT of somebody inside, as outlines in the levelled picture (saved as <name>_front)
FOREST_HOUSES = {
    'hut': [[320, 90, 1010, 715], 640, .237, .17, [
        [(0, 20), (330, 0), (500, 20), (640, 250), (600, 257), (575, 237), (340, 238), (310, 262), (60, 300), (0, 290)], [(48, 250), (150, 250), (150, 340), (198, 366), (198, 428), (48, 440)], [(300, 230), (345, 222), (345, 440), (300, 440)],
        [(425, 380), (462, 380), (462, 520), (425, 520)], [(503, 368), (545, 368), (545, 520), (503, 520)], [(590, 393), (626, 393), (626, 480), (590, 480)], [(645, 402), (678, 402), (678, 480), (645, 480)]]],
    'manor': [[1335, 50, 2315, 755], 1735, .28, .18, [
        [(100, 20), (850, 20), (980, 312), (900, 300), (790, 306), (600, 282), (440, 268), (400, 268), (170, 285), (100, 312)], [(300, 250), (425, 250), (425, 470), (318, 470), (318, 312), (300, 312)], [(638, 270), (690, 270), (690, 470), (638, 470)],
        [(905, 290), (935, 290), (935, 480), (905, 480)], [(8, 420), (40, 420), (40, 441), (230, 434), (230, 402), (264, 402), (264, 438), (400, 384), (400, 402), (264, 460), (8, 470)]]],
    'lookout': [[262, 752, 1062, 1412], 835, .10, .46, [
        [(0, 60), (130, 30), (400, 18), (505, 130), (470, 137), (450, 120), (345, 165), (300, 212), (0, 216)], [(46, 200), (82, 200), (82, 390), (46, 390)], [(280, 195), (314, 195), (314, 392), (280, 392)],
        [(26, 316), (560, 298), (560, 323), (26, 338)], [(551, 266), (592, 266), (592, 400), (551, 400)], [(590, 303), (782, 322), (782, 345), (590, 324)], *[[(x - 9, 288), (x + 9, 288), (x + 9, 392), (x - 9, 392)] for x in (128, 207, 366, 470, 634, 701)], [(733, 284), (768, 284), (768, 396), (733, 396)]]],
    'ruin_hut': [[1465, 755, 2310, 1412], 1755, .32, .218, [
        [(0, 60), (290, 60), (420, 130), (470, 200), (500, 290), (470, 330), (350, 310), (290, 300), (270, 262), (100, 300), (0, 345)], [(560, 85), (690, 80), (842, 312), (780, 326), (600, 300), (565, 258), (620, 200)],
        [(66, 290), (290, 250), (290, 505), (216, 505), (216, 330), (140, 330), (140, 505), (66, 505)], [(640, 400), (682, 400), (682, 500), (640, 500)]]],
}
def level_house(im, box, corner, left, right):
    import numpy as np
    a = np.asarray(im.crop(box)).astype(float); h, w = a.shape[:2]; x = np.arange(w) + box[0]; a[..., :3] *= a[..., 3:] / 255
    drop = np.where(x < corner, (corner - x) * left, (x - corner) * right); out = np.zeros((h + int(drop.max()) + 2, w, 4))
    for i, d in enumerate(drop):
        n, t = int(d), d - int(d); out[n:n + h, i] += a[:, i] * (1 - t); out[n + 1:n + 1 + h, i] += a[:, i] * t
    out[..., :3] = np.where(out[..., 3:] > 0, out[..., :3] * 255 / np.maximum(out[..., 3:], 1e-3), 0)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')
def cut_forest():
    """background/forest/*.webp -> background/parts/forest_<sheet>.webp, pictures named f_<name>, and the repeating tree line. Slightly lossy: these came from JPEGs, and they load first in a new game"""
    from PIL import ImageDraw, ImageChops
    built = {}
    def save(sheet, pics):
        img, at = atlas(pics); buf = io.BytesIO(); img.save(buf, 'WEBP', quality=90, alpha_quality=100, method=6); data = buf.getvalue(); path = f'background/parts/forest_{sheet}'
        open(f'{ROOT}/{path}.webp', 'wb').write(data); built[path] = {'file': path + '.webp', 'hash': hashlib.sha1(data).hexdigest()[:8], 'bytes': len(data), 'parts': [[*at[n], n] for n in pics]}
    for sheet, boxes in FOREST.items():
        im = Image.open(f'{ROOT}/background/forest/{sheet}.webp').convert('RGBA'); pics = {}
        for n, (*box, k) in boxes.items():
            c = im.crop(box); c = c.crop(c.getchannel('A').point(lambda v: 255 if v > 60 else 0).getbbox())
            pics['f_' + n] = c if k == 1 else c.convert('RGBa').resize((round(c.width * k), round(c.height * k)), Image.LANCZOS).convert('RGBA')
        if sheet == 'camp': # the flame alone, which the game moves over the unlit fire
            r, g, b, a = im.crop((1165, 510, 1400, 860)).split(); hot = ImageChops.multiply(r.point(lambda v: max(0, min(255, (v - 185) * 6))), ImageChops.subtract(r, b).point(lambda v: max(0, min(255, (v - 85) * 6)))); hot = ImageChops.multiply(hot, a.point(lambda v: max(0, min(255, (v - 110) * 2))))
            c = Image.merge('RGBA', (r, g, b, hot)); pics['f_flame'] = c.convert('RGBa').resize((round(c.width * .6), round(c.height * .6)), Image.LANCZOS).convert('RGBA')
        save(sheet, pics)
    im = Image.open(f'{ROOT}/background/forest/houses.webp').convert('RGBA'); pics = {}
    for n, (box, corner, left, right, fronts) in FOREST_HOUSES.items():
        whole = level_house(im, box, corner, left, right); mask = Image.new('L', whole.size); d = ImageDraw.Draw(mask)
        for f in fronts: d.polygon(f, fill=255)
        near = whole.copy(); near.putalpha(ImageChops.multiply(whole.getchannel('A'), mask)); pics['f_' + n], pics[f'f_{n}_front'] = whole, near
    save('houses', pics)
    im = Image.open(f'{ROOT}/background/forest/treeline.webp').convert('RGBA'); w, soft = 2520, 56; line = im.crop((0, 440, w, im.height)) # its two ends melt into each other
    ramp = Image.new('L', (soft, line.height)); [ramp.paste(255 - round(255 * i / soft), (i, 0, i + 1, line.height)) for i in range(soft)]
    line.paste(Image.composite(im.crop((w, 440, w + soft, im.height)), line.crop((0, 0, soft, line.height)), ramp), (0, 0)); line.convert('RGBa').resize((1890, round(line.height * .75)), Image.LANCZOS).convert('RGBA').save(f'{ROOT}/background/parts/forest_line.webp', 'WEBP', quality=88, method=6)
    return built

def write_manifest(manifest):
    with open(f'{ROOT}/data/sprite-packs.json', 'w') as f:
        f.write('{\n' + ',\n'.join(f'{json.dumps(k)}: {json.dumps(v, separators=(",", ":"))}' for k, v in sorted(manifest.items(), key=lambda kv: kv[1]['file'][:-5])) + '\n}\n')

def main():
    if 'creatures' in sys.argv[1:]:
        old = {k: v for k, v in json.load(open(f'{ROOT}/data/sprite-packs.json')).items() if not k.startswith('creature_')}
        new = {p.split('/')[-1]: v for p, v in cut_creatures().items()}; write_manifest({**old, **new})
        print(', '.join(f"{k}: {len(v['parts'])} frames, {v['bytes'] / 1e6:.1f} MB" for k, v in new.items())); return
    if 'forest' in sys.argv[1:]:
        old = {k: v for k, v in json.load(open(f'{ROOT}/data/sprite-packs.json')).items() if not k.startswith('forest_')}
        new = {p.split('/')[-1]: v for p, v in cut_forest().items()}; write_manifest({**old, **new})
        print(', '.join(f"{k}: {len(v['parts'])}, {v['bytes'] / 1e6:.2f} MB" for k, v in new.items())); return
    if 'guard' in sys.argv[1:]:
        write_manifest({**json.load(open(f'{ROOT}/data/sprite-packs.json')), 'guard': cut_guard()['effects/parts/guard']}); return
    r = grab(); names, px, cave = r['names'], r['pixels'], r['cave']
    home = {}                                   # picture -> the pack that owns it
    for n, i in sorted(names.items()):
        p = pack_of(n, cave)
        if p and (i not in home or p.endswith('/sword_1')): home[i] = p
    packs = {}
    for n, i in names.items():
        assert i in home, 'no pack for ' + n
        packs.setdefault(home[i], {}).setdefault(i, []).append(n.split(':', 1)[1])
    for d in ('character', 'background', 'effects'):
        shutil.rmtree(f'{ROOT}/{d}/parts', ignore_errors=True); os.makedirs(f'{ROOT}/{d}/parts')
    def build(item):
        path, pics = item
        sheet, at = atlas({i: px[i] for i in pics}); buf = io.BytesIO()
        sheet.save(buf, 'WEBP', lossless=True, quality=90, method=5); data = buf.getvalue()
        open(f'{ROOT}/{path}.webp', 'wb').write(data)
        return path, {'file': path + '.webp', 'hash': hashlib.sha1(data).hexdigest()[:8], 'bytes': len(data),
                      'parts': [[*at[i], *sorted(pics[i])] for i in sorted(at)]}
    with ThreadPoolExecutor(4) as ex: built = dict(ex.map(build, sorted(packs.items())))
    # Small pictures for the inventory and character creation, so the menus never need the full art
    small = {}
    for n in names:
        k = n[2:]
        if n[0] == 's' and re.match(r'(sword|helmet|chest)_\d+$|shield_s\d+$|head_(?!.*_dead$)|arms_\d+_(upper_arm|forearm)_fg$|legs_\d+_(hips|shin_fg)$', k):
            i = px[names[n]].copy(); i.thumbnail((THUMB, THUMB), Image.LANCZOS); small[k] = i
    sheet, at = atlas(small); buf = io.BytesIO(); sheet.save(buf, 'WEBP', quality=90, method=6); data = buf.getvalue()
    open(f'{ROOT}/character/parts/thumbs.webp', 'wb').write(data)
    built['character/parts/thumbs'] = {'file': 'character/parts/thumbs.webp', 'hash': hashlib.sha1(data).hexdigest()[:8], 'bytes': len(data), 'parts': [[*at[k], k] for k in sorted(at)]}
    built.update(cut_creatures()); built.update(cut_guard()); built.update(cut_forest())
    manifest = {p.split('/')[-1]: v for p, v in sorted(built.items())}
    assert len(manifest) == len(built)
    write_manifest(manifest)
    print(len(manifest), 'packs,', len(names), 'sprites,', round(sum(v['bytes'] for v in manifest.values()) / 1e6, 1), 'MB')

if __name__ == '__main__': main()
