'use strict';

// THE BLEEDING DARK (js/regions/crimson-hollow.js) and what lives there.
//   Whelps       creature kind `redwhelp`: the dragonling's art in blood red. Fly, bite, breathe fire, dive through you to your other side
//   Sangrath     boss kind `dread`: the Dragon Form's art in blood red, whole-bodied. An ordinary creature (CREATURE_MOVES, CREATURE_AI), but he stands in the
//                region's `bosses`, behind an arcane gate. His pictures are DRAKE_ART's, under another name: drd_<frame>
//   Gateways     doors from one region into another: `gateways` in a region
//   Key items    loot with `slot: 'key'`, kept in the bag under `keys`
//   Blood        painted into the rock with it (paintGore), and dripping, running and lying in mist over it
// Both art packs are made by `python3 tools/cut-sprites.py crimson`.
// Everything here works from an enemy's state and time alone, so in co-op a guest's copy looks, sounds and strikes the same without packets of its own.

// =========================================================================
// ART AND NUMBERS
// =========================================================================
const DREAD_BOX = { l: 420, r: 420, t: 470, b: 80 };
Object.assign(CREATURES, {
  redwhelp: { name: 'Blood Whelp', packs: ['redwhelp'], hp: 95, flies: true, alt: 140, barY: 196, frames: {}, red: true, draw: drawRedWhelp, boxes: [[-46, -88, 50, -104, 27]] },
  dread: { name: 'Sangrath', packs: ['dread'], hp: 1050, girth: 62, barY: 400, frames: {}, red: true, ownSlip: true, draw: drawDread, box: DREAD_BOX, hurtAt: dreadBoxes, hurt: dreadHurt }
});
// `also(e)`: a move's other ways to hurt, run for every player (moveHits() in js/creatures.js). Boxes and lengths grow with `size`
Object.assign(CREATURE_MOVES, {
  redwhelp: {
    bite: { play: [['', 1.02]], hit: { t0: 0.52, t1: 0.68, box: [-8, -152, 126, -52], dmg: 15 }, rest: 1.2 },
    fire: { play: [['', 2.0]], also: whelpFire, rest: 1.7 },
    dive: { play: [['', 1.35]], hit: { t0: 0.60, t1: 1.10, box: [-52, -150, 86, -42], dmg: 20, heavy: true, push: 420 }, rest: 1.6 }
  },
  dread: {
    roar: { play: [['', 1.9]], rest: 0.5 },
    bite: { play: [['', 1.55]], hit: { t0: 0.80, t1: 0.97, box: [20, -205, 196, -4], dmg: 28, heavy: true, push: 700 }, rest: 0.9 },
    claw: { play: [['', 1.30]], hit: { t0: 0.58, t1: 0.74, box: [0, -160, 168, 0], dmg: 24, heavy: true, push: 520 }, rest: 0.9 },
    tail: { play: [['', 1.60]], hit: { t0: 0.80, t1: 1.06, box: [-60, -46, 178, 6], dmg: 22, heavy: true, push: 420 }, rest: 0.8 },   // low: jump it
    slam: { play: [['', 2.15]], hit: { t0: 1.12, t1: 1.24, box: [-40, -170, 214, 8], dmg: 38, heavy: true, push: 900 }, also: dreadShock, rest: 1.2 }, // and the ground wave after it: jump
    breath: { play: [['', 2.75]], also: dreadFire, rest: 1.1 },                                                                          // get behind him, or under his chin
    leap: { play: [['', 2.05]], hit: { t0: 1.38, t1: 1.50, box: [-120, -110, 130, 8], dmg: 32, heavy: true, push: 800 }, also: dreadShock, rest: 1.0 } // over your head and down on the other side
  }
});
const DREAD = { half: 0.5, fire: { from: 1.0, to: 2.25, every: 0.24, dmg: 9, reach: 560 }, shock: { slam: 1.14, leap: 1.40, speed: 820, far: { slam: 760, leap: 430 }, dmg: 17 }, air: [0.72, 1.38], high: 250 };

// =========================================================================
// SHARED: fire on you, and sounds and dust at set moments of a move
// =========================================================================
// Fire is not a blow: a shield catches it for stamina, a roll goes through. Every third lick staggers, so nobody can stand in it
function lickedByFire(e, dmg, every) {
  const now = performance.now(); if (player.state === 'death' || player.invuln > 0 || invading() || now < (player.scorchAt || 0)) return; player.scorchAt = now + every * 1000;
  const n = player.scorchN = now - (player.scorchLast || 0) < 900 ? (player.scorchN || 0) + 1 : 0, dir = player.x >= e.x ? 1 : -1; player.scorchLast = now;
  if ((player.state === 'block' && player.facing === -dir) || n % 3 === 0) { if (creatureStrikes(null, e.x, dmg, false, true, 160)) setAlight(player, null, dir); return; }
  player.hp = Math.max(0, player.hp - softened(dmg)); drip(player, FIRE_RED); setAlight(player, null, dir); if (player.hp <= 0) killPlayer(false, dir);
}
const cueList = {
  redwhelp: {
    bite: [[0.02, () => AUDIO.playWyrm('bite_windup', 1.9, 0.35)], [0.54, () => AUDIO.playWyrm('bite_snap', 1.7, 0.5)]],
    fire: [[0.05, () => AUDIO.playWyrm('fire_charge', 1.8, 0.4)], [0.62, () => AUDIO.playWyrm('fire_breath', 1.55, 0.4)]],
    dive: [[0.02, () => AUDIO.playWyrm('claw_raise', 1.8, 0.4)], [0.56, () => AUDIO.playAttack('sprint_attack')]]
  },
  dread: {
    roar: [[0.42, e => { AUDIO.playWyrm('roar', 0.94); shake = Math.max(shake, 18); kickCamera(0, -8, 0.012); for (const d of [1, -1]) spawnDust(e.x, e.y, d, 14, 2.4); }]],
    bite: [[0.02, () => AUDIO.playWyrm('bite_windup')], [0.80, () => AUDIO.playWyrm('bite_snap')]],
    claw: [[0.02, () => AUDIO.playWyrm('claw_raise', 1.1)], [0.62, e => { AUDIO.playWyrm('claw_slam', 1.1, 0.8); spawnDust(e.x + e.facing * 200 * e.size, e.y, e.facing, 8, 1.6); }]],
    tail: [[0.10, () => AUDIO.playWyrm('rear_up', 1.25, 0.7)], [0.80, e => { AUDIO.playGs('rex_tail'); spawnDust(e.x + e.facing * 150 * e.size, e.y, e.facing, 12, 1.9); shake = Math.max(shake, 7); }]],
    slam: [[0.02, () => AUDIO.playWyrm('rear_up')], [1.14, e => dreadCrash(e, 130, 2.6)]],
    breath: [[0.05, () => AUDIO.playWyrm('fire_charge')], [0.98, () => { AUDIO.playWyrm('fire_breath'); shake = Math.max(shake, 8); }]],
    leap: [[0.02, () => AUDIO.playWyrm('claw_raise', 0.9)], [0.72, e => { AUDIO.playAttack('sprint_heavy'); for (const d of [1, -1]) spawnDust(e.x, e.floorY ?? e.y, d, 14, 2.2); }], [1.39, e => dreadCrash(e, 20, 2.4)]]
  }
};
function dreadCrash(e, ahead, size) { AUDIO.playWyrm('ground_slam'); AUDIO.playWyrm('shockwave', 1.1, 0.8); groundStrike(e.x + e.facing * ahead * e.size, e.floorY ?? e.y, e.facing, size); shake = Math.max(shake, 22); kickCamera(0, 13, 0.012); }
// Once a frame for each of them, on every screen
function crimsonCues(e) {
  const list = (cueList[e.kind] || {})[e.state], t = e.stateTime; if (e.cueOf !== e.state || t < e.cueT - 0.2) { e.cueOf = e.state; e.cueN = 0; if (t > 0.5 && list) while (e.cueN < list.length && list[e.cueN][0] < t) e.cueN++; } e.cueT = t;
  if (list && e.hp > 0) while (e.cueN < list.length && t >= list[e.cueN][0]) { if (Math.abs(e.x - player.x) < 1500) list[e.cueN][1](e); e.cueN++; }
  if (e.kind === 'dread') dreadLive(e); else if (e.state === 'fire' && e.hp > 0 && t > 0.62 && t < 1.68) whelpFlames(e);
}

