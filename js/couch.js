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
// CHARACTERS (user's rule): player 2 is a new character or one from any save except player 1's. `couch.slot` is his save slot.
//   The world, altars and story are player 1's. Gear, bag, loot and boss kills are each one's own: what either picks up, both get.
//   With no slot free he can still play as a guest, kept inside player 1's save as `p2` (couch.slot is null).
const makeHero = () => ({
  x: 0, y: 0, vx: 0, vy: 0, facing: 1, onGround: true, hp: 100, maxHp: 100, stamina: 100, maxStamina: 100, flasks: 5, jumpsRemaining: 2, dropThroughTimer: 0,
  state: 'idle', stateTime: 0, gaitPhase: 0, comboQueued: false, hitApplied: false, slamLanded: false, exhausted: false, sprintLocked: false, invuln: 0,
  furyHitStep: 0, vineTimer: 0, chillTimer: 0, exploded: false, buffs: { redLightning: 0, fire: 0, invisible: 0 },
  gear: { head: 'orc', helmet: null, chest: 1, arms: 1, legs: 1, sword: 0, shield: 's1', weight: 'light' }
});
const couch = { on: false, cur: 0, lead: 0, sets: [null, null], p2: null, pose: null, roam: [0, 0], was: [null, null], apart: 0, slot: null, loot: new Set(), bosses: new Set() };
const NO_CASTS = { projectiles: [], allies: [], quakes: [], boomerang: null, laser: null };

const swapOut = () => ({ body: player, keys, projectiles, allies, quakes: quakeWaves, boomerang: activeBoomerang, laser: activeLaser, owned: ownedInventory });
function become(i) {
  if (i === couch.cur) return;
  couch.sets[couch.cur] = swapOut(); const s = couch.sets[i]; couch.cur = i;
  player = s.body; keys = s.keys; projectiles = s.projectiles; allies = s.allies; quakeWaves = s.quakes; activeBoomerang = s.boomerang; activeLaser = s.laser; ownedInventory = s.owned;
}
function asHero(i, f) {
  if (!couch.on || i === couch.cur) return f();
  const was = couch.cur, lead = couch.lead; become(i);
  try { return f(); } finally { if (couch.on) become(was === lead ? couch.lead : was); }
}
const bodyOf = i => (!couch.on || i === couch.cur ? player : couch.sets[i].body);
const bagOf = i => (!couch.on || i === couch.cur ? ownedInventory : couch.sets[i].owned);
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

// Loot lies there until everybody on this screen has it
const lootGone = id => collectedLootIds.has(id) && (!couch.on || couch.loot.has(id));

function setLead(i) { if (!couch.on || !upright(bodyOf(i))) return; couch.lead = i; }

// ---- Starting and stopping ----------------------------------------------------------------------------------------
const canCouch = () => playing() && !partyLive() && !scene && !talk && !gateWalk() && !caveIn.on && player.state !== 'death';
function couchReady() {
  if (partyLive()) { showWorldToast('LEAVE ONLINE MULTIPLAYER FIRST'); return false; }
  if (!canCouch()) { showWorldToast('NOT RIGHT NOW'); return false; }
  return true;
}
const guestOf = save => (save && save.p2 && typeof save.p2 === 'object' ? save.p2 : null);
const copyOf = o => JSON.parse(JSON.stringify(o));
// slot: a save slot, or null for the guest in player 1's save. head: makes a new character, else the saved one is loaded.
function couchStart(slot, head = '') {
  if (couch.on) return true;
  if (!couchReady() || slot === activeSaveSlot) return false;
  const saves = loadAllSaves(), old = slot === null ? guestOf(saves[activeSaveSlot]) : saves[slot]; if (head ? slot !== null && old : !old) return false;
  const who = head ? createSaveObject(head) : slot !== null ? old : { gear: old, owned: old.owned || copyOf(ownedInventory || makeStarterInventory()), collectedLoot: old.loot || [...collectedLootIds] }; // guests from v3.63 shared player 1's bag
  stopSeeking(); const two = couch.p2 || (couch.p2 = makeHero());
  Object.assign(two, makeHero(), { maxHp: player.maxHp, hp: player.maxHp, maxStamina: player.maxStamina, stamina: player.maxStamina });
  two.gear = cleanGear(who.gear); const owned = who.owned || makeStarterInventory();
  couch.sets = [null, { body: two, keys: {}, projectiles: [], allies: [], quakes: [], boomerang: null, laser: null, owned }];
  Object.assign(couch, { on: true, cur: 0, lead: 0, roam: [0, 0], was: [null, null], apart: 0, pose: null, slot, loot: new Set(who.collectedLoot || []), bosses: new Set(who.bosses || []) });
  requestPacks(ownedPacks(owned)); input.devices = resolveDevices(readPads()); couchGather(); guardWorld(); syncCouchUi(); syncPartyUi(); saveCurrentProgress();
  showWorldToast(deviceOf(1) ? 'PLAYER 2 HAS JOINED' : 'PLAYER 2: PRESS ANY BUTTON ON A CONTROLLER', 3600); return true;
}
function couchStop(text = '') {
  if (!couch.on) return;
  saveCurrentProgress(); // while player 2 is still here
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
  if (couchReady()) { setOptionsOpen(false); setPartyMenuOpen(false); setCouchPickOpen(true); }
}));

