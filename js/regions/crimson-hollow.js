'use strict';

// THE BLEEDING DARK: what lies behind the Hollow Wyrm, all the way down to Sangrath and up again into A Hidden Hollow, the Bandit King's cave.
//
// ONE CAVE, THREE REGIONS. There are no teleports in it (user's rule): DARK below is one single cave, from the door in the Violet Grave to the mouth of the
// Bandit King's cave, written once in this region's coordinates. The Violet Grave and the hub each hold a moved copy of it (the last block, at the end), so all three
// have the same rock at the same place on screen. Walk past a `seam` and crossSeam() (js/passages.js) swaps the region under your feet: nothing is seen of it.
// A seam needs 1200 px of quiet cave on both sides: no enemies, loot, shrines or shelves there, because only the region you are in has those.
//
// THE WAY (user's rule: linear, with one path off it): in at the top right -> left along the Weeping Stair -> down the shaft -> right through the Whelp Nests ->
// down again -> shrine, gate, Sangrath -> the door behind him -> up the Throat -> right through the Root Tunnel -> the rubble -> the Hidden Hollow.
// Off it: the Quiet Vein, a nook across the first shaft, with a greatsword and a big whelp.
// Everything is `deep: true`. Doors, blood, mist, whelps and Sangrath are in js/crimson.js.
const DARK = (() => {
  const fire = (x, y) => ({ x, y: y - 95, r: 330, c: '255,120,56', a: 0.8, f: 1 }), glow = (x, y, r = 300, a = 0.45) => ({ x, y: y - 90, r, c: '255,38,30', a });
  const warm = (x, y) => ({ x, y: y - 95, r: 400, c: '255,150,70', a: 0.88, f: 1 }), gem = (x, y, r = 280, a = 0.65) => ({ x, y: y - 100, r, c: '90,215,255', a });
  return {
    x0: 700, mouth: 16420, top: 0, height: 2850, end: 6600, // end: where it opens into the Violet Grave
    // The lowest floor, left to right. Two points 4 apart are a cliff
    walk: [[700, 1480], [1900, 1480], [1904, 1800], [2900, 1800], [3200, 1860], [4200, 1860], [4450, 1900], [5000, 1900], [5004, 2500], [9100, 2500], [9400, 2380], [9960, 2380], [9964, 1900], [10350, 1900], [10600, 1820], [11050, 1820], [11300, 1760],
      [14620, 1760], [15070, 1650], [15550, 1650], [16040, 1500], [16700, 1500]], // this line is the Bandit King's cave
    isles: [ // the Weeping Stair. Its right part is one mass of rock down to the shrine's roof. join: this end runs on into the next one
      { line: [[2850, 1120], [3700, 1120], [3900, 1060], [4700, 1060], [4900, 1000], [5820, 1000]], thick: 170, join: 'r' }, { line: [[5760, 1000], [6660, 1000]], thick: 1150, join: 'lr' }
    ],
    ceil: [[700, 1530], [724, 1400], [710, 1290], [800, 1180], [1100, 1130], [1500, 1120], [1800, 1150], [1888, 1190], [1904, 900], [1960, 760], [2150, 640], [2600, 590], [3200, 620], [4000, 650], [4700, 600], [5400, 660], [6000, 690], [6640, 690],
      [6664, 1830], [6730, 1780], [6820, 1700], [6990, 1600], [7250, 1510], [7750, 1480], [8250, 1500], [8620, 1570], [8800, 1700], [8900, 1860], [8945, 2150], [9000, 2170], [9200, 2130], [9370, 2040], [9400, 1800], [9500, 1580], [9700, 1500], [9950, 1520], [10150, 1580], [10400, 1540], [10700, 1500], [11050, 1510], [11400, 1450],
      [11800, 1440], [12300, 1465], [12700, 1430], [13040, 1410], [13200, 1375], [13530, 1322], [13800, 1300], [14050, 1310], [14250, 1342], [14420, 1410], [14580, 1450], [14700, 1430], [14840, 1360], [15000, 1330], [15200, 1312], [15400, 1330], [15560, 1318], [15720, 1300], [15900, 1288], [16100, 1282], [16300, 1276], [16420, 1280]],
    cover: [[0, -400], [6700, -400], [6900, 1000], [10300, 1200], [13040, 1200], [13800, 1240], [15800, 1220], [16420, 1210]], // what lies over it: nothing, then the forest
    turn: [10620, 11250],                                              // flesh to the left of this, ordinary cave rock to the right, one melting into the other
    dark: ['rgba(9,1,3,0.68)', 'rgba(9,1,3,0.68)'], rockDark: ['rgba(2,3,6,0.80)', 'rgba(2,3,8,0.27)'], // hardly any light among the flesh (user's rule)
    flesh: true, stone: { color: '#4a2224', back: '#a88a88', rock: '#d6bebc' }, gore: 5, mist: '176,20,24',
    falls: [[3560, 640, 1120], [2060, 720, 1800], [4520, 1240, 1900], [6930, 1650, 2500], [8640, 1590, 2500]], // blood that never stops running: x, from, to
    roots: [11150, 16100],                                             // roots of the forest above come through the roof
    columns: [[3500, 260, 1810], [4700, 260, 1900], [10150, 260, 1900]],
    growths: [ // [picture, x, y of its middle, height, mirrored]: grown out of the back wall
      ['c_ribs', 6050, 840, 250, 0], ['c_veins', 5250, 820, 270, 1], ['c_wound', 4420, 830, 280, 0], ['c_ribs', 3240, 860, 300, 1], ['c_veins', 2380, 1050, 340, 0], ['c_wound', 2660, 1480, 260, 1], ['c_veins', 1420, 1290, 230, 0], ['c_ribs', 1050, 1310, 220, 1],
      ['c_ribs', 3080, 1550, 270, 0], ['c_veins', 3850, 1590, 280, 1], ['c_wound', 4300, 1590, 250, 0], ['c_ribs', 5300, 1520, 330, 1], ['c_veins', 5520, 2240, 290, 0], ['c_wound', 6330, 2310, 210, 1],
      ['c_wound', 8560, 1950, 360, 1], ['c_ribs', 8150, 1790, 400, 0], ['c_veins', 7550, 1800, 420, 1], ['c_wound', 7090, 1990, 340, 0], ['c_veins', 9250, 2290, 200, 0], ['c_ribs', 9680, 1900, 330, 0], ['c_wound', 10380, 1700, 210, 1]
    ],
    dressing: [ // [picture, x, height, mirrored, floor]: c_ is the user's own art, f_ what is left of the ruins it swallowed; from `turn` on, the ordinary cave
      ['c_gore', 6250, 90, 1, 1000], ['c_knight', 5850, 170, 0, 1000], ['c_spikes', 5420, 150, 0, 1000], ['f_arch', 5000, 330, 0, 1000], ['c_sac', 4540, 170, 1, 1060], ['c_gore', 4180, 100, 0, 1060], ['c_spikes', 3580, 140, 1, 1120], ['c_knight', 3180, 165, 1, 1120],
      ['c_spikes', 1800, 110, 1, 1480], ['c_knight', 1500, 165, 0, 1480], ['c_gore', 1240, 90, 1, 1480], ['c_sac', 860, 190, 0, 1480],
      ['c_gore', 2200, 95, 1, 1800], ['c_sac', 2760, 190, 0, 1800], ['c_sac', 3330, 165, 1, 1860], ['c_spikes', 3680, 140, 0, 1860], ['c_sac', 4080, 205, 0, 1860], ['c_gore', 4600, 110, 1, 1900], ['c_spikes', 4860, 140, 1, 1900],
      ['c_spikes', 5120, 180, 0, 2500], ['c_knight', 5600, 180, 1, 2500], ['c_gore', 5730, 110, 0, 2500], ['f_column', 6290, 260, 1, 2500],
      ['c_spikes', 8850, 190, 1, 2500], ['c_pillar', 8590, 470, 1, 2500], ['c_pillar', 8170, 450, 0, 2500], ['c_throne', 7820, 430, 1, 2500], ['c_pillar', 7470, 450, 1, 2500], ['c_knight', 7200, 200, 0, 2500], ['c_pillar', 6940, 470, 0, 2500],
      ['c_gore', 9050, 90, 0, 2500], ['c_knight', 9820, 170, 1, 2380], ['c_sac', 10060, 150, 0, 1900], ['c_spikes', 10290, 130, 1, 1900],
      ['rock_cluster_vine', 11080, 170, 0, 1760], ['rock_cluster_low', 11460, 170, 1, 1760], ['rock_stalagmite_group', 11780, 190, 0, 1760], ['rock_cluster_vine', 12060, 180, 1, 1760], ['rock_spire_cluster', 12330, 190, 0, 1760], ['rock_cluster_low', 12640, 170, 0, 1760], ['rock_cluster_vine', 12830, 190, 1, 1760],
      ['rock_cluster_low', 13160, 190, 1, 1760], ['crystal_cluster', 13320, 190, 1, 1760], ['f_bedroll', 13420, 80, 0, 1760], ['rock_cluster_crystal', 13500, 230, 0, 1760], ['f_crates', 13780, 190, 1, 1760], ['rock_spire_cluster', 14080, 210, 0, 1760], ['crystal_cluster', 14500, 150, 1, 1760],
      ['rock_spire_cluster', 14730, 200, 0], ['f_crates', 14930, 150, 0], ['rock_stalagmite_group', 15130, 240, 1], ['crystal_cluster', 15420, 130, 0], ['wood_scaffold', 15620, 200, 1], ['rock_cluster_crystal', 15880, 150, 0]
    ],
    webs: [[11420, 1470, 180, 0.2, 1.6], [12560, 1465, 190, 1.7, 3.0], [14440, 1420, 190, 1.8, 3.2]],
    braziers: [[5640, 1000], [2960, 1120], [1000, 1480], [2460, 1800], [4740, 1900], [5880, 2500], [6830, 2500], [8720, 2500], [9500, 2380], [10180, 1900], [11620, 1760], [12500, 1760], [13650, 1760], [14280, 1760], 15760],
    lights: [fire(5640, 1000), fire(2960, 1120), fire(1000, 1480), fire(2460, 1800), fire(4740, 1900), fire(5880, 2500), fire(6830, 2500), fire(8720, 2500), fire(9500, 2380), fire(10180, 1900),
      glow(6350, 1000, 260, 0.45), glow(4450, 1060, 300, 0.35), glow(3500, 1120, 280, 0.35), glow(1500, 1480, 300, 0.4), glow(2280, 1400, 300, 0.3), glow(3350, 1860, 280, 0.35), glow(4080, 1860, 300, 0.4), glow(5200, 2480, 320, 0.4), glow(5350, 1900, 300, 0.3), glow(8410, 2490, 420, 0.7), glow(7820, 2400, 520, 0.5), glow(7300, 2460, 420, 0.4), glow(9150, 2480, 260, 0.35), glow(9750, 2050, 300, 0.4),
      warm(11620, 1760), gem(12050, 1760, 230, 0.4), warm(12500, 1760), gem(13300, 1760, 330, 0.75), warm(13650, 1760), warm(14280, 1760), gem(14500, 1760), { x: 15050, y: 1570, r: 240, c: '90,215,255', a: 0.45 }, gem(15420, 1650, 270), warm(15760, 1555)]
  };
})();
// The ground of any stretch of it, for a region where it lies dx, dy further on
function darkGround(R, from, to, dx = 0, dy = 0) {
  const add = (line, thick) => line.forEach(([x1, y1], i) => {
    const b = line[i + 1]; if (!b || b[0] <= from || x1 >= to || b[0] - x1 < 10) return;
    if (b[1] === y1) R.platforms.push({ x: x1 + dx, y: y1 + dy, w: b[0] - x1, style: 'passage', solid: true, oneWay: false, fillH: thick, deep: true });
    else R.slopes.push({ x1: x1 - 20 + dx, y1: y1 + dy, x2: b[0] + 20 + dx, y2: b[1] + dy, style: 'passage', deep: true });
  });
  add(DARK.walk, 700); DARK.isles.forEach(s => add(s.line, s.thick));
}
{
  const R = { platforms: [], slopes: [] }; darkGround(R, 0, 16700);
  const rock = (x, y, w, fillH) => R.platforms.push({ x, y, w, style: 'passage_rock', solid: true, oneWay: false, fillH, deep: true }); // rock nobody sees: where the roof drops, its line alone does not stop anybody
  rock(560, 560, 1324, 560); rock(8950, 1300, 430, 810);
  const shelf = (x, y, w = 170) => R.platforms.push({ x, y, w, style: 'flesh_ledge', solid: false, oneWay: true, deep: true });
  shelf(2590, 1290); shelf(2330, 1450); shelf(2590, 1625); shelf(2050, 1420, 160);       // the first shaft; the last one leads across to the Quiet Vein
  shelf(5300, 2045); shelf(5080, 2195); shelf(5300, 2345);                              // the second
  shelf(9560, 2220); shelf(9760, 2060);                                                 // up the Throat
  const whelp = (id, x, y, minX, maxX, more = {}) => ({ id, kind: 'redwhelp', x, y, minX, maxX, deep: true, ...more });

  defineRegion({
    id: 'crimson_hollow',
    roomId: 'crimson_hollow', // in saves: never change
    name: 'The Bleeding Dark',
    width: 16700,
    height: 2850,
    start: { x: 6100, y: 2500 },
    art: { packs: ['cave_1', 'cave_2', 'cave_3', 'cave_4', 'cave_5', 'cave_6', 'forest_ruins', 'flesh_floors', 'flesh_growths', 'flesh_hall', 'flesh_heart', 'flesh_wall'], layers: [] },
    mist: '176,20,24',
    openTop: true,
    crimson: true, // js/crimson.js
    zones: [
      { name: 'The Quiet Vein', x0: 0, x1: 1900, y0: 0, y1: 1700, deep: true }, { name: 'The Weeping Stair', x0: 1900, x1: 6700, y0: 0, y1: 1330, deep: true }, { name: 'The Whelp Nests', x0: 1900, x1: 5700, y0: 1330, y1: 2100, deep: true },
      { name: 'The Blood Floor', x0: 4900, x1: 6660, y0: 2100, y1: 2850, deep: true }, { name: "Sangrath's Hall", x0: 6660, x1: 8980, y0: 1400, y1: 2850, deep: true }, { name: 'The Throat', x0: 8980, x1: 11000, y0: 1300, y1: 2850, deep: true },
      { name: 'The Root Tunnel', x0: 11000, x1: 13040, y0: 1200, y1: 2850, deep: true },
      { name: 'The Blood Floor', x0: 0, x1: 16700, y0: 0, y1: 2850 } // for lists of shrines, which ask for ordinary ground
    ],
    platforms: R.platforms, slopes: R.slopes,
    bonfires: [{ id: 'bf_crimson', x: 6100, y: 2500, h: 160 }],
    barriers: [{ id: 'sangrath_door', x: 9010, y: 2500, h: 330, boss: 'sangrath', wait: 5.2, flesh: true }], // the only way on lies behind him
    seal: { x: 8410, y: 2500 }, // cemented shut. Give it `needs: '<key item id>'` once the place under it is built
    loot: [
      { id: 'loot_dragon_heart', x: 7820, y: 2500, slot: 'key', itemId: 'dragon_heart', label: 'Dragon Heart', after: 'sangrath' },
      { id: 'loot_dark_greatsword', x: 880, y: 1480, slot: 'sword', itemId: 29, label: 'Demonic Greatsword' } // off the path
    ],
    enemies: [
      whelp('whelp_c1', 3650, 1120, 3080, 3960), whelp('whelp_c3', 3250, 1120, 2920, 3900, { alt: 175 }),
      whelp('whelp_c8', 1250, 1480, 790, 1800, { size: 1.3, power: 1.25, hp: 190 }),
      whelp('whelp_c4', 3000, 1800, 2350, 3600), whelp('whelp_c6', 4000, 1860, 3250, 4900), whelp('whelp_c7', 4350, 1860, 3400, 4920, { alt: 180 }),
      whelp('whelp_c5', 5450, 2500, 5080, 5800),
      whelp('whelp_c9', 9600, 2380, 9420, 9920), whelp('whelp_c2', 10080, 1900, 9990, 10360)
    ],
    bosses: [
      { id: 'sangrath', kind: 'dread', name: 'SANGRATH, KEEPER OF THE SEAL', felled: 'SANGRATH HAS FALLEN', x: 8050, y: 2500, minX: 7090, maxX: 8620, hp: 1050, size: 1.7, deep: true, arena: { x0: 6532, x1: 8970, yMax: 2850 }, gate: { x: 6490, y: 2500, tall: 370, loadAt: 3000 } }
    ],
    lights: [],
    passages: [DARK]
  });
  DARK.home = REGIONS.crimson_hollow;
}
// Two regions into one cave. dx, dy: where this region's coordinates lie from there. x: the seam, in this region's own
{
  const dark = REGIONS.crimson_hollow, hub = REGIONS.hub, grave = REGIONS.violet_grave, S = { grave: [grave.grave.ox + 330 - DARK.end, grave.grave.floor - 1000], hub: [1200, 1230] };
  const shift = (list, dx, dy, xs = [0], ys = [1]) => list.map(q => q.map((v, i) => xs.includes(i) ? v + dx : ys.includes(i) ? v + dy : v));
  const moved = (dx, dy, more) => ({ ...DARK, of: DARK, dx, dy, x0: DARK.x0 + dx, mouth: DARK.mouth + dx, top: DARK.top + dy, height: DARK.height + dy, turn: DARK.turn.map(x => x + dx),
    walk: shift(DARK.walk, dx, dy), ceil: shift(DARK.ceil, dx, dy), cover: shift(DARK.cover, dx, dy), isles: DARK.isles.map(s => ({ ...s, line: shift(s.line, dx, dy) })), columns: shift(DARK.columns, dx, dy, [0], [2]),
    dressing: DARK.dressing.map(([k, x, h, f, y]) => [k, x + dx, h, f, ...(y === undefined ? [] : [y + dy])]), braziers: DARK.braziers.map(q => Array.isArray(q) ? [q[0] + dx, q[1] + dy] : q + dx), lights: DARK.lights.map(l => ({ ...l, x: l.x + dx, y: l.y + dy })), ...more });
  const join = (r, x, y, side, [dx, dy]) => { // side: which way you walk to leave the region r
    (r.seams = r.seams || []).push({ x: x + dx, y: y + dy, side, to: 'crimson_hollow', dx: -dx, dy: -dy }); (dark.seams = dark.seams || []).push({ x, y, side: -side, to: r.id, dx, dy });
  };
  darkGround(grave, 4000, DARK.end + 20, ...S.grave); darkGround(hub, 10400, 16040, ...S.hub);
  // Under the Violet Grave the cave ends at the door; further right there is only the grave's own floor
  grave.passages.push(moved(...S.grave, { mouth: DARK.end + S.grave[0], lip: 'wyrm_door' }));
  hub.passages.push(moved(...S.hub, { x0: 11500 }));
  join(grave, 5250, 1000, -1, S.grave); join(hub, 11700, 1760, -1, S.hub);
}
