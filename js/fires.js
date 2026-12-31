'use strict';

// STANDING FIRES: every brazier, campfire, candle and lantern of the scenery, and the fires inside the big paintings. Fire is never a picture (user's rule).
// A few small heat fields (stepGrid() in js/blade-aura.js) burn for all of them together: one brazier or ten on screen cost the same, and none burns unseen.
// Neighbours take different fields, or the same one mirrored. Candles and lanterns are a single tongue, drawn by hand.
// The flame that was painted into the art is taken out while the art is drawn (coldBrazier(), coldShrine(), unpaint()); the sheets stay as they are.
// A new brazier in a region needs nothing. A new picture with a fire in it: take its flame out, and call standingFire(), candleFlame() or lampFlame().

const HEARTH = { n: 64, bed: 26, foot: 9 }, PYRE = { n: 104, bed: 44, foot: 11 }; // cells: size of the field, width of the fire at its foot, how far that is above the lower edge
const hearths = {};
function hearthField(kind, i) {
  const id = kind === PYRE ? 'pyre' : 'h' + i % (mobileGfx ? 2 : 4); let G = hearths[id];
  if (!G) { const n = kind.n, cv = makeCanvas(n, n); G = hearths[id] = { cell: 3, n, cv, h: new Float32Array(n * n), h2: new Float32Array(n * n), px: cv.getContext('2d').createImageData(n, n), gx: 0, gy: 0, seed: (Object.keys(hearths).length * 37 + 11) & 127, t: 0, left: 0, at: -1, frame: -1, lift: kind === PYRE ? 1.15 : 0.9, tear: kind === PYRE ? 0.58 : 0.80 }; }
  if (G.frame === motionFrame) return G; G.frame = motionFrame;
  const now = performance.now() * 0.001, first = G.at < 0; G.left = first ? 70 : Math.min(G.left + (now - G.at) * 60, 3.99); G.at = now; // the first time it has been burning for a while already
  const steps = Math.floor(G.left); G.left -= steps; for (let s = 0; s < steps; s++) { stepGrid(G); feedHearth(G, kind); } if (steps) paintGrid(G); return G;
}
function feedHearth(G, kind) { // a bed of coals: hot all over, hotter in the middle, with tongues that come and go
  const { n, h } = G, half = kind.bed / 2, y0 = n - kind.foot;
  for (let x = -half; x <= half; x++) {
    const u = x / half, dome = Math.sqrt(1 - u * u), lick = noiseAt((x * 5 + G.seed * 3) | 0, (G.t * 1.9) | 0), slow = noiseAt((x * 2.2 + 60) | 0, (G.t * 0.55 + G.seed) | 0);
    const heat = clamp((0.34 + 0.50 * lick + 0.50 * slow) * (0.26 + 0.80 * dome), 0, 1), tall = Math.max(1, Math.round(dome * kind.bed * 0.15)), sag = Math.round(dome * kind.bed * 0.12);
    for (let q = 0; q <= tall; q++) { const k = (y0 + sag - q) * n + ((n / 2 + x) | 0); const v = heat * Math.min(1, 0.34 + q * 0.33); if (v > h[k]) h[k] = v; }
  }
}
// x, y: the middle of its foot. w: how wide it is there. i: which fire this is, so neighbours differ
function standingFire(x, y, w, i = 0, now = 0, { kind = HEARTH, sparks = 5, halo = 0, smoke = 0 } = {}) {
  const G = hearthField(kind, i), s = w / kind.bed, size = kind.n * s, a = ctx.globalAlpha, t = now * 0.001 + i * 7.3, beat = 0.80 + 0.20 * noiseAt((t * 34) | 0, i * 29);
  ctx.save(); ctx.imageSmoothingEnabled = true;
  if (smoke) { const c = sootStamp(); for (let k = 0; k < smoke; k++) { const q = (t * 0.16 + k / smoke) % 1, r = w * (0.35 + q * 1.1); ctx.globalAlpha = a * 0.55 * Math.sin(q * Math.PI); ctx.drawImage(c, x + w * (q * q * 1.7 + Math.sin(t * 0.8 + k * 2) * 0.12) - r, y - w * (0.9 + q * 3.4) - r, r * 2, r * 2); } }
  if (halo) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * halo * beat; const r = w * 2.7; ctx.drawImage(fireHalo(), x - r, y - w * 0.5 - r, r * 2, r * 2); ctx.globalCompositeOperation = 'source-over'; }
  ctx.translate(x, y); if ((i >> 2) & 1) ctx.scale(-1, 1);
  const top = -(kind.n - kind.foot) * s; ctx.globalAlpha = a * 0.97; ctx.drawImage(G.cv, -size / 2, top, size, size);
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * 0.24; ctx.drawImage(G.cv, -size / 2, top, size, size);
  for (let k = 0; k < sparks; k++) { // sparks climb out of it, winding
    const q = (t * (0.42 + (k % 3) * 0.13) + k * 0.391) % 1, turn = Math.floor(t * (0.42 + (k % 3) * 0.13) + k * 0.391), r = Math.max(0.9, w * 0.022) * (1.5 - q);
    ctx.globalAlpha = a * Math.min(1, (1 - q) * 1.6) * Math.min(1, q * 6); ctx.fillStyle = q < 0.4 ? '#ffd27a' : '#ff8a30'; ctx.beginPath(); ctx.arc((noiseAt(turn * 31, k * 47) - 0.5) * w * 0.8 + Math.sin(t * 3 + k * 2.1) * w * 0.14 * q, -w * (0.35 + q * (1.7 + (k % 2) * 0.6)), r, 0, 7); ctx.fill();
  }
  ctx.restore();
}
const fireHalo = () => stamp('fireHalo', 128, 128, x => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,160,70,0.60)'); g.addColorStop(0.35, 'rgba(255,110,34,0.22)'); g.addColorStop(1, 'rgba(255,80,20,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });

