'use strict';

// THE BLEEDING DARK: what lies behind the Hollow Wyrm, all the way down to Sangrath and up again into A Hidden Hollow, the Bandit King's cave.
//
// ONE CAVE, THREE REGIONS. There are no teleports in it (user's rule): DARK below is one single cave, from the door in the Violet Grave to the mouth of the
// Bandit King's cave, written once in this region's coordinates. The Violet Grave and the hub each hold a moved copy of it (the last block, at the end), so all three
// have the same rock at the same place on screen. Walk past a `seam` and crossSeam() (js/passages.js) swaps the region under your feet: nothing is seen of it.
// A seam needs 1200 px of quiet cave on both sides: no enemies, loot, shrines or shelves there, because only the region you are in has those.
//
// THE WAY (user's rules: linear, with one path off it, and it leads back towards the Emberwood, so LEFT all the way): in at the top right -> left along the Weeping
// Stair -> down the shaft -> left through the Whelp Nests -> down again -> shrine, gate, Sangrath -> the door behind him -> the Throat -> left through the Root
// Tunnel, UNDER the Bandit King's hall -> up the shaft at its end -> right, through the rubble, into the Hidden Hollow from behind: back where it all began.
// Off it: the Quiet Vein, a nook under the Weeping Stair, with a greatsword and a big whelp.
// Everything is `deep: true`. Doors, blood, mist, whelps and Sangrath are in js/crimson.js.
const DARK = (() => {
  return {
    x0: 11900, mouth: 27468, top: 0, height: 2950, end: 27408, // end: where it opens into the Violet Grave
    ravine: 16420, // where the Bandit King's hall, the upper floor on the left, opens into the ravine of the Emberwood
    // The lowest floor, left to right. Two points 4 apart are a cliff
    walk: [[11900, 2580], [12800, 2580], [13100, 2560], [14200, 2560], [14500, 2600], [15400, 2600], [15800, 2540], [16500, 2540], [16900, 2500], [20620, 2500], [20760, 2425], [20850, 2425], [20980, 2500], /* the shrine's rise */ [21456, 2500], [21460, 1900], [22010, 1900], [22260, 1860], [23260, 1860], [23560, 1800], [24556, 1800],
      [24560, 1560], [25640, 1560], [25644, 1060], [25700, 1060], [25900, 1000], [27468, 1000]],
    isles: [ // the Bandit King's hall, over the tunnel you come by, and the Weeping Stair. join: this end runs on into the next one
      { line: [[12520, 1760], [14620, 1760], [15070, 1650], [15550, 1650], [16040, 1500], [16560, 1500]], thick: 480 },
      { line: [[24558, 1120], [25300, 1120], [25500, 1060], [25704, 1060]], thick: 170, join: 'r' }
    ],
    ceil: [[11900, 2630], [11924, 2500], [11906, 2300], [11930, 2020], [11904, 1720], [11990, 1520], [12200, 1440], [12700, 1430], [13040, 1410], [13200, 1375], [13530, 1322], [13800, 1300], [14050, 1310], [14250, 1342], [14420, 1410], [14580, 1450], [14700, 1430], [14840, 1360], [15000, 1330], [15200, 1312], [15400, 1330], [15560, 1318], [15720, 1300], [15900, 1288], [16100, 1282], [16300, 1276], [16420, 1280], [16460, 1280], [16464, 1990], [16700, 2000], [17090, 2040], [17260, 2130], [17460, 2170], [17515, 2150], [17560, 1860], [17660, 1700], [17840, 1570], [18210, 1500], [18710, 1480], [19210, 1510], [19470, 1600], [19640, 1700], [19730, 1780], [19796, 1830], [19800, 2140], [20100, 2160], [20696, 2140], [20704, 1700], [20760, 1400], [20900, 1300], [21400, 1240], [22000, 1260], [22700, 1230], [23300, 1270], [23604, 1200], [23612, 900], [23668, 760], [23858, 640], [24308, 590], [24908, 620], [25500, 650], [26100, 600], [26700, 660], [27100, 690], [27448, 690], [27468, 1050]],
    cover: [[0, 1200], [13040, 1200], [13800, 1240], [15800, 1220], [16420, 1210], [16900, 1100], [19600, 1000], [20600, -400], [28000, -400]], // what lies over it: the forest, then nothing
    turn: [16450, 17100], fleshRight: true,                            // ordinary cave rock to the left of this, flesh to the right, one melting into the other
    dark: ['rgba(9,1,3,0.68)', 'rgba(9,1,3,0.68)'], rockDark: ['rgba(2,3,6,0.80)', 'rgba(2,3,8,0.27)'], // hardly any light among the flesh (user's rule)
    depths: [17530, 26960],                                            // here the back wall is torn open and the living cavern shows behind it (js/depths.js)
    flesh: true, stone: { color: '#4a2224', back: '#a88a88', rock: '#d6bebc' }, gore: 5, mist: '176,20,24',
    falls: [[25200, 630, 1120], [24180, 720, 1800], [21940, 1260, 1900], [19530, 1650, 2500], [17820, 1590, 2500]], // blood that never stops running: x, from, to
    roots: [11990, 16100],                                             // roots of the forest above come through the roof
    columns: [[22960, 260, 1870], [21760, 260, 1900], [13300, 300, 2560], [15560, 320, 2580]],
    growths: [ // [picture, x, y of its middle, height, mirrored]: grown out of the back wall
      ['c_ribs', 26920, 840, 250, 0], ['c_veins', 26210, 820, 270, 1], ['c_wound', 25630, 830, 280, 0], ['c_ribs', 24898, 860, 300, 1], ['c_veins', 24088, 1050, 340, 0], ['c_wound', 23800, 1480, 260, 0], ['c_veins', 25040, 1350, 230, 1], ['c_ribs', 25260, 1400, 220, 0],
      ['c_ribs', 23380, 1550, 270, 1], ['c_veins', 22610, 1590, 280, 0], ['c_wound', 22160, 1590, 250, 1], ['c_ribs', 21160, 1520, 330, 0], ['c_veins', 20940, 2240, 290, 1], ['c_wound', 20130, 2310, 210, 0], ['c_wound', 17900, 1950, 360, 0], ['c_ribs', 18310, 1790, 400, 1],
      ['c_veins', 18910, 1800, 420, 0], ['c_wound', 19370, 1990, 340, 1], ['c_veins', 17210, 2290, 200, 1]
    ],
    dressing: [ // [picture, x, height, mirrored, floor]: c_ is the user's own art, f_ what is left of the ruins it swallowed; left of `turn`, the ordinary cave
      ['c_gore', 27098, 90, 1, 1000], ['c_knight', 26743, 170, 0, 1000], ['c_spikes', 26361, 150, 0, 1000], ['f_arch', 25989, 330, 0, 1000], ['c_sac', 25660, 170, 1, 1060], ['c_gore', 25570, 100, 0, 1060], ['c_spikes', 25195, 140, 1, 1120], ['c_knight', 24846, 165, 1, 1120],
      ['c_spikes', 24660, 110, 0, 1560], ['c_knight', 24960, 165, 1, 1560], ['c_gore', 25130, 90, 0, 1560], ['c_sac', 25370, 170, 1, 1560], ['c_gore', 24260, 95, 0, 1800], ['c_sac', 23700, 190, 1, 1800], ['c_sac', 23130, 165, 0, 1860], ['c_spikes', 22780, 140, 1, 1860],
      ['c_sac', 22380, 205, 1, 1860], ['c_gore', 21860, 110, 0, 1900], ['c_spikes', 21600, 140, 0, 1900], ['c_spikes', 21340, 180, 1, 2500], ['c_knight', 20860, 180, 0, 2500], ['c_gore', 20730, 110, 1, 2500], ['f_column', 20170, 260, 0, 2500], ['c_spikes', 17610, 190, 0, 2500],
      ['c_pillar', 17870, 470, 0, 2500], ['c_pillar', 18290, 450, 1, 2500], ['c_throne', 18640, 430, 0, 2500], ['c_pillar', 18990, 450, 0, 2500], ['c_knight', 19260, 200, 1, 2500], ['c_pillar', 19520, 470, 1, 2500], ['c_gore', 17410, 90, 1, 2500], ['rock_cluster_low', 13160, 190, 1, 1760],
      ['crystal_cluster', 13320, 190, 1, 1760], ['f_bedroll', 13420, 80, 0, 1760], ['rock_cluster_crystal', 13500, 230, 0, 1760], ['f_crates', 13780, 190, 1, 1760], ['rock_spire_cluster', 14080, 210, 0, 1760], ['crystal_cluster', 14500, 150, 1, 1760], ['rock_spire_cluster', 14730, 200, 0, 1733], ['f_crates', 14930, 150, 0, 1684],
      ['rock_stalagmite_group', 15130, 240, 1, 1650], ['crystal_cluster', 15420, 130, 0, 1650], ['wood_scaffold', 15620, 200, 1, 1629], ['rock_cluster_crystal', 15880, 150, 0, 1549], ['c_knight', 16700, 170, 1, 2520], ['c_sac', 17060, 150, 0, 2500], ['c_spikes', 16560, 130, 0, 2536], ['rock_cluster_vine', 12080, 190, 0, 2580],
      ['crystal_cluster', 12620, 150, 1, 2580], ['rock_stalagmite_group', 12880, 220, 0, 2570], ['rock_spire_cluster', 13560, 240, 1, 2560], ['rock_cluster_low', 13900, 190, 0, 2560], ['crystal_cluster', 14180, 170, 1, 2560], ['rock_cluster_vine', 14620, 200, 1, 2600], ['rock_spire_cluster', 15060, 230, 0, 2600], ['rock_cluster_crystal', 15360, 210, 0, 2600],
      ['rock_stalagmite_group', 15900, 230, 1, 2540], ['rock_cluster_low', 16250, 180, 0, 2540]
    ],
    webs: [[14440, 1420, 190, 1.8, 3.2], [11960, 1530, 180, 0.2, 1.6], [13380, 2280, 180, 0.6, 2.2], [15740, 2190, 190, 1.7, 3]],
    braziers: [[26556, 1000], [24654, 1120], [25540, 1560], [24000, 1800], [21720, 1900], [20580, 2500], [19630, 2500], [17740, 2500], [13650, 1760], [14280, 1760], [15760, 1586], [16960, 2500], [16240, 2540], [15200, 2600], [14040, 2560], [12780, 2580]],
    lights: [
      { x: 26556, y: 905, r: 330, c: '255,120,56', a: 0.8, f: 1 }, { x: 24654, y: 1025, r: 330, c: '255,120,56', a: 0.8, f: 1 }, { x: 25540, y: 1465, r: 330, c: '255,120,56', a: 0.8, f: 1 }, { x: 24000, y: 1705, r: 330, c: '255,120,56', a: 0.8, f: 1 },
      { x: 21720, y: 1805, r: 330, c: '255,120,56', a: 0.8, f: 1 }, { x: 20580, y: 2405, r: 330, c: '255,120,56', a: 0.8, f: 1 }, { x: 19630, y: 2405, r: 330, c: '255,120,56', a: 0.8, f: 1 }, { x: 17740, y: 2405, r: 330, c: '255,120,56', a: 0.8, f: 1 },
      { x: 27186, y: 910, r: 260, c: '255,38,30', a: 0.45 }, { x: 25638, y: 970, r: 300, c: '255,38,30', a: 0.35 }, { x: 25125, y: 1030, r: 280, c: '255,38,30', a: 0.35 }, { x: 24960, y: 1470, r: 300, c: '255,38,30', a: 0.4 },
      { x: 24180, y: 1310, r: 300, c: '255,38,30', a: 0.3 }, { x: 23110, y: 1770, r: 280, c: '255,38,30', a: 0.35 }, { x: 22380, y: 1770, r: 300, c: '255,38,30', a: 0.4 }, { x: 21260, y: 2390, r: 320, c: '255,38,30', a: 0.4 },
      { x: 21110, y: 1810, r: 300, c: '255,38,30', a: 0.3 }, { x: 18050, y: 2400, r: 420, c: '255,38,30', a: 0.7 }, { x: 18640, y: 2310, r: 520, c: '255,38,30', a: 0.5 }, { x: 19160, y: 2370, r: 420, c: '255,38,30', a: 0.4 },
      { x: 17310, y: 2390, r: 260, c: '255,38,30', a: 0.35 }, { x: 13300, y: 1660, r: 330, c: '90,215,255', a: 0.75 }, { x: 13650, y: 1665, r: 400, c: '255,150,70', a: 0.88, f: 1 }, { x: 14280, y: 1665, r: 400, c: '255,150,70', a: 0.88, f: 1 },
      { x: 14500, y: 1660, r: 280, c: '90,215,255', a: 0.65 }, { x: 15050, y: 1570, r: 240, c: '90,215,255', a: 0.45 }, { x: 15420, y: 1550, r: 270, c: '90,215,255', a: 0.65 }, { x: 15760, y: 1460, r: 400, c: '255,150,70', a: 0.88, f: 1 },
      { x: 16960, y: 2405, r: 330, c: '255,120,56', a: 0.8, f: 1 }, { x: 16240, y: 2445, r: 400, c: '255,150,70', a: 0.88, f: 1 }, { x: 16640, y: 2430, r: 280, c: '255,38,30', a: 0.4 }, { x: 15200, y: 2505, r: 400, c: '255,150,70', a: 0.88, f: 1 },
      { x: 15360, y: 2500, r: 260, c: '90,215,255', a: 0.5 }, { x: 14180, y: 2460, r: 260, c: '90,215,255', a: 0.5 }, { x: 14040, y: 2465, r: 400, c: '255,150,70', a: 0.88, f: 1 }, { x: 12780, y: 2485, r: 400, c: '255,150,70', a: 0.88, f: 1 },
      { x: 12620, y: 2480, r: 240, c: '90,215,255', a: 0.5 }, { x: 12200, y: 2000, r: 260, c: '90,215,255', a: 0.35 }
    ]
  };
})();
// The ground of any stretch of it, for a region where it lies dx, dy further on
function darkGround(R, from, to, dx = 0, dy = 0, upTo = 1e9) { // upTo: the same for the floors above the lowest
  const add = (line, thick, end = 1e9) => line.forEach(([x1, y1], i) => {
    const b = line[i + 1]; if (!b || b[0] <= from || x1 >= to || b[0] - x1 < 10) return;
    if (b[1] === y1) R.platforms.push({ x: x1 + dx, y: y1 + dy, w: Math.min(b[0], end) - x1, style: 'passage', solid: true, oneWay: false, fillH: thick, deep: true });
    else R.slopes.push({ x1: x1 - 20 + dx, y1: y1 + dy, x2: b[0] + 20 + dx, y2: b[1] + dy, style: 'passage', deep: true });
  });
  add(DARK.walk, 700, to); /* cut off there: the hub's copy ran on through the Old Mine as a floor nobody saw */ to = Math.min(to, upTo); DARK.isles.forEach(s => add(s.line, s.thick));
}
{
  const R = { platforms: [], slopes: [] }; darkGround(R, 0, 28000);
  const rock = (x, y, w, fillH) => R.platforms.push({ x, y, w, style: 'passage_rock', solid: true, oneWay: false, fillH, deep: true }); // rock nobody sees: where the roof drops, its line alone does not stop anybody
  rock(22280, 560, 1326, 620); rock(19810, 1300, 880, 840); rock(17080, 1300, 430, 810);
  const shelf = (x, y, w = 170) => R.platforms.push({ x, y, w, style: 'flesh_ledge', solid: false, oneWay: true, deep: true });
  shelf(24298, 1290); shelf(24038, 1450); shelf(24298, 1625);                           // the first shaft; from the last one into the Quiet Vein
  shelf(21110, 2045); shelf(21210, 2195); shelf(20990, 2345);                           // the second
  const ledge = (x, y) => R.platforms.push({ x, y, w: 180, style: 'grey_ledge', solid: false, oneWay: true, deep: true });
  [[12060, 2420], [12290, 2260], [12060, 2095], [12290, 1930]].forEach(q => ledge(...q)); // up out of the Root Tunnel, behind the rubble
  const whelp = (id, x, y, minX, maxX, more = {}) => ({ id, kind: 'redwhelp', x, y, minX, maxX, deep: true, ...more });

  defineRegion({
    id: 'crimson_hollow',
    roomId: 'crimson_hollow', // in saves: never change
    name: 'The Bleeding Dark',
    cinder: 1.9,
    width: 27700,
    height: 2950,
    start: { x: 20360, y: 2500 },
    art: { packs: ['cave_1', 'cave_2', 'cave_3', 'cave_4', 'cave_5', 'cave_6', 'forest_ruins', 'flesh_floors', 'flesh_growths', 'flesh_hall', 'flesh_heart', 'flesh_wall', 'way_art_maw'], layers: ['bloodFar', 'bloodMid', 'bloodTop', 'bloodLow'] },
    mist: '176,20,24',
    openTop: true,
    crimson: true, // js/crimson.js
    zones: [
      { name: 'The Quiet Vein', x0: 24560, x1: 25700, y0: 1240, y1: 1700, deep: true }, { name: 'The Weeping Stair', x0: 23600, x1: 27700, y0: 0, y1: 1330, deep: true }, { name: 'The Whelp Nests', x0: 21456, x1: 24560, y0: 1200, y1: 2100, deep: true },
      { name: 'The Blood Floor', x0: 19800, x1: 21560, y0: 1240, y1: 2950, deep: true }, { name: "Sangrath's Hall", x0: 17480, x1: 19800, y0: 1400, y1: 2950, deep: true }, { name: 'The Throat', x0: 16450, x1: 17480, y0: 1900, y1: 2950, deep: true },
      { name: 'The Root Tunnel', x0: 11800, x1: 16450, y0: 1200, y1: 2950, deep: true },
      { name: 'The Blood Floor', x0: 0, x1: 27700, y0: 0, y1: 2950 } // for lists of shrines, which ask for ordinary ground
    ],
    platforms: R.platforms, slopes: R.slopes,
    bonfires: [{ id: 'bf_crimson', x: 20360, y: 2500, h: 160 }],
    barriers: [{ id: 'sangrath_door', x: 17450, y: 2500, h: 330, boss: 'sangrath', wait: 5.2, art: 'd_maw' }], // the only way on lies behind him
    seal: { x: 18050, y: 2500 }, // cemented shut. Give it `needs: '<key item id>'` once the place under it is built
    loot: [
      { id: 'loot_dragon_heart', x: 18640, y: 2500, slot: 'key', itemId: 'dragon_heart', label: 'Dragon Heart', after: 'sangrath' },
      { id: 'loot_dark_greatsword', x: 25440, y: 1560, slot: 'sword', itemId: 29, label: 'Demonic Greatsword' } // off the path
    ],
    enemies: [
      whelp('whelp_c8', 25210, 1560, 24660, 25560, { size: 1.3, power: 1.25, hp: 190 }),
      whelp('whelp_c1', 24200, 1800, 23640, 24500, { alt: 175 }), whelp('whelp_c4', 23460, 1800, 22860, 24110), whelp('whelp_c6', 22460, 1860, 21560, 23210), whelp('whelp_c7', 22110, 1900, 21540, 23060, { alt: 180 }),
      whelp('whelp_c5', 21200, 2500, 21030, 21400), whelp('whelp_c3', 23140, 1860, 22600, 23900, { alt: 175 }), // c3 used to hang over the shrine
      whelp('whelp_c9', 16900, 2500, 16540, 17040), whelp('whelp_c2', 16380, 2540, 16110, 16800)
    ],
    bosses: [
      { id: 'sangrath', kind: 'dread', name: 'SANGRATH, KEEPER OF THE SEAL', felled: 'SANGRATH HAS FALLEN', x: 18410, y: 2500, minX: 17840, maxX: 19370, hp: 1050, size: 1.7, deep: true, arena: { x0: 17490, x1: 19928, yMax: 2950 }, gate: { x: 19970, y: 2500, tall: 370, loadAt: 3000 } }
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
  darkGround(grave, 24600, DARK.end + 20, ...S.grave); darkGround(hub, 11800, 17600, ...S.hub, 16040); // the hub has the lip above the ravine itself
  hub.platforms.push(...dark.platforms.filter(p => p.style === 'grey_ledge').map(p => ({ ...p, x: p.x + S.hub[0], y: p.y + S.hub[1] })));
  // Under the Violet Grave the cave ends at the door; further right there is only the grave's own floor
  grave.passages.push(moved(...S.grave, { mouth: DARK.end + S.grave[0], lip: 'wyrm_door' }));
  hub.passages.push(moved(...S.hub, { mouth: DARK.ravine + S.hub[0] }));
  join(grave, DARK.end - 1350, 1000, -1, S.grave); join(hub, 14900, 2600, 1, S.hub);
}
