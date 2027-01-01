'use strict';

// THE BEASTS OF THE EMBERWOOD: bear, hound and crow. Whole pictures, like everything in js/creatures.js (its header explains frames and moves).
//   Bear    standing he hardly feels a blow (BEAR.hide). His answer is the CHARGING LEAP, which he makes every few seconds, wanted or not: if it misses, is
//           blocked or is parried he goes down, glows red, bleeds hard and takes double (`down`). That is the way to kill him (user's design)
//   Hound   runs you down, bites in a long lunge, falls back and circles, vaults over your head to your other side. Comes in packs
//   Crow    hangs in the air, rakes, stabs with the beak, and swoops through you and out on the other side
// Walking frames are built by tools/beast-gait.py. The fallen bear uses his own death frames; the red glow is `openGlow()`, drawn in js/lighting.js.
// Everything seen and heard goes by state and time alone (cues), so a guest's copy in co-op needs nothing sent. Only whether the leap struck a guest is told (`mauled`).

const BEAR = {
  hide: 0.35, open: 2,                    // damage he takes standing, and on the ground (user's choice)
  thin: 0.32, gush: 2.8,                  // blood, the same way
  tell: 0.62, up: 0.46, high: 92,         // the leap: warning, seconds in the air, how high
  from: 200, far: 640, past: 118,         // shortest and longest leap, and how far beyond you he comes down
  first: [0.6, 1.3], again: [2.2, 3.6],   // seconds of fight before his first leap, and between two
  down: 2.5                               // how long he lies there glowing
};
// The hound (user's rule: it dodges a LOT and is fast). It springs out of the way of most swings and shots, backwards or over your head, and again after a hit. Open: while it bites and just after
const HOUND = {
  run: 600, trot: 235, back: 230,         // px a second
  dodge: { swing: 0.80, shot: 0.75, hurt: 0.70, over: 0.45, rest: [1.15, 1.7], far: 250, see: 330 } // chance for each swing, shot and wound; how often over your head instead of back; seconds from the start of one to the next; the spring itself takes 0.83 of them
};
Object.assign(CREATURES, {
  bear: {
    name: 'Blighted Bear', packs: ['creature_bear'], lossy: 90, cutTo: 0.6, scale: 0.34, hp: 230, barY: 226, girth: 62, stride: 76, red: true, ownSlip: true, broad: true, hack: 'swipe', box: { l: 300, r: 330, t: 370, b: 80 },
    sheets: { idle: 'creatures/bear/idle.webp', swipe: 'creatures/bear/swipe.webp', slam: 'creatures/bear/slam.webp', leap: 'creatures/bear/leap.webp', hurt: 'creatures/bear/hurt.webp', death: 'creatures/bear/death.webp', walk: 'creatures/bear/walk.webp' },
    frames: {
      idle: [[137, 111, 1016, 600, 590, 698], [1425, 84, 1047, 628, 1878, 698], [137, 787, 1052, 650, 590, 1427], [1424, 832, 1025, 605, 1878, 1427]],
      swipe: [[137, 69, 1153, 642, 590, 698], [1406, 88, 1066, 624, 1878, 698], [110, 812, 1138, 613, 590, 1427], [1424, 835, 1025, 603, 1878, 1427]],
      slam: [[137, 69, 1017, 631, 590, 698], [1406, 26, 1154, 675, 1878, 698], [109, 862, 1075, 579, 590, 1427], [1424, 835, 1025, 603, 1878, 1427]],
      leap: [[137, 122, 1025, 589, 590, 698], [1381, 82, 1096, 618, 1878, 698], [70, 783, 1152, 614, 590, 1427], [1424, 835, 1025, 603, 1878, 1427]],
      hurt: [[137, 116, 1023, 594, 590, 698], [1425, 55, 1030, 645, 1878, 698], [135, 829, 1042, 609, 590, 1427], [1423, 837, 1031, 601, 1878, 1427]],
      death: [[137, 115, 1008, 597, 590, 700], [1406, 208, 1107, 510, 1878, 700], [79, 897, 1126, 541, 590, 1408], [1307, 947, 1221, 478, 1878, 1396]],
      walk: [[175, 106, 977, 604, 590, 698], [1463, 112, 977, 590, 1878, 698], [2743, 118, 985, 581, 3166, 698], [4007, 112, 1009, 587, 4454, 698], [119, 846, 1033, 604, 590, 1438], [1391, 852, 1049, 598, 1878, 1438], [2722, 858, 1006, 592, 3166, 1438], [4039, 852, 977, 598, 4454, 1438]]
    },
    pose: bearPose, form: bearForm, hurt: bearHurt, gore: e => (bearOpen(e) ? BEAR.gush : BEAR.thin), toll: e => (bearOpen(e) ? BEAR.open : BEAR.hide),
    boxes: [[-92, -104, 48, -114, 60], [98, -104, 132, -92, 34]],
    hurtAt: e => bodyBoxes(e, e.state === 'down' ? [[-92, -74, 60, -72, 64], [104, -56, 146, -46, 40]] : CREATURES.bear.boxes)
  },
  hound: {
    name: 'Feral Hound', packs: ['creature_hound'], lossy: 90, cutTo: 0.46, scale: 0.25, hp: 70, barY: 156, girth: 34, stride: 62, red: true, low: 62, wide: 95, hack: 'bite',
    slip: { style: 'leap', tell: 0.28, go: 0.56, settle: 0.24, reach: 280, past: 84, far: 560, high: 176, rest: 2.2, whim: 0.75, react: 0 }, // the vault over your head: a warning crouch, and it never hurts
    sheets: { idle: 'creatures/hound/idle.webp', run: 'creatures/hound/run.webp', bite: 'creatures/hound/bite.webp', leap: 'creatures/hound/leap.webp', hurt: 'creatures/hound/hurt.webp', death: 'creatures/hound/death.webp', walk: 'creatures/hound/walk.webp' },
    frames: {
      idle: [[52, 169, 1156, 527, 620, 684], [1338, 133, 1164, 562, 1908, 681], [51, 837, 1167, 582, 620, 1408], [1338, 875, 1148, 544, 1908, 1408]],
      run: [[43, 145, 1162, 543, 620, 684], [1312, 142, 1204, 543, 1908, 681], [30, 856, 1208, 523, 620, 1408], [1313, 888, 1183, 532, 1908, 1408]],
      bite: [[55, 110, 1139, 583, 620, 684], [1310, 138, 1208, 546, 1908, 681], [30, 867, 1209, 479, 620, 1408], [1318, 935, 1178, 490, 1908, 1408]],
      leap: [[46, 239, 1160, 458, 620, 684], [1320, 68, 1194, 616, 1908, 681], [45, 811, 1176, 556, 620, 1408], [1326, 862, 1158, 560, 1908, 1408]],
      hurt: [[32, 94, 1156, 601, 620, 684], [1317, 90, 1165, 595, 1908, 681], [30, 866, 1158, 543, 620, 1408], [1338, 877, 1147, 541, 1908, 1408]],
      death: [[81, 172, 1114, 515, 620, 676], [1356, 342, 1123, 347, 1908, 642], [79, 1059, 1139, 308, 620, 1335], [1339, 1112, 1163, 264, 1908, 1354]], // laid flat by tools/hound-lie.py
      walk: [[53, 165, 1154, 530, 620, 684], [1341, 170, 1154, 518, 1908, 684], [2629, 175, 1154, 509, 3196, 684], [3917, 170, 1154, 514, 4484, 684], [53, 905, 1154, 530, 620, 1424], [1341, 910, 1154, 525, 1908, 1424], [2629, 915, 1154, 520, 3196, 1424], [3917, 910, 1154, 525, 4484, 1424]]
    },
    liesDown: true, pose: houndPose, form: houndForm, boxes: [[-70, -88, 44, -92, 44], [74, -84, 112, -74, 34]]
  },
  crow: {
    name: 'Carrion Crow', packs: ['creature_crow'], lossy: 90, cutTo: 0.52, scale: 0.28, hp: 45, flies: true, alt: 165, barY: 206, red: true,
    sheets: { idle: 'creatures/crow/idle.webp', fly: 'creatures/crow/fly.webp', dive: 'creatures/crow/dive.webp', rake: 'creatures/crow/rake.webp', stab: 'creatures/crow/stab.webp', hurt: 'creatures/crow/hurt.webp', death: 'creatures/crow/death.webp' },
    frames: {
      idle: [[228, 38, 777, 672, 690, 470], [1361, 177, 1120, 478, 1940, 415], [252, 892, 812, 531, 687, 1005], [1486, 760, 797, 618, 1962, 1142]],
      fly: [[227, 41, 778, 589, 690, 470], [1523, 247, 819, 448, 1950, 365], [250, 894, 762, 532, 690, 1000], [1484, 763, 799, 534, 1962, 1142]],
      dive: [[227, 38, 778, 672, 690, 470], [1549, 169, 679, 412, 1930, 370], [302, 843, 656, 469, 650, 1060], [1485, 763, 798, 533, 1962, 1142]],
      rake: [[167, 59, 845, 627, 690, 455], [1429, 51, 854, 632, 1950, 450], [174, 760, 843, 637, 695, 1160], [1484, 763, 799, 617, 1962, 1142]],
      stab: [[168, 67, 773, 620, 690, 465], [1429, 53, 893, 631, 1950, 455], [175, 763, 921, 645, 690, 1165], [1483, 764, 800, 616, 1962, 1142]],
      hurt: [[175, 36, 824, 657, 690, 450], [1555, 150, 825, 514, 1930, 420], [215, 867, 894, 514, 680, 1135], [1382, 835, 1103, 546, 1940, 1150]],
      death: [[194, 162, 942, 499, 680, 420], [1426, 79, 909, 599, 1920, 440], [227, 882, 980, 508, 690, 1372], [1438, 1124, 1034, 289, 1950, 1392]]
    },
    grounded: ['death_2', 'death_3'], pose: crowPose, form: crowForm, boxes: [[-44, -86, 54, -104, 33]]
  }
});
Object.assign(CREATURE_MOVES, {
  bear: {
    swipe: { play: [['swipe_0', 0.48], ['swipe_1', 0.08], ['swipe_2', 0.22], ['swipe_3', 0.30]], hit: { t0: 0.52, t1: 0.68, box: [30, -165, 208, -30], dmg: 22, push: 620 }, rest: 0.9 },
    maul: { play: [['slam_0', 0.34], ['slam_1', 0.46], ['slam_2', 0.44], ['slam_3', 0.34]], hit: { t0: 0.82, t1: 0.96, box: [-30, -130, 226, 8], dmg: 32, heavy: true, push: 950 }, rest: 1.2 },
    charge: { play: [['leap_0', BEAR.tell], ['leap_1', 0.12], ['leap_2', BEAR.up - 0.12], ['leap_3', 0.42]], hit: { t0: BEAR.tell + 0.04, t1: BEAR.tell + BEAR.up + 0.03, box: [-20, -170, 186, 0], dmg: 34, heavy: true, push: 900 }, rest: 0.7 },
    down: { play: [['death_2', 0.13], ['death_3', BEAR.down - 0.13], ['hurt_2', 0.20], ['hurt_3', 0.26]], rest: 0.5 }
  },
  hound: { bite: { play: [['bite_0', 0.40], ['bite_1', 0.12], ['bite_2', 0.18], ['bite_3', 0.24]], hit: { t0: 0.44, t1: 0.68, box: [20, -120, 158, -18], dmg: 16, push: 380 }, rest: 0.55 } },
  crow: {
    rake: { play: [['rake_0', 0.36], ['rake_1', 0.12], ['rake_2', 0.18], ['rake_3', 0.26]], hit: { t0: 0.42, t1: 0.64, box: [0, -150, 128, -8], dmg: 12 }, rest: 1.1 },
    peck: { play: [['stab_0', 0.34], ['stab_1', 0.09], ['stab_2', 0.16], ['stab_3', 0.26]], hit: { t0: 0.38, t1: 0.58, box: [10, -145, 150, -45], dmg: 13 }, rest: 1.1 },
    swoop: { play: [['dive_0', 0.48], ['dive_1', 0.12], ['dive_2', 0.30], ['dive_3', 0.36]], hit: { t0: 0.56, t1: 1.04, box: [-46, -140, 84, -42], dmg: 16, push: 240 }, rest: 1.5 }
  }
});
// Blown to pieces by a heavy or skill kill, like the bats: see CREATURE_CHUNKS
Object.assign(CREATURE_CHUNKS, {
  hound: { pic: 'hound_run_1', k: 0.25 / 0.46, at: [0.45, 0.42], lift: 72, pieces: [
    [0.79, 0, 1, 0, 1, 0.45, 0.79, 0.36], [0.62, 0.04, 0.79, 0.02, 0.79, 0.40, 0.66, 0.44], [0.47, 0.06, 0.62, 0.04, 0.67, 0.44, 0.62, 0.62, 0.47, 0.58], // head, neck, chest
    [0.28, 0.06, 0.47, 0.06, 0.47, 0.58, 0.30, 0.46], [0.14, 0.12, 0.28, 0.06, 0.32, 0.46, 0.24, 0.70, 0.14, 0.62], [0, 0.30, 0.15, 0.20, 0.16, 0.58, 0, 0.62], // belly, haunch, tail
    [0.03, 0.62, 0.20, 0.62, 0.16, 1, 0.03, 1], [0.24, 0.56, 0.40, 0.44, 0.40, 1, 0.24, 1], [0.56, 0.56, 0.70, 0.46, 0.82, 0.98, 0.72, 0.98], [0.70, 0.44, 0.94, 0.62, 0.94, 0.84, 0.76, 0.70]] },
  crow: { pic: 'crow_fly_1', k: 0.28 / 0.52, at: [0.52, 0.26], pieces: [
    [0.69, 0.02, 0.93, 0.02, 0.93, 0.32, 0.69, 0.32], [0.47, 0, 0.69, 0, 0.69, 0.32, 0.62, 0.42, 0.50, 0.44], [0.20, 0.06, 0.47, 0, 0.50, 0.40, 0.24, 0.30], [0, 0.16, 0.20, 0.14, 0.24, 0.40, 0, 0.42], // skull, chest, back, tail
    [0.22, 0.28, 0.50, 0.12, 0.49, 0.50, 0.32, 0.62, 0.16, 0.56], [0.10, 0.54, 0.32, 0.60, 0.46, 0.48, 0.38, 0.80, 0.20, 1, 0.08, 0.90], // near wing
    [0.50, 0.42, 0.72, 0.30, 0.86, 0.54, 0.70, 0.72], [0.70, 0.70, 0.86, 0.52, 1, 0.76, 0.98, 1, 0.80, 0.98]] } // far wing
});