// =========================================================================
// BLOOD WHELPS. `y` is the point CREATURE_LIFT below the body, as with every flier
// =========================================================================
const whelpMouth = e => ({ x: e.x + e.facing * 90 * e.size, y: e.y - (CREATURE_LIFT + 16) * e.size });
function whelpFire(e) {
  const t = e.stateTime; if (t < 0.70 || t > 1.68) return; const m = whelpMouth(e), a = e.x + e.facing * 40 * e.size, b = m.x + e.facing * 215 * e.size;
  if (touchesPlayer(Math.min(a, b), m.y - 34, Math.max(a, b), m.y + 150 * e.size)) lickedByFire(e, Math.round(6 * e.power), 0.24);
}
function whelpFlames(e) {
  if (!artInSight(e.x)) return; const m = whelpMouth(e), f = e.facing, B = setBlaze(Math.round((e.x + f * 150) / 90) * 90, Math.round((e.y + 80) / 80) * 80); B.hot = Math.max(B.hot, 0.35);
  for (let i = 0; i < (mobileGfx ? 2 : 3); i++) { const v = 640 + Math.random() * 300, a = 0.42 + (Math.random() - 0.5) * 0.34; jet(B, m.x, m.y, f * v * Math.cos(a), v * Math.sin(a), 7 + Math.random() * 9, 0.28 + Math.random() * 0.16); }
}
CREATURE_AI.redwhelp = function (e, dt) {
  const g = groundUnder(e.x, e.homeY - 130), floor = g ? g.y : null, z = e.size; e.floorY = floor ?? 1e9;
  if (e.hp <= 0) {
    if (e.landed) { e.vx = 0; return; }
    e.vx *= Math.pow(0.3, dt); e.vy = Math.min(1100, Math.max(e.vy, -160) + 1380 * dt); e.x = clamp(e.x + e.vx * dt, e.minX, e.maxX); e.y += e.vy * dt; e.tilt = 0;
    if (floor !== null && e.y >= floor) { e.y = floor; e.landed = true; e.stateTime = 0; e.vy = 0; for (const d of [1, -1]) spawnDust(e.x, floor, d, 6, 1.3); AUDIO.playHit('heavy'); shake = Math.max(shake, 4); }
    return;
  }
  const slow = (e.chillTimer > 0 ? 0.5 : 1) * hobble(e), rooted = e.vineTimer > 0, bob = Math.sin(e.clock * 2.6) * 14, dx = quarry.x - e.x, adx = Math.abs(dx), m = creatureMove(e);
  const top = Math.max((floor ?? e.homeY) - 260, passageRoof(e.x) + 165 * z), low = floor !== null ? floor - 26 : e.homeY + 60;
  const steer = (tx, ty, sp, k = 4.5) => { const q = 1 - Math.exp(-k * dt); e.vx = lerp(e.vx, rooted ? 0 : clamp((tx - e.x) * 2.8, -sp, sp) * slow, q); e.vy = lerp(e.vy, rooted ? 0 : clamp((ty - e.y) * 3.2, -sp, sp) * slow, q); };
  if (e.state.startsWith('hurt')) {
    e.vx *= Math.pow(0.03, dt); e.vy = lerp(e.vy, 0, 1 - Math.exp(-6 * dt)); if (e.stateTime >= hurtTime(e)) { e.state = 'idle'; e.stateTime = 0; e.stagger = 0; e.aiTimer = Math.max(e.aiTimer, 0.4); }
  } else if (m) {
    const t = runMove(e, m), f = e.facing, still = creatureMove(e) === m;
    if (still && e.state === 'bite') { if (t < 0.40) { e.facing = dx >= 0 ? 1 : -1; steer(e.x - f * 70, Math.min(quarry.y, low) - 34, 170, 7); } else if (t < 0.66) steer(quarry.x - f * 72 * z, Math.min(quarry.y - 6, low), 900, 14); else steer(e.x - f * 160, e.y - 50, 240); }
    else if (still && e.state === 'fire') { if (t < 0.45) e.facing = dx >= 0 ? 1 : -1; steer(quarry.x - f * 185 * z, Math.min(quarry.y, low) - 46 * z, t < 0.5 ? 260 : 90); }
    else if (still && e.state === 'dive') { // draws up and back, then comes down through you and out on the other side (user's rule: every mob can)
      if (t < 0.52) { steer(e.x - f * 60, Math.min(quarry.y, low) - 150, 260, 6); e.swoop = null; if (t < 0.4) e.facing = dx >= 0 ? 1 : -1; }
      else { if (!e.swoop) { const x1 = clamp(quarry.x + f * Math.max(180, adx * 0.9), e.minX, e.maxX); e.swoop = { x: e.x, y: e.y, x1, dip: Math.max(0, Math.min(quarry.y + 6, low) - e.y) }; }
        const w = e.swoop, u = clamp((t - 0.52) / 0.62, 0, 1), nx = lerp(w.x, w.x1, u), ny = w.y + Math.sin(Math.PI * u) * w.dip; e.vx = (nx - e.x) / Math.max(dt, 0.001); e.vy = (ny - e.y) / Math.max(dt, 0.001); if (u >= 1) { e.vx = f * 60; e.vy = -40; } }
    }
  } else {
    const near = quarry.state !== 'death' && quarry.x > e.minX - 260 && quarry.x < e.maxX + 260 && Math.abs(quarry.y - e.y) < 330;
    if (near && adx < 600) e.awake = true; else if (!near || adx > 950) e.awake = false;
    if (!e.awake) { steer(e.homeX + Math.sin(e.clock * 0.5) * Math.min(130, (e.maxX - e.minX) * 0.3), e.homeY - e.alt + bob, 95); e.state = 'idle'; if (Math.abs(e.vx) > 14) e.facing = Math.sign(e.vx); }
    else {
      e.facing = dx >= 0 ? 1 : -1; e.aiTimer -= dt * slow; const side = e.x < quarry.x ? -1 : 1;
      steer(quarry.x + side * (195 + (e.homeX % 5) * 24) * z, Math.min(quarry.y, low) - 74 - (e.homeX % 3) * 24 + bob, 270); e.state = Math.hypot(e.vx, e.vy) > 70 ? 'fly' : 'idle';
      if (!rooted && e.aiTimer <= 0 && adx < 470 && creaturesBusy() < 2) { const r = Math.random(); beginMove(e, adx < 260 * z && r < 0.42 ? 'bite' : r < 0.72 ? 'fire' : 'dive'); }
    }
  }
  const v = Math.hypot(e.vx, e.vy); if (v > 1500) { e.vx *= 1500 / v; e.vy *= 1500 / v; }
  e.x = clamp(e.x + e.vx * dt, e.minX, e.maxX); e.y = clamp(e.y + e.vy * dt, top, Math.max(top, low));
  e.tilt = lerp(e.tilt || 0, e.state === 'dive' && e.stateTime > 0.52 ? 0.12 : clamp(e.vx * e.facing / 1900, -0.12, 0.16) + clamp(e.vy / 1800, -0.12, 0.14), 1 - Math.exp(-10 * dt)); e.onGround = true;
};
// Red dragons before a red wall: a dim glow of embers behind them keeps wings, claws and wind-ups readable
function emberGlow(x, y, w, h, a) {
  const im = stamp('emberglow', 128, 128, (q, W) => { const g = q.createRadialGradient(W / 2, W / 2, 2, W / 2, W / 2, W / 2); g.addColorStop(0, 'rgba(255,120,58,1)'); g.addColorStop(0.45, 'rgba(226,66,34,0.55)'); g.addColorStop(1, 'rgba(190,30,20,0)'); q.fillStyle = g; q.fillRect(0, 0, W, W); });
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= a; ctx.drawImage(im, x - w / 2, y - h / 2, w, h); ctx.restore();
}
// And the darkness gives way round them: [x, y, radius, how much] for drawCaveAtmosphere()
const embered = () => [...regionBosses.filter(e => e.kind === 'dread' && e.hp > 0 && e.awake).map(e => [e.x + e.facing * 60, e.y - 190, 520, 0.80]), ...roomEnemies.filter(e => e.kind === 'redwhelp' && e.hp > 0 && Math.abs(e.x - cameraX - viewW / 2) < viewW).map(e => [e.x, e.y - CREATURE_LIFT, 200, 0.45])];
function drawRedWhelp(e) {
  const t = e.stateTime, st = e.state, W = 236; let n = 1, dy = 0, turn = (e.tilt || 0), lie = false;
  if (st === 'death') { lie = e.landed; n = lie ? 15 : 14; turn = 0; }
  else if (st.startsWith('hurt') || isStunned(e)) n = 13;
  else if (st === 'bite') n = t < 0.42 ? 5 : t < 0.54 ? 6 : t < 0.72 ? 7 : 8;
  else if (st === 'fire') { n = t < 0.62 ? 9 : t < 1.72 ? 10 : 8; if (n === 10) turn = 0.05 + Math.sin(t * 38) * 0.012; }
  else if (st === 'dive' && t > 0.40) n = t < 0.54 ? 11 : t < 1.10 ? 12 : 2;
  else { const p = (e.clock * (st === 'dive' ? 3 : 2.1)) % 1; n = p < 0.26 ? 1 : p < 0.42 ? 2 : p < 0.72 ? 3 : 4; dy = Math.cos(p * Math.PI * 2) * 7; }
  const img = spriteParts['rwh_' + n]; if (!img) return; if (e.hp > 0) emberGlow(e.x, e.y - CREATURE_LIFT, 330, 270, 0.30);
  ctx.save(); ctx.translate(e.x + hitShake(e), lie ? e.y : e.y - CREATURE_LIFT + dy); ctx.scale(e.facing, 1); ctx.rotate(turn); ctx.imageSmoothingQuality = 'high';
  if (lie) ctx.drawImage(img, -W / 2, 4 - W * 0.822, W, W); else ctx.drawImage(img, -W * 0.52, -W * 0.52, W, W); ctx.restore();
}

