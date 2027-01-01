'use strict';

// RELIEF: light maps for the big scenery, so that a lamp, a spell or your own lantern shapes every stone it falls on.
// A map (background/light/<pack>.webp, made by tools/light-maps.py from Gemini's height and roughness pictures) belongs to a pack of art: the same pieces in the same places, half the size.
//
// How it gets to the screen without any drawing code knowing: floors and walls are painted into tiles, tiles onto the screen, and every one of those steps is a drawImage().
// While relief is on, drawImage() is followed: whatever is drawn from a picture that has a map (`.relief`) is drawn from the map as well, into the map of the canvas it goes to, at the same spot,
// turned and faded the same way. What has no map covers what lies under it. So the screen has a map of its own at the end (`reliefScreen`), and js/lux.js lights the finished picture with it.
// Switched off, drawImage() is the browser's own again and nothing here costs anything.
//
// In a map: red and green are how the surface leans (128 = straight at you), blue how wet and how deep in a crack it is, or for a far view how near (the numbers: tools/light-maps.py), alpha how much of it there is.
// A new pack: its line in data/light-maps.json comes from the tool; nothing to do here.

const RELIEF_SIZE = 0.5; // a map's share of its picture's width
const relief = { on: false, open: false, list: null, asked: null, plain: CanvasRenderingContext2D.prototype.drawImage, busy: false };
const reliefScreen = makeCanvas(1, 1);

// ---- Following every picture -----------------------------------------------------------------------------------
function followImage(img, ...a) {
  relief.plain.call(this, img, ...a);
  if (relief.busy) return; const to = this.canvas; if (!img.relief && !to.relief) return;
  if (to === canvas && !relief.open) return; // only the scenery and who stands before it: no fog, no darkness, no menus
  relief.busy = true; try { followInto(this, to, img, a); } finally { relief.busy = false; }
}
function followInto(x, to, img, a) {
  if (x.globalCompositeOperation !== 'source-over') return; // tints and masks: a map takes the shape of its finished picture later (wornMap)
  const M = x.getTransform(), map = img.relief ? wornMap(img, M) : null; if (!map && !to.relief) return;
  const W = img.width, H = img.height, [sx, sy, sw, sh, dx, dy, dw, dh] = a.length > 5 ? a : [0, 0, W, H, a[0], a[1], a.length > 2 ? a[2] : W, a.length > 2 ? a[3] : H];
  if (!map && Math.abs(M.a * dw) + Math.abs(M.b * dw) < 20) return; // a speck hides nothing
  if (!to.relief) { to.relief = makeCanvas(Math.ceil(to.width * RELIEF_SIZE), Math.ceil(to.height * RELIEF_SIZE)); }
  const r = to.relief.getContext('2d'), k = RELIEF_SIZE; to.worn = null;
  r.setTransform(M.a * k, M.b * k, M.c * k, M.d * k, M.e * k, M.f * k); r.globalAlpha = x.globalAlpha;
  if (!map) { r.globalCompositeOperation = 'destination-out'; r.drawImage(img, ...a); return; }
  r.globalCompositeOperation = 'destination-out'; r.drawImage(img, ...a); // first it hides what lies behind it, also where it has no map itself: far pillars shaped the light on the props in front of them
  const u = map.width / W, v = map.height / H; r.globalCompositeOperation = 'source-over'; r.drawImage(map, sx * u, sy * v, sw * u, sh * v, dx, dy, dw, dh);
}
// The map of a picture, cut to the shape the picture has now (edges that fade, bites taken out of it), and turned round if it is drawn mirrored
function wornMap(img, M) {
  const side = Math.abs(M.a) >= Math.abs(M.b) ? [M.a < 0, M.d < 0] : null; if (!side) return null; // lying on its side: tumbling rocks go without
  const worn = img.worn || (img.worn = {}), id = (side[0] ? 1 : 0) + (side[1] ? 2 : 0); if (worn[id]) return worn[id];
  const src = img.relief, c = makeCanvas(src.width, src.height), x = c.getContext('2d'); x.drawImage(src, 0, 0);
  if (id) { x.globalCompositeOperation = 'difference'; x.fillStyle = ['', '#f00', '#0f0', '#ff0'][id]; x.fillRect(0, 0, c.width, c.height); } // left becomes right, up becomes down
  x.globalCompositeOperation = 'destination-in'; x.drawImage(id ? src : img, 0, 0, c.width, c.height); if (id) x.drawImage(img, 0, 0, c.width, c.height);
  if (!id) img.relief = c; return worn[id] = c;
}

