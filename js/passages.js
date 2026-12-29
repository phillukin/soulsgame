'use strict';

// PASSAGES: a hidden area underneath the ordinary ground of a region (region field `passage`, see js/regions.js).
// Ground and enemies marked `deep` belong to it. The two levels share x positions, so each side ignores the other:
// inPassage() says which one the player is on. From outside, only the lip at the mouth shows; stepping in uncovers the rest.
let passageShow = 0; // 0 hidden, 1 uncovered
let passagePaint = null, passageOf = null; // strips painted for the passage of this region
function passageAt(x, r = activeRegion) { // the passage at x, or the nearest one
  const all = r.passages || (r.passage ? [r.passage] : []), away = p => Math.max(p.x0 - x, x - p.mouth, 0);
  return all.reduce((m, p) => !m || away(p) < away(m) ? p : m, null);
}
const passageRoof = x => lineAt(passageAt(x).ceil, x);
function inPassage(c = player) {
  const p = gameMode === 'story' && passageAt(c.x);
  return Boolean(p) && c.x > p.x0 - 60 && c.x < p.mouth && c.y > passageRoof(c.x) + 40;
}
const passageLights = () => (activeRegion.passages || (activeRegion.passage ? [activeRegion.passage] : [])).flatMap(P => P.lights.map(l => ({ ...l, deep: true, full: l.a, a: 0, g: l.f ? lineAt(P.walk, l.x) : 0 })));

function updatePassage(dt) {
  const p = activeRegion.passage; if (!p) { passageShow = 0; return; }
  const here = inPassage();
  passageShow = clamp(passageShow + (here ? dt / 0.45 : -dt / 0.35), 0, 1);
  allLights().forEach(l => { if (l.deep) l.a = l.full * passageShow; });
}
function holdInPassage() {
  const p = activeRegion.passage; if (!p || !inPassage()) return;
  player.x = Math.max(player.x, p.x0 + 70); if (p.closed) player.x = Math.min(player.x, p.mouth - 70);
  const top = passageRoof(player.x) + 176; // rock overhead is solid
  if (player.y < top && !player.onGround) { player.y = top; player.vy = Math.max(player.vy, 60); }
}

