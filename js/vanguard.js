'use strict';

// THE HORNED VANGUARD: the mini boss between the Vine-Woven Gallery and the Great Cliff (js/regions/undead-caves.js). User's design: the player's own horned fiend, only bigger,
// in the Lich Champion set (29, legs 19) with the Lich Bone Greatsword (28). He is an ordinary champion (a rig enemy with a `title`: brawl() and champSlam() in js/world-story.js give him his cuts
// and his ground slam) with `brain: 'vanguard'`, which adds two things:
//   RED LIGHTNING    the Orcish Cleaver's Q move (user's rule; the cleaver is what he drops): he holds it up, and for a while every blow of his strikes harder
//   IMPALING CHARGE  the greatsword's: he sinks back, blade levelled (`vg_ready`, the warning), and runs. Whom he meets hangs on the blade and is flung off at the end.
//                    Roll through it, jump over it, block it or parry it. If he meets nobody he stumbles and stands bent double (`vg_skid`): that is the time to hit him
// While he fights, rocks come down from the roof (user's wish): `rockfalls` with his id as the fourth entry (updateRockfall() in js/world-story.js). They hurt him a little too.
// Seen and heard by state and time alone, so in co-op nothing has to be sent; every game judges the blade for its own player.
const VANGUARD = {
  volt: { long: 14, rest: [8, 12], first: 2.2, dmg: 8 },                                    // seconds it lasts, seconds without it, how soon, and what it adds to a blow
  charge: { speed: 690, long: 1.25, past: 190, carry: 0.5, dmg: 13, fling: 16, from: 210, first: [4, 6], rest: [6, 9], hot: [4, 6.5] } // hot: below half health
};
Object.assign(ANIMS, {
  vg_ready: { dur: 0.86, frames: [
    line(0.00, IDLE_KF, 30, -100, -0.55, {}),
    line(0.26, IDLE_KF, -34, -108, 0.02, { hipX: -14, hipY: -82, torsoLean: 0.26, twist: -1, headPitch: -0.16, fgFootX: -44, bgFootX: 34, bgHandX: 54, bgHandY: -112, shieldAng: 0.06 }),
    line(0.52, IDLE_KF, -40, -106, 0.0, { hipX: -17, hipY: -78, torsoLean: 0.32, twist: -1, headPitch: -0.20, fgFootX: -46, bgFootX: 30, bgFootY: GROUND - 12, bgFootAng: -0.25, bgHandX: 54, bgHandY: -110, shieldAng: 0.06 }),
    line(0.68, IDLE_KF, -40, -106, 0.0, { hipX: -17, hipY: -77, torsoLean: 0.33, twist: -1, headPitch: -0.20, fgFootX: -46, bgFootX: 34, bgHandX: 54, bgHandY: -110, shieldAng: 0.06 }),
    line(1.00, IDLE_KF, -44, -105, 0.0, { hipX: -20, hipY: -76, torsoLean: 0.36, twist: -1, headPitch: -0.24, fgFootX: -48, bgFootX: 36, bgHandX: 52, bgHandY: -108, shieldAng: 0.06 })
  ] },
  vg_fling: { dur: 0.62, frames: [
    line(0.00, IDLE_KF, 78, -104, 0.0, { hipX: 10, hipY: -88, torsoLean: 0.42, twist: 0.6, headPitch: -0.2, bgHandX: 40, bgHandY: -112 }),
    line(0.26, IDLE_KF, 104, -122, -0.16, { hipX: 32, hipY: -80, torsoLean: 0.40, twist: 1, headPitch: -0.2, fgFootX: -40, fgFootAng: 0.4, bgFootX: 58, bgHandX: 10, bgHandY: -106, shieldAng: -0.3 }),
    line(0.60, IDLE_KF, 96, -118, -0.12, { hipX: 30, hipY: -82, torsoLean: 0.36, twist: 0.9, headPitch: -0.2, fgFootX: -38, bgFootX: 58, bgHandX: 14, bgHandY: -108, shieldAng: -0.26 }),
    line(1.00, IDLE_KF, 38, -104, -0.48, {})
  ] },
  vg_skid: { dur: 1.45, frames: [
    line(0.00, IDLE_KF, 78, -100, 0.1, { hipX: 14, hipY: -84, torsoLean: 0.50, twist: 0.6, headPitch: -0.1, fgFootX: -40, bgFootX: 52 }),
    line(0.16, IDLE_KF, 58, -60, 0.92, { hipX: 20, hipY: -70, torsoLean: 0.72, twist: 0.6, headPitch: 0.30, fgFootX: -38, fgFootAng: 0.3, bgFootX: 56, bgHandX: 40, bgHandY: -62, shieldAng: 0.3 }),
    line(0.38, IDLE_KF, 56, -66, 0.98, { hipX: 17, hipY: -75, torsoLean: 0.62, twist: 0.5, headPitch: 0.22, fgFootX: -38, bgFootX: 54, bgHandX: 38, bgHandY: -70, shieldAng: 0.24 }),
    line(0.58, IDLE_KF, 58, -60, 0.94, { hipX: 19, hipY: -71, torsoLean: 0.70, twist: 0.5, headPitch: 0.32, fgFootX: -38, bgFootX: 55, bgHandX: 40, bgHandY: -64, shieldAng: 0.3 }),
    line(0.80, IDLE_KF, 56, -66, 0.96, { hipX: 17, hipY: -76, torsoLean: 0.60, twist: 0.4, headPitch: 0.18, fgFootX: -36, bgFootX: 52, bgHandX: 38, bgHandY: -72, shieldAng: 0.2 }),
    line(1.00, IDLE_KF, 34, -100, -0.5, {})
  ] }
});
for (const k of ['vg_ready', 'vg_fling', 'vg_skid']) ANIMS[k].frames = ANIMS[k].frames.map(f => ({ ...f, twoHand: 1 })); // both hands on the greatsword
// The charge is a thrust: Light 3's arm (thrustArm() in js/combat-ik.js; user's rule), one hand on the blade from the coil to the throw
for (const k of ['vg_ready', 'vg_fling']) ANIMS[k].frames = ANIMS[k].frames.map((f, i, l) => ({ ...f, twoHand: (k === 'vg_ready' ? i : i - l.length + 1) ? 0 : 1 }));
ANIMS.vg_ready.hand = { all: true, cut: [2, 2], keys: [armKey(ANIMS.vg_ready.frames[0]), [0.28, 1.50, 53, -0.04], [0.60, 1.56, 50, 0], [1, 1.60, 49, 0]] };
ANIMS.vg_fling.hand = { all: true, cut: [2, 2], keys: [[0, 0.68, 69.5, 0], [0.26, 0.56, 69.6, -0.12], [0.58, 0.64, 69, -0.10], [0.80, 0.70, 60, -0.80], armKey(ANIMS.vg_fling.frames[3])] };
for (const k of ['vg_ready', 'vg_fling']) { compileFlow(ANIMS[k]); compileHand(ANIMS[k]); }
HOLDERS.vg_fling = 0.17; // on the blade until here, then thrown (throwOff() in js/greatsword-arts.js)
const VANGUARD_STATES = new Set(['q_buff', 'vg_ready', 'ga_charge', 'vg_fling', 'vg_skid']);

