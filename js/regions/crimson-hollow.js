'use strict';

// THE BLEEDING DARK: what lies behind the Hollow Wyrm's door. It runs from there to the Bandit King's cave in the Emberwood (region hub).
// Everything is one closed passage (js/passages.js), three floors deep, and always `deep: true`. Its blood, mist, doors, whelps and Sangrath are in js/crimson.js.
// In at the top right (the Wyrm's door), out at the top left (the forest). Down either shaft and along the bottom to the left: the shrine, the gate, Sangrath's hall
// and the sealed door in its floor. What is under that door comes later.
{
  const platforms = [], slopes = [], END = 7560;
  const ground = (line, thick) => line.forEach(([x1, y1], i) => {
    const b = line[i + 1]; if (!b) return;
    if (b[1] === y1) platforms.push({ x: x1, y: y1, w: b[0] - x1, style: 'passage', solid: true, oneWay: false, fillH: thick, deep: true });
    else slopes.push({ x1: x1 - 20, y1, x2: b[0] + 20, y2: b[1], style: 'passage', deep: true });
  });
  const walk = [[120, 2300], [2600, 2300], [2900, 2360], [4300, 2360], [4600, 2250], [5600, 2250], [5900, 2340], [END, 2340]];
  const isles = [
    { line: [[2600, 1180], [3900, 1180]], thick: 170 }, { line: [[4350, 1140], [5700, 1140], [5900, 1200], [6500, 1200]], thick: 170 }, { line: [[6950, 1180], [END + 60, 1180]], thick: 170 }, // the top floor
    { line: [[2600, 1740], [3300, 1740], [3500, 1800], [4500, 1800]], thick: 170 }, { line: [[4950, 1760], [6100, 1760], [6300, 1700], [END + 60, 1700]], thick: 170 }                        // the middle one
  ];
  ground(walk, 700); isles.forEach(s => ground(s.line, s.thick));
  platforms.push({ x: 2330, y: 500, w: 330, style: 'passage_rock', solid: true, oneWay: false, fillH: 1330, deep: true }); // the rock between the floors and Sangrath's hall: the roof line alone does not stop anybody walking
  const shelf = (x, y, w) => platforms.push({ x, y, w, style: 'flesh_ledge', solid: false, oneWay: true, deep: true });
  [[3930, 1645, 170], [4160, 1490, 170], [3930, 1335, 170], [6530, 1540, 170], [6750, 1375, 180]].forEach(q => shelf(...q)); // top to middle, left and right
  [[4540, 2090, 170], [4750, 1930, 170]].forEach(q => shelf(...q));                                                       // middle to bottom
  const fire = (x, y) => ({ x, y: y - 95, r: 330, c: '255,120,56', a: 0.8, f: 1 }), glow = (x, y, r = 300, a = 0.45) => ({ x, y: y - 90, r, c: '255,38,30', a });
  const whelp = (id, x, y, minX, maxX, more = {}) => ({ id, kind: 'redwhelp', x, y, minX, maxX, deep: true, ...more });

  defineRegion({
    id: 'crimson_hollow',
    roomId: 'crimson_hollow', // in saves: never change
    name: 'The Bleeding Dark',
    width: 7680,
    height: 2690,
    start: { x: 7250, y: 1180 },
    art: { packs: ['cave_1', 'cave_2', 'cave_3', 'cave_4', 'cave_5', 'cave_6', 'forest_ruins', 'flesh_floors', 'flesh_growths', 'flesh_hall', 'flesh_heart', 'flesh_wall'], layers: [] },
    mist: '176,20,24',
    openTop: true,
    crimson: true, // js/crimson.js
    zones: [
      { name: 'The Weeping Stair', x0: 0, x1: 7680, y0: 0, y1: 1480, deep: true }, { name: 'The Whelp Nests', x0: 2560, x1: 7680, y0: 1480, y1: 1960, deep: true },
      { name: "Sangrath's Hall", x0: 0, x1: 2330, y0: 1200, y1: 2690, deep: true }, { name: 'The Blood Floor', x0: 2330, x1: 7680, y0: 1960, y1: 2690, deep: true },
      { name: 'The Blood Floor', x0: 0, x1: 7680, y0: 0, y1: 2690 } // for lists of shrines, which ask for ordinary ground
    ],
    platforms, slopes,
    bonfires: [{ id: 'bf_crimson', x: 3480, y: 2360, h: 160 }],
    // Doors between regions (js/crimson.js). flag: open for good once somebody has opened it from its open side. shut: what it says to whoever stands on the wrong side
    gateways: [
      { x: 7250, y: 1180, to: 'violet_grave', tx: 372, ty: 3400, flag: 'grave_door', label: 'the Violet Grave' },
      { x: 2900, y: 1180, to: 'hub', tx: 15180, ty: 2990, flag: 'crimson_door', label: 'the Emberwood' }
    ],
    seal: { x: 640, y: 2300 }, // cemented shut. Give it `needs: '<key item id>'` once the place under it is built
    loot: [{ id: 'loot_dragon_heart', x: 1240, y: 2300, slot: 'key', itemId: 'dragon_heart', label: 'Dragon Heart', after: 'sangrath' }],
    enemies: [
      whelp('whelp_c1', 5150, 1140, 4600, 5680), whelp('whelp_c2', 3500, 1180, 3120, 3860), whelp('whelp_c3', 3750, 1180, 3120, 3880, { alt: 175 }),
      whelp('whelp_c4', 5900, 1760, 5020, 6280), whelp('whelp_c5', 7000, 1700, 6350, 7440), whelp('whelp_c6', 3650, 1800, 2760, 4440), whelp('whelp_c7', 3950, 1800, 2760, 4460, { alt: 180 }),
      whelp('whelp_c8', 6700, 2340, 5950, 7400, { size: 1.3, power: 1.25, hp: 190 }), whelp('whelp_c9', 5150, 2250, 4640, 5560)
    ],
    bosses: [
      { id: 'sangrath', kind: 'dread', name: 'SANGRATH, KEEPER OF THE SEAL', felled: 'SANGRATH HAS FALLEN', x: 1000, y: 2300, minX: 430, maxX: 1960, hp: 1050, size: 1.7, deep: true, arena: { x0: 120, x1: 2330, yMax: 2690 }, gate: { x: 2372, y: 2300, tall: 440, loadAt: 3000 } }
    ],
    lights: [],
    passages: [{
      x0: 120, mouth: END, closed: true, top: 0, height: 2690, walk, isles,
      dark: ['rgba(9,1,3,0.68)', 'rgba(9,1,3,0.68)'],                  // hardly any light (user's rule)
      flesh: true,                                                     // built of its own art, not the caves' (js/passages.js)
      stone: { color: '#4a2224', back: '#a88a88', rock: '#d6bebc' },   // how dark that art is behind you and around you
      gore: 5,                                                         // painted in blood: js/crimson.js. The number is the seed
      cover: [[0, -400], [END, -400]], webs: [],
      ceil: [[120, 2350], [144, 2240], [126, 2150], [166, 1840], [250, 1540], [430, 1370], [800, 1300], [1300, 1280], [1800, 1310], [2060, 1400], [2230, 1610], [2320, 1830], [2540, 1850], [2600, 1640], [2632, 900], [2700, 640], [2900, 520], [3400, 470], [4200, 500], [4900, 440], [5600, 480], [6300, 450], [6900, 480], [7300, 540], [7460, 660], [7536, 900], [7520, 2200], [END, 2390]],
      columns: [[5000, 280, 1770], [6080, 260, 1770], [4180, 280, 2360], [5320, 300, 2250], [6900, 300, 2340], [3080, 260, 1740]],
      growths: [ // [picture, x, y of its middle, height, mirrored]: grown out of the back wall
        ['c_ribs', 6620, 880, 300, 0], ['c_veins', 5820, 830, 330, 1], ['c_wound', 4640, 830, 300, 0], ['c_veins', 3560, 800, 340, 0], ['c_ribs', 3080, 860, 280, 1],
        ['c_wound', 2960, 1540, 260, 1], ['c_ribs', 3760, 1550, 270, 0], ['c_veins', 5640, 1500, 290, 0], ['c_wound', 6760, 1500, 270, 0], ['c_ribs', 7300, 1470, 260, 1],
        ['c_veins', 3720, 2110, 280, 1], ['c_ribs', 5120, 2010, 270, 0], ['c_wound', 6200, 2080, 290, 1], ['c_veins', 7180, 2070, 290, 0],
        ['c_wound', 520, 1760, 360, 0], ['c_ribs', 900, 1590, 400, 1], ['c_veins', 1500, 1600, 420, 0], ['c_wound', 1960, 1790, 340, 1]
      ],
      dressing: [ // [picture, x, height, mirrored, floor]: what grew here (c_, the user's own art) over what is left of the ruins it swallowed (f_)
        ['c_pillar', 7480, 300, 0, 1180], ['c_gore', 7030, 90, 1, 1180], ['c_knight', 6330, 170, 0, 1200], ['c_spikes', 6060, 150, 0, 1200], ['f_arch', 5560, 380, 0, 1140], ['c_sac', 5120, 170, 1, 1140], ['c_gore', 4800, 100, 0, 1140], ['c_spikes', 4480, 130, 1, 1140],
        ['c_spikes', 3720, 160, 1, 1180], ['c_knight', 3330, 165, 1, 1180], ['c_pillar', 2690, 290, 0, 1180], ['c_gore', 3130, 85, 0, 1180],
        ['c_gore', 2840, 95, 1, 1740], ['c_sac', 3170, 190, 0, 1740], ['c_spikes', 3620, 140, 0, 1800], ['c_sac', 3940, 165, 1, 1800], ['c_gore', 4310, 105, 0, 1800],
        ['c_spikes', 5150, 150, 1, 1760], ['c_sac', 5480, 205, 0, 1760], ['c_gore', 5810, 110, 1, 1760], ['c_sac', 6050, 140, 1, 1760], ['c_spikes', 6430, 140, 1, 1700], ['c_sac', 6780, 185, 0, 1700], ['c_pillar', 7180, 300, 0, 1700], ['c_gore', 7420, 100, 1, 1700],
        ['c_spikes', 2980, 170, 0, 2360], ['f_low_wall', 3820, 160, 1, 2360], ['c_knight', 4070, 180, 0, 2360], ['c_gore', 4760, 110, 0, 2250], ['f_column', 5060, 300, 1, 2250], ['c_spikes', 5480, 150, 0, 2250], ['c_sac', 6060, 200, 0, 2340], ['c_knight', 6480, 180, 1, 2340], ['f_arch', 6980, 380, 0, 2340], ['c_spikes', 7380, 190, 1, 2340],
        ['c_spikes', 220, 190, 0, 2300], ['c_pillar', 480, 470, 0, 2300], ['c_pillar', 880, 450, 1, 2300], ['c_throne', 1230, 430, 0, 2300], ['c_pillar', 1580, 450, 0, 2300], ['c_knight', 1850, 200, 1, 2300], ['c_pillar', 2110, 470, 1, 2300]
      ],
      braziers: [[7370, 1180], [2780, 1180], [2700, 2320], [2240, 2300], [330, 2300]],
      lights: [fire(7370, 1180), fire(2780, 1180), fire(2700, 2320), fire(2240, 2300), fire(330, 2300), glow(7250, 1160, 260, 0.5), glow(5560, 1140, 300, 0.35), glow(6200, 1760, 280, 0.35), glow(3400, 1770, 280, 0.35), glow(4750, 2230, 360, 0.45), glow(6600, 2340, 320, 0.4), glow(640, 2290, 420, 0.7), glow(1240, 2200, 520, 0.5), glow(1750, 2260, 420, 0.4)]
    }]
  });
}