// ---- Painting: once per strip, the same way as the Buried Hollow ------------------------------------------
const passageTop = P => P.top || 860, PASSAGE_W = 700, PASSAGE_SCALE = 0.75;
function preparePassage(P) {
  const wallImg = caveParts.fill_rock_earth; if (!wallImg || !caveParts.center_floor || !caveParts.stalactite_cluster || !caveParts.rock_cluster_low) return null;
  const S = PASSAGE_SCALE, top = passageTop(P), bottom = P.height + 40, cw = PASSAGE_W; let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const cool = tint => { const c = makeCanvas(wallImg.width, wallImg.height), x = c.getContext('2d'); x.drawImage(wallImg, 0, 0); x.globalCompositeOperation = 'color'; x.fillStyle = '#39434d'; x.globalAlpha = 0.85; x.fillRect(0, 0, c.width, c.height); x.globalAlpha = 1; x.globalCompositeOperation = 'multiply'; x.fillStyle = tint; x.fillRect(0, 0, c.width, c.height); return c; };
  const back = cool('#6d7680'), rock = cool('#98a0a6');
  const tile = (x, img, size, X0, X1) => { for (let i = Math.floor(X0 / size); i * size < X1; i++) for (let j = Math.floor(top / size); j * size < bottom; j++) { x.save(); x.translate((i + (i & 1)) * size, (j + (j & 1)) * size); x.scale(i & 1 ? -1 : 1, j & 1 ? -1 : 1); x.drawImage(img, img.width * 0.02, img.height * 0.02, img.width * 0.96, img.height * 0.96, 0, 0, size + 0.6, size + 0.6); x.restore(); } };
  const roof = []; // the painted roof is broken rock, never a ruled line; the solid one stays as listed
  P.ceil.forEach(([x, y], i) => { roof.push([x, y]); const n = P.ceil[i + 1]; if (n && n[0] - x > 60) for (let q = x + 24; q < n[0] - 14; q += 24 + rnd() * 26) roof.push([q, lerp(y, n[1], (q - x) / (n[0] - x)) - 16 + rnd() * 30]); });
  const opening = x => { x.beginPath(); roof.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); [...P.walk].reverse().forEach(([a, b]) => x.lineTo(a, b)); x.closePath(); };
  const hang = []; for (let x = P.x0 + 90; x < P.mouth - 190; x += 80 + rnd() * 105) hang.push({ x, k: ['stalactite_cluster', 'stalactite_needle', 'stalactite_cluster', 'stalactite_crystal'][(rnd() * 4) | 0], h: 0.6 + rnd() * 0.75, f: rnd() < 0.5 });
  const web = (x, [cx, cy, r, a0, a1]) => { // an old web across a corner: spokes and sagging threads
    const n = 6, at = (i, q) => { const w = lerp(a0, a1, i / n); return [cx + Math.cos(w) * r * q * (0.86 + 0.14 * Math.sin(i * 2.3)), cy + Math.sin(w) * r * q]; };
    x.lineCap = 'round'; for (let i = 0; i <= n; i++) { x.strokeStyle = 'rgba(196,210,218,0.30)'; x.lineWidth = 1.5; x.beginPath(); x.moveTo(cx, cy); x.lineTo(...at(i, 1)); x.stroke(); }
    for (let k = 1; k <= 7; k++) for (let i = 0; i < n; i++) { const [ax, ay] = at(i, k / 7.6), [bx, by] = at(i + 1, k / 7.6); x.strokeStyle = `rgba(196,210,218,${0.12 + (i * 7 + k * 3) % 5 * 0.035})`; x.lineWidth = 1.1; x.beginPath(); x.moveTo(ax, ay); x.quadraticCurveTo(lerp((ax + bx) / 2, cx, 0.10), lerp((ay + by) / 2, cy, 0.10), bx, by); x.stroke(); }
  };
  return i => {
    const X0 = i * cw, X1 = X0 + cw, near = (x, m) => x > X0 - m && x < X1 + m;
    const mk = () => { const c = makeCanvas(cw * S + 1, (bottom - top) * S), x = c.getContext('2d'); x.scale(S, S); x.translate(-X0, -top); return [c, x]; };
    // what is seen through the opening: back wall, rocks, webs, fires
    const [bc, b] = mk(); b.save(); opening(b); b.clip(); tile(b, back, 430, X0, X1);
    b.fillStyle = 'rgba(4,7,12,0.45)'; b.fillRect(X0 - 4, top, cw + 10, bottom - top);
    [150, 110, 78, 50, 28].forEach(w => { opening(b); b.strokeStyle = 'rgba(2,3,6,0.24)'; b.lineWidth = w; b.lineJoin = 'round'; b.stroke(); });
    P.dressing.forEach(([k, x, h, f]) => { const img = dressed(k, 'bg'); if (!img) return; const w = h * img.width / img.height; if (!near(x, w + 200)) return; const st = seatRock(k, x, lineAt(P.walk, x), w, h, Boolean(f)); b.save(); b.translate(st.x, st.bottom); b.scale(f ? -1 : 1, 1); b.drawImage(img, -w / 2, -h, w, h); b.restore(); });
    P.webs.forEach(w => { if (near(w[0], w[2] + 40)) web(b, w); });
    P.braziers.forEach(x => { const im = caveParts.brazier, h = 125; if (im && near(x, 100)) b.drawImage(im, x - h * im.width / im.height / 2, lineAt(P.walk, x) - h + 10, h * im.width / im.height, h); });
    b.restore();
    // surrounding rock, swallowed by black further in
    const [tc, t] = mk(); tile(t, rock, 360, X0, X1);
    const [mc, m] = mk(); m.lineJoin = 'round'; [300, 235, 175, 125, 84, 50].forEach(w => { opening(m); m.strokeStyle = 'rgba(255,255,255,0.20)'; m.lineWidth = w; m.stroke(); });
    t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'destination-in'; t.drawImage(mc, 0, 0);
    const [fc, f] = mk(); f.fillStyle = '#05060a'; f.fillRect(X0 - 2, top, cw + 4, bottom - top); f.setTransform(1, 0, 0, 1, 0, 0); f.drawImage(tc, 0, 0); f.setTransform(S, 0, 0, S, -X0 * S, -top * S);
    f.globalCompositeOperation = 'destination-out'; opening(f); f.fill(); f.globalCompositeOperation = 'source-over';
    hang.forEach(o => {
      const src = caveParts[o.k]; if (!src || !near(o.x, 260)) return; const roof = passageRoof(o.x), room = lineAt(P.walk, o.x) - roof, h = clamp(room * 0.28, 62, 170) * o.h, w = h * src.width / src.height, id = 'hang_' + o.k;
      if (!softCache[id]) { const c = makeCanvas(src.width, src.height), x = c.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-atop'; const g = x.createLinearGradient(0, 0, 0, c.height); g.addColorStop(0, 'rgba(5,6,10,0.92)'); g.addColorStop(0.55, 'rgba(10,14,20,0.46)'); g.addColorStop(1, 'rgba(10,14,20,0.30)'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); softCache[id] = fadeEdges(c, { t: 0.30, l: 0.12, r: 0.12 }); }
      f.save(); f.translate(o.x, roof - h * 0.36); f.scale(o.f ? -1 : 1, 1); f.drawImage(softCache[id], -w / 2, 0, w, h); f.restore();
    });
    // walkable stone
    const pieces = [...activeRegion.platforms.filter(p => p.style === 'passage').map(p => [p.x, p.y, p.x + p.w, p.y]), ...activeRegion.slopes.filter(s => s.style === 'passage').map(s => [s.x1, s.y1, s.x2, s.y2])];
    pieces.forEach(([x1, y1, x2, y2]) => {
      if (x1 > X1 + 60 || x2 < X0 - 60) return; const w = x2 - x1 + 40, y0 = Math.min(y1, y2) - 50, hh = Math.abs(y2 - y1) + 220, c = makeCanvas(w * S, hh * S), x = c.getContext('2d'), a = Math.atan2(y2 - y1, x2 - x1); x.scale(S, S); x.translate(-(x1 - 20), -y0);
      layFloor(x, 'center_floor', x1 - 20, y1 - 20 * Math.tan(a), x2 + 20, y2 + 20 * Math.tan(a), 330, 18);
      x.globalCompositeOperation = 'destination-in'; const lg = x.createLinearGradient(x1 - Math.sin(a) * 20, y1 + Math.cos(a) * 20, x1 - Math.sin(a) * 125, y1 + Math.cos(a) * 125); lg.addColorStop(0, '#000'); lg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = lg; x.fillRect(x1 - 30, y0, w + 20, hh);
      fadeEdges(c, { l: 36 / w, r: 36 / w }); f.drawImage(c, x1 - 20, y0, w, hh);
    });
    // one picture, melting into the ground above it and into the open air at the mouth
    const [oc, o] = mk(); o.setTransform(1, 0, 0, 1, 0, 0); o.drawImage(bc, 0, 0); o.drawImage(fc, 0, 0); o.setTransform(S, 0, 0, S, -X0 * S, -top * S); o.globalCompositeOperation = 'destination-out';
    for (let x = X0 - 1; x < X1 + 2; x += 7) { const y = lineAt(P.cover, x), g = o.createLinearGradient(0, y - 40, 0, y + 45); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); o.fillStyle = g; o.fillRect(x, top, 7, y + 46 - top); }
    if (!P.closed && X1 > P.mouth - 200) { const g = o.createLinearGradient(P.mouth - 190, 0, P.mouth - 15, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,0.5)'); g.addColorStop(1, '#000'); o.fillStyle = g; o.fillRect(P.mouth - 190, top, 1200, bottom - top); }
    return oc;
  };
}
// Drawn after the ground above it has gone to black, before the ordinary floors
function drawPassage() {
  const P = activeRegion.passage; if (!P || cameraX > P.mouth + 100 || cameraY + VIRTUAL_H < passageTop(P)) return;
  if (passageOf !== P) { passageOf = P; passagePaint = null; }
  if (!passagePaint) { const bake = preparePassage(P); if (!bake) return; passagePaint = { bake, strips: {} }; }
  const st = passagePaint.strips, cw = PASSAGE_W, end = Math.floor(P.mouth / cw) + (P.closed ? 1 : 0);
  if (passageShow <= 0 && P.closed) { // have the strips behind a door ready before it is opened
    const d = (activeRegion.doors || []).find(q => Math.abs(q.x - player.x) < 1100 && passageAt(q.px) === P); if (!d) { if (player.x < P.x0 - 2500 || player.x > P.mouth + 2500) passagePaint.strips = {}; return; }
    const m = Math.floor(d.px / cw); for (const i of [m, m - 1, m + 1, m - 2, m + 2]) if (!st[i] && i * cw > P.x0 - 1400 && i <= end + 1) { st[i] = passagePaint.bake(i); break; }
    return;
  }
  if (passageShow <= 0) { // have the first strips ready before anybody steps in, one a frame
    if (Math.abs(player.x - P.mouth) < 900) for (let i = end; i > end - 4; i--) if (!st[i]) { st[i] = passagePaint.bake(i); break; }
    if (Math.abs(player.x - P.mouth) > 2500) passagePaint.strips = {};
    return;
  }
  const i0 = Math.floor((cameraX - 60) / cw), i1 = Math.min(end, Math.floor((cameraX + viewW + 60) / cw));
  ctx.save(); ctx.globalAlpha = passageShow;
  for (let i = i0; i <= i1; i++) { if (!st[i]) st[i] = passagePaint.bake(i); ctx.drawImage(st[i], i * cw, passageTop(P), cw + 1 / PASSAGE_SCALE, P.height + 40 - passageTop(P)); }
  drawDaylight(P); if (activeRegion.forest) activeRegion.loot.forEach(it => { if (it.chest && it.y > passageTop(P) && passageAt(it.x) === P) drawStanding('chest', it.x, 92, false, caveParts.f_chest, it.y - 2); });
  ctx.restore();
  for (const i of [i0 - 1, i1 + 1]) if (i <= end && i * cw > P.x0 - 2200 && !st[i]) { st[i] = passagePaint.bake(i); break; } // paint ahead
  for (const k in st) if (k < i0 - 2 || k > i1 + 2) delete st[k];
}
// While hidden, the inner end of the lip stays in shadow
function drawPassageCover() {
  const P = activeRegion.passage; if (!P || P.closed || passageShow >= 1 || cameraX > P.mouth || cameraX + viewW < P.mouth - 900) return;
  const x0 = P.mouth - 480, x1 = P.mouth - 40, y = passageRoof(P.mouth), h = lineAt(P.walk, P.mouth) + 210 - y; ctx.save(); ctx.globalAlpha = 1 - passageShow;
  const g = ctx.createLinearGradient(x0, 0, x1, 0); g.addColorStop(0, '#05060a'); g.addColorStop(0.5, '#05060a'); g.addColorStop(1, 'rgba(5,6,10,0)'); ctx.fillStyle = g; ctx.fillRect(x0, y, x1 - x0, h); ctx.restore();
}
function drawPassageFog(t) {
  const P = activeRegion.passage; if (!P || passageShow <= 0) return; const span = P.mouth - P.x0 - 300;
  for (let i = 0; i < 9; i++) { const w = 560 + (i % 3) * 130, x = P.x0 - 200 + (i * span / 9 + t * 15) % span; if (x + w < cameraX || x > cameraX + viewW) continue; ctx.globalAlpha = (0.34 + Math.sin(t * 0.5 + i) * 0.10) * passageShow * smoothstep((x - P.x0 + 200) / 260) * smoothstep((P.mouth - 300 - x) / 260); ctx.drawImage(fogSprite(i), x, lineAt(P.walk, x + w / 2) - 116 + Math.sin(t * 0.4 + i * 2) * 10, w, 190); }
  ctx.globalAlpha = 1;
}