// =========================================================================
// SANGRATH
// =========================================================================
// What each move shows: [second, frame, turn in degrees, forward, down], as DRAKE_PLAY in js/greatsword-arts.js, but with the long warnings a boss owes you
const DREAD_PLAY = {
  roar: [[0, 'heavy_0', 0, 0, 0], [0.22, 'heavy_1', -3, -8, 0], [0.40, 'hurt_1', -6, -14, 0], [0.50, 'heavy_2', -4, 4, 0], [1.40, 'heavy_2h', -5, 0, 0], [1.60, 'heavy_7', 0, 0, 0], [1.9, 'heavy_7', 0, 0, 0]],
  bite: [[0, 'light_0', 0, 0, 0], [0.18, 'light_0h', -3, -12, 0], [0.40, 'light_1', -7, -30, 0], [0.74, 'light_1', -10, -40, 0], [0.80, 'light_2', 3, 24, 5], [0.86, 'light_2h', 5, 40, 7], [0.96, 'light_3', 4, 38, 6], [1.22, 'light_0', 0, 6, 0], [1.55, 'light_7', 0, 0, 0]],
  claw: [[0, 'light_4', 0, 0, 0], [0.20, 'light_4', -4, -12, 0], [0.48, 'light_5', -8, -26, 0], [0.58, 'light_6', 4, 28, 5], [0.78, 'light_6', 7, 40, 7], [0.92, 'light_7', 2, 16, 0], [1.30, 'light_7', 0, 0, 0]],
  tail: [[0, 'tail_1', 0, 0, 0], [0.30, 'tail_1', -4, -12, 0], [0.62, 'tail_2', -8, -26, 3], [0.76, 'tail_3', -2, -4, 3], [0.82, 'tail_4', 2, 16, 3], [0.93, 'tail_5', 5, 30, 3], [1.16, 'tail_6', 0, 10, 0], [1.34, 'tail_7', 0, 0, 0], [1.6, 'tail_7', 0, 0, 0]],
  slam: [[0, 'heavy_0', 0, 0, 0], [0.24, 'heavy_1', -3, -8, 0], [0.50, 'heavy_2', -5, -14, 0], [0.86, 'heavy_2h', -7, -18, -14], [1.00, 'heavy_3', -7, -10, -36], [1.09, 'heavy_4', 5, 10, -12], [1.14, 'heavy_5', 2, 14, 8], [1.30, 'heavy_5', 1, 14, 2], [1.72, 'heavy_6', 0, 6, 0], [1.94, 'heavy_7', 0, 0, 0], [2.15, 'heavy_7', 0, 0, 0]],
  breath: [[0, 'fire_0', 0, 0, 0], [0.30, 'fire_1', -4, -14, 0], [0.88, 'fire_1', -8, -28, 0], [0.96, 'fire_2', 3, 18, 3], [1.04, 'fire_3', 5, 14, 3], [2.28, 'fire_6', 1, 8, 0], [2.50, 'fire_7', 0, 0, 0], [2.75, 'fire_7', 0, 0, 0]],
  leap: [[0, 'heavy_7', 0, 0, 4], [0.34, 'heavy_6', 1, -6, 8], [0.64, 'heavy_5', 2, -10, 10], [0.72, 'leap_1', -10, 0, 0], [0.90, 'leap_2', -4, 0, 0], [1.08, 'leap_4', 4, 0, 0], [1.22, 'leap_5', 9, 0, 0], [1.38, 'heavy_5', 4, 10, 10], [1.52, 'heavy_5', 1, 10, 2], [1.78, 'heavy_6', 0, 3, 0], [1.92, 'heavy_7', 0, 0, 0], [2.05, 'heavy_7', 0, 0, 0]],
  hurt: DRAKE_PLAY.hurt,
  death: [[0, 'hurt_0', -4, -14, 0], [0.18, 'hurt_1', -9, -30, 0], [0.70, 'hurt_1', -12, -36, 0], [0.95, 'heavy_4', 4, 8, -6], [1.12, 'heavy_5', 5, 16, 16], [1.40, 'heavy_5', 7, 18, 30], [2.2, 'heavy_5', 8, 18, 38]]
};
const DREAD_ASH = [3.6, 5.4]; // seconds after his fall: he burns away, and only the heart is left
function dreadRig(e) { // how far his feet have come, and the swing of his tail
  const now = performance.now(), R = e.dreadRig && now - e.dreadRig.at < 400 ? e.dreadRig : (e.dreadRig = { at: now, x: e.x, phase: 0.12, low: 0, sway: 0, tailV: 0, go: 0, jaws: [280, -320] }), dt = clamp((now - R.at) / 1000, 0, 0.05), go = e.state === 'walk' && e.onGround ? 0.5 : 0; if (!dt) return R;
  R.at = now; const went = Math.abs(e.x - R.x) > 200 ? 0 : (e.x - R.x) * e.facing; R.x = e.x;
  if (go) { const was = R.phase; R.phase += went / (194 * e.size); if (Math.floor(was * 2) !== Math.floor(R.phase * 2) && Math.abs(e.x - player.x) < 1400) { spawnDust(e.x, e.y, -e.facing, 5, 1.7); shake = Math.max(shake, 4); if (e.hp > 0) AUDIO.playWyrm('rock_fall', 0.7, 0.25); } } else R.phase = 0.12;
  R.go = go; const want = Math.sin(now / 1000 * (go ? 5 : 1.7)) * 5; for (let i = 0; i < 2; i++) { R.tailV += ((want - R.sway) * 90 - R.tailV * 11) * dt / 2; R.sway += R.tailV * dt / 2; } return R;
}
function drawDread(e) {
  const R = dreadRig(e), t = e.stateTime, st = e.state, clock = performance.now() / 1000, hurt = st.startsWith('hurt') || st === 'frozen', play = DREAD_PLAY[hurt ? 'hurt' : st], T = hurt && e.stagger > 0.7 ? t * 0.6 / e.stagger : t, k = DRAKE.k; let W;
  if (st === 'breath' && t > 1.1 && t < 2.28) W = { list: [[DRAKE_BLAZE[Math.floor(t * 13) % 4], 1]], turn: 5 + Math.sin(t * 5) * 1.6 + Math.sin(t * 41) * 0.4, dx: 12 + Math.sin(t * 37) * 2, dy: 3 };
  else if (play) { let i = 0; while (i < play.length - 1 && T >= play[i + 1][0]) i++; const a = play[i], b = play[Math.min(i + 1, play.length - 1)], u = a === b ? 1 : smoothstep((T - a[0]) / (b[0] - a[0])); W = { list: [[a[1], 1]], turn: lerp(a[2], b[2], u), dx: lerp(a[3], b[3], u), dy: lerp(a[4], b[4], u) }; }
  else if (R.go) W = { legs: 'walk' };
  else { const q = (1 - Math.cos(clock * 1.5)) * 4, i = Math.min(7, Math.floor(q)); W = { list: [[DRAKE_IDLE[i], 1], [DRAKE_IDLE[i + 1], smoothstep((q - i - 0.35) / 0.3)]], turn: 0, dx: 0, dy: 0 }; }
  const ash = st === 'death' ? gone(t, ...DREAD_ASH) : 1; if (ash <= 0) return; if (e.hp > 0) emberGlow(e.x + e.facing * 40, e.y - 190, 800, 560, 0.42);
  drakeSkin = 'drd_'; ctx.save();
  try {
    ctx.globalAlpha *= ash; ctx.translate(e.x + hitShake(e), e.y); ctx.scale(e.facing * k, k);
    if (W.legs) drakeWalks(R, W.legs);
    else {
      const name = W.list[0][0]; ctx.translate(W.dx, W.dy); ctx.translate(-60, 0); ctx.rotate(W.turn * DEG); if (st === 'death') ctx.scale(1, lerp(1, 0.9, smoothstep((t - 1.1) / 0.5))); ctx.translate(60, 0);
      const k2 = W.list[1] ? W.list[1][1] : 0; drakePic(name, 0, 0, 0, 1 - k2); if (k2 > 0) { ctx.globalCompositeOperation = 'lighter'; drakePic(W.list[1][0], 0, 0, 0, k2); ctx.globalCompositeOperation = 'source-over'; }
      const q = DRAKE_JAWS[name] || [270, -340], c = Math.cos(W.turn * DEG), s = Math.sin(W.turn * DEG), jx = q[0] + 60; R.jaws = [W.dx - 60 + jx * c - q[1] * s, W.dy + jx * s + q[1] * c];
    }
  } finally { ctx.restore(); drakeSkin = 'drk_'; }
}
const dreadMouth = e => { const m = e.dreadRig ? e.dreadRig.jaws : [280, -320], k = DRAKE.k * e.size; return { x: e.x + e.facing * m[0] * k, y: e.y + m[1] * k }; };
function dreadBoxes(e) { const z = e.size, W = (x, y) => [e.x + e.facing * x * z, e.y + y * z], m = dreadMouth(e), hx = (m.x - e.x) * e.facing / z, hy = (m.y - e.y) / z; return [{ a: W(-70, -150), b: W(70, -165), r: 44 * z }, { a: W(-45, -120), b: W(-30, -26), r: 28 * z }, { a: W(20, -110), b: W(50, -30), r: 24 * z }, { a: W(85, -190), b: W(hx - 34, hy - 8), r: 24 * z }]; }
// He shrugs off single blows; only enough damage in one go staggers him, and never twice in a row
function dreadHurt(e) {
  e.vx *= 0.1; if (isStunned(e)) return; if (e.steadyHp === undefined) e.steadyHp = e.maxHp;
  if (e.clock < (e.steadyUntil || 0)) { e.steadyHp = e.hp; return; } if (e.steadyHp - e.hp < 170 || e.state === 'leap' || e.state === 'roar') return;
  e.steadyHp = e.hp; e.steadyUntil = e.clock + 7; e.stagger = 0.9; startAction(e, 'hurt_heavy'); AUDIO.hushWyrm(['fire_breath', 'fire_charge']); AUDIO.playWyrm('stunned', 1.1);
}
// The wave along the ground after a slam or a landing, both ways. Jump it; a roll goes through
const shockAt = e => { const S = DREAD.shock, t = e.stateTime - S[e.state], far = S.far[e.state]; return far && t > 0 && t * S.speed < far ? t * S.speed + 60 : 0; };
function dreadShock(e) {
  const d = shockAt(e); if (!d || player.shockOf === e.cueT0) return; const from = e.x + e.facing * (e.state === 'slam' ? 130 * e.size : 0), off = Math.abs(player.x - from), floor = e.floorY ?? e.y;
  if (Math.abs(off - d) > 62 || player.y < floor - 34 || player.y > floor + 40) return;
  if (creatureStrikes(null, from, Math.round(DREAD.shock.dmg * e.power), true, true, 380)) player.shockOf = e.cueT0;
}
function dreadFire(e) {
  const F = DREAD.fire, t = e.stateTime; if (t < F.from + 0.12 || t > F.to) return; const m = dreadMouth(e), grow = clamp((t - F.from) / 0.35, 0.2, 1), a = e.x + e.facing * 190 * e.size, b = m.x + e.facing * F.reach * grow, floor = e.floorY ?? e.y;
  if (touchesPlayer(Math.min(a, b), floor - 175, Math.max(a, b), floor + 10)) lickedByFire(e, Math.round(F.dmg * e.power), F.every);
}
// Every frame, on every screen: flames, the running wave, blood and embers
function dreadLive(e) {
  if (!artInSight(e.x)) return; const t = e.stateTime, f = e.facing, floor = e.floorY ?? e.y; if (t < 0.1 || e.cueT0 === undefined || e.cueS !== e.state) { if (e.cueS !== e.state || t < 0.1) { e.cueT0 = e.state + Math.round((performance.now() - t * 1000) / 400); e.cueS = e.state; } }
  if (e.hp > 0 && e.state === 'breath' && t > DREAD.fire.from && t < DREAD.fire.to) {
    const m = dreadMouth(e), near = setBlaze(e.x + f * 560, floor + 6), far = mobileGfx ? near : setBlaze(e.x + f * 930, floor + 6); shake = Math.max(shake, 3);
    for (const [B, x0, n] of [[near, 0, mobileGfx ? 3 : 5], [far, 300, mobileGfx ? 1 : 5]]) { B.hot = Math.max(B.hot, 0.6); for (let i = 0; i < n; i++) { const v = 900 + Math.random() * 460, a = (x0 ? 0.12 : 0.50) + (Math.random() - 0.5) * 0.34; const far1 = x0 && !mobileGfx, sx = far1 ? e.x + f * (715 + Math.random() * 150) : m.x + f * (x0 + Math.random() * 20); jet(B, sx, x0 ? floor - 30 - Math.random() * Math.random() * 80 : m.y + (Math.random() - 0.5) * 20, f * v * Math.cos(a) * (far1 ? 0.75 : 0.82), v * Math.sin(a) - 30, (far1 ? 9 : 17) + Math.random() * 17, (far1 ? 0.3 : 0.34) + Math.random() * 0.2); /* the second field takes over where the first ends, in rags so no edge shows */ } }
    if (Math.random() < 0.7) embers(m.x + f * Math.random() * DREAD.fire.reach, floor - 40 - Math.random() * 90, '#ff8a3c', 2, 70, 180);
  }
  const d = e.hp > 0 ? shockAt(e) : 0; if (d) for (const s of [1, -1]) { const x = e.x + f * (e.state === 'slam' ? 130 * e.size : 0) + s * d, g = groundUnder(x, floor - 30); if (g && Math.abs(g.y - floor) < 60) { spawnDust(x, floor, s, 2, 1.7); for (let i = 0; i < 2; i++) particles.push({ kind: i ? 'chip' : 'blood', isBlood: !i, x, y: floor - 4, vx: s * (80 + Math.random() * 160), vy: -200 - Math.random() * 260, life: 0.5, maxLife: 0.6, size: 2 + Math.random() * 3.5, color: i ? '#4b2c2a' : '#7c0d0d', floor }); } }
  if (e.raged && e.hp > 0 && Math.random() < 0.35) embers(e.x + (Math.random() - 0.5) * 260, e.y - 120 - Math.random() * 260, '#ff5a34', 1, 40, 120);
  if (e.hp <= 0 && t > DREAD_ASH[0] - 0.6 && t < DREAD_ASH[1]) embers(e.x + (Math.random() - 0.5) * 420, floor - Math.random() * 170, Math.random() < 0.5 ? '#ff5a34' : '#c4141c', 4, 60, 190);
  if (e.hp <= 0 && t > 1.12 && !e.crashed) { e.crashed = true; groundStrike(e.x + f * 60, floor, f, 2.4); for (const s of [1, -1]) { spawnBloodBurst(e.x + s * 90, floor - 90, s, mobileGfx ? 40 : 80); spawnDust(e.x, floor, s, 16, 2.8); } shake = 24; }
}
CREATURE_AI.dread = function (e, dt) {
  const floor = mobFloor(e), z = e.size; e.floorY = floor; const drag = () => { e.vx *= Math.pow(0.002, dt); };
  if (e.hp <= 0) { drag(); e.y = Math.min(floor, e.y + 900 * dt); return; }
  const dx = quarry.x - e.x, adx = Math.abs(dx), slow = (e.chillTimer > 0 ? 0.6 : 1) * hobble(e), m = creatureMove(e), go = st => { beginMove(e, st); e.last = st; e.flight = null; };
  const angry = e.hp < e.maxHp * DREAD.half; let air = false;
  if (!e.awake) { e.awake = true; go('roar'); }
  else if (e.state.startsWith('hurt')) { drag(); if (e.stateTime >= hurtTime(e)) { e.state = 'idle'; e.stateTime = 0; e.stagger = 0; e.parried = false; e.aiTimer = 0.35; } }
  else if (m) {
    const st = e.state, t = runMove(e, m); if (creatureMove(e) !== m) { drag(); if (e.raged && ANGRY_NEXT[st] && !e.state.startsWith('hurt') && adx < 560 * z && Math.random() < 0.5) go(ANGRY_NEXT[st]); }
    else if (st === 'leap') { // over your head: where he comes down is settled as he takes off
      const [a, b] = DREAD.air; if (t < a - 0.1) { drag(); e.facing = dx >= 0 ? 1 : -1; } else if (t < b) { if (!e.flight) { const x1 = clamp(quarry.x + e.facing * 190 * z, e.minX, e.maxX); e.flight = { x0: e.x, x1 }; } const u = clamp((t - a) / (b - a), 0, 1); air = u > 0 && u < 1; e.x = lerp(e.flight.x0, e.flight.x1, smoothstep(u)); e.vx = 0; e.y = floor - Math.sin(Math.PI * u) * DREAD.high; }
      else { drag(); if (!e.turned) { e.turned = true; e.facing = dx >= 0 ? 1 : -1; } }
    } else {
      drag(); if (st === 'bite' && t < 0.5) e.facing = dx >= 0 ? 1 : -1; if (st === 'bite' && t > 0.74 && t < 0.92 && adx > 150 * z) e.vx = e.facing * 760;
      if (st === 'claw' && t > 0.52 && t < 0.70 && adx > 120 * z) e.vx = e.facing * 460; if (st === 'breath' && t < 0.7) e.facing = dx >= 0 ? 1 : -1; if (st === 'slam' && t > 1.0 && t < 1.13) e.vx = e.facing * 420;
    }
    if (st !== 'leap') e.turned = false;
  } else if (quarry.state === 'death') { drag(); e.state = 'idle'; }
  else {
    if (angry && !e.raged) { e.raged = true; go('roar'); }
    else {
      e.facing = dx >= 0 ? 1 : -1; e.aiTimer -= dt * slow * bossPace() * (e.raged ? 1.5 : 1);
      if (e.aiTimer <= 0) { const list = adx < 150 * z ? ['claw', 'tail', 'leap', 'slam', 'bite'] : adx < 330 * z ? ['bite', 'slam', 'tail', 'breath', 'bite'] : ['breath', 'leap', 'breath', 'slam'], pick = list.filter(q => q !== e.last); go(adx > 330 * z && Math.random() < 0.35 ? 'leap' : pick[Math.floor(Math.random() * pick.length)]); }
      else if (adx > 175 * z) { e.state = 'walk'; e.vx = lerp(e.vx, e.facing * (e.raged ? 190 : 145) * slow, 1 - Math.exp(-6 * dt)); } else { drag(); e.state = 'idle'; }
    }
  }
  e.x = clamp(e.x + e.vx * dt, e.minX, e.maxX); if (!air) e.y = e.y < floor - 1 ? Math.min(floor, e.y + 1500 * dt) : floor; e.vy = 0; e.onGround = !air;
};
const ANGRY_NEXT = { bite: 'claw', claw: 'tail', breath: 'leap' }; // below half health one thing leads to the next
const theDread = () => regionBosses.find(b => b.kind === 'dread') || null;
// From musicScene(): dread all through this place, the dragon's own song for the fight
function crimsonMusic() {
  if (!activeRegion.crimson) return null; const e = theDread(); if (!e) return 'dread';
  if (e.hp <= 0) return e.stateTime < 17 ? 'end' : 'dread'; if (e.gate && e.gate.phase === 'fight') return e.raged ? 'rage' : 'wyrm'; return 'dread';
}