// ---- What is drawn -------------------------------------------------------------------------------------------------
const bodyBoxes = (e, list) => list.map(([x1, y1, x2, y2, r]) => ({ a: [e.x + e.facing * x1 * e.size, e.y + y1 * e.size], b: [e.x + e.facing * x2 * e.size, e.y + y2 * e.size], r: r * e.size }));
const framesOf = (e, order, fps) => order[Math.floor(e.clock * fps) % order.length];
const layDown = (t, ...at) => 'death_' + (t < at[0] ? 0 : t < at[1] ? 1 : t < at[2] ? 2 : 3);
function bearPose(e) { // '' leaves it to creatureFrame()
  if (e.state === 'death') return e.fellDown ? 'death_3' : layDown(e.stateTime, 0.16, 0.16, 0.46); // killed where he lies, he stays there
  if (e.state === 'slip') { const s = slipPhase(e); return !s.moving ? (s.u > 0 ? 'leap_3' : 'leap_0') : s.u < 0.2 ? 'leap_1' : 'leap_2'; } // from floor to floor (js/hunt.js)
  return e.state === 'idle' ? 'idle_' + framesOf(e, [0, 1, 2, 2, 3, 0], 3.2) : '';
}
function houndPose(e) {
  if (e.state === 'death') return layDown(e.stateTime, 0.12, 0.28, 0.42); if (e.state === 'run') return 'run_' + framesOf(e, [0, 1, 2, 3], 11.5);
  if (e.state === 'slip') { const s = slipPhase(e); return 'leap_' + (!s.moving ? (s.u > 0 ? 3 : 0) : s.u < 0.26 ? 1 : s.u < 0.76 ? 2 : 3); }
  return e.state === 'idle' ? 'idle_' + framesOf(e, [0, 1, 2, 1], 4) : '';
}
function crowPose(e) { return e.state === 'fly' ? 'fly_' + framesOf(e, [0, 1, 2, 1], 10) : e.state === 'idle' ? 'idle_' + framesOf(e, [0, 1, 2, 1], 7.5) : ''; }
// A little life between the pictures: { y: up, r: leaning forward, sx, sy }. By state and time alone
const bump = (t, a, b) => (t > a && t < b ? Math.sin((t - a) / (b - a) * Math.PI) : 0);
function bearForm(e) {
  const t = e.stateTime;
  if (e.state === 'charge') { const q = clamp(t / BEAR.tell, 0, 1), u = clamp((t - BEAR.tell) / BEAR.up, 0, 1); return t < BEAR.tell ? { sx: 1 + 0.03 * q, sy: 1 - 0.09 * smoothstep(q), x: t > 0.3 ? Math.sin(t * 74) * 1.6 : 0 } : u < 1 ? { r: lerp(-0.13, 0.13, u) } : { sy: 1 - 0.10 * bump(t, BEAR.tell + BEAR.up, BEAR.tell + BEAR.up + 0.26) }; }
  if (e.state === 'down') { const g = bump(t, 0, 0.24), b = Math.sin(t * 7.5); return { y: 7 * bump(t, 0.10, 0.30), sx: 1 + 0.05 * g, sy: 1 - 0.12 * g + 0.018 * b }; } // he drops, bounces once, lies there panting
  if (e.state === 'maul') return { r: -0.05 * bump(t, 0.2, 0.84), y: 10 * bump(t, 0.3, 0.86) };
  return null;
}
function houndForm(e) {
  const t = e.stateTime;
  if (e.state === 'run') { const u = (e.clock * 11.5 % 4) / 4; return { y: 9 * Math.max(0, Math.sin((u - 0.1) * Math.PI * 2)), r: 0.05 * Math.cos(u * Math.PI * 2) }; }
  if (e.state === 'bite') return { sy: 1 - 0.07 * bump(t, 0.05, 0.42), y: 16 * bump(t, 0.40, 0.72) };
  if (e.state === 'slip') { const s = slipPhase(e); return s.moving ? { r: lerp(-0.34, 0.36, s.u) } : { sy: 1 - 0.08 * bump(t, 0, 0.30) }; }
  return null;
}
function crowForm(e) { return e.hp > 0 && (e.state === 'fly' || e.state === 'idle') ? { y: 7 * Math.sin(e.clock * (e.state === 'fly' ? 10 : 7.5) * Math.PI / 2) } : null; }
// How open he is, 0 to 1.4: the red glow that says "now" (user's design). It throbs, and dies away as he gets up
function openGlow(ch) {
  if (ch.kind !== 'bear' || ch.state !== 'down' || ch.hp <= 0) return 0; const t = ch.stateTime;
  return clamp(t / 0.10, 0, 1) * clamp((BEAR.down + 0.1 - t) / 0.35, 0, 1) * (1.05 + 0.35 * Math.sin(t * 8.5));
}

