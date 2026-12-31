'use strict';

// CREATURES: enemies drawn as whole pictures, frame by frame, instead of on the skeletal rig (skeletons and knights use the rig).
//
// Place one in a region's `enemies` list with a `kind`:
//   { id: 'bat_rim1', kind: 'bat', x, y, minX, maxX }                 // y: the ground below it. alt: how high it hovers (optional)
//   { id: 'spider_rim', kind: 'spider', x, y, minX, maxX, hp: 210 }   // hp is optional for both
//
// ADDING A NEW CREATURE from an art sheet (rows of poses, all facing right, see-through background):
//   1. Save the sheet as a lossless WebP at full size: creatures/<kind>.webp
//   2. Add it to CREATURES. A frame is [x, y, w, h, ax, ay] in sheet pixels: a tight box around the pose, then the point that stays
//      still while it animates. That point is the middle of the body for a flier, and the ground under the body for everything else
//      (list a flier's grounded frames in `grounded`). Leave the sheet's labels and divider lines outside the boxes.
//      One big image per pose set is sharper than one sheet of everything: give `sheets: { idle: file, ... }` instead of `sheet`.
//      A 7th number in a frame is how big the creature was drawn there compared with the others (1.04 = 4% too big); it is evened out.
//      `cutTo: 0.66` makes the ready-cut pack smaller than the art when the art is far bigger than it ever appears on screen.
//   3. Run `python3 tools/cut-sprites.py creatures`: it cuts the frames into creatures/parts/ and adds the pack to data/sprite-packs.json
//   4. Give it a brain in CREATURE_AI, then place it in a region.
//
// A creature is an ordinary entry in roomEnemies, so swords, skills, falling rocks, gates and bonfires all work on it.
// `y` is always its feet; a flier's are the point LIFT below its body, so everything that aims at a chest still does.
const CREATURE_LIFT = 95;
const CREATURES = {
  bat: {
    name: 'Skeleton Bat', sheet: 'creatures/bat.webp', scale: 0.74, hp: 50, flies: true, barY: 178, alt: 150,
    frames: {
      idle: [[458, 41, 385, 163, 655, 140], [922, 39, 385, 164, 1118, 139], [1395, 37, 369, 165, 1580, 138], [1852, 38, 369, 164, 2037, 139]],
      fly: [[458, 234, 394, 138, 660, 332], [934, 246, 385, 122, 1122, 328], [1384, 235, 389, 135, 1594, 330], [1848, 230, 376, 146, 2048, 336]],
      dive: [[482, 394, 336, 183, 656, 516], [958, 418, 318, 149, 1118, 512], [1398, 392, 348, 189, 1581, 514], [1856, 395, 338, 175, 2040, 515]],
      spit: [[459, 591, 383, 162, 656, 689], [927, 591, 380, 162, 1123, 690], [1386, 590, 378, 175, 1583, 689], [1841, 592, 385, 163, 2037, 692]],
      claw: [[459, 767, 387, 163, 655, 866], [924, 767, 370, 175, 1120, 866], [1387, 768, 367, 177, 1583, 867], [1840, 773, 388, 163, 2037, 872]],
      slam: [[483, 936, 291, 184, 655, 1080], [939, 970, 333, 146, 1125, 1045], [1391, 956, 356, 181, 1590, 1125], [1852, 952, 356, 171, 2043, 1062]],
      hurt: [[469, 1126, 371, 192, 655, 1215], [943, 1148, 353, 167, 1113, 1217]],
      death: [[491, 1322, 337, 161, 657, 1416], [941, 1322, 356, 172, 1120, 1400], [1400, 1318, 351, 171, 1575, 1477], [1848, 1380, 370, 108, 2040, 1482]],
      splash: [[1640, 700, 124, 65, 1707, 757]] // acid landing, cut from the spit pose; shared by every acid shot
    },
    grounded: ['slam_2', 'death_2', 'death_3'],
    boxes: [[-26, -84, 30, -100, 34]] // where swords bite: capsules [x1, y1, x2, y2, radius] around the feet, facing right
  },
  spider: {
    name: 'Spider Abomination', scale: 0.32, hp: 210, barY: 224, girth: 46, cutTo: 0.66,
    slip: { style: 'dart', tell: 0.20, go: 0.36, settle: 0.22, reach: 235, past: 62, far: 480, rest: 6, whim: 0.35, react: 5 }, // see SLIPPING PAST YOU below
    sheets: { idle: 'creatures/spider/idle.webp', walk: 'creatures/spider/walk.webp', spit: 'creatures/spider/spit.webp', stab: 'creatures/spider/stab.webp', slam: 'creatures/spider/slam.webp', hurt: 'creatures/spider/hurt.webp', death: 'creatures/spider/death.webp', glob: 'creatures/spider/acid.webp' },
    frames: {
      idle: [[147, 93, 1074, 614, 674, 679, 1], [1351, 76, 1080, 629, 1882, 676, 1.011], [146, 762, 1081, 649, 678, 1381, 1.012], [1353, 810, 1085, 599, 1886, 1379, 1.003]],
      walk: [[173, 66, 1087, 645, 677, 679, 1.018], [1448, 71, 1088, 638, 1965, 679, 1.018], [2724, 76, 1088, 633, 3253, 679, 1.018], [4001, 71, 1087, 638, 4541, 679, 1.018], [125, 811, 1087, 645, 677, 1424, 1.018], [1398, 816, 1091, 640, 1965, 1424, 1.018], [2674, 821, 1111, 635, 3253, 1424, 1.018], [3993, 816, 1102, 640, 4541, 1424, 1.018]],
      spit: [[117, 62, 1115, 653, 666, 685, 1.046], [1345, 62, 1116, 653, 1894, 685, 1.045], [117, 762, 1114, 653, 665, 1385, 1.044], [1345, 762, 1114, 653, 1891, 1385, 1.043]],
      stab: [[167, 102, 1063, 608, 675, 681, 0.97], [1324, 102, 1211, 633, 1835, 681, 0.971], [166, 777, 1008, 619, 686, 1367, 0.99], [1341, 777, 1054, 619, 1860, 1367, 0.987]],
      slam: [[157, 59, 1127, 665, 697, 694, 0.975], [1350, 119, 1087, 607, 1870, 696, 0.992], [101, 863, 1145, 586, 668, 1410, 1.016], [1377, 763, 1097, 643, 1914, 1376, 1.031]],
      hurt: [[154, 94, 1092, 620, 674, 684, 0.99], [1331, 110, 1146, 625, 1905, 686, 0.989], [129, 785, 1092, 664, 670, 1375, 0.998], [1358, 762, 1087, 638, 1893, 1370, 1.018]],
      death: [[167, 92, 1033, 611, 679, 675, 0.973], [1320, 204, 1189, 517, 1911, 689, 0.977], [113, 789, 1113, 627, 655, 1387, 0.974], [1318, 988, 1185, 415, 1911, 1340, 0.975]],
      glob: [[0, 0, 94, 89, 47, 44]] // the flying acid
    },
    boxes: [[-88, -138, 0, -138, 58], [62, -104, 76, -96, 38]]
  },
  // The dragon is not drawn frame by frame: these are its loose bones and fire, put together and moved by js/dragon.js
  dragon: {
    name: 'The Hollow Wyrm', parts: true, cutTo: 0.7, cutBy: { neck: 0.34, jet: 0.6, blaze: 0.6, orb: 0.5, wave: 0.6 },
    sheets: { torso: 'creatures/dragon/torso.webp', skull: 'creatures/dragon/head.webp', jaw: 'creatures/dragon/head.webp', neck: 'creatures/dragon/head.webp', upper: 'creatures/dragon/arm.webp', fore: 'creatures/dragon/arm.webp', palm: 'creatures/dragon/arm.webp', claw: 'creatures/dragon/arm.webp',
      corpse: 'creatures/dragon/death.webp', jet: 'creatures/dragon/effects.webp', blaze: 'creatures/dragon/effects.webp', orb: 'creatures/dragon/effects.webp', wave: 'creatures/dragon/effects.webp' },
    frames: {
      torso: [[108, 68, 1430, 1150, 0, 0]], skull: [[76, 292, 890, 790, 0, 0]], jaw: [[1087, 719, 665, 360, 0, 0]], neck: [[1890, 310, 684, 806, 0, 0]],
      upper: [[131, 413, 486, 516, 0, 0]], fore: [[618, 656, 526, 496, 0, 0]], palm: [[1300, 970, 580, 226, 0, 0]], claw: [[2140, 580, 438, 340, 0, 0]],
      corpse: [[107, 76, 2437, 1342, 0, 0]], jet: [[117, 72, 1116, 628, 0, 0]], blaze: [[1381, 97, 1080, 550, 0, 0]], orb: [[328, 768, 628, 612, 0, 0]], wave: [[1261, 895, 1225, 456, 0, 0]]
    }
  }
};

