'use strict';

// THE DEPTHS BEHIND THE BLEEDING DARK: the user's three paintings, one behind the other, each moving at its own pace (parallax).
//   far   the living cavern with its heart, hardly moves        (background/parts/blood_far.webp)
//   mid   pillars of flesh and bone, thin and very tall         (blood_pillars.webp: head and one storey, then the last storey and the foot; as many storeys as needed are put between them)
//   near  fangs and sinew in FRONT of everybody, top and bottom (blood_top.webp, blood_low.webp)
// The cave's back wall was one closed picture. paintPassage() (js/passages.js) now tears it open with tearWall(); there are great holes in it to look through (the picture's ribs and wounds are only on
// closed wall now). `depths: [from, to]` on a passage: where, in its own coordinates. Only where its tiles are painted is anything drawn.
// Sheets: background/flesh/{cavern,pillars,fangs}.webp, cut by `python3 tools/cut-sprites.py flesh`.
const DEPTHS = { far: 1.20, mid: { wide: 1240, storeys: 6, move: 0.34, top: 395, end: 649 } /* top, end: MID_TOP and MID_END of tools/cut-sprites.py in the picture's pixels. Never wider: then they are blurry (the user noticed) */, near: { size: 1.02, move: 1.32, small: 0.72 }, veil: 'rgba(52,7,10,0.20)', haze: 'rgba(104,22,24,0.20)' /* over the pillars too: they keep their distance from what stands on the floor */ };

// ---- Tearing the wall ---------------------------------------------------------------------------------------------
// Rounded lumps of wall left standing along roof, floors and ends: { x, y, r }. Made once per cave, so all tiles agree
function wallLumps(P, roof, rnd) {
  const [x0, x1] = P.depths, L = [], put = (x, y, r) => { if (x > x0 - 200 && x < x1 + 200) L.push({ x, y, r }); };
  const along = (pts, r0, r1, step) => pts.forEach(([ax, ay], i) => { const n = pts[i + 1]; if (!n) return; const d = Math.hypot(n[0] - ax, n[1] - ay), k = Math.max(1, Math.round(d / step)); for (let q = 0; q < k; q++) put(lerp(ax, n[0], (q + rnd() * 0.6) / k), lerp(ay, n[1], (q + 0.3) / k), r0 + rnd() * r1); });
  along(roof, 62, 74, 44); along(P.walk, 26, 34, 30); (P.isles || []).forEach(({ line, thick }) => { const a = line[0][0] + 110, b = line[line.length - 1][0] - 110; for (let x = a; x < b; x += 36) put(x, lineAt(line, x) + thick - 6, 26 + rnd() * 48); for (let x = a - 60; x < b + 60; x += 30) put(x, lineAt(line, x), 20 + rnd() * 26); });
  for (const x of P.depths) for (let y = lineAt(P.ceil, x) - 40; y < lineAt(P.walk, x) + 40; y += 38) put(x, y, 60 + rnd() * 50);
  P.dressing.forEach(([k, x, h, m, y]) => { if (k !== 'c_knight') return; const f = passageFloor(P, x, y), at = x + (m ? -0.24 : 0.24) * h; /* the flesh he leans on, not his legs */ for (let q = -2; q <= 2; q++) put(at + q * h * 0.22, f - h * (0.62 - Math.abs(q) * 0.13), h * (0.50 - Math.abs(q) * 0.06) + rnd() * 16); }); // they sit against flesh of their own
  return L;
}
// Ribs, wounds and veins grow on closed wall alone: hung up in a hole, with a rag of wall round them, they looked like pictures
const wallGrowths = P => (P.growths || []).filter(([, x]) => !P.depths || x < P.depths[0] || x > P.depths[1]);
// b: the finished back wall of one tile. air(ctx), floors(ctx): paths of the open cave and of the slabs in it
function tearWall(b, X0, top, S, P, lumps, air, floors) {
  const [x0, x1] = P.depths, W = b.canvas.width, H = b.canvas.height; if (X0 + W / S < x0 || X0 > x1) return; const pad = 60, m = makeCanvas(W + pad * 2, H + pad * 2), q = m.getContext('2d');
  q.setTransform(S, 0, 0, S, pad - X0 * S, pad - top * S); q.save(); q.beginPath(); q.rect(x0, top - 200, x1 - x0, H / S + 400); q.clip(); air(q); q.fill(); q.restore();
  q.globalCompositeOperation = 'destination-out'; floors(q); q.fill(); q.beginPath();
  lumps.forEach(({ x, y, r }) => { if (x + r < X0 - 90 || x - r > X0 + W / S + 90 || y + r < top - 90 || y - r > top + H / S + 90) return; q.moveTo(x + r, y); q.arc(x, y, r, 0, 7); }); q.fill();
  b.save(); b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1; b.globalCompositeOperation = 'source-atop'; const far = 4000; // the holes throw their shadow back onto the wall: it has an edge, and thickness
  for (const [color, blur, dy, n] of [['rgba(5,1,2,0.86)', 30, 0, 1], ['rgba(176,52,44,0.55)', 5, 3, 1], ['rgba(6,1,2,0.9)', 2, 0, 1]]) { b.shadowColor = color; b.shadowBlur = blur; b.shadowOffsetX = far; b.shadowOffsetY = dy; for (let i = 0; i < n; i++) b.drawImage(m, -pad - far, -pad); }
  b.shadowColor = 'rgba(0,0,0,0)'; b.globalCompositeOperation = 'destination-out'; b.drawImage(m, -pad, -pad); b.restore();
}