// What is seen and heard of it, on every screen: `at` a moment of a state
function vanguardCues(e, dt) {
  if (e.buffs.redLightning > 0) e.buffs.redLightning = e.hp > 0 ? Math.max(0, e.buffs.redLightning - dt) : 0;
  const was = e.cueAt || { st: '', t: -1 }, t = e.stateTime, from = was.st === e.state && was.t <= t ? was.t : -1, f = e.facing, z = e.size; e.cueAt = { st: e.state, t };
  if (!VANGUARD_STATES.has(e.state) || Math.abs(e.x - player.x) > 1700) return; const at = q => from < q && t >= q;
  if (e.state === 'q_buff') {
    if (at(0.02)) AUDIO.playUnique(2);
    if (at(0.36)) { e.buffs.redLightning = VANGUARD.volt.long; shake = Math.max(shake, 9); spawnParticles(e.x + f * 20, e.y - 215 * z * 0.8, '#ff3b2a', 30, 330); spawnDust(e.x, e.y, 1, 6, 1.4); spawnDust(e.x, e.y, -1, 6, 1.4); }
  } else if (e.state === 'vg_ready') {
    if (at(0.03)) AUDIO.playGs('war_shout', 0.9, 0.6); for (const q of [0.24, 0.50]) if (at(q)) { AUDIO.playGs('drag', 1.25, 0.4); spawnDust(e.x - f * 40, e.y, -f, 7, 1.3); shake = Math.max(shake, 2); }
  } else if (e.state === 'ga_charge') {
    if (at(0)) { AUDIO.playGs('charge_rush', 0.9); shake = Math.max(shake, 6); } if (((t * 16) | 0) !== ((Math.max(0, from) * 16) | 0)) spawnDust(e.x - f * 34, e.y, -f, 4, 1.4);
  } else if (e.state === 'vg_fling') { if (at(0.15)) { AUDIO.playGs('thrust', 0.85); shake = Math.max(shake, 8); } }
  else if (at(0.02)) { AUDIO.playGs('drag', 0.8, 0.7); for (let i = 0; i < 3; i++) spawnDust(e.x + f * 30 * i, e.y, f, 7, 1.8); shake = Math.max(shake, 6); }
}
// The levelled blade against `player`
function vanguardBlow(e) {
  if (e.state !== 'ga_charge' || e.stateTime < 0.10 || e.hitApplied || invading() || player.state === 'death' || player.invuln > 0 || player.skewer || wallBetween(e, player)) return;
  const f = e.facing, z = e.size, C = VANGUARD.charge, a = e.x + f * 10, b = e.x + f * 185 * z, at = boxTouch(player, Math.min(a, b), e.y - 124 * z, Math.max(a, b), e.y - 58 * z); if (!at) return;
  e.hitApplied = true; at.dx = f; const facing = player.facing === -f;
  if (isParrying(player) && facing) { parryStun(e, player); return; }
  if (player.state === 'block' && facing) { spendGuard(true); player.vx = f * 420; AUDIO.playAttack('block'); bladeClash(e, player, true); shake = Math.max(shake, 10); e.halted = true; return; }
  player.hp = Math.max(0, player.hp - softened(Math.round(C.dmg * e.power) + (e.buffs.redLightning > 0 ? VANGUARD.volt.dmg : 0), false, foeSplit(e))); AUDIO.playGs('impale'); bladeBite(e, player, at, true); shake = Math.max(shake, 13); kickCamera(f * 12, 0, 0.012);
  if (player.hp <= 0) { killPlayer(); return; }
  if (canToss(player)) { suffer(player, 'skewer', e); if (!e.rode) e.rode = e.stateTime; } else { startAction(player, 'hurt_heavy'); player.vx = f * 420; e.halted = true; }
}
// On the host, and alone: decides and moves. True: he is busy with one of his own moves
function vanguardStep(e, dt, adx, ddx) {
  vanguardCues(e, dt); const C = VANGUARD.charge, V = VANGUARD.volt, st = e.state, t = e.stateTime, pick = ([a, b]) => a + Math.random() * (b - a), go = s => { startAction(e, s); e.rode = 0; e.halted = false; };
  if (!e.awake) { e.fight = 0; return false; }
  if (!e.fight) { e.fight = 0.001; e.voltAt = V.first; e.chargeAt = pick(C.first); } e.fight += dt * bossPace();
  if (!VANGUARD_STATES.has(st)) {
    if (!['idle', 'walk'].includes(st) || !e.onGround || e.vineTimer > 0 || quarry.state === 'death') return false; const level = Math.abs(quarry.y - e.y) < 200;
    if (e.fight >= e.chargeAt && level && adx > C.from && adx < 900) { e.facing = ddx >= 0 ? 1 : -1; e.vx = 0; go('vg_ready'); return true; }
    if (e.fight >= e.voltAt && !(e.buffs.redLightning > 0) && adx > 150) { e.vx = 0; e.voltAt = e.fight + V.long + pick(V.rest); go('q_buff'); return true; }
    if (e.fight >= e.chargeAt + 1.2 && level && adx <= C.from) { // too close to run: he gives ground first
      const back = -Math.sign(ddx || 1), room = back < 0 ? e.x - e.minX : e.maxX - e.x; if (room > 60) { e.facing = -back; e.state = 'walk'; e.vx = back * e.speed * 1.15 * hobble(e); e.gaitPhase = (e.gaitPhase + 1 - (Math.abs(e.vx) * dt) / 121.43 % 1) % 1; return true; }
    }
    return false;
  }
  const f = e.facing;
  if (st === 'vg_ready') { e.vx = t < 0.3 ? -f * 60 : 0; if (t < 0.55) e.facing = ddx >= 0 ? 1 : -1; if (t >= ANIMS.vg_ready.dur) { go('ga_charge'); e.goal = quarry.x + e.facing * C.past; } return true; }
  if (st === 'ga_charge') {
    swingAtHeroes(e, () => vanguardBlow(e)); if (e.state !== 'ga_charge') { e.vx = 0; e.chargeAt = e.fight + pick(C.rest); return true; } // parried
    e.vx = f * C.speed * smoothstep(t / 0.16) * hobble(e);
    const edge = f < 0 ? e.x <= e.minX + 8 : e.x >= e.maxX - 8, over = e.rode ? t - e.rode > C.carry : e.halted || (t > 0.4 && (e.x - e.goal) * f > 0) || t > C.long;
    if (over || edge) { const got = e.rode; e.chargeAt = e.fight + pick(e.hp < e.maxHp / 2 ? C.hot : C.rest); go(got ? 'vg_fling' : 'vg_skid'); e.vx = f * (got ? 90 : 260); }
    return true;
  }
  e.vx *= Math.pow(st === 'vg_skid' ? 0.02 : 0.002, dt);
  if (t >= ANIMS[st].dur) { e.state = 'idle'; e.stateTime = 0; e.hitApplied = false; e.aiTimer = Math.max(e.aiTimer, st === 'q_buff' ? 0.2 : 0.45); }
  return true;
}
// A guest's copy: the host moves him, the blow and the show are this game's own
function vanguardPuppet(e, dt) { vanguardCues(e, dt); vanguardBlow(e); }
