'use strict';

// THE HOLLOW WYRM: a boss so big only his front half fits in the arena. He is a puppet of separate bones (torso, neck bone,
// skull, jaw, arm), not frame by frame like the bat and spider. His art: creatures/dragon/, cut by tools/cut-sprites.py.
//
// Everything below is measured in "art pixels" of the painting he was cut from: x runs from his back (0) to past his snout, y goes
// down, and the floor is y = WYRM.floor. wyrmX() and wyrmY() turn those into places in the world. He always faces left.
//
// A pose is one set of numbers:
//   hx, hy, ha: where the skull joins the neck, and its tilt. jaw: 0 shut, 1 wide open
//   px, py, pr: the near wrist, and 1 when the claw is raised. fx, fy, fr: the far one
//   bx, by, br: the body pushed forward, down, and rocked back. glow, throat: fire in the ribs, and how far it has climbed the neck. eye: glare
// An attack is a list of [seconds, pose changes, easing]. Tells come first and are long on purpose.
const WYRM = { scale: 0.5, floor: 1475, wall: 480, far: 0.78 };
const WYRM_REST = { hx: 1930, hy: 640, ha: 0.02, jaw: 0.22, px: 1300, py: 1311, pr: 0, fx: 1660, fy: 1311, fr: 0, bx: 0, by: 0, br: 0, glow: 0.4, throat: 0, eye: 1 };
const wyrmX = (e, x) => e.ox - x * WYRM.scale, wyrmY = (e, y) => e.y + (y - WYRM.floor) * WYRM.scale;
const wyrmSees = e => (e.ox - (quarry || player).x) / WYRM.scale; // whoever he is after, in art pixels

const WYRM_MOVES = {
  // One arm rises and hangs, then buries itself in the floor. Roll through it, or parry it; it stays stuck.
  claw: {
    lock: 0.62, end: 2.75,
    keys: a => { const p = clamp(a, 1330, 2120) - 120, bx = clamp(p - 1540, 0, 260); return [
      [0.38, { px: 1370, py: 600, pr: 1, br: -0.03, hx: 1960, hy: 720, eye: 2 }], [0.80, { px: 1400, py: 400, pr: 1, br: -0.05, hx: 1990, hy: 780, ha: 0.05, jaw: 0.5, eye: 2.4 }],
      [0.91, { px: p, py: 1311, bx, by: 24, br: 0.03, hx: 1980 + bx, hy: 800, jaw: 0.1 }, 'in'], [2.25, { px: p, py: 1311, bx: bx * 0.8, by: 16, br: 0.02, hx: 1960 + bx, hy: 850, jaw: 0.35 }], [2.75, {}]]; }
  },
  // The neck coils back with the jaws wide, then he snaps. Roll, or parry it to bring his head down.
  bite: {
    lock: 0.58, end: 2.0,
    keys: a => { const h = clamp(a, 1880, 3050) - 545, bx = clamp((h - 1950) * 0.6, 0, 330); return [
      [0.34, { hx: 1660, hy: 440, ha: -0.12, jaw: 0.6, bx: -50, br: -0.05, eye: 2 }], [0.72, { hx: 1610, hy: 400, ha: -0.2, jaw: 1, bx: -80, br: -0.07, eye: 3 }],
      [0.86, { hx: h, hy: 1120, ha: -0.02, jaw: 0.9, bx, by: 20, br: 0.05, eye: 2 }, 'in'], [0.90, { hx: h + 20, hy: 1135, ha: 0, jaw: 0, bx, by: 20, br: 0.05 }], [1.35, { hx: h, hy: 1110, ha: 0.03, jaw: 0.1, bx, by: 14, br: 0.04 }], [2.0, {}]]; }
  },
  // Violet light climbs from the ribs to the throat, then fire sweeps the floor from under his nose outwards. Safe place: under his chin.
  breath: {
    lock: 0, end: 3.7, fire: [1.30, 2.95],
    keys: () => [[0.6, { hx: 1800, hy: 540, ha: -0.12, jaw: 0.05, glow: 1, throat: 0.4, br: -0.05, eye: 2 }], [1.15, { hx: 1700, hy: 500, ha: -0.22, jaw: 0.12, glow: 1.2, throat: 1, br: -0.09, eye: 3 }],
      [1.30, { hx: 1560, hy: 430, ha: 0.62, jaw: 0.95, glow: 1.2, throat: 1, br: -0.02 }], [2.95, { hx: 1880, hy: 560, ha: -0.12, jaw: 1, glow: 0.9, throat: 1 }], [3.7, { glow: 0.2 }]]
  },
  // He rears up on both arms and drops his whole weight. Jump the wave, mind the falling rocks; then he is spent.
  quake: {
    lock: 0, end: 4.1,
    keys: () => [[0.75, { br: -0.17, by: -50, bx: -30, px: 1480, py: 560, pr: 1, fx: 1760, fy: 620, fr: 1, hx: 1760, hy: 440, ha: -0.18, jaw: 0.7, eye: 2 }], [1.10, { br: -0.20, by: -70, bx: -40, px: 1470, py: 500, pr: 1, fx: 1750, fy: 560, fr: 1, hx: 1730, hy: 410, ha: -0.24, jaw: 1, eye: 3 }],
      [1.23, { br: 0.05, by: 30, bx: 40, px: 1420, fx: 1740, hx: 2060, hy: 960, ha: 0.05, jaw: 0.8 }, 'in'], [1.6, { br: 0.04, by: 34, bx: 40, px: 1420, fx: 1740, hx: 2080, hy: 1130, ha: 0.03, jaw: 0.4, glow: 0.15, eye: 0.5 }],
      [3.35, { br: 0.04, by: 30, bx: 40, px: 1420, fx: 1740, hx: 2070, hy: 1110, ha: 0.03, jaw: 0.35, glow: 0.2, eye: 0.6 }], [4.1, {}]]
  },
  stun: { // parried
    lock: 0, end: 3.1, down: true,
    keys: () => [[0.16, { hx: 1900, hy: 760, ha: -0.4, jaw: 0.8, br: -0.05 }, 'out'], [0.5, { hx: 2060, hy: 1140, ha: 0.08, jaw: 0.5, by: 30, br: 0.04, glow: 0.15, eye: 0.3 }, 'in'], [2.5, { hx: 2050, hy: 1125, ha: 0.05, jaw: 0.4, by: 28, br: 0.04, glow: 0.15, eye: 0.4 }], [3.1, {}]]
  },
  roar: { lock: 0, end: 1.9, keys: () => [[0.35, { hx: 1820, hy: 600, ha: 0.1, jaw: 0.1, br: 0.02 }], [0.6, { hx: 1900, hy: 500, ha: -0.30, jaw: 1, br: -0.07, glow: 1.3, eye: 3 }, 'out'], [1.45, { hx: 1910, hy: 505, ha: -0.29, jaw: 1, br: -0.07, glow: 1.3, eye: 3 }], [1.9, {}]] },
  fall: { lock: 0, end: 99, keys: () => [[0.5, { hx: 1880, hy: 470, ha: -0.36, jaw: 1, br: -0.1, glow: 1.6, throat: 1, eye: 3 }, 'out'], [1.25, { hx: 1900, hy: 490, ha: -0.32, jaw: 1, br: -0.1, glow: 1.8, throat: 1, eye: 3 }], [1.75, { hx: 1905, hy: 1010, ha: 0.1, jaw: 0.6, br: 0.05, by: 70, px: 1240, fx: 1560, glow: 0, eye: 0 }, 'in']] }
};

