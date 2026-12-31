'use strict';

// STATS: levels, cinder, mana, what weapons and armor weigh, ask for and give. Story mode only: the arena stays even, everybody there is the same (evenField()),
// except that uniques cost mana there too, which comes back faster.
//
// THE USER'S RULES
//   Levels: Old Maren at the camp explains them, and only then do shrines offer them. Each costs cinder, more every time, and is one point in one of the five stats.
//   Cinder: from every kill. Dying drops all of it where you fell; die again before you are back there and it is gone.
//   Mana: every unique costs mana and a little stamina. It comes back VERY slowly; intelligence makes the pool bigger and quickens it, up to a cap, so uniques can never be spammed.
//   Weapons: ask for strength, dexterity, or some of both. Too weak for one: it still swings, but slowly, for little damage, without scaling, and its unique does not work.
//     Damage and armor come in three kinds: blunt, piercing, slashing. High base damage goes with low scaling and the other way round. Later in the list: asks for more, gives more.
//   Armor: the heavier, the more of it. The closer the load comes to what you can carry, the slower and shorter the roll.
//
// WHERE IT LIVES: on the body (`player.stats`, `cinder`, `lost`), so local co-op lends it out with the player. In the save under `prog` (packProgress()); the live build leaves that alone.
// HOW IT HOOKS IN: tuneBody() sets maxHp, maxStamina, maxMana, gear.weight and gear.rl (roll seconds) every frame. applyDamageToOpponent() multiplies by might() and foeTakes().
//   Every wound of the player's goes through softened(), which calls armored(): a new enemy attack passes what kind of blow it is there (BLOW, or splitOf(weapon)), else it counts as an even mix.
//   payArt() pays for a unique; held ones drain with drainArt(). Kills are paid by payKills(), and for a guest when he hears of them (js/net-world.js).
// Nothing here is sent except gear.rl, how a rival's blow is split (`ty`), and maxHp, which always was.
const STAT_KEYS = ['vit', 'end', 'str', 'dex', 'int'], STAT_BASE = 10, STAT_TOP = 99;
const STAT_INFO = {
  vit: ['Vitality', 'More health, and some base armor'], end: ['Endurance', 'More stamina and equip load, and some base armor'], str: ['Strength', 'Damage with strength weapons, and a little base armor'],
  dex: ['Dexterity', 'Damage with dexterity weapons, and a little base armor'], int: ['Intelligence', 'More mana, and it comes back sooner']
};
// Numbers to tune
const TUNE = {
  cost: l => Math.round((120 + 38 * (l - 1) + 6.5 * (l - 1) * (l - 1)) / 5) * 5, // cinder for the step from level l to the next, every step clearly more than the last (user's rule): about 18 levels from what is built so far (user's choice: slow)
  mob: 0.5, title: 3, boss: 2.5, invasions: 1.2, // cinder per point of health; the multiplayer menu promises more while invasions are on
  regen: [0.8, 0.05, 2.4], arenaRegen: 6, artStamina: 10, // mana a second: at 10 intelligence, for every point more, and never above. artStamina: the little stamina a unique still costs
  weak: { dmg: 0.5, pace: 0.76 }, // a weapon you are not fit for
  bare: 112 // damage taken = damage x this / (100 + armor). The starting armor has about 12, so with it on nothing has changed
};
const steps = (v, ...bands) => { let left = Math.max(0, v - STAT_BASE), sum = 0; for (const [n, per] of bands) { const k = Math.min(left, n); sum += k * per; left -= k; } return sum; }; // so much per point for the first n, then the next band
const curve = v => steps(v, [30, 0.025], [20, 0.0075], [40, 0.0025]); // what a point of strength or dexterity is worth to scaling: 0 at 10, 0.75 at 40, 0.9 at 60, 1 at 99
const freshStats = () => ({ vit: STAT_BASE, end: STAT_BASE, str: STAT_BASE, dex: STAT_BASE, int: STAT_BASE });
const statsOf = c => c.stats || (c.stats = freshStats()), levelOf = s => 1 + STAT_KEYS.reduce((n, k) => n + s[k] - STAT_BASE, 0);
const evenField = () => gameMode !== 'story';
const hpFor = s => Math.round(100 + steps(s.vit, [20, 6], [20, 4], [50, 1.5])), stamFor = s => Math.round(100 + steps(s.end, [30, 2], [60, 0.5])), manaFor = s => Math.round(100 + steps(s.int, [30, 5], [60, 2]));
const regenFor = s => Math.min(TUNE.regen[2], TUNE.regen[0] + TUNE.regen[1] * (s.int - STAT_BASE)), carryFor = s => 50 + steps(s.end, [30, 1.6], [60, 1]);
const baseArmor = s => 0.5 * (s.vit - STAT_BASE + s.end - STAT_BASE) + 0.2 * (s.str - STAT_BASE + s.dex - STAT_BASE);