// Attacks: `play` is [frame, seconds] in order. A `hit` is live from t0 to t1 seconds, once per swing, inside box [x0, y0, x1, y1]
// (feet at 0,0, facing right). `push` is how hard it throws the player back (px/s; about v / 7 px of slide, half that on a shield). `spit` fires a shot at that time.
const CREATURE_MOVES = {
  bat: {
    claw: { play: [['claw_0', 0.34], ['claw_1', 0.10], ['claw_2', 0.12], ['claw_3', 0.30]], hit: { t0: 0.34, t1: 0.54, box: [10, -170, 150, -15], dmg: 12 }, rest: 1.3 },
    dive: { play: [['dive_0', 0.42], ['dive_1', 0.20], ['dive_2', 0.36], ['dive_3', 0.26]], hit: { t0: 0.50, t1: 1.00, box: [-46, -140, 80, -45], dmg: 15 }, rest: 1.7 },
    spit: { play: [['spit_0', 0.46], ['spit_1', 0.26], ['spit_3', 0.28]], spit: { at: 0.48, x: 48, y: -84, dmg: 11 }, rest: 2.0 },
    slam: { play: [['slam_0', 0.50], ['slam_1', 9]], hit: { t0: 0.55, t1: 9, box: [-50, -130, 60, -10], dmg: 20, heavy: true }, rest: 2.2 },
    slammed: { play: [['slam_2', 0.80], ['slam_3', 0.30]], hit: { t0: 0, t1: 0.10, box: [-105, -70, 125, 8], dmg: 20, heavy: true }, rest: 2.0 } // sits on the ground: the opening to punish it
  },
  spider: {
    stab: { play: [['stab_0', 0.44], ['stab_1', 0.13], ['stab_2', 0.16], ['stab_3', 0.34]], hit: { t0: 0.44, t1: 0.58, box: [60, -120, 232, -36], dmg: 18, push: 640 }, rest: 1.1 },
    slam: { play: [['slam_0', 0.66], ['slam_1', 0.07], ['slam_2', 0.34], ['slam_3', 0.49]], hit: { t0: 0.72, t1: 0.90, box: [-165, -95, 185, 8], dmg: 30, heavy: true, push: 1050 }, rest: 1.6 },
    spit: { play: [['spit_0', 0.42], ['spit_1', 0.30], ['spit_2', 0.24], ['spit_3', 0.34]], spit: { at: 0.76, x: 96, y: -78, dmg: 14 }, rest: 1.8 }
  }
};

// ---- Art -------------------------------------------------------------------------------------------------
const creaturePacks = kind => CREATURES[kind] ? CREATURES[kind].packs || (kind === 'dragon' ? [kind] : ['bat', 'spider', kind]).filter((k, i, a) => a.indexOf(k) === i).map(k => 'creature_' + k) : []; // acid art is shared between the two
const creatureFrameNames = kind => Object.entries(CREATURES[kind].frames).flatMap(([anim, list]) => list.map((_, i) => `${kind}_${anim}_${i}`));
const creatureSheet = (def, anim) => (def.sheets && def.sheets[anim]) || def.sheet;
// Only when the ready-cut packs cannot be read (game opened straight from disk): cut the original sheets here instead
function loadCreatureSheets(fresh = false) {
  Object.entries(CREATURES).forEach(([kind, def]) => {
    const files = {}; Object.keys(def.frames).forEach(anim => { const f = creatureSheet(def, anim); (files[f] = files[f] || []).push(anim); });
    Object.entries(files).forEach(([file, anims]) => {
      const img = new Image();
      img.onload = () => anims.forEach(anim => def.frames[anim].forEach(([x, y, w, h], i) => { const c = makeCanvas(w, h); c.getContext('2d').drawImage(img, x, y, w, h, 0, 0, w, h); spriteParts[`${kind}_${anim}_${i}`] = c; }));
      img.src = assetUrl(file, fresh);
    });
  });
}