// ---- The bear on the ground ----------------------------------------------------------------------------------------
const bearOpen = e => e.state === 'down' && e.stateTime < BEAR.down + 0.1;
const canTopple = e => Boolean(e) && e.kind === 'bear' && e.state === 'charge' && e.hp > 0;
function toppleBear(e) { // a leap that missed, was blocked or was parried
  const dir = e.facing; startAction(e, 'down'); e.hitApplied = true; e.vx = visiting() ? 0 : dir * 150; e.vy = 0; e.jump = null;
  e.leapAt = e.clock + BEAR.down + BEAR.again[0] + Math.random() * (BEAR.again[1] - BEAR.again[0]);
}
// Blows do not move him. He only winces at a heavy one, now and then, and never out of an attack
function bearHurt(e, heavy) {
  e.vx *= e.state === 'charge' ? 1 : 0.12; if (e.state !== 'charge') { e.vy = 0; e.onGround = true; }
  if (isStunned(e) || creatureMove(e) || !heavy || e.clock < (e.steadyUntil || 0)) return;
  e.stagger = 0; startAction(e, 'hurt_heavy'); e.steadyUntil = e.clock + 2.6;
}
// How far he can leap from here: never off his own ground, over a gap or into a wall
function leapRoom(e, dir, want) {
  let y = e.y, far = 0;
  for (let d = 40; d <= want; d += 40) { const x = e.x + dir * d; if (x < e.minX || x > e.maxX || inRock(x, y - 60)) break; const g = groundUnder(x, y - 60); if (!g || Math.abs(g.y - y) > 40) break; y = g.y; far = d; }
  return far;
}