// =========================================================================
// WEAPONS. [blunt, piercing, slashing] shares; everything by number, as in gear.sword
// =========================================================================
// The 15 themes in sheet order: which stat they ask for, and their nature: 1 heavy base and little scaling, -1 light base and a lot of it
const THEME_LEAN = [['both', 0], ['str', 1], ['dex', -1], ['dex', -1], ['str', 1], ['both', 0], ['str', 1], ['both', 0], ['dex', -1], ['both', 0], ['str', 1], ['str', 1], ['dex', -1], ['both', 0.5], ['both', -1]];
const KIND_STATS = { // base damage, what the first one asks for, weight of the first, how much heavier the last is, shares
  sword: { base: 100, ask: 9, wt: 3.6, more: 4.6, split: [0, 0.2, 0.8] }, greatsword: { base: 106, ask: 13, wt: 10, more: 7.5, split: [0.25, 0, 0.75] }, bow: { base: 95, ask: 10, wt: 2.6, more: 3, split: [0, 1, 0] },
  mace: { base: 104, ask: 11, wt: 5.8, more: 6.2, split: [1, 0, 0] }, spear: { base: 99, ask: 10, wt: 4.6, more: 3.8, split: [0, 0.9, 0.1] }
};
const THEME_SPLIT = { sword: { 1: [0.35, 0, 0.65], 3: [0, 0, 1], 6: [0, 0, 1], 11: [0.6, 0, 0.4], 12: [0, 0.4, 0.6] }, greatsword: { 1: [0.4, 0, 0.6], 3: [0, 0.15, 0.85], 6: [0.1, 0, 0.9], 8: [0, 0.3, 0.7], 11: [0.7, 0, 0.3], 12: [0, 0.35, 0.65] }, mace: { 1: [0.65, 0.35, 0], 3: [0.6, 0.4, 0], 12: [0.7, 0.3, 0], 13: [0.65, 0.35, 0] }, spear: { 1: [0.2, 0.6, 0.2], 2: [0, 0.65, 0.35], 6: [0, 0.5, 0.5], 11: [0.45, 0.55, 0] } };
const gearNumbers = {};
function weaponStats(id) {
  if (gearNumbers[id]) return gearNumbers[id]; const kind = kindOf(id), K = KIND_STATS[kind], i = id >= 16 ? (id - 16) % 15 : Math.max(0, id - 1), t = i / 14, [lean, s] = THEME_LEAN[i], r1 = v => Math.round(v * 10) / 10;
  if (id === 0) return (gearNumbers[0] = { base: 100, wt: 3.5, ask: { str: 0, dex: 0 }, scale: { str: 0.3, dex: 0.3 }, split: K.split });
  const full = K.ask + 24 * t, half = Math.round(full * 0.7), S = 0.74 - 0.42 * s + 0.14 * t, ask = { str: 0, dex: 0 }, scale = { str: 0, dex: 0 }; let way = lean;
  if ((kind === 'bow' && lean === 'str') || (kind === 'mace' && lean === 'dex')) way = 'both'; // nobody draws a bow by strength alone, nor swings a mace without any
  if (way === 'both') { ask.str = ask.dex = half; scale.str = scale.dex = S * 0.58; const more = lean === 'both' ? '' : lean; if (more) { scale[more] = S * 0.78; scale[more === 'str' ? 'dex' : 'str'] = S * 0.36; } } else { ask[way] = Math.round(full); scale[way] = S; }
  return (gearNumbers[id] = { base: Math.round(K.base + 52 * t + 13 * s), wt: r1(K.wt + K.more * t + 0.9 * s), ask, scale, split: (THEME_SPLIT[kind] || {})[i] || K.split });
}
const scaleLetter = v => (v >= 1.1 ? 'S' : v >= 0.85 ? 'A' : v >= 0.6 ? 'B' : v >= 0.4 ? 'C' : v >= 0.2 ? 'D' : v > 0 ? 'E' : '');
const fitFor = (id, s) => { const a = weaponStats(id).ask; return s.str >= a.str && s.dex >= a.dex; };
const unfit = c => !evenField() && !fitFor(c.gear.sword, statsOf(c));
// What the weapon does in these hands; 100 is the starting sword at level 1
function mightOf(id, s) { const w = weaponStats(id); return fitFor(id, s) ? w.base * (1 + w.scale.str * curve(s.str) + w.scale.dex * curve(s.dex)) : w.base * TUNE.weak.dmg; }
const might = c => (evenField() ? 1 : mightOf(c.gear.sword, statsOf(c)) / 100);
const splitOf = id => weaponStats(id).split;
// A weapon too much for him comes round slowly. From updatePlayer(): how fast the clock of a swing runs
const swingPace = c => (unfit(c) && SWING_STATES.has(c.state) && !TOSSED.includes(c.state) ? TUNE.weak.pace : 1);