// ---- One small flame ----------------------------------------------------------------------------------------------
// Its foot stays on the wick while the tip leans and stretches in the draught
function candleFlame(x, y, h, i, now, halo = 0.5) {
  const t = now * 0.001 + i * 5.17, a = ctx.globalAlpha, gust = noiseAt((t * 9) | 0, i * 41), next = noiseAt(((t * 9) | 0) + 1, i * 41), puff = lerp(gust, next, (t * 9) % 1);
  const lean = (Math.sin(t * 2.3) * 0.10 + Math.sin(t * 7.9) * 0.06 + (puff - 0.5) * 0.34) * h, H = h * (0.84 + 0.30 * puff + 0.05 * Math.sin(t * 19)), w = h * 0.23 * (1.12 - 0.22 * puff);
  const tongue = (k, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x - w * 1.5 * k, y - H * 0.10 * k, x - w * k + lean * 0.25, y - H * 0.55 * k, x + lean * k, y - H * k); ctx.bezierCurveTo(x + w * k + lean * 0.25, y - H * 0.55 * k, x + w * 1.5 * k, y - H * 0.10 * k, x, y); ctx.fill(); };
  ctx.save(); if (halo) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = a * halo * (0.62 + 0.60 * puff); const r = h * 2.2; ctx.drawImage(fireHalo(), x - r, y - h * 0.5 - r, r * 2, r * 2); ctx.globalCompositeOperation = 'source-over'; }
  ctx.globalAlpha = a * 0.92; tongue(1, '#ff8c22'); tongue(0.76, '#ffc44e'); ctx.globalAlpha = a; tongue(0.48, '#fff3c8'); ctx.restore();
}
// Behind glass: the light swells and sinks with the flame. gw: how wide the glass is
function lampFlame(x, y, h, gw, i, now) { ctx.save(); ctx.beginPath(); ctx.ellipse(x, y - h * 0.45, gw / 2, h * 0.80, 0, 0, 7); ctx.save(); ctx.clip(); const a = ctx.globalAlpha; ctx.globalAlpha = a * 0.55 * noiseAt((now * 0.012 + i * 19) | 0, i * 23); ctx.fillStyle = '#8a3a0c'; ctx.fillRect(x - gw, y - h * 2, gw * 2, h * 3); ctx.globalAlpha = a; candleFlame(x, y, h, i, now, 0); ctx.restore(); candleHalo(x, y - h * 0.45, h, i, now); ctx.restore(); }
function candleHalo(x, y, h, i, now) { const r = h * 2.4; ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 0.34 + 0.40 * noiseAt((now * 0.011 + i * 31) | 0, i * 13); ctx.drawImage(fireHalo(), x - r, y - r, r * 2, r * 2); }