// ---- Choosing player 2's character --------------------------------------------------------------------------------
const couchPickModal = document.getElementById('couchPickModal'), couchSlotList = document.getElementById('couchSlotList');
const couchPickOpen = () => !couchPickModal.classList.contains('hidden');
function setCouchPickOpen(open) { couchPickModal.classList.toggle('hidden', !open); if (open) { clearHeldKeys(); renderCouchSlots(); } syncGameFlow(); }
function renderCouchSlots() {
  const saves = loadAllSaves(), full = [0, 1, 2].every(i => i === activeSaveSlot || saves[i]), guest = guestOf(saves[activeSaveSlot]);
  const headName = id => (HEAD_ROSTER.find(h => h.id === id) || { label: String(id) }).label, make = (tag, cls, text = '') => { const el = document.createElement(tag); el.className = cls; el.textContent = text; return el; };
  const row = (title, note, buttons) => {
    const r = make('div', 'save-slot party-row'), meta = make('div', 'save-slot-meta'), acts = make('div', 'party-actions'); meta.append(make('div', 'save-slot-title', title), make('span', '', note));
    buttons.forEach(([text, go, cls = 'pvp-find']) => { const b = make('button', 'btn ' + cls, text); b.type = 'button'; if (go) b.addEventListener('click', () => go(b)); else b.disabled = true; acts.append(b); });
    r.append(meta, acts); return r;
  };
  const load = slot => { setCouchPickOpen(false); couchStart(slot); }, create = slot => { setCouchPickOpen(false); openCouchCreation(slot); };
  const rows = [0, 1, 2].map(i => {
    const s = saves[i];
    if (i === activeSaveSlot) return row(`Slot ${i + 1}: ${headName(player.gear.head)}`, 'Player 1 is playing this character.', [['In Use', null, '']]);
    return s ? row(`Slot ${i + 1}: ${headName(s.gear ? s.gear.head : s.head)}`, `${(findRegion(s.roomId) || START_REGION).name} • Saved ${s.updatedAt}`, [['Load', () => load(i)]]) : row(`Slot ${i + 1}: Empty`, 'Make a new character. It is saved in this slot.', [['New Character', () => create(i)]]);
  });
  const again = b => { if (b.dataset.sure) { create(null); return; } b.dataset.sure = '1'; b.textContent = 'Replace Guest?'; }; // the first press only asks
  if (guest) rows.push(row(`Guest: ${headName(guest.head)}`, "Kept inside player 1's save, without a slot of its own.", [['Load', () => load(null)], ...(full ? [['New Character', again, 'pvp-cancel']] : [])]));
  else if (full) rows.push(row('Guest', "All slots are taken. A guest is kept inside player 1's save instead.", [['New Character', () => create(null)]]));
  couchSlotList.replaceChildren(...rows);
}
document.getElementById('btnCouchPickClose').addEventListener('click', () => setCouchPickOpen(false));
btnHead2.addEventListener('click', () => { if (!couch.on) return; const g = bodyOf(1).gear; g.head = HEAD_ROSTER[(HEAD_ROSTER.findIndex(h => h.id === g.head) + 1) % HEAD_ROSTER.length].id; syncCouchUi(); saveCurrentProgress(); });
