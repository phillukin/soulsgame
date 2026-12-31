'use strict';

// THE VIOLET GRAVE: the bottom of the Great Cliff. You only get here by being kicked off it (js/ledge-scene.js).
// A long shaft to fall down, then one floor: the mountain and its locked door on the left, the Hollow Wyrm behind the right wall.
// Its rock, shaft and mist are painted by js/ledge-scene.js; the dragon is js/dragon.js.
defineRegion({
  id: 'violet_grave',
  roomId: 'violet_grave', // in saves: never change. The bonfire you come back to stays the last one above, so no save ever starts here
  name: 'The Violet Grave',
  width: 2760,
  height: 3746,           // floor + 346, which puts the floor at the same place on screen as in the caves
  floorSeat: 0.875,       // how far down a big screen the floor sits: room above for the dragon, hardly any black below
  start: { x: 980, y: 3400 },
  art: { packs: ['cave_1', 'cave_2', 'cave_3', 'cave_4', 'cave_5', 'cave_6'], layers: ['caveBg'] },
  backdrop: 'caveBg',
  haze: 'rgba(15, 5, 30, 0.66)',  // colour laid over the far painting
  gloom: 'rgba(5, 2, 12, 0.36)',  // darkness away from any light
  mist: '150,84,226',             // colour of all fog here
  openTop: true,                  // no cave roof: you fall in from above
  grave: { floor: 3400, wall: 2250, door: { x: 372, y: 3400 }, land: 980 },
  gateways: [{ x: 372, y: 3400, to: 'crimson_hollow', tx: 7250, ty: 1180, flag: 'grave_door', h: 400, boss: 'hollow_wyrm', label: 'the Bleeding Dark' }], // js/crimson.js: opens once the Wyrm is dead
  wyrmGrave: { id: 'hollow_wyrm', x: 2250, y: 3400 }, // where his bones lie once he is beaten
  zones: [{ name: 'Foot of the Great Cliff', x0: 0, x1: 2760, y0: 0, y1: 4000 }],
  platforms: [{ x: -260, y: 3400, w: 3300, style: 'flagstone_slab', solid: true, oneWay: false, fillH: 500 }],
  lights: [
    { x: 372, y: 3215, r: 330, c: '176,104,255', a: 0.75 }, { x: 760, y: 3340, r: 330, c: '150,84,226', a: 0.6 }, { x: 1250, y: 3360, r: 360, c: '150,84,226', a: 0.55 },
    { x: 1720, y: 3340, r: 360, c: '150,84,226', a: 0.6 }, { x: 2120, y: 3350, r: 330, c: '176,104,255', a: 0.6 }
  ],
  bosses: [
    { id: 'hollow_wyrm', kind: 'dragon', name: 'THE HOLLOW WYRM', felled: 'THE HOLLOW WYRM HAS FALLEN', x: 2250, y: 3400, minX: 0, maxX: 2760, hp: 1000, wakeAt: 1200, arena: { x0: 0, x1: 2760, yMax: 3700 } }
  ],
  props: [
    { k: 'ruin_pillar_cap', x: 1010, bottomY: 3428, h: 420, layer: 'bg', flipX: false, centerX: true },
    { k: 'rock_stalagmite_group', x: 1330, bottomY: 3414, h: 330, layer: 'bg', centerX: true, flipX: false },
    { k: 'ruin_arch_gothic', x: 1690, bottomY: 3428, h: 520, layer: 'bg', flipX: true, centerX: true },
    { k: 'rock_spire_cluster', x: 2060, bottomY: 3414, h: 300, layer: 'bg', centerX: true, flipX: true }
  ]
});
