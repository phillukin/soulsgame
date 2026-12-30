'use strict';

// BLADE AURAS: the fire and red lightning buffs on a weapon.
// drawFigure() notes where the blade is (`noteBlade`), renderCharacter() then calls drawAura() twice: behind the
// body at full strength and in front of it thinly, so the steel always stays visible inside the effect.
// Fire is a small heat field: the blade feeds it along the path it really covered, the heat rises, curls and cools.
// Lightning is struck anew many times a second. Nothing here goes over the network: buffs already do.

const AURA_SIZE = 504, AURA_UP = 440; // world px covered by the heat field round a fighter, and how much of it lies above his feet
const auraNoise = (() => { // smooth tiling noise, 0..1
  const N = 128, out = new Float32Array(N * N); let sum = 0;
  for (const [cells, amp] of [[8, 0.5], [16, 0.32], [32, 0.18]]) {
    const g = Float32Array.from({ length: cells * cells }, Math.random), s = cells / N; sum += amp;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = x * s, fy = y * s, ix = fx | 0, iy = fy | 0, u = smoothstep(fx - ix), v = smoothstep(fy - iy), jx = (ix + 1) % cells, jy = (iy + 1) % cells;
      out[y * N + x] += amp * lerp(lerp(g[iy * cells + ix], g[iy * cells + jx], u), lerp(g[jy * cells + ix], g[jy * cells + jx], u), v);
    }
  }
  return out.map(v => clamp((v / sum - 0.5) * 1.7 + 0.5, 0, 1));
})();
const noiseAt = (x, y) => auraNoise[((y & 127) << 7) | (x & 127)];
const firePalette = (() => { // heat -> colour: soot red, ember, orange, gold, white hot
  const stops = [[0, 60, 4, 0, 0], [0.10, 90, 8, 2, 0], [0.24, 150, 22, 4, 0.50], [0.42, 222, 66, 10, 0.86], [0.62, 255, 128, 26, 0.95], [0.82, 255, 196, 84, 1], [1, 255, 240, 196, 1]], out = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i++) { const h = i / 255; let k = 1; while (k < stops.length - 1 && stops[k][0] < h) k++; const a = stops[k - 1], b = stops[k], u = (h - a[0]) / (b[0] - a[0]); for (let c = 0; c < 4; c++) out[i * 4 + c] = lerp(a[c + 1], b[c + 1], u) * (c === 3 ? 255 : 1); }
  return out;
})();

// The steel itself: its own art, lit from within, from the guard to the tip
const litSteel = {};
function steelOf(key, kind) {
  const src = spriteParts[key], id = key + kind; if (!src) return null;
  if (litSteel[id] && litSteel[id].src === src) return litSteel[id].c;
  const c = makeCanvas(src.width, src.height), x = c.getContext('2d'), w = c.width, h = c.height, g = x.createLinearGradient(0, 0, w, 0), guard = hiltOf(key) + 0.07;
  x.drawImage(src, 0, 0); x.globalCompositeOperation = 'multiply';
  (kind === 'fire' ? [[0, '#a83408'], [0.5, '#ff6a18'], [1, '#ffb858']] : [[0, '#7a0c0c'], [0.5, '#c81a16'], [1, '#ff3a28']]).forEach(([q, k]) => g.addColorStop(q, k));
  x.fillStyle = g; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-in'; x.drawImage(src, 0, 0);
  const m = x.createLinearGradient(0, 0, w, 0); m.addColorStop(clamp(guard, 0, 1), 'rgba(0,0,0,0)'); m.addColorStop(clamp(guard + 0.16, 0, 1), '#000'); x.globalCompositeOperation = 'destination-in'; x.fillStyle = m; x.fillRect(0, 0, w, h);
  litSteel[id] = { src, c }; return c;
}

const newAura = () => ({ at: 0, fire: 0, volt: 0, wasFire: false, wasVolt: false, blade: null, prev: null, path: [], embers: [], arcs: [], strike: 0, next: 0.3, flash: 0, grid: null });
const auraOf = ch => { const r = rigOf(ch); return r.aura || (r.aura = newAura()); };
const auraWanted = ch => Boolean(ch.buffs && (ch.buffs.fire > 0 || ch.buffs.redLightning > 0)) || Boolean(ch.rig && ch.rig.aura && (ch.rig.aura.fire > 0.01 || ch.rig.aura.volt > 0.01 || (ch.rig.aura.grid && ch.rig.aura.grid.warm)));