// =========================================================================
// GATEWAYS: doors from one region into another. `gateways: [{ x, y, to, tx, ty, flag, label, shut, boss }]`
//   flag: once set (kept in the save) the door stands open from both sides. shut: this is the side it cannot be opened from, and what it says. boss: not before this one has fallen
// =========================================================================
const gatewayOpen = g => Boolean(getFlag(g.flag)), doorSwing = new Map(); // how far each door has swung, 0 to 1
const gatewayBarred = g => !gatewayOpen(g) && (g.boss && !defeatedBosses.has(g.boss) ? 'LOCKED' : g.shut || '');
const gatewayInReach = () => (player.onGround && player.state !== 'death' ? (activeRegion.gateways || []).find(g => Math.abs(player.x - g.x) < 95 && Math.abs(player.y - g.y) < 70 && !(g.boss && theWyrm() && theWyrm().awake && theWyrm().hp > 0)) : null) || null;
const gatewayPrompt = g => (gatewayOpen(g) ? ` Go Through to ${g.label}` : ' Open the Door');
function useGateway(g) {
  if (visiting()) { showWorldToast('ONLY THE HOST CAN LEAD THE WAY'); return; }
  const no = gatewayBarred(g); if (no) { AUDIO.playAttack('block'); shake = Math.max(shake, 2); showWorldToast(no); return; }
  if (!gatewayOpen(g)) { setFlags({ [g.flag]: true }); saveCurrentProgress(); AUDIO.playGs('drag', 0.7); AUDIO.playGs('boom', 0.7, 0.6); shake = Math.max(shake, 12); for (const d of [1, -1]) spawnDust(g.x + d * 60, g.y, d, 12, 1.8); showWorldToast('THE DOOR GRINDS OPEN'); return; }
  if (leaving || scene || regionBosses.some(b => b.gate && b.gate.phase === 'fight')) return; const r = REGIONS[g.to]; leaving = true; AUDIO.playAttack('roll');
  whenArtReady(regionPacks(r), r.art.layers, () => {
    leaving = false; if (gameMode !== 'story') return; enterDungeonRoom(r.roomId, g.tx, false, g.ty); roomFadeAlpha = 1; if (inPassage()) { passageShow = 1; allLights().forEach(l => { if (l.deep) l.a = l.full; }); }
  });
}
let hollowDoor = null;
// The Bleeding Dark's own doors: an arch of bone, and two iron leaves behind it. The opening is 0.40 of the picture wide and 0.78 high
function drawBoneGate(g, now) {
  const arch = dressed('c_arch', 'flesh'), leaf = dressed('c_door', 'flesh'), h = g.h || 390, w = h * arch.width / arch.height, open = gatewayOpen(g), was = doorSwing.get(g) ?? (open ? 1 : 0), u = clamp(was + (open ? 0.012 : -1), 0, 1), foot = g.y + 14; doorSwing.set(g, u);
  const hole = () => { ctx.beginPath(); const r = w * 0.215, y = foot - h * 0.80 + r; ctx.moveTo(g.x - r, foot - 12); ctx.lineTo(g.x - r, y); ctx.arc(g.x, y, r, Math.PI, 0); ctx.lineTo(g.x + r, foot - 12); ctx.closePath(); };
  ctx.save(); hole(); ctx.fillStyle = '#050102'; ctx.fill(); ctx.clip();
  if (u > 0) { const c = g.to === 'hub' ? '255,150,70' : '150,84,226', q = ctx.createRadialGradient(g.x, g.y - 110, 6, g.x, g.y - 110, 200); q.addColorStop(0, `rgba(${c},${0.6 * u * (0.9 + 0.1 * Math.sin(now * 0.002))})`); q.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = q; ctx.fillRect(g.x - 200, g.y - 320, 400, 340); }
  const dh = h * 0.80, dw = dh * leaf.width / leaf.height, s = lerp(1, 0.50, easeOutCubic(u)), W2 = leaf.width / 2, top = foot - 12 - dh; // turned back against the pillars
  ctx.drawImage(leaf, 0, 0, W2, leaf.height, g.x - dw / 2, top, dw / 2 * s, dh); ctx.drawImage(leaf, W2, 0, W2, leaf.height, g.x + dw / 2 - dw / 2 * s, top, dw / 2 * s, dh); ctx.restore();
  ctx.drawImage(arch, g.x - w / 2, foot - h, w, h);
}
function drawGateway(g, now) {
  if (g.x < cameraX - 420 || g.x > cameraX + viewW + 420) return; if (activeRegion.crimson && caveParts.c_arch && caveParts.c_door) { drawBoneGate(g, now); return; } const leaf = hollowDoor || (caveParts.fill_rock_earth && (hollowDoor = paintGraveDoor())), arch = dressed('ruin_arch_gothic', 'ruin'); if (!leaf || !arch) return;
  const h = g.h || 380, w = h * arch.width / arch.height, open = gatewayOpen(g), was = doorSwing.get(g) ?? (open ? 1 : 0), u = clamp(was + (open ? 0.012 : -1), 0, 1); doorSwing.set(g, u); const dw = w * 0.414, dh = h * 0.86, x0 = g.x - w * 0.201, y0 = g.y - h * 0.845;
  ctx.fillStyle = '#030104'; ctx.beginPath(); ctx.ellipse(g.x + w * 0.004, g.y - h * 0.47, w * 0.2, h * 0.42, 0, 0, 7); ctx.fill(); ctx.fillRect(x0 + dw * 0.06, g.y - h * 0.5, dw * 0.88, h * 0.515);
  if (u > 0) { // red dark behind it, or the evening of the forest
    const c = g.to === 'hub' ? '255,150,70' : g.to === 'violet_grave' ? '150,84,226' : '214,24,24', q = ctx.createRadialGradient(g.x, g.y - 110, 6, g.x, g.y - 110, 170); q.addColorStop(0, `rgba(${c},${0.55 * u * (0.9 + 0.1 * Math.sin(now * 0.002))})`); q.addColorStop(1, `rgba(${c},0)`); ctx.save(); ctx.beginPath(); ctx.ellipse(g.x + 1, g.y - h * 0.42, dw * 0.47, h * 0.43, 0, 0, 7); ctx.rect(x0 + dw * 0.05, g.y - h * 0.4, dw * 0.9, h * 0.41); ctx.clip(); ctx.fillStyle = q; ctx.fillRect(g.x - 180, g.y - 300, 360, 320); ctx.restore();
  }
  const s = lerp(1, 0.20, easeOutCubic(u)), W2 = leaf.width / 2; // two leaves, turned back into the wall
  ctx.drawImage(leaf, 0, 0, W2, leaf.height, x0, y0, dw / 2 * s, dh); ctx.drawImage(leaf, W2, 0, W2, leaf.height, x0 + dw - dw / 2 * s, y0, dw / 2 * s, dh); ctx.drawImage(arch, g.x - w / 2, g.y - h + 14, w, h);
}

