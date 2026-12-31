'use strict';

// UNDEAD CAVES: everything placed in the first region. Positions are final: what you read is where it is.
// Left to right: the Buried Hollow tunnel (x 0 to 8400), the open caverns, the Broken Causeway, the Gravewarden, the Great Cliff.
// List order is drawing order, so add new things at the end of a list unless they must sit behind something.
defineRegion({
  id: 'undead_caves',
  roomId: 'cave_mouth', // what saves have always stored for this region
  oldRoomIds: ['sunken_chasm', 'crystal_spire', 'weeping_falls', 'abyssal_descent', 'cathedral_nave', 'boss_chamber'],
  name: 'Undead Caves',
  cinder: 1.1,
  width: 23420,
  height: 1500,
  start: { x: 260, y: 1000 },
  minX: -1100,              // the way out to the forest runs on to the left of 0, until the cave-in (js/regions/threshold.js)
  art: { packs: ['cave_1', 'cave_2', 'cave_3', 'cave_4', 'cave_5', 'cave_6', 'way_mouth'], layers: ['caveBg'] },
  backdrop: 'caveBg',
  paintedFalls: true,       // the waterfalls in the backdrop painting move
  camMinX: -1100,           // how far left the camera may look
  openFrom: 8400,           // the tunnel ends and the open cavern (ceiling, haze) begins here
  zones: [
    { name: 'The Broodmother\'s Hollow', x0: 6600, x1: 10840, y0: 0, y1: 2100, deep: true }, // under the ground of the areas below, so it comes first
    { name: 'The Buried Hollow', x0: -1900, x1: 2960, y0: 0, y1: 1500 },
    { name: 'Failing Passage', x0: 2960, x1: 8400, y0: 0, y1: 1500 },
    { name: 'Cavern Trail — The Rim', x0: 8400, x1: 10820, y0: 0, y1: 1500 },
    { name: 'Weeping Chasm', x0: 10820, x1: 14020, y0: 0, y1: 1500 },
    { name: 'Vine-Woven Gallery', x0: 14020, x1: 14860, y0: 0, y1: 1500 },
    { name: 'The Horned Hall', x0: 14860, x1: 16820, y0: 0, y1: 1500 },
    { name: 'Sunken Overlook — The Great Cliff', x0: 16820, x1: 17440, y0: 0, y1: 1500 },
    { name: 'The Broken Causeway', x0: 17440, x1: 21440, y0: 0, y1: 1500 },
    { name: 'The Great Cliff', x0: 21440, x1: 23420, y0: 0, y1: 1500 }
  ],
  floorGaps: [
    { x1: 8000, x2: 8095 }, { x1: 7200, x2: 7320 }, { x1: 5675, x2: 5785 }, { x1: 5415, x2: 5525 },
    { x1: 5100, x2: 5215 }, { x1: 3980, x2: 4090 }, { x1: 10820, x2: 14020 },
    { x1: 22680, x2: 23420 }
  ],
  platforms: [
    // The Buried Hollow
    { x: -1840, y: 1000, w: 2360, style: 'tunnel', solid: true, oneWay: false, fillH: 700 },
    { x: 900, y: 930, w: 600, style: 'tunnel', solid: true, oneWay: false, fillH: 700 },
    { x: 1760, y: 1030, w: 400, style: 'tunnel', solid: true, oneWay: false, fillH: 700 },
    { x: 2520, y: 940, w: 780, style: 'tunnel', solid: true, oneWay: false, fillH: 700 },
    // Failing Passage
    { x: 3560, y: 880, w: 420, style: 'tunnel', solid: true, oneWay: false, fillH: 700 },
    { x: 4090, y: 880, w: 380, style: 'tunnel', solid: true, oneWay: false, fillH: 700 },
    { x: 4680, y: 960, w: 420, style: 'tunnel', solid: true, oneWay: false, fillH: 700 },
    { x: 5215, y: 930, w: 200, style: 'tunnel', solid: true, oneWay: false, fillH: 700 },
    { x: 5525, y: 900, w: 150, style: 'tunnel', solid: true, oneWay: false, fillH: 700 },
    { x: 5785, y: 930, w: 420, style: 'tunnel', solid: true, oneWay: false, fillH: 700 },
    { x: 6460, y: 1010, w: 300, style: 'tunnel', solid: true, oneWay: false, fillH: 700 },
    { x: 6940, y: 940, w: 260, style: 'tunnel', solid: true, oneWay: false, fillH: 700 },
    { x: 7320, y: 980, w: 180, style: 'tunnel', solid: true, oneWay: false, fillH: 700 },
    { x: 7760, y: 880, w: 240, style: 'tunnel', solid: true, oneWay: false, fillH: 700 },
    { x: 8095, y: 850, w: 125, style: 'tunnel', solid: true, oneWay: false, fillH: 700 },
    { x: 8300, y: 820, w: 120, style: 'tunnel', solid: true, oneWay: false, fillH: 700 },
    // Cavern Trail — The Rim
    // Shrines lie in hollows (user's rule): a rise in the ground between each and what hunts beyond it. Steeper than about 0.55 you cannot walk up onto a slab's edge
    { x: 8400, y: 820, w: 600, style: 'flagstone_slab', solid: true, oneWay: false, fillH: 720 }, { x: 9100, y: 760, w: 70, style: 'flagstone_slab', solid: true, oneWay: false, fillH: 780 },
    { x: 9520, y: 960, w: 440, style: 'flagstone_slab', solid: true, oneWay: false, fillH: 580 },
    { x: 10280, y: 820, w: 540, style: 'flagstone_slab', solid: true, oneWay: false, fillH: 720, edgeR: true, wallH: 221 },
    // Weeping Chasm: the caves' only jumping puzzle (user's rule). Ledges at most 175 apart and 125 up; the two high ones off the way hold loot
    { x: 10940, y: 800, w: 240, style: 'floating_ledge', solid: false, oneWay: true },
    { x: 11290, y: 740, w: 240, style: 'crystal_ledge', solid: false, oneWay: true },
    { x: 11640, y: 660, w: 230, style: 'grey_ledge', solid: false, oneWay: true },
    { x: 11960, y: 585, w: 240, style: 'crystal_ledge', solid: false, oneWay: true },
    { x: 11640, y: 445, w: 220, style: 'stalact_ledge', solid: false, oneWay: true },
    { x: 12280, y: 710, w: 240, style: 'floating_ledge', solid: false, oneWay: true },
    { x: 12690, y: 620, w: 190, style: 'grey_ledge', solid: false, oneWay: true },
    { x: 13030, y: 500, w: 175, style: 'crystal_ledge', solid: false, oneWay: true },
    { x: 12700, y: 385, w: 190, style: 'stalact_ledge', solid: false, oneWay: true },
    { x: 13370, y: 590, w: 170, style: 'stalact_ledge', solid: false, oneWay: true },
    { x: 13700, y: 700, w: 180, style: 'floating_ledge', solid: false, oneWay: true },
    // Vine-Woven Gallery
    { x: 14020, y: 800, w: 540, style: 'vine_slab', solid: true, oneWay: false, fillH: 740, edgeL: true }, { x: 14660, y: 735, w: 80, style: 'vine_slab', solid: true, oneWay: false, fillH: 805 },
    // The Horned Hall: level ground for the Vanguard
    { x: 14960, y: 860, w: 1680, style: 'flagstone_slab', solid: true, oneWay: false, fillH: 680 },
    // Sunken Overlook — The Great Cliff
    { x: 16820, y: 745, w: 80, style: 'flagstone_slab', solid: true, oneWay: false, fillH: 795 }, { x: 16980, y: 800, w: 300, style: 'flagstone_slab', solid: true, oneWay: false, fillH: 740 }, { x: 17360, y: 745, w: 70, style: 'flagstone_slab', solid: true, oneWay: false, fillH: 795 },
    // The Great Cliff
    { x: 21660, y: 880, w: 1020, style: 'flagstone_slab', solid: true, oneWay: false, fillH: 660, edgeR: true },
    // The Broken Causeway
    { x: 17680, y: 900, w: 620, style: 'flagstone_slab', solid: true, oneWay: false, fillH: 640 },
    { x: 18460, y: 830, w: 640, style: 'flagstone_slab', solid: true, oneWay: false, fillH: 710 },
    { x: 19300, y: 735, w: 100, style: 'vine_slab', solid: true, oneWay: false, fillH: 805 }, { x: 19500, y: 800, w: 600, style: 'vine_slab', solid: true, oneWay: false, fillH: 740 }, { x: 20180, y: 735, w: 70, style: 'vine_slab', solid: true, oneWay: false, fillH: 805 },
    { x: 20500, y: 890, w: 540, style: 'vine_slab', solid: true, oneWay: false, fillH: 650 },
    { x: 21200, y: 800, w: 260, style: 'flagstone_slab', solid: true, oneWay: false, fillH: 740 },
    // The Broodmother's Hollow: the lip under the Rim, two ledges to climb back out by, then the floor inside
    { x: 10440, y: 1250, w: 520, style: 'flagstone_slab', solid: true, oneWay: false, fillH: 700, edgeR: true, deep: true },
    { x: 11010, y: 1110, w: 170, style: 'grey_ledge', solid: false, oneWay: true },
    { x: 11210, y: 960, w: 170, style: 'floating_ledge', solid: false, oneWay: true },
    { x: 9540, y: 1430, w: 380, style: 'passage', solid: true, oneWay: false, fillH: 700, deep: true },
    { x: 8680, y: 1520, w: 560, style: 'passage', solid: true, oneWay: false, fillH: 700, deep: true },
    { x: 6640, y: 1700, w: 1500, style: 'passage', solid: true, oneWay: false, fillH: 700, deep: true }
  ],
  slopes: [
    // The Buried Hollow
    { x1: 500, y1: 1000, x2: 920, y2: 930, style: 'tunnel' },
    { x1: 1480, y1: 930, x2: 1780, y2: 1030, style: 'tunnel' },
    { x1: 2140, y1: 1030, x2: 2540, y2: 940, style: 'tunnel' },
    // Failing Passage
    { x1: 3280, y1: 940, x2: 3580, y2: 880, style: 'tunnel' },
    { x1: 4450, y1: 880, x2: 4700, y2: 960, style: 'tunnel' },
    { x1: 6185, y1: 930, x2: 6480, y2: 1010, style: 'tunnel' },
    { x1: 6740, y1: 1010, x2: 6960, y2: 940, style: 'tunnel' },
    { x1: 7480, y1: 980, x2: 7780, y2: 880, style: 'tunnel' },
    { x1: 8200, y1: 850, x2: 8320, y2: 820, style: 'tunnel' },
    // Cavern Trail — The Rim
    { x1: 8980, y1: 820, x2: 9120, y2: 760, style: 'flagstone_slab' }, { x1: 9150, y1: 760, x2: 9540, y2: 960, style: 'flagstone_slab' },
    { x1: 9940, y1: 960, x2: 10300, y2: 820, style: 'flagstone_slab' },
    // The Horned Hall
    { x1: 14540, y1: 800, x2: 14680, y2: 735, style: 'vine_slab' }, { x1: 14720, y1: 735, x2: 14980, y2: 860, style: 'vine_slab' },
    { x1: 16620, y1: 860, x2: 16840, y2: 745, style: 'flagstone_slab' }, { x1: 16880, y1: 745, x2: 17000, y2: 800, style: 'flagstone_slab' },
    // The Great Cliff
    { x1: 21440, y1: 800, x2: 21680, y2: 880, style: 'flagstone_slab' },
    // Sunken Overlook — The Great Cliff
    { x1: 17260, y1: 800, x2: 17380, y2: 745, style: 'flagstone_slab' }, { x1: 17410, y1: 745, x2: 17700, y2: 900, style: 'flagstone_slab' },
    // The Broken Causeway
    { x1: 18280, y1: 900, x2: 18480, y2: 830, style: 'flagstone_slab' },
    { x1: 19080, y1: 830, x2: 19320, y2: 735, style: 'flagstone_slab' }, { x1: 19380, y1: 735, x2: 19520, y2: 800, style: 'vine_slab' },
    { x1: 20080, y1: 800, x2: 20200, y2: 735, style: 'vine_slab' }, { x1: 20230, y1: 735, x2: 20520, y2: 890, style: 'vine_slab' },
    { x1: 21020, y1: 890, x2: 21220, y2: 800, style: 'vine_slab' },
    // The Broodmother's Hollow
    { x1: 9920, y1: 1430, x2: 10440, y2: 1250, style: 'passage', deep: true },
    { x1: 9240, y1: 1520, x2: 9540, y2: 1430, style: 'passage', deep: true },
    { x1: 8140, y1: 1700, x2: 8680, y2: 1520, style: 'passage', deep: true }
  ],
  bonfires: [
    { id: 'bf_hollow', x: 2700, y: 940, h: 150 },
    { id: 'bf_start', x: 8740, y: 820 },
    { id: 'bf_gallery', x: 14300, y: 800 },
    { id: 'bf_overlook', x: 17080, y: 800 },
    { id: 'bf_causeway', x: 19820, y: 800 }
  ],
  loot: [
    { id: 'loot_chest_2', x: 12795, y: 385, slot: 'chest', itemId: 2, label: 'Rogue Leather Chest (#2)' },
    { id: 'loot_sword_5', x: 11750, y: 445, slot: 'sword', itemId: 5, label: 'Brass Broadsword (Sword #5)' } // the Orcish Cleaver is the Vanguard's now
  ],
  // Skeletons wear gear (chest, arms, legs). Anything with a `kind` is a creature from js/creatures.js; a bat's y is the ground below it.
  enemies: [
    // The Buried Hollow
    { id: 'hollow1', x: 1370, y: 930, minX: 1240, maxX: 1480, chest: 1, arms: 1, legs: 1, hp: 70 },
    { id: 'hollow2', x: 1930, y: 1030, minX: 1790, maxX: 2010, chest: 1, arms: 1, legs: 1, hp: 80, sword: 46 },
    { id: 'bat_hollow', kind: 'bat', x: 1980, y: 1030, minX: 1720, maxX: 2090, alt: 130, hp: 36 },
    // Cavern Trail — The Rim
    { id: 'sk1', x: 9790, y: 960, minX: 9620, maxX: 9930, chest: 1, arms: 1, legs: 1, hp: 90 },
    { id: 'bat_rim1', kind: 'bat', x: 9820, y: 960, minX: 9640, maxX: 10240 },
    { id: 'bat_rim2', kind: 'bat', x: 10040, y: 921, minX: 9660, maxX: 10260, alt: 190 },
    { id: 'spider_rim', kind: 'spider', x: 10590, y: 820, minX: 10240, maxX: 10740, hp: 180 },
    // Vine-Woven Gallery: nobody, its shrine is safe. sk3 stands on the Broken Causeway now
    { id: 'sk3', x: 18170, y: 900, minX: 18040, maxX: 18270, chest: 2, arms: 2, legs: 1, hp: 110, sword: 46 },
    // The Horned Hall: the mini boss (js/vanguard.js). He wears the Lich Champion set over the bone greaves (legs 19) and swings the Lich Bone Greatsword (user's choice); the cleaver is what he drops. then, rest, slam: his own cuts in a row, pause and share of ground slams
    { id: 'horned_vanguard', x: 15800, y: 860, minX: 15160, maxX: 16440, hp: 480, size: 1.45, power: 1.2, speed: 160, brain: 'vanguard', head: 'tiefling', helmet: 29, chest: 29, arms: 29, legs: 19, sword: 28, weight: 'heavy',
      then: { gs_light1: ['gs_light2', 0.75], gs_light2: ['gs_rise', 0.45] }, rest: 1.1, slam: 0.5,
      title: 'MORDRAK, THE HORNED VANGUARD', felled: 'THE HORNED VANGUARD HAS FALLEN', drop: { id: 'loot_sword_2', slot: 'sword', itemId: 2, label: 'Orcish Cleaver (Sword #2)' } },
    // The Great Cliff
    // The Broken Causeway
    { id: 'sk6', x: 17960, y: 900, minX: 17840, maxX: 18270, chest: 2, arms: 2, legs: 2, hp: 115, sword: 16 },
    { id: 'bat_causeway1', kind: 'bat', x: 18120, y: 900, minX: 17900, maxX: 18500 },
    { id: 'bat_causeway2', kind: 'bat', x: 18380, y: 865, minX: 17920, maxX: 18560, alt: 195 },
    { id: 'sk7', x: 18680, y: 830, minX: 18500, maxX: 18810, chest: 3, arms: 1, legs: 2, hp: 115, sword: 47 },
    { id: 'bat_gallery1', kind: 'bat', x: 18800, y: 830, minX: 18560, maxX: 19000 },
    { id: 'spider_gallery', kind: 'spider', x: 18900, y: 830, minX: 18560, maxX: 19010 },
    { id: 'sk8', x: 20760, y: 890, minX: 20600, maxX: 21010, chest: 3, arms: 2, legs: 2, hp: 125, sword: 52 },
    // The nest: the caves' big fight, last thing before the climb to the Gravewarden's gate
    { id: 'spider_nest', kind: 'spider', x: 20900, y: 890, minX: 20620, maxX: 21100, hp: 230 },
    { id: 'bat_nest1', kind: 'bat', x: 20720, y: 890, minX: 20600, maxX: 21180 },
    { id: 'bat_nest2', kind: 'bat', x: 20860, y: 890, minX: 20610, maxX: 21180, alt: 200 },
    { id: 'bat_nest3', kind: 'bat', x: 21030, y: 890, minX: 20600, maxX: 21180, alt: 165 },
    // The Broodmother's Hollow, from the mouth inwards
    { id: 'hidden_sk1', x: 9820, y: 1430, minX: 9570, maxX: 9900, chest: 1, arms: 1, legs: 1, hp: 80, deep: true },
    { id: 'hidden_sk2', x: 9620, y: 1430, minX: 9560, maxX: 9900, chest: 2, arms: 1, legs: 1, hp: 90, deep: true },
    { id: 'hidden_bat1', kind: 'bat', x: 9120, y: 1520, minX: 8480, maxX: 9400, hp: 40, deep: true },
    { id: 'hidden_bat2', kind: 'bat', x: 8860, y: 1520, minX: 8480, maxX: 9400, alt: 175, hp: 40, deep: true },
    { id: 'hidden_sk3', x: 8800, y: 1520, minX: 8700, maxX: 9200, chest: 2, arms: 2, legs: 1, hp: 100, deep: true },
    { id: 'hidden_bat3', kind: 'bat', x: 8420, y: 1600, minX: 8250, maxX: 9300, alt: 130, hp: 40, deep: true },
    { id: 'broodmother', kind: 'spider', x: 7260, y: 1700, minX: 6960, maxX: 7960, hp: 440, deep: true, size: 1.75, power: 1.25,
      title: 'THE BROODMOTHER', felled: 'BROODMOTHER FELLED', drop: { id: 'loot_helmet_1', slot: 'helmet', itemId: 1, label: 'Starter Brigandine Helmet (#1)' } }
  ],
  bosses: [
    {
      id: 'gravewarden', name: 'GRAVEWARDEN SENTINEL', felled: 'GRAVEWARDEN FELLED',
      x: 22440, y: 880, minX: 21700, maxX: 22620, hp: 520, scale: 1.35,
      gear: { head: 'orc', helmet: 25, chest: 25, arms: 25, legs: 25, sword: 5, shield: 'none', weight: 'heavy' },
      arena: { x0: 21570, x1: 22740, yMax: 1180 }, // it wakes, and its health bar shows, while you are in here
      ambush: true, // no fight here: beyond the gate he kicks you off the cliff (js/ledge-scene.js). His rematch comes later, somewhere else, under a new id
      gate: { x: 21530, next: 'violet_grave' } // on the slope, one step outside the arena, so there is no safe spot between gate and boss
    }
  ],
  // Loose ceilings: [from x, to x, 1 = over jumping platforms, id: only while this enemy is fighting]
  rockfalls: [
    [9530, 9950], [17710, 18280], [20530, 21020], [10870, 13990, 1], [14990, 16630, 0, 'horned_vanguard']
  ],
  waterfalls: [
    { x: 11600, yTop: -30, yBottom: 1460, w: 340 },
    { x: 13180, yTop: -30, yBottom: 1460, w: 360 },
    { x: 22960, yTop: -30, yBottom: 1480, w: 280 }
  ],
  fogBands: [
    { x: 9360, y: 780, w: 960, h: 420, color: 'rgba(115, 160, 195, 0.14)' },
    { x: 10820, y: 660, w: 1780, h: 860, color: 'rgba(135, 195, 225, 0.20)' },
    { x: 12360, y: 640, w: 1700, h: 880, color: 'rgba(125, 185, 220, 0.22)' },
    { x: 22540, y: 680, w: 1120, h: 880, color: 'rgba(110, 165, 205, 0.22)' }
  ],
  // Rocks are either big and BEHIND the floor, or big and dark in FRONT of the camera; nothing small on the walking line
  props: [
    { k: 'rock_cluster_crystal', x: 8590, bottomY: 834, h: 300, layer: 'bg', centerX: true, flipX: false },
    { k: 'rock_cluster_low', x: 9135, bottomY: 774, h: 210, layer: 'bg', centerX: true, flipX: true },
    { k: 'rock_stalagmite_group', x: 9690, bottomY: 974, h: 330, layer: 'bg', centerX: true, flipX: false },
    { k: 'rock_stepped_outcrop', x: 10360, bottomY: 834, h: 270, layer: 'bg', centerX: true, flipX: true },
    { k: 'rock_spire_cluster', x: 10615, bottomY: 834, h: 200, layer: 'bg', centerX: true, flipX: false },
    { k: 'rock_cluster_vine', x: 14700, bottomY: 749, h: 230, layer: 'bg', centerX: true, flipX: false },
    { k: 'rock_stalagmite_group', x: 15140, bottomY: 874, h: 320, layer: 'bg', centerX: true, flipX: true },
    { k: 'rock_spire_cluster', x: 16480, bottomY: 874, h: 300, layer: 'bg', centerX: true, flipX: true },
    { k: 'rock_cluster_crystal', x: 16860, bottomY: 759, h: 240, layer: 'bg', centerX: true, flipX: false },
    { k: 'rock_spire_cluster', x: 17850, bottomY: 914, h: 330, layer: 'bg', centerX: true, flipX: false },
    { k: 'rock_cluster_low', x: 18120, bottomY: 914, h: 220, layer: 'bg', centerX: true, flipX: true },
    { k: 'rock_stepped_outcrop', x: 18630, bottomY: 844, h: 230, layer: 'bg', centerX: true, flipX: false },
    { k: 'rock_cluster_vine', x: 19610, bottomY: 814, h: 220, layer: 'bg', centerX: true, flipX: false },
    { k: 'rock_stalagmite_group', x: 20600, bottomY: 904, h: 330, layer: 'bg', centerX: true, flipX: true },
    { k: 'rock_cluster_crystal', x: 20900, bottomY: 904, h: 260, layer: 'bg', centerX: true, flipX: false },
    { k: 'rock_cluster_low', x: 21330, bottomY: 814, h: 190, layer: 'bg', centerX: true, flipX: true },
    { k: 'rock_spire_cluster', x: 21750, bottomY: 894, h: 330, layer: 'bg', centerX: true, flipX: true },
    { k: 'rock_cluster_low', x: 22500, bottomY: 894, h: 190, layer: 'bg', centerX: true, flipX: false },
    { k: 'ruin_arch_gothic', x: 19820, bottomY: 828, h: 470, layer: 'bg', centerX: true },
    { k: 'ruin_pillar_cap', x: 17960, bottomY: 926, h: 400, layer: 'bg', centerX: true },
    { k: 'ruin_pillar_cap', x: 21060, bottomY: 900, h: 380, layer: 'bg', centerX: true, flipX: true },
    { k: 'ruin_arch_gothic', x: 14380, bottomY: 828, h: 490, layer: 'bg', flipX: false, centerX: true },
    { k: 'ruin_arch_gothic', x: 15800, bottomY: 888, h: 580, layer: 'bg', flipX: false, centerX: true },
    { k: 'prop_cage_hang', x: 15800, y: 455, h: 185, layer: 'bg', flipX: false, centerX: true },
    { k: 'ruin_pillar_cap', x: 15420, bottomY: 886, h: 440, layer: 'bg', flipX: false, centerX: true },
    { k: 'ruin_pillar_cap', x: 16180, bottomY: 886, h: 440, layer: 'bg', flipX: true, centerX: true },
    { k: 'prop_cage_hang', x: 14380, y: 465, h: 170, layer: 'bg', flipX: false, centerX: true },
    { k: 'ruin_arch_gothic', x: 17180, bottomY: 828, h: 490, layer: 'bg', flipX: false, centerX: true },
    { k: 'prop_cage_hang', x: 17180, y: 465, h: 170, layer: 'bg', flipX: false, centerX: true },
    { k: 'ruin_arch_gothic', x: 22160, bottomY: 908, h: 560, layer: 'bg', flipX: false, centerX: true },
    { k: 'prop_cage_hang', x: 22160, y: 490, h: 185, layer: 'bg', flipX: false, centerX: true },
    { k: 'ruin_pillar_cap', x: 21805, bottomY: 908, h: 430, layer: 'bg', flipX: false, centerX: true },
    { k: 'ruin_pillar_cap', x: 22495, bottomY: 908, h: 430, layer: 'bg', flipX: true, centerX: true },
    { k: 'prop_brazier', x: 8895, bottomY: 830, h: 140, layer: 'bg', centerX: true },
    { k: 'prop_brazier', x: 10460, bottomY: 830, h: 140, layer: 'bg', centerX: true },
    { k: 'prop_brazier', x: 14480, bottomY: 810, h: 140, layer: 'bg', centerX: true },
    { k: 'prop_brazier', x: 15280, bottomY: 870, h: 140, layer: 'bg', centerX: true },
    { k: 'prop_brazier', x: 15610, bottomY: 870, h: 140, layer: 'bg', centerX: true },
    { k: 'prop_brazier', x: 15990, bottomY: 870, h: 140, layer: 'bg', centerX: true },
    { k: 'prop_brazier', x: 16340, bottomY: 870, h: 140, layer: 'bg', centerX: true },
    { k: 'prop_brazier', x: 17232, bottomY: 810, h: 140, layer: 'bg', centerX: true },
    { k: 'prop_brazier', x: 18160, bottomY: 910, h: 140, layer: 'bg', centerX: true },
    { k: 'prop_brazier', x: 18750, bottomY: 840, h: 140, layer: 'bg', centerX: true },
    { k: 'prop_brazier', x: 20030, bottomY: 810, h: 140, layer: 'bg', centerX: true },
    { k: 'prop_brazier', x: 20730, bottomY: 900, h: 140, layer: 'bg', centerX: true },
    { k: 'prop_brazier', x: 21330, bottomY: 810, h: 140, layer: 'bg', centerX: true },
    { k: 'prop_brazier', x: 21980, bottomY: 890, h: 140, layer: 'bg', centerX: true },
    { k: 'prop_brazier', x: 22345, bottomY: 890, h: 140, layer: 'bg', centerX: true }
  ],
  // Foreground silhouettes: x in the world, h on screen
  nearRocks: [
    { k: 'rock_spire_cluster', x: 8700, h: 380, flipX: false }, { k: 'rock_cluster_low', x: 9520, h: 250, flipX: true }, { k: 'rock_stalagmite_group', x: 10450, h: 390, flipX: false },
    { k: 'rock_cluster_vine', x: 11480, h: 270, flipX: true }, { k: 'rock_cluster_crystal', x: 12750, h: 340, flipX: false }, { k: 'rock_stepped_outcrop', x: 13650, h: 270, flipX: true },
    { k: 'rock_spire_cluster', x: 14550, h: 400, flipX: false }, { k: 'rock_cluster_low', x: 15750, h: 270, flipX: true }, { k: 'rock_stalagmite_group', x: 16900, h: 390, flipX: false },
    { k: 'rock_cluster_crystal', x: 17750, h: 320, flipX: true }, { k: 'rock_spire_cluster', x: 18550, h: 380, flipX: false }, { k: 'rock_cluster_low', x: 19350, h: 260, flipX: true },
    { k: 'rock_stalagmite_group', x: 20200, h: 390, flipX: false }, { k: 'rock_cluster_crystal', x: 21100, h: 320, flipX: true }, { k: 'rock_spire_cluster', x: 22100, h: 380, flipX: false },
    { k: 'rock_spire_cluster', x: 1250, h: 330, flipX: false }, { k: 'rock_rubble_scatter', x: 1650, h: 270, flipX: true },
    { k: 'rock_stalagmite_group', x: 2350, h: 330, flipX: false }, { k: 'rock_cluster_low', x: 3150, h: 260, flipX: true }, { k: 'rock_spire_cluster', x: 3800, h: 300, flipX: false },
    { k: 'rock_rubble_scatter', x: 4600, h: 270, flipX: true }, { k: 'rock_stalagmite_group', x: 5320, h: 320, flipX: false }, { k: 'rock_cluster_low', x: 6050, h: 260, flipX: true },
    { k: 'rock_spire_cluster', x: 6800, h: 330, flipX: false }, { k: 'rock_cluster_low', x: 7550, h: 260, flipX: true }
  ],
  ceilingStalactites: [
    { k: 'stalactite_cluster', x: 8480, y: -10, h: 230, flipX: false }, { k: 'stalactite_crystal', x: 9260, y: -15, h: 245, flipX: false },
    { k: 'stalactite_needle', x: 10020, y: -10, h: 270, flipX: false }, { k: 'stalactite_cluster', x: 10620, y: -15, h: 235, flipX: true },
    { k: 'stalactite_crystal', x: 11460, y: -15, h: 250, flipX: false }, { k: 'stalactite_needle', x: 12220, y: -10, h: 265, flipX: true },
    { k: 'stalactite_cluster', x: 12860, y: -15, h: 240, flipX: false }, { k: 'stalactite_crystal', x: 13740, y: -15, h: 245, flipX: true },
    { k: 'stalactite_needle', x: 14520, y: -10, h: 275, flipX: false }, { k: 'stalactite_cluster', x: 15340, y: -15, h: 245, flipX: true },
    { k: 'stalactite_crystal', x: 16180, y: -15, h: 255, flipX: false }, { k: 'stalactite_needle', x: 17020, y: -10, h: 270, flipX: true },
    { k: 'stalactite_cluster', x: 21900, y: -15, h: 245, flipX: false }, { k: 'stalactite_needle', x: 22740, y: -10, h: 285, flipX: false },
    { k: 'stalactite_needle', x: 17550, y: -14, h: 270, flipX: true }, { k: 'stalactite_cluster', x: 18220, y: -14, h: 240, flipX: false },
    { k: 'stalactite_crystal', x: 18820, y: -14, h: 250, flipX: true }, { k: 'stalactite_needle', x: 19580, y: -14, h: 275, flipX: false },
    { k: 'stalactite_cluster', x: 20300, y: -14, h: 245, flipX: true }, { k: 'stalactite_crystal', x: 21040, y: -14, h: 250, flipX: false }
  ],
  // The Broodmother's Hollow: a secret tunnel under the Rim. Drop off the cliff at x 10820 and steer back left
  passage: {
    x0: 6640, mouth: 10840, height: 2050,
    ceil: [[6640, 1760], [6668, 1660], [6650, 1560], [6700, 1450], [6780, 1360], [6930, 1290], [7130, 1262], [7400, 1240], [7650, 1248], [7850, 1282], [8020, 1345], [8180, 1392], [8300, 1375], [8440, 1240], [8600, 1130], [8800, 1092], [9010, 1088], [9190, 1112], [9390, 1158], [9560, 1140], [9760, 1152], [9920, 1138], [10110, 1082], [10290, 1008], [10480, 994], [10680, 1000], [10840, 990], [11100, 990]],
    walk: [[6640, 1700], [8140, 1700], [8680, 1520], [9240, 1520], [9540, 1430], [9920, 1430], [10440, 1250], [11100, 1250]],
    cover: [[8300, 860], [8480, 960], [9160, 960], [9540, 1100], [9940, 1100], [10290, 960], [10840, 960]], // where the painting takes over from the ground above
    dressing: [ // [rock, x, height, mirrored]
      ['rock_cluster_low', 10180, 150, 0], ['rock_spire_cluster', 9880, 190, 1], ['ruined_pillar', 9585, 235, 0], ['rock_cluster_crystal', 9330, 160, 0], ['rock_stalagmite_group', 9060, 250, 1],
      ['wood_scaffold', 8900, 215, 0], ['crystal_cluster', 8720, 130, 1], ['rock_stepped_outcrop', 8480, 190, 0], ['rock_spire_cluster', 8060, 230, 1], ['rock_cluster_low', 7820, 200, 0],
      ['gothic_arch', 7380, 385, 0], ['rock_stalagmite_group', 7010, 280, 0], ['crystal_cluster', 6880, 170, 1], ['rock_cluster_low', 6730, 220, 1]
    ],
    webs: [[7850, 1284, 230, 1.9, 3.5], [6790, 1352, 300, -0.1, 1.5], [8290, 1378, 190, 1.75, 3.1], [7130, 1264, 210, 0.35, 1.9], [9400, 1158, 150, 1.8, 3.3]], // [x, y, size, from angle, to angle]
    braziers: [10060, 9000, 7640, 7120],
    lights: [
      { x: 10060, y: 1290, r: 330, c: '255,150,70', a: 0.85, f: 1 }, { x: 9600, y: 1330, r: 270, c: '90,215,255', a: 0.5 }, { x: 9320, y: 1400, r: 250, c: '90,215,255', a: 0.6 },
      { x: 9000, y: 1420, r: 360, c: '255,150,70', a: 0.85, f: 1 }, { x: 8700, y: 1440, r: 260, c: '90,215,255', a: 0.65 }, { x: 8300, y: 1560, r: 260, c: '120,200,90', a: 0.5 },
      { x: 7640, y: 1600, r: 440, c: '255,150,70', a: 0.9, f: 1 }, { x: 7120, y: 1600, r: 440, c: '255,150,70', a: 0.9, f: 1 }, { x: 6880, y: 1610, r: 300, c: '90,215,255', a: 0.7 }
    ]
  },
  // The Buried Hollow: rock outline, walking line, pits and lamps of the tunnel. Only this region has one.
  tunnel: {
    ceil: [[-1770, 624], [-1400, 596], [-1100, 606], [-1000, 628], [-800, 640], [-600, 622], [-400, 650], [-200, 668], [0, 690], [110, 684], [196, 676], [260, 640], [420, 655], [560, 705], [740, 690], [905, 715], [1090, 712], [1290, 698], [1480, 716], [1640, 670], [1790, 600], [1960, 560], [2110, 610], [2260, 700], [2400, 716], [2540, 650], [2690, 575], [2830, 620], [2960, 712], [3140, 722], [3320, 706], [3500, 660], [3800, 560], [3980, 530], [4150, 545], [4330, 640], [4600, 700], [4830, 716], [5000, 630], [5150, 580], [5420, 565], [5700, 565], [5880, 630], [6140, 690], [6400, 764], [6600, 788], [6800, 756], [7000, 660], [7180, 590], [7340, 600], [7500, 706], [7660, 690], [7820, 610], [7920, 535], [8050, 480], [8180, 440], [8280, 390], [8380, 300], [8490, 190], [8600, 40], [8680, -90]],
    walk: [[-1770, 1000], [500, 1000], [920, 930], [1480, 930], [1780, 1030], [2140, 1030], [2540, 940], [3280, 940], [3580, 880], [3980, 880], [4090, 880], [4450, 880], [4700, 960], [5100, 960], [5215, 930], [5415, 930], [5525, 900], [5675, 900], [5785, 930], [6185, 930], [6480, 1010], [6740, 1010], [6960, 940], [7200, 940], [7320, 980], [7480, 980], [7780, 880], [8000, 880], [8095, 850], [8200, 850], [8320, 820], [9000, 834]],
    pits: [[3980, 880, 4090, 880], [5100, 960, 5215, 930], [5415, 930, 5525, 900], [5675, 900, 5785, 930], [7200, 940, 7320, 980], [8000, 880, 8095, 850]], // left x, y, right x, y
    // a: strength, c: colour, f: flicker
    lights: [
      { x: -800, y: 870, r: 340, c: '255,150,70', a: 0.85, f: 1 }, { x: -330, y: 905, r: 230, c: '90,215,255', a: 0.6 },
      { x: 330, y: 720, r: 330, c: '255,170,90', a: 0.8, f: 1 }, { x: 700, y: 905, r: 230, c: '90,215,255', a: 0.62 },
      { x: 1180, y: 800, r: 300, c: '255,150,70', a: 0.9, f: 1 }, { x: 1930, y: 930, r: 360, c: '90,215,255', a: 0.85 },
      { x: 2360, y: 900, r: 220, c: '90,215,255', a: 0.45 }, { x: 2700, y: 845, r: 400, c: '255,180,95', a: 0.95, f: 1 },
      { x: 3130, y: 890, r: 220, c: '90,215,255', a: 0.5 }, { x: 3470, y: 830, r: 260, c: '255,150,70', a: 0.7, f: 1 },
      { x: 4250, y: 815, r: 260, c: '90,215,255', a: 0.6 }, { x: 4900, y: 830, r: 300, c: '255,150,70', a: 0.85, f: 1 },
      { x: 5610, y: 850, r: 260, c: '90,215,255', a: 0.75 }, { x: 5990, y: 800, r: 300, c: '255,150,70', a: 0.85, f: 1 },
      { x: 6600, y: 950, r: 300, c: '90,215,255', a: 0.75 }, { x: 7060, y: 810, r: 290, c: '255,150,70', a: 0.8, f: 1 },
      { x: 7420, y: 920, r: 260, c: '90,215,255', a: 0.7 }, { x: 7850, y: 750, r: 280, c: '255,150,70', a: 0.7, f: 1 }
    ]
  }
});