// Called while the figure is drawn, right after the sword: lights the steel and remembers where it is, in layer pixels
function noteBlade(ch, key, x, y, ang, len, seen) {
  const a = auraOf(ch), T = ctx.getTransform(), c = Math.cos(ang) * len, s = Math.sin(ang) * len, at = d => [T.a * (x + c * d) + T.c * (y + s * d) + T.e, T.b * (x + c * d) + T.d * (y + s * d) + T.f];
  a.raw = [...at(26), ...at(BLADE_TIP)];
  if (!seen) return;
  const t = performance.now() * 0.001;
  const lit = (kind, solid, hot) => { ctx.save(); drawHeldSword(steelOf(key, kind), key, x, y, ang, len, solid); ctx.globalCompositeOperation = 'lighter'; drawHeldSword(steelOf(key, kind), key, x, y, ang, len, clamp(hot, 0, 0.99)); ctx.restore(); };
  if (a.fire > 0.02) lit('fire', a.fire * 0.8, a.fire * (0.42 + 0.09 * Math.sin(t * 9) + 0.07 * Math.sin(t * 23)));
  if (a.volt > 0.02) lit('volt', a.volt * 0.72, a.volt * (0.14 + 0.08 * Math.sin(t * 7) + a.flash * 0.75));
}
// The blade throws its light on whoever holds it (layer pixels)
function auraWash(ch, off, S) {
  const a = ch.rig && ch.rig.aura; if (!a || !a.raw) return;
  const x = (a.raw[0] + a.raw[2]) / 2, y = (a.raw[1] + a.raw[3]) / 2, r = 135 * S;
  for (const [k, c] of [[a.fire * 0.30, '255,120,34'], [a.volt * (0.14 + 0.34 * a.flash), '255,40,30']]) {
    if (k < 0.02) continue; const g = off.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${c},${k})`); g.addColorStop(1, `rgba(${c},0)`);
    off.setTransform(1, 0, 0, 1, 0, 0); off.globalAlpha = 1; off.globalCompositeOperation = 'source-atop'; off.fillStyle = g; off.fillRect(x - r, y - r, r * 2, r * 2);
  }
}

// ---- Fire ----
function newGrid() {
  const cell = mobileGfx ? 4 : 3, n = AURA_SIZE / cell, cv = makeCanvas(n, n);
  return { cell, n, cv, h: new Float32Array(n * n), h2: new Float32Array(n * n), px: cv.getContext('2d').createImageData(n, n), gx: 0, gy: 0, seat: false, left: 0, seed: Math.random() * 128 | 0, t: 0 };
}
function seatGrid(G, ch) { // the field stays still in the world; when the fighter moves on, whole cells are handed over
  const gx = Math.round((ch.x - AURA_SIZE / 2) / G.cell), gy = Math.round((ch.y - AURA_UP) / G.cell), dx = gx - G.gx, dy = gy - G.gy, n = G.n;
  if (G.seat && !dx && !dy) return;
  G.h2.fill(0);
  if (G.seat && Math.abs(dx) < n && Math.abs(dy) < n) for (let y = Math.max(0, -dy); y < Math.min(n, n - dy); y++) { const x0 = Math.max(0, -dx), x1 = Math.min(n, n - dx); G.h2.set(G.h.subarray((y + dy) * n + x0 + dx, (y + dy) * n + x1 + dx), y * n + x0); }
  [G.h, G.h2] = [G.h2, G.h]; G.gx = gx; G.gy = gy; G.seat = true;
}
function stepGrid(G) { // 1/60 s. lift: how fast it climbs (a blast more than a blade), tear: how much the air pulls it apart
  const lift = G.lift || 1, tear = G.tear || 1;
  const { n, h, h2, cell, gx, gy } = G, f = 3 / cell, scroll = G.t * 0.95 | 0, slow = G.t * 0.31 | 0, z = cell / 3; G.t++;
  h2.fill(0);
  for (let y = 1; y < n - 3; y++) {
    const wy = (y + gy) * z | 0;
    for (let x = 2; x < n - 2; x++) {
      const i = y * n + x; if (!(h[i] + h[i + n] + h[i + n * 2] + h[i + n + 1] + h[i + n - 1] > 0.02)) continue;
      const wx = (x + gx) * z | 0, a = noiseAt(wx * 3 + G.seed, wy * 1.6 + scroll * 2.6), b = noiseAt(wx + 40, wy + slow + G.seed), sx = x + (b - 0.5) * 2.2 * f * tear, sy = y + (0.95 + a * 0.9) * f * lift;
      const ix = sx | 0, iy = sy | 0, u = sx - ix, v = sy - iy, k = iy * n + ix;
      const q = (h[k] * (1 - u) + h[k + 1] * u) * (1 - v) + (h[k + n] * (1 - u) + h[k + n + 1] * u) * v;
      const c = q * 0.985 - (0.004 + 0.125 * a * a * tear) * (1.15 - q * 0.6); if (c > 0) h2[i] = c;
    }
  }
  [G.h, G.h2] = [h2, h];
}
function feedGrid(G, bl, heat, from, reach, thin) {
  const { n, cell } = G, len = Math.hypot(bl[2] - bl[0], bl[3] - bl[1]), m = Math.max(2, Math.ceil(len / cell * 1.5)), nx = -(bl[3] - bl[1]) / (len || 1), ny = (bl[2] - bl[0]) / (len || 1);
  for (let i = 0; i <= m; i++) {
    const q = i / m; if (q < from || q > reach) continue;
    const lick = noiseAt(q * len + G.seed, G.t * 3), wide = thin ? 0.5 : (1.5 + 2.6 * lick) * (1 - 0.6 * q * q) * 3 / cell, p = thin ? heat * smoothstep((q - from) / (1 - from)) * (0.35 + 0.95 * lick) : heat * (0.62 + 0.42 * lick), x = lerp(bl[0], bl[2], q) / cell - G.gx, y = lerp(bl[1], bl[3], q) / cell - G.gy;
    for (let w = -Math.ceil(wide); w <= wide; w += 0.5) { const ix = Math.round(x + nx * w), iy = Math.round(y + ny * w); if (ix < 2 || iy < 2 || ix > n - 3 || iy > n - 4) continue; const k = iy * n + ix, v = p * (1 - Math.abs(w) / (wide + 1.4)); if (v > G.h[k]) G.h[k] = v; }
  }
}
function paintGrid(G) {
  const d = G.px.data, h = G.h; for (let i = 0, k = 0; i < h.length; i++, k += 4) { const c = Math.min(255, h[i] * 255 | 0) * 4; d[k] = firePalette[c]; d[k + 1] = firePalette[c + 1]; d[k + 2] = firePalette[c + 2]; d[k + 3] = firePalette[c + 3]; }
  G.cv.getContext('2d').putImageData(G.px, 0, 0);
}
const between = (A, B, q) => { // the blade part-way through a swing: it turns, it does not slide
  const a0 = Math.atan2(A[3] - A[1], A[2] - A[0]), ang = a0 + wrapPi(Math.atan2(B[3] - B[1], B[2] - B[0]) - a0) * q, l = lerp(Math.hypot(A[2] - A[0], A[3] - A[1]), Math.hypot(B[2] - B[0], B[3] - B[1]), q), x = lerp(A[0], B[0], q), y = lerp(A[1], B[1], q);
  return [x, y, x + Math.cos(ang) * l, y + Math.sin(ang) * l];
};
const ember = (a, x, y, vx, vy, life, volt) => { if (a.embers.length < (mobileGfx ? 22 : 44)) a.embers.push({ x, y, vx, vy, life, max: life, s: 0.8 + Math.random() * 1.3, w: Math.random() * 7, volt }); };

// ---- Lightning ----
function jag(x0, y0, x1, y1, rough) { // a crooked line between two points
  let p = [[x0, y0], [x1, y1]], d = Math.hypot(x1 - x0, y1 - y0) * rough;
  for (let g = 0; g < 4 && d > 1.2; g++, d *= 0.54) { const o = [p[0]]; for (let i = 1; i < p.length; i++) { const A = p[i - 1], B = p[i], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, r = (Math.random() - 0.5) * 2 * d; o.push([(A[0] + B[0]) / 2 - (B[1] - A[1]) / l * r, (A[1] + B[1]) / 2 + (B[0] - A[0]) / l * r], B); } p = o; }
  return p;
}
const addArc = (a, p, w, life, fixed) => a.arcs.push({ p, w, life, max: life, fixed }); // fixed: stays in the air instead of moving with the blade
function strikeArcs(a, b, big, grip) {
  const L = Math.hypot(b[2] - b[0], b[3] - b[1]) || 1, ux = (b[2] - b[0]) / L, uy = (b[3] - b[1]) / L, on = (q, n = 0) => [b[0] + ux * L * q - uy * n, b[1] + uy * L * q + ux * n], R = Math.random;
  // current crawling along the steel, lifting off it and biting back in
  for (let i = 0; i < (big ? 4 : 3); i++) { const q0 = big ? R() * 0.15 : R() * 0.7, q1 = big ? 0.85 + R() * 0.17 : Math.min(1.02, q0 + 0.22 + R() * 0.4), side = R() < 0.5 ? -1 : 1, mid = (q0 + q1) / 2, A = on(q0, side * 4), M = on(mid, side * (5 + R() * (big ? 16 : 13))), B = on(q1, side * 2); addArc(a, [...jag(...A, ...M, 0.20), ...jag(...M, ...B, 0.20).slice(1)], big ? 1.5 : 0.85 + R() * 0.65, big ? 0.14 : 0.07 + R() * 0.06); }
  if (big || R() < 0.6) { // forks that leave the blade and die in the air
    for (let i = 0; i < (big ? 4 : 1); i++) { const q = 0.25 + R() * 0.75, side = R() < 0.5 ? -1 : 1, l = (big ? 26 : 13) + R() * (big ? 34 : 15), A = on(q), lean = (R() - 0.2) * 0.9, ex = A[0] + (-uy * side + ux * lean) * l, ey = A[1] + (ux * side + uy * lean) * l, p = jag(...A, ex, ey, 0.24); addArc(a, p, big ? 1.15 : 0.8, 0.05 + R() * 0.06); if (big && p.length > 6) { const f = p[p.length >> 1]; addArc(a, jag(f[0], f[1], f[0] + (ex - A[0]) * 0.4 + (R() - 0.5) * 26, f[1] + (ey - A[1]) * 0.4 + (R() - 0.5) * 26, 0.26), 0.55, 0.07); } }
  }
  if (big && grip) addArc(a, jag(b[2], b[3], b[2] + (R() - 0.5) * 46, grip.y, 0.13), 1.35, 0.12, true); // finds the ground
}
function strokeArc(p, w, k) { // red halo, hot thread
  const line = () => { ctx.beginPath(); ctx.moveTo(p[0][0], p[0][1]); for (let i = 1; i < p.length; i++) ctx.lineTo(p[i][0], p[i][1]); ctx.stroke(); };
  for (const [lw, c, o] of mobileGfx ? [[7, '255,18,10', 0.20], [2.6, '255,46,26', 0.62], [1, '255,222,204', 1]] : [[13, '255,10,6', 0.09], [6.5, '255,18,10', 0.20], [2.7, '255,46,26', 0.62], [1, '255,222,204', 1]]) { ctx.lineWidth = lw * w; ctx.strokeStyle = `rgba(${c},${o * k})`; line(); }
}

// Once per drawn frame, before the figure goes on the screen. (ox, oy) and M turn layer pixels back into the world
function updateAura(ch, M, ox, oy, dead) {
  const a = auraOf(ch), now = performance.now() * 0.001, gap = now - a.at, dt = clamp(gap, 0, 0.05), B = ch.buffs || {}, alive = 1 - dead; a.at = now;
  const wx = x => (x + ox - M.e) / M.a, wy = y => (y + oy - M.f) / M.d, b = a.raw && [wx(a.raw[0]), wy(a.raw[1]), wx(a.raw[2]), wy(a.raw[3])]; a.raw = null; // no sword in hand (thrown): nothing to burn on
  if (gap > 0.4 || (b && a.prev && Math.hypot(b[0] - a.prev[0], b[1] - a.prev[1]) > 260)) { a.prev = null; a.path.length = a.arcs.length = a.embers.length = 0; if (a.grid) { a.grid.h.fill(0); a.grid.seat = false; } }
  const on = (k, want, up) => want && b ? Math.min(1, a[k] + dt / up) : Math.max(0, a[k] - dt / 0.35);
  const fire = B.fire > 0 && dead < 0.5, volt = B.redLightning > 0 && dead < 0.5;
  if (volt && !a.wasVolt) { a.next = 0; a.volt = 0.25; } a.wasFire = fire; a.wasVolt = volt;
  a.fire = on('fire', fire, 0.5); a.volt = on('volt', volt, 0.3); a.flash = Math.max(0, a.flash - dt * 7);
  const P = a.prev || b, turn = b ? Math.hypot(b[2] - P[2], b[3] - P[3]) : 0, speed = dt > 0 ? turn / dt : 0;

  if (a.fire > 0.01 || (a.grid && a.grid.warm)) {
    const G = a.grid || (a.grid = newGrid()); seatGrid(G, ch);
    G.left = Math.min(G.left + dt * 60, 3.99); const steps = Math.floor(G.left); G.left -= steps;
    for (let s = 1; s <= steps; s++) {
      stepGrid(G); if (!b || a.fire <= 0.01) continue;
      const q0 = (s - 1) / steps, m = clamp(Math.ceil(turn / steps / (G.cell * 0.9)), 1, 60);
      const race = a.fire < 1 && fire ? 0.05 + a.fire * 1.1 : 1; // it catches at the guard and runs up to the tip
      if (speed > 500) for (let i = 0; i < m; i++) { const q = lerp(q0, s / steps, i / m); feedGrid(G, between(P, b, q), 0.46 + 0.34 * q, 0.5, race, true); } // a fast cut drags a sheet of flame behind it
      const full = (fire ? (a.fire < 1 ? 1 : 0.96) : a.fire * 0.7) * (1 - smoothstep((speed - 350) / 900)); // at speed only the ribbon: a whole blade's worth of flame per frame would leave stripes
      if (full > 0.15) feedGrid(G, between(P, b, s / steps), full, 0, race);
    }
    if (steps) { let w = 0; for (let i = 0; i < G.h.length; i += 7) w += G.h[i]; G.warm = w > 0.05; paintGrid(G); }
    if (b && fire) { const n = dt * (a.fire < 1 ? 70 : 9 + Math.min(60, speed * 0.02)); for (let i = Math.floor(n + Math.random()); i > 0; i--) { const q = Math.random(), k = Math.min(0.10, 140 / (speed + 1)); ember(a, lerp(b[0], b[2], q), lerp(b[1], b[3], q), (b[2] - P[2]) / (dt || 1) * k * q + (Math.random() - 0.5) * 34, (b[3] - P[3]) / (dt || 1) * k * q - 40 - Math.random() * 70, 0.5 + Math.random() * 0.8); } }
  }
  if (b && a.volt > 0.01) {
    const L0 = a.last || b; // arcs already struck ride along with the blade
    const a0 = Math.atan2(L0[3] - L0[1], L0[2] - L0[0]), da = wrapPi(Math.atan2(b[3] - b[1], b[2] - b[0]) - a0), c = Math.cos(da), s = Math.sin(da);
    a.arcs.forEach(r => { if (!r.fixed) r.p.forEach(p => { const x = p[0] - L0[0], y = p[1] - L0[1]; p[0] = b[0] + x * c - y * s; p[1] = b[1] + x * s + y * c; }); });
    a.next -= dt; a.strike -= dt;
    if (volt && a.next <= 0) { // now and then all of it lets go at once
      const g = groundUnder(b[2], Math.min(b[3], ch.y)), grip = g && g.y - b[3] < 150 && g.y - b[3] > 12 && Math.random() < 0.7 ? g : null;
      strikeArcs(a, b, true, grip); a.flash = 1; a.next = 0.45 + Math.random() * 1.1; a.strike = 0.05;
      for (let i = 0; i < 7; i++) ember(a, b[2], b[3], (Math.random() - 0.5) * 260, (Math.random() - 0.7) * 220, 0.18 + Math.random() * 0.3, true);
      if (grip) for (let i = 0; i < 6; i++) ember(a, a.arcs[a.arcs.length - 1].p.slice(-1)[0][0], grip.y - 2, (Math.random() - 0.5) * 240, -60 - Math.random() * 170, 0.2 + Math.random() * 0.3, true);
    } else if (volt && a.strike <= 0) { strikeArcs(a, b, false); a.strike = 0.035 + Math.random() * 0.045; }
    if (speed > 900) { // a cut tears the air open along its path
      const m = clamp(Math.ceil(turn / 26), 1, 8); for (let i = 0; i < m; i++) a.path.push({ b: between(P, b, (i + 1) / m), t: 0 });
    }
  }
  a.path.forEach(p => { p.t += dt; }); a.path = a.path.filter(p => p.t < 0.13);
  a.arcs = a.arcs.filter(r => (r.life -= dt) > 0);
  a.embers = a.embers.filter(e => { e.x += (e.vx + (e.volt ? 0 : Math.sin(now * 6 + e.w) * 16)) * dt; e.y += e.vy * dt; const d = Math.pow(0.16, dt); e.vx *= d; e.vy = e.volt ? e.vy + 620 * dt : e.vy * d - 26 * dt; return (e.life -= dt) > 0; });
  a.blade = b || a.blade; a.prev = b; a.last = b; a.alive = alive;
}

function drawAura(ch, front, unseen) {
  const a = ch.rig && ch.rig.aura; if (!a || !a.blade) return;
  const b = a.blade, x = (b[0] + b[2]) / 2, y = (b[1] + b[3]) / 2, t = performance.now() * 0.001, see = unseen < 1 ? unseen * 0.7 : 1, G = a.grid;
  ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
  if (!front) { // light on the air and the floor
    ctx.globalCompositeOperation = 'lighter';
    const f = 0.88 + Math.sin(t * 11) * 0.06 + Math.sin(t * 23.7) * 0.06;
    for (const [k, c, r] of [[a.fire * 0.24 * f, '255,112,30', 165], [a.volt * (0.09 + 0.24 * a.flash), '255,26,18', 150]]) {
      if (k * see < 0.01) continue; ctx.globalAlpha = see; glow(x, y, r, [[0, `rgba(${c},${k})`], [0.4, `rgba(${c},${k * 0.42})`], [1, `rgba(${c},0)`]]);
      const g = groundUnder(x, Math.min(y, ch.y)); if (g && g.y - y < 230) { ctx.save(); ctx.translate(x, g.y); ctx.transform(1, g.slope, 0, 0.16, 0, 0); glow(0, 0, 150, [[0, `rgba(${c},${k * 1.25 * (1 - (g.y - y) / 260)})`], [1, `rgba(${c},0)`]]); ctx.restore(); }
    }
  }
  if (G && G.warm) {
    ctx.imageSmoothingEnabled = true; ctx.globalCompositeOperation = front ? 'lighter' : 'source-over'; ctx.globalAlpha = (front ? 0.42 : 0.96) * see;
    ctx.drawImage(G.cv, G.gx * G.cell, G.gy * G.cell, AURA_SIZE, AURA_SIZE);
  }
  if (front) {
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i < a.path.length; i++) { // the torn air behind a cut: broken lengths, never a drawn line
      const A = a.path[i - 1], B = a.path[i], k = Math.pow(1 - A.t / 0.13, 1.6), at = (p, q) => [lerp(p.b[0], p.b[2], q), lerp(p.b[1], p.b[3], q)]; ctx.globalAlpha = see;
      if (Math.random() < 0.35 + 0.6 * k) strokeArc(jag(...at(A, 0.86 + Math.random() * 0.18), ...at(B, 0.86 + Math.random() * 0.18), 0.22), 0.6 + 0.9 * k, k);
      if (Math.random() < 0.5 * k) strokeArc(jag(...at(A, 0.45 + Math.random() * 0.4), ...at(B, 0.6 + Math.random() * 0.45), 0.24), 0.65, k * 0.8);
    }
    ctx.globalAlpha = 1; a.arcs.forEach(r => { const k = clamp(r.life / r.max * 1.6, 0, 1); strokeArc(r.p, r.w * (0.6 + 0.4 * k), k * see * Math.min(1, a.volt * 1.5)); });
    if (a.flash > 0.05 && a.volt > 0.05) { ctx.globalAlpha = a.flash * see; glow(b[2], b[3], 34, [[0, 'rgba(255,170,140,0.75)'], [0.3, 'rgba(255,50,30,0.35)'], [1, 'rgba(255,20,10,0)']]); }
    a.embers.forEach(e => { const k = clamp(e.life / e.max * 1.5, 0, 1); ctx.globalAlpha = k * see; ctx.strokeStyle = e.volt ? '#ff6a50' : k > 0.6 ? '#ffc069' : '#ff6a1c'; ctx.lineWidth = e.s; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x - e.vx * 0.022, e.y - e.vy * 0.022); ctx.stroke(); });
  }
  ctx.restore();
}

// ---- Free fire: what a blow or a meteor sets off. The same live heat as on the blade, but it stands in the world by itself. ----
// setBlaze(x, y) gives the fire at that spot, a new one or the one already burning there; stoke() puts heat in, jet() throws a burning lump out of it.
// updateBlazes() burns them on and puts them away cold. The fields are used again and again: phones must not build one in mid-fight (readyBlazes()).
const blazes = [], coldBlazes = [], BLAZES = () => (mobileGfx ? 2 : 4);
function setBlaze(x, y, back = false) {
  let B = blazes.find(q => Math.abs(q.x - x) < 24 && Math.abs(q.y - y) < 24); if (B) return B;
  B = coldBlazes.pop() || (blazes.length >= BLAZES() ? blazes.shift() : { G: newGrid() }); const G = B.G; G.h.fill(0); G.left = 0; G.warm = false; G.lift = 1.7; G.tear = 1.7; paintGrid(G);
  G.gx = Math.round((x - AURA_SIZE / 2) / G.cell); G.gy = Math.round((y - AURA_UP) / G.cell); Object.assign(B, { x, y, back, t: 0, idle: 0, hot: 0, jets: [], soot: [] }); blazes.push(B); return B;
}
function readyBlazes() { if (blazes.length + coldBlazes.length < BLAZES()) coldBlazes.push({ G: newGrid() }); } // one a frame
function clearBlazes() { while (blazes.length) coldBlazes.push(blazes.pop()); }
function stoke(B, x, y, r, heat) { // a round lump of heat with a ragged edge
  const G = B.G, n = G.n, cx = x / G.cell - G.gx, cy = y / G.cell - G.gy, R = r / G.cell; B.idle = 0;
  for (let iy = Math.max(2, Math.ceil(cy - R)); iy <= Math.min(n - 4, cy + R); iy++) for (let ix = Math.max(2, Math.ceil(cx - R)); ix <= Math.min(n - 3, cx + R); ix++) {
    const d = Math.hypot(ix - cx, iy - cy) / R; if (d >= 1) continue; const v = heat * (1 - d * d) * (0.55 + 0.75 * noiseAt(ix * 5 + G.seed, iy * 5 + G.t * 3 | 0)), k = iy * n + ix; if (v > G.h[k]) G.h[k] = Math.min(1, v);
  }
}
const jet = (B, x, y, vx, vy, r, life) => B.jets.push({ x, y, vx, vy, r, life, max: life });
const soot = (B, x, y, vx, vy, r, life) => B.soot.push({ x, y, vx, vy, r, life, max: life });
function updateBlazes(dt) {
  for (let i = blazes.length - 1; i >= 0; i--) {
    const B = blazes[i], G = B.G; B.t += dt; B.idle += dt; B.hot = Math.max(0, B.hot - dt * 2.4); G.left = Math.min(G.left + dt * 60, 3.99); const steps = Math.floor(G.left); G.left -= steps;
    for (let s = 0; s < steps; s++) {
      stepGrid(G);
      B.jets = B.jets.filter(j => { j.x += j.vx / 60; j.y += j.vy / 60; j.vx *= 0.955; j.vy = j.vy * 0.955 + 9; const k = j.life / j.max; if (j.y < B.y) stoke(B, j.x, j.y, j.r * (0.35 + 0.65 * k), 0.45 + 0.65 * k); return (j.life -= 1 / 60) > 0; });
    }
    B.soot = B.soot.filter(p => { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= Math.pow(0.3, dt); p.vy *= Math.pow(0.45, dt); p.r += 34 * dt; return (p.life -= dt) > 0; });
    if (steps) { let w = 0; for (let q = 0; q < G.h.length; q += 5) w += G.h[q]; G.warm = w > 0.05; if (G.warm) paintGrid(G); }
    if (!G.warm && !B.soot.length && B.idle > 0.15) { blazes.splice(i, 1); coldBlazes.push(B); }
  }
}
const sootStamp = () => stamp('soot', 64, 64, x => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(24,18,16,0.62)'); g.addColorStop(0.55, 'rgba(26,20,18,0.30)'); g.addColorStop(1, 'rgba(28,22,20,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); });
function drawBlazes(back) { // back: behind the fighters
  for (const B of blazes) {
    if (B.back !== back || B.x < cameraX - 500 || B.x > cameraX + viewW + 500) continue; const G = B.G, f = 0.86 + 0.14 * noiseAt(B.t * 40, G.seed);
    ctx.save(); ctx.imageSmoothingEnabled = true;
    for (const p of B.soot) { const k = p.life / p.max; ctx.globalAlpha = Math.min(1, k * 1.5) * Math.min(1, (1 - k) * 5); ctx.drawImage(sootStamp(), p.x - p.r, p.y - p.r, p.r * 2, p.r * 2); }
    if (G.warm) {
      ctx.globalAlpha = 0.97; ctx.drawImage(G.cv, G.gx * G.cell, G.gy * G.cell, AURA_SIZE, AURA_SIZE);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.22; ctx.drawImage(G.cv, G.gx * G.cell, G.gy * G.cell, AURA_SIZE, AURA_SIZE);
    }
    if (B.hot > 0.01) { // its light on the air and on the floor
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 1; const k = B.hot * f; glow(B.x, B.y - 70, 260, [[0, `rgba(255,150,60,${0.50 * k})`], [0.4, `rgba(255,96,26,${0.20 * k})`], [1, 'rgba(255,80,20,0)']]);
      ctx.translate(B.x, B.y); ctx.scale(1, 0.16); glow(0, 0, 290, [[0, `rgba(255,140,50,${0.60 * k})`], [1, 'rgba(255,90,20,0)']]);
    }
    ctx.restore();
  }
}

// A burning or charged blade that bites: sparks fly off the wound
function auraBite(ch, x, y) {
  const B = ch.buffs || {}; if (!(B.fire > 0 || B.redLightning > 0)) return; const a = auraOf(ch);
  if (B.redLightning > 0) { a.flash = 1; for (let i = 0; i < 5; i++) { const g = Math.random() * 6.3, l = 30 + Math.random() * 42; addArc(a, jag(x, y, x + Math.cos(g) * l, y + Math.sin(g) * l, 0.24), 1.1, 0.09 + Math.random() * 0.09, true); } }
  for (let i = 0; i < 14; i++) ember(a, x, y, ch.facing * (40 + Math.random() * 260), -40 - Math.random() * 240, 0.3 + Math.random() * 0.5, B.fire <= 0);
}

// ---- Burning: what a sword on fire leaves behind on whoever it cuts -------------------------------------------------
// Weak on purpose: 16 in all, less than one light cut. It never stacks (a new cut only starts the 4 seconds again), never
// makes anybody flinch, and does half as much to other players. The game that owns the victim's health takes it off:
// the host for enemies, every player for himself. The timer alone travels, and only to show the flames.
const BURN = { time: 4, every: 0.5, dmg: 2, rival: 1 };
function setAlight(ch, c, dir) {
  if (!(ch.burnTimer > 0)) ch.burnTick = BURN.every;
  ch.burnTimer = BURN.time; ch.burnDir = dir; ch.burnMine = performance.now() + 450;
  if (ch.kind === 'dragon' && c) { // far too big to burn all over: only where he was cut
    let best = 1e9; wyrmBoxes(ch).forEach((h, i) => { for (let q = 0; q <= 1; q += 0.1) { const d = Math.hypot(lerp(h.a[0], h.b[0], q) - c.x, lerp(h.a[1], h.b[1], q) - c.y) - h.r; if (d < best) { best = d; ch.burnSpot = { i, q }; } } });
  }
}
// Counts one victim's fire down; `hurt(dmg)` runs on every tick
function burnDown(ch, dt, hurt) {
  if (!(ch.burnTimer > 0)) return;
  if (ch.exploded) { ch.burnTimer = 0; return; }
  if (ch.hp <= 0) ch.burnTimer = Math.min(ch.burnTimer, ch.kind ? 0.3 : 1.4); // the fire dies down on the corpse
  ch.burnTimer = Math.max(0, ch.burnTimer - dt); if (!hurt || ch.hp <= 0) return;
  ch.burnTick -= dt; if (ch.burnTick > 0) return;
  ch.burnTick += BURN.every; hurt();
}
function updateMobBurns(dt) { // story enemies and bosses
  if (scene) return;
  const lost = !partyLive() && heroBodies().every(c => c.hp <= 0); // nobody left standing: no boss falls to an old flame
  [...roomEnemies, ...regionBosses].forEach(e => burnDown(e, dt, visiting() || lost ? null : () => {
    e.hp = Math.max(0, e.hp - BURN.dmg); if (e.hp <= 0) mobFalls(e, e.burnDir || 1);
  }));
}
function updateOtherBurns(dt) { // the arena's dummy, rivals, and you
  burnDown(enemy, dt, gameMode === 'story' ? null : () => { enemy.hp = Math.max(0, enemy.hp - BURN.dmg); if (enemy.hp <= 0) { startAction(enemy, 'death'); AUDIO.playAttack('death'); } });
  burnDown(pvp.remote, dt, null); party.others.forEach(a => burnDown(a, dt, null));
  if (player.burnTimer > 0 && (scene || player.state === 'death')) player.burnTimer = 0;
  burnDown(player, dt, () => { player.hp = Math.max(0, player.hp - BURN.rival); if (player.hp <= 0) killPlayer(false, player.burnDir || 1); });
}

// The flames: the same heat field as the blade's, fed all over the body. Fields are reused, and only the nearest few burn at once
const burnFields = [];
function feedBody(G, boxes, k, t) {
  const { n, cell } = G;
  boxes.forEach((h, j) => {
    const len = Math.hypot(h.b[0] - h.a[0], h.b[1] - h.a[1]), spots = clamp(Math.round((len + h.r * 2) / 9), 6, 20);
    for (let i = 0; i < spots; i++) {
      const lick = noiseAt(i * 37 + j * 19 + G.seed, t * 34 + i * 11), low = h.b[1] > h.a[1] + 20 ? 1 - 0.75 * (i + 0.5) / spots : 1, heat = k * low * smoothstep((lick - 0.34) / 0.30); if (heat < 0.2) continue; // patches flare up and go out
      const q = (i + 0.5) / spots, side = Math.sin(i * 2.4 + j * 1.7 + t * 1.3) * h.r * 0.85, cx = (lerp(h.a[0], h.b[0], q) + side) / cell - G.gx, cy = (lerp(h.a[1], h.b[1], q) + Math.cos(i * 4.1 + j) * h.r * 0.3) / cell - G.gy, r = (3 + 5.5 * lick) / cell;
      for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) { if (x < 2 || y < 2 || x > n - 3 || y > n - 4) continue; const v = heat * (1 - Math.hypot(x - cx, y - cy) / (r + 0.8)) * 1.05, c = y * n + x; if (v > G.h[c]) G.h[c] = Math.min(0.96, v); }
    }
  });
}
function drawBurns(list) {
  const now = performance.now() * 0.001;
  burnFields.forEach(F => { if (now - F.at > 0.4) F.who = null; });
  const lit = list.filter(c => c && !c.exploded && (c.burnTimer > 0 || burnFields.some(F => F.who === c && F.G.warm)) && c.x > cameraX - 500 && c.x < cameraX + viewW + (c.kind === 'dragon' ? 1700 : 500) && !(c.deep && passageShow <= 0) && !(c.buffs && c.buffs.invisible > 0));
  if (!lit.length) return;
  lit.sort((a, b) => Math.abs(a.x - player.x) - Math.abs(b.x - player.x)).slice(0, mobileGfx ? 3 : 6).forEach(ch => {
    let F = burnFields.find(f => f.who === ch);
    if (!F) { F = burnFields.find(f => !f.who); if (!F) { F = { G: newGrid(), embers: [] }; burnFields.push(F); } if (F.G.cell !== (mobileGfx ? 4 : 3)) F.G = newGrid(); F.who = ch; F.at = now; F.embers.length = 0; F.G.h.fill(0); F.G.seat = F.G.warm = false; }
    const G = F.G, dt = clamp(now - F.at, 0, 0.05), k = clamp((ch.burnTimer || 0) / 0.8, 0, 1); F.at = now;
    let boxes = hurtboxes(ch), seat = ch;
    if (ch.kind === 'dragon') { const s = ch.burnSpot || { i: 0, q: 0.5 }, h = boxes[s.i], x = lerp(h.a[0], h.b[0], s.q), y = lerp(h.a[1], h.b[1], s.q); boxes = [{ a: [x - 46, y], b: [x + 46, y], r: 34 }]; seat = { x, y: y + 150 }; }
    seatGrid(G, seat); G.left = Math.min(G.left + dt * 60, 3.99); const steps = Math.floor(G.left); G.left -= steps;
    for (let s = 0; s < steps; s++) { stepGrid(G); if (k > 0.05) feedBody(G, boxes, 0.55 + 0.45 * k, now); }
    if (steps) { let w = 0; for (let i = 0; i < G.h.length; i += 7) w += G.h[i]; G.warm = w > 0.05; paintGrid(G); }
    const m = boxes[0], mx = (m.a[0] + m.b[0]) / 2, my = (m.a[1] + m.b[1]) / 2;
    if (k > 0.3 && Math.random() < dt * 14 && F.embers.length < 14) F.embers.push({ x: mx + (Math.random() - 0.5) * m.r * 2, y: my + (Math.random() - 0.5) * 50, vx: (Math.random() - 0.5) * 46, vy: -50 - Math.random() * 80, life: 0.9, s: 0.8 + Math.random() * 1.2 });
    F.embers = F.embers.filter(e => { e.x += (e.vx + Math.sin(now * 6 + e.s * 9) * 18) * dt; e.y += e.vy * dt; return (e.life -= dt) > 0; });
    ctx.save(); ctx.imageSmoothingEnabled = true; ctx.lineCap = 'round';
    ctx.globalCompositeOperation = 'lighter'; const f = k * (0.88 + Math.sin(now * 11 + G.seed) * 0.07 + Math.sin(now * 23.7) * 0.05); glow(mx, my, 150, [[0, `rgba(255,112,30,${0.17 * f})`], [0.45, `rgba(255,96,24,${0.07 * f})`], [1, 'rgba(255,96,24,0)']]);
    if (G.warm) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.72; ctx.drawImage(G.cv, G.gx * G.cell, G.gy * G.cell, AURA_SIZE, AURA_SIZE); }
    ctx.globalCompositeOperation = 'lighter'; F.embers.forEach(e => { ctx.globalAlpha = clamp(e.life * 1.6, 0, 1); ctx.strokeStyle = e.life > 0.5 ? '#ffc069' : '#ff6a1c'; ctx.lineWidth = e.s; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x - e.vx * 0.022, e.y - e.vy * 0.022); ctx.stroke(); });
    ctx.restore();
  });
}
// The body under the flames, scorched and glowing (layer pixels)
function burnWash(ch, off, W2, H2) {
  const k = clamp((ch.burnTimer || 0) / 0.8, 0, 1); if (k <= 0) return; const t = performance.now() * 0.001;
  off.setTransform(1, 0, 0, 1, 0, 0); off.globalAlpha = 1; off.globalCompositeOperation = 'source-atop'; off.fillStyle = `rgba(255,92,18,${k * (0.09 + 0.03 * Math.sin(t * 13) + 0.02 * Math.sin(t * 29))})`; off.fillRect(0, 0, W2, H2);
}
