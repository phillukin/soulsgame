'use strict';

// COUCH: local co-op. Two players on one screen, story mode only, never together with online play.
//
// HOW IT WORKS
//   All the game's code is written for one `player` with one set of `keys`. In local co-op those names are lent to one player at a time:
//   asHero(i, f) runs f with `player`, `keys` and the skill shots belonging to player i, then puts everything back.
//   Between such calls `player` is the LEAD: whoever last used something (altar, gate, bag), and always somebody alive if anybody is.
//   eachHero(f) runs f once for every living player. Anything that can hurt, hold or move "the player" must go through it.
//   Alone, both simply run f, so nothing changes.
// DEATH (user's rule): the one who falls waits. When both are down, both come back at the last altar.
// The bag, loot and progress are shared and belong to player 1's save; player 2's gear is kept there too, as `p2`.
const makeHero = () => ({
  x: 0, y: 0, vx: 0, vy: 0, facing: 1, onGround: true, hp: 100, maxHp: 100, stamina: 100, maxStamina: 100, flasks: 5, jumpsRemaining: 2, dropThroughTimer: 0,
  state: 'idle', stateTime: 0, gaitPhase: 0, comboQueued: false, hitApplied: false, slamLanded: false, exhausted: false, sprintLocked: false, invuln: 0,
  furyHitStep: 0, vineTimer: 0, chillTimer: 0, exploded: false, buffs: { redLightning: 0, fire: 0, invisible: 0 },
  gear: { head: 'orc', helmet: null, chest: 1, arms: 1, legs: 1, sword: 0, shield: 's1', weight: 'light' }
});
const couch = { on: false, cur: 0, lead: 0, sets: [null, null], p2: null, pose: null, roam: [0, 0], was: [null, null], apart: 0 };
const NO_CASTS = { projectiles: [], allies: [], quakes: [], boomerang: null, laser: null };

const swapOut = () => ({ body: player, keys, projectiles, allies, quakes: quakeWaves, boomerang: activeBoomerang, laser: activeLaser });
function become(i) {
  if (i === couch.cur) return;
  couch.sets[couch.cur] = swapOut(); const s = couch.sets[i]; couch.cur = i;
  player = s.body; keys = s.keys; projectiles = s.projectiles; allies = s.allies; quakeWaves = s.quakes; activeBoomerang = s.boomerang; activeLaser = s.laser;
}
function asHero(i, f) {
  if (!couch.on || i === couch.cur) return f();
  const was = couch.cur, lead = couch.lead; become(i);
  try { return f(); } finally { if (couch.on) become(was === lead ? couch.lead : was); }
}
const bodyOf = i => (!couch.on || i === couch.cur ? player : couch.sets[i].body);
const mateBody = () => (couch.on ? bodyOf(1 - couch.cur) : null);          // the other one, dead or alive
const upright = c => Boolean(c) && c.state !== 'death' && c.hp > 0;
const mateUp = () => (upright(mateBody()) ? mateBody() : null);
const asMate = f => asHero(1 - couch.cur, f);
const heroBodies = () => (couch.on ? [bodyOf(0), bodyOf(1)] : [player]);
const heroesUp = () => { const l = heroBodies().filter(upright); return l.length ? l : [player]; };
const otherCasts = () => (couch.on ? couch.sets[1 - couch.cur] : NO_CASTS);
const allKeys = () => (couch.on ? [keys, couch.sets[1 - couch.cur].keys] : [keys]);
function eachHero(f) {
  if (!couch.on) { f(); return; }
  const i = couch.cur, up = [i, 1 - i].filter(n => upright(bodyOf(n))); if (!up.length) { f(); return; }
  up.forEach(n => asHero(n, f));
}
// One swing of an enemy can catch both of you, but each only once. startAction() clears `struck`, so a new swing starts clean.
function swingAtHeroes(e, f) {
  if (!couch.on) { f(); return; }
  const got = e.struck || (e.struck = e.hitApplied ? heroBodies() : []);
  eachHero(() => { if (e.struck !== got) return; e.hitApplied = got.includes(player); f(); if (e.struck === got && e.hitApplied && !got.includes(player)) got.push(player); });
  if (e.struck === got) e.hitApplied = got.length > 0;
}
// The same for things that fly or crawl: f() returns true when it has hit
function hitHeroesOnce(o, f) { eachHero(() => { const got = o.got || (o.got = new Set()); if (!got.has(player) && f()) got.add(player); }); }