// =========================================================================
// ARMOR AND SHIELDS
// =========================================================================
const CLOTH = [0.95, 0.75, 0.9], LEATHER = [1.05, 0.85, 1.1], STUDS = [0.95, 1.15, 0.95], FUR = [1.35, 0.85, 0.8], MAIL = [0.75, 0.95, 1.35], SCALES = [0.9, 1.2, 1.0], PLATE = [0.8, 1.05, 1.2];
const SET_MAKE = [STUDS, LEATHER, CLOTH, STUDS, CLOTH, LEATHER, LEATHER, CLOTH, FUR, CLOTH, MAIL, MAIL, PLATE, MAIL, MAIL, FUR, FUR, SCALES, SCALES, PLATE, PLATE, PLATE, PLATE, FUR, PLATE, PLATE, SCALES, MAIL, PLATE, PLATE,
  PLATE, STUDS, PLATE, FUR, SCALES, PLATE, PLATE, PLATE, FUR, PLATE, SCALES, SCALES]; // sets 1 to 42
const PIECE_MAKE = { chest_31: STUDS, chest_32: LEATHER, helmet_32: SCALES, helmet_33: PLATE, helmet_34: PLATE, legs_37: CLOTH, legs_38: SCALES, legs_39: LEATHER, legs_40: LEATHER, legs_41: MAIL, legs_42: STUDS }; // pieces that are not made like the rest of their number
const setWeight = id => { const i = id - 1; return i < 10 ? 7.4 + 0.6 * i : i < 20 ? 16 + 1.0 * (i - 10) : i < 30 ? 30 + 1.7 * (i - 20) : 46.3 + 1.0 * (i - 30); }; // the whole set
const PIECE = { helmet: 0.14, chest: 0.44, arms: 0.16, legs: 0.26 }, ARMOR_PER_WEIGHT = 1.9;
const pieceWeight = (slot, id) => (id ? Math.round(setWeight(id) * PIECE[slot] * 10) / 10 : 0), pieceArmor = (slot, id) => { const w = pieceWeight(slot, id), m = PIECE_MAKE[slot + '_' + id] || SET_MAKE[(id || 1) - 1] || LEATHER; return m.map(k => Math.round(w * ARMOR_PER_WEIGHT * k * 10) / 10); };
const SHIELD_WT = { s1: 4, s2: 3, s3: 3.5, s4: 1.5, s5: 9, s6: 4.2, s7: 3.2, s8: 5, s9: 6.5, s10: 3.6, s11: 7.5, s12: 5.2, s13: 5.5, s14: 4.6, s15: 2.4 };
const guardOf = id => 1.16 - (SHIELD_WT[id] || 4) * 0.053; // stamina a caught blow costs with it: a buckler 8% more than the kite shield you start with, a tower shield a third less
const guardCost = () => (evenField() || twoHanded(player.gear) || !SHIELD_WT[player.gear.shield] ? 1 : guardOf(player.gear.shield));
const wornWeight = g => ['helmet', 'chest', 'arms', 'legs'].reduce((n, k) => n + pieceWeight(k, g[k]), 0) + weaponStats(g.sword || 0).wt + (Number.isInteger(g.alt) ? weaponStats(g.alt).wt : 0) + (SHIELD_WT[g.shield] || 0);
const armorOf = (g, s) => { const b = baseArmor(s), sum = [b, b, b]; for (const k in PIECE) pieceArmor(k, g[k]).forEach((v, i) => { sum[i] += v; }); return sum; };
const loadOf = c => wornWeight(c.gear) / carryFor(statsOf(c)); // 1: all he can carry
// The nearer to 1, the slower and shorter, without steps in between; past it it goes on getting worse
const rollTime = c => c.gear.rl || getRollDuration(c.gear.weight), rollDrag = r => clamp((r - 0.28) / 0.72, 0, 1.25);
const rollSpeed = c => (evenField() ? { light: 820, medium: 670, heavy: 490 }[c.gear.weight] : lerp(830, 470, rollDrag(loadOf(c))));
const runPace = c => (!evenField() && loadOf(c) > 1 ? 0.8 : 1);
const loadWord = r => (r <= 0.33 ? 'FAST' : r <= 0.7 ? 'MEDIUM' : r <= 1 ? 'SLOW' : 'OVERLOADED');

