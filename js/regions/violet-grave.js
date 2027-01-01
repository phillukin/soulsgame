'use strict';

// THE VIOLET GRAVE: the bottom of the Great Cliff. You only get here by being kicked off it (js/ledge-scene.js).
// A long shaft to fall down, then one floor: the mountain on the left, with the door that opens once the Wyrm is dead, the Hollow Wyrm behind the right wall.
// Its rock, shaft and mist are painted by js/ledge-scene.js; the dragon is js/dragon.js.
defineRegion({
  id: 'violet_grave',
  roomId: 'violet_grave', // in saves: never change. The bonfire you come back to stays the last one above, so no save ever starts here
  name: 'The Violet Grave',
  cinder: 1.4,
  width: 4960,             // the first 2200 are the inside of the mountain: the way into the Bleeding Dark
  height: 3746,           // floor + 346, which puts the floor at the same place on screen as in the caves
  floorSeat: 0.875,       // how far down a big screen the floor sits: room above for the dragon, hardly any black below
  start: { x: 3180, y: 3400 },
  art: { packs: ['cave_1', 'cave_2', 'cave_3', 'cave_4', 'cave_5', 'cave_6', 'way_art_blood'], layers: ['caveBg', 'bloodFar', 'bloodMid', 'bloodTop', 'bloodLow'] }, // way_art_blood: the door of the Bleeding Dark
  backdrop: 'caveBg',
  haze: 'rgba(15, 5, 30, 0.66)',  // colour laid over the far painting
  gloom: 'rgba(5, 2, 12, 0.36)',  // darkness away from any light
  mist: '150,84,226',             // colour of all fog here
  openTop: true,                  // no cave roof: you fall in from above
  grave: { ox: 2200, floor: 3400, wall: 4450, land: 3180 }, // ox: the left edge of the picture. What js/ledge-scene.js paints is measured from there
  get camMinX() { return barrierOpen(this.barriers[0]) ? 0 : 2200; },
  passages: [],                   // js/regions/crimson-hollow.js puts the tunnel to the Bleeding Dark in here
  barriers: [{ id: 'wyrm_door', x: 2505, y: 3400, h: 320, art: 'd_blood', boss: 'hollow_wyrm', wait: 5, needs: 'crimson_hollow' }], // js/crimson.js: grinds open once the Wyrm is dead, and you walk on through
  wyrmGrave: { id: 'hollow_wyrm', x: 4450, y: 3400 }, // where his bones lie once he is beaten
  zones: [{ name: 'The Weeping Stair', of: 'The Bleeding Dark', x0: 0, x1: 2560, y0: 0, y1: 4000, deep: true }, { name: 'Foot of the Great Cliff', x0: 0, x1: 4960, y0: 0, y1: 4000 }],
  slopes: [],
  platforms: [{ x: 2510, y: 3400, w: 2730, style: 'flagstone_slab', solid: true, oneWay: false, fillH: 500 }],
  lights: [
    { x: 2572, y: 3215, r: 330, c: '176,104,255', a: 0.75 }, { x: 2960, y: 3340, r: 330, c: '150,84,226', a: 0.6 }, { x: 3450, y: 3360, r: 360, c: '150,84,226', a: 0.55 },
    { x: 3920, y: 3340, r: 360, c: '150,84,226', a: 0.6 }, { x: 4320, y: 3350, r: 330, c: '176,104,255', a: 0.6 }
  ],
  bosses: [
    { id: 'hollow_wyrm', kind: 'dragon', name: 'THE HOLLOW WYRM', felled: 'THE HOLLOW WYRM HAS FALLEN', x: 4450, y: 3400, minX: 2200, maxX: 4960, hp: 1000, wakeAt: 3400, arena: { x0: 2200, x1: 4960, yMax: 3700 } }
  ],
  props: [
    { k: 'ruin_pillar_cap', x: 3210, bottomY: 3428, h: 420, layer: 'bg', flipX: false, centerX: true },
    { k: 'rock_stalagmite_group', x: 3530, bottomY: 3414, h: 330, layer: 'bg', centerX: true, flipX: false },
    { k: 'ruin_arch_gothic', x: 3890, bottomY: 3428, h: 520, layer: 'bg', flipX: true, centerX: true },
    { k: 'rock_spire_cluster', x: 4260, bottomY: 3414, h: 300, layer: 'bg', centerX: true, flipX: true }
  ]
});