// ---- Taking the painted flame out -----------------------------------------------------------------------------------
// The piece [x0, y0, x1, y1] of a picture without its flame: whatever is bright and warm is filled in from what lies beside it
function unpaint(img, [x0, y0, x1, y1], soft = 0) {
  const w = x1 - x0, h = y1 - y0, c = makeCanvas(w, h), x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, x0, y0, w, h, 0, 0, w, h);
  let D; try { D = x.getImageData(0, 0, w, h); } catch (_) { return c; } const d = D.data, hot = new Uint8Array(w * h), out = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) hot[i] = d[i * 4 + 3] > 20 && d[i * 4] > 138 && d[i * 4] - d[i * 4 + 2] > 62 ? 1 : 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (hot[j * w + i]) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const p = i + a, q = j + b; if (p > 0 && p < w - 1 && q >= 0 && q < h) out[q * w + p] = 1; }
  const v = new Float32Array(w * h * 4); for (let i = 0; i < w * h; i++) { const a = d[i * 4 + 3]; for (let k = 0; k < 3; k++) v[i * 4 + k] = d[i * 4 + k] * a / 255; v[i * 4 + 3] = a; }
  for (let j = 0; j < h; j++) for (let i = 1; i < w - 1; i++) { if (!out[j * w + i]) continue; let e = i; while (e < w - 1 && out[j * w + e]) e++; const L = (j * w + i - 1) * 4, R = (j * w + e) * 4; for (let p = i; p < e; p++) for (let k = 0; k < 4; k++) v[(j * w + p) * 4 + k] = lerp(v[L + k], v[R + k], (p - i + 1) / (e - i + 1)); i = e; }
  for (let s = 0; s < 30; s++) for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) { if (!out[j * w + i]) continue; const o = (j * w + i) * 4; for (let k = 0; k < 4; k++) v[o + k] = (v[o - 4 + k] + v[o + 4 + k] + v[o - w * 4 + k] + v[o + w * 4 + k]) / 4; }
  for (let i = 0; i < w * h; i++) if (out[i]) { const a = v[i * 4 + 3]; for (let k = 0; k < 3; k++) d[i * 4 + k] = a > 0 ? v[i * 4 + k] * 255 / a : 0; d[i * 4 + 3] = a; }
  x.putImageData(D, 0, 0); return soft ? fadeEdges(c, { l: soft, r: soft, t: soft, b: soft / 2 }) : c;
}
const coldArt = new Map(); // by picture: a sheet that arrives later (the real one after a stand-in) is done again
const cold = (img, make) => { let c = coldArt.get(img); if (!c) coldArt.set(img, c = make(img)); return c; };

// ---- Braziers ---------------------------------------------------------------------------------------------------------
// Measured in the 224 x 428 picture
const coldBrazier = () => caveParts.brazier && cold(caveParts.brazier, img => {
  const c = makeCanvas(img.width, img.height), x = c.getContext('2d', { willReadFrequently: true }), s = img.width / 224; x.drawImage(img, 0, 0);
  x.clearRect(0, 0, c.width, 149 * s); x.clearRect(52 * s, 0, 118 * s, 172 * s); // flame, smoke and sparks in the open air, between the tips of the irons
  try { const w = c.width, h = Math.round(208 * s), D = x.getImageData(0, 0, w, h), d = D.data; for (let i = 0; i < w * h * 4; i += 4) if ((d[i] > 170 && d[i] - d[i + 2] > 95 && d[i + 1] > 84) || (d[i + 3] < 190 && d[i] > d[i + 2] + 20)) d[i + 3] = 0; x.putImageData(D, 0, 0); } catch (_) {}
  const f = makeCanvas(c.width, c.height), q = f.getContext('2d'); q.scale(s, s); q.beginPath(); // the irons on the near side, which stand in front of the flame
  [[[39, 176], [66, 176], [66, 214], [39, 212]], [[100, 176], [124, 176], [124, 220], [100, 220]], [[160, 176], [187, 176], [187, 212], [160, 214]], [[8, 186], [40, 203], [112, 212], [184, 203], [216, 186], [216, 300], [8, 300]]].forEach(p => { p.forEach(([a, b], i) => i ? q.lineTo(a, b) : q.moveTo(a, b)); q.closePath(); }); q.fill();
  q.setTransform(1, 0, 0, 1, 0, 0); q.globalCompositeOperation = 'source-in'; q.drawImage(c, 0, 0); c.front = f; return c;
});
// x: its middle. top, h: where the picture stands. The bowl is painted already (or draw it with `bowl`)
function brazierFire(x, top, h, now, bowl = false) {
  const im = coldBrazier(); if (!im) return; const s = h / im.height, w = im.width * s, k = im.width / 224, i = Math.abs(Math.round(x / 97)); if (bowl) ctx.drawImage(im, x - w / 2, top, w, h);
  standingFire(x + 1.5 * s * k, top + 203 * s * k, 104 * s * k, i, now); ctx.drawImage(im.front, x - w / 2, top, w, h);
}
const CAVE_BRAZIERS = [[-800, 1004], [1180, 934], [3470, 906], [4900, 964], [5990, 934], [7060, 944], [7850, 884]];
function drawTunnelFires(now) { // between the back wall and the rock in front
  CAVE_BRAZIERS.forEach(([x, y]) => { if (x > cameraX - 90 && x < cameraX + viewW + 90 && !buried({ x })) brazierFire(x, y - 125 + 8, 125, now); });
  if (330 > cameraX - 90 && !buried({ x: 330 }) && caveParts.hanging_cage) cageFlame(330, 632, 150, now);
}
// The Bleeding Dark's: a dragon's skull for a bowl. Its painted coals stay, the fire burns out of them behind the near rim
function skullFire(x, top, h, now) {
  const im = caveParts.c_brazier, w = h * im.width / im.height, front = cold(im, img => { const c = makeCanvas(img.width, img.height), q = c.getContext('2d'), W = c.width, H = c.height; q.beginPath(); [[0, .10], [.07, .15], [.15, .20], [.40, .21], [.565, .245], [.67, .215], [.81, .16], [.90, .175], [1, .12], [1, .55], [0, .55]].forEach(([a, b], i) => q[i ? 'lineTo' : 'moveTo'](a * W, b * H)); q.closePath(); q.clip(); q.drawImage(img, 0, 0); return c; });
  standingFire(x - w * 0.01, top + h * 0.20, w * 0.60, Math.abs(Math.round(x / 97)), now); ctx.drawImage(front, x - w / 2, top, w, h);
}
function drawPassageFires(P, now) {
  P.braziers.forEach(q => { const [x, y] = [q].flat(); if (x < cameraX - 90 || x > cameraX + viewW + 90) return; const top = passageFloor(P, x, y) - 125 + 10; if (top < cameraY + VIRTUAL_H + 60 && top > cameraY - 220) (flesh(P, x) && caveParts.c_brazier ? skullFire : brazierFire)(x, top, 125, now); });
}
// The lamp inside a hanging cage (176 x 447)
function cageFlame(x, top, h, now) { const s = h / 447; lampFlame(x + s, top + 281 * s, 15 * s, 15 * s, Math.abs(Math.round(x / 61)), now); }
// The lantern on its post (195 x 293). x, top: the corner of the picture
function lanternFlame(x, top, h, now) { const s = h / 293; lampFlame(x + 131 * s, top + 151 * s, 26 * s, 38 * s, Math.abs(Math.round(x / 83)), now); }