function setLead(i) { if (!couch.on || !upright(bodyOf(i))) return; couch.lead = i; }

// ---- Starting and stopping ----------------------------------------------------------------------------------------
const canCouch = () => playing() && !partyLive() && !scene && !talk && !gateWalk() && !caveIn.on && player.state !== 'death';
function couchStart() {
  if (couch.on) return true;
  if (partyLive()) { showWorldToast('LEAVE ONLINE MULTIPLAYER FIRST'); return false; }
  if (!canCouch()) { showWorldToast('NOT RIGHT NOW'); return false; }
  stopSeeking(); const two = couch.p2 || (couch.p2 = makeHero()), save = loadAllSaves()[activeSaveSlot];
  Object.assign(two, makeHero(), { maxHp: player.maxHp, hp: player.maxHp, maxStamina: player.maxStamina, stamina: player.maxStamina });
  two.gear = save && save.p2 ? { ...two.gear, ...cleanGear(save.p2) } : { ...two.gear, head: HEAD_ROSTER.find(h => h.id !== player.gear.head).id };
  couch.sets = [null, { body: two, keys: {}, projectiles: [], allies: [], quakes: [], boomerang: null, laser: null }];
  Object.assign(couch, { on: true, cur: 0, lead: 0, roam: [0, 0], was: [null, null], apart: 0, pose: null });
  input.devices = resolveDevices(readPads()); couchGather(); guardWorld(); syncCouchUi(); syncPartyUi(); saveCurrentProgress();
  showWorldToast(deviceOf(1) ? 'PLAYER 2 HAS JOINED' : 'PLAYER 2: PRESS ANY BUTTON ON A CONTROLLER', 3600); return true;
}
function couchStop(text = '') {
  if (!couch.on) return;
  become(0); couch.lead = 0; couch.on = false; couch.sets = [null, null]; clearHeldKeys(); roomEnemies.forEach(e => { e.prey = null; }); quarry = player;
  deathOverlay.classList.toggle('show', player.state === 'death'); syncCouchUi(); syncPartyUi(); saveCurrentProgress(); guardWorld();
  if (text) showWorldToast(text);
}
// The other one beside the lead: a new place, a gate, the end of a film, or left too far behind
function couchGather(exact = false) {
  if (!couch.on) return; const at = player, cam = cameraX;
  asMate(() => {
    if (!upright(player)) { player.x = at.x; player.y = at.y; player.exploded = true; return; } // his body stays behind
    if (exact) Object.assign(player, { x: at.x, y: at.y, vx: 0, vy: 0, onGround: true, facing: at.facing, state: 'idle', stateTime: 0 }); else standBeside(at.x, at.y);
    player.invuln = Math.max(player.invuln, 0.8);
  });
  cameraX = cam; couch.apart = 0; couch.was = [null, null];
}

// ---- Keeping both on one screen ---------------------------------------------------------------------------------
const seenHigh = () => canvas.height / (dpr * viewScale); // how much of the world's height is on screen
const leashLong = () => viewW / Math.max(1, camZoom) - 170;
// Called after a player's own step: the edge of the screen holds whoever walks away from the other
function holdOnScreen(fromX) {
  const m = mateUp(); if (!m || player.puppet || scene) return;
  const far = leashLong(), d = player.x - m.x; if (Math.abs(d) <= far || Math.abs(d) <= Math.abs(fromX - m.x)) return;
  player.x = Math.abs(fromX - m.x) > far ? fromX : m.x + Math.sign(d) * far; player.vx = 0;
}
// Once a frame, before anybody moves
function couchFrame(dt) {
  if (!couch.on) return;
  if (gameMode !== 'story') { couchStop(); return; }
  if (!upright(player) && mateUp()) couch.lead = 1 - couch.cur; // somebody alive always leads
  become(couch.lead);
  const both = heroBodies(); deathOverlay.classList.toggle('show', !both.some(upright));
  if (gameFlowMode !== 'gameplay' || caveIn.on || !both.every(upright)) { couch.apart = 0; couch.was = [null, null]; return; }
  // Too far apart to show, or one of you in a hidden passage: whoever stayed behind is brought to the one who went ahead
  both.forEach((c, i) => { const w = couch.was[i]; couch.roam[i] = couch.roam[i] * Math.exp(-dt * 0.7) + (w ? Math.min(60, Math.abs(c.x - w.x) + Math.abs(c.y - w.y)) : 0); couch.was[i] = { x: c.x, y: c.y }; });
  const [a, b] = both, split = Math.abs(a.x - b.x) > leashLong() + 140 || Math.abs(a.y - b.y) > Math.min(640, seenHigh() - 260) || inPassage(a) !== inPassage(b);
  couch.apart = split ? couch.apart + dt : 0; if (couch.apart < 1.1) return;
  const ahead = couch.roam[0] >= couch.roam[1] ? 0 : 1; if (!both[ahead].onGround) return;
  couch.lead = ahead; become(ahead); couchGather();
}
// Where the camera looks: between the two
function couchFocus() {
  const up = heroesUp(); if (!couch.on || up.length < 2) return { x: player.x, y: player.y };
  const low = Math.max(up[0].y, up[1].y), mid = (up[0].y + up[1].y) / 2;
  return { x: (up[0].x + up[1].x) / 2, y: Math.max(mid, low - (seenHigh() - 60) + VIRTUAL_H * 0.68) }; // nobody's feet below the edge
}
function couchFell() { // called by killPlayer(): somebody is still standing
  if (!couch.on || !mateUp()) return false;
  showWorldToast(`PLAYER ${couch.cur + 1} HAS FALLEN`, 3000); return true;
}