// What enemies hit with, and what hurts them. Rig figures (bandits, undead) use the split of the weapon in their hand
const BLOW = { spider: [0, 0.7, 0.3], bat: [0, 1, 0], bear: [0.45, 0, 0.55], hound: [0, 1, 0], crow: [0, 0.5, 0.5], redwhelp: [0, 0.8, 0.2], dread: [0.2, 0.4, 0.4], dragon: [0.4, 0.5, 0.1], rock: [1, 0, 0] };
const FOE_TAKES = { undead: [1.25, 0.82, 0.97], spider: [1.2, 0.95, 0.95], bat: [1.2, 0.85, 1], bear: [0.9, 1.12, 1], hound: [1, 1.05, 1.05], crow: [1, 1.15, 1], redwhelp: [1, 1.1, 0.95], dread: [1, 1.1, 0.95], dragon: [1.15, 0.95, 0.95] };
const foeSplit = e => (!e ? null : BLOW[e.kind] || (e.gear && e.gear.sword !== undefined ? splitOf(e.gear.sword) : null));
function foeTakes(e, id) { // for a blow with weapon `id`
  if (evenField() || !e) return 1; const sp = splitOf(id); let r = FOE_TAKES[e.kind] || (e.gear && /undead|skull/.test(e.gear.head) ? FOE_TAKES.undead : null);
  if (!r && e.gear && e.gear.chest) { const m = PIECE_MAKE['chest_' + e.gear.chest] || SET_MAKE[e.gear.chest - 1] || LEATHER, avg = (m[0] + m[1] + m[2]) / 3; r = m.map(k => 1 + (avg - k) * 0.35); } // a bandit's armor is weak where yours would be
  return r ? sp.reduce((n, k, i) => n + k * r[i], 0) : 1;
}
// Damage that gets through to `player`. split: what kind of blow; without it an even mix (fire, acid, magic)
function armored(d, split) {
  if (evenField() || d <= 0) return d; const a = armorOf(player.gear, statsOf(player)), s = Array.isArray(split) && split.length === 3 ? split : [1 / 3, 1 / 3, 1 / 3];
  return Math.max(1, Math.round(d * TUNE.bare / (100 + s.reduce((n, k, i) => n + k * a[i], 0))));
}

// ---- Every frame, for everybody played here ----
function tuneBody(c) {
  const g = c.gear, even = evenField(), s = statsOf(c), hp = even ? 100 : hpFor(s), st = even ? 100 : stamFor(s), mp = even ? 100 : manaFor(s);
  if (c.maxHp !== hp) { if (c.hp > 0) c.hp = hp > c.maxHp ? c.hp + hp - c.maxHp : Math.min(c.hp, hp); c.maxHp = hp; }
  if (c.maxStamina !== st) { c.stamina = Math.min(st, c.stamina + Math.max(0, st - c.maxStamina)); c.maxStamina = st; }
  if (c.maxMana !== mp) { c.mana = Math.min(mp, (c.mana ?? mp) + Math.max(0, mp - (c.maxMana || mp))); c.maxMana = mp; }
  if (even) { if (g.rl) delete g.rl; return; }
  const r = loadOf(c), k = rollDrag(r); g.rl = Math.round(lerp(0.43, 0.74, k) * 100) / 100; g.weight = r <= 0.33 ? 'light' : r <= 0.7 ? 'medium' : 'heavy';
}
function statsFrame(dt) {
  heroBodies().forEach(tuneBody); if (gameMode !== 'story') return; if (!visiting()) payKills();
  eachHero(() => { if (player.state !== 'death' && player.onGround && !player.puppet && !(activeRegion.tunnel && player.x < CAVE_LEN && CAVE.pit(player.x)) && !scene) player.safeAt = { room: activeRegion.roomId, x: Math.round(player.x), y: Math.round(player.y), deep: inPassage() }; findLost(); });
  if (askLevels > 0 && (askLevels -= dt) <= 0 && gameFlowMode === 'gameplay' && player.state !== 'death' && altarAt(activeRegion, player.x, player.y)) openLevels(false);
  if (cinderDirty && (cinderAt -= dt) <= 0) { cinderAt = 20; cinderDirty = false; if (!scene && player.state !== 'death') keepProgress(); }
}

// =========================================================================
// MANA
// =========================================================================
const SWORD_MANA = [25, 25, 40, 30, 35, 30, 40, 30, 35, 35, 45, 35, 25, 45, 40, 28]; // swords 0 to 15, in SWORD_ROSTER's order. Greatswords and maces: `cost` in ART_LIST, as a share of 100
const artMana = id => (id < 16 ? SWORD_MANA[id] ?? 30 : ART_LIST[id] ? Math.round(ART_LIST[id].cost * 100) : 0);
function manaStep(dt) { const s = statsOf(player); if (player.state !== 'death') player.mana = Math.min(player.maxMana, (player.mana ?? player.maxMana) + (evenField() ? TUNE.arenaRegen : regenFor(s)) * dt); }
function denyMana() { const w = document.getElementById(couch.on && couch.cur === 1 ? 'manaWrap2' : 'manaWrap'); w.classList.remove('denied'); void w.offsetWidth; w.classList.add('denied'); setTimeout(() => w.classList.remove('denied'), 260); }
// Pays for the unique in his hand. False: he may not, or cannot
function payArt(id) {
  if (unfit(player)) { const a = weaponStats(id).ask, need = [a.str && `${a.str} STRENGTH`, a.dex && `${a.dex} DEXTERITY`].filter(Boolean).join(' AND '); showWorldToast(`ITS UNIQUE NEEDS ${need}`, 1500); return false; }
  const cost = artMana(id); if (player.mana < cost) { denyMana(); return false; } if (!canSpendStamina(TUNE.artStamina)) return false; player.mana -= cost; player.stamina -= TUNE.artStamina; return true;
}
function drainArt(mana, stamina, dt) { player.mana = Math.max(0, player.mana - mana * dt); player.stamina = Math.max(0, player.stamina - stamina * dt); }
const artSpent = () => player.mana <= 0.02 || player.stamina <= 0.02;