// =========================================================================
// THE SEALED DOOR IN THE FLOOR. `seal: { x, y }` in a region. Iron, with cement poured over it
// =========================================================================
const sealInReach = () => { const s = activeRegion.seal, e = theDread(); return s && player.onGround && Math.abs(player.x - s.x) < 150 && Math.abs(player.y - s.y) < 40 && !(e && e.hp > 0) ? s : null; };
let sealArt = null; const SEAL = { w: 380, h: 78, over: 46 }; // over: how much of it lies behind and above the walking line
function paintSeal() { // seen flat on: a rim of blocks, two iron leaves, and grey cement run over all of it
  const S = 2, c = makeCanvas(SEAL.w * S, SEAL.h * S), x = c.getContext('2d'); x.scale(S, S); let sd = 9; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, cx = SEAL.w / 2, cy = 36;
  const ring = (rx, ry, y) => { x.beginPath(); x.ellipse(cx, y, rx, ry, 0, 0, 7); };
  ring(186, 34, cy + 7); x.fillStyle = '#0b0607'; x.fill(); ring(184, 32, cy + 3); x.fillStyle = '#352b2a'; x.fill(); ring(184, 32, cy); x.fillStyle = '#665653'; x.fill(); x.save(); ring(184, 32, cy); x.clip();
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; x.strokeStyle = 'rgba(16,9,9,0.8)'; x.lineWidth = 2.2; x.beginPath(); x.moveTo(cx + Math.cos(a) * 140, cy + Math.sin(a) * 23); x.lineTo(cx + Math.cos(a) * 190, cy + Math.sin(a) * 34); x.stroke(); } x.restore();
  ring(146, 24, cy); x.fillStyle = '#0d0708'; x.fill(); x.save(); ring(142, 22.5, cy); x.clip(); // the iron
  const iron = x.createLinearGradient(0, cy - 24, 0, cy + 24); iron.addColorStop(0, '#2a2326'); iron.addColorStop(1, '#54484a'); x.fillStyle = iron; x.fillRect(0, 0, SEAL.w, SEAL.h); x.fillStyle = 'rgba(0,0,0,0.45)'; for (let i = -5; i <= 5; i++) x.fillRect(cx + i * 27 - 1, 0, 2, SEAL.h);
  for (const y of [cy - 11, cy + 10]) { x.fillStyle = '#1a1416'; x.fillRect(0, y - 4, SEAL.w, 9); x.fillStyle = '#6d5f60'; x.fillRect(0, y - 4, SEAL.w, 2.4); for (let i = -5; i <= 5; i++) { x.fillStyle = '#8d7d7c'; x.beginPath(); x.ellipse(cx + i * 27 + 13, y, 3, 2, 0, 0, 7); x.fill(); } }
  x.fillStyle = '#060304'; x.fillRect(cx - 3, 0, 6, SEAL.h); x.restore();
  const lump = (px, py, rx, ry) => { const g = x.createLinearGradient(0, py - ry, 0, py + ry); g.addColorStop(0, '#a39892'); g.addColorStop(0.55, '#7d736e'); g.addColorStop(1, '#48403e'); x.beginPath(); for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI * 2, r = 0.82 + rnd() * 0.34; x[i ? 'lineTo' : 'moveTo'](px + Math.cos(a) * rx * r, py + Math.sin(a) * ry * r); } x.closePath(); x.fillStyle = 'rgba(8,4,4,0.6)'; x.save(); x.translate(0, 2.5); x.fill(); x.restore(); x.fillStyle = g; x.fill(); };
  for (let i = 0; i < 44; i++) { const a = rnd() * 6.283, q = 0.93 + rnd() * 0.22; lump(cx + Math.cos(a) * 143 * q, cy + Math.sin(a) * 22 * q, 11 + rnd() * 15, 3.4 + rnd() * 3); } for (let i = 0; i < 15; i++) lump(cx + (rnd() - 0.5) * 24, cy - 21 + i * 3, 13 + rnd() * 10, 3.4 + rnd() * 2.4); // round the edge and down the seam
  for (let i = 0; i < 9; i++) lump(cx + (rnd() - 0.5) * 230, cy + (rnd() - 0.5) * 28, 12 + rnd() * 20, 3 + rnd() * 3);
  x.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 300; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(255,240,230,0.10)' : 'rgba(10,4,4,0.20)'; x.fillRect(rnd() * SEAL.w, rnd() * SEAL.h, 1.4, 1); }
  const im = spriteParts.blood_puddle; if (im) { x.globalAlpha = 0.9; x.drawImage(im, 196, 34, 170, 24); x.drawImage(im, 22, 14, 120, 17); x.globalAlpha = 1; } return c;
}
function drawSeal(s, now) {
  if (s.x < cameraX - 300 || s.x > cameraX + viewW + 300) return;
  if (caveParts.c_seal) { // the user's art, laid flatter: the strip of floor it lies in is thin. c_seal_open is there for the day it opens
    const im = dressed('c_seal', 'flesh'), w = 390, h = 74, a = 0.15 + 0.08 * Math.sin(now * 0.0016); ctx.drawImage(im, s.x - w / 2, s.y - 34, w, h);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(s.x, s.y + 2); ctx.scale(1, 0.17); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 170); g.addColorStop(0, `rgba(255,60,30,${a})`); g.addColorStop(1, 'rgba(255,30,20,0)'); ctx.fillStyle = g; ctx.fillRect(-170, -170, 340, 340); ctx.restore(); return;
  }
  if (!sealArt) { if (!spriteParts.blood_puddle) return; sealArt = paintSeal(); }
  const x = s.x - SEAL.w / 2, y = s.y - SEAL.over + 8; ctx.drawImage(sealArt, x, y, SEAL.w, SEAL.h); // something down there is still warm
  const a = 0.20 + 0.10 * Math.sin(now * 0.0016); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.translate(s.x, y + 36); ctx.scale(1, 0.17); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 170); g.addColorStop(0, `rgba(255,60,30,${a})`); g.addColorStop(1, 'rgba(255,30,20,0)'); ctx.fillStyle = g; ctx.fillRect(-170, -170, 340, 340); ctx.restore();
}