// ---- Building and drawing ----------------------------------------------------------------------------------
function buildCreature(spec, floorY) {
  const def = CREATURES[spec.kind], ground = typeof spec.y === 'number' ? spec.y : floorY, alt = def.flies ? spec.alt || def.alt : 0, hp = spec.hp || def.hp;
  return {
    id: spec.id, kind: spec.kind, x: spec.x, y: ground - alt, baseY: ground, homeX: spec.x, homeY: ground, alt, vx: 0, vy: 0, facing: -1, onGround: true,
    minX: typeof spec.minX === 'number' ? spec.minX : spec.x - 260, maxX: typeof spec.maxX === 'number' ? spec.maxX : spec.x + 260,
    hp, maxHp: hp, state: 'idle', stateTime: 0, clock: (spec.x * 0.0137) % 5, aiTimer: 0.5 + (spec.x % 7) * 0.12, awake: false, girth: (def.girth || 0) * (spec.size || 1), size: spec.size || 1, power: spec.power || 1, deep: Boolean(spec.deep), title: spec.title || '', def: spec, floorY: ground, landed: false,
    hitApplied: false, vineTimer: 0, chillTimer: 0, exploded: false, gear: null, buffs: { redLightning: 0, fire: 0, invisible: 0 }
  };
}
const creatureMove = e => CREATURE_MOVES[e.kind][e.state];
function creatureFrame(e) {
  const own = CREATURES[e.kind].pose && CREATURES[e.kind].pose(e); if (own) return own;
  const loop = (anim, order, fps) => `${anim}_${order[Math.floor(e.clock * fps) % order.length]}`, t = e.stateTime, m = creatureMove(e);
  if (e.state === 'death') {
    if (CREATURES[e.kind].flies) return e.landed ? (t < 0.16 ? 'death_2' : 'death_3') : (t < 0.16 ? 'death_0' : 'death_1');
    return t < 0.16 ? 'death_0' : t < 0.36 ? 'death_2' : t < 0.54 ? 'death_1' : 'death_3'; // buckles, bursts, drops, lies in a heap
  }
  if (e.state === 'hurt_light' || e.state === 'hurt_heavy') { const n = CREATURES[e.kind].frames.hurt.length, u = t / hurtTime(e); if (e.parried) return 'hurt_' + (t < 0.12 ? 0 : t > hurtTime(e) - 0.2 ? n - 1 : 1); return 'hurt_' + (n > 2 ? Math.min(n - 1, Math.floor(u * n)) : u < 0.6 ? 0 : 1); }
  if (m) { let left = t; for (const [f, d] of m.play) { if (left < d) return f; left -= d; } return m.play[m.play.length - 1][0]; }
  if (e.state === 'walk' || e.state === 'run') return 'walk_' + Math.floor((e.gait || 0) * 8) % 8; // turned by the ground it covers, so the feet do not slide
  if (e.state === 'slip') { // legs racing on the way through, its resting pose before and after
    const s = slipPhase(e), legs = CREATURES[e.kind].frames.walk; return s.moving && legs ? 'walk_' + Math.floor(t * 30) % legs.length : 'idle_0';
  }
  if (e.state === 'fly') return loop('fly', [0, 1, 2, 3], 11);
  return CREATURES[e.kind].flies ? loop('idle', [0, 1, 2, 3], 7) : loop('idle', [3, 0, 1, 2, 2, 1, 0, 3], 5);
}
const creaturePose = e => ({ hipX: 0, puddleScale: 0, deadLevel: e.state === 'death' && (e.landed || !CREATURES[e.kind].flies) ? clamp(e.stateTime / 0.5, 0, 1) : 0 });
// Called by drawFigure(), so creatures get the same light, rim and shadows as everybody else
function drawCreature(e) {
  if (CREATURES[e.kind].draw) { CREATURES[e.kind].draw(e); return; } // draws itself (js/crimson.js)
  const def = CREATURES[e.kind], name = creatureFrame(e), cut = name.lastIndexOf('_'), f = def.frames[name.slice(0, cut)][name.slice(cut + 1)], img = spriteParts[`${e.kind}_${name}`];
  if (!img) return;
  const airborne = def.flies && !def.grounded.includes(name), s = def.scale, struck = hitShake(e);
  ctx.save(); ctx.translate(e.x + struck, e.y - (airborne ? CREATURE_LIFT : -3));
  if (airborne) ctx.rotate((e.tilt || 0) * e.facing);
  else if (e.state !== 'death' || def.liesDown) { // wide bodies lie along a slope, easing onto and off it as the front and back feet get there
    const g = groundUnder(e.x, e.y - 20), r = 80 * e.size, a = groundUnder(e.x - r, e.y - 60), b = groundUnder(e.x + r, e.y - 60);
    if (a && b && Math.abs(b.y - a.y) < r) ctx.rotate(Math.atan((b.y - a.y) / (2 * r)) * 0.9); else if (g) ctx.rotate(Math.atan(g.slope) * 0.9);
  }
  if (e.state === 'slip') { const q = slipPhase(e).low; ctx.scale(1 + 0.07 * q, 1 - 0.3 * q); } // flat to the ground: the warning, and how it gets under your blade
  const F = def.form && def.form(e); if (F) { const y = airborne ? 0 : -(def.low || 90); ctx.translate((F.x || 0) * e.facing, -(F.y || 0)); if (F.r) { ctx.translate(0, y); ctx.rotate(F.r * e.facing); ctx.translate(0, -y); } ctx.scale(F.sx || 1, F.sy || 1); } // js/beasts.js
  const k = s / (f[6] || 1); ctx.scale(e.facing * k, k); ctx.drawImage(img, f[0] - f[4], f[1] - f[5], f[2], f[3]); // the pack may hold it smaller
  ctx.restore();
}
const creatureBoxes = e => CREATURES[e.kind].hurtAt ? CREATURES[e.kind].hurtAt(e) : CREATURES[e.kind].boxes.map(([x1, y1, x2, y2, r]) => ({ a: [e.x + e.facing * x1 * e.size, e.y + y1 * e.size], b: [e.x + e.facing * x2 * e.size, e.y + y2 * e.size], r: r * e.size }));