// =========================================================================
// CINDER
// =========================================================================
let cinderDirty = false, cinderAt = 20;
// Starter areas pay less, later ones more (user's rule): `cinder` in a region file, `cinderDeep` for its caves
const placePays = e => (e.deep && activeRegion.cinderDeep) || activeRegion.cinder || 1;
const worthOf = e => Math.max(1, Math.round((e.baseHp || e.maxHp) * (regionBosses.includes(e) ? TUNE.boss : e.title ? TUNE.title : TUNE.mob) * placePays(e) * (invasionsOn() ? TUNE.invasions : 1)));
function payFor(e) { // each of you gets all of it
  if (e.paid) return; e.paid = true; if (invading()) return; const n = worthOf(e);
  heroBodies().forEach(c => { if (upright(c)) gainCinder(c, n); }); for (let i = 0; i < (mobileGfx ? 5 : 11); i++) particles.push({ kind: 'spark', x: e.x + (Math.random() - 0.5) * 50, y: (e.floorY ?? e.y) - 60 - Math.random() * 60, vx: (Math.random() - 0.5) * 160, vy: -120 - Math.random() * 200, life: 0.5 + Math.random() * 0.6, maxLife: 1, size: 1.6 + Math.random() * 1.8, color: Math.random() < 0.5 ? '#ffb45a' : '#ff7a2c', floor: 1e9 });
}
function payKills() { for (const l of [roomEnemies, regionBosses]) for (const e of l) if (e.hp <= 0 && !e.paid) payFor(e); }
function gainCinder(c, n) { c.cinder = (c.cinder || 0) + n; c.cinderGot = (fxClock - (c.cinderT ?? -9) < 2.2 ? c.cinderGot || 0 : 0) + n; c.cinderT = fxClock; cinderDirty = true; }
// From killPlayer(): all of it stays where he last stood. What lay there from the time before is gone (user's rule)
function dropCinder() {
  if (gameMode !== 'story' || invading()) return; const n = player.cinder || 0, at = player.safeAt; player.lost = n > 0 && at ? { ...at, n } : null; player.cinder = 0; cinderDirty = false; keepProgress();
}
function findLost() {
  const L = player.lost; if (!L || L.room !== activeRegion.roomId || Boolean(L.deep) !== inPassage() || Math.abs(player.x - L.x) > 62 || Math.abs(player.y - L.y) > 120 || player.state === 'death' || invading()) return;
  player.lost = null; gainCinder(player, L.n); showWorldToast(`CINDER RECOVERED: ${L.n.toLocaleString('en-US')}`, 2400); AUDIO.playWorld('key_item'); embers(L.x, L.y - 40, '#ffae42', 30, 200, 320); keepProgress();
}
function rescueLost() { heroBodies().forEach(c => { const L = c.lost; if (L && L.room === START_REGION.roomId && L.x < CAVE_LEN) Object.assign(L, { x: CAVE_LEN + 250, y: 820, deep: false }); }); } // the cave-in shuts nobody's cinder in
const keepProgress = () => { if (gameMode === 'story' && activeSaveSlot !== null) saveCurrentProgress(); };
document.addEventListener('visibilitychange', () => { if (document.hidden && cinderDirty) { cinderDirty = false; keepProgress(); } });
window.addEventListener('pagehide', () => { if (cinderDirty) keepProgress(); });
// Where you fell: a heap of embers that breathes. From renderStoryWorld(). Only you see yours; in local co-op player 2's burns blue
function drawLostCinder(now) {
  heroBodies().forEach(c => {
    const L = c.lost; if (!L || invading() || L.room !== activeRegion.roomId || L.x < cameraX - 120 || L.x > cameraX + viewW + 120) return; const a = L.deep ? passageShow : 1; if (a <= 0) return;
    const t = now * 0.001, two = couch.on && c === bodyOf(1), rgb = two ? ['150,205,255', '70,130,255'] : ['255,214,140', '255,110,30'], k = 0.75 + 0.25 * Math.sin(t * 2.6); ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(L.x, L.y - 16, 2, L.x, L.y - 16, 74); g.addColorStop(0, `rgba(${rgb[0]},${0.8 * k * a})`); g.addColorStop(0.35, `rgba(${rgb[1]},${0.36 * k * a})`); g.addColorStop(1, `rgba(${rgb[1]},0)`); ctx.fillStyle = g; ctx.fillRect(L.x - 74, L.y - 90, 148, 148);
    for (let i = 0; i < 9; i++) { const q = (t * (0.24 + (i % 3) * 0.07) + i * 0.13) % 1, r = 2.6 * (1 - q) + 1; ctx.fillStyle = `rgba(${rgb[i % 2]},${Math.sin(q * Math.PI) * a})`; ctx.beginPath(); ctx.arc(L.x + Math.sin(i * 12.9 + t * 1.3) * 17, L.y - 6 - q * 100, r, 0, 7); ctx.fill(); }
    ctx.restore();
  });
}

