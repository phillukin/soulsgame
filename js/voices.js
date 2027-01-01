'use strict';

// VOICES AND FOOTSTEPS: grunts, cries and death rattles of everybody drawn as a figure (bandits, undead, players). Creatures only cry out and die here (BEASTS); their attacks sound where they are made.
//
// HOW IT WORKS: fighterVoices() runs once a frame (from updateGhostArts()) and only looks: health that fell is a cry, a swing that began is a grunt.
// So every way of being hurt counts, and online nothing has to be sent. The files are listed in VOICE_SFX (js/audio.js): a voice without files stays silent,
// and starts to sound by itself once its files are listed there.

const VOICE = { ouch: 8, hard: 28, gap: 0.26 }; // damage that makes him cry out (burning and bleeding take less), damage that knocks the wind out of him, seconds between two cries
// When in a swing he grunts, in seconds, and how often
const HERO_GRUNTS = {
  light3: [0.14, 0.5], heavy: [0.34, 1], crouch_heavy: [0.28, 1], jump_heavy: [0.12, 1], sprint_heavy: [0.32, 1], sprint_attack: [0.12, 0.6],
  gs_light2: [0.20, 0.5], gs_light3: [0.12, 0.5], gs_heavy: [0.36, 1], gs_lift: [0.45, 1], gs_rise: [0.30, 1], gs_drag: [0.30, 1], gs_leap: [0.08, 1], gs_hurl: [0.14, 1],
  mc_smash: [0.04, 1], mc_heavy: [0.38, 1], mc_bat: [0.20, 1], mc_ram: [0.24, 1], mc_dive: [0.12, 1], mc_whirl: [0.26, 1], sp_light3: [0.24, 1], sp_dash: [0.01, 1], sp_vault: [0.10, 0.7], sp_throw: [0.42, 1], sp_airthrow: [0.36, 1]
};
const mobGrunt = st => (st === 'light1' || st === 'light2' || st === 'gs_light1' || st === 'gs_low' ? [0.06, 0.5] : ['light3', 'heavy', 'bow_kick'].includes(st) || (MOB_HEAVY.has(st) && st !== 'mc_smash') || st === 'mc_charge' ? [0.10, 0.9] : null);
const pitchOf = e => (/^woman/.test((e.gear && e.gear.head) || '') ? 1.24 : 1) * (e.title ? 0.84 : 1); // women higher, a champion deeper
const BODY_DOWN = 0.90, BEAST_CRIES = { dive: [0.04, 0.8], slam: [0.05, 0.8] }; // when a dying man reaches the ground. A bat before it dives, a spider before it slams
const voiceOf = new WeakMap(); // body -> { hp, maxHp, st, t, cried, asked }

function speak(who, e, what) { if (BORROWED[who + '_cry']) return beastVoice(`${who}_${what}`, (e.size > 1.1 ? 0.88 : 1) * (0.95 + Math.random() * 0.1)); return AUDIO.playVoice(`${who}_${what}`, pitchOf(e) * (0.95 + Math.random() * 0.1)); }
function listenTo(e, who) {
  let v = voiceOf.get(e); const t = e.stateTime || 0;
  if (!v) { voiceOf.set(e, { hp: e.hp, maxHp: e.maxHp, st: e.state, t: 99, cried: -9, up: Boolean(e.awake) }); return; }
  const lost = v.maxHp === e.maxHp ? v.hp - e.hp : 0, wasUp = v.hp > 0; v.hp = e.hp; v.maxHp = e.maxHp; // health rescaled for co-op is no wound
  if (v.st !== e.state || t < v.t - 0.15) { v.st = e.state; v.t = -1; }
  const from = v.t; v.t = Math.max(from, t); if (!near(e.x)) return;
  if (wasUp && e.hp <= 0) { v.cried = fxClock; if (!e.exploded || e.kind === 'dread') speak(who, e, 'death'); else if (!e.kind) speak(who, e, 'hurt_heavy') || speak(who, e, 'hurt'); return; } // blown to pieces: cut short
  if (!e.kind && !e.exploded && e.state === 'death' && from >= 0 && from < BODY_DOWN && t >= BODY_DOWN) AUDIO.playWorld('body_fall', (e.title ? 0.86 : 1) * (0.95 + Math.random() * 0.1)); // he reaches the ground
  if (e.hp <= 0) return;
  const wakes = Boolean(e.awake) && !v.up, half = Boolean(e.title) && !e.kind && !v.half && e.hp < e.maxHp / 2; v.up = Boolean(e.awake); if (half) v.half = true;
  if (half || (wakes && !(fxClock - v.called < 8))) { v.called = fxClock; e.title && !e.kind ? AUDIO.playVoice('king_cry') : speak(who, e, 'cry'); return; } // he has seen you; a champion roars again at half health
  if (lost >= VOICE.ouch && fxClock - v.cried > VOICE.gap) { v.cried = fxClock; if (!(lost >= VOICE.hard && speak(who, e, 'hurt_heavy'))) speak(who, e, 'hurt'); return; }
  const g = who === 'hero' ? !drakeOn(e) && HERO_GRUNTS[e.state] : e.kind ? BEAST_CRIES[e.state] : mobGrunt(e.state);
  if (g && g[0] > from && t >= g[0] && t < g[0] + 0.25 && Math.random() < g[1]) speak(who, e, e.kind ? 'cry' : 'attack');
}