// =========================================================================
// KEY ITEMS. In the bag under `keys`; shown on their own page of it (js/ui-modals.js)
// =========================================================================
const KEY_ITEMS = { dragon_heart: { name: 'Dragon Heart', text: "Torn from Sangrath, and still beating. It must open something.", paint: paintHeart } };
function paintHeart(x, w, h, beat = 0) { // fits a w x h box
  const im = caveParts.c_heart; if (im) { // the user's art, swelling and lighting up with every beat
    const k = Math.min(w / im.width, h / im.height) * (0.95 + 0.05 * beat), dw = im.width * k, dh = im.height * k; x.save(); x.imageSmoothingQuality = 'high'; x.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
    if (beat > 0.02) { x.globalCompositeOperation = 'lighter'; x.globalAlpha *= 0.55 * Math.min(1, beat); x.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh); } x.restore(); return;
  }
  x.save(); x.translate(w / 2, h / 2); const s = Math.min(w, h) / 100 * (1 + 0.05 * beat); x.scale(s, s);
  const tube = (p, r, a, b) => { x.lineCap = 'round'; for (const [c, k] of [['#170305', r + 5], [a, r], [b, r * 0.4]]) { x.strokeStyle = c; x.lineWidth = k; x.beginPath(); x.moveTo(p[0], p[1]); x.quadraticCurveTo(p[2], p[3], p[4], p[5]); x.stroke(); } };
  tube([-6, -16, -14, -34, -24, -38], 10, '#7a1418', '#b23a34'); tube([6, -18, 4, -40, 16, -42], 12, '#8c181b', '#c9493e'); tube([20, -10, 32, -22, 34, -32], 8, '#5d1016', '#93302f');
  const body = () => { x.beginPath(); x.moveTo(0, 42); x.bezierCurveTo(-34, 24, -42, -4, -26, -20); x.bezierCurveTo(-14, -30, -2, -24, 4, -16); x.bezierCurveTo(14, -28, 34, -22, 34, -2); x.bezierCurveTo(34, 18, 18, 34, 0, 42); x.closePath(); };
  body(); x.strokeStyle = '#170305'; x.lineWidth = 6; x.stroke(); const g = x.createRadialGradient(-10, -8, 3, 0, 6, 46); g.addColorStop(0, '#ff7a3c'); g.addColorStop(0.25, '#d02a22'); g.addColorStop(0.7, '#7c1016'); g.addColorStop(1, '#3a060b'); x.fillStyle = g; x.fill();
  x.save(); body(); x.clip(); x.lineCap = 'round'; for (const [a, b, c, d, e, f] of [[2, -14, -8, 6, -2, 38], [-20, -14, -26, 4, -12, 22], [24, -14, 16, 4, 14, 24], [-6, 4, 4, 8, 10, 16]]) { x.strokeStyle = 'rgba(40,2,6,0.8)'; x.lineWidth = 4; x.beginPath(); x.moveTo(a, b); x.quadraticCurveTo(c, d, e, f); x.stroke(); x.strokeStyle = `rgba(255,${120 + 60 * beat | 0},50,${0.55 + 0.4 * beat})`; x.lineWidth = 1.5; x.stroke(); }
  x.fillStyle = 'rgba(255,220,200,0.35)'; x.beginPath(); x.ellipse(-16, -12, 6, 3.4, -0.7, 0, 7); x.fill(); x.restore(); x.restore();
}
const heartBeat = now => { const t = now * 0.001 % 1.15; return Math.exp(-Math.pow((t - 0.12) / 0.07, 2)) + 0.6 * Math.exp(-Math.pow((t - 0.38) / 0.08, 2)); };
const keyThumb = {}, keyPicture = id => { if (id === 'dragon_heart' && !caveParts.c_heart) { requestPacks(['flesh_heart'], true); delete keyThumb[id]; } else if (id === 'dragon_heart' && !keyThumb.own) { keyThumb.own = true; delete keyThumb[id]; } if (!keyThumb[id]) { const c = makeCanvas(144, 144); KEY_ITEMS[id].paint(c.getContext('2d'), 144, 144); keyThumb[id] = c; } return keyThumb[id]; };
function drawKeyLoot(it, now) { // it hangs in the air over where he fell
  const b = heartBeat(now), y = it.y - 74 + Math.sin(now * 0.002) * 6; ctx.save(); ctx.globalCompositeOperation = 'lighter'; const r = 92 + 34 * b, g = ctx.createRadialGradient(it.x, y, 4, it.x, y, r); g.addColorStop(0, `rgba(255,70,40,${0.5 + 0.3 * b})`); g.addColorStop(1, 'rgba(255,30,20,0)'); ctx.fillStyle = g; ctx.fillRect(it.x - r, y - r, r * 2, r * 2); ctx.restore();
  ctx.save(); ctx.translate(it.x - 38, y - 38); paintHeart(ctx, 76, 76, b); ctx.restore(); if (Math.random() < 0.08) particles.push({ kind: 'blood', isBlood: true, x: it.x + (Math.random() - 0.5) * 16, y: y + 34, vx: 0, vy: 20, life: 0.9, maxLife: 0.9, size: 2.4, color: '#7c0d0d', floor: it.y + 3 });
}