// =========================================================================
// THE SAVE
// =========================================================================
const packProgress = c => ({ stats: { ...statsOf(c) }, cinder: Math.round(c.cinder || 0), lost: c.lost ? { ...c.lost } : null });
function readProgress(c, save) { // characters from before start at level 1 and keep their gear (user's choice)
  const p = save && save.prog && typeof save.prog === 'object' ? save.prog : {}, n = v => (Number.isFinite(v) ? v : 0); c.stats = freshStats(); STAT_KEYS.forEach(k => { c.stats[k] = clamp(Math.round(n(p.stats && p.stats[k])) || STAT_BASE, STAT_BASE, STAT_TOP); });
  c.cinder = Math.max(0, Math.round(n(p.cinder))); const L = p.lost; c.lost = L && typeof L.room === 'string' && n(L.n) > 0 ? { room: L.room, x: n(L.x), y: n(L.y), n: Math.round(L.n), deep: Boolean(L.deep) } : null; c.cinderT = -9; c.safeAt = null; c.mana = undefined; c.maxMana = 0;
}

// =========================================================================
// ON SCREEN
// =========================================================================
const manaEl = document.getElementById('manaBar'), manaEl2 = document.getElementById('manaBar2'), cinderEl = document.getElementById('cinderCount'), cinderEl2 = document.getElementById('cinderCount2');
const fmt = n => Math.round(n).toLocaleString('en-US');
// The bars grow with what they hold (user's rule): all three at one rate, chosen so that the longest there can ever be still leaves the middle of the screen free
const barBoxes = [['stamWrap', 'manaWrap'], ['stamWrap2', 'manaWrap2']].map(([s, m]) => { const st = document.getElementById(s); return [st.previousElementSibling, st, document.getElementById(m)]; }), BAR_SHARE = { alone: 0.42, two: 0.36 }, BAR_MOST = 2.57; // 357 health at 99 vitality
function barLengths(c, boxes) {
  const { vw } = getLogicalViewport(), rate = clamp((vw * (couch.on ? BAR_SHARE.two : BAR_SHARE.alone) / 240 - 1) / BAR_MOST, 0.1, 1); let end = 0;
  [c.maxHp, c.maxStamina, c.maxMana].forEach((most, i) => { const g = (1 + Math.max(0, (most || 100) / 100 - 1) * rate).toFixed(3), el = boxes[i]; if (el.dataset.grow !== g) { el.dataset.grow = g; el.style.setProperty('--grow', g); } end = Math.max(end, g * [240, 210, 180][i]); });
  return end;
}
function statsHud() {
  { const end = `calc(${Math.round(barLengths(bodyOf(0), barBoxes[0])) + 14}px + max(10px, env(safe-area-inset-left)))`, b = document.body; if (b.dataset.bars !== end) { b.dataset.bars = end; b.style.setProperty('--bars-end', end); } if (couch.on) barLengths(bodyOf(1), barBoxes[1]); } // --bars-end: where a boss bar beside them may begin, on phones
  const put = (c, bar, el, id) => {
    const w = `${clamp((c.mana ?? 0) / (c.maxMana || 1) * 100, 0, 100).toFixed(1)}%`; if (bar.dataset.w !== w) { bar.dataset.w = w; bar.style.width = w; }
    const story = gameMode === 'story', fresh = story && fxClock - (c.cinderT ?? -9) < 2.2; el.classList.toggle('hidden', !story); el.classList.toggle('fresh', fresh); if (story) setHudText(id, `Lv ${levelOf(statsOf(c))}  •  Cinder ${fmt(c.cinder || 0)}${fresh ? `  +${fmt(c.cinderGot)}` : ''}`);
  };
  put(bodyOf(0), manaEl, cinderEl, 'cinderCount'); if (couch.on) put(bodyOf(1), manaEl2, cinderEl2, 'cinderCount2');
}

