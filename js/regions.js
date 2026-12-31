'use strict';

// REGIONS: the list of places in the game. One file per region in js/regions/, loaded right after this one.
//
//   defineRegion({
//     id: 'sunken_city',            // used in code
//     roomId: 'sunken_city',        // written into saves as roomId / checkpointRoom. NEVER change it once released
//     name: 'The Sunken City',      // shown in the area banner and on save slots
//     width, height, start: { x, y },
//     art: { packs: ['cave_1'], layers: ['caveBg'] },   // what must be loaded before the player can stand here
//     backdrop: 'caveBg',           // far painting, a key of LAYERS in assets.js
//     zones, platforms, slopes, floorGaps, bonfires, enemies, loot, props, ...      // see undead-caves.js for each shape; creatures: js/creatures.js
//     bosses: [{ id, name, x, y, minX, maxX, hp, gear, scale, arena: { x0, x1, yMax }, felled, gate }]
//   });
//
// A boss may have an arcane gate, which holds its art back until the player comes near and locks them in for the fight:
//   gate: {
//     x: 21530,              // stand it about 40 outside the arena edge the player comes in by (left or right edge, either works)
//     y: 830,                // optional: the ground it stands on. Left out, it finds the ground near the boss's height
//     loadAt: 2600,          // optional: how close the player gets before the boss's art starts downloading
//     next: 'sunken_city'    // optional: region id to start downloading, quietly, once the fight begins
//   }
//   `ambush: true` on a gated boss: there is no fight. Beyond the gate js/ledge-scene.js takes over, and `gate.next` is where it ends.
// The gate closes one side only: the arena's other end needs a cliff or wall. Keep bonfires outside the arena.
//
// A region may have one `passage`: a hidden area underneath its ordinary ground, open at the right end (see undead-caves.js, js/passages.js).
//   x0, mouth: its two ends. height: how deep the camera may go. ceil, walk: outline of the rock, left to right.
//   Mark its platforms, slopes and enemies `deep: true` (inside floors use style 'passage'). The cliff above the mouth needs a short `wallH`.
// Several: `passages: [...]` instead, which must not overlap in x. `closed: true`: no open end; you get in and out by `mouths` in the region:
//   { id, x, y, dir }   where you step in and which way (js/ways.js). Two to one passage make a way through.
// A creature may have `size` (1.75 = a giant one), `power` (damage), and `title`, `felled`, `drop` for a one-time fight with a health bar.
//
//   In a passage: `dark`, `stone`, `flesh`, `growths`, `gore` change its darkness, rock colour and blood (see crimson-hollow.js).
// `barriers: [{ id, x, y, h, boss | flag, ... }]`: doors and rubble in the way (js/crimson.js). `seal: { x, y }`: the cemented door in the floor.
// `seams: [{ x, y, side, to, dx, dy }]`: where one region goes over into the next in the middle of a passage or tunnel they share, unseen (js/passages.js; crimson-hollow.js and threshold.js in js/regions/). `minX`: how far left of 0 one may walk.
// `cinder`, `cinderDeep`: how much a kill pays there against the ordinary, 1; the later the place, the more (user's rule; js/stats.js).
// loot with `slot: 'key'` is a key item (KEY_ITEMS in js/crimson.js).
//
// Every region has its own positions starting at x = 0, so adding or widening one never moves another, or anybody's save.
// Boss, loot, bonfire and enemy ids must be unique across the whole game: saves remember them by id alone.
const REGIONS = {};
const regionIds = new Set();
function defineRegion(r) {
  const claim = (kind, id) => { const k = kind + ':' + id; if (regionIds.has(k)) console.error(`Region "${r.id}": ${kind} id "${id}" is already used`); regionIds.add(k); };
  claim('region', r.id); [r.roomId, ...(r.oldRoomIds || [])].forEach(id => claim('room', id));
  ['zones', 'platforms', 'slopes', 'floorGaps', 'ladders', 'bonfires', 'waterfalls', 'fogBands', 'loot', 'enemies', 'bosses', 'props', 'ceilingStalactites', 'nearRocks', 'rockfalls'].forEach(k => { r[k] = r[k] || []; });
  r.art = { packs: [], layers: [], ...r.art };
  if (r.passages) Object.defineProperty(r, 'passage', { get: () => passageAt(player.x, r) }); // the one you are in, or nearest to (js/passages.js)
  r.bosses.forEach(b => claim('boss', b.id)); r.loot.forEach(l => claim('loot', l.id)); r.bonfires.forEach(b => claim('bonfire', b.id)); r.enemies.forEach(e => claim('enemy', e.id));
  REGIONS[r.id] = r;
}
// Region a save points at; null for a room this build does not know
const findRegion = roomId => Object.values(REGIONS).find(r => r.roomId === roomId || (r.oldRoomIds || []).includes(roomId)) || null;