// ---- The screen's own map, once a frame -------------------------------------------------------------------------------
function reliefOpen() { // before the scenery is drawn
  relief.open = relief.on && !relief.asked; if (!relief.open) return;
  const w = Math.ceil(canvas.width * RELIEF_SIZE), h = Math.ceil(canvas.height * RELIEF_SIZE), c = reliefScreen; if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  const x = c.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.clearRect(0, 0, w, h); canvas.relief = c;
}
const reliefShut = () => { relief.open = false; }; // before darkness and fog

// ---- Loading ------------------------------------------------------------------------------------------------------------------
const reliefList = () => relief.list || (relief.list = fetch(`data/light-maps.json?v=${BUILD_VERSION}`).then(r => r.ok ? r.json() : {}).catch(() => { relief.list = null; return {}; }));
// Three grey pictures, one under the other -> one coloured map
function mapFrom(img, [w, h]) {
  const c = makeCanvas(w, h), x = c.getContext('2d'), one = makeCanvas(w, h), o = one.getContext('2d');
  ['#f00', '#0f0', '#00f'].forEach((color, i) => { o.globalCompositeOperation = 'source-over'; o.drawImage(img, 0, i * h, w, h, 0, 0, w, h); o.globalCompositeOperation = 'multiply'; o.fillStyle = color; o.fillRect(0, 0, w, h); x.globalCompositeOperation = i ? 'lighter' : 'source-over'; x.drawImage(one, 0, 0); });
  return c;
}
// Gives the pieces of a loaded pack their maps. Resolves to true if there are any
function dressRelief(name) {
  return reliefList().then(list => {
    const p = artPacks && artPacks[name], L = p && [list[name], list[name] && list[name].small].find(q => q && q.of === p.hash); if (!L) return false; // none, or made for another cut of it
    return fetchImageRetry(`${L.file}?h=${L.hash}`).then(img => {
      const all = mapFrom(img, L.size);
      p.parts.forEach(([x, y, w, h, n]) => { const pic = caveParts[n]; if (!pic || pic.width !== w) return; const c = makeCanvas(Math.max(1, w >> 1), Math.max(1, h >> 1)); c.getContext('2d').drawImage(all, x >> 1, y >> 1, c.width, c.height, 0, 0, c.width, c.height); pic.relief = c; pic.worn = null; });
      return true;
    });
  }).catch(() => false);
}
// The same for a single painting (LAYERS in js/assets.js)
function dressLayer(key, img) {
  return reliefList().then(list => { const L = Object.values(list).find(q => q.layer === key); if (!L || L.from[0] !== img.width) return false; return fetchImageRetry(`${L.file}?h=${L.hash}`).then(pic => { img.relief = mapFrom(pic, L.size); img.worn = null; return true; }); }).catch(() => false);
}
const layerPictures = () => Object.keys(LAYERS).filter(k => arenaLayers[k] instanceof HTMLImageElement);
// Everything painted once and kept is painted anew, with its map or without
function repaintScenery() {
  for (const o of [softCache, slopeCache, flatFloorCache, forestTint, groundTiles, barrierArt]) for (const k in o) delete o[k];
  CAVE.bake = null; CAVE.chunks = {}; passagePaint = null; lipArt.clear(); lipSoil.clear(); bankArt.clear(); graveArt = null; groundStrips = {}; paleDepths = {};
}
function syncRelief(on) {
  if (relief.on === on) return; relief.on = on; relief.open = false; const P = CanvasRenderingContext2D.prototype;
  if (!on) { P.drawImage = relief.plain; relief.asked = null; canvas.relief = null; reliefScreen.width = reliefScreen.height = 1; for (const k in caveParts) { caveParts[k].relief = caveParts[k].worn = null; } for (const k of layerPictures()) arenaLayers[k].relief = arenaLayers[k].worn = null; repaintScenery(); return; }
  P.drawImage = followImage; const ask = relief.asked = Promise.all([...Object.keys(packState).filter(packSettled).map(dressRelief), ...layerPictures().map(k => dressLayer(k, arenaLayers[k]))]).then(got => { if (relief.asked !== ask) return; relief.asked = null; if (got.includes(true)) repaintScenery(); });
}