// ---- The bag: what each thing weighs, asks for and gives --------------------------------------------------------------
const SPLIT_NAMES = ['Blunt', 'Pierce', 'Slash'], one = v => (Math.round(v * 10) / 10).toString();
function statLines(rows) { const box = document.createElement('span'); box.className = 'inv-stats'; rows.filter(Boolean).forEach(([text, cls]) => { const r = document.createElement('span'); r.textContent = text; if (cls) r.className = cls; box.append(r); }); return box; }
function weaponLines(id) {
  const w = weaponStats(id), s = statsOf(player), ok = evenField() || fitFor(id, s), names = { str: 'STR', dex: 'DEX' }, dmg = evenField() ? w.base : mightOf(id, s);
  const need = ['str', 'dex'].filter(k => w.ask[k]).map(k => `${names[k]} ${w.ask[k]}`).join(' '), sc = ['str', 'dex'].filter(k => scaleLetter(w.scale[k])).map(k => `${names[k]} ${scaleLetter(w.scale[k])}`).join(' '), kinds = w.split.map((k, i) => (k ? `${SPLIT_NAMES[i]} ${Math.round(dmg * k)}` : '')).filter(Boolean).join(', ');
  return statLines([[`Damage ${Math.round(dmg)}`, ok ? 'big' : 'big bad'], [kinds], [need ? `Need ${need}` : 'Need nothing', ok ? '' : 'bad'], [`Scale ${sc}`], [`Weight ${one(w.wt)}${artMana(id) ? `, ${artMana(id)} mana` : ''}`]]);
}
const shieldLines = id => statLines([[`Block cost ${Math.round(guardOf(id) * 100)}%`, 'big'], [`Weight ${one(SHIELD_WT[id] || 0)}`]]);
const armorLines = (slot, id) => { const a = pieceArmor(slot, id); return statLines([[`Blunt ${one(a[0])}`], [`Pierce ${one(a[1])}`], [`Slash ${one(a[2])}`], [`Weight ${one(pieceWeight(slot, id))}`]]); };
function bagSummary() {
  const g = player.gear, s = statsOf(player), a = armorOf(g, s), r = loadOf(player), el = document.getElementById('invSummary'); el.replaceChildren(); el.classList.toggle('hidden', evenField()); if (evenField()) return;
  const add = (label, value, cls = '') => { const c = document.createElement('span'), b = document.createElement('b'); c.className = cls; b.textContent = value; c.append(label + ' ', b); el.append(c); };
  add('Level', levelOf(s)); STAT_KEYS.forEach(k => add(k.toUpperCase(), s[k])); add('Damage', Math.round(mightOf(g.sword, s)), fitFor(g.sword, s) ? '' : 'bad'); add('Load', `${one(wornWeight(g))} / ${one(carryFor(s))}`, r > 1 ? 'bad' : ''); add('Roll', loadWord(r).toLowerCase(), r > 1 ? 'bad' : ''); add('Armor', SPLIT_NAMES.map((n, i) => `${n} ${Math.round(a[i])}`).join(', '));
}