// ---- Brains --------------------------------------------------------------------------------------------------------
const rollIn = ([a, b]) => a + Math.random() * (b - a);
function fallToFloor(e, dt, floor) { if (!e.onGround || e.vy < 0) { e.onGround = false; e.vy += 1380 * dt; e.y += e.vy * dt; if (e.y >= floor) { e.y = floor; e.vy = 0; e.onGround = true; } } else e.y = floor; }
function stepAlong(e, dt) { const x0 = e.x; e.x = clamp(e.x + e.vx * dt, e.minX, e.maxX); const went = (e.x - x0) * e.facing; e.gait = ((e.gait || 0) + went / (CREATURES[e.kind].stride * e.size) + 1) % 1; } // backwards when he backs away
CREATURE_AI.bear = function (e, dt) {
  const floor = mobFloor(e), z = e.size, drag = () => { e.vx *= Math.pow(0.002, dt); }, m = e.hp > 0 && creatureMove(e), dx = quarry.x - e.x, adx = Math.abs(dx), slow = (e.chillTimer > 0 ? 0.5 : 1) * hobble(e); e.floorY = floor;
  if (e.hp <= 0) { if (e.wasDown) e.fellDown = true; drag(); }
  else if (e.state.startsWith('hurt')) { drag(); if (e.stateTime >= hurtTime(e)) { e.state = 'idle'; e.stateTime = 0; e.stagger = 0; e.aiTimer = Math.min(e.aiTimer, 0.3); } }
  else if (m) {
    const t = runMove(e, m), f = e.facing, still = creatureMove(e) === m;
    if (still && e.state === 'charge') {
      if (t < BEAR.tell) { e.jump = null; e.mauled = false; if (t < BEAR.tell - 0.16) e.facing = dx >= 0 ? 1 : -1; e.vx = t < 0.4 ? -e.facing * 70 * slow : 0; } // gathers himself, a step back
      else if (t < BEAR.tell + BEAR.up) {
        if (!e.jump) { const go = leapRoom(e, f, clamp(adx + BEAR.past * z + clamp(quarry.vx * f, -120, 200) * 0.2, BEAR.from, BEAR.far)); e.jump = { v: go / BEAR.up }; }
        if (e.hitApplied || e.mauled) e.jump.v = Math.min(e.jump.v, 240); // it struck: he comes down on you, not past you
        e.vx = e.jump.v * f; e.onGround = false; e.x = clamp(e.x + e.vx * dt, e.minX, e.maxX); const y = mobFloor(e) - Math.sin(Math.PI * clamp((t - BEAR.tell) / BEAR.up, 0, 1)) * BEAR.high * Math.min(1.25, z); e.vy = (y - e.y) / Math.max(dt, 0.001); e.y = y; return;
      } else {
        e.y = floor; e.vy = 0; e.onGround = true; drag();
        if (!e.hitApplied && !e.mauled) { if (t > BEAR.tell + BEAR.up + 0.05) toppleBear(e); } else e.leapAt = e.clock + rollIn(BEAR.again);
      }
    } else if (still) { drag(); e.y = floor; if (e.state === 'swipe' && t > 0.40 && t < 0.58 && adx > 130 * z) e.vx = f * 250; }
  } else {
    const near = quarry.state !== 'death' && quarry.x > e.minX - 420 && quarry.x < e.maxX + 420 && Math.abs(quarry.y - e.y) < 230;
    if (near && adx < (e.title ? 760 : 660)) { if (!e.awake) e.leapAt = e.clock + rollIn(BEAR.first); e.awake = true; } else if (!near) e.awake = false;
    if (!e.awake || !e.onGround) { drag(); e.state = 'idle'; }
    else {
      e.facing = dx >= 0 ? 1 : -1; e.aiTimer -= dt * slow; if (e.leapAt === undefined) e.leapAt = e.clock + rollIn(BEAR.first);
      const run = adx > 330 * z, sp = (run ? 190 : 108) * slow, atEdge = (e.facing < 0 && e.x <= e.minX + 4) || (e.facing > 0 && e.x >= e.maxX - 4), level = Math.abs(quarry.y - e.y) < 130, turn = creaturesBusy() < 2;
      // The leap comes first and waits for nothing but its time, so nobody has to stand about for it
      if (e.clock >= e.leapAt && level && adx < BEAR.far - 60 && e.vineTimer <= 0) { if (leapRoom(e, e.facing, BEAR.from) >= 160) beginMove(e, 'charge'); else e.leapAt = e.clock + 0.4; }
      else if (e.aiTimer <= 0 && turn && level && adx < 225 * z) beginMove(e, Math.random() < 0.36 ? 'maul' : 'swipe');
      else if (adx > 172 * z && !atEdge && e.vineTimer <= 0) { e.state = run ? 'run' : 'walk'; e.vx = lerp(e.vx, e.facing * sp, 1 - Math.exp(-6 * dt)); }
      else { drag(); e.state = 'idle'; }
    }
  }
  e.wasDown = e.state === 'down'; stepAlong(e, dt); if (e.state !== 'charge') fallToFloor(e, dt, floor);
};
// Something is coming at it: a swing it stands in front of, or a shot. Each one is weighed once, so its chance is its chance at any frame rate
function houndDodge(e) {
  const D = HOUND.dodge, q = quarry, adx = Math.abs(q.x - e.x); if (e.hp <= 0 || !e.awake || !e.onGround || e.vineTimer > 0 || e.chillTimer > 0 || e.hop || creatureMove(e) || inSlip(e) || e.state.startsWith('hurt') || q.hp <= 0) return false;
  let chance = 0; const swing = SWING_STATES.has(q.state) && !TOSSED.includes(q.state) && q.stateTime < 0.45, shoots = /^bow_(loose|uploose|airloose)|throw/.test(q.state), id = swing ? q.state : '';
  if (id && (id !== e.sawSwing || q.stateTime < (e.sawAt || 0) - 0.05)) { if ((q.x - e.x) * q.facing < 0 && adx < (shoots ? 900 : D.see) && Math.abs(q.y - e.y) < 170) chance = shoots ? D.shot : D.swing; } e.sawSwing = id; e.sawAt = id ? q.stateTime : 0;
  if (e.stung) { chance = Math.max(chance, D.hurt); e.stung = false; } if (!chance || e.clock < (e.dodgeAt || 0) || Math.random() >= chance) return false; return houndSpring(e);
}
function houndSpring(e) {
  const D = HOUND.dodge, dir = quarry.x >= e.x ? 1 : -1, p = slipOf(e), over = Math.random() < D.over && Math.abs(quarry.x - e.x) < p.reach && quarry.onGround ? slipEnd(e, p, dir) : null; let x1 = over;
  if (x1 === null) { const room = leapRoom(e, -dir, D.far); if (room >= 110) x1 = e.x - dir * room; else x1 = slipEnd(e, p, dir); } if (x1 === null) return false; // cornered: over your head if it can
  const past = (x1 - e.x) * dir > 0; startAction(e, 'slip'); e.stateTime = p.tell - 0.03; e.facing = dir; e.slip = { x0: e.x, x1, dir: past ? dir : -dir, off: false, back: !past }; e.dodgeAt = e.clock + rollIn(D.rest); AUDIO.playAttack('roll'); return true;
}
CREATURE_AI.hound = function (e, dt) {
  if (houndDodge(e)) return;
  const floor = mobFloor(e), drag = (k = 0.002) => { e.vx *= Math.pow(e.onGround ? k : 0.35, dt); }, m = e.hp > 0 && creatureMove(e), dx = quarry.x - e.x, adx = Math.abs(dx), slow = (e.chillTimer > 0 ? 0.5 : 1) * hobble(e); e.floorY = floor;
  if (e.hp <= 0) drag(0.02);
  else if (e.state.startsWith('hurt')) { drag(); if (e.stateTime >= hurtTime(e) && e.onGround) { e.state = 'idle'; e.stateTime = 0; e.stagger = 0; e.stung = !e.parried; e.aiTimer = Math.max(e.aiTimer, 0.2); } }
  else if (m) {
    const t = runMove(e, m), f = e.facing; if (creatureMove(e) === m) { if (t > 0.40 && t < 0.68 && !e.hitApplied) e.vx = f * 680 * slow; else drag(t < 0.4 ? 0.0005 : 0.01); if (t < 0.28) e.facing = dx >= 0 ? 1 : -1; } // out of the crouch, one long spring
    else { e.shy = e.clock + 0.35 + Math.random() * 0.6; e.want = ''; if (e.state === 'idle') e.state = 'walk'; } // and off again
  } else {
    const near = quarry.state !== 'death' && quarry.x > e.minX - 320 && quarry.x < e.maxX + 320 && Math.abs(quarry.y - e.y) < 230;
    if (near && adx < 760) e.awake = true; else if (!near) e.awake = false;
    if (!e.awake || !e.onGround) { // prowls about where it lives: trots to a spot, stands there a while, picks another. Never a spot that moves: it shook, walking and standing by turns every frame
      e.want = ''; if (!e.roam) e.roam = { x: e.x, rest: e.clock + 0.5 + Math.random() * 2 }; const R = e.roam, d = R.x - e.x;
      if (!e.onGround || Math.abs(d) < 8 || R.rest > e.clock) {
        drag(); e.state = 'idle'; if (!R.rest) R.rest = e.clock + 1.6 + Math.random() * 3.2;
        else if (e.onGround && R.rest <= e.clock) { const w = Math.min(190, (e.maxX - e.minX) * 0.4), side = e.x > e.homeX ? -1 : 1; e.roam = { x: clamp(e.homeX + side * w * (0.3 + 0.7 * Math.random()), e.minX + 12, e.maxX - 12), rest: 0 }; }
      } else { e.facing = Math.sign(d); e.state = 'walk'; e.vx = lerp(e.vx, e.facing * 62 * slow, 1 - Math.exp(-5 * dt)); if (e.vineTimer > 0) e.vx = 0; }
    } else {
      e.roam = null; if (adx > 16) e.facing = dx >= 0 ? 1 : -1; e.aiTimer -= dt * slow; const f = e.facing, level = Math.abs(quarry.y - e.y) < 120, shy = e.clock < (e.shy || 0), edge = v => (v < 0 && e.x <= e.minX + 4) || (v > 0 && e.x >= e.maxX - 4), go = (v, k = 7) => { e.vx = lerp(e.vx, v * slow, 1 - Math.exp(-k * dt)); };
      const hold = 215 + (Math.abs(e.homeX) % 5) * 26; // each its own distance, so a pack spreads out
      if (e.vineTimer > 0) { drag(); e.state = 'idle'; }
      else if (!shy && e.aiTimer <= 0 && level && adx < 300 && creaturesBusy() < 2) beginMove(e, 'bite');
      else { // what it means to do, kept up for a moment: at the edge of two of these distances it would change its mind every frame
        const back = shy || creaturesBusy() >= 2, was = e.want, can = { run: !edge(f), back: !edge(-f), in: !edge(f), stand: true };
        const next = adx > (was === 'run' ? 290 : 340) && can.run ? 'run' : back && adx < hold && can.back ? 'back' : adx > (back ? hold + 60 : was === 'in' ? 185 : 215) && can.in ? 'in' : 'stand';
        if (next !== was && (!was || !can[was] || e.clock >= e.wantAt)) { e.want = next; e.wantAt = e.clock + 0.34 + Math.random() * 0.2; }
        if (e.want === 'run') { e.state = 'run'; go(f * HOUND.run, 9); } else if (e.want === 'back') { e.state = 'walk'; go(-f * HOUND.back, 9); } // teeth towards you
        else if (e.want === 'in') { e.state = 'walk'; go(f * HOUND.trot, 9); } else { drag(); e.state = 'idle'; }
      }
    }
  }
  stepAlong(e, dt); fallToFloor(e, dt, floor);
};
CREATURE_AI.crow = function (e, dt) {
  const g = groundUnder(e.x, e.homeY - 130), floor = g ? g.y : null; e.floorY = floor ?? 1e9;
  if (e.hp <= 0) {
    if (e.landed) { e.vx = 0; const L = e.lies = e.lies || layOut(e.x, e.y, 78 * e.size), q = 1 - Math.exp(-9 * dt); e.x = lerp(e.x, L.x, q); e.y = lerp(e.y, L.y, q); return; }
    e.vx *= Math.pow(0.3, dt); e.vy = Math.min(1100, Math.max(e.vy, -160) + 1380 * dt); e.x = clamp(e.x + e.vx * dt, e.minX, e.maxX); e.y += e.vy * dt; e.tilt = 0;
    if (floor !== null && e.y >= floor) { e.y = floor; e.landed = true; e.stateTime = 0; e.vy = 0; for (const d of [1, -1]) spawnDust(e.x, floor, d, 6, 1.1); AUDIO.playWorld('body_fall', 1.3); }
    return;
  }
  const slow = (e.chillTimer > 0 ? 0.5 : 1) * hobble(e), rooted = e.vineTimer > 0, bob = Math.sin(e.clock * 2.7) * 13, dx = quarry.x - e.x, adx = Math.abs(dx), m = creatureMove(e);
  const top = Math.max((floor ?? e.homeY) - 350, e.deep ? passageRoof(e.x) + 170 : -1e9), low = floor !== null ? floor - 24 : e.homeY + 60;
  const steer = (tx, ty, sp, k = 4.5) => { const q = 1 - Math.exp(-k * dt); e.vx = lerp(e.vx, rooted ? 0 : clamp((tx - e.x) * 2.8, -sp, sp) * slow, q); e.vy = lerp(e.vy, rooted ? 0 : clamp((ty - e.y) * 3.2, -sp, sp) * slow, q); };
  if (e.state.startsWith('hurt')) {
    e.vx *= Math.pow(0.03, dt); e.vy = lerp(e.vy, 0, 1 - Math.exp(-6 * dt)); if (e.stateTime >= hurtTime(e)) { e.state = 'idle'; e.stateTime = 0; e.stagger = 0; e.aiTimer = Math.max(e.aiTimer, 0.4); }
  } else if (m) {
    const t = runMove(e, m), f = e.facing, still = creatureMove(e) === m, at = Math.min(quarry.y, low);
    if (still && e.state === 'swoop') { // draws up, then down through you and out on the other side (user's rule: every mob can)
      if (t < 0.48) { steer(e.x - f * 60, at - 150, 280, 6); e.swoop = null; if (t < 0.38) e.facing = dx >= 0 ? 1 : -1; }
      else {
        if (!e.swoop) e.swoop = { x: e.x, y: e.y, x1: clamp(quarry.x + f * Math.max(190, adx * 0.9), e.minX, e.maxX), dip: Math.max(0, Math.min(quarry.y + 8, low) - e.y) };
        const w = e.swoop, u = clamp((t - 0.48) / 0.62, 0, 1); e.vx = (lerp(w.x, w.x1, u) - e.x) / Math.max(dt, 0.001); e.vy = (w.y + Math.sin(Math.PI * u) * w.dip - e.y) / Math.max(dt, 0.001); if (u >= 1) { e.vx = f * 60; e.vy = -40; }
      }
    } else if (still) { // rake: from above with the feet. peck: straight in with the beak
      const rake = e.state === 'rake', t0 = m.hit.t0; if (t < t0 - 0.1) { e.facing = dx >= 0 ? 1 : -1; steer(quarry.x - e.facing * 165, at - (rake ? 66 : 22), 260, 7); } else if (t < m.hit.t1) steer(quarry.x - f * (rake ? 66 : 92), at - (rake ? 20 : 8), 820, 13); else steer(e.x - f * 150, e.y - 70, 260);
    }
  } else {
    const near = quarry.state !== 'death' && quarry.x > e.minX - 260 && quarry.x < e.maxX + 260 && Math.abs(quarry.y - e.y) < 420;
    if (near && adx < 600) e.awake = true; else if (!near || adx > 950) e.awake = false;
    if (!e.awake) { steer(e.homeX + Math.sin(e.clock * 0.5) * Math.min(130, (e.maxX - e.minX) * 0.3), e.homeY - e.alt + bob, 90); e.state = 'idle'; if (Math.abs(e.vx) > 14) e.facing = Math.sign(e.vx); }
    else {
      e.facing = dx >= 0 ? 1 : -1; e.aiTimer -= dt * slow; const side = e.x < quarry.x ? -1 : 1, turn = creaturesBusy() < 2;
      steer(quarry.x + side * (185 + (Math.abs(e.homeX) % 5) * 26), Math.min(quarry.y, low) - 84 - (Math.abs(e.homeX) % 3) * 28 + bob, 290); e.state = Math.hypot(e.vx, e.vy) > 80 ? 'fly' : 'idle';
      if (!rooted && e.aiTimer <= 0 && adx < 460 && turn) { const r = Math.random(); beginMove(e, adx < 270 && r < 0.36 ? 'rake' : adx < 270 && r < 0.64 ? 'peck' : 'swoop'); }
    }
  }
  const v = Math.hypot(e.vx, e.vy); if (v > 1500) { e.vx *= 1500 / v; e.vy *= 1500 / v; }
  e.x = clamp(e.x + e.vx * dt, e.minX, e.maxX); e.y = clamp(e.y + e.vy * dt, top, Math.max(top, low));
  e.tilt = lerp(e.tilt || 0, e.state === 'swoop' ? 0 : clamp(e.vx * e.facing / 1700, -0.14, 0.18), 1 - Math.exp(-10 * dt)); e.onGround = true;
};