// ---- Taking hits ---------------------------------------------------------------------------------------------
const hurtTime = e => (e.stagger || 0) > 0 ? e.stagger : e.state === 'hurt_heavy' ? 0.42 : 0.28;
const ichor = (e, n) => { for (let i = 0; i < n; i++) particles.push({ kind: 'spark', x: e.x + (Math.random() - 0.5) * 40, y: e.y - 95 + (Math.random() - 0.5) * 40, vx: (Math.random() - 0.5) * 420, vy: -60 - Math.random() * 260, life: 0.3 + Math.random() * 0.3, maxLife: 0.6, size: 1.5 + Math.random() * 2.5, color: Math.random() < 0.5 ? '#7fc241' : '#4f8f2a', floor: 1e9 }); };
// Bats reel from anything. The spider shrugs off light cuts while it is attacking, and cannot be held in a flinch for ever.
function creatureHurt(e, heavy) {
  e.awake = true; if (CREATURES[e.kind].hurt) { CREATURES[e.kind].hurt(e, heavy); return; }
  if (e.kind === 'spider' && !heavy && (creatureMove(e) || e.clock < (e.steadyUntil || 0))) { e.vx *= 0.25; return; }
  if (isStunned(e)) { e.vx *= 0.25; return; } // parried: stays open to every blow
  e.stagger = 0; startAction(e, heavy ? 'hurt_heavy' : 'hurt_light');
  if (e.kind === 'spider') { e.vx *= 0.45; e.steadyUntil = e.clock + 1.5; }
}
// ---- Blown to pieces: what a heavy or skill kill does to bats and blood whelps (the user asked for it), as it does to skeletons ----
// One picture of the creature cut into its limbs, once per kind. `pieces`: outlines in shares of the picture. `at`: its middle, `k`: world px per art px
const CREATURE_CHUNKS = {
  redwhelp: { pic: 'rwh_13', k: 236 / 400, at: [0.52, 0.52], pieces: [
    [0.44, 0.10, 0.78, 0.10, 0.78, 0.29, 0.66, 0.31, 0.52, 0.29, 0.44, 0.26], [0.51, 0.29, 0.66, 0.31, 0.74, 0.40, 0.73, 0.53, 0.56, 0.55, 0.53, 0.42], // head, neck and chest
    [0, 0.20, 0.21, 0.20, 0.24, 0.40, 0.21, 0.66, 0, 0.66], [0.21, 0.20, 0.46, 0.20, 0.44, 0.40, 0.55, 0.40, 0.53, 0.53, 0.46, 0.58, 0.21, 0.66, 0.24, 0.40], [0.72, 0.20, 1, 0.20, 1, 0.46, 0.74, 0.47, 0.70, 0.38], // wings
    [0.58, 0.54, 0.73, 0.53, 0.74, 0.46, 0.96, 0.44, 0.96, 0.66, 0.70, 0.64], [0.46, 0.56, 0.58, 0.54, 0.70, 0.64, 0.73, 0.68, 0.61, 0.72, 0.50, 0.71], // forelegs, belly
    [0.49, 0.70, 0.61, 0.70, 0.62, 0.80, 0.72, 0.93, 0.50, 0.93, 0.53, 0.78], [0.61, 0.71, 0.73, 0.66, 0.81, 0.83, 0.62, 0.81], // hind legs
    [0.28, 0.66, 0.47, 0.56, 0.51, 0.71, 0.51, 0.84, 0.30, 0.84], [0.08, 0.62, 0.28, 0.66, 0.30, 0.84, 0.18, 0.82, 0.08, 0.74]] }, // tail
  bat: { pic: 'bat_fly_0', k: 0.74, at: [0.52, 0.66], pieces: [
    [0.55, 0.24, 0.70, 0.24, 0.73, 0.55, 0.73, 0.93, 0.62, 0.93, 0.56, 0.66], [0.43, 0.42, 0.55, 0.38, 0.56, 0.66, 0.62, 0.93, 0.43, 0.93], // skull, ribs
    [0, 0, 0.20, 0, 0.21, 0.62, 0, 0.62], [0.20, 0, 0.37, 0, 0.36, 0.62, 0.21, 0.66], [0.37, 0, 0.55, 0, 0.55, 0.38, 0.43, 0.62, 0.36, 0.60], [0.70, 0.06, 0.84, 0.06, 0.86, 0.60, 0.73, 0.55, 0.69, 0.36], [0.84, 0.06, 1, 0.06, 1, 0.60, 0.86, 0.60], // wings
    [0.20, 0.66, 0.38, 0.64, 0.38, 0.80, 0.20, 0.84], [0.28, 0.80, 0.38, 0.62, 0.48, 0.70, 0.48, 1, 0.28, 1]] } // tail, legs
};
const chunkArt = {};
function chunksOf(kind) {
  const C = CREATURE_CHUNKS[kind], img = C && spriteParts[C.pic]; if (!img) return null; const had = chunkArt[kind]; if (had && had.img === img) return had.list;
  const W = img.width, H = img.height, list = C.pieces.map(q => {
    const p = []; for (let i = 0; i < q.length; i += 2) p.push([q[i] * W, q[i + 1] * H]); const x0 = Math.floor(Math.min(...p.map(a => a[0]))), y0 = Math.floor(Math.min(...p.map(a => a[1]))), w = Math.ceil(Math.max(...p.map(a => a[0]))) - x0, h = Math.ceil(Math.max(...p.map(a => a[1]))) - y0;
    const c = makeCanvas(w, h), x = c.getContext('2d'); x.translate(-x0, -y0); const edge = []; p.forEach(([a, b], i) => { const [e, f] = p[(i + 1) % p.length], n = Math.max(1, Math.round(Math.hypot(e - a, f - b) / 11)); for (let j = 0; j < n; j++) { const s = j ? Math.sin(i * 5.3 + j * 2.9) * 4.5 : 0, L = Math.hypot(e - a, f - b) || 1; edge.push([lerp(a, e, j / n) - (f - b) / L * s, lerp(b, f, j / n) + (e - a) / L * s]); } }); // torn, not cut
    const trace = () => { x.beginPath(); edge.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); };
    x.save(); trace(); x.clip(); x.drawImage(img, 0, 0); x.restore(); x.globalCompositeOperation = 'source-atop'; x.lineJoin = 'round'; for (const [col, lw] of [['rgba(58,4,6,0.45)', 22], ['rgba(74,5,7,0.70)', 12], ['rgba(96,9,11,0.85)', 4]]) { trace(); x.strokeStyle = col; x.lineWidth = lw; x.stroke(); }
    return { c, x: (x0 + w / 2 - C.at[0] * W) * C.k, y: (y0 + h / 2 - C.at[1] * H) * C.k, w: w * C.k, h: h * C.k };
  });
  chunkArt[kind] = { img, list }; return list;
}
// Everything bigger still falls apart in its own death frames
function burstCreature(e, dir) {
  const list = chunksOf(e.kind), z = e.size || 1;
  if (list) {
    const cy = Math.min(e.y, e.floorY) - (CREATURE_CHUNKS[e.kind].lift || CREATURE_LIFT) * z; e.exploded = true;
    list.forEach(p => { const out = Math.atan2(p.y, p.x * e.facing), v = 90 + Math.random() * 240; gibs.push({ img: p.c, w: p.w * z, h: p.h * z, x: e.x + p.x * e.facing * z, y: cy + p.y * z, vx: dir * (120 + Math.random() * 300) + Math.cos(out) * v, vy: Math.sin(out) * v * 0.6 - 200 - Math.random() * 380, rot: 0, vrot: (Math.random() - 0.5) * 18, scaleX: e.facing, bounces: 0, life: 5.5, maxLife: 5.5, bloodTrail: 0.55 + Math.random() * 0.45 }); });
    AUDIO.playWorld('body_burst', 0.95 + Math.random() * 0.1); spawnBloodBurst(e.x, cy, dir, mobileGfx ? 70 : 120); if (!CREATURES[e.kind].red) ichor(e, 24); hitstop = Math.max(hitstop, 0.11); shake = Math.max(shake, 20); return;
  }
  AUDIO.playWorld('body_burst', 0.95 + Math.random() * 0.1); spawnBloodBurst(e.x, Math.min(e.y, e.floorY) - 80, dir, 60); if (!CREATURES[e.kind].red) ichor(e, 40);
  hitstop = Math.max(hitstop, 0.15); shake = Math.max(shake, 16);
}