function buildDragon(b) {
  const e = {
    id: b.id, def: b, kind: 'dragon', name: b.name, hp: b.hp, maxHp: b.hp, y: b.y, baseY: b.y, floorY: b.y, ox: b.x + WYRM.wall * WYRM.scale, facing: -1, onGround: true, vx: 0, vy: 0, size: 5, girth: 70,
    state: 'sleep', stateTime: 0, clock: 0, awake: false, burst: false, hide: 1500, pose: { ...WYRM_REST }, from: { ...WYRM_REST }, aim: 0, rest: 1.2, last: '', raged: false, struck: false,
    waves: [], rocks: [], flames: [], jet: null, burn: 0, telegraphTimer: 0, vineTimer: 0, chillTimer: 0, buffs: {}, gate: null,
    light: { x: -1e6, y: 0, r: 520, c: '175,95,255', a: 0 }, fireLight: { x: -1e6, y: 0, r: 460, c: '190,120,255', a: 0, f: 1 }
  };
  e.x = wyrmX(e, WYRM_REST.px); solveWyrm(e); return e;
}
const isWyrm = e => Boolean(e) && e.kind === 'dragon';
const theWyrm = () => regionBosses.find(isWyrm) || null;

// While he is awake the camera leans towards him, so a phone shows both of you
const wyrmCamera = () => { const e = theWyrm(); return e && e.awake && (player.state !== 'death' || party.watch) ? clamp((e.def.x - 420 - player.x) * 0.5, -60, 420) * (e.state === 'fall' ? 0.6 : 1) : 0; };

