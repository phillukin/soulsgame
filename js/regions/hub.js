'use strict';

// THE EMBERWOOD: the hub, an autumn forest at dusk. New games start here, at its far left. The camp in the middle is safe; bandits hold the rest.
// Left to right: the Old Road, the Leaning Oaks (first climb), the bandits' hideout, Ember Camp, the Fallen Abbey, the Broken Bridge
// (the secret cave is below it, on the left), the High Boughs (second climb), the mouth of the Undead Caves.
// It is painted by js/forest.js: `forest` below says what stands where. The ground line (`trail`) is written once and becomes platforms and slopes.
{
  // Two points 4 apart are the open end of a bank, with the mouth of a cave under it (MOUTHS below): 310 high, and 325 flat on top for the end of the turf to lie on
  // SHRINES lie in hollows (user's rule: safe, with room round them): a rise in the ground between each and what hunts beyond it, and nobody living within about 750 of one. js/hunt.js keeps the hunters out
  const TRAIL = [ // [x, y] corners of the ground, left to right; a flat piece on each side of every slope
    [[0, 2300], [1030, 2300], [1034, 1990], [1360, 1990], [1980, 2300], [2200, 2300], [2440, 2180], [2560, 2180], [2720, 2230], [3500, 2230], [3600, 2275], [3640, 2275], [4143, 2020], [4469, 2020], [4473, 2330], [5600, 2330], [5950, 2280], [6790, 2280], [6794, 1970], [7120, 1970], [7860, 2350], [9250, 2350], [9650, 2290], [13350, 2290], [13750, 2230], [14480, 2230], [14640, 2160], [14760, 2160], [15060, 2310], [16150, 2310], [16500, 2290], [17600, 2290]],
    [[18700, 2290], [18990, 2290], [18994, 1980], [19320, 1980], [19940, 2290], [20300, 2290], [20540, 2325], [20600, 2325], [21193, 2040], [21519, 2040], [21523, 2350], [21700, 2350], [22050, 2300], [22470, 2300], [22580, 2240], [22650, 2240], [22760, 2300], [23420, 2300]]
  ];
  const platforms = [], slopes = [], boughs = [], houses = [];
  TRAIL.forEach((line, n) => line.forEach(([x1, y1], i) => {
    const b = line[i + 1]; if (!b || b[0] - x1 < 10) return; const [x2, y2] = b;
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
  // Its walls, seen edge-on: [from, to, height], measured in the levelled picture. Solid from both sides (user's rule: never walk through a wall); the low ones are
  // railings, to be jumped. No wall where a rope bridge comes in: that end is the way in. Everything else is reached from the boughs below
  const WALLS = { hut: [[56, 76, 200]], manor: [[17, 30, 34], [386, 416, 210], [657, 683, 200]], lookout: [[745, 768, 60]], ruin_hut: [[772, 792, 190]] }, walls = [];
  const house = (x, y, k) => { const [w, a, b, s] = HOUSE[k], left = x - w * s / 2; WALLS[k].forEach(([p, q, h]) => walls.push({ x1: left + p * s, x2: left + q * s, y, h: h * s })); houses.push({ x, y, k, s }); platforms.push({ x: Math.round(left + a * s), y, w: Math.round((b - a) * s), style: 'forest_deck', solid: false, oneWay: true }); };
  const ledge = (x, y, w) => platforms.push({ x, y, w, style: 'forest_prop', solid: false, oneWay: true }); // the top of something painted: crates, a beam, a bridge

  // First climb: the hermit's hut, a rope bridge, the lookout, and on up into the leaves
  const T1 = 4700, T2 = 6500, T3 = 19450, T4 = 21250;
  bough(T1, 1, 2150, 'mid'); bough(T1, 1, 1975, 'moss'); bough(T1, 1, 1800, 'long', true); bough(T1, -1, 1800, 'long', true); house(T1, 1600, 'hut');
  bough(T2, -1, 2110, 'mid'); bough(T2, -1, 1950, 'dead'); bough(T2, -1, 1790, 'long', true); bough(T2, 1, 1790, 'long', true); house(T2, 1600, 'lookout');
  bough(T2, 1, 1425, 'long'); bough(T2, 1, 1250, 'mid'); bough(T2, 1, 1075, 'moss'); bough(T2, 1, 905, 'plank');
  // Second climb: the big house, a rope bridge, the ruined hut, and the highest bough of all
  bough(T3, 1, 1935, 'moss'); /* from the bank over the mine */ bough(T3, 1, 1760, 'long', true); bough(T3, -1, 1760, 'long', true); house(T3, 1560, 'manor');
  bough(T4, 1, 1860, 'mid'); /* from the bank over the mine */ bough(T4, -1, 1755, 'long', true); bough(T4, 1, 1755, 'long', true); house(T4, 1560, 'ruin_hut');
  bough(T4, -1, 1385, 'long'); bough(T4, -1, 1210, 'moss'); bough(T4, -1, 1040, 'plank');
  // The bandits' hideout stands on the ground
  house(8560, 2175, 'ruin_hut'); ledge(7800, 2262, 170);
  ledge(5140, 1600, 870); ledge(20040, 1560, 730);           // rope bridges between the tree houses
  ledge(17600, 2290, 440); ledge(18258, 2290, 444);          // the broken bridge: jump the hole, or look down into it

  // The way into the secret cave: a lip under the left cliff, two ledges to climb back out by, then the floor inside
  platforms.push(
    { x: 17220, y: 2730, w: 520, style: 'flagstone_slab', solid: true, oneWay: false, fillH: 700, edgeR: true, deep: true },
    { x: 17810, y: 2595, w: 190, style: 'grey_ledge', solid: false, oneWay: true }, { x: 18060, y: 2445, w: 190, style: 'crystal_ledge', solid: false, oneWay: true });  // the floor inside is part of the cave that runs on to the Bleeding Dark: DARK in js/regions/crimson-hollow.js

  // Caves you walk into under the open end of a bank (MOUTHS below, js/ways.js). No doors in the forest (user's rule): turf and rock end over the opening, as over the secret cave. `walk` is the floor, written once like TRAIL; the ends close themselves.
  // At a mouth: an isle that starts 60 before it, runs flat to 60 beyond it, gently for another 110 (0.45, or its end stops you like a wall on the way up) and then down as a ramp (0.63 at most), 235 of room over it, and `roof` jumping up at the
  // mouth's own x. Before the mouth the roof lies deep, or you would count as inside. `cover` follows the bank's surface: over it, the ground stays.
  // `isles` are floors above that one: { line, thick }, thick = how much rock. Their ends must be flat. Run one 60 past the cave's end to root it in the wall.
  // No floor hangs in the air: root it in a wall or put `columns` behind it, [x, width, y of the ground it stands on].
  // Leave 230 or more between a floor and the rock above it. A shaft needs a shelf every 175 or less, or nobody gets out again.
  const cavern = ({ walk, roof, isles = [], ...more }) => {
    isles.forEach(({ line, thick }) => line.forEach(([x1, y1], i) => { const b = line[i + 1]; if (!b) return; if (b[1] === y1) platforms.push({ x: x1, y: y1, w: b[0] - x1, style: 'passage', solid: true, oneWay: false, fillH: thick, deep: true }); else slopes.push({ x1: x1 - 20, y1, x2: b[0] + 20, y2: b[1], style: 'passage', deep: true }); }));
    walk.forEach(([x1, y1], i) => { const b = walk[i + 1]; if (!b) return; if (b[1] === y1) platforms.push({ x: x1, y: y1, w: b[0] - x1, style: 'passage', solid: true, oneWay: false, fillH: 700, deep: true }); else slopes.push({ x1: x1 - 20, y1, x2: b[0] + 20, y2: b[1], style: 'passage', deep: true }); });
    const x0 = walk[0][0], mouth = walk[walk.length - 1][0], y0 = walk[0][1], y1 = walk[walk.length - 1][1];
    return { x0, mouth, closed: true, top: 1900, mouths: MOUTHS.filter(m => m.x > x0 && m.x < mouth), height: Math.max(...walk.map(q => q[1])) + 350, cover: [[x0, 2440], [mouth, 2440]], webs: [], ...more, walk, isles,
      ceil: [[x0, y0 + 50], [x0 + 24, y0 - 60], [x0 + 6, y0 - 150], ...roof, [mouth - 8, y1 - 150], [mouth - 24, y1 - 60], [mouth, y1 + 50]] };
  };
  const shelf = (x, y, w, style = 'grey_ledge') => platforms.push({ x, y, w, style, solid: false, oneWay: true, deep: true });
  const day = (x, y) => ({ x, y: y - 90, r: 420, c: '255,186,112', a: 0.85 }); // what falls in through the mouth
  // x, y: where you step in, on the ground. dir: which way in
  const MOUTHS = [
    { id: 'mouth_root_1', x: 1030, y: 2300, dir: 1 }, { id: 'mouth_root_2', x: 4473, y: 2330, dir: -1 }, // the Rootway: in at one end, out at the other
    { id: 'mouth_grotto', x: 6790, y: 2280, dir: 1 },                                                 // the Weeping Grotto: one way in
    { id: 'mouth_mine_1', x: 18990, y: 2290, dir: 1 }, { id: 'mouth_mine_2', x: 21523, y: 2350, dir: -1 } // the Old Mine: through again
  ];
  MOUTHS.forEach(d => ledge(d.x - d.dir * 152 - 62, d.y - 131, 124)); // the stump beside it: a step up onto the bank
  const fire = (x, y) => ({ x, y: y - 95, r: 370, c: '255,150,70', a: 0.85, f: 1 }), gem = (x, y, r = 300, a = 0.65) => ({ x, y: y - 100, r, c: '90,215,255', a });
  const shelves = list => list.forEach(([x, y, w], i) => shelf(x, y, w, i % 2 ? 'crystal_ledge' : 'grey_ledge'));

  // The Rootway, three floors deep. In on the left, down a shaft, along the middle floor and up again to the other door; or on down to the roots of it all
  const rootway = cavern({
    walk: [[900, 3860], [1350, 3860], [1600, 3950], [2300, 3950], [2560, 4080], [3100, 4080], [3400, 3960], [3900, 3960], [4150, 3880], [4600, 3880]],
    roof: [[960, 3300], [1026, 3230], [1030, 2070], [1090, 2066], [1400, 2255], [1700, 2430], [1900, 2520], [2150, 2540], [2330, 2700], [2480, 2960], [2700, 3010], [3000, 2990], [3150, 2900], [3270, 2660], [3440, 2560], [3600, 2540], [3900, 2400], [4200, 2222], [4400, 2100], [4469, 2096], [4473, 3130], [4540, 3150]],
    cover: [[900, 2440], [1030, 2440], [1034, 2010], [1360, 2010], [1980, 2330], [2040, 2400], [3560, 2400], [3640, 2310], [4143, 2045], [4469, 2045], [4473, 2470], [4600, 2470]],
    isles: [
      { line: [[970, 2300], [1090, 2300], [1200, 2345], [1990, 2840], [2060, 2840]], thick: 160 }, { line: [[3520, 2830], [3580, 2830], [4303, 2375], [4413, 2330], [4533, 2330]], thick: 170 }, // the ramps down from the two mouths
      { line: [[1400, 3300], [2100, 3300], [2350, 3400], [2900, 3400], [3080, 3330], [3220, 3330]], thick: 180 }, { line: [[3900, 3420], [4660, 3420]], thick: 160 }
    ],
    columns: [[2130, 300, 3950], [3130, 260, 4070]],
    dressing: [
      ['f_mushrooms', 1330, 54, 0, 2440], ['rock_cluster_low', 1760, 110, 0, 2700], ['f_mushrooms', 4130, 54, 1, 2500], ['rock_cluster_low', 3760, 110, 1, 2720],
      ['rock_cluster_low', 1520, 150, 0, 3300], ['f_mushrooms', 1800, 60, 0, 3300], ['rock_stalagmite_group', 2040, 210, 0, 3300], ['crystal_cluster', 2480, 150, 0, 3400], ['ruined_pillar', 2720, 260, 0, 3400], ['rock_cluster_vine', 3100, 170, 0, 3330],
      ['crystal_cluster', 4040, 140, 0, 3420], ['f_bedroll', 4220, 74, 0, 3420], ['rock_cluster_crystal', 4500, 200, 1, 3420],
      ['rock_cluster_low', 1040, 200, 0], ['f_mushrooms', 1280, 70, 0], ['rock_stalagmite_group', 1760, 280, 0], ['rock_cluster_vine', 2080, 260, 1], ['crystal_cluster', 2300, 170, 0], ['gothic_arch', 2810, 400, 0], ['f_mushrooms', 3090, 70, 1], ['crystal_cluster', 3260, 190, 1], ['rock_spire_cluster', 3620, 250, 0], ['rock_cluster_vine', 3980, 230, 0], ['crystal_cluster', 4330, 180, 0], ['rock_cluster_crystal', 4500, 220, 1]
    ],
    webs: [[2230, 2560, 190, 0.6, 2.0], [4530, 3600, 210, 1.7, 3.1]],
    braziers: [[1520, 2560], [2010, 2840], [3960, 2600], [3550, 2830], [1650, 3300], [2610, 3400], 1440, 2620, 3000, 3740],
    lights: [day(1050, 2300), day(4453, 2330), fire(1520, 2558), fire(2010, 2840), fire(3960, 2602), fire(3550, 2830), fire(1650, 3300), gem(2480, 3400), fire(2610, 3400), gem(4040, 3420), gem(4470, 3420, 260, 0.5), fire(1440, 3890), gem(2300, 3950, 330), fire(2620, 4080), fire(3000, 4080), gem(3260, 4010, 330), fire(3740, 3960), gem(4330, 3880, 340, 0.75), gem(1180, 3660, 380, 0.5), gem(3560, 3660, 400, 0.5), gem(2180, 3120, 320, 0.4)]
  });
  shelves([[2170, 3150, 180], [2050, 3005, 170], [3240, 3170, 170], [3340, 3000, 160]]);                                // from the middle floor up to either door
  shelves([[1200, 3450, 180], [1000, 3590, 180], [1200, 3725, 180]]);                                                 // its left end down to the bottom
  shelves([[3650, 3815, 190], [3440, 3680, 180], [3690, 3545, 180], [3440, 3405, 180]]);                              // the right shaft
  // The Weeping Grotto: one way in, and it winds down under itself to a great hall. Two shafts on the way, so there is always a second way back
  const grotto = cavern({
    walk: [[4720, 4060], [5250, 4060], [5560, 4220], [6100, 4220], [6420, 4400], [7500, 4400], [7760, 4300], [8300, 4300], [8560, 4420], [9200, 4420]],
    roof: [[4780, 3150], [4960, 2980], [5160, 2760], [5400, 2620], [5700, 2550], [6100, 2520], [6500, 2540], [6786, 2540], [6790, 2050], [6850, 2046], [7100, 2200], [7500, 2440], [7700, 2545], [8000, 2590], [8400, 2620], [8800, 2600], [9050, 2640], [9140, 2720]],
    cover: [[4720, 2440], [6790, 2440], [6794, 1990], [7120, 1990], [7860, 2380], [7930, 2430], [9200, 2440]],
    isles: [
      { line: [[6730, 2280], [6850, 2280], [6960, 2325], [7900, 2910], [8000, 2910], [8200, 2990], [8480, 2990]], thick: 170 }, // the ramp down from the mouth
      { line: [[5420, 3400], [6200, 3400], [6500, 3520], [7300, 3520], [7600, 3440], [8300, 3440], [8500, 3540], [9260, 3540]], thick: 190 }
    ],
    columns: [[7420, 280, 3490], [6340, 340, 4360]],
    dressing: [
      ['f_mushrooms', 7060, 54, 0, 2400], ['crystal_cluster', 7560, 100, 0, 2700], ['crystal_cluster', 8080, 130, 1, 2940], ['rock_cluster_crystal', 8330, 170, 0, 2990],
      ['rock_cluster_low', 5560, 200, 0, 3400], ['ruined_pillar', 5800, 300, 0, 3400], ['crystal_cluster', 6100, 190, 1, 3400], ['rock_stalagmite_group', 6600, 270, 0, 3520], ['gothic_arch', 6920, 390, 0, 3520], ['crystal_cluster', 7200, 190, 0, 3520], ['rock_spire_cluster', 7740, 210, 1, 3440], ['rock_cluster_vine', 8080, 190, 0, 3440], ['crystal_cluster', 8640, 200, 0, 3540], ['rock_cluster_crystal', 9010, 280, 1, 3540],
      ['rock_cluster_low', 4860, 220, 0], ['crystal_cluster', 5140, 180, 0], ['rock_stalagmite_group', 5700, 320, 1], ['crystal_cluster', 5980, 230, 0], ['rock_cluster_crystal', 6480, 280, 0], ['gothic_arch', 6780, 440, 0], ['crystal_cluster', 7040, 260, 1], ['gothic_arch', 7280, 440, 1], ['rock_spire_cluster', 7880, 320, 0], ['crystal_cluster', 8180, 230, 0], ['rock_stalagmite_group', 8680, 330, 1], ['crystal_cluster', 8880, 210, 0], ['rock_cluster_crystal', 9060, 300, 1]
    ],
    webs: [[5250, 2720, 230, 0.6, 2.2], [9130, 2760, 220, 1.7, 3.0], [9130, 3750, 230, 1.6, 3.1], [5440, 3610, 210, 0.1, 1.5]],
    braziers: [[7330, 2560], [7940, 2910], [5680, 3400], [7060, 3520], [8840, 3540], 5200, 6620, 7400, 8260],
    lights: [day(6810, 2280), fire(7330, 2568), fire(7940, 2910), gem(8330, 2990, 280, 0.6), { x: 5410, y: 2860, r: 260, c: '255,205,120', a: 0.6 }, fire(5680, 3400), gem(6100, 3400, 340, 0.75), fire(7060, 3520), gem(7240, 3520, 330, 0.7), gem(7740, 3440, 280, 0.5), fire(8840, 3540), gem(8640, 3540, 320, 0.7),
      gem(5140, 4060, 320, 0.7), fire(5200, 4060), gem(5980, 4220, 400, 0.85), gem(6480, 4400, 380, 0.8), fire(6620, 4400), gem(7040, 4400, 460, 0.95), fire(7400, 4400), gem(8180, 4300, 400, 0.85), fire(8260, 4300), gem(8960, 4420, 420, 0.9), gem(5080, 3840, 420, 0.5), gem(8760, 3320, 360, 0.45), gem(6090, 3160, 340, 0.45)]
  });
  shelves([[6170, 3255, 170], [5970, 3110, 170], [5620, 3010, 190], [5300, 2940, 230]]);                              // up from the second floor, off to a hidden ledge
  shelves([[8540, 3130, 180], [8760, 3265, 180], [8560, 3400, 180]]);                                                 // the right shaft
  shelves([[5200, 3540, 180], [4960, 3675, 180], [5190, 3805, 180], [4950, 3935, 180]]);                              // the left shaft, down to the hall
  shelves([[6600, 4250, 190], [6850, 4110, 180], [7110, 3980, 220]]);                                                 // up among the crystals of the hall
  // The Old Mine: one great shaft between the two doors. Cross it on the ledges, or go down it, floor by floor
  const mine = cavern({
    walk: [[18880, 3960], [19300, 3960], [19560, 4060], [20300, 4060], [20600, 4200], [21300, 4200], [21600, 4330], [22200, 4330], [22450, 4250], [22960, 4250]],
    roof: [[18940, 3070], [18986, 3040], [18990, 2060], [19050, 2055], [19400, 2268], [19700, 2440], [19900, 2510], [20100, 2500], [20500, 2510], [20700, 2560], [20900, 2450], [21200, 2270], [21440, 2130], [21519, 2115], [21523, 3030], [21900, 3050], [22200, 3030], [22500, 3010], [22800, 3030], [22900, 3090]],
    cover: [[18880, 2440], [18990, 2440], [18994, 2000], [19320, 2000], [19940, 2320], [20010, 2400], [20500, 2430], [20600, 2360], [21193, 2065], [21519, 2065], [21523, 2490], [22960, 2490]],
    isles: [
      { line: [[18930, 2290], [19050, 2290], [19160, 2335], [19880, 2790], [19940, 2790]], thick: 160 }, { line: [[20620, 2820], [20680, 2820], [21353, 2395], [21463, 2350], [21583, 2350]], thick: 160 }, // the ramps down from the two mouths
      { line: [[18820, 3260], [19200, 3260], [19420, 3340], [19780, 3340]], thick: 170 }, { line: [[20480, 3320], [20980, 3320], [21250, 3430], [21900, 3430], [22100, 3520], [22420, 3520]], thick: 180 }
    ],
    columns: [[21040, 280, 3340], [21480, 330, 4280], [20560, 240, 4180]],
    dressing: [
      ['f_crates', 19560, 90, 0, 2580], ['f_crates', 21060, 90, 1, 2580],
      ['f_crates', 19090, 120, 0, 3260], ['wood_scaffold', 19520, 230, 0, 3340], ['f_crates', 19700, 130, 1, 3340], ['wood_scaffold', 20660, 230, 1, 3320], ['f_crates', 20900, 140, 0, 3320], ['crystal_cluster', 21330, 170, 0, 3430], ['mining_crane', 21600, 270, 0, 3430], ['f_crates', 21820, 140, 0, 3430], ['wood_scaffold', 22260, 250, 0, 3520],
      ['rock_cluster_crystal', 19000, 240, 0], ['f_crates', 19230, 150, 0], ['wood_scaffold', 19680, 260, 0], ['crystal_cluster', 19980, 200, 1], ['mining_crane', 20230, 300, 1], ['wood_scaffold', 20800, 280, 0], ['f_crates', 21040, 170, 0], ['crystal_cluster', 21250, 220, 0], ['rock_spire_cluster', 21700, 280, 0], ['f_crates', 21960, 180, 1], ['mining_crane', 22150, 300, 0], ['crystal_cluster', 22600, 220, 0], ['rock_cluster_crystal', 22850, 270, 1]
    ],
    webs: [[22880, 3110, 230, 1.7, 3.0]],
    braziers: [[19380, 2480], [19900, 2790], [21200, 2500], [20650, 2820], [19140, 3260], [20780, 3320], [21740, 3430], [22340, 3520], 19620, 20700, 21160, 22080, 22740],
    lights: [day(19010, 2290), day(21503, 2350), fire(19380, 2489), fire(19900, 2790), fire(21200, 2508), fire(20650, 2820), fire(19140, 3260), fire(20780, 3320), gem(21330, 3430, 300, 0.65), fire(21740, 3430), fire(22340, 3520),
      gem(19000, 3960, 320, 0.7), fire(19620, 4060), gem(19980, 4060, 360, 0.8), fire(20700, 4200), fire(21160, 4200), gem(21270, 4200, 320, 0.6), fire(22080, 4330), gem(22600, 4250, 380, 0.8), fire(22740, 4250), gem(20080, 3560, 400, 0.55), gem(20060, 3130, 400, 0.5), gem(20060, 2790, 340, 0.4), gem(22620, 3920, 420, 0.55), gem(21720, 3150, 320, 0.4)]
  });
  shelves([[20090, 2795, 180], [20380, 2805, 150]]);                                                                  // across, from door to door
  shelves([[19830, 3190, 160], [19990, 3060, 170], [20000, 2925, 170], [20190, 3090, 170], [20310, 3210, 160], [20400, 2970, 180]]); // the great shaft, upper half: up either side
  shelves([[19870, 3880, 180], [20120, 3745, 180], [19870, 3610, 180], [20130, 3475, 200]]);                          // lower half
  shelves([[22730, 4095, 180], [22490, 3955, 180], [22720, 3805, 180], [22490, 3660, 180]]);                          // the far shaft

  // Bandits wear armor sets 1 to 3 (user's rule). The number after the head is the weapon: 1-15 swords, 16-30 greatswords, 31-45 bows (js/mob-arms.js)
  const bandit = (id, x, y, minX, maxX, set, head, sword, more = {}) => ({ id, x, y, minX, maxX, hp: 60 + set * 20, chest: set, arms: set, legs: set, head, sword, speed: 135 + set * 5, ...more });

  defineRegion({
    id: 'hub',
    roomId: 'hub', // in saves: never change
    name: 'The Emberwood',
    cinder: 0.55, cinderDeep: 0.8, // what a kill pays here, against the ordinary (js/stats.js): the first area pays least (user's rule)
    width: 27000,            // from 23400 on it is the Undead Caves' tunnel: js/regions/threshold.js
    height: 2800,
    start: { x: 300, y: 2300 },
    art: { packs: ['forest_trees', 'forest_giant', 'forest_boughs', 'forest_ground', 'forest_leaves', 'forest_ruins', 'forest_camp', 'forest_merchant', 'forest_houses', 'forest_bridge', 'cave_1', 'cave_2', 'cave_3', 'cave_4', 'cave_5', 'cave_6', 'way_mouth'], layers: ['forestBg', 'forestLine'] },
    backdrop: 'forestBg',
    haze: 'rgba(255, 170, 90, 0.05)',
    gloom: 'rgba(26, 10, 16, 0.10)',
    mist: '226,150,92',
    openTop: true,
    quiet: true,  // no song yet: wind, and the crackle of the fire (musicScene() in js/main.js)
    zones: [
      { name: 'The Rootway', x0: 900, x1: 4600, y0: 2400, y1: 5000, deep: true }, { name: 'The Weeping Grotto', x0: 4720, x1: 9200, y0: 2400, y1: 5000, deep: true }, { name: 'The Old Mine', x0: 18880, x1: 22960, y0: 2400, y1: 5000, deep: true },
      { name: 'A Hidden Hollow', x0: 14180, x1: 17620, y0: 2400, y1: 3250, deep: true }, { name: 'The Root Tunnel', of: 'The Bleeding Dark', x0: 13000, x1: 17620, y0: 2400, y1: 4300, deep: true },
      { name: 'The Old Road', x0: 0, x1: 3700, y0: -400, y1: 2900 },
      { name: 'The Leaning Oaks', x0: 3700, x1: 7400, y0: -400, y1: 2900 },
      { name: 'Cutthroat Hollow', x0: 7400, x1: 9700, y0: -400, y1: 2900 },
      { name: 'Ember Camp', x0: 9700, x1: 13500, y0: -400, y1: 2900 },
      { name: 'The Fallen Abbey', x0: 13500, x1: 17300, y0: -400, y1: 2400 },
      { name: 'The Broken Bridge', x0: 17300, x1: 18800, y0: -400, y1: 2900 },
      { name: 'The High Boughs', x0: 18800, x1: 22100, y0: -400, y1: 2900 },
      { name: 'Mouth of the Caves', x0: 22100, x1: 24100, y0: -400, y1: 2900 },
      { name: 'The Buried Hollow', of: 'Undead Caves', x0: 24100, x1: 27000, y0: -400, y1: 2900 }
    ],
    floorGaps: [{ x1: 17600, x2: 18700 }],
    platforms, slopes, walls,
    ladders: [{ x: 5095, yTop: 1600, yBottom: 1800 }, { x: 19540, yTop: 1560, yBottom: 1760 }], // the first is painted on the hermit's hut, the other is the way up into the manor's left room
    bonfires: [
      { id: 'bf_road', x: 3080, y: 2230, h: 150 },
      { id: 'bf_ember_camp', x: 11600, y: 2290, fire: true }, // the campfire
      { id: 'bf_abbey', x: 14150, y: 2230 },
      { id: 'bf_cave_mouth', x: 22300, y: 2300 }
    ],
    signs: [
      { x: 10010, y: 2290, text: 'WEST: THE OLD ROAD   |   DOWN LEFT: THE SWAMP (overgrown)' },
      { x: 13230, y: 2290, text: 'EAST: THE UNDEAD CAVES   |   JUNGLE PASS (closed)' }
    ],
    loot: [
      { id: 'loot_hub_legs_2', x: 4560, y: 1600, slot: 'legs', itemId: 2, label: 'Rogue Leather Legs (#2)', chest: true },
      { id: 'loot_hub_shield_2', x: 6890, y: 1600, slot: 'shield', itemId: 's2', label: 'Round Shield (S2)' },
      { id: 'loot_hub_helmet_2', x: 6880, y: 905, slot: 'helmet', itemId: 2, label: 'Rogue Leather Helmet (#2)', chest: true },
      { id: 'loot_hub_arms_2', x: 8860, y: 2175, slot: 'arms', itemId: 2, label: 'Rogue Leather Arms (#2)', chest: true },
      { id: 'loot_hub_chest_3', x: 19930, y: 1560, slot: 'chest', itemId: 3, label: 'Wanderer Wraps Chest (#3)', chest: true },
      { id: 'loot_hub_legs_3', x: 21560, y: 1560, slot: 'legs', itemId: 3, label: 'Wanderer Wraps Legs (#3)' },
      { id: 'loot_hub_sword_4', x: 20880, y: 1040, slot: 'sword', itemId: 4, label: 'Assassin Falchion (Sword #4)', chest: true },
      { id: 'loot_hub_helmet_3', x: 4400, y: 3420, slot: 'helmet', itemId: 3, label: 'Wanderer Wraps Helmet (#3)', chest: true },
      { id: 'loot_hub_shield_10', x: 5410, y: 2940, slot: 'shield', itemId: 's10', label: 'Leaf Kite Shield (S10)', chest: true },
      { id: 'loot_hub_arms_3', x: 18990, y: 3260, slot: 'arms', itemId: 3, label: 'Wanderer Wraps Arms (#3)', chest: true },
      { id: 'loot_hub_sword_1', x: 18990, y: 3960, slot: 'sword', itemId: 1, label: 'Knight Longsword (Sword #1)' },
      { id: 'loot_hub_chest_4', x: 14440, y: 2990, slot: 'chest', itemId: 4, label: 'Brigand Studded Chest (#4)', chest: true, after: 'bandit_king' },
      // One plain weapon of each new kind (js/weapons.js); the user will place the others
      { id: 'loot_hub_mace_1', x: 2640, y: 2205, slot: 'sword', itemId: 46, label: 'Knight Mace' },
      { id: 'loot_hub_bow_1', x: 5250, y: 1975, slot: 'sword', itemId: 31, label: 'Knight Bow', chest: true },
      { id: 'loot_hub_greatsword_1', x: 16700, y: 2290, slot: 'sword', itemId: 16, label: 'Knight Greatsword', chest: true },
      { id: 'loot_hub_spear_1', x: 20200, y: 2290, slot: 'sword', itemId: 61, label: 'Knight Spear' },
      // At the bottom of the deep caves
      { id: 'loot_hub_shield_4', x: 2830, y: 4080, slot: 'shield', itemId: 's4', label: 'Buckler (S4)', chest: true },
      { id: 'loot_hub_shield_13', x: 7220, y: 3980, slot: 'shield', itemId: 's13', label: 'Hexagonal Shield (S13)' },
      { id: 'loot_hub_sword_3', x: 9060, y: 4420, slot: 'sword', itemId: 3, label: 'High-Elf Blade (Sword #3)', chest: true },
      { id: 'loot_hub_shield_9', x: 22860, y: 4250, slot: 'shield', itemId: 's9', label: 'Large Round Shield (S9)', chest: true }
    ],
    enemies: [
      bandit('bandit_road1', 1860, 2240, 1560, 2080, 1, 'merc_crop', 1),
      bandit('bandit_oaks1', 4310, 2020, 4160, 4450, 1, 'eyepatch', 34),
      bandit('bandit_oaks2', 5450, 2330, 5000, 5900, 2, 'beard_rugged', 16),
      bandit('bandit_hut', 4880, 1600, 4420, 5080, 1, 'bald_scar', 4),
      bandit('bandit_lookout', 6700, 1600, 6080, 6900, 2, 'woman_braid', 31),
      bandit('bandit_hollow1', 7850, 2345, 7640, 8100, 2, 'merc_dark', 2),
      bandit('bandit_hollow2', 8480, 2175, 8120, 8990, 3, 'eyepatch', 32),
      bandit('bandit_hollow3', 9080, 2350, 8800, 9300, 1, 'woman_short', 4),
      bandit('bandit_abbey1', 15300, 2310, 15080, 15560, 2, 'beard_rugged', 17),
      bandit('bandit_abbey2', 15860, 2310, 15640, 16150, 1, 'merc_crop', 4),
      bandit('bandit_abbey3', 16620, 2290, 16250, 17200, 3, 'bald_scar', 16, { helmet: 3 }),
      bandit('bandit_boughs1', 19420, 2030, 19060, 19700, 2, 'merc_dark', 1),
      bandit('bandit_boughs2', 20060, 2290, 19900, 20280, 1, 'woman_short', 34),
      bandit('bandit_manor1', 19520, 1560, 19390, 19640, 2, 'eyepatch', 2),
      bandit('bandit_manor2', 19850, 1560, 19750, 20020, 3, 'beard_rugged', 19, { helmet: 2 }),
      bandit('bandit_ruin', 21380, 1560, 20800, 21680, 3, 'merc_crop', 31, { helmet: 3 }),
      bandit('bandit_boughs3', 21060, 2104, 20640, 21450, 2, 'bald_scar', 17),
      // Beasts of the open forest (js/beasts.js): a dog beside its master, packs where the road is empty, crows over the ruins. None near the camp or a shrine
      { id: 'crow_road', kind: 'crow', x: 1700, y: 2160, minX: 1390, maxX: 2060, alt: 175 },
      { id: 'hound_road', kind: 'hound', x: 2010, y: 2300, minX: 1620, maxX: 2140 },
      { id: 'hound_oaks1', kind: 'hound', x: 6020, y: 2280, minX: 5660, maxX: 6720 }, { id: 'hound_oaks2', kind: 'hound', x: 6290, y: 2280, minX: 5700, maxX: 6740 },
      { id: 'crow_hollow', kind: 'crow', x: 7450, y: 2140, minX: 7130, maxX: 7880, alt: 175 },
      { id: 'hound_abbey', kind: 'hound', x: 15480, y: 2310, minX: 15120, maxX: 16000 },
      { id: 'crow_abbey1', kind: 'crow', x: 15760, y: 2310, minX: 15420, maxX: 16250, alt: 185 }, { id: 'crow_abbey2', kind: 'crow', x: 16950, y: 2290, minX: 16450, maxX: 17420, alt: 165 },
      { id: 'hound_boughs1', kind: 'hound', x: 20110, y: 2290, minX: 19960, maxX: 20760 }, { id: 'hound_boughs2', kind: 'hound', x: 20420, y: 2308, minX: 19980, maxX: 20800 },
      { id: 'crow_boughs', kind: 'crow', x: 21000, y: 2133, minX: 20640, maxX: 21470, alt: 170 },
      { id: 'hound_mouth2', kind: 'hound', x: 23170, y: 2300, minX: 23040, maxX: 23370 }, { id: 'hound_mouth3', kind: 'hound', x: 23300, y: 2300, minX: 23060, maxX: 23390 }, // the two before the caves
      { id: 'hound_mouth1', kind: 'hound', x: 20700, y: 2276, minX: 20560, maxX: 20980 }, // the third runs with the pack of the High Boughs
      // The Rootway
      { id: 'crow_root1', kind: 'crow', x: 1800, y: 3300, minX: 1480, maxX: 2300, alt: 130, hp: 45, deep: true },
      bandit('bandit_root', 2650, 3400, 2370, 2880, 1, 'merc_crop', 4, { deep: true }),
      bandit('bandit_root2', 4250, 3420, 3960, 4500, 2, 'woman_braid', 31, { deep: true }),
      { id: 'bear_root1', kind: 'bear', x: 2950, y: 4080, minX: 2330, maxX: 3360, hp: 200, deep: true },
      { id: 'bear_root2', kind: 'bear', x: 1900, y: 3950, minX: 1620, maxX: 2290, hp: 200, deep: true },
      { id: 'crow_root2', kind: 'crow', x: 3600, y: 3960, minX: 3420, maxX: 4300, alt: 140, hp: 45, deep: true },
      // The Weeping Grotto
      { id: 'crow_grotto1', kind: 'crow', x: 8040, y: 2926, minX: 7920, maxX: 8180, alt: 130, hp: 45, deep: true },
      { id: 'bear_grotto1', kind: 'bear', x: 8000, y: 3440, minX: 7420, maxX: 8420, hp: 230, deep: true },
      { id: 'bear_grotto2', kind: 'bear', x: 7000, y: 3520, minX: 6420, maxX: 7360, hp: 230, deep: true },
      { id: 'crow_grotto2', kind: 'crow', x: 5800, y: 3400, minX: 5500, maxX: 6180, alt: 140, hp: 45, deep: true },
      { id: 'crow_grotto3', kind: 'crow', x: 5800, y: 4220, minX: 5580, maxX: 6300, alt: 150, hp: 45, deep: true },
      { id: 'crow_grotto4', kind: 'crow', x: 6900, y: 4400, minX: 6440, maxX: 7480, alt: 170, hp: 45, deep: true },
      { id: 'bear_grotto3', kind: 'bear', x: 7150, y: 4400, minX: 6440, maxX: 7490, hp: 230, deep: true },
      { id: 'bear_grotto4', kind: 'bear', x: 8800, y: 4420, minX: 8400, maxX: 9130, hp: 360, size: 1.25, power: 1.2, deep: true }, // the one that sits on the treasure
      // The Old Mine
      bandit('bandit_mine1', 19640, 3340, 19440, 19760, 2, 'eyepatch', 2, { deep: true }),
      { id: 'crow_mine1', kind: 'crow', x: 19950, y: 4060, minX: 19640, maxX: 20280, alt: 160, hp: 45, deep: true },
      bandit('bandit_mine2', 21600, 3430, 21280, 21880, 3, 'bald_scar', 32, { deep: true, helmet: 3 }),
      bandit('bandit_mine3', 20780, 3320, 20520, 20960, 1, 'woman_short', 4, { deep: true }),
      bandit('bandit_mine4', 20950, 4200, 20640, 21280, 2, 'merc_dark', 2, { deep: true }),
      bandit('bandit_mine5', 21900, 4330, 21620, 22180, 3, 'beard_rugged', 16, { deep: true, helmet: 2 }),
      { id: 'bear_mine', kind: 'bear', x: 19200, y: 3960, minX: 18970, maxX: 20260, hp: 230, deep: true },
      { id: 'crow_mine2', kind: 'crow', x: 22700, y: 4250, minX: 22460, maxX: 22900, alt: 140, hp: 45, deep: true },
      // The secret cave: two on watch, and the one they take their orders from
      bandit('bandit_watch1', 16500, 2880, 16270, 16760, 2, 'merc_dark', 1, { deep: true }),
      bandit('bandit_watch2', 15640, 2990, 15450, 15980, 3, 'woman_braid', 19, { deep: true, helmet: 2 }),
      { id: 'bandit_king', x: 14860, y: 2990, minX: 14330, maxX: 15760, hp: 520, deep: true, size: 1.35, power: 1.35, speed: 165, head: 'beard_rugged', helmet: 4, chest: 4, arms: 4, legs: 4, sword: 7, weight: 'heavy',
        title: 'VARGA, THE BANDIT KING', felled: 'THE BANDIT KING HAS FALLEN', drop: { id: 'loot_hub_sword_7', slot: 'sword', itemId: 7, label: 'Executioner Blade (Sword #7)' } }
    ],
    lights: [
      { x: 11965, y: 2130, r: 300, c: '255,176,92', a: 0.7, f: 1, g: 2290 }, { x: 13065, y: 2130, r: 300, c: '255,176,92', a: 0.7, f: 1, g: 2290 }, { x: 10240, y: 2130, r: 300, c: '255,176,92', a: 0.7, f: 1, g: 2290 },
      { x: 12480, y: 2140, r: 260, c: '255,190,110', a: 0.5, f: 1 }, { x: 4700, y: 1470, r: 330, c: '255,176,92', a: 0.75, f: 1, g: 1600 }, { x: 6330, y: 1450, r: 300, c: '255,176,92', a: 0.6, f: 1, g: 1600 },
      { x: 19420, y: 1430, r: 330, c: '255,176,92', a: 0.75, f: 1, g: 1560 }, { x: 19830, y: 1430, r: 300, c: '255,176,92', a: 0.65, f: 1, g: 1560 }, { x: 8700, y: 2050, r: 280, c: '255,150,70', a: 0.6, f: 1, g: 2175 },
      { x: 17480, y: 2650, r: 230, c: '90,215,255', a: 0.55 }, { x: 18130, y: 2420, r: 190, c: '90,215,255', a: 0.4 } // a glow in the ravine, for whoever looks down
    ],
    passages: [rootway, grotto, mine], // and the secret cave, which js/regions/crimson-hollow.js adds: it is one with the Bleeding Dark
    mouths: MOUTHS,
    barriers: [{ id: 'cave_in_rubble', x: 24830, y: 2300, h: 330, w: 250, kind: 'rubble', night: true, when: () => introEscaped, says: 'THE TUNNEL HAS CAVED IN' }, // until the explosive from the Undead Castle
      { id: 'hollow_rubble', x: 14150, y: 2990, h: 300, w: 230, flag: 'crimson_door', side: -1, kind: 'rubble' }], // hollow_rubble: behind the Bandit King: only comes down from the dragons' side (js/crimson.js)
    // Dark shapes between the camera and the action (x in the world, h on screen)
    nearRocks: [
      ['f_fern', 700, 230], ['f_thorn', 1900, 260], ['f_dry_grass', 3300, 220], ['f_fern', 4300, 240], ['f_thorn', 5800, 270], ['f_dry_grass', 7150, 220], ['f_fern', 8050, 250], ['f_thorn', 9350, 260],
      ['f_dry_grass', 13800, 220], ['f_rubble', 14900, 240], ['f_thorn', 16050, 270], ['f_fern', 17100, 240], ['f_dry_grass', 19000, 220], ['f_thorn', 20500, 270], ['f_fern', 21900, 240]
    ].map(([k, x, h], i) => ({ k, x, h, flipX: i % 2 === 1 })),
    forest: {
      boughs, houses, rungs: [[19540, 1772, 250]], // ladders standing by themselves: x, foot, height
      giants: [T1, T2, T3, T4], roots: { [T3]: 2290, [T4]: 2350 }, // where a tree stands lower than the ground before it: behind a bank
      paved: [[13900, 14460], [16000, 17600], [18700, 18850]], // old flagstones instead of leaves
      bridges: [[5042, 6112, 1610], [19965, 20848, 1545], [17545, 18545, 2290, 'l'], [17755, 18755, 2290, 'r']], // [from, to, y, which half is left]
      // [picture, x, height, mirrored]: standing on the ground, behind everybody
      decor: [
        ['arch', 560, 470, 0], ['log', 1900, 130, 0], ['graves', 2830, 190, 0], ['column_stub', 3000 - 140, 170, 1],
        ['log', 5760, 140, 1], ['crates', 7885, 176, 0], ['tent_small', 9200, 250, 0], ['low_wall', 9420, 190, 1],
        ['sign', 10010, 250, 0], ['lantern', 10190, 270, 0], ['tent_small', 10480, 300, 0], ['bedroll', 10760, 84, 0], ['tent', 11080, 420, 0], ['bedroll', 11330, 78, 1], ['bench', 11420, 96, 0], ['pot', 11785, 170, 0], ['lantern', 11915, 270, 0], ['board', 12130, 270, 0],
        ['stall', 12480, 330, 0], ['wagon', 12880, 430, 0], ['crates', 12690, 150, 1], ['crates', 13120, 190, 0], ['lantern', 13015, 270, 0], ['sign', 13230, 250, 1],
        ['arch', 14170, 500, 0], ['column', 13840, 430, 1], ['column', 14400, 450, 0], ['graves', 14700, 170, 0], ['statue', 15300, 420, 0], ['window_wall', 15640, 470, 0], ['low_wall', 15960, 210, 1], ['column_stub', 16260, 190, 0], ['steps', 16480, 260, 0], ['window_wall', 16820, 480, 1], ['rubble', 17120, 180, 0], ['statue', 17350, 400, 1],
        ['rubble', 20420, 150, 1], ['column_stub', 22120, 180, 0], ['low_wall', 22615, 150, 1],
        ...MOUTHS.map(d => ['stump', d.x - d.dir * 152, 190, d.dir < 0 ? 1 : 0])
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
