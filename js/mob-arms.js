'use strict';

// ENEMIES WITH OTHER WEAPONS: greatswords, bows and maces in the hands of bandits and undead (js/world-story.js moves them).
// Give a rig enemy in a region file `sword: <weapon number>` (js/weapons.js: 16-30 greatswords, 31-45 bows, 46-60 maces) and he fights with it, on the player's own animations.
//   tempo: how fast his moves run compared with yours, so each can be read and answered    reach: how near he comes    then: what may follow on
// Everybody can still be parried, blocked and rolled through; an arrow can be cut out of the air with a parry.
const MOB_ARMS = {
  greatsword: { reach: 190, rest: 1.9, tempo: 0.74, light: ['gs_light1', 'gs_low'], heavy: ['gs_heavy', 'gs_rise'], then: { gs_light1: ['gs_light2', 0.4] } },
  mace: { reach: 150, rest: 1.7, tempo: 0.80, light: ['mc_upper', 'mc_heavy'], heavy: ['mc_charge'], then: { mc_heavy: ['mc_bat', 0.45] } },
  bow: { reach: 640, rest: 1.5, tempo: 1, near: 150, flee: 260 }
};
const MOB_DMG = { gs_light1: 20, gs_light2: 22, gs_low: 16, gs_heavy: 30, gs_rise: 28, mc_upper: 16, mc_heavy: 26, mc_bat: 22, mc_smash: 30, bow_kick: 10 };
const MOB_HEAVY = new Set(['gs_heavy', 'gs_rise', 'gs_light2', 'mc_heavy', 'mc_bat', 'mc_smash']);
const MOB_BOW = { draw: 1.05, speed: 900, fall: 420, dmg: 14 };
const armsOf = e => (!e.kind && !e.pid && e.gear ? MOB_ARMS[holds(e)] : null) || null;
const mobSwings = st => MOB_DMG[st] !== undefined || st === 'mc_charge' || st === 'bow_draw' || st === 'bow_loose';
const mobTempo = e => (mobSwings(e.state) ? (armsOf(e) || { tempo: 1 }).tempo : 1);
const pickOf = l => l[Math.floor(Math.random() * l.length)];
const swingSound = st => { if (st.startsWith('gs_')) AUDIO.playGs('swing', 0.9 + Math.random() * 0.15, 0.7); else if (st === 'bow_draw') AUDIO.playAttack('bow_draw'); else if (st === 'bow_kick') AUDIO.playAttack('roll'); else if (st.startsWith('mc_') && st !== 'mc_charge') AUDIO.playAttack(st === 'mc_smash' ? 'whoosh' : MOB_HEAVY.has(st) ? 'heavy' : 'light2'); };
function mobSwing(e, st) { startAction(e, st); e.facing = quarry.x >= e.x ? 1 : -1; e.shot = false; swingSound(st); }
// What he begins when his moment has come; the plain sword keeps light1 and heavy
function mobAttack(e, heavy) { const A = armsOf(e); mobSwing(e, A.light ? pickOf(heavy ? A.heavy : A.light) : 'bow_kick'); }