// ---- Doors: cave mouths that lead down into a closed passage, and up again --------------------------------------
function doorInReach() {
  if (!player.onGround || player.state === 'death') return null; const below = inPassage();
  return (activeRegion.doors || []).find(d => below ? Math.abs(player.x - d.px) < 85 && Math.abs(player.y - d.py) < 70 : Math.abs(player.x - d.x) < 85 && Math.abs(player.y - d.y) < 70) || null;
}
function useDoor(d) { // each player goes for himself, online too; in local co-op both share one screen, so both go
  const down = !inPassage(), x = down ? d.px : d.x, y = down ? d.py : d.y; AUDIO.playAttack('roll');
  Object.assign(player, { x, y, vx: 0, vy: 0, onGround: true, jumpsRemaining: 2 }); passageShow = down ? 1 : 0; allLights().forEach(l => { if (l.deep) l.a = l.full * passageShow; });
  couchGather(true); roomFadeAlpha = 1; cameraX = clamp(x - viewW / 2, 0, Math.max(0, activeRegion.width - viewW)); cameraY = clamp(y - VIRTUAL_H * storySeat(y), 0, (down ? activeRegion.passage.height : activeRegion.height) - VIRTUAL_H);
}
// Seen from below: a ragged hole in the rock with the evening outside
function drawDaylight(P) {
  (activeRegion.doors || []).forEach((d, n) => {
    if (passageAt(d.px) !== P || d.px < cameraX - 400 || d.px > cameraX + viewW + 400) return;
    const rim = []; for (let i = 0; i <= 26; i++) { const a = Math.PI * (1 + i / 26), r = 1 + 0.045 * Math.sin(i * 1.9 + n * 2) + 0.03 * Math.sin(i * 4.3 + n); rim.push([Math.cos(a) * 92 * r, -78 + Math.sin(a) * 132 * r]); }
    const hole = k => { ctx.beginPath(); ctx.moveTo(-98 * k, 16); rim.forEach(([a, b]) => ctx.lineTo(a * k, -78 + (b + 78) * k)); ctx.lineTo(98 * k, 16); ctx.closePath(); };
    ctx.save(); ctx.translate(d.px, d.py); ctx.lineJoin = 'round'; hole(1); ctx.save(); ctx.clip();
    const view = arenaLayers.forestBg; if (view) ctx.drawImage(view, 820 + n * 130, 60, 460, 560, -112, -232, 224, 273); else { ctx.fillStyle = '#c98046'; ctx.fillRect(-130, -240, 260, 260); }
    const tree = caveParts.f_maple; if (tree) { ctx.globalAlpha = 0.9; ctx.drawImage(tree, n % 2 ? -150 : 6, -196, 150, 210); ctx.globalAlpha = 1; }
    const g = ctx.createLinearGradient(0, -60, 0, 14); g.addColorStop(0, 'rgba(60,28,20,0)'); g.addColorStop(1, 'rgba(38,20,16,0.95)'); ctx.fillStyle = g; ctx.fillRect(-130, -60, 260, 80);
    [[70, 0.16], [44, 0.24], [24, 0.38], [10, 0.7]].forEach(([w, a]) => { hole(1); ctx.lineWidth = w; ctx.strokeStyle = `rgba(9,8,10,${a})`; ctx.stroke(); }); ctx.restore(); // thick, dark rock round the light
    ctx.globalCompositeOperation = 'lighter'; const l = ctx.createRadialGradient(0, -90, 20, 0, -90, 300); l.addColorStop(0, 'rgba(255,180,100,0.20)'); l.addColorStop(1, 'rgba(255,140,60,0)'); ctx.fillStyle = l; ctx.fillRect(-300, -390, 600, 420); ctx.restore();
  });
}