// ---- What is seen through it -------------------------------------------------------------------------------------
// Without blood (js/no-blood.js) the lake and the falls are ashen
let paleDepths = {};
function depthArt(k) {
  const im = arenaLayers[k]; if (!im || !noBlood) return im; if (paleDepths[k]) return paleDepths[k];
  const c = makeCanvas(im.width, im.height), x = c.getContext('2d'); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'color'; x.globalAlpha = 0.8; x.fillStyle = '#3d383c'; x.fillRect(0, 0, c.width, c.height); x.globalAlpha = 1; x.globalCompositeOperation = 'destination-in'; x.drawImage(im, 0, 0); return paleDepths[k] = c;
}
const DEEP_HEART = { x: 0.622, y: 0.578, r: 0.20 }; // in the far painting
const deepBeat = t => { const p = t * 0.82 % 1, thump = (a, w) => Math.exp(-Math.pow((p - a) / w, 2)); return thump(0.12, 0.055) + 0.7 * thump(0.34, 0.07); };
// From drawPassage(), before the tiles. holes: [x, y, w, h] of every tile that is painted; everything in the cave's own coordinates
function drawDepths(P, dx, dy, holes) {
  if (!P.depths || !holes.length) return; const far = depthArt('bloodFar'), mid = depthArt('bloodMid'), [x0, x1] = P.depths, camX = cameraX - dx, camY = cameraY - dy; if (!far || camX > x1 || camX + viewW < x0) return;
  const t = performance.now() * 0.001, m = 50, vw = viewW + m * 2, vh = VIRTUAL_H + m * 2, down = clamp(camY / Math.max(1, P.height - VIRTUAL_H), 0, 1); // how deep the camera is in the whole cave
  ctx.save(); ctx.beginPath(); holes.forEach(([x, y, w, h]) => { const a = Math.max(x, x0), b = Math.min(x + w, x1); if (b > a) ctx.rect(a + dx - 1, y + dy - 1, b - a + 2, h + 2); }); ctx.clip(); ctx.translate(cameraX - m, cameraY - m);
  const s = Math.max(vh * DEPTHS.far / far.height, vw * 1.16 / far.width), w = far.width * s, h = far.height * s, fx = -(w - vw) * clamp((camX + viewW / 2 - x0) / (x1 - x0), 0, 1), fy = -(h - vh) * down; ctx.drawImage(far, fx, fy, w, h);
  { const beat = deepBeat(t), r = h * DEEP_HEART.r * (0.92 + beat * 0.16), hx = fx + w * DEEP_HEART.x, hy = fy + h * DEEP_HEART.y, glow = stamp(noBlood ? 'heartpale' : 'heartglow', 128, 128, (x, a) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64), c = noBlood ? '170,160,170' : '255,74,40'; g.addColorStop(0, `rgba(${c},0.62)`); g.addColorStop(0.4, `rgba(${c},0.22)`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(0, 0, a, a); });
    if (hx > -r && hx < vw + r) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 0.30 + 0.52 * beat; ctx.drawImage(glow, hx - r, hy - r, r * 2, r * 2); ctx.restore(); } } // it still beats
  ctx.fillStyle = DEPTHS.veil; ctx.fillRect(0, 0, vw, vh);
  if (!mobileLowFx()) { const a = ctx.globalAlpha; for (let i = 0; i < 4; i++) { const fw = 1100 + i * 170, span = vw + fw; ctx.globalAlpha = a * 0.30; ctx.drawImage(mistSprite(i, P.mist), (((i * 811 - camX * 0.18 + t * (i % 2 ? 11 : -8)) % span) + span) % span - fw, vh * (0.34 + i * 0.10), fw, fw * 0.36); } ctx.globalAlpha = a; } // mist between the two
  if (mid) {
    const M = DEPTHS.mid, mw = M.wide, q = mw / mid.width, storey = M.end - M.top, mh = (mid.height + storey * M.storeys) * q, at = camX * M.move, y0 = -(mh - vh) * down;
    const pieces = [[0, M.end], ...Array(M.storeys).fill([M.top, M.end]), [M.end, mid.height]]; ctx.imageSmoothingQuality = 'high';
    for (let i = Math.floor(at / mw); i * mw - at < vw; i++) { // every other stretch is mirrored, so the same four do not march past
      ctx.save(); ctx.translate(i * mw - at, 0); if (i & 1) { ctx.translate(mw, 0); ctx.scale(-1, 1); }
      let y = y0; for (const [a, b] of pieces) { const h = (b - a) * q; if (y < vh && y + h > 0) ctx.drawImage(mid, 0, a, mid.width, b - a, -0.5, y - 0.5, mw + 1, h + 1); y += h; } ctx.restore();
    }
    if (!noBlood) { ctx.fillStyle = DEPTHS.haze; ctx.fillRect(0, 0, vw, vh); }
  }
  ctx.restore();
}
// From renderStoryForeground(): in front of everybody. It gives way to whoever is up there or down there, and never reaches the ground you fight on
let nearTop = 1, nearLow = 1;
function drawDepthsFront(dt = 0.016) {
  const here = activeRegion.passage; if (!here || !here.depths || passageShow <= 0) return; const [P, dx] = asPainted(here), top = depthArt('bloodTop'), low = depthArt('bloodLow'), c = cameraX - dx + viewW / 2; if (!top || !low) return;
  const k = passageShow * smoothstep((c - P.depths[0] - 100) / 700) * smoothstep((P.depths[1] - c - 100) / 500); if (k <= 0) return;
  const z = VIRTUAL_H * 1.6 / 1152 * DEPTHS.near.size * (mobileGfx ? DEPTHS.near.small : 1), w = top.width * z * 0.72, sz = w / top.width, ease = 1 - Math.exp(-7 * dt), hero = heroBodies().map(b => b.y - cameraY);
  nearTop = lerp(nearTop, hero.some(y => y < VIRTUAL_H * 0.40) ? 0 : 1, ease); nearLow = lerp(nearLow, hero.some(y => y > VIRTUAL_H * 0.80) || activeRegion.platforms.some(q => q.style === 'flesh_ledge' && Math.abs(q.x + q.w / 2 - player.x) < 620 && q.y > cameraY + VIRTUAL_H * 0.76 && q.y < cameraY + VIRTUAL_H + 60) ? 0 : 1, ease); // a shelf to land on is never hidden
  ctx.save(); ctx.translate(cameraX, cameraY); const off = -(((((cameraX - dx) * DEPTHS.near.move) % w) + w) % w);
  for (let x = off - 40; x < viewW + 40; x += w) { if (nearTop > 0.02) { ctx.globalAlpha = k * nearTop; ctx.drawImage(top, x, -top.height * sz * 0.46 - 14, w + 1, top.height * sz); } if (nearLow > 0.02) { ctx.globalAlpha = k * nearLow; ctx.drawImage(low, x, VIRTUAL_H - low.height * sz * 0.80 + 14, w + 1, low.height * sz); } }
  ctx.restore();
}