// ---- Hitting the player ----------------------------------------------------------------------------------------
function touchesPlayer(x0, y0, x1, y1) {
  return hurtboxes(player).some(h => Math.min(h.a[0], h.b[0]) - h.r * 0.7 < x1 && Math.max(h.a[0], h.b[0]) + h.r * 0.7 > x0 && Math.min(h.a[1], h.b[1]) - h.r * 0.7 < y1 && Math.max(h.a[1], h.b[1]) + h.r * 0.7 > y0);
}
// `from` is the x the blow comes from. Returns true once the blow is spent, whatever became of it.
function creatureStrikes(e, from, dmg, heavy, shot = false, push = 0, split = foeSplit(e)) { // split: what kind of blow (js/stats.js)
  if (player.state === 'death' || player.invuln > 0 || invading() || (e && apart(e, player))) return false; // nothing in the caves touches an invader, or goes through the wall of a house
  const dir = player.x >= from ? 1 : -1, facingIt = player.facing === -dir, c = { x: player.x - dir * 14, y: player.y - 104, dx: dir, dy: -0.15 };
  if (!player.onGround) push *= 0.35; // nothing slows him down in the air
  if (isParrying(player) && facingIt) {
    if (shot) parryFx(player); else parryStun(e, player); // a missile is only knocked away: nobody to stun
  } else if (player.state === 'block' && facingIt) {
    spendGuard(heavy); wardHit(player); player.vx = dir * Math.max(heavy ? 200 : 110, push * 0.5); AUDIO.playAttack('block');
    spawnSparks(player.x + player.facing * 40, player.y - 112, player.facing, -0.5, heavy ? 24 : 14); jolt(player, dir, heavy ? 1.1 : 0.7, player.y - 112); rigOf(player).imp.guardV -= heavy ? 520 : 380; if (!spriteParts.guard_3_3) hitBurst(player.x + player.facing * 40, player.y - 112, -player.facing, 0, heavy, true);
    holdHit(heavy ? 0.09 : 0.055); shake = Math.max(shake, heavy ? 8 : 4);
    if (canTopple(e)) { toppleBear(e); tellStun(e); } // a leaping bear goes down even off a shield (user's choice)
  } else {
    player.hp = Math.max(0, player.hp - softened(dmg, false, split)); AUDIO.playHit(heavy ? 'heavy' : 'light1', { dry: shot && !heavy });
    sprayBlood(c, heavy, player.y); hitFx(player, c, heavy); jolt(player, dir, heavy ? 1.5 : 0.95, c.y);
    holdHit(heavy ? 0.13 : 0.07); shake = Math.max(shake, heavy ? 9 : 5); kickCamera(dir * (heavy ? 9 : 4), 0, heavy ? 0.010 : 0.003);
    if (player.hp <= 0) killPlayer(); else { startAction(player, heavy ? 'hurt_heavy' : 'hurt_light'); player.vx = dir * Math.max(heavy ? 240 : 120, push); }
    if (canTopple(e) && visiting()) tellHost({ k: 'mauled', id: e.id }); // only this game knows that his leap struck
  }
  return true;
}

// ---- Acid --------------------------------------------------------------------------------------------------------
const acidShots = [], acidSplashes = []; // arrows of enemies fly here too: `arrow` is the bow (js/mob-arms.js)
function clearCreatureShots() { acidShots.length = acidSplashes.length = arrowsDown.length = 0; }
// A giant spits three at once: one at you, one short, one long
function spitAcid(e, s) { (e.size > 1.4 ? [0, -210, 210] : [0]).forEach(off => throwAcid(e, s, off)); }
function throwAcid(e, s, off) {
  const x = e.x + e.facing * s.x * e.size, y = e.y + s.y * e.size, tx = quarry.x + off + clamp(quarry.vx, -160, 160) * 0.25, ty = quarry.y - 85, dist = Math.hypot(tx - x, ty - y), fly = clamp(dist / 560, 0.35, 1.0), G = 520;
  const vx = clamp((tx - x) / fly, -700, 700); if (vx * e.facing < 60 && !CREATURES[e.kind].flies) return;
  const shot = { x, y, vx, vy: clamp((ty - y) / fly - G * fly * 0.5, -420, 620), g: G, life: 2.4, hide: s.hide || 0, dmg: Math.round(s.dmg * e.power), by: e.id };
  acidShots.push(shot); tellAll({ k: 'acid', a: shot });
  if (!off) AUDIO.playWorld('spit', CREATURES[e.kind].flies ? 1.25 : e.size > 1.4 ? 0.85 : 1);
}
function acidLands(x, y, onFloor) {
  if (near(x)) AUDIO.playWorld('acid_splash', 0.92 + Math.random() * 0.16);
  if (onFloor) acidSplashes.push({ x, y, t: 0 });
  for (let i = 0; i < 14; i++) particles.push({ kind: 'spark', x, y: y - 4, vx: (Math.random() - 0.5) * 420, vy: -80 - Math.random() * 300, life: 0.3 + Math.random() * 0.3, maxLife: 0.6, size: 1.5 + Math.random() * 3, color: Math.random() < 0.5 ? '#a6e22e' : '#5fa81c', floor: 1e9 });
}
function updateAcid(dt) {
  for (let i = acidShots.length - 1; i >= 0; i--) {
    const a = acidShots[i], y0 = a.y; a.life -= dt; a.hide -= dt; a.vy += a.g * dt; a.x += a.vx * dt; a.y += a.vy * dt;
    const g = groundUnder(a.x, y0 - 12), floor = g && a.vy > 0 && a.y >= g.y - 6 && y0 <= g.y + 14;
    let spent = false; eachHero(() => { if (!spent && touchesPlayer(a.x - 20, a.y - 18, a.x + 20, a.y + 18) && creatureStrikes(null, a.x - a.vx * 0.2, a.dmg, false, true, 0, a.arrow ? [0, 1, 0] : null)) spent = true; });
    if (a.arrow && (spent || inRock(a.x, a.y) || floor || (activeRegion.walls || []).some(w => w.h > 120 && a.x > w.x1 && a.x < w.x2 && a.y > w.y - w.h && a.y < w.y))) { arrowLands(a, floor && !spent ? g.y : null); acidShots.splice(i, 1); }
    else if (spent || inColumn(a.x, a.y) || inBarrier(a.x, a.y)) { acidLands(a.x, a.y, false); acidShots.splice(i, 1); }
    else if (floor) { acidLands(a.x, g.y, true); acidShots.splice(i, 1); }
    else if (a.life <= 0 || a.y > Math.max(activeRegion.height, activeRegion.passage ? activeRegion.passage.height : 0) + 80) acidShots.splice(i, 1);
  }
  for (let i = acidSplashes.length - 1; i >= 0; i--) if ((acidSplashes[i].t += dt) > 0.55) acidSplashes.splice(i, 1);
}
function drawAcid() {
  const glob = spriteParts.spider_glob_0, splash = spriteParts.bat_splash_0;
  acidShots.forEach(a => {
    if (a.hide > 0 || a.arrow || !glob) return; const w = 58, h = w * glob.height / glob.width;
    ctx.save(); ctx.translate(a.x, a.y); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; const r = 56, q = ctx.createRadialGradient(0, 0, 0, 0, 0, r); q.addColorStop(0, 'rgba(120,220,40,0.55)'); q.addColorStop(1, 'rgba(120,220,40,0)'); ctx.fillStyle = q; ctx.fillRect(-r, -r, r * 2, r * 2);
    ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.rotate(Math.atan2(a.vy, a.vx)); ctx.drawImage(glob, -w * 0.62, -h * 0.5, w, h); ctx.restore();
  });
  acidSplashes.forEach(a => {
    if (!splash) return; const w = 118 * (0.7 + 0.3 * easeOutCubic(a.t / 0.12)), h = w * splash.height / splash.width;
    ctx.save(); ctx.globalAlpha = clamp((0.55 - a.t) / 0.3, 0, 1); ctx.drawImage(splash, a.x - w * 0.5, a.y - h * 0.86, w, h); ctx.restore();
  });
}