// =========================================================================
// BLOOD. Worked out once per passage with `gore` in it, painted into its tiles, the running part drawn live
// =========================================================================
const goreMade = new Map();
function goreOf(P) {
  if (goreMade.has(P)) return goreMade.get(P); let sd = P.gore * 7919; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, G = { runs: [], splats: [], pools: [], drips: [], falls: [] };
  const floors = [P.walk, ...P.isles.map(s => s.line)], roofs = [{ at: x => lineAt(P.ceil, x), a: P.x0 + 60, b: P.mouth - 60 }, ...P.isles.map(s => ({ at: x => lineAt(s.line, x) + s.thick, a: Math.max(P.x0 + 60, s.line[0][0] + 40), b: Math.min(P.mouth - 60, s.line[s.line.length - 1][0] - 40) }))];
  roofs.forEach(R => { for (let x = R.a; x < R.b; x += 70 + rnd() * 190) { const y = R.at(x), room = passageFloor(P, x, y + 60) - y; if (room < 150) continue; G.runs.push({ x, y: y - 16, w: 16 + rnd() * 54, h: Math.min(room * 0.86, 90 + rnd() * rnd() * 460), s: rnd() }); if (rnd() < 0.5) G.drips.push({ x: x + rnd() * 30, y0: y + 26, y1: y + room, t: 1.5 + rnd() * 3, o: rnd() * 9 }); } });
  floors.forEach(L => { const a = Math.max(P.x0 + 90, L[0][0] + 50), b = Math.min(P.mouth - 90, L[L.length - 1][0] - 50); for (let x = a + rnd() * 90; x < b; x += 120 + rnd() * 250) { const w = Math.min(90 + rnd() * rnd() * 380, (b - a) * 0.6, (x - a + 45) * 2, (b - x + 45) * 2); if (w < 60) continue; const y = lineAt(L, x), s = (lineAt(L, x + 20) - lineAt(L, x - 20)) / 40; if (Math.abs((lineAt(L, x + w / 2) - lineAt(L, x - w / 2)) / w - s) > 0.02) continue; G.pools.push({ x, y, w, s, f: rnd() < 0.5, over: rnd() }); }
    for (let x = a; x < b; x += 150 + rnd() * 330) G.splats.push({ x, y: lineAt(L, x) - 50 - rnd() * 230, r: 20 + rnd() * 62, s: rnd(), a: (rnd() - 0.5) * 1.6 }); });
  G.falls = [[4720, 455, 2250], [6720, 465, 2340], [1820, 1300, 2300], [400, 1385, 2300]].map(([x, y0, y1], i) => ({ x, y0, y1: Math.min(y1, passageFloor(P, x, y0 + 60)), w: 20 + i % 2 * 12, o: i * 1.7 })); // blood that never stops running
  goreMade.set(P, G); return G;
}
const goreInk = ['#3a0508', '#560709', '#6e0a0c', '#7f0e0f'];
// On the wall behind you: x the tile's context, near(x, margin) and level(y, height) as in preparePassage()
function goreBack(x, P, near, level) {
  const G = goreOf(P); x.save();
  G.runs.forEach(q => { if (!near(q.x, q.w + 10) || !level(q.y + q.h, q.h + 20)) return; let sd = Math.floor(q.s * 1e6) + 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, n = Math.max(1, Math.round(q.w / 13));
    for (let i = 0; i < n; i++) { const px = q.x + (i / n - 0.5) * q.w + rnd() * 6, w = 4 + rnd() * 9, h = q.h * (0.3 + rnd() * 0.7), g = x.createLinearGradient(0, q.y, 0, q.y + h); g.addColorStop(0, goreInk[(rnd() * 4) | 0]); g.addColorStop(0.75, goreInk[1 + (rnd() * 3) | 0]); g.addColorStop(1, '#8f1212'); x.fillStyle = g; x.globalAlpha = 0.80; x.beginPath(); x.moveTo(px - w, q.y); x.quadraticCurveTo(px - w * 0.35, q.y + h * 0.25, px - w * 0.34, q.y + h - w * 0.6); x.arc(px, q.y + h - w * 0.6, w * 0.46, Math.PI, 0, true); x.quadraticCurveTo(px + w * 0.35, q.y + h * 0.25, px + w, q.y); x.closePath(); x.fill(); } });
  G.splats.forEach(q => { if (!near(q.x, q.r * 3) || !level(q.y + q.r * 2, q.r * 4)) return; let sd = Math.floor(q.s * 1e6) + 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; x.save(); x.translate(q.x, q.y); x.rotate(q.a); x.fillStyle = goreInk[1 + (rnd() * 3) | 0]; x.globalAlpha = 0.62;
    for (let k = 0; k < 7; k++) { const cx = (rnd() - 0.4) * q.r * 0.9, cy = (rnd() - 0.5) * q.r * 0.7, R = q.r * (0.12 + rnd() * 0.26); x.beginPath(); for (let i = 0; i <= 18; i++) { const a = i / 18 * 6.283, r = R * (0.72 + rnd() * 0.5); x[i ? 'lineTo' : 'moveTo'](cx + Math.cos(a) * r * 1.25, cy + Math.sin(a) * r * 0.85); } x.fill(); } for (let i = 0; i < 34; i++) { const a = (rnd() - 0.5) * 1.5 + (rnd() < 0.3 ? 3.1 : 0), d = q.r * (0.5 + rnd() * rnd() * 2.6), s = 0.8 + rnd() * rnd() * q.r * 0.12; x.save(); x.rotate(a); x.beginPath(); x.ellipse(d, 0, s * 2.1, s, 0, 0, 7); x.fill(); x.restore(); }
    x.rotate(-q.a); for (let i = 0; i < 4; i++) x.fillRect((rnd() - 0.5) * q.r, 0, 2 + rnd() * 3, q.r * (0.7 + rnd() * 1.4)); x.restore(); });
  x.restore();
}
// Lying on the stone and running over its edge
function goreFloor(x, P, near, level) {
  const G = goreOf(P), im = spriteParts.blood_puddle; if (!im) return; x.save();
  G.pools.forEach(q => { if (!near(q.x, q.w) || !level(q.y + 120, 260)) return; const h = clamp(q.w * 0.085, 10, 26); x.save(); x.translate(q.x, q.y); x.rotate(Math.atan(q.s)); let sd = Math.floor(q.over * 1e6) + 3; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < q.w / 26; i++) { const px = (rnd() - 0.5) * q.w * 0.72, w = 3 + rnd() * 6, l = 18 + rnd() * 74; x.fillStyle = goreInk[1 + (rnd() * 3) | 0]; x.globalAlpha = 0.86; x.beginPath(); x.moveTo(px - w, 4); x.quadraticCurveTo(px - w * 0.4, 10, px - w * 0.36, l); x.arc(px, l, w * 0.44, Math.PI, 0, true); x.quadraticCurveTo(px + w * 0.4, 10, px + w, 4); x.fill(); }
    x.globalAlpha = 0.95; x.scale(q.f ? -1 : 1, 1); x.drawImage(im, -q.w / 2, -h * 0.55, q.w, h); x.restore(); });
  x.restore();
}
// From renderStoryWorld(), behind everybody: doors, the seal, running blood
function drawCrimson(now) {
  const gates = activeRegion.gateways, P = activeRegion.passage; if (!arenaLayers.caveReady || (!gates && !activeRegion.crimson)) return; const deep = activeRegion.passages ? passageShow : 1; if (deep <= 0) return; ctx.save(); ctx.globalAlpha = deep;
  (gates || []).forEach(g => { if (activeRegion.grave && !gatewayOpen(g)) doorSwing.set(g, 0); /* js/ledge-scene.js draws it shut */ else drawGateway(g, now); }); if (activeRegion.seal) drawSeal(activeRegion.seal, now);
  if (P && P.gore) { const G = goreOf(P), t = now * 0.001; AUDIO.loadWyrm(); if (blazes.length + coldBlazes.length < BLAZES()) readyBlazes();
    G.falls.forEach(f => { if (f.x < cameraX - 80 || f.x > cameraX + viewW + 80 || f.y1 < cameraY || f.y0 > cameraY + VIRTUAL_H) return; const strip = stamp('bloodfall', 32, 256, (x, w, h) => { let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; x.fillStyle = 'rgba(92,7,9,0.92)'; x.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const l = 30 + rnd() * 110, y = rnd() * h; x.fillStyle = rnd() < 0.45 ? 'rgba(196,34,30,0.5)' : 'rgba(40,2,5,0.55)'; const px = rnd() * w, pw = 1 + rnd() * 3; x.fillRect(px, y, pw, l); if (y + l > h) x.fillRect(px, y - h, pw, l); } x.globalCompositeOperation = 'destination-in'; const g = x.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.25, '#000'); g.addColorStop(0.75, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
      const len = f.y1 - f.y0 + 8, off = (t * 420 + f.o * 90) % 256; ctx.save(); ctx.beginPath(); ctx.rect(f.x - f.w, f.y0 - 14, f.w * 2, len + 10); ctx.clip(); for (let y = f.y0 - 14 - 256 + off; y < f.y1; y += 256) ctx.drawImage(strip, f.x - f.w / 2 + Math.sin(t * 2 + f.o) * 1.5, y, f.w, 256.5); ctx.restore();
      const im = spriteParts.blood_puddle; if (im) ctx.drawImage(im, f.x - 115, f.y1 - 11, 230, 21); if (Math.random() < 0.6) particles.push({ kind: 'blood', isBlood: false, x: f.x + (Math.random() - 0.5) * f.w, y: f.y1 - 4, vx: (Math.random() - 0.5) * 210, vy: -70 - Math.random() * 150, life: 0.45, maxLife: 0.5, size: 1.2 + Math.random() * 2.2, color: '#8f1212', floor: 1e9 }); });
    G.drips.forEach(d => { if (d.x < cameraX || d.x > cameraX + viewW || d.y1 < cameraY || d.y0 > cameraY + VIRTUAL_H) return; const fall = Math.sqrt((d.y1 - d.y0) / 520), p = (t + d.o) % (d.t + fall), q = p - d.t, r = q < 0 ? 1 + 2.4 * clamp(p / d.t, 0, 1) : 3, y = q < 0 ? d.y0 : d.y0 + 520 * q * q; ctx.fillStyle = '#8f1010'; ctx.beginPath(); ctx.ellipse(d.x, y, r * 0.75, q < 0 ? r : r * 1.9, 0, 0, 7); ctx.fill(); if (p < 0.16 && d.o) { ctx.globalAlpha = deep * (1 - p / 0.16); ctx.strokeStyle = '#a81818'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.ellipse(d.x, d.y1, 4 + p * 90, 1 + p * 14, 0, 0, 7); ctx.stroke(); ctx.globalAlpha = deep; } });
  }
  ctx.restore();
}
// Red mist over the picture, after the darkness (user's rule: red mist in here instead of the cave's)
function drawCrimsonMist(now) {
  const P = activeRegion.passage; if (!activeRegion.crimson || !P || passageShow <= 0) return; const t = now * 0.001, n = mobileLowFx() ? 5 : mobileGfx ? 8 : 13; ctx.save();
  for (let i = 0; i < n; i++) { const w = 820 + (i % 4) * 190, span = viewW + w, x = cameraX - w + (((i * 397 - cameraX * (0.75 + i % 3 * 0.12) + t * (i % 2 ? 24 : -17)) % span) + span) % span, y = cameraY + 190 + (i * 173 % 620) + Math.sin(t * 0.35 + i * 1.7) * 26; ctx.globalAlpha = (0.105 + 0.035 * Math.sin(t * 0.6 + i)) * passageShow; ctx.drawImage(mistSprite(i), x, y, w, w * 0.40); }
  ctx.globalAlpha = passageShow; ctx.fillStyle = 'rgba(120,8,12,0.05)'; ctx.fillRect(cameraX - 40, cameraY - 40, viewW + 80, VIRTUAL_H + 80); ctx.restore();
}