// =========================================================================
// THE LEVEL MENU. After a rest at any shrine, once Maren has explained it. From the options, for testing, it costs nothing
// =========================================================================
const levelModal = document.getElementById('levelModal'), levelRows = document.getElementById('levelRows'), levelEffects = document.getElementById('levelEffects'), btnLevelOk = document.getElementById('btnLevelOk'), btnLevelReset = document.getElementById('btnLevelReset');
let askLevels = 0, levelDraft = null, levelFree = false;
const levelsOpen = () => !levelModal.classList.contains('hidden'), levelsKnown = () => Boolean(getFlag('learned_cinder'));
function askForLevels() { // from a rest
  if (levelsKnown()) { askLevels = 1.15; return; }
  if (introEscaped && activeRegion !== REGIONS.hub) { askLevels = 0; setTimeout(() => { if (gameMode === 'story' && gameFlowMode === 'gameplay' && player.state !== 'death' && !levelsKnown()) startDialogue('elder_in_the_flames', () => { askLevels = 0.2; }); }, 1300); return; } // past the camp without a word with her: she speaks through the fire, or whoever is beyond the cave-in could never learn it
  setTimeout(() => { if (!levelsKnown() && gameMode === 'story') showWorldToast('THE CINDER STIRS IN YOU. SOMEONE AT THE CAMP MAY KNOW WHY', 3600); }, 3900);
}
function openLevels(free) { levelFree = free; levelDraft = { ...statsOf(player) }; levelModal.classList.remove('hidden'); clearHeldKeys(); AUDIO.playWorld('menu_open'); renderLevels(); syncGameFlow(); }
function closeLevels() { levelModal.classList.add('hidden'); levelDraft = null; askLevels = 0; syncGameFlow(); }
const priceOf = (from, to) => { let n = 0; for (let l = from; l < to; l++) n += TUNE.cost(l); return n; };
function renderLevels() {
  const now = statsOf(player), d = levelDraft, l0 = levelOf(now), l1 = levelOf(d), price = priceOf(l0, l1), have = player.cinder || 0, next = TUNE.cost(l1), left = have - price, can = levelFree || left >= next;
  document.getElementById('levelTitle').textContent = (couch.on ? `PLAYER ${couch.cur + 1}: ` : '') + (levelFree ? 'ADD LEVELS (TEST)' : 'LEVEL UP');
  const head = document.getElementById('levelHead'); head.replaceChildren(); [['Level', l1 > l0 ? `${l0} > ${l1}` : l0], ...(levelFree ? [['Cost', 'free, every + counts at once']] : [['Cinder', l1 > l0 ? `${fmt(have)} > ${fmt(left)}` : fmt(have)], ['Next level', fmt(next)]])].forEach(([a, b]) => { const c = document.createElement('span'), q = document.createElement('b'); q.textContent = b; c.append(a + ' ', q); head.append(c); });
  levelRows.replaceChildren(...STAT_KEYS.map(k => {
    const row = document.createElement('div'); row.className = 'level-row'; const meta = document.createElement('div'); meta.className = 'level-meta'; const name = document.createElement('b'), note = document.createElement('span'); name.textContent = STAT_INFO[k][0]; note.textContent = STAT_INFO[k][1]; meta.append(name, note);
    const val = document.createElement('span'); val.className = 'level-val' + (d[k] > now[k] ? ' up' : ''); val.textContent = d[k];
    const btn = (text, on, label, go) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn level-step'; b.textContent = text; b.disabled = !on; b.setAttribute('aria-label', `${label} ${STAT_INFO[k][0]}`); b.addEventListener('click', go); return b; };
    row.append(meta, btn('−', d[k] > now[k], 'Lower', () => { d[k]--; renderLevels(); }), val, btn('+', can && d[k] < STAT_TOP, 'Raise', () => { d[k]++; if (levelFree) takeLevels(); renderLevels(); })); return row;
  }));
  const g = player.gear, was = armorOf(g, now), will = armorOf(g, d), line = (label, a, b, f = Math.round) => { const r = document.createElement('div'), v = document.createElement('b'); const p = f(a), q = f(b); v.textContent = String(p) === String(q) ? p : `${p} > ${q}`; if (String(p) !== String(q)) v.className = 'up'; r.append(label, v); return r; };
  levelEffects.replaceChildren(line('Health', hpFor(now), hpFor(d)), line('Stamina', stamFor(now), stamFor(d)), line('Mana', manaFor(now), manaFor(d)), line('Mana per minute', regenFor(now) * 60, regenFor(d) * 60), line('Equip load', carryFor(now), carryFor(d), one), line('Damage in hand', mightOf(g.sword, now), mightOf(g.sword, d)),
    line('Blunt armor', was[0], will[0], one), line('Pierce armor', was[1], will[1], one), line('Slash armor', was[2], will[2], one));
  btnLevelOk.disabled = l1 <= l0; btnLevelOk.classList.toggle('hidden', levelFree); btnLevelReset.classList.toggle('hidden', !levelFree); btnLevelOk.textContent = l1 > l0 ? `Confirm: ${fmt(price)} Cinder` : 'Confirm';
}
function takeLevels() {
  const now = statsOf(player), l0 = levelOf(now), l1 = levelOf(levelDraft), price = levelFree ? 0 : priceOf(l0, l1); if (l1 <= l0 || (player.cinder || 0) < price) return false;
  player.cinder = (player.cinder || 0) - price; player.stats = { ...levelDraft }; tuneBody(player); if (!levelFree) { player.mana = player.maxMana; AUDIO.playAttack('charged'); embers(player.x, player.y - 80, '#ffae42', 40, 160, 340); } else AUDIO.playWorld('menu_open'); keepProgress(); return true;
}
btnLevelOk.addEventListener('click', () => { if (takeLevels()) { showWorldToast(`LEVEL ${levelOf(statsOf(player))}`, 1800); renderLevels(); } });
btnLevelReset.addEventListener('click', () => { player.stats = freshStats(); levelDraft = freshStats(); tuneBody(player); keepProgress(); renderLevels(); });
document.getElementById('btnLevelClose').addEventListener('click', closeLevels);
const btnAddLevels = document.getElementById('btnAddLevels'); let addNote = 0;
btnAddLevels.addEventListener('click', () => {
  const no = gameMode !== 'story' ? 'START A STORY GAME FIRST' : partyLive() || party.seeking ? 'NOT WHILE PLAYING ONLINE' : player.state === 'death' ? 'NOT WHILE YOU ARE DEAD' : '';
  if (no) { btnAddLevels.textContent = no; clearTimeout(addNote); addNote = setTimeout(() => { btnAddLevels.textContent = 'Add Levels (Test)'; }, 1800); return; } setOptionsOpen(false); openLevels(true);
});