// ---- On screen ----------------------------------------------------------------------------------------------------
const HERO_COLOR = ['#e8cfa6', '#8fc7ff'];
function drawHeroTags() {
  if (!couch.on || scene) return;
  heroBodies().forEach((c, i) => {
    if (!upright(c)) return; ctx.save(); ctx.textAlign = 'center'; ctx.font = '600 17px Georgia, serif'; ctx.fillStyle = HERO_COLOR[i]; ctx.globalAlpha = 0.9; ctx.shadowColor = '#000'; ctx.shadowBlur = 5; ctx.fillText(`P${i + 1}`, c.x, c.y - 186); ctx.restore();
  });
}
const hud2 = { box: document.getElementById('hud2'), hp: document.getElementById('hpBar2'), stam: document.getElementById('stamBar2'), wrap: document.getElementById('stamWrap2') };
function couchHud() {
  if (!couch.on) return; const c = bodyOf(1), down = !upright(c);
  hud2.hp.style.width = `${clamp(c.hp / c.maxHp * 100, 0, 100)}%`; hud2.stam.style.width = `${clamp(c.stamina / c.maxStamina * 100, 0, 100)}%`; hud2.stam.classList.toggle('exhausted', c.exhausted);
  setHudText('stateReadout2', down ? 'FALLEN | WAITING FOR PLAYER 1' : `PLAYER 2 | FLASKS: ${c.flasks}`);
}
function denyStamina2() { hud2.wrap.classList.remove('denied'); void hud2.wrap.offsetWidth; hud2.wrap.classList.add('denied'); }

const couchButtons = [document.getElementById('btnCouch'), document.getElementById('btnPartyCouch')], btnHead2 = document.getElementById('btnHead2');
function syncCouchUi() {
  document.body.classList.toggle('couch', couch.on); hud2.box.classList.toggle('hidden', !couch.on);
  couchButtons.forEach(b => { b.textContent = couch.on ? 'Player 2 Leaves' : 'Add Player 2'; b.classList.toggle('pvp-cancel', couch.on); b.disabled = partyLive(); });
  btnHead2.classList.toggle('hidden', !couch.on); if (couch.on) btnHead2.textContent = 'Player 2 Head: ' + (HEAD_ROSTER.find(h => h.id === bodyOf(1).gear.head) || HEAD_ROSTER[0]).label;
}
couchButtons.forEach(b => b.addEventListener('click', () => {
  AUDIO.unlock(); if (couch.on) { couchStop('PLAYER 2 HAS LEFT'); return; }
  if (couchStart()) { setOptionsOpen(false); setPartyMenuOpen(false); }
}));
btnHead2.addEventListener('click', () => { if (!couch.on) return; const g = bodyOf(1).gear; g.head = HEAD_ROSTER[(HEAD_ROSTER.findIndex(h => h.id === g.head) + 1) % HEAD_ROSTER.length].id; syncCouchUi(); saveCurrentProgress(); });