// ---- What a blow sounds like: whom it strikes, and with what. For AUDIO.playHit() ----
const STABS = /^(q_thrust|gs_heavy|sp_(light1|light2|dash|poke|airpoke|slide))$/, BLUNT = /^(mc_kick|mc_bull|bow_kick|bow_upper|sp_vault)$/;
function hitFeel(e, by, o = {}) {
  const st = (o.contact && by && by.state) || '', shot = o.hitKind === 'arrow' || o.hitKind === 'spear';
  return { shell: e.kind === 'spider', bones: e.kind === 'bat' || Boolean(e.gear && e.gear.head === 'undead_skull'), how: BLUNT.test(st) ? 'blunt' : shot || STABS.test(st) || o.fate === 'skewer' ? 'stab' : o.contact && by && by.gear && holds(by) === 'mace' ? 'mace' : '', pulled: /^(q_|sp_)/.test(st) };
}

// ---- Footsteps and rungs: heard when a foot comes down in the picture. Yours, other players', and enemies close by ----
const footOf = new WeakMap(); // body -> { p: phase, st, y }. A foot lands at phase 0, the other at 0.5: evalLegWalk(), evalLegRun()
const WOODEN = new Set(['forest_bough', 'forest_deck', 'forest_prop']), EARTHEN = new Set(['forest']);
function groundKind(x, y) {
  const P = inPassage({ x, y }) && passageAt(x); if (P) return flesh(P, x) ? 'flesh' : 'stone'; if (gameMode !== 'story') return 'stone';
  const f = activeRegion.platforms.find(q => x >= q.x - 14 && x <= q.x + q.w + 14 && Math.abs(q.y - y) < 10); if (f && WOODEN.has(f.style)) return 'wood';
  if (activeRegion.tunnelCopy && x > MOUTH_ART.x + 760) return 'stone'; return (f ? EARTHEN.has(f.style) : activeRegion.forest) ? 'grass' : 'stone';
}
function footsteps(e, far) {
  const v = footOf.get(e), p = e.gaitPhase || 0; footOf.set(e, { p, st: e.state, y: e.y }); if (!v || Math.abs(e.x - player.x) > far) return;
  if (v.st !== e.state || (e.state !== 'walk' && e.state !== 'run')) return;
  if (e.state === 'walk' && gameMode === 'story' && Math.abs(e.y - v.y) > 0.5 && (activeRegion.ladders || []).some(l => Math.abs(e.x - l.x) < 42 && e.y > l.yTop && e.y < l.yBottom)) { if (Math.floor(e.y / 58) !== Math.floor(v.y / 58)) AUDIO.playWorld('ladder', 0.92 + Math.random() * 0.16); return; }
  if (e.onGround === false || p === v.p) return; const d = (p - v.p + 1) % 1; if (d > 0.5) return; // walking backwards, or a jump of the clock
  if (Math.floor(v.p * 2) !== Math.floor((v.p + d) * 2)) AUDIO.playWorld(`step_${groundKind(e.x, e.y)}`, (e.state === 'run' ? 1.06 : 0.96) + (Math.random() - 0.5) * 0.14, e.state === 'run' ? 1 : 0.8);
}
// ---- A click on anything that can be pressed in a menu ----
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('button, .btn'); if (b && !b.disabled && (MENU_IDS.some(id => document.getElementById(id).contains(b)) || b.classList.contains('dialogue-choice'))) AUDIO.playWorld('menu_click'); }, true);

const BEASTS = { bat: 'bat', redwhelp: 'whelp', dread: 'sangrath', spider: 'spider', bear: 'bear', hound: 'hound', crow: 'crow' }; // a cry without files yet stays silent
function fighterVoices() {
  artBodies().forEach(e => { listenTo(e, 'hero'); if (!drakeOn(e)) footsteps(e, 1200); });
  const mobs = gameMode === 'story' ? roomEnemies : pvpOn() || !enemy.enabled ? [] : [enemy];
  if (gameMode === 'story') [...roomEnemies, ...regionBosses].forEach(e => { if (BEASTS[e.kind]) listenTo(e, BEASTS[e.kind]); });
  if (gameMode === 'story') regionBosses.forEach(e => { if (!e.kind && /^gravewarden/.test(e.id)) listenTo(e, 'gravewarden'); }); // his rematch will find his voice ready
  mobs.forEach(e => { if (!e.kind && e.gear) { listenTo(e, e.gear.head === 'undead_skull' ? 'undead' : 'bandit'); if (e.hp > 0) footsteps(e, 420); } });
}