// ---- Shrines: eight candles, in the 631 x 439 picture: [x, y of the wick, height] ----------------------------------------
const CANDLES = [[199.5, 151, 15], [215, 158, 11], [263, 211, 14], [281.7, 222.5, 11], [350, 222, 11], [368, 209, 14], [414.6, 158.5, 11], [431, 151, 15]];
const coldShrine = () => caveParts.bonfire_shrine && cold(caveParts.bonfire_shrine, img => { const c = makeCanvas(img.width, img.height), x = c.getContext('2d'), s = img.width / 631; x.drawImage(img, 0, 0); CANDLES.forEach(([a, b, h]) => { const box = [a - 9, b - h - 6, a + 9, b - 1].map(v => Math.round(v * s)); x.clearRect(box[0], box[1], box[2] - box[0], box[3] - box[1]); x.drawImage(unpaint(img, box), box[0], box[1]); }); return c; });
function shrineFlames(b, left, top, w, now) { const s = w / 631; CANDLES.forEach(([x, y, h], i) => candleFlame(left + x * s, top + y * s, h * s * 1.45, i + Math.round(b.x / 71), now)); }

// ---- Fires inside the big paintings --------------------------------------------------------------------------------------
// box: where the painted flame is. fire: [x, y of its foot, width]. All in pixels of the painting
const CAVE_PAINTED = [
  { box: [376, 944, 446, 1017], fire: [411, 1021, 48] }, { box: [940, 800, 966, 826], fire: [953, 827, 15] }, { box: [1050, 802, 1076, 828], fire: [1063, 828, 15] },
  { box: [1238, 890, 1270, 921], fire: [1254, 922, 22] }, { box: [2198, 838, 2230, 879], fire: [2214, 880, 23] }, { box: [2290, 880, 2330, 927], fire: [2310, 929, 30] }, { box: [665, 762, 682, 780], fire: [673.5, 777, 7] }
], ARENA_PAINTED = [
  { box: [682, 690, 778, 808], fire: [730, 812, 72], big: true }, { box: [2874, 700, 2972, 812], fire: [2924, 817, 74], big: true }, { box: [1536, 674, 1598, 723], fire: [1567, 727, 52] }, { box: [2044, 672, 2108, 723], fire: [2076, 727, 52] }
];
// sx, sy: size on screen of one pixel of the painting
function paintedFires(list, img, px, py, sx, sy, left, now, arena) {
  list.forEach((f, i) => {
    const [a, b, c, d] = f.box, X = px + f.fire[0] * sx; if (X < left - 160 || X > left + viewW + 160) return;
    if (f.of !== img) { f.of = img; f.cv = unpaint(img, f.box, 0.08); }
    ctx.drawImage(f.cv, px + a * sx, py + b * sy, (c - a) * sx, (d - b) * sy);
    standingFire(X, py + f.fire[1] * sy, f.fire[2] * sx, i + (arena ? 0 : 1), now, { kind: f.big ? PYRE : HEARTH, sparks: f.fire[2] > 20 ? 5 : 2, halo: arena ? 0.75 : 0.5, smoke: arena ? 5 : 0 });
  });
}
