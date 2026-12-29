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
// Seen from below: an opening in the rock with the evening outside. Its foot is on the BACK edge of the floor, with rubble along it, and the cave's
// own rocks lie all round it, pointing inwards. Painted once per door.
const DAY = { w: 640, h: 470, floor: 400, back: 20, scale: 1.5 }; // back: how far behind the walking line the wall meets the floor
const dayArt = new Map();
function paintDaylight(n) {
  if (!caveParts.boulder_cluster || !caveParts.rock_cluster_low || !caveParts.debris_boulders || !arenaLayers.forestBg) return null;
  const { w, h, floor, back, scale: S } = DAY, cv = () => { const c = makeCanvas(w * S, h * S), x = c.getContext('2d'); x.scale(S, S); x.translate(w / 2, floor); return [c, x]; };
  let sd = 31 + n * 97; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const [vc, v] = cv(); // the view, fading out behind the rocks so no edge of it ever shows
  v.drawImage(arenaLayers.forestBg, 700 + n * 170, 60, 560, 560, -150, -265, 300, 300);
  const tree = caveParts.f_maple, oak = caveParts.f_oak; if (tree) drawOn(v, tree, n % 2 ? -72 : 74, -back + 6, 200, n % 2); if (oak) drawOn(v, oak, n % 2 ? 98 : -104, -back + 4, 150, !(n % 2));
  const dusk = v.createLinearGradient(0, -110, 0, -back); dusk.addColorStop(0, 'rgba(70,34,22,0)'); dusk.addColorStop(1, 'rgba(64,34,22,0.85)'); v.fillStyle = dusk; v.fillRect(-160, -110, 320, 130);
  v.globalCompositeOperation = 'destination-in'; v.save(); v.translate(0, -100); v.scale(1, 1.12); const m = v.createRadialGradient(0, 0, 96, 0, 0, 136); m.addColorStop(0, '#000'); m.addColorStop(1, 'rgba(0,0,0,0)'); v.fillStyle = m; v.fillRect(-400, -400, 800, 800); v.restore();
  const [rc, r] = cv(), place = (k, x, y, size, turn, flip) => { // one rock, its peak towards the opening
    const im = caveParts[k]; if (!im) return; const rw = size, rh = size * im.height / im.width; r.save(); r.translate(x, y); r.rotate(turn); r.scale(flip ? -1 : 1, 1); r.drawImage(im, -rw / 2, -rh * 0.62, rw, rh); r.restore();
  };
  const kinds = ['rock_cluster_low', 'boulder_cluster', 'rock_stepped_outcrop', 'debris_boulders'];
  for (const [ring, count, size] of [[1.34, 11, 150], [1.10, 13, 118]]) for (let i = 0; i <= count; i++) { // two courses of stone over the arch, the big ones behind
    const a = Math.PI * (0.96 + 1.08 * i / count), x = Math.cos(a) * 118 * ring * (0.97 + rnd() * 0.07), y = -92 + Math.sin(a) * 134 * ring * (0.97 + rnd() * 0.07); place(kinds[(rnd() * 4) | 0], x, y, size * (0.8 + rnd() * 0.45), Math.atan2(-Math.cos(a), Math.sin(a)) + (rnd() - 0.5) * 0.5, rnd() < 0.5);
  }
  drawOn(r, caveParts.rock_spire_cluster, -168, -back + 16, 178, false); drawOn(r, caveParts.rock_cluster_low, 172, -back + 18, 138, true); // standing on the floor at either side
  r.globalCompositeOperation = 'source-atop'; r.fillStyle = 'rgba(12,16,23,0.50)'; r.fillRect(-w / 2, -floor, w, h);
  const far = r.createRadialGradient(0, -90, 105, 0, -90, 262); far.addColorStop(0, 'rgba(6,8,12,0)'); far.addColorStop(1, 'rgba(6,8,12,0.94)'); r.fillStyle = far; r.fillRect(-w / 2, -floor, w, h);
  const lit = r.createRadialGradient(0, -90, 70, 0, -90, 170); lit.addColorStop(0, 'rgba(255,176,96,0.50)'); lit.addColorStop(0.45, 'rgba(240,140,70,0.20)'); lit.addColorStop(1, 'rgba(220,110,50,0)'); r.fillStyle = lit; r.fillRect(-w / 2, -floor, w, h);
  r.globalCompositeOperation = 'destination-in'; const out = r.createRadialGradient(0, -90, 190, 0, -90, 285); out.addColorStop(0, '#000'); out.addColorStop(1, 'rgba(0,0,0,0)'); r.fillStyle = out; r.fillRect(-w / 2, -floor, w, h);
  const [c, x] = cv(); x.drawImage(vc, -w / 2, -floor, w, h); x.drawImage(rc, -w / 2, -floor, w, h);
  x.globalCompositeOperation = 'destination-out'; const foot = x.createLinearGradient(0, -back - 3, 0, -back + 6); foot.addColorStop(0, 'rgba(0,0,0,0)'); foot.addColorStop(1, '#000'); x.fillStyle = foot; x.fillRect(-122, -back - 3, 244, 80); const under = x.createLinearGradient(0, -8, 0, 0); under.addColorStop(0, 'rgba(0,0,0,0)'); under.addColorStop(1, '#000'); x.fillStyle = under; x.fillRect(-w / 2, -8, w, 90); x.globalCompositeOperation = 'source-over'; // the floor itself begins here
  const [gc, g] = cv(); // rubble along the foot, over the seam
  [[-104, 74], [-62, 40], [-24, 26], [22, 30], [60, 44], [104, 70]].forEach(([px, size], i) => { const im = caveParts[i % 2 ? 'debris_boulders' : 'base_rubble_mound'] || caveParts.boulder_cluster; drawOn(g, im, px + (rnd() - 0.5) * 12, -back + 7, size * im.height / im.width, i % 2 > 0); });
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(16,14,16,0.42)'; g.fillRect(-w / 2, -floor, w, h); const warm = g.createLinearGradient(0, -56, 0, -8); warm.addColorStop(0, 'rgba(255,170,90,0.42)'); warm.addColorStop(1, 'rgba(255,150,80,0)'); g.fillStyle = warm; g.fillRect(-w / 2, -floor, w, h);
  x.drawImage(gc, -w / 2, -floor, w, h); return c;
}
function drawOn(x, im, cx, foot, h, flip) { if (!im) return; const w = h * im.width / im.height; x.save(); x.translate(cx, foot); x.scale(flip ? -1 : 1, 1); x.drawImage(im, -w / 2, -h, w, h); x.restore(); }
function drawDaylight(P) {
  (activeRegion.doors || []).forEach((d, n) => {
    if (passageAt(d.px) !== P || d.px < cameraX - 400 || d.px > cameraX + viewW + 400) return;
    if (!dayArt.get(d)) { const c = paintDaylight(n); if (!c) return; dayArt.set(d, c); } ctx.drawImage(dayArt.get(d), d.px - DAY.w / 2, d.py - DAY.floor, DAY.w, DAY.h);
    ctx.save(); ctx.translate(d.px, d.py - 8); ctx.globalCompositeOperation = 'lighter'; // evening light: a haze in the opening and a long patch on the floor
    const l = ctx.createRadialGradient(0, -100, 10, 0, -100, 270); l.addColorStop(0, 'rgba(255,180,100,0.22)'); l.addColorStop(1, 'rgba(255,140,60,0)'); ctx.fillStyle = l; ctx.fillRect(-280, -380, 560, 400);
    ctx.scale(1, 0.13); const f = ctx.createRadialGradient(0, 40, 0, 0, 40, 210); f.addColorStop(0, 'rgba(255,184,104,0.55)'); f.addColorStop(1, 'rgba(255,150,70,0)'); ctx.fillStyle = f; ctx.fillRect(-220, -180, 440, 440); ctx.restore();
  });
}