// In the brains below `quarry` is whoever this one is after: you, or in co-op the nearer of you two (aimAt() in js/net-world.js).
// Hits are different: every game decides only what hits its own player, so those always ask about `player`.
// ---- Brains --------------------------------------------------------------------------------------------------------
// In a crowd only two creatures commit to an attack at once; the rest circle and wait their turn
const creaturesBusy = () => roomEnemies.reduce((n, e) => n + (e.kind && e.hp > 0 && creatureMove(e) ? 1 : 0), 0);
const beginMove = (e, state) => { startAction(e, state); e.spat = false; e.facing = quarry.x >= e.x ? 1 : -1; };
// Shared by every attack: the blow, the shot, and going back to idle at the end. Returns seconds since it began.
function moveHits(e, m) {
  const t = e.stateTime;
  if (m.hit && !e.hitApplied && t >= m.hit.t0 && t <= m.hit.t1) {
    const [x0, y0, x1, y1] = m.hit.box.map(v => v * e.size), a = e.x + e.facing * x0, b = e.x + e.facing * x1;
    if (touchesPlayer(Math.min(a, b), e.y + y0, Math.max(a, b), e.y + y1) && creatureStrikes(e, e.x, Math.round(m.hit.dmg * e.power), Boolean(m.hit.heavy), false, (m.hit.push || 0) * (e.size > 1 ? 1.2 : 1))) e.hitApplied = true;
  }
  if (m.also) m.also(e); // fire, waves along the ground (js/crimson.js)
}
function runMove(e, m) {
  const t = e.stateTime; swingAtHeroes(e, () => { if (creatureMove(e) === m) moveHits(e, m); });
  if (creatureMove(e) !== m) return t; // parried
  if (m.spit && !e.spat && t >= m.spit.at) { e.spat = true; spitAcid(e, m.spit); }
  if (t >= m.play.reduce((s, f) => s + f[1], 0)) { e.state = 'idle'; e.stateTime = 0; e.aiTimer = m.rest * (0.8 + Math.random() * 0.5); }
  return t;
}
// The spider's slam reaching the floor: the hit itself is in its move, this is what you see and hear
function spiderBoom(e, floor) { e.boomed = true; AUDIO.playAttack('quake_slam_land'); groundStrike(e.x + e.facing * 95 * e.size, floor, e.facing, 1.6 * Math.min(e.size, 1.35)); ichor({ x: e.x + e.facing * 60, y: floor + 80 }, 22); acidLands(e.x + e.facing * 95 * e.size, floor, false); }
const batBoom = (e, floor) => { AUDIO.playAttack('quake_slam_land'); groundStrike(e.x + e.facing * 40, floor, e.facing, 1.25); };
const SPIDER_STRIDE = 57; // ground covered by one turn of the walk frames (tools/spider-gait.py)
const CREATURE_AI = {
  bat(e, dt) {
    const g = groundUnder(e.x, e.homeY - 130), floor = g ? g.y : null; e.floorY = floor ?? 1e9;
    if (e.hp <= 0) { // out of the air, then in pieces on the ground
      if (e.landed) { e.vx = 0; return; }
      e.vx *= Math.pow(0.3, dt); e.vy = Math.min(1100, Math.max(e.vy, -160) + 1380 * dt); e.x = clamp(e.x + e.vx * dt, e.minX, e.maxX); e.y += e.vy * dt; e.tilt = 0;
      if (floor !== null && e.y >= floor) { e.y = floor; e.landed = true; e.stateTime = 0; e.vy = 0; spawnDust(e.x, floor, 1, 6, 1.2); spawnDust(e.x, floor, -1, 6, 1.2); shake = Math.max(shake, 4); }
      return;
    }
    const slow = (e.chillTimer > 0 ? 0.5 : 1) * hobble(e), rooted = e.vineTimer > 0, bob = Math.sin(e.clock * 3.1) * 14, dx = quarry.x - e.x, adx = Math.abs(dx), m = creatureMove(e);
    const top = Math.max((floor ?? e.homeY) - 340, e.deep ? passageRoof(e.x) + 165 : -1e9), low = floor !== null ? floor - 22 : e.homeY + 60;
    const steer = (tx, ty, sp) => { const k = 1 - Math.exp(-4.5 * dt), vx = clamp((tx - e.x) * 2.6, -sp, sp), vy = clamp((ty - e.y) * 3.2, -sp, sp); e.vx = lerp(e.vx, rooted ? 0 : vx * slow, k); e.vy = lerp(e.vy, rooted ? 0 : vy * slow, k); };
    let tilt = 0;
    if (e.state.startsWith('hurt')) {
      e.vx *= Math.pow(0.03, dt); e.vy = lerp(e.vy, 0, 1 - Math.exp(-6 * dt)); if (e.stateTime >= hurtTime(e)) { e.state = 'idle'; e.stateTime = 0; e.stagger = 0; e.aiTimer = Math.max(e.aiTimer, 0.35); }
    } else if (m) {
      const t = runMove(e, m);
      if (e.state === 'dive') {
        if (t < 0.42) { steer(e.x - e.facing * 50, e.y - 36, 130); e.swoop = null; } // draws back: the warning
        else {
          if (!e.swoop) { const x1 = clamp(quarry.x + e.facing * Math.max(150, Math.abs(quarry.x - e.x)), e.minX, e.maxX); e.swoop = { x: e.x, y: e.y, x1, dip: Math.max(0, Math.min(quarry.y + 4, low) - e.y) }; AUDIO.playAttack('sprint_attack'); }
          const w = e.swoop, u = clamp((t - 0.42) / 0.64, 0, 1), nx = lerp(w.x, w.x1, u), ny = w.y + Math.sin(Math.PI * u) * w.dip;
          tilt = clamp((ny - e.y) / Math.max(1, Math.abs(nx - e.x)), -0.7, 0.9) * 0.6; e.vx = (nx - e.x) / Math.max(dt, 0.001); e.vy = (ny - e.y) / Math.max(dt, 0.001);
          if (u >= 1) { e.vx = e.facing * 60; e.vy = -40; }
        }
      } else if (e.state === 'slam') {
        if (t < 0.5) steer(quarry.x, (floor ?? e.homeY) - 290, 330);
        else { e.vx *= Math.pow(0.02, dt); e.vy = 1150; if (floor === null) { e.state = 'idle'; e.vy = 0; } }
      } else if (e.state === 'slammed') { e.vx = 0; e.vy = t < 0.8 ? 0 : -320; }
      else steer(e.state === 'claw' && t < 0.44 ? quarry.x - e.facing * 70 : e.x, e.state === 'claw' ? Math.min(quarry.y - 8, low) : e.y, 260);
    } else {
      const near = quarry.state !== 'death' && quarry.x > e.minX - 260 && quarry.x < e.maxX + 260 && Math.abs(quarry.y - e.y) < 420;
      if (near && adx < 560) e.awake = true; else if (!near || adx > 900) e.awake = false;
      if (!e.awake) { // drifts around its perch
        const tx = e.homeX + Math.sin(e.clock * 0.55) * Math.min(90, (e.maxX - e.minX) * 0.3); steer(tx, e.homeY - e.alt + bob, 80); e.state = 'idle'; if (Math.abs(e.vx) > 14) e.facing = Math.sign(e.vx);
      } else {
        e.facing = dx >= 0 ? 1 : -1; e.aiTimer -= dt * slow;
        const side = e.x < quarry.x ? -1 : 1, spot = 165 + (e.homeX % 5) * 22; // each keeps its own distance, so a flock spreads out
        steer(quarry.x + side * spot, Math.min(quarry.y, low) - 78 - (e.homeX % 3) * 26 + bob, 250); e.state = Math.hypot(e.vx, e.vy) > 70 ? 'fly' : 'idle';
        if (!rooted && e.aiTimer <= 0 && adx < 430 && creaturesBusy() < 2) {
          const r = Math.random(), overGround = floor !== null && Math.abs(floor - quarry.y) < 60;
          beginMove(e, adx < 200 && r < 0.42 ? 'claw' : r < 0.58 && overGround ? 'slam' : r < 0.78 && adx > 130 ? 'spit' : 'dive');
          if (e.state === 'claw') AUDIO.playAttack('light1');
        }
      }
    }
    const v = Math.hypot(e.vx, e.vy); if (v > 1500) { e.vx *= 1500 / v; e.vy *= 1500 / v; } // a long frame never flings it
    e.x = clamp(e.x + e.vx * dt, e.minX, e.maxX); e.y = Math.max(top, e.y + e.vy * dt);
    if (e.state === 'slam' && floor !== null && e.stateTime > 0.5 && e.y >= floor) {
      e.y = floor; const spent = e.hitApplied; startAction(e, 'slammed'); e.hitApplied = spent; batBoom(e, floor);
    } else if (e.state === 'slammed' && floor !== null && e.stateTime < 0.8) e.y = floor;
    else if (e.state !== 'slam' && e.y > low) e.y = low;
    e.tilt = lerp(e.tilt || 0, e.state === 'dive' ? tilt : clamp(e.vx * e.facing / 900, -0.16, 0.2), 1 - Math.exp(-12 * dt)); e.onGround = true;
  },

  spider(e, dt) {
    const floor = mobFloor(e); e.floorY = floor;
    const fall = () => { if (!e.onGround || e.vy < 0) { e.onGround = false; e.vy += 1380 * dt; e.y += e.vy * dt; if (e.y >= floor) { e.y = floor; e.vy = 0; e.onGround = true; } } else e.y = floor; };
    const drag = () => { e.vx *= Math.pow(e.onGround ? 0.002 : 0.35, dt); };
    const dx = quarry.x - e.x, adx = Math.abs(dx), slow = (e.chillTimer > 0 ? 0.5 : 1) * hobble(e), m = e.hp > 0 && creatureMove(e);
    if (e.hp <= 0) drag();
    else if (e.state.startsWith('hurt')) { drag(); if (e.stateTime >= hurtTime(e) && e.onGround) { e.state = 'idle'; e.stateTime = 0; e.stagger = 0; e.aiTimer = Math.min(e.aiTimer, 0.3); } }
    else if (m) {
      const before = e.boomed, t = runMove(e, m); drag();
      if (e.state === 'stab' && t > 0.36 && t < 0.52 && adx > 150 * e.size) e.vx = e.facing * 260; // steps into it
      if (e.state === 'slam' && t >= 0.74 && !before) spiderBoom(e, floor);
    } else {
      const near = quarry.state !== 'death' && quarry.x > e.minX - 420 && quarry.x < e.maxX + 420 && Math.abs(quarry.y - e.y) < 230;
      if (near && adx < (e.title ? 760 : 640)) e.awake = true; else if (!near) e.awake = false;
      if (!e.awake || !e.onGround) { drag(); e.state = 'idle'; }
      else {
        e.facing = dx >= 0 ? 1 : -1; e.aiTimer -= dt * slow;
        const z = e.size, run = adx > 380 * z, sp = (run ? 215 : 105) * slow * (z > 1 ? 1.12 : 1), atEdge = (e.facing < 0 && e.x <= e.minX + 4) || (e.facing > 0 && e.x >= e.maxX - 4), level = Math.abs(quarry.y - e.y) < 130;
        const go = (state) => { e.boomed = false; beginMove(e, state); };
        if (e.aiTimer <= 0 && creaturesBusy() < 2 && adx < 235 * z && level) { go(adx < 170 * z && Math.random() < 0.42 ? 'slam' : 'stab'); AUDIO.playAttack(e.state === 'slam' ? 'heavy' : 'light2'); }
        else if (e.aiTimer <= 0 && creaturesBusy() < 2 && adx > 270 * z && adx < 620 * z && (atEdge || !level || Math.random() < 0.02 * dt * 60)) go('spit');
        else if (adx > 165 * z && !atEdge && e.vineTimer <= 0) { e.state = run ? 'run' : 'walk'; e.vx = lerp(e.vx, e.facing * sp, 1 - Math.exp(-8 * dt)); }
        else { drag(); e.state = 'idle'; }
      }
    }
    const x0 = e.x; e.x = clamp(e.x + e.vx * dt, e.minX, e.maxX); e.gait = ((e.gait || 0) + Math.abs(e.x - x0) / (SPIDER_STRIDE * e.size)) % 1; fall();
  }
};
// ---- SLIPPING PAST YOU: how anything that lives in the caves gets to your other side (user's rule: every mob can) --------
// Skeletons roll, the spider darts through flat to the ground. A new ground creature leaps over without a line of code; give it its own
// `slip` in CREATURES to change that. Fliers cross with an attack of their own (the bat's dive).
//   style: 'roll' (rig figures) | 'dart' | 'leap'      tell, go, settle: seconds of warning, crossing, and standing open afterwards
//   reach: how near you must be    past: room left behind you    far: longest crossing    high: top of a leap
//   rest: seconds between two      whim: chance per second       react: the same just as you swing at it
// It never hurts you. Blows miss while it crosses, but not during the warning or afterwards. Lengths grow with `size`.
const RIG_SLIP = { style: 'roll', tell: 0, go: 0.44, settle: 0.06, reach: 165, past: 46, far: 380, rest: 5.5, whim: 0.35, react: 5 };
const LEAP_SLIP = { style: 'leap', tell: 0.24, go: 0.52, settle: 0.24, reach: 230, past: 60, far: 480, high: 190, rest: 6, whim: 0.35, react: 4 };
const slipOf = e => e.kind ? CREATURES[e.kind].slip || LEAP_SLIP : RIG_SLIP;
const slipState = e => e.kind ? 'slip' : 'roll';
const inSlip = e => e.hp > 0 && !e.pid && e.state === slipState(e);
function slipPhase(e) { // from the time alone, so a guest's copy looks the same
  const p = slipOf(e), go = p.go * Math.sqrt(e.size || 1), t = e.stateTime, u = clamp((t - p.tell) / go, 0, 1), end = p.tell + go;
  return { p, u, moving: t >= p.tell && t < end, done: t >= end + p.settle, low: p.style === 'dart' ? clamp(t / Math.max(0.01, p.tell * 0.7), 0, 1) * clamp((end + p.settle * 0.6 - t) / (p.settle * 0.6), 0, 1) : 0 };
}
const slipsAway = e => inSlip(e) && slipPhase(e).moving; // no body to bump into and nothing to hit
// Where it would come out, or null: never off its own ground, over a gap or up a wall
function slipEnd(e, p, dir) {
  const x = quarry.x + dir * (bodyHalf(e) + BODY.player + p.past * (e.size || 1)); if (x < e.minX || x > e.maxX) return null;
  return [x, (x + e.x) / 2].every(q => { const g = groundUnder(q, e.y - 80); return g && Math.abs(g.y - e.y) < 80; }) ? x : null;
}
function trySlip(e, dt) {
  if (e.kind && (CREATURES[e.kind].flies || CREATURES[e.kind].ownSlip)) return false; // they cross over with an attack of their own
  if (e.slipWait === undefined) e.slipWait = 1 + Math.random() * 2;
  const p = slipOf(e), dx = quarry.x - e.x, near = Math.abs(dx) < p.reach * (e.size || 1) && Math.abs(quarry.y - e.y) < 80; if (near) e.slipWait -= dt;
  if (!near || e.slipWait > 0 || e.hp <= 0 || !['idle', 'walk', 'run'].includes(e.state) || !e.onGround || e.vineTimer > 0 || e.chillTimer > 0 || (e.kind && !e.awake)) return false;
  if (quarry.hp <= 0 || !quarry.onGround || ['death', 'roll'].includes(quarry.state) || roomEnemies.some(inSlip)) return false; // one at a time
  const dir = dx >= 0 ? 1 : -1, swung = SWING_STATES.has(quarry.state) && quarry.stateTime < 0.25 && quarry.facing === -dir;
  if (Math.random() >= 1 - Math.exp(-(swung ? p.react : p.whim) * dt)) return false;
  const x1 = slipEnd(e, p, dir); if (x1 === null) return false;
  startAction(e, slipState(e)); e.facing = dir; e.slip = { x0: e.x, x1, dir, off: false }; AUDIO.playAttack('roll'); return true;
}
function slipStep(e, dt) {
  if (!inSlip(e)) return false;
  const s = slipPhase(e), w = e.slip, p = s.p, floor = mobFloor(e); if (e.kind) e.floorY = floor;
  if (!w || s.done) {
    Object.assign(e, { state: 'idle', stateTime: 0, vx: 0, vy: 0, y: floor, onGround: true, slip: null, slipWait: p.rest * (0.75 + Math.random() * 0.6), aiTimer: e.kind === 'hound' ? Math.min(e.aiTimer, 0.25) : clamp(e.aiTimer, 0.35, 0.7), facing: quarry.x >= e.x ? 1 : -1 });
    return true;
  }
  if (s.moving) {
    if (!w.off) { w.off = true; w.x0 = e.x; spawnDust(e.x, floor, -w.dir, 6, 1.2); }
    if (s.u < 0.5 && !w.back) { const x = slipEnd(e, p, w.dir); if (x !== null && (x - w.x0) * w.dir > 0) w.x1 = w.x0 + w.dir * Math.min(p.far * (e.size || 1), Math.abs(x - w.x0)); } // follows you at first, then it is committed
    const x = clamp(lerp(w.x0, w.x1, smoothstep(s.u)), e.minX, e.maxX); e.vx = (x - e.x) / Math.max(dt, 0.001); e.x = x;
    const y = mobFloor(e) - (p.high ? Math.sin(Math.PI * s.u) * p.high * (w.back ? 0.42 : 1) * Math.min(1.3, e.size || 1) : 0); e.vy = p.high ? (y - e.y) / Math.max(dt, 0.001) : 0; e.y = y; e.onGround = !p.high;
  } else {
    e.vx = 0; e.vy = 0; e.y = floor; e.onGround = true;
    if (w.off && !w.down) { w.down = true; spawnDust(e.x, floor, w.dir, 5, 1.1); if (e.kind) e.facing = quarry.x >= e.x ? 1 : -1; }
  }
  return true;
}
// Once-only creatures (a `title` in the region file): health bar, and a drop that is kept for good
const titledFight = () => roomEnemies.find(e => e.title && e.hp > 0 && e.awake && e.deep === inPassage() && (player.state !== 'death' || party.watch)) || null;
function claimFelled(e) {
  if (!e.title || e.hp > 0 || defeatedBosses.has(e.id) || invading()) return;
  bossFell(e.id); showWorldToast(e.def.felled || `${e.title} FELLED`, 2300);
  const d = e.def.drop, claim = () => { if (!d || lootGone(d.id)) return false; giveLoot(d); return true; }; let got = claim(); if (couch.on) got = asMate(claim) || got; // one each
  if (!got) { saveCurrentProgress(); return; }
  setTimeout(() => { if (gameMode === 'story') { AUDIO.playWorld('loot'); showWorldToast(`Acquired: ${d.label}`, 3600); } }, 2500);
}
function updateCreature(e, dt) {
  e.clock += dt; if (Math.abs(e.x - quarry.x) > 2200) return; // too far off to matter
  if (e.hp <= 0 && e.state !== 'death') startAction(e, 'death');
  crimsonCues(e);
  if (slipStep(e, dt) || trySlip(e, dt)) return;
  CREATURE_AI[e.kind](e, dt);
}