// ---- Posing ----------------------------------------------------------------------------------------------------
const WYRM_EASE = { in: q => q * q * q, out: q => 1 - Math.pow(1 - q, 3), io: q => smoothstep(q) };
function wyrmGo(e, state) { e.from = { ...e.pose }; e.state = state; e.stateTime = 0; e.got = null; e.boomed = false; e.aim = wyrmSees(e); e.turn = (e.turn || 0) + 1; if (state !== 'idle') e.last = state; }
function poseWyrm(e, dt) {
  const m = WYRM_MOVES[e.state], t = e.stateTime, c = e.clock, out = {}; let P;
  if (m) {
    if (t < m.lock && !visiting()) e.aim = lerp(e.aim, wyrmSees(e), 1 - Math.exp(-dt * 14));
    let a = e.from, ta = 0; P = { ...WYRM_REST };
    for (const [tb, change, ease] of m.keys(e.aim)) {
      const b = { ...WYRM_REST, ...change };
      if (t < tb) { const q = WYRM_EASE[ease || 'io'](clamp((t - ta) / Math.max(0.001, tb - ta), 0, 1)); for (const k in b) out[k] = lerp(a[k], b[k], q); out.pr = q < 0.6 ? a.pr : b.pr; out.fr = q < 0.6 ? a.fr : b.fr; P = out; break; }
      a = b; ta = tb; P = b;
    }
    P = { ...P };
    if (e.state === 'claw' && t > 0.95 && t < 2.0) P.hx += Math.sin(t * 30) * 5; // straining to pull free
    if (e.state === 'roar' || e.state === 'fall') { P.hx += Math.sin(t * 47) * 5; P.jaw += Math.sin(t * 39) * 0.04; }
  } else { // breathing, head following the player
    const look = clamp((wyrmSees(e) - 2200) / 1000, -0.7, 1), q = 1 - Math.exp(-dt * 5);
    P = { ...WYRM_REST, hx: WYRM_REST.hx + look * 110 + Math.sin(c * 0.9) * 16, hy: WYRM_REST.hy + Math.sin(c * 1.5) * 20 - look * 30, ha: 0.02 - look * 0.08 + Math.sin(c * 1.5 + 1) * 0.03, jaw: 0.2 + Math.sin(c * 1.5) * 0.07, by: Math.sin(c * 1.5) * 7, glow: 0.4 + Math.sin(c * 2.2) * 0.12 + (e.raged ? 0.35 : 0), eye: e.raged ? 1.8 : 1 };
    for (const k in P) if (k !== 'pr' && k !== 'fr') P[k] = lerp(e.pose[k], P[k], q);
  }
  e.pose = P; solveWyrm(e);
}
// Where every bone ends up, from the pose
function solveWyrm(e) {
  const P = e.pose, s = Math.sin(P.br), c = Math.cos(P.br), G = e.geo = {}, off = -e.hide;
  const body = (x, y) => [380 + (x - 380) * c - (y - 650) * s + P.bx + off, 650 + (x - 380) * s + (y - 650) * c + P.by];
  G.body = body; const arm = (sh, wx, wy, k) => { const [x, y] = sh, L1 = 465 * 0.84 * k, L2 = 494 * 0.8 * k, r = solve2BoneIK(x, y, wx + off, wy, L1, L2, -1); return { x, y, ...r }; };
  G.near = arm(body(1057, 743), P.px, P.py, 1); G.away = arm(body(1290, 760), P.fx, P.fy, 0.94);
  const at = G.head = { x: P.hx + off, y: P.hy, a: P.ha }, rot = (dx, dy) => [at.x + dx * Math.cos(at.a) - dy * Math.sin(at.a), at.y + dx * Math.sin(at.a) + dy * Math.cos(at.a)]; G.onHead = rot;
  // neck: a curve from the shoulders into the back of the skull
  const a = body(1455, 482), b = body(1640, 455), d = rot(-190, -10), n = [], z = [at.x, at.y], pt = q => { const u = 1 - q; return [0, 1].map(i => u * u * u * a[i] + 3 * u * u * q * b[i] + 3 * u * q * q * d[i] + q * q * q * z[i]); };
  let last = a, len = 0; const run = [[0, a]]; for (let i = 1; i <= 24; i++) { const p = pt(i / 24); len += Math.hypot(p[0] - last[0], p[1] - last[1]); run.push([len, p]); last = p; }
  const count = 8; for (let i = 1; i <= count; i++) { const want = len * i / (count + 0.55); let j = 1; while (j < run.length - 1 && run[j][0] < want) j++; const [l0, p0] = run[j - 1], [l1, p1] = run[j], q = (want - l0) / Math.max(1, l1 - l0); n.push([lerp(p0[0], p1[0], q), lerp(p0[1], p1[1], q), Math.atan2(p1[1] - p0[1], p1[0] - p0[0]), i / count]); }
  G.neck = n; G.stretch = clamp(len / count / 88, 0.9, 1.25);
  const W = p => ({ x: wyrmX(e, p[0]), y: wyrmY(e, p[1]) }); G.W = W;
  G.mouth = W(rot(470, 175)); G.eye = W(rot(249, -52)); G.belly = W(body(760, 760)); G.throat = W(n[Math.min(n.length - 1, Math.floor(P.throat * n.length))]);
  G.palm = W([G.near.ex + 110, G.near.ey + 90]);
}
// Where swords bite: skull, jaw, the near forearm and hand, the far hand
function wyrmBoxes(e) {
  const G = e.geo, W = p => { const q = G.W(p); return [q.x, q.y]; }, r = G.onHead, n = G.near, f = G.away;
  return [
    { a: W(r(120, 0)), b: W(r(480, 80)), r: 58, part: 'head' }, { a: W(r(200, 190)), b: W(r(500, 270 + e.pose.jaw * 120)), r: 34, part: 'head' },
    { a: W([n.jx, n.jy]), b: W([n.ex, n.ey]), r: 30, part: 'arm' }, { a: W([n.ex - 60, n.ey + 100]), b: W([n.ex + 270, n.ey + 100]), r: 34, part: 'arm' }, { a: W([f.ex, f.ey + 90]), b: W([f.ex + 200, f.ey + 100]), r: 28, part: 'arm' }
  ];
}
// His skull is the weak point, more so while he is down. The hands are nearly always in reach, so they are worth less.
function wyrmDamage(e, dmg, c) {
  const down = e.state === 'stun' || (e.state === 'quake' && e.stateTime > 1.5); let head = false;
  if (c) head = wyrmBoxes(e).filter(h => h.part === 'head').some(h => segDist(c.x, c.y, c.x, c.y, h.a[0], h.a[1], h.b[0], h.b[1])[0] < h.r + 26);
  return Math.round(dmg * (head ? 1.25 : 0.8) * (down ? 1.3 : 1));
}
function fellWyrm(e) {
  if (e.state === 'fall') return;
  e.hp = 0; AUDIO.hushWyrm(); wyrmGo(e, 'fall'); e.jet = null; e.flames.length = e.waves.length = e.rocks.length = 0; hitstop = Math.max(hitstop, 0.22); shake = 22; AUDIO.playWyrm('death');
  bossFell(e.id); document.getElementById('bossBarWrap')?.classList.remove('show'); saveCurrentProgress();
}

