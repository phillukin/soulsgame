#!/usr/bin/env python3
"""Cut the big art sheets into small ready-made sprite packs. Run after changing any sheet in character/, background/, effects/ or creatures/.

    python3 tools/cut-sprites.py creatures    only the creature sheets, using the frame boxes in js/creatures.js. Leaves every other pack alone
    python3 tools/cut-sprites.py guard        only effects/guard.webp (block ward and parry burst, 4 x 4 frames)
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

def write_manifest(manifest):
    with open(f'{ROOT}/data/sprite-packs.json', 'w') as f:
        f.write('{\n' + ',\n'.join(f'{json.dumps(k)}: {json.dumps(v, separators=(",", ":"))}' for k, v in sorted(manifest.items(), key=lambda kv: kv[1]['file'][:-5])) + '\n}\n')

def main():
    if 'creatures' in sys.argv[1:]:
        old = {k: v for k, v in json.load(open(f'{ROOT}/data/sprite-packs.json')).items() if not k.startswith('creature_')}
        new = {p.split('/')[-1]: v for p, v in cut_creatures().items()}; write_manifest({**old, **new})
        print(', '.join(f"{k}: {len(v['parts'])} frames, {v['bytes'] / 1e6:.1f} MB" for k, v in new.items())); return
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
    built.update(cut_creatures()); built.update(cut_guard())
    manifest = {p.split('/')[-1]: v for p, v in sorted(built.items())}
    assert len(manifest) == len(built)
    write_manifest(manifest)
    print(len(manifest), 'packs,', len(names), 'sprites,', round(sum(v['bytes'] for v in manifest.values()) / 1e6, 1), 'MB')

if __name__ == '__main__': main()
