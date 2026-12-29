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
//     zones, platforms, slopes, floorGaps, bonfires, enemies, loot, props, ...      // see undead-caves.js for each shape
//     bosses: [{ id, name, x, y, minX, maxX, hp, gear, scale, arena: { x0, x1, yMax }, felled }]
//   });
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
  r.bosses.forEach(b => claim('boss', b.id)); r.loot.forEach(l => claim('loot', l.id)); r.bonfires.forEach(b => claim('bonfire', b.id)); r.enemies.forEach(e => claim('enemy', e.id));
  REGIONS[r.id] = r;
}
// Region a save points at; null for a room this build does not know
const findRegion = roomId => Object.values(REGIONS).find(r => r.roomId === roomId || (r.oldRoomIds || []).includes(roomId)) || null;