// ---- The fight ---------------------------------------------------------------------------------------------------
// Once per swing. Returns 'parry' when it was turned aside.
function wyrmHits(e, x0, y0, x1, y1, dmg, heavy = true) {
  if (player.state !== 'death' && domed(player) && !(fxClock - (player.wyrmRang || -9) < 0.4) && touchesPlayer(x0, y0, x1, y1)) { player.wyrmRang = fxClock; wardFlash(player.x + 90, player.y - 110, heavy); }
  if (player.state === 'death' || player.invuln > 0 || !touchesPlayer(x0, y0, x1, y1)) return null;
  const from = Math.max(player.x + 40, e.x), parry = isParrying(player) && player.facing === 1; // blows always come from his side
  return creatureStrikes(e, from, dmg, heavy, true) ? (parry ? 'parry' : 'hit') : null;
}
// His fire burns each player at most every 0.8 s
const scorched = e => (e.burns && e.burns.get(player) || 0) > e.clock, scorch = e => { (e.burns || (e.burns = new Map())).set(player, e.clock + 0.8); };
// His claw or his jaws turned aside: his head comes down, glowing blue, and stays down
function stunWyrm(e) { tellStun(e); AUDIO.hushWyrm(); wyrmGo(e, 'stun'); AUDIO.playWyrm('stunned'); shake = 16; hitstop = 0.16; }
function wyrmRocks(e, n) {
  if (visiting()) return; // the host's rocks arrive by themselves
  const from = e.rocks.length;
  // The first falls where you stand, the rest to either side with room between them
  for (let i = 0; i < n; i++) e.rocks.push({ x: clamp(quarry.x + (i ? (i % 2 ? 1 : -1) * (70 + Math.ceil(i / 2) * 125 + Math.random() * 50) : quarry.vx * 0.3), 640, e.x - 60), t: -(0.85 + i * 0.16), y: e.y - 1010, vy: 0, a: Math.random() * 6, r: 34 + Math.random() * 16, k: i % 2 ? 'rock_cluster_low' : 'boulder_cluster' });
  tellAll({ k: 'rocks', id: e.id, l: e.rocks.slice(from) });
}
const wyrmCry = e => { const cry = { claw: 'claw_raise', bite: 'bite_windup', quake: 'rear_up' }[e.state]; if (cry) AUDIO.playWyrm(cry); };
function wyrmChoose(e) {
  const p = wyrmSees(e), w = p < 1900 ? { claw: 5, quake: 3, bite: p > 1720 ? 3 : 0 } : p < 2750 ? { bite: 5, claw: p < 2150 ? 3 : 0, breath: 3, quake: 2 } : { breath: 5, quake: 4, bite: p < 3050 ? 2 : 0 };
  if (w[e.last]) w[e.last] *= 0.2; let r = Math.random() * Object.values(w).reduce((a, b) => a + b, 0); for (const k in w) if ((r -= w[k]) <= 0) return k; return 'quake';
}
function updateWyrm(e, dt) {
  const puppet = visiting(); if (puppet) quarry = player; else aimAt(e); // in somebody else's world his choices come from the host
  e.clock += dt; e.stateTime += dt;
  if (!e.awake) { if (!puppet && e.hp > 0 && quarry.onGround && quarry.state !== 'death' && quarry.x > e.def.wakeAt) startWyrmIntro(e); return; }
  const t = e.stateTime, m = WYRM_MOVES[e.state], before = t - dt, hit = at => before < at && t >= at;
  if (e.state !== 'fall') { const stop = e.x - 26; eachHero(() => { if (player.x > stop) { player.x = stop; player.vx = Math.min(0, player.vx); } }); } // his chest fills the way
  poseWyrm(e, dt); const G = e.geo;
  if (e.state === 'idle') {
    if (puppet) { /* waits for the host */ } else if (quarry.state === 'death') e.rest = 1; else if (!e.raged && e.hp < e.maxHp * 0.5) { e.raged = true; wyrmGo(e, 'roar'); }
    else if ((e.rest -= dt * bossPace()) <= 0) { wyrmGo(e, wyrmChoose(e)); wyrmCry(e); }
  } else if (e.state === 'claw') {
    if (hit(0.91)) { AUDIO.playWyrm('claw_slam'); groundStrike(G.palm.x, e.y, -1, 2.3); shake = Math.max(shake, 15); }
    if (t > 0.85 && t < 1.0) hitHeroesOnce(e, () => { const r = e.state === 'claw' && wyrmHits(e, G.palm.x - 128, e.y - 150, G.palm.x + 110, e.y + 8, 34); if (r === 'parry') stunWyrm(e); return r; });
  } else if (e.state === 'bite') {
    if (hit(0.79)) AUDIO.playWyrm('bite_snap'); // a rush of air first: the crack comes 0.09 in, as the jaws meet
    if (hit(0.88)) { shake = Math.max(shake, 8); spawnDust(G.mouth.x, e.y, -1, 7, 1.6); }
    if (t > 0.77 && t < 0.96) hitHeroesOnce(e, () => { const r = e.state === 'bite' && wyrmHits(e, G.mouth.x - 95, G.mouth.y - 90, G.mouth.x + 130, G.mouth.y + 80, 30); if (r === 'parry') stunWyrm(e); return r; });
    if (!puppet && e.state === 'bite' && e.raged && hit(1.3) && quarry.state !== 'death') { wyrmGo(e, 'claw'); AUDIO.playWyrm('claw_raise', 1.15); e.stateTime = 0.12; e.rest = 1; return; } // no pause between the two
  } else if (e.state === 'breath') {
    const [f0, f1] = m.fire, q = clamp((t - f0) / (f1 - f0), 0, 1);
    if (hit(0.1)) AUDIO.playWyrm('fire_charge');
    if (hit(f0)) { AUDIO.playWyrm('fire_breath'); shake = Math.max(shake, 9); }
    if (t > f0 && t < f1) {
      const gx = wyrmX(e, lerp(2130, 4700, q)); e.jet = { x0: G.mouth.x, y0: G.mouth.y, x1: gx, y1: e.y - 12, t: t - f0 }; shake = Math.max(shake, 5);
      const lastF = e.flames[e.flames.length - 1]; if (!lastF || Math.abs(lastF.x - gx) > 105) e.flames.push({ x: gx, t: 0, life: 1.0 + Math.random() * 0.3, s: 0.8 + Math.random() * 0.4, f: Math.random() < 0.5 });
      eachHero(() => { if (scorched(e)) return; const u = clamp((player.y - 95 - e.jet.y0) / Math.max(1, e.jet.y1 - e.jet.y0), 0, 1), jx = lerp(e.jet.x0, gx, u); if ((Math.abs(player.x - jx) < 62 && u > 0) || Math.abs(player.x - gx) < 95) if (wyrmHits(e, jx - 400, e.y - 240, jx + 400, e.y + 6, 26)) scorch(e); });
    } else e.jet = null;
  } else if (e.state === 'quake') {
    if (hit(1.23)) {
      AUDIO.playWyrm('ground_slam'); AUDIO.playWyrm('shockwave'); groundStrike(wyrmX(e, 1530), e.y, -1, 2.8); groundStrike(wyrmX(e, 1900), e.y, -1, 2); shake = 26; kickCamera(0, 14, 0.012);
      e.waves.push({ x: wyrmX(e, 1800), hit: false, t: 0 }); if (e.raged) e.waves.push({ x: wyrmX(e, 1800) + 330, hit: false, t: -0.0 });
      wyrmRocks(e, e.raged ? 6 : 4); eachHero(() => wyrmHits(e, wyrmX(e, 2000), e.y - 120, e.x + 60, e.y + 8, 28));
    }
  } else if (e.state === 'roar') { if (hit(0.38)) AUDIO.playWyrm('roar'); if (hit(0.5)) { shake = 18; wyrmRocks(e, 3); } }
  else if (e.state === 'fall') {
    if (t > 0.3 && t < 1.7 && Math.random() < dt * 30) { const p = Math.random() < 0.5 ? G.belly : G.throat; castParticles(p.x + (Math.random() - 0.5) * 200, p.y + (Math.random() - 0.5) * 90, '#b377ff', 3, 260); }
    if (hit(1.72)) { groundStrike(wyrmX(e, 2350), e.y, -1, 2.6); groundStrike(wyrmX(e, 1300), e.y, -1, 2.8); spawnDust(wyrmX(e, 1800), e.y, -1, 18, 3.4); shake = 28; hitstop = 0.12; AUDIO.playWyrm('ground_slam'); }
    if (hit(2.3)) showWorldToast(e.def.felled, 4200);
  }
  if (m && e.state !== 'fall' && t >= m.end) { const was = e.state; wyrmGo(e, 'idle'); e.jet = null; e.rest = was === 'roar' ? 0.35 : e.raged ? 0.55 + Math.random() * 0.4 : 0.9 + Math.random() * 0.6; }
  // Things he has set loose
  for (let i = e.waves.length - 1; i >= 0; i--) {
    const w = e.waves[i]; w.t += dt; w.x -= 540 * dt; if (Math.random() < dt * 26) spawnDust(w.x + 30, e.y, 1, 1, 1.4);
    hitHeroesOnce(w, () => wyrmHits(e, w.x - 34, e.y - 62, w.x + 40, e.y + 6, 24)); if (w.x < 330) e.waves.splice(i, 1);
  }
  for (let i = e.flames.length - 1; i >= 0; i--) { const f = e.flames[i]; f.t += dt; if (f.t > 0.12 && f.t < f.life - 0.2) eachHero(() => { if (!scorched(e) && Math.abs(player.x - f.x) < 50 && wyrmHits(e, f.x - 46, e.y - 60, f.x + 46, e.y + 6, 9, false)) scorch(e); }); if (f.t > f.life) e.flames.splice(i, 1); }
  for (let i = e.rocks.length - 1; i >= 0; i--) {
    const r = e.rocks[i]; r.t += dt; if (r.t < 0) continue; r.vy += 2300 * dt; r.y += r.vy * dt; r.a += dt * 4;
    if (r.y > e.y - 170) hitHeroesOnce(r, () => wyrmHits(e, r.x - r.r, r.y - r.r, r.x + r.r, r.y + r.r, 14, false));
    if (r.y > e.y - r.r * 0.4) { groundStrike(r.x, e.y, 1, 0.9); AUDIO.playWyrm('rock_fall', 0.88 + Math.random() * 0.26, 0.8); e.rocks.splice(i, 1); }
  }
}