// Once a frame while he swings, on the host and alone. True: he is busy with it
function mobArmStep(e, dt, adx) {
  const st = e.state, A = armsOf(e); if (!A || !mobSwings(st)) return false; const t = e.stateTime, a = ANIMS[st], m = MOVES[st] || {}, u = t / a.dur, near = m.near || 90;
  if (st === 'bow_draw') { e.vx = 0; if (t < MOB_BOW.draw - 0.25) e.facing = quarry.x >= e.x ? 1 : -1; if (t >= MOB_BOW.draw) { mobArrow(e); startAction(e, 'bow_loose'); } return true; }
  if (st === 'mc_charge') { e.vx *= Math.pow(0.002, dt); if (t < 0.5) e.facing = quarry.x >= e.x ? 1 : -1; if (t > 0.62) mobSwing(e, 'mc_smash'); return true; } // held over the shoulder: the warning
  const d = m.drive; if (d && u > d[0] && u < d[1] && adx > near) e.vx = e.facing * d[2] * 0.62; else e.vx *= Math.pow(0.002, dt);
  swingAtHeroes(e, () => mobArmBlow(e)); if (e.state !== st) return true; // parried
  if (t >= a.dur && e.onGround) { const next = ((e.def && e.def.then) || A.then || {})[st]; if (next && adx < A.reach + 40 && Math.random() < next[1]) mobSwing(e, next[0]); else { e.state = 'idle'; e.stateTime = 0; e.hitApplied = false; } }
  return true;
}
// His blow against you. In co-op every game judges it for its own player
function mobArmBlow(e) {
  const st = e.state, dmg0 = MOB_DMG[st]; if (!dmg0 || e.hitApplied || invading() || wallBetween(e, player) || player.state === 'death' || player.invuln > 0) return;
  const a = ANIMS[st], m = MOVES[st], A = m.area, f = e.facing; let at = null;
  if (A) { if (e.stateTime < A[4] || e.stateTime > A[5]) return; at = boxTouch(player, Math.min(e.x + f * A[0], e.x + f * A[2]), e.y + A[1], Math.max(e.x + f * A[0], e.x + f * A[2]), e.y + A[3]); }
  else if (e.rig && e.rig.active && e.stateTime <= a.dur * (a.contact + 0.24)) at = meleeContact(e, player); if (!at) return;
  e.hitApplied = true; const heavy = MOB_HEAVY.has(st), dmg = Math.round(dmg0 * (e.power || 1));
  if (isParrying(player) && player.facing !== f) { parryStun(e, player); return; }
  if (player.state === 'block' && player.facing !== f) { spendGuard(heavy); player.vx = f * (heavy ? 210 : 120); AUDIO.playAttack('block'); bladeClash(e, player, heavy); return; }
  player.hp = Math.max(0, player.hp - softened(dmg, false, foeSplit(e))); AUDIO.playHit(st.startsWith('gs_') ? 'gs' : heavy ? 'heavy' : 'light1', { how: st === 'bow_kick' ? 'blunt' : st.startsWith('mc_') ? 'mace' : '' }); bladeBite(e, player, at, heavy);
  if (player.hp <= 0) killPlayer(); else { startAction(player, heavy ? 'hurt_heavy' : 'hurt_light'); player.vx = f * (heavy ? 260 : 130); shake = Math.max(shake, heavy ? 9 : 4); }
}
// Archers: hold their distance, kick whoever gets close, step back when there is room. True: he has decided what to do
function mobArcher(e, dt, ddx, adx, spd) {
  const A = armsOf(e); if (!A || !A.near) return false; const back = -Math.sign(ddx || 1), room = back < 0 ? e.x - e.minX : e.maxX - e.x;
  if (adx < A.near && e.aiTimer <= 0.5) { mobSwing(e, 'bow_kick'); e.aiTimer = 1.1 + Math.random() * 0.5; return true; }
  if (e.aiTimer <= 0 && adx >= A.near * 0.8) { mobSwing(e, 'bow_draw'); e.vx = 0; e.aiTimer = A.rest * (0.8 + Math.random() * 0.7); return true; }
  if (adx < A.flee && room > 30) { e.state = 'walk'; e.vx = back * spd * 0.8; e.gaitPhase = (e.gaitPhase + 1 - (spd * 0.8 * dt) / 121.43 % 1) % 1; return true; } // walking backwards, eyes on you
  if (adx > A.reach) return false; e.vx *= Math.pow(0.002, dt); e.state = 'idle'; return true;
}
// Arrows fly with the acid (js/creatures.js): same steps, same packets, but `arrow` is the bow they came from
function mobArrow(e) {
  const f = e.facing, x = e.x + f * 62, y = e.y - 128, dx = quarry.x + clamp(quarry.vx || 0, -160, 160) * 0.2 - x, T = clamp(Math.abs(dx) / MOB_BOW.speed, 0.12, 1.1), dy = quarry.y - 96 - y;
  const shot = { arrow: e.gear.sword, x, y, vx: f * Math.max(500, Math.min(MOB_BOW.speed, Math.abs(dx) / T)), vy: clamp(dy / T - MOB_BOW.fall * T / 2, -560, 560), g: MOB_BOW.fall, life: 2.2, hide: 0, dmg: Math.round(MOB_BOW.dmg * (e.power || 1)), by: e.id };
  acidShots.push(shot); tellAll({ k: 'acid', a: shot }); if (Math.abs(e.x - player.x) < 1500) AUDIO.playAttack('bow_loose');
}
const arrowsDown = []; // the ones stuck in the ground
function arrowLands(a, floor) { AUDIO.playAttack('arrow_hit'); spawnDust(a.x, a.y, Math.sign(a.vx) || 1, 3, 0.6); if (floor !== null) { arrowsDown.push({ kind: 'arrow', w: a.arrow, x: a.x, y: floor + 2, ang: Math.atan2(a.vy, a.vx), stuck: true, life: 4 }); if (arrowsDown.length > 12) arrowsDown.shift(); } }
function drawMobArrows(dt) {
  acidShots.forEach(a => { if (!a.arrow) return; ctx.save(); drawMissile({ kind: 'arrow', w: a.arrow, x: a.x, y: a.y, vx: a.vx, vy: a.vy }); ctx.restore(); });
  for (let i = arrowsDown.length - 1; i >= 0; i--) { const p = arrowsDown[i]; if ((p.life -= dt) <= 0) { arrowsDown.splice(i, 1); continue; } ctx.save(); drawMissile(p); ctx.restore(); }
}