// ---- Sounds, dust and craters at set moments of a move: on every screen by itself (crimsonCues() in js/crimson.js) ----
// No voices of their own yet: they borrow, at another pitch. A file sfx_vo_bear_cry_1.mp3 and so on, counted in VOICE_SFX (js/audio.js), takes over by itself
const BORROWED = {
  bear_cry: ['sangrath_roar', 1.45, 0.55], bear_attack: ['gravewarden_attack', 0.72, 0.9], bear_hurt: ['gravewarden_hurt', 0.74, 0.9], bear_hurt_heavy: ['gravewarden_hurt', 0.62, 1], bear_death: ['gravewarden_death', 0.66, 1],
  hound_cry: ['whelp_bite', 0.86, 0.9], hound_attack: ['whelp_bite', 1.18, 0.9], hound_hurt: ['whelp_hurt', 1.34, 0.9], hound_death: ['whelp_death', 1.30, 0.9],
  crow_cry: ['bat_cry', 0.80, 1], crow_attack: ['bat_cry', 0.98, 0.7], crow_hurt: ['bat_hurt', 0.80, 1], crow_death: ['bat_death', 0.80, 1]
};
function beastVoice(what, pitch = 1) { if (AUDIO.playVoice(what, pitch)) return true; const b = BORROWED[what]; return b ? AUDIO.playVoice(b[0], b[1] * pitch, b[2]) : false; }
const cry = (what, lo = 0.95) => e => beastVoice(what, (e.size > 1.1 ? 0.88 : 1) * (lo + Math.random() * 0.1));
const thud = (e, ahead, size) => { const x = e.x + e.facing * ahead * e.size, g = groundUnder(x, e.y - 70); AUDIO.playAttack('quake_slam_land'); groundStrike(x, g ? g.y : e.y, e.facing, size * Math.min(1.25, e.size)); };
Object.assign(cueList, {
  bear: {
    swipe: [[0.04, cry('bear_attack')], [0.46, () => AUDIO.playAttack('whoosh')]],
    maul: [[0.04, cry('bear_cry', 1.05)], [0.82, e => { thud(e, 120, 1.7); shake = Math.max(shake, 12); }]],
    charge: [[0.03, cry('bear_cry')], [BEAR.tell, e => { AUDIO.playAttack('whoosh'); spawnDust(e.x - e.facing * 90, e.floorY ?? e.y, -e.facing, 10, 1.6); }], [BEAR.tell + BEAR.up, e => { thud(e, 70, 1.35); shake = Math.max(shake, 10); }]],
    down: [[0.10, e => { AUDIO.playWorld('body_fall', 0.72); beastVoice('bear_hurt_heavy'); for (const d of [1, -1]) spawnDust(e.x + d * 60, e.floorY ?? e.y, d, 12, 1.9); shake = Math.max(shake, 11); }]]
  },
  hound: { bite: [[0.03, cry('hound_cry')], [0.52, () => AUDIO.playWyrm('bite_snap', 1.9, 0.45)]], slip: [[0.28, cry('hound_attack')]] },
  crow: { rake: [[0.02, cry('crow_attack')], [0.38, () => AUDIO.playAttack('light1')]], peck: [[0.02, cry('crow_attack')], [0.36, () => AUDIO.playAttack('light2')]], swoop: [[0.02, cry('crow_cry')], [0.48, () => AUDIO.playAttack('sprint_attack')]] }
});