// ---- Drawing -------------------------------------------------------------------------------------------------------
const wyrmTints = {};
function wyrmTint(name, mode) {
  const src = spriteParts[`dragon_${name}_0`], id = name + mode; if (!src) return null; if (wyrmTints[id] && wyrmTints[id].src === src) return wyrmTints[id].c;
  const k = mode === 'flash' || mode === 'stun' ? 0.4 : 0.7, c = makeCanvas(Math.ceil(src.width * k), Math.ceil(src.height * k)), x = c.getContext('2d'); x.drawImage(src, 0, 0, c.width, c.height); x.globalCompositeOperation = 'source-atop'; x.fillStyle = mode === 'flash' ? '#ffe2c8' : mode === 'stun' ? 'rgba(48,128,255,0.62)' : 'rgba(15,11,24,0.6)'; x.fillRect(0, 0, c.width, c.height);
  wyrmTints[id] = { src, c }; return c;
}
// A bone, with the joint at (jx, jy) on its sheet placed at (x, y)
function wyrmBone(name, x, y, jx, jy, rot, k, mode, kx = 1) {
  const f = CREATURES.dragon.frames[name][0], img = mode ? wyrmTint(name, mode) : spriteParts[`dragon_${name}_0`]; if (!img) return;
  ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot); if (k !== 1 || kx !== 1) ctx.scale(k * kx, k); ctx.drawImage(img, f[0] - jx, f[1] - jy, f[2], f[3]); ctx.restore();
}
const wyrmPiece = (id, name, x, y, jx, jy, rot, ...q) => onPiece('wyrm_' + id, x, y, rot, () => wyrmBone(name, x, y, jx, jy, rot, ...q)); // may be taken and moved in Select Piece
function drawWyrmArm(a, raised, k, mode, side) {
  const wyrmBone = (...q) => wyrmPiece(`${q[0] === 'palm' ? 'claw' : q[0]}_${side}`, ...q);
  const S1 = 0.84 * k, S2 = 0.8 * k, H = 0.92 * k, up = a.upperAngle - Math.atan2(845 - 480, 224 - 490), lo = a.lowerAngle - Math.atan2(1088 - 701, 1075 - 767);
  if (raised) wyrmBone('claw', a.ex, a.ey, 2160, 790, a.lowerAngle + 0.55 - 0.35, H, mode); else wyrmBone('palm', a.ex, a.ey, 1470, 1004, 0, H, mode);
  wyrmBone('fore', a.jx, a.jy, 767, 701, lo, S2, mode); wyrmBone('upper', a.x, a.y, 490, 480, up, S1, mode);
}
function drawWyrmBones(e, mode) {
  const G = e.geo, P = e.pose, O = G.body(0, 0);
  if (!mode) drawWyrmArm(G.away, P.fr > 0.5, 0.94, 'far', 'far');
  wyrmPiece('torso', 'torso', O[0], O[1], 0, 0, P.br, 1, mode);
  G.neck.forEach(([x, y, a, q], i) => wyrmPiece('neck' + (i + 1), 'neck', x, y, 2222, 880, a, lerp(0.235, 0.18, q), mode, G.stretch));
  const j = G.onHead(150, 14); wyrmPiece('jaw', 'jaw', j[0], j[1], 1152, 772, P.ha + 0.34 + P.jaw * 0.36, 0.735, mode);
  wyrmPiece('skull', 'skull', G.head.x, G.head.y, 345, 835, P.ha, 0.93, mode); drawWyrmArm(G.near, P.pr > 0.5, 1, mode, 'near');
}
const wyrmSpace = (e, f) => { ctx.save(); ctx.translate(e.ox + hitShake(e), e.y); ctx.scale(-WYRM.scale, WYRM.scale); ctx.translate(0, -WYRM.floor); f(); ctx.restore(); };
// His bones lie on what he tore out of the wall: the ribs of the picture end well above its lowest claw, and would hang in the air
const WYRM_BED = [['boulder_cluster', 4, 190, 0], ['rock_cluster_low', -150, 150, 1], ['boulder_cluster', -290, 165, 1], ['rock_cluster_low', -420, 135, 0], ['debris_boulders', -560, 105, 0], ['rock_cluster_low', -700, 92, 1], ['debris_boulders', -850, 66, 1]];
function drawWyrmCorpse(e, alpha = 1) {
  const x0 = e.ox - 180; e = { ...e, y: e.y + 9 }; ctx.save(); ctx.globalAlpha *= alpha; lyingShadow(x0 - 300, e.y - 2, 560, 0.75); lyingShadow(x0 - 950, e.y - 2, 210, 0.7);
  WYRM_BED.forEach(([k, x, h, f]) => { const im = dressed(k, 'bg'); if (im) { const w = h * im.width / im.height; drawCaveSprite(im, x0 + x - w / 2, e.y - h + 12, w, h, Boolean(f), false, 1); } }); ctx.restore();
  wyrmSpace(e, () => { ctx.globalAlpha = alpha; wyrmBone('corpse', 0, WYRM.floor - 1366, 0, 0, 0, 1, null); });
  [['debris_boulders', -230, 44, 1], ['rock_cluster_low', -480, 46, 0]].forEach(([k, x, h, f]) => { const im = dressed(k, 'bg'); if (im) { const w = h * im.width / im.height; ctx.save(); ctx.globalAlpha *= alpha; drawCaveSprite(im, x0 + x - w / 2, e.y - h + 14, w, h, Boolean(f), false, 1); ctx.restore(); } });
}
function drawWyrm(now) {
  const e = theWyrm(); if (!e) { if (activeRegion.wyrmGrave && defeatedBosses.has(activeRegion.wyrmGrave.id)) { const b = activeRegion.wyrmGrave; drawWyrmCorpse({ ox: b.x + WYRM.wall * WYRM.scale, y: b.y }); } return; }
  if (e.hide >= 1400 || wyrmX(e, 3100) > cameraX + viewW + 100) return;
  const gone = e.state === 'fall' ? smoothstep((e.stateTime - 1.68) / 0.16) : 0;
  if (gone < 1) {
    ctx.save(); // where his weight meets the floor
    [[e.geo.near.ex + 110, 170, e.pose.py], [e.geo.away.ex + 90, 140, e.pose.fy]].forEach(([x, w, py]) => { const k = clamp(1 - (WYRM_REST.py - py) / 900, 0.15, 1); ctx.save(); ctx.translate(wyrmX(e, x), e.y + 3); ctx.scale(1, 0.13); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w); g.addColorStop(0, `rgba(0,0,0,${0.85 * k})`); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, w, 0, 7); ctx.fill(); ctx.restore(); });
    ctx.restore();
    wyrmSpace(e, () => drawWyrmBones(e, null)); const f = hitGlow(e); if (f > 0) wyrmSpace(e, () => { ctx.globalAlpha = f * 1.6; drawWyrmBones(e, 'flash'); });
    const s = stunGlow(e); if (s > 0) wyrmSpace(e, () => { ctx.globalAlpha = Math.min(1, 1.25 * s); drawWyrmBones(e, 'stun'); });
  }
  if (gone > 0) drawWyrmCorpse(e, gone);
}
function wyrmGlow(x, y, r, a, c = '178,96,255') { if (a <= 0.01) return; const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${c},${Math.min(1, a)})`); g.addColorStop(0.35, `rgba(${c},${Math.min(1, a * 0.45)})`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }
// Over the darkness, so his fire lights the cave instead of being dimmed by it
function drawWyrmFx(now) {
  const e = theWyrm(); if (!e) return; const L = e.light, F = e.fireLight; L.a = F.a = 0; if (e.hide >= 1400) return;
  const G = e.geo, P = e.pose, t = now * 0.001, art = n => spriteParts[`dragon_${n}_0`], shown = 1 - clamp(e.hide / 900, 0, 1), dying = e.state === 'fall' ? 1 - smoothstep((e.stateTime - 1.5) / 0.3) : 1;
  L.x = lerp(G.belly.x, G.throat.x, P.throat); L.y = lerp(G.belly.y, G.throat.y, P.throat); L.a = clamp(P.glow * 0.85, 0, 1) * shown * dying; L.r = 420 + P.glow * 170;
  e.rocks.forEach(r => { // the shadow on the floor is the warning
    const w = r.r * (r.t < 0 ? lerp(1.9, 1.1, clamp(1 + r.t, 0, 1)) : 1.1), a = r.t < 0 ? 0.25 + 0.3 * clamp(1 + r.t, 0, 1) : 0.6; ctx.save(); ctx.translate(r.x, e.y + 2); ctx.scale(1, 0.16); ctx.fillStyle = `rgba(0,0,0,${a})`; ctx.beginPath(); ctx.arc(0, 0, w, 0, 7); ctx.fill(); ctx.strokeStyle = `rgba(196,130,255,${a * 0.9})`; ctx.lineWidth = 5; ctx.stroke(); ctx.restore();
    const img = caveParts[r.k]; if (r.t < 0 || !img) return; const h = r.r * 2, w2 = h * img.width / img.height; ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.a); ctx.drawImage(img, -w2 / 2, -h / 2, w2, h); ctx.restore();
  });
  const wave = art('wave'); if (wave) e.waves.forEach(w => { const k = 250 * (1 + Math.sin(t * 26) * 0.04), h = k * wave.height / wave.width; ctx.save(); ctx.translate(w.x, e.y + 10); ctx.scale(-1, 1); ctx.globalAlpha = clamp((w.x - 330) / 160, 0, 1); ctx.drawImage(wave, -k * 0.8, -h, k, h); ctx.restore(); });
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  e.waves.forEach(w => wyrmGlow(w.x, e.y - 24, 120, 0.4));
  const st = stunGlow(e); if (st > 0) { const blue = '60,140,255'; wyrmGlow(G.mouth.x + 90, G.mouth.y - 50, 360, 0.8 * st, blue); wyrmGlow(G.throat.x, G.throat.y, 300, 0.55 * st, blue); wyrmGlow(G.belly.x, G.belly.y, 400, 0.5 * st, blue); }
  const beat = 0.88 + Math.sin(t * 5) * 0.12; wyrmGlow(G.belly.x, G.belly.y, 230, P.glow * 0.42 * beat * shown * dying);
  if (P.throat > 0.05) { wyrmGlow(G.throat.x, G.throat.y, 130 + P.glow * 40, P.throat * 0.75 * dying); G.neck.forEach(([x, y, , q]) => { if (q <= P.throat + 0.05) { const w = G.W([x, y]); wyrmGlow(w.x, w.y, 74, 0.34 * dying); } }); }
  const orb = art('orb'); if (orb && e.state === 'breath' && e.stateTime > 0.8 && !e.jet && e.stateTime < 1.4) { const r = 95 * smoothstep((e.stateTime - 0.8) / 0.4); ctx.save(); ctx.translate(G.mouth.x, G.mouth.y); ctx.rotate(-t * 7); ctx.drawImage(orb, -r, -r, r * 2, r * 2); ctx.restore(); }
  const ey = P.eye * shown * dying; wyrmGlow(G.eye.x, G.eye.y, 26 + ey * 20, 0.35 * ey, '205,140,255'); wyrmGlow(G.eye.x, G.eye.y, 6 + ey * 3, ey > 0.1 ? 0.95 : 0, '255,240,255');
  const blaze = art('blaze'); if (blaze) e.flames.forEach((f, i) => { const k = smoothstep(f.t / 0.16) * smoothstep((f.life - f.t) / 0.35), w = 210 * f.s, h = w * blaze.height / blaze.width * (0.75 + 0.3 * k + Math.sin(t * 17 + i * 2) * 0.09); ctx.save(); ctx.globalAlpha = k * 0.85; ctx.translate(f.x, e.y + 12); ctx.scale(f.f ? -1 : 1, k); ctx.drawImage(blaze, -w / 2, -h, w, h); ctx.restore(); });
  const J = e.jet, jet = art('jet'); if (J && jet) {
    const dx = J.x1 - J.x0, dy = J.y1 - J.y0, L2 = Math.hypot(dx, dy), grow = smoothstep(J.t / 0.12); ctx.save(); ctx.translate(J.x0, J.y0); ctx.rotate(Math.atan2(dy, dx));
    for (let i = 0; i < 3; i++) { const q = (t * 3.1 + i / 3) % 1, w = L2 * (0.72 + 0.42 * q) * grow, h = Math.min(w * 0.563, 105 + 105 * q); ctx.save(); ctx.globalAlpha = 0.5 + 0.4 * Math.sin(q * Math.PI); ctx.scale(1, (i % 2 ? -1 : 1) * (1 + Math.sin(t * 31 + i) * 0.07)); ctx.drawImage(jet, 0, -h / 2, w, h); ctx.restore(); }
    ctx.restore(); wyrmGlow(J.x0, J.y0, 110, 0.8); wyrmGlow(J.x1, J.y1, 190, 0.6); F.x = J.x1; F.y = J.y1 - 60; F.a = 1;
  }
  ctx.restore();
}
