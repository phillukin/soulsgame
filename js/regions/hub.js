'use strict';

// THE EMBERWOOD: the hub, an autumn forest at dusk. New games start here, at its far left. The camp in the middle is safe; bandits hold the rest.
// Left to right: the Old Road, the Leaning Oaks (first climb), the bandits' hideout, Ember Camp, the Fallen Abbey, the Broken Bridge
// (the secret cave is below it, on the left), the High Boughs (second climb), the mouth of the Undead Caves.
// It is painted by js/forest.js: `forest` below says what stands where. The ground line (`trail`) is written once and becomes platforms and slopes.
{
  const TRAIL = [ // [x, y] corners of the ground, left to right; a flat piece on each side of every slope
    [[0, 2300], [2300, 2300], [2700, 2230], [3500, 2230], [3900, 2330], [5600, 2330], [5950, 2280], [7300, 2280], [7650, 2350], [9250, 2350], [9650, 2290], [13350, 2290], [13750, 2230], [14700, 2230], [15050, 2310], [16150, 2310], [16500, 2290], [17600, 2290]],
    [[18700, 2290], [20300, 2290], [20650, 2350], [21700, 2350], [22050, 2300], [23420, 2300]]
  ];
  const platforms = [], slopes = [], boughs = [], houses = [];
  TRAIL.forEach((line, n) => line.forEach(([x1, y1], i) => {
    const b = line[i + 1]; if (!b) return; const [x2, y2] = b;
    if (y1 === y2) platforms.push({ x: x1, y: y1, w: x2 - x1, style: 'forest', solid: true, oneWay: false, fillH: 700, ...(n === 0 && !line[i + 2] ? { edgeR: true, wallH: 221 } : {}), ...(n === 1 && i === 0 ? { edgeL: true } : {}) });
    else slopes.push({ x1: x1 - 20, y1, x2: x2 + 20, y2, style: 'forest' });
  }));
  // A bough you can stand on, growing out of the giant tree at `tx` to the left (-1) or right (1). y: where your feet are. `under` ones carry a house
  const BOUGH = { long: [0.08, 0.90, 600], mid: [0.05, 0.88, 480], short: [0.05, 0.85, 356], moss: [0.06, 0.86, 560], dead: [0.06, 0.82, 520], plank: [0.24, 0.93, 470] };
  const bough = (tx, side, y, kind, under = false) => {
    const [a, b, w] = BOUGH[kind], x0 = tx + side * (under ? 0 : 92), p = side > 0 ? x0 + a * w : x0 - b * w;
    boughs.push({ x: x0, y, k: kind, w, side, under }); platforms.push({ x: Math.round(p), y, w: Math.round((b - a) * w), style: 'forest_bough', solid: false, oneWay: true });
  };
  // A tree house. x: its middle, y: its floor. Everything about its picture is in HOUSES in js/forest.js
  const HOUSE = { hut: [690, 45, 682, 1.35], manor: [980, 12, 935, 1.35], lookout: [800, 15, 788, 1.3], ruin_hut: [845, 58, 796, 1.35] };
  const house = (x, y, k) => { const [w, a, b, s] = HOUSE[k], left = x - w * s / 2; houses.push({ x, y, k, s }); platforms.push({ x: Math.round(left + a * s), y, w: Math.round((b - a) * s), style: 'forest_deck', solid: false, oneWay: true }); };
  const ledge = (x, y, w) => platforms.push({ x, y, w, style: 'forest_prop', solid: false, oneWay: true }); // the top of something painted: crates, a beam, a bridge

  // First climb: the hermit's hut, a rope bridge, the lookout, and on up into the leaves
  const T1 = 4700, T2 = 6500, T3 = 19450, T4 = 21250;
  bough(T1, 1, 2150, 'mid'); bough(T1, 1, 1975, 'moss'); bough(T1, 1, 1800, 'long', true); bough(T1, -1, 1800, 'long', true); house(T1, 1600, 'hut');
  bough(T2, -1, 2110, 'mid'); bough(T2, -1, 1950, 'dead'); bough(T2, -1, 1790, 'long', true); bough(T2, 1, 1790, 'long', true); house(T2, 1600, 'lookout');
  bough(T2, 1, 1425, 'long'); bough(T2, 1, 1250, 'mid'); bough(T2, 1, 1075, 'moss'); bough(T2, 1, 905, 'plank');
  // Second climb: the big house, a rope bridge, the ruined hut, and the highest bough of all
  bough(T3, 1, 2110, 'mid'); bough(T3, 1, 1935, 'moss'); bough(T3, 1, 1760, 'long', true); bough(T3, -1, 1760, 'long', true); house(T3, 1560, 'manor');
  bough(T4, 1, 2170, 'short'); bough(T4, -1, 2010, 'dead'); bough(T4, 1, 1860, 'mid'); bough(T4, -1, 1755, 'long', true); bough(T4, 1, 1755, 'long', true); house(T4, 1560, 'ruin_hut');
  bough(T4, -1, 1385, 'long'); bough(T4, -1, 1210, 'moss'); bough(T4, -1, 1040, 'plank');
  // The bandits' hideout stands on the ground
  house(8560, 2175, 'ruin_hut'); ledge(7800, 2262, 170);
  ledge(5140, 1600, 870); ledge(20040, 1560, 730);           // rope bridges between the tree houses
  ledge(17600, 2290, 440); ledge(18258, 2290, 444);          // the broken bridge: jump the hole, or look down into it

  // The way into the secret cave: a lip under the left cliff, two ledges to climb back out by, then the floor inside
  platforms.push(
    { x: 17220, y: 2730, w: 520, style: 'flagstone_slab', solid: true, oneWay: false, fillH: 700, edgeR: true, deep: true },
    { x: 17810, y: 2595, w: 190, style: 'grey_ledge', solid: false, oneWay: true }, { x: 18060, y: 2445, w: 190, style: 'crystal_ledge', solid: false, oneWay: true },
    { x: 16250, y: 2880, w: 520, style: 'passage', solid: true, oneWay: false, fillH: 700, deep: true },
    { x: 14240, y: 2990, w: 1600, style: 'passage', solid: true, oneWay: false, fillH: 700, deep: true });
  slopes.push({ x1: 16750, y1: 2880, x2: 17240, y2: 2730, style: 'passage', deep: true }, { x1: 15820, y1: 2990, x2: 16270, y2: 2880, style: 'passage', deep: true });

  // Caves you walk into through a mouth on the surface (press G). `walk` is the floor, written once like TRAIL; the ends close themselves
  const cavern = ({ walk, roof, ...more }) => {
    walk.forEach(([x1, y1], i) => { const b = walk[i + 1]; if (!b) return; if (b[1] === y1) platforms.push({ x: x1, y: y1, w: b[0] - x1, style: 'passage', solid: true, oneWay: false, fillH: 700, deep: true }); else slopes.push({ x1: x1 - 20, y1, x2: b[0] + 20, y2: b[1], style: 'passage', deep: true }); });
    const x0 = walk[0][0], mouth = walk[walk.length - 1][0], y0 = walk[0][1], y1 = walk[walk.length - 1][1];
    return { x0, mouth, closed: true, top: 2340, height: Math.max(...walk.map(q => q[1])) + 350, cover: [[x0, 2440], [mouth, 2440]], webs: [], ...more, walk,
      ceil: [[x0, y0 + 50], [x0 + 24, y0 - 60], [x0 + 6, y0 - 150], ...roof, [mouth - 8, y1 - 150], [mouth - 24, y1 - 60], [mouth, y1 + 50]] };
  };
  const shelf = (x, y, w, style = 'grey_ledge') => platforms.push({ x, y, w, style, solid: false, oneWay: true, deep: true });
  const day = (x, y) => ({ x, y: y - 90, r: 400, c: '255,186,112', a: 0.8 });
  // x, y: the mouth above. px, py: where it comes out below
  const DOORS = [
    { x: 1420, y: 2300, px: 1420, py: 2780 }, { x: 4080, y: 2330, px: 4080, py: 2830 }, // the Rootway: in at one end, out at the other
    { x: 6990, y: 2280, px: 6990, py: 2800 },                                         // the Weeping Grotto: one way in
    { x: 19030, y: 2290, px: 19030, py: 2790 }, { x: 20960, y: 2350, px: 20960, py: 2820 } // the Old Mine: through again
  ];
  const rootway = cavern({
    walk: [[1250, 2780], [1800, 2780], [2060, 2890], [2560, 2890], [2800, 3000], [3260, 3000], [3560, 2830], [4230, 2830]],
    roof: [[1400, 2560], [1700, 2530], [2000, 2590], [2250, 2620], [2480, 2560], [2750, 2520], [3050, 2510], [3300, 2560], [3500, 2580], [3700, 2540], [4060, 2550]],
    dressing: [['rock_cluster_low', 1640, 150, 0], ['f_stump', 1900, 90, 0], ['rock_stalagmite_group', 2180, 230, 0], ['f_mushrooms', 2350, 60, 0], ['rock_cluster_vine', 2500, 200, 1], ['crystal_cluster', 2720, 130, 0], ['ruined_pillar', 2930, 250, 0], ['rock_cluster_vine', 3180, 240, 0], ['crystal_cluster', 3420, 120, 1], ['f_mushrooms', 3650, 60, 1], ['rock_spire_cluster', 3830, 180, 0]],
    webs: [[2250, 2622, 190, 0.3, 1.8]], braziers: [2060, 3060, 3740],
    lights: [day(1420, 2780), day(4080, 2830), { x: 2060, y: 2790, r: 340, c: '255,150,70', a: 0.85, f: 1 }, { x: 2720, y: 2900, r: 300, c: '90,215,255', a: 0.65 }, { x: 3060, y: 2900, r: 380, c: '255,150,70', a: 0.85, f: 1 }, { x: 3420, y: 2850, r: 260, c: '90,215,255', a: 0.55 }, { x: 3740, y: 2740, r: 320, c: '255,150,70', a: 0.8, f: 1 }]
  });
  shelf(2620, 2830, 190); shelf(2900, 2690, 210, 'crystal_ledge');
  const grotto = cavern({ // down to a deep hall, then up its ledges to what somebody hid under the roof
    walk: [[5000, 3060], [6050, 3060], [6300, 2950], [6500, 2950], [6750, 2800], [7150, 2800]],
    roof: [[5040, 2700], [5160, 2540], [5400, 2490], [5700, 2480], [5950, 2500], [6200, 2580], [6420, 2640], [6620, 2600], [6800, 2560], [7000, 2550]],
    dressing: [['rock_cluster_low', 6800, 130, 1], ['rock_spire_cluster', 6420, 200, 0], ['crystal_cluster', 6220, 150, 0], ['rock_stalagmite_group', 5960, 300, 1], ['crystal_cluster', 5760, 210, 0], ['gothic_arch', 5480, 420, 0], ['crystal_cluster', 5230, 190, 1], ['rock_cluster_crystal', 5110, 260, 0]],
    webs: [[5420, 2492, 230, 0.4, 2.2], [6190, 2580, 200, 1.7, 3.1], [5170, 2542, 210, 0.1, 1.5]], braziers: [6640],
    lights: [day(6990, 2800), { x: 6640, y: 2780, r: 340, c: '255,150,70', a: 0.85, f: 1 }, { x: 6220, y: 2890, r: 320, c: '90,215,255', a: 0.75 }, { x: 5760, y: 2950, r: 400, c: '90,215,255', a: 0.9 }, { x: 5230, y: 2950, r: 380, c: '90,215,255', a: 0.85 }, { x: 5700, y: 2660, r: 300, c: '90,215,255', a: 0.55 }, { x: 5300, y: 2640, r: 260, c: '255,205,120', a: 0.6 }]
  });
  shelf(5900, 2905, 190); shelf(5620, 2790, 190, 'crystal_ledge'); shelf(5830, 2675, 170); shelf(5250, 2690, 230, 'crystal_ledge');
  const mine = cavern({
    walk: [[18880, 2790], [19250, 2790], [19500, 2900], [19900, 2900], [20120, 3000], [20440, 3000], [20770, 2820], [21110, 2820]],
    roof: [[19020, 2560], [19250, 2540], [19500, 2590], [19750, 2560], [20000, 2530], [20300, 2520], [20520, 2560], [20720, 2590], [20950, 2560]],
    dressing: [['f_crates', 19210, 140, 0], ['wood_scaffold', 19440, 220, 0], ['mining_crane', 19700, 250, 0], ['f_crates', 19880, 130, 1], ['crystal_cluster', 20060, 150, 0], ['wood_scaffold', 20260, 250, 1], ['rock_cluster_crystal', 20460, 210, 0], ['f_crates', 20700, 120, 0]],
    braziers: [19580, 20340, 20800],
    lights: [day(19030, 2790), day(20960, 2820), { x: 19580, y: 2800, r: 360, c: '255,150,70', a: 0.85, f: 1 }, { x: 20060, y: 2890, r: 300, c: '90,215,255', a: 0.65 }, { x: 20340, y: 2900, r: 380, c: '255,150,70', a: 0.85, f: 1 }, { x: 20800, y: 2720, r: 300, c: '255,150,70', a: 0.7, f: 1 }]
  });
  shelf(19980, 2840, 180); shelf(20210, 2720, 220);

  // Bandits wear armor sets 1 to 3 (user's rule)
  const bandit = (id, x, y, minX, maxX, set, head, sword, more = {}) => ({ id, x, y, minX, maxX, hp: 60 + set * 20, chest: set, arms: set, legs: set, head, sword, speed: 135 + set * 5, ...more });

  defineRegion({
    id: 'hub',
    roomId: 'hub', // in saves: never change
    name: 'The Emberwood',
    width: 23420,
    height: 2800,
    start: { x: 300, y: 2300 },
    art: { packs: ['forest_trees', 'forest_giant', 'forest_boughs', 'forest_ground', 'forest_leaves', 'forest_ruins', 'forest_camp', 'forest_merchant', 'forest_houses', 'forest_bridge', 'cave_1', 'cave_2', 'cave_3', 'cave_4', 'cave_5', 'cave_6'], layers: ['forestBg', 'forestLine'] },
    backdrop: 'forestBg',
    haze: 'rgba(255, 170, 90, 0.05)',
    gloom: 'rgba(26, 10, 16, 0.10)',
    mist: '226,150,92',
    openTop: true,
    quiet: true,  // no song yet: wind, and the crackle of the fire (musicScene() in js/main.js)
    zones: [
      { name: 'The Rootway', x0: 1250, x1: 4230, y0: 2400, y1: 3500, deep: true }, { name: 'The Weeping Grotto', x0: 5000, x1: 7150, y0: 2400, y1: 3500, deep: true }, { name: 'The Old Mine', x0: 18880, x1: 21110, y0: 2400, y1: 3500, deep: true },
      { name: 'A Hidden Hollow', x0: 14180, x1: 17620, y0: 2400, y1: 3400, deep: true },
      { name: 'The Old Road', x0: 0, x1: 3700, y0: -400, y1: 2900 },
      { name: 'The Leaning Oaks', x0: 3700, x1: 7400, y0: -400, y1: 2900 },
      { name: 'Cutthroat Hollow', x0: 7400, x1: 9700, y0: -400, y1: 2900 },
      { name: 'Ember Camp', x0: 9700, x1: 13500, y0: -400, y1: 2900 },
      { name: 'The Fallen Abbey', x0: 13500, x1: 17300, y0: -400, y1: 2400 },
      { name: 'The Broken Bridge', x0: 17300, x1: 18800, y0: -400, y1: 2900 },
      { name: 'The High Boughs', x0: 18800, x1: 22100, y0: -400, y1: 2900 },
      { name: 'Mouth of the Caves', x0: 22100, x1: 23420, y0: -400, y1: 2900 }
    ],
    floorGaps: [{ x1: 17600, x2: 18700 }],
    platforms, slopes,
    ladders: [{ x: 5095, yTop: 1600, yBottom: 1800 }], // painted on the hermit's hut
    bonfires: [
      { id: 'bf_road', x: 3080, y: 2230, h: 150 },
      { id: 'bf_ember_camp', x: 11600, y: 2290, fire: true }, // the campfire
      { id: 'bf_abbey', x: 14150, y: 2230 },
      { id: 'bf_cave_mouth', x: 22300, y: 2300 }
    ],
    // Walk through one and you are in the next region. side: which way you walk. to, x, y: where you come out
    exits: [{ x: 23030, y: 2300, side: 1, to: 'undead_caves', tx: 330, ty: 1000 }],
    signs: [
      { x: 10010, y: 2290, text: 'WEST: THE OLD ROAD   |   DOWN LEFT: THE SWAMP (overgrown)' },
      { x: 13230, y: 2290, text: 'EAST: THE UNDEAD CAVES   |   JUNGLE PASS (closed)' }
    ],
    loot: [
      { id: 'loot_hub_legs_2', x: 4560, y: 1600, slot: 'legs', itemId: 2, label: 'Rogue Leather Legs (#2)', chest: true },
      { id: 'loot_hub_shield_2', x: 6960, y: 1600, slot: 'shield', itemId: 's2', label: 'Round Shield (S2)' },
      { id: 'loot_hub_helmet_2', x: 6880, y: 905, slot: 'helmet', itemId: 2, label: 'Rogue Leather Helmet (#2)', chest: true },
      { id: 'loot_hub_arms_2', x: 8860, y: 2175, slot: 'arms', itemId: 2, label: 'Rogue Leather Arms (#2)', chest: true },
      { id: 'loot_hub_chest_3', x: 19930, y: 1560, slot: 'chest', itemId: 3, label: 'Wanderer Wraps Chest (#3)', chest: true },
      { id: 'loot_hub_legs_3', x: 21560, y: 1560, slot: 'legs', itemId: 3, label: 'Wanderer Wraps Legs (#3)' },
      { id: 'loot_hub_sword_4', x: 20880, y: 1040, slot: 'sword', itemId: 4, label: 'Assassin Falchion (Sword #4)', chest: true },
      { id: 'loot_hub_helmet_3', x: 3000, y: 2690, slot: 'helmet', itemId: 3, label: 'Wanderer Wraps Helmet (#3)', chest: true },
      { id: 'loot_hub_shield_10', x: 5365, y: 2690, slot: 'shield', itemId: 's10', label: 'Leaf Kite Shield (S10)', chest: true },
      { id: 'loot_hub_arms_3', x: 20320, y: 2720, slot: 'arms', itemId: 3, label: 'Wanderer Wraps Arms (#3)', chest: true },
      { id: 'loot_hub_sword_1', x: 20400, y: 3000, slot: 'sword', itemId: 1, label: 'Knight Longsword (Sword #1)' },
      { id: 'loot_hub_chest_4', x: 14440, y: 2990, slot: 'chest', itemId: 4, label: 'Brigand Studded Chest (#4)', chest: true, after: 'bandit_king' }
    ],
    enemies: [
      bandit('bandit_road1', 2050, 2300, 1700, 2500, 1, 'merc_crop', 1),
      bandit('bandit_oaks1', 4250, 2330, 3950, 4650, 1, 'eyepatch', 4),
      bandit('bandit_oaks2', 5450, 2330, 5000, 5900, 2, 'beard_rugged', 1),
      bandit('bandit_hut', 4880, 1600, 4420, 5080, 1, 'bald_scar', 4),
      bandit('bandit_lookout', 6700, 1600, 6080, 6980, 2, 'woman_braid', 4),
      bandit('bandit_hollow1', 7720, 2350, 7450, 8100, 2, 'merc_dark', 2),
      bandit('bandit_hollow2', 8480, 2175, 8120, 8990, 3, 'eyepatch', 1),
      bandit('bandit_hollow3', 9080, 2350, 8800, 9300, 1, 'woman_short', 4),
      bandit('bandit_abbey1', 15100, 2310, 14760, 15500, 2, 'beard_rugged', 2),
      bandit('bandit_abbey2', 15780, 2310, 15520, 16150, 1, 'merc_crop', 4),
      bandit('bandit_abbey3', 16620, 2290, 16250, 17200, 3, 'bald_scar', 1, { helmet: 3 }),
      bandit('bandit_boughs1', 18980, 2290, 18780, 19300, 2, 'merc_dark', 1),
      bandit('bandit_boughs2', 19900, 2290, 19600, 20280, 1, 'woman_short', 4),
      bandit('bandit_manor1', 19100, 1560, 18860, 19480, 2, 'eyepatch', 2),
      bandit('bandit_manor2', 19780, 1560, 19500, 20020, 3, 'beard_rugged', 1, { helmet: 2 }),
      bandit('bandit_ruin', 21380, 1560, 20800, 21700, 3, 'merc_crop', 4, { helmet: 3 }),
      bandit('bandit_boughs3', 21350, 2350, 20900, 21700, 2, 'bald_scar', 2),
      // The Rootway
      { id: 'bat_root1', kind: 'bat', x: 2300, y: 2890, minX: 2000, maxX: 2700, alt: 130, hp: 40, deep: true },
      bandit('bandit_root', 2450, 2890, 2100, 2540, 1, 'merc_crop', 4, { deep: true }),
      { id: 'spider_root', kind: 'spider', x: 3120, y: 3000, minX: 2850, maxX: 3240, hp: 170, deep: true },
      // The Weeping Grotto
      { id: 'bat_grotto1', kind: 'bat', x: 6350, y: 2950, minX: 6080, maxX: 6700, alt: 130, hp: 40, deep: true },
      { id: 'spider_grotto1', kind: 'spider', x: 5900, y: 3060, minX: 5450, maxX: 6030, hp: 200, deep: true },
      { id: 'spider_grotto2', kind: 'spider', x: 5350, y: 3060, minX: 5120, maxX: 5700, hp: 200, deep: true },
      // The Old Mine
      bandit('bandit_mine1', 19640, 2900, 19520, 19880, 2, 'eyepatch', 2, { deep: true }),
      { id: 'bat_mine1', kind: 'bat', x: 19950, y: 2950, minX: 19700, maxX: 20450, alt: 140, hp: 40, deep: true },
      bandit('bandit_mine2', 20250, 3000, 20140, 20410, 3, 'bald_scar', 1, { deep: true, helmet: 3 }),
      bandit('bandit_mine3', 20380, 3000, 20140, 20410, 1, 'woman_short', 4, { deep: true }),
      // The secret cave: two on watch, and the one they take their orders from
      bandit('bandit_watch1', 16500, 2880, 16270, 16760, 2, 'merc_dark', 1, { deep: true }),
      bandit('bandit_watch2', 15640, 2990, 15450, 15980, 3, 'woman_braid', 4, { deep: true, helmet: 2 }),
      { id: 'bandit_king', x: 14860, y: 2990, minX: 14330, maxX: 15760, hp: 520, deep: true, size: 1.35, power: 1.35, speed: 165, head: 'beard_rugged', helmet: 4, chest: 4, arms: 4, legs: 4, sword: 7, weight: 'heavy',
        title: 'VARGA, THE BANDIT KING', felled: 'THE BANDIT KING HAS FALLEN', drop: { id: 'loot_hub_sword_7', slot: 'sword', itemId: 7, label: 'Executioner Blade (Sword #7)' } }
    ],
    lights: [
      { x: 11965, y: 2130, r: 300, c: '255,176,92', a: 0.7, f: 1, g: 2290 }, { x: 13065, y: 2130, r: 300, c: '255,176,92', a: 0.7, f: 1, g: 2290 }, { x: 10240, y: 2130, r: 300, c: '255,176,92', a: 0.7, f: 1, g: 2290 },
      { x: 12480, y: 2140, r: 260, c: '255,190,110', a: 0.5, f: 1 }, { x: 4700, y: 1470, r: 330, c: '255,176,92', a: 0.75, f: 1, g: 1600 }, { x: 6330, y: 1450, r: 300, c: '255,176,92', a: 0.6, f: 1, g: 1600 },
      { x: 19420, y: 1430, r: 330, c: '255,176,92', a: 0.75, f: 1, g: 1560 }, { x: 19830, y: 1430, r: 300, c: '255,176,92', a: 0.65, f: 1, g: 1560 }, { x: 8700, y: 2050, r: 280, c: '255,150,70', a: 0.6, f: 1, g: 2175 },
      { x: 17480, y: 2650, r: 230, c: '90,215,255', a: 0.55 }, { x: 18130, y: 2420, r: 190, c: '90,215,255', a: 0.4 } // a glow in the ravine, for whoever looks down
    ],
    passages: [rootway, grotto, mine, {
      x0: 14240, mouth: 17620, height: 3340, top: 2340,
      ceil: [[14240, 3050], [14268, 2950], [14250, 2850], [14300, 2740], [14380, 2650], [14530, 2580], [14730, 2552], [15000, 2530], [15250, 2540], [15450, 2572], [15620, 2640], [15780, 2680], [15900, 2660], [16040, 2590], [16200, 2560], [16400, 2542], [16600, 2560], [16760, 2548], [16920, 2530], [17100, 2518], [17300, 2512], [17500, 2506], [17620, 2510]],
      walk: [[14240, 2990], [15820, 2990], [16270, 2880], [16750, 2880], [17240, 2730], [17900, 2730]],
      cover: [[14240, 2430], [15000, 2470], [17000, 2450], [17620, 2440]],
      dressing: [ // [rock, x, height, mirrored]
        ['rock_cluster_crystal', 17080, 150, 0], ['wood_scaffold', 16820, 200, 1], ['crystal_cluster', 16620, 130, 0], ['rock_stalagmite_group', 16330, 240, 1], ['f_crates', 16130, 150, 0], ['rock_spire_cluster', 15930, 200, 0],
        ['crystal_cluster', 15700, 150, 1], ['gothic_arch', 15180, 400, 0], ['f_crates', 14980, 190, 1], ['rock_cluster_crystal', 14700, 230, 0], ['f_bedroll', 14620, 80, 0], ['crystal_cluster', 14520, 190, 1], ['rock_cluster_low', 14330, 210, 1]
      ],
      webs: [[15640, 2650, 190, 1.8, 3.2], [14360, 2670, 240, -0.1, 1.4]],
      braziers: [16960, 15480, 14850],
      lights: [
        { x: 16960, y: 2690, r: 330, c: '255,150,70', a: 0.85, f: 1 }, { x: 16620, y: 2800, r: 270, c: '90,215,255', a: 0.65 }, { x: 16250, y: 2800, r: 240, c: '90,215,255', a: 0.45 }, { x: 15700, y: 2890, r: 280, c: '90,215,255', a: 0.65 },
        { x: 15480, y: 2880, r: 440, c: '255,150,70', a: 0.9, f: 1 }, { x: 14850, y: 2880, r: 440, c: '255,150,70', a: 0.9, f: 1 }, { x: 14500, y: 2890, r: 330, c: '90,215,255', a: 0.75 }
      ]
    }],
    doors: DOORS,
    // Dark shapes between the camera and the action (x in the world, h on screen)
    nearRocks: [
      ['f_fern', 700, 230], ['f_thorn', 1900, 260], ['f_dry_grass', 3300, 220], ['f_fern', 4300, 240], ['f_thorn', 5800, 270], ['f_dry_grass', 7150, 220], ['f_fern', 8050, 250], ['f_thorn', 9350, 260],
      ['f_dry_grass', 13800, 220], ['f_rubble', 14900, 240], ['f_thorn', 16050, 270], ['f_fern', 17100, 240], ['f_dry_grass', 19000, 220], ['f_thorn', 20500, 270], ['f_fern', 21900, 240]
    ].map(([k, x, h], i) => ({ k, x, h, flipX: i % 2 === 1 })),
    forest: {
      boughs, houses,
      giants: [T1, T2, T3, T4],
      paved: [[13900, 14650], [16000, 17600], [18700, 18850]], // old flagstones instead of leaves
      bridges: [[5042, 6112, 1610], [19965, 20848, 1545], [17545, 18545, 2290, 'l'], [17755, 18755, 2290, 'r']], // [from, to, y, which half is left]
      // [picture, x, height, mirrored]: standing on the ground, behind everybody
      decor: [
        ['arch', 640, 470, 0], ['rubble', 960, 130, 1], ['cave_mouth', 1420, 480, 0], ['log', 1900, 130, 0], ['graves', 2830, 190, 0], ['column_stub', 3000 - 140, 170, 1], ['cave_mouth', 4080, 480, 1],
        ['log', 5760, 140, 1], ['cave_mouth', 6990, 480, 0], ['tent_small', 7560, 270, 0], ['crates', 7885, 176, 0], ['fire_pit', 7390, 90, 0], ['thorn', 9180, 190, 0], ['low_wall', 9420, 190, 1],
        ['sign', 10010, 250, 0], ['lantern', 10190, 270, 0], ['tent_small', 10480, 300, 0], ['bedroll', 10760, 84, 0], ['tent', 11080, 420, 0], ['bedroll', 11330, 78, 1], ['bench', 11420, 96, 0], ['pot', 11785, 170, 0], ['lantern', 11915, 270, 0], ['board', 12130, 270, 0],
        ['stall', 12480, 330, 0], ['wagon', 12880, 430, 0], ['crates', 12690, 150, 1], ['crates', 13120, 190, 0], ['lantern', 13015, 270, 0], ['sign', 13230, 250, 1],
        ['arch', 14170, 500, 0], ['column', 13840, 430, 1], ['column', 14500, 450, 0], ['graves', 14860, 200, 0], ['statue', 15300, 420, 0], ['window_wall', 15640, 470, 0], ['low_wall', 15960, 210, 1], ['column_stub', 16260, 190, 0], ['steps', 16480, 260, 0], ['window_wall', 16820, 480, 1], ['rubble', 17120, 180, 0], ['statue', 17350, 400, 1],
        ['cave_mouth', 19030, 480, 0], ['rubble', 20420, 150, 1], ['cave_mouth', 20960, 480, 1], ['stump', 21760, 120, 1], ['column_stub', 22120, 180, 0], ['low_wall', 22500, 200, 1], ['cave_mouth', 23010, 760, 0]
      ],
      // [picture, x, height, mirrored]: whole trees behind the path
      trees: [
        ['oak', 230, 1000, 0], ['maple', 980, 860, 0], ['oak', 1560, 960, 1], ['bare_tree', 2120, 820, 0], ['maple', 2620, 900, 1], ['oak', 3560, 940, 0], ['maple', 4180, 820, 1], ['maple', 5460, 900, 0], ['oak', 5880, 980, 1], ['bare_tree', 7180, 860, 0], ['bare_tree', 7980, 800, 1], ['oak', 9060, 980, 0],
        ['maple', 9780, 900, 0], ['oak', 10780, 1000, 1], ['maple', 11680, 940, 1], ['oak', 12300, 980, 0], ['maple', 13420, 900, 1], ['bare_tree', 14760, 860, 1], ['maple', 15240, 880, 0], ['bare_tree', 16100, 840, 0], ['oak', 17050, 960, 1], ['bare_tree', 18900, 840, 1], ['oak', 20480, 980, 0], ['maple', 21900, 900, 0], ['oak', 22420, 1000, 1], ['bare_tree', 22700, 800, 0]
      ],
      calm: [9900, 13350] // less undergrowth: trodden ground
    }
  });
}
