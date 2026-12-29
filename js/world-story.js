'use strict';

// WORLD-STORY: saves, the cave world, collision, collapse and rockfall, enemies and boss, cave rendering.

function getActiveWorldW() {
  return gameMode === 'story' ? (DUNGEON_ROOMS[currentRoomId]?.width || 11000) : W;
}

function getFloorYAt(x, refY) {
  const fallback = typeof refY === 'number' ? refY : groundY;
  if (gameMode !== 'story') return groundY;
  const room = DUNGEON_ROOMS[currentRoomId];
  if (!room) return fallback;
  let bestY = null;
  const sY = getSlopeYAt(room, x);
  if (sY !== null && sY >= fallback - 24) bestY = sY;
  (room.platforms || []).forEach(pl => {
    if (x >= pl.x - 18 && x <= pl.x + pl.w + 18 && pl.y >= fallback - 24) {
      if (bestY === null || pl.y < bestY) bestY = pl.y;
    }
  });
  return bestY !== null ? bestY : fallback;
}

function drawBackdrop() {
  const sky = ctx.createLinearGradient(0, 0, 0, groundY); sky.addColorStop(0, '#0d101c'); sky.addColorStop(0.38, '#261e33'); sky.addColorStop(0.74, '#6e322e'); sky.addColorStop(1, '#c95c39');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, groundY);
  const moonX = W * 0.76, moonY = groundY * 0.25, moonGlow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, 130);
  moonGlow.addColorStop(0, 'rgba(255, 224, 185, 0.42)'); moonGlow.addColorStop(0.45, 'rgba(220, 120, 90, 0.14)'); moonGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = moonGlow; ctx.beginPath(); ctx.arc(moonX, moonY, 130, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#f2dcc0'; ctx.beginPath(); ctx.arc(moonX, moonY, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#181624'; ctx.beginPath(); ctx.moveTo(0, groundY); ctx.lineTo(0, groundY - 125); ctx.lineTo(W * 0.18, groundY - 190); ctx.lineTo(W * 0.36, groundY - 135); ctx.lineTo(W * 0.62, groundY - 225); ctx.lineTo(W * 0.85, groundY - 155); ctx.lineTo(W, groundY - 185); ctx.lineTo(W, groundY); ctx.closePath(); ctx.fill();
  const cx = W * 0.52; ctx.fillStyle = '#10121a'; ctx.beginPath(); ctx.moveTo(cx - 310, groundY); ctx.lineTo(cx - 265, groundY - 155); ctx.lineTo(cx - 225, groundY - 155); ctx.lineTo(cx - 225, groundY - 235); ctx.lineTo(cx - 195, groundY - 325); ctx.lineTo(cx - 165, groundY - 235); ctx.lineTo(cx - 165, groundY - 195); ctx.lineTo(cx - 88, groundY - 195); ctx.lineTo(cx - 88, groundY - 340); ctx.lineTo(cx - 56, groundY - 430); ctx.lineTo(cx - 28, groundY - 340); ctx.lineTo(cx - 28, groundY - 390); ctx.lineTo(cx, groundY - 505); ctx.lineTo(cx + 28, groundY - 390); ctx.lineTo(cx + 28, groundY - 340); ctx.lineTo(cx + 56, groundY - 430); ctx.lineTo(cx + 88, groundY - 340); ctx.lineTo(cx + 88, groundY - 220); ctx.lineTo(cx + 165, groundY - 220); ctx.lineTo(cx + 195, groundY - 315); ctx.lineTo(cx + 225, groundY - 220); ctx.lineTo(cx + 265, groundY - 165); ctx.lineTo(cx + 320, groundY); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1a1b24'; ctx.fillRect(0, groundY - 32, W, 32); ctx.fillStyle = '#292a36'; for (let x = 0; x < W; x += 68) ctx.fillRect(x, groundY - 46, 38, 16);
  const floorGrad = ctx.createLinearGradient(0, groundY, 0, H); floorGrad.addColorStop(0, '#36323b'); floorGrad.addColorStop(0.14, '#222028'); floorGrad.addColorStop(1, '#0c0c11');
  ctx.fillStyle = floorGrad; ctx.fillRect(0, groundY, W, H - groundY); ctx.fillStyle = '#6b5e55'; ctx.fillRect(0, groundY - 1, W, 2);
}


// =========================================================================
// 7. STORY MODE: SAVE SYSTEM, CLEAN 25-PIECE CAVE SLICER & DUNGEON
// =========================================================================
const SAVE_STORAGE_KEY = 'ashen_duel_saves_v1';
let gameMode = 'sandbox'; // 'sandbox' | 'story'
let activeSaveSlot = null;
let pendingNewSaveSlot = null;
let currentRoomId = 'cave_mouth';
let ownedInventory = null; // null = unrestricted Sandbox; object = Story progression
const collectedLootIds = new Set();
let bossDefeated = false;
let checkpointRoom = 'cave_mouth';
let checkpointX = 340;
let roomEnemies = [];
let dungeonBoss = null;
let activeInteractTarget = null;

// Draws a sprite with optional horizontal/vertical flip and optional aspect-ratio lock
function drawCaveSprite(img, x, y, w, h, flipX = false, flipY = false, alpha = 1) {
  if (!img) return;
  ctx.save();
  if (alpha < 1) ctx.globalAlpha = alpha;
  ctx.translate(x + (flipX ? w : 0), y + (flipY ? h : 0));
  ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
  ctx.drawImage(img, 0, 0, w, h);
  ctx.restore();
}

// Draws ANY cave prop strictly preserving its native aspect ratio (NEVER stretches or squishes!)
function drawCaveProp(p, alpha = 1) {
  const img = caveParts[p.k];
  if (!img) return;
  const natRatio = img.width / Math.max(1, img.height);
  let dw, dh;
  if (p.h && !p.w) { dh = p.h; dw = Math.round(dh * natRatio); }
  else if (p.w && !p.h) { dw = p.w; dh = Math.round(dw / Math.max(0.01, natRatio)); }
  else { dh = p.h || 120; dw = Math.round(dh * natRatio); }
  // Anchor by bottomY if provided (sits cleanly at exact floor depth), else top y
  const drawY = typeof p.bottomY === 'number' ? (p.bottomY - dh) : p.y;
  const drawX = p.centerX ? (p.x - dw * 0.5) : p.x;
  drawCaveSprite(img, drawX, drawY, dw, dh, Boolean(p.flipX), Boolean(p.flipY), alpha);
}

function loadAllSaves() {
  try { return JSON.parse(localStorage.getItem(SAVE_STORAGE_KEY) || '[null,null,null]'); }
  catch (_) { return [null, null, null]; }
}
function persistAllSaves(saves) {
  try { localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(saves)); } catch (_) {}
}
function makeStarterInventory() {
  return { swords: [0], shields: ['s1'], helmets: [], chests: [1], arms: [1], legs: [1] };
}
function createSaveObject(headId) {
  return {
    head: headId || 'nosferatu',
    roomId: 'cave_mouth',
    checkpointRoom: 'cave_mouth',
    checkpointX: CAVE_START.x,
    checkpointY: CAVE_START.y,
    worldV: 3,
    introEscaped: false,
    gear: { head: headId || 'nosferatu', helmet: null, chest: 1, arms: 1, legs: 1, sword: 0, shield: 's1', weight: 'light' },
    owned: makeStarterInventory(),
    collectedLoot: [],
    bossDefeated: false,
    flags: {},
    updatedAt: new Date().toLocaleString()
  };
}
function saveCurrentProgress() {
  if (gameMode !== 'story' || activeSaveSlot === null) return;
  const saves = loadAllSaves();
  const cur = saves[activeSaveSlot] || createSaveObject(player.gear.head);
  cur.head = player.gear.head;
  cur.roomId = currentRoomId;
  cur.checkpointRoom = checkpointRoom;
  cur.checkpointX = checkpointX;
  cur.checkpointY = checkpointY;
  cur.worldV = 3; cur.introEscaped = introEscaped;
  cur.gear = { ...player.gear };
  cur.owned = ownedInventory ? JSON.parse(JSON.stringify(ownedInventory)) : makeStarterInventory();
  cur.collectedLoot = Array.from(collectedLootIds);
  cur.bossDefeated = Boolean(bossDefeated);
  cur.flags = { ...storyFlags };
  cur.updatedAt = new Date().toLocaleString();
  saves[activeSaveSlot] = cur;
  persistAllSaves(saves);
}

// Area banner: the region in small letters with the area name beneath it
function showZoneToast(area, dur) {
  showWorldToast(area, dur);
  const el = document.getElementById('worldToast'); if (!el) return;
  const box = document.createElement('div'), region = document.createElement('div'), name = document.createElement('div');
  region.textContent = UNIFIED_WORLD.name; region.style.cssText = 'font-size:0.62em;opacity:0.75;margin-bottom:2px;';
  name.textContent = area; box.append(region, name); el.replaceChildren(box);
}
function showWorldToast(text, dur = 2400) {
  const el = document.getElementById('worldToast');
  if (!el) return;
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(showWorldToast._t);
  showWorldToast._t = setTimeout(() => el.classList.remove('show'), dur);
}

// =========================================================================
// STAGE 1 (REBUILT FROM SCRATCH): HOLLOW KNIGHT-STYLE CAVERN OVERLOOK
// Flow (Single Seamless Interconnected World, 6800 x 1500):
//   Part 1 (0..2420):    Linear path with curved hills/ramps, varied boulders & floating platforms
//   Part 2 (2420..4180): Rope bridge + Abyssal Jumping Puzzle over roaring waterfall chasm
//   Part 3 (4180..6040): Gothic ruin path -> Gravewarden Boss -> Dramatic Big Cliff Drop-Off!
// =========================================================================
let checkpointY = 820;
let lastZoneName = '';

const UNIFIED_WORLD = {
  name: 'Undead Caves', // the region: every zone below belongs to it. Also shown on save slots
  width: 11000,
  height: 1500,
  floorGaps: [
    { x1: 2420, x2: 4180 }, // Jumping puzzle #1 chasm
    { x1: 6240, x2: 8420 }, // Jumping puzzle #2 chasm (HARDER!)
    { x1: 10260, x2: 11000 } // Dramatic big cliff drop-off at the end!
  ],
  zones: [
    { name: 'Cavern Trail — The Rim',           x0: 0,    x1: 2420,  y0: 0, y1: 1500 },
    { name: 'Weeping Chasm — First Crossing',   x0: 2420, x1: 4180,  y0: 0, y1: 1500 },
    { name: 'Vine-Woven Gallery',               x0: 4180, x1: 6240,  y0: 0, y1: 1500 },
    { name: 'Shattered Abyss — High Crossing',  x0: 6240, x1: 8420,  y0: 0, y1: 1500 },
    { name: 'Sunken Overlook — The Great Cliff',x0: 8420, x1: 11000, y0: 0, y1: 1500 }
  ],
  platforms: [
    // --- PART 1: CAVERN TRAIL (Gothic Flagstones + Hills & optional high ledges) ---
    { x: 0,    y: 820, w: 780,  style: 'flagstone_slab', solid: true,  oneWay: false, fillH: 720 },
    { x: 1120, y: 960, w: 440,  style: 'flagstone_slab', solid: true,  oneWay: false, fillH: 580 },
    { x: 1880, y: 820, w: 540,  style: 'flagstone_slab', solid: true,  oneWay: false, fillH: 720, edgeR: true },
    { x: 1050, y: 745, w: 230,  style: 'floating_ledge', solid: false, oneWay: true },
    { x: 1370, y: 605, w: 240,  style: 'crystal_ledge',  solid: false, oneWay: true },

    // --- PART 2: JUMPING PUZZLE #1 (Intro chasm crossing) ---
    { x: 2540, y: 800, w: 240,  style: 'floating_ledge', solid: false, oneWay: true },
    { x: 2890, y: 740, w: 240,  style: 'crystal_ledge',  solid: false, oneWay: true },
    { x: 3240, y: 660, w: 230,  style: 'grey_ledge',     solid: false, oneWay: true },
    { x: 3560, y: 585, w: 240,  style: 'crystal_ledge',  solid: false, oneWay: true },
    { x: 3240, y: 445, w: 220,  style: 'stalact_ledge',  solid: false, oneWay: true },
    { x: 3880, y: 710, w: 240,  style: 'floating_ledge', solid: false, oneWay: true },

    // --- PART 3: VINE-WOVEN GALLERY (Linear path + hill + dirt-free rocks) ---
    { x: 4180, y: 800, w: 760,  style: 'vine_slab',      solid: true,  oneWay: false, fillH: 740, edgeL: true },
    { x: 5260, y: 910, w: 460,  style: 'vine_slab',      solid: true,  oneWay: false, fillH: 630 },
    { x: 5900, y: 830, w: 340,  style: 'vine_slab',      solid: true,  oneWay: false, fillH: 710, edgeR: true },

    // --- PART 4: SHATTERED ABYSS — JUMPING PUZZLE #2 (HARDER!) ---
    // Tighter platforms, wider gaps, vertical ascent & drop-off precision!
    { x: 6410, y: 810, w: 185,  style: 'grey_ledge',     solid: false, oneWay: true },
    { x: 6760, y: 695, w: 175,  style: 'crystal_ledge',  solid: false, oneWay: true },
    { x: 7095, y: 565, w: 170,  style: 'stalact_ledge',  solid: false, oneWay: true },
    { x: 7450, y: 455, w: 175,  style: 'grey_ledge',     solid: false, oneWay: true },
    // High-risk optional loot perch above the chasm
    { x: 7460, y: 310, w: 165,  style: 'crystal_ledge',  solid: false, oneWay: true },
    { x: 7815, y: 605, w: 175,  style: 'floating_ledge', solid: false, oneWay: true },
    { x: 8135, y: 745, w: 180,  style: 'grey_ledge',     solid: false, oneWay: true },

    // --- PART 5: SUNKEN OVERLOOK -> BOSS ARENA -> THE GREAT CLIFF ---
    { x: 8420, y: 800, w: 620,  style: 'flagstone_slab', solid: true,  oneWay: false, fillH: 740, edgeL: true },
    { x: 9240, y: 880, w: 1020, style: 'flagstone_slab', solid: true,  oneWay: false, fillH: 660, edgeR: true }
  ],
  slopes: [
    // Part 1 hills (gothic flagstone)
    { x1: 760,  y1: 820, x2: 1140, y2: 960, style: 'flagstone_slab' },
    { x1: 1540, y1: 960, x2: 1900, y2: 820, style: 'flagstone_slab' },
    // Part 3 Vine-Woven Gallery dip & climb (vine rock!)
    { x1: 4920, y1: 800, x2: 5280, y2: 910, style: 'vine_slab' },
    { x1: 5700, y1: 910, x2: 5920, y2: 830, style: 'vine_slab' },
    // Part 5 descent into Boss Arena (flagstone!)
    { x1: 9020, y1: 800, x2: 9260, y2: 880, style: 'flagstone_slab' }
  ],
  ladders: [],
  bonfires: [
    { id: 'bf_start',    x: 340,  y: 820 },
    { id: 'bf_gallery',  x: 4460, y: 800 },
    { id: 'bf_overlook', x: 8680, y: 800 }
  ],
  waterfalls: [
    { x: 3200,  yTop: 155, yBottom: 1460, w: 340 },
    { x: 7350,  yTop: 155, yBottom: 1460, w: 360 },
    { x: 10540, yTop: 180, yBottom: 1480, w: 280 }
  ],
  loot: [
    { id: 'loot_chest_2', x: 1490, y: 605, slot: 'chest', itemId: 2, label: 'Rogue Leather Chest (#2)' },
    { id: 'loot_sword_2', x: 3350, y: 445, slot: 'sword', itemId: 2, label: 'Orcish Cleaver (Sword #2)' },
    { id: 'loot_sword_5', x: 7542, y: 310, slot: 'sword', itemId: 5, label: 'Brass Broadsword (Sword #5)' }
  ],
  enemies: [
    { id: 'sk1', x: 1360, y: 960, minX: 1150, maxX: 1530, chest: 1, arms: 1, legs: 1, hp: 90 },
    { id: 'sk2', x: 2150, y: 820, minX: 1920, maxX: 2380, chest: 2, arms: 1, legs: 1, hp: 100 },
    { id: 'sk3', x: 4720, y: 800, minX: 4260, maxX: 4900, chest: 2, arms: 2, legs: 1, hp: 110 },
    { id: 'sk4', x: 5490, y: 910, minX: 5290, maxX: 5690, chest: 3, arms: 2, legs: 2, hp: 120 },
    { id: 'sk5', x: 9480, y: 880, minX: 9280, maxX: 9740, chest: 3, arms: 2, legs: 2, hp: 125 }
  ],
  boss: { x: 10020, y: 880, minX: 9280, maxX: 10200, name: 'GRAVEWARDEN SENTINEL', hp: 520, chest: 25, arms: 25, legs: 25, sword: 5 },
  // All props use strict native aspect ratio (drawCaveProp) and dirt-free 2-6.png grey stone rocks!
  props: [
    // Part 1: Cavern Trail (bg rocks tucked behind floor rim)
    { k: 'rock_cluster_crystal',  x: 70,   bottomY: 850, h: 165, layer: 'bg', flipX: false },
    { k: 'rock_rubble_scatter',   x: 245,  bottomY: 826, h: 66,  layer: 'bg', flipX: true  },
    { k: 'prop_brazier',          x: 495,  bottomY: 830, h: 132, layer: 'bg', flipX: false },
    { k: 'rock_cluster_low',      x: 540,  bottomY: 846, h: 125, layer: 'bg', flipX: true  },
    { k: 'rock_rubble_scatter',   x: 1185, bottomY: 966, h: 68,  layer: 'bg', flipX: true  },
    { k: 'rock_spire_cluster',    x: 1930, bottomY: 850, h: 162, layer: 'bg', flipX: false },
    { k: 'rock_rubble_scatter',   x: 1850, bottomY: 826, h: 64,  layer: 'bg', flipX: true  },
    { k: 'prop_brazier',          x: 2285, bottomY: 830, h: 132, layer: 'bg', flipX: false },

    // Part 3: Vine-Woven Gallery
    { k: 'rock_cluster_vine',     x: 4220, bottomY: 830, h: 145, layer: 'bg', flipX: false },
    { k: 'ruin_arch_gothic',      x: 4540, bottomY: 828, h: 490, layer: 'bg', flipX: false, centerX: true },
    { k: 'prop_cage_hang',        x: 4540, y: 465,       h: 170, layer: 'bg', flipX: false, centerX: true },
    { k: 'prop_brazier',          x: 4650, bottomY: 810, h: 132, layer: 'bg', flipX: false },
    { k: 'rock_stalagmite_group', x: 5340, bottomY: 938, h: 155, layer: 'bg', flipX: false },
    { k: 'prop_brazier',          x: 6120, bottomY: 840, h: 132, layer: 'bg', flipX: false },

    // Part 5: Sunken Overlook & Cliffside Boss Arena (x = 9240..10260)
    { k: 'rock_cluster_crystal',  x: 8450, bottomY: 830, h: 145, layer: 'bg', flipX: false },
    { k: 'ruin_arch_gothic',      x: 8780, bottomY: 828, h: 490, layer: 'bg', flipX: false, centerX: true },
    { k: 'prop_cage_hang',        x: 8780, y: 465,       h: 170, layer: 'bg', flipX: false, centerX: true },
    { k: 'prop_brazier',          x: 8890, bottomY: 810, h: 132, layer: 'bg', flipX: false },

    { k: 'ruin_arch_gothic',      x: 9740, bottomY: 908, h: 560, layer: 'bg', flipX: false, centerX: true },
    { k: 'prop_cage_hang',        x: 9740, y: 490,       h: 185, layer: 'bg', flipX: false, centerX: true },
    { k: 'ruin_pillar_cap',       x: 9385, bottomY: 908, h: 430, layer: 'bg', flipX: false, centerX: true },
    { k: 'ruin_pillar_cap',       x: 10075,bottomY: 908, h: 430, layer: 'bg', flipX: true,  centerX: true },
    { k: 'prop_brazier',          x: 9495, bottomY: 890, h: 132, layer: 'bg', flipX: false },
    { k: 'prop_brazier',          x: 9945, bottomY: 890, h: 132, layer: 'bg', flipX: false },

    // --- SMALL FOREGROUND ROCKS (dirt-free 2-6.png grey stone, varied sizes!) ---
    { k: 'rock_rubble_scatter',   x: 385,  bottomY: 834, h: 48,  layer: 'fg', flipX: false },
    { k: 'rock_cluster_low',      x: 645,  bottomY: 834, h: 56,  layer: 'fg', flipX: true  },
    { k: 'rock_rubble_scatter',   x: 1105, bottomY: 974, h: 46,  layer: 'fg', flipX: true  },
    { k: 'rock_cluster_vine',     x: 1475, bottomY: 976, h: 62,  layer: 'fg', flipX: false },
    { k: 'rock_rubble_scatter',   x: 2195, bottomY: 834, h: 52,  layer: 'fg', flipX: false },
    { k: 'rock_cluster_vine',     x: 4320, bottomY: 814, h: 58,  layer: 'fg', flipX: false },
    { k: 'rock_rubble_scatter',   x: 5560, bottomY: 924, h: 50,  layer: 'fg', flipX: true  },
    { k: 'rock_rubble_scatter',   x: 8560, bottomY: 814, h: 52,  layer: 'fg', flipX: false },
    { k: 'rock_rubble_scatter',   x: 9340, bottomY: 894, h: 48,  layer: 'fg', flipX: true  },
    { k: 'rock_cluster_low',      x: 10095,bottomY: 896, h: 56,  layer: 'fg', flipX: false }
  ],
  // Organic ceiling stalactite accents (strict native aspect ratio!)
  ceilingStalactites: [
    { k: 'stalactite_cluster', x: 80,   y: -10, h: 230, flipX: false },
    { k: 'stalactite_crystal', x: 860,  y: -15, h: 245, flipX: false },
    { k: 'stalactite_needle',  x: 1620, y: -10, h: 270, flipX: false },
    { k: 'stalactite_cluster', x: 2220, y: -15, h: 235, flipX: true  },
    { k: 'stalactite_crystal', x: 3060, y: -15, h: 250, flipX: false },
    { k: 'stalactite_needle',  x: 3820, y: -10, h: 265, flipX: true  },
    { k: 'stalactite_cluster', x: 4460, y: -15, h: 240, flipX: false },
    { k: 'stalactite_crystal', x: 5340, y: -15, h: 245, flipX: true  },
    { k: 'stalactite_needle',  x: 6120, y: -10, h: 275, flipX: false },
    { k: 'stalactite_cluster', x: 6940, y: -15, h: 245, flipX: true  },
    { k: 'stalactite_crystal', x: 7780, y: -15, h: 255, flipX: false },
    { k: 'stalactite_needle',  x: 8620, y: -10, h: 270, flipX: true  },
    { k: 'stalactite_cluster', x: 9480, y: -15, h: 245, flipX: false },
    { k: 'stalactite_needle',  x: 10320,y: -10, h: 285, flipX: false }
  ],
  fgSilhouettes: [],
  parallaxForeground: [],
  // Atmospheric drifting fog banks in the hollows, chasms & cliff abyss
  fogBands: [
    { x: 960,  y: 780,  w: 960,  h: 420, color: 'rgba(115, 160, 195, 0.14)' },
    { x: 2420, y: 660,  w: 1780, h: 860, color: 'rgba(135, 195, 225, 0.20)' },
    { x: 6240, y: 620,  w: 2200, h: 900, color: 'rgba(125, 185, 220, 0.22)' },
    { x: 10120,y: 680,  w: 1120, h: 880, color: 'rgba(110, 165, 205, 0.22)' }
  ]
};

// =========================================================================
// 7B. THE BURIED HOLLOW: new opening. A tight tunnel, one long collapse, then the cavern opens up.
//     Everything authored above keeps its own coordinates and is moved right by CAVE_LEN.
// =========================================================================
const LONGER = 4200, CAVE_LEN = 4200 + LONGER, CAVE_START = { x: 260, y: 1000 };
// The Broken Causeway sits between the overlook and the boss; everything from CUT_X onward moves right by CAUSEWAY
const CUT_X = 9010, CAUSEWAY = 4020;
const fromOldX = x => x + CAVE_LEN + (x >= CUT_X ? CAUSEWAY : 0);
function migrateSaveX(x, v) { if (v >= 3) return x; if (v === 2) return x < 3500 ? x : fromOldX(x - 4200); return fromOldX(x); }
const ROCKFALLS = [];
(function buildBrokenCauseway(w) {
  const mv = (list, ...ks) => (list || []).forEach(o => { if (o[ks[0]] >= CUT_X) ks.forEach(k => { if (typeof o[k] === 'number') o[k] += CAUSEWAY; }); });
  w.width += CAUSEWAY;
  mv(w.floorGaps, 'x1', 'x2'); mv(w.platforms, 'x'); mv(w.slopes, 'x1', 'x2'); mv(w.waterfalls, 'x'); mv(w.enemies, 'x', 'minX', 'maxX'); mv([w.boss], 'x', 'minX', 'maxX'); mv(w.ceilingStalactites, 'x'); mv(w.fogBands, 'x'); mv(w.props, 'x');
  const last = w.zones[w.zones.length - 1]; last.x1 = 9040;
  w.zones.push({ name: 'The Broken Causeway', x0: 9040, x1: 13040, y0: 0, y1: 1500 }, { name: 'The Great Cliff', x0: 13040, x1: 11000 + CAUSEWAY, y0: 0, y1: 1500 });
  const F = (x, y, wd, style, e = {}) => ({ x, y, w: wd, style, solid: true, oneWay: false, fillH: 1540 - y, ...e }), L = (x, y, wd, style) => ({ x, y, w: wd, style, solid: false, oneWay: true });
  w.platforms.push(F(9280, 900, 620, 'flagstone_slab'), F(10060, 830, 420, 'flagstone_slab', { edgeR: true }), L(10590, 790, 200, 'floating_ledge'), L(10880, 740, 190, 'crystal_ledge'),
    F(11150, 800, 670, 'vine_slab', { edgeL: true }), F(12020, 890, 620, 'vine_slab'), F(12800, 800, 260, 'flagstone_slab'));
  w.slopes.push({ x1: 9020, y1: 800, x2: 9300, y2: 900, style: 'flagstone_slab' }, { x1: 9880, y1: 900, x2: 10080, y2: 830, style: 'flagstone_slab' }, { x1: 11800, y1: 800, x2: 12040, y2: 890, style: 'vine_slab' }, { x1: 12620, y1: 890, x2: 12820, y2: 800, style: 'vine_slab' });
  w.floorGaps.push({ x1: 10480, x2: 11150 });
  w.bonfires.push({ id: 'bf_causeway', x: 11420, y: 800 });
  w.enemies.push({ id: 'sk6', x: 9640, y: 900, minX: 9320, maxX: 9870, chest: 2, arms: 2, legs: 2, hp: 115 }, { id: 'sk7', x: 10290, y: 830, minX: 10100, maxX: 10430, chest: 3, arms: 1, legs: 2, hp: 115 },
    { id: 'sk8', x: 12240, y: 890, minX: 12060, maxX: 12610, chest: 3, arms: 2, legs: 2, hp: 125 }, { id: 'sk9', x: 12520, y: 890, minX: 12060, maxX: 12610, chest: 2, arms: 2, legs: 1, hp: 110 });
  w.fogBands.push({ x: 10480, y: 660, w: 680, h: 860, color: 'rgba(125, 185, 220, 0.20)' });
  [['stalactite_needle', 9150, 270], ['stalactite_cluster', 9820, 240], ['stalactite_crystal', 10420, 250], ['stalactite_needle', 11180, 275], ['stalactite_cluster', 11900, 245], ['stalactite_crystal', 12640, 250]].forEach(([k, x, h], q) => w.ceilingStalactites.push({ k, x, y: -14, h, flipX: q % 2 === 0 }));
  // Loose ceilings out in the open: x range in the original level's coordinates
  ROCKFALLS.push([1130, 1550], [5270, 5710], [9310, 9880], [12050, 12620]);
  ROCKFALLS.push([2470, 4160, 1], [6330, 8390, 1], [10500, 11140, 1]); // over the jumping platforms
  ROCKFALLS.forEach(z => { z[0] += CAVE_LEN; z[1] += CAVE_LEN; });
})(UNIFIED_WORLD);
const PITS = [[3980, 880, 4090, 880], [5100, 960, 5215, 930], [5415, 930, 5525, 900], [5675, 900, 5785, 930], [7200, 940, 7320, 980], [8000, 880, 8095, 850]]; // left x, y, right x, y
(function buildBuriedHollow(w) {
  const mv = (list, ...ks) => (list || []).forEach(o => ks.forEach(k => { if (typeof o[k] === 'number') o[k] += CAVE_LEN; }));
  w.width += CAVE_LEN;
  mv(w.floorGaps, 'x1', 'x2'); mv(w.zones, 'x0', 'x1'); mv(w.platforms, 'x'); mv(w.slopes, 'x1', 'x2'); mv(w.bonfires, 'x'); mv(w.waterfalls, 'x');
  mv(w.loot, 'x'); mv(w.enemies, 'x', 'minX', 'maxX'); mv([w.boss], 'x', 'minX', 'maxX'); mv(w.ceilingStalactites, 'x'); mv(w.fogBands, 'x');
  w.waterfalls.forEach(f => { f.yTop = -30; }); // start behind the ceiling rock, no visible top edge
  const T = (x, y, wd) => ({ x, y, w: wd, style: 'tunnel', solid: true, oneWay: false, fillH: 700 }), S = (x1, y1, x2, y2) => ({ x1, y1, x2, y2, style: 'tunnel' });
  w.platforms.unshift(T(0, 1000, 520), T(900, 930, 600), T(1760, 1030, 400), T(2520, 940, 780), T(3560, 880, 420), T(4090, 880, 380), T(4680, 960, 420), T(5215, 930, 200), T(5525, 900, 150), T(5785, 930, 420), T(6460, 1010, 300), T(6940, 940, 260), T(7320, 980, 180), T(7760, 880, 240), T(8095, 850, 125), T(8300, 820, 120));
  w.slopes.unshift(S(500, 1000, 920, 930), S(1480, 930, 1780, 1030), S(2140, 1030, 2540, 940), S(3280, 940, 3580, 880), S(4450, 880, 4700, 960), S(6185, 930, 6480, 1010), S(6740, 1010, 6960, 940), S(7480, 980, 7780, 880), S(8200, 850, 8320, 820));
  PITS.forEach(p => w.floorGaps.unshift({ x1: p[0], x2: p[2] }));
  w.zones.unshift({ name: 'The Buried Hollow', x0: 0, x1: 2960, y0: 0, y1: 1500 }, { name: 'Failing Passage', x0: 2960, x1: CAVE_LEN, y0: 0, y1: 1500 });
  w.bonfires.unshift({ id: 'bf_hollow', x: 2700, y: 940, h: 150 });
  w.enemies.unshift({ id: 'hollow1', x: 1330, y: 930, minX: 1010, maxX: 1480, chest: 1, arms: 1, legs: 1, hp: 70 }, { id: 'hollow2', x: 2010, y: 1030, minX: 1800, maxX: 2130, chest: 1, arms: 1, legs: 1, hp: 80 });
  // Set dressing for the cavern. Rocks are either big and BEHIND the floor, or big and dark in FRONT of the camera; nothing small on the walking line.
  const B = (k, x, y, h, flipX) => ({ k, x: x + CAVE_LEN, bottomY: y + 14, h, layer: 'bg', centerX: true, flipX: Boolean(flipX) });
  const arches = w.props.filter(p => p.k.startsWith('ruin_') || p.k === 'prop_cage_hang'); mv(arches, 'x');
  const fires = [[495, 820], [2060, 820], [4690, 800], [6010, 830], [8940, 800], [9760, 900], [10350, 830], [11700, 800], [12330, 890], [12930, 800], [9560 + CAUSEWAY, 880], [9925 + CAUSEWAY, 880]].map(([x, y]) => ({ k: 'prop_brazier', x: x + CAVE_LEN, bottomY: y + 10, h: 140, layer: 'bg', centerX: true }));
  const G = CAUSEWAY;
  w.props = [
    B('rock_cluster_crystal', 190, 820, 300), B('rock_cluster_low', 660, 820, 210, 1), B('rock_stalagmite_group', 1290, 960, 330), B('rock_stepped_outcrop', 1960, 820, 270, 1), B('rock_spire_cluster', 2215, 820, 200),
    B('rock_cluster_vine', 4330, 800, 230), B('rock_stalagmite_group', 5480, 910, 320, 1), B('rock_cluster_vine', 6000, 830, 210, 1),
    B('rock_cluster_crystal', 8580, 800, 240), B('rock_spire_cluster', 9450, 900, 330), B('rock_cluster_low', 9720, 900, 220, 1), B('rock_stepped_outcrop', 10230, 830, 230),
    B('rock_cluster_vine', 11640, 800, 250), B('rock_stalagmite_group', 12200, 890, 330, 1), B('rock_cluster_crystal', 12500, 890, 260), B('rock_cluster_low', 12930, 800, 190, 1),
    B('rock_spire_cluster', 9330 + G, 880, 330, 1), B('rock_cluster_low', 10080 + G, 880, 190),
    { k: 'ruin_arch_gothic', x: 11420 + CAVE_LEN, bottomY: 828, h: 470, layer: 'bg', centerX: true }, { k: 'ruin_pillar_cap', x: 9560 + CAVE_LEN, bottomY: 926, h: 400, layer: 'bg', centerX: true }, { k: 'ruin_pillar_cap', x: 12660 + CAVE_LEN, bottomY: 900, h: 380, layer: 'bg', centerX: true, flipX: true },
    ...arches, ...fires
  ];
  w.nearRocks = [ // foreground: x in world, h on screen
    ['rock_spire_cluster', 300, 380], ['rock_cluster_low', 1120, 250], ['rock_stalagmite_group', 2050, 390], ['rock_cluster_vine', 3080, 270], ['rock_cluster_crystal', 4350, 340], ['rock_stepped_outcrop', 5250, 270],
    ['rock_spire_cluster', 6150, 400], ['rock_cluster_low', 7350, 270], ['rock_stalagmite_group', 8500, 390], ['rock_cluster_crystal', 9350, 320], ['rock_spire_cluster', 10150, 380], ['rock_cluster_low', 10950, 260], ['rock_stalagmite_group', 11800, 390], ['rock_cluster_crystal', 12700, 320], ['rock_spire_cluster', 13700, 380]
  ].map(([k, x, h], i) => ({ k, x: x + CAVE_LEN, h, flipX: i % 2 === 1 }))
    .concat([['rock_cluster_low', 250, 250], ['rock_spire_cluster', 900, 330], ['rock_rubble_scatter', 1650, 270], ['rock_stalagmite_group', 2350, 330], ['rock_cluster_low', 3150, 260], ['rock_spire_cluster', 3800, 300], ['rock_rubble_scatter', 4600, 270], ['rock_stalagmite_group', 5320, 320], ['rock_cluster_low', 6050, 260], ['rock_spire_cluster', 6800, 330], ['rock_cluster_low', 7550, 260]].map(([k, x, h], i) => ({ k, x, h, flipX: i % 2 === 0 })));
})(UNIFIED_WORLD);

const lineAt = (pts, x) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], (x - pts[i - 1][0]) / Math.max(1, pts[i][0] - pts[i - 1][0])); return pts[pts.length - 1][1]; };
const CAVE = {
  ceil: [[172, 960], [148, 905], [171, 850], [138, 790], [160, 730], [196, 676], [260, 640], [420, 655], [560, 705], [740, 690], [905, 715], [1090, 712], [1290, 698], [1480, 716], [1640, 670], [1790, 600], [1960, 560], [2110, 610], [2260, 700], [2400, 716], [2540, 650], [2690, 575], [2830, 620], [2960, 712], [3140, 722], [3320, 706], [3500, 660], [3800, 560], [3980, 530], [4150, 545], [4330, 640], [4600, 700], [4830, 716], [5000, 630], [5150, 580], [5420, 565], [5700, 565], [5880, 630], [6140, 690], [6400, 764], [6600, 788], [6800, 756], [7000, 660], [7180, 590], [7340, 600], [7500, 706], [7660, 690], [7820, 610], [7920, 535], [8050, 480], [8180, 440], [8280, 390], [8380, 300], [8490, 190], [8600, 40], [8680, -90]],
  walk: [[160, 1000], [500, 1000], [920, 930], [1480, 930], [1780, 1030], [2140, 1030], [2540, 940], [3280, 940], [3580, 880], [3980, 880], [4090, 880], [4450, 880], [4700, 960], [5100, 960], [5215, 930], [5415, 930], [5525, 900], [5675, 900], [5785, 930], [6185, 930], [6480, 1010], [6740, 1010], [6960, 940], [7200, 940], [7320, 980], [7480, 980], [7780, 880], [8000, 880], [8095, 850], [8200, 850], [8320, 820], [9000, 834]],
  // a: strength, c: colour, f: flicker
  lights: [
    { x: 330, y: 720, r: 330, c: '255,170,90', a: 0.80, f: 1 }, { x: 700, y: 905, r: 230, c: '90,215,255', a: 0.62 }, { x: 1180, y: 800, r: 300, c: '255,150,70', a: 0.9, f: 1 },
    { x: 1930, y: 930, r: 360, c: '90,215,255', a: 0.85 }, { x: 2360, y: 900, r: 220, c: '90,215,255', a: 0.45 }, { x: 2700, y: 845, r: 400, c: '255,180,95', a: 0.95, f: 1 },
    { x: 3130, y: 890, r: 220, c: '90,215,255', a: 0.5 }, { x: 3470, y: 830, r: 260, c: '255,150,70', a: 0.7, f: 1 },
    { x: 4250, y: 815, r: 260, c: '90,215,255', a: 0.6 }, { x: 4900, y: 830, r: 300, c: '255,150,70', a: 0.85, f: 1 }, { x: 5610, y: 850, r: 260, c: '90,215,255', a: 0.75 }, { x: 5990, y: 800, r: 300, c: '255,150,70', a: 0.85, f: 1 },
    { x: 6600, y: 950, r: 300, c: '90,215,255', a: 0.75 }, { x: 7060, y: 810, r: 290, c: '255,150,70', a: 0.8, f: 1 }, { x: 7420, y: 920, r: 260, c: '90,215,255', a: 0.7 }, { x: 7850, y: 750, r: 280, c: '255,150,70', a: 0.7, f: 1 }
  ],
  chunks: {}, first: -2, chunkW: 700, scale: 0.75, top: -60, bottom: 1540
};
CAVE.pit = x => PITS.some(p => x > p[0] && x < p[2]);
const caveFloor = x => CAVE.pit(x) ? 1650 : lineAt(CAVE.walk, x);
let introEscaped = false;
const caveIn = { on: false, x: 0, v: 0, t: 0, drop: 0, thud: 0, rocks: [], sealed: false };
let camZoom = 1;
const inHollow = x => gameMode === 'story' && x < CAVE_LEN + 60;
function resetCaveIn() { Object.assign(caveIn, { on: false, x: 0, v: 0, t: 0, drop: 0, thud: 0, sealed: introEscaped }); caveIn.rocks.length = 0; if (introEscaped) caveIn.x = CAVE_LEN - 170; altar.t = 99; altar.kneel = 0; fallers.length = 0; impacts.length = 0; debris.length = 0; hurtFlash = 0; rockTimer = 1.2; }
// How far the underside of each rock rises above its lowest point, left to right, as a share of its height
const ROCK_UNDERSIDE = {
  crystal_cluster: [0.131, 0.119, 0.109, 0.097, 0.089, 0.052, 0.04, 0.042, 0.05, 0.052, 0.045, 0.022, 0.01, 0.015, 0.022, 0.042, 0.05, 0.047, 0.04, 0.05, 0.064, 0.101, 0.104, 0.119, 0.134],
  rock_cluster_crystal: [0.173, 0.162, 0.144, 0.136, 0.092, 0.079, 0.081, 0.058, 0.045, 0.045, 0.024, 0.008, 0.016, 0.031, 0.047, 0.058, 0.063, 0.055, 0.052, 0.068, 0.086, 0.139, 0.147, 0.165, 0.178],
  rock_cluster_low: [0.246, 0.196, 0.171, 0.16, 0.103, 0.068, 0.046, 0.075, 0.103, 0.025, 0.128, 0.142, 0.128, 0.082, 0.06, 0.068, 0.043, 0.071, 0.096, 0.071, 0.05, 0.181, 0.174, 0.178, 0.199],
  rock_spire_cluster: [0.154, 0.144, 0.126, 0.123, 0.079, 0.063, 0.065, 0.068, 0.068, 0.034, 0.018, 0.005, 0.013, 0.024, 0.045, 0.058, 0.06, 0.045, 0.047, 0.063, 0.084, 0.115, 0.12, 0.144, 0.154],
  rock_cluster_vine: [0.083, 0.089, 0.078, 0.043, 0.089, 0.102, 0.081, 0.065, 0.086, 0.097, 0.067, 0.086, 0.116, 0.118, 0.11, 0.07, 0.056, 0.075, 0.121, 0.129, 0.099, 0.046, 0.091, 0.07, 0.067],
  rock_stalagmite_group: [0.163, 0.145, 0.13, 0.133, 0.078, 0.063, 0.05, 0.058, 0.063, 0.06, 0.038, 0.015, 0.01, 0.018, 0.028, 0.063, 0.07, 0.063, 0.058, 0.068, 0.083, 0.128, 0.135, 0.153, 0.168],
  rock_stepped_outcrop: [0.182, 0.158, 0.122, 0.128, 0.072, 0.054, 0.081, 0.104, 0.09, 0.099, 0.09, 0.06, 0.063, 0.036, 0.033, 0.054, 0.051, 0.015, 0.021, 0.033, 0.075, 0.161, 0.152, 0.167, 0.197],
  ruin_arch_gothic: [0.071, 0.065, 0.056, 0.02, 0.02, 0.027, 0.049, 0.036, 0.056, 0.076, 0.621, 0.619, 0.499, 0.61, 0.621, 0.078, 0.06, 0.049, 0.049, 0.045, 0.022, 0.02, 0.053, 0.062, 0.069],
  ruin_pillar_cap: [0.055, 0.051, 0.047, 0.042, 0.024, 0.035, 0.035, 0.024, 0.007, 0.004, 0.004, 0.002, 0.02, 0.022, 0.022, 0.011, 0.009, 0.007, 0.02, 0.049, 0.053, 0.053, 0.053, 0.887, 0.949]
};
ROCK_UNDERSIDE.gothic_arch = ROCK_UNDERSIDE.ruin_arch_gothic; ROCK_UNDERSIDE.ruined_pillar = ROCK_UNDERSIDE.ruin_pillar_cap;
function terrainY(x, near) {
  let best = null; const take = y => { if (Math.abs(y - near) < 130 && (best === null || y < best)) best = y; };
  UNIFIED_WORLD.slopes.forEach(q => { if (x >= q.x1 && x <= q.x2) take(q.y1 + (x - q.x1) * (q.y2 - q.y1) / (q.x2 - q.x1)); });
  UNIFIED_WORLD.platforms.forEach(q => { if (q.solid && x >= q.x && x <= q.x + q.w) take(q.y); }); return best;
}
// Slide a rock in from any cliff edge, then sink it until no part of its underside shows above the ground, slopes included
function seatRock(k, cx, base, w, h, flip, stay = /^(ruin|gothic)/.test(k)) { // ruins keep their place: cages and altars line up with them
  const u = ROCK_UNDERSIDE[k]; if (!u) return { x: cx, bottom: base + 12 };
  const ground = terrainY(cx, base) ?? base, edge = dir => { let d = 0, y = ground; while (d < w / 2 + 130) { const n = terrainY(cx + dir * (d + 20), y); if (n === null || Math.abs(n - y) > 40) return d; y = n; d += 20; } return Infinity; };
  const L = edge(-1), Rr = edge(1), need = w / 2 + 105; let x = cx; if (stay); else if (Rr < need) x -= Math.min(need - Rr, L === Infinity ? 400 : Math.max(0, L - need)); else if (L < need) x += Math.min(need - L, Rr === Infinity ? 400 : Math.max(0, Rr - need));
  let bottom = base + 12, y = terrainY(x, base) ?? base;
  u.forEach((up, i) => { if (up > 0.3) return; const q = i / (u.length - 1), sx = x + ((flip ? 1 - q : q) - 0.5) * w * 0.98, g = terrainY(sx, y); if (g !== null) bottom = Math.max(bottom, g - 4 + up * h); });
  return { x, bottom: Math.min(bottom, base + h * 0.5) };
}
function drawDressed(p) {
  const fire = p.k === 'prop_brazier' || p.k === 'prop_cage_hang', img = fire ? caveParts[p.k] : dressed(p.k, p.k.startsWith('ruin_') ? 'ruin' : 'bg'); if (!img) return;
  const h = p.h, w = h * img.width / img.height; let x = p.centerX ? p.x - w / 2 : p.x, y = typeof p.bottomY === 'number' ? p.bottomY - h : p.y;
  if (!fire && typeof p.bottomY === 'number') { if (!p.seat) p.seat = seatRock(p.k, p.centerX ? p.x : p.x + w / 2, (p.k.startsWith('ruin_') ? p.bottomY - 26 : p.bottomY - 14), w, h, Boolean(p.flipX)); x = p.seat.x - w / 2; y = p.seat.bottom - h; }
  drawCaveSprite(img, x, y, w, h, Boolean(p.flipX), false, 1);
}

// ---- Tunnel, painted once into strips ----------------------------------------------------------------
function prepareCave() {
  const { ceil, chunkW, scale, top, bottom } = CAVE, wallImg = caveParts.fill_bedrock_crystal, rockImg = caveParts.fill_rock_earth;
  if (!wallImg || !caveParts.center_floor || !caveParts.stalactite_cluster || !caveParts.rock_cluster_low) return null;
  let sd = 5; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  // Pit walls are broken and undercut rather than straight
  const wallL = [[0, 0], [-6, 13], [-3, 32], [-18, 54], [-14, 78], [-32, 120], [-27, 180], [-46, 260], [-50, 790]], wallR = [[0, 0], [7, 14], [3, 36], [19, 60], [14, 90], [33, 140], [28, 210], [46, 290], [50, 800]];
  const pitL = p => wallL.map(([a, b]) => [p[0] + a, p[1] + b]), pitR = p => wallR.map(([a, b]) => [p[2] + a, p[3] + b]);
  const bite = (x, pts, out) => { x.save(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.moveTo(out, pts[0][1] - 60); x.lineTo(pts[0][0], pts[0][1] - 60); pts.forEach(q => x.lineTo(q[0], q[1])); x.lineTo(out, 1650); x.closePath(); x.fill(); x.restore(); };
  const ground = []; CAVE.walk.forEach(q => { const p = PITS.find(o => o[2] === q[0]); if (p) ground.push(...pitL(p), ...pitR(p).reverse()); ground.push(q); });
  const opening = x => { x.beginPath(); ceil.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.lineTo(9500, -90); x.lineTo(9500, 834); [...ground].reverse().forEach(([a, b]) => x.lineTo(a, b)); x.closePath(); };
  const tile = (x, img, size, X0, X1, Y0, Y1) => { for (let i = Math.floor(X0 / size); i * size < X1; i++) for (let j = Math.floor(Y0 / size); j * size < Y1; j++) { x.save(); x.translate((i + (i & 1)) * size, (j + (j & 1)) * size); x.scale(i & 1 ? -1 : 1, j & 1 ? -1 : 1); x.drawImage(img, img.width * 0.02, img.height * 0.02, img.width * 0.96, img.height * 0.96, 0, 0, size + 0.6, size + 0.6); x.restore(); } };
  // cold, desaturated copy of the rock textures
  const cool = (img, tint) => { const c = makeCanvas(img.width, img.height), x = c.getContext('2d'); x.drawImage(img, 0, 0); x.globalCompositeOperation = 'color'; x.fillStyle = '#39434d'; x.globalAlpha = 0.85; x.fillRect(0, 0, c.width, c.height); x.globalAlpha = 1; x.globalCompositeOperation = 'multiply'; x.fillStyle = tint; x.fillRect(0, 0, c.width, c.height); return c; };
  const back = cool(rockImg, '#6d7680'), rock = cool(rockImg, '#98a0a6');
  // hanging rock: denser where the roof is low
  const hang = []; for (let x = 190; x < 4150 + LONGER; x += 74 + rnd() * 92) hang.push({ x, k: ['stalactite_cluster', 'stalactite_needle', 'stalactite_cluster', 'stalactite_crystal'][(rnd() * 4) | 0], h: 0.6 + rnd() * 0.75, f: rnd() < 0.5 });
  const props = [
    ['rock_cluster_low', 205, 1000, 190, 0], ['wood_scaffold', 440, 1000, 235, 1], ['crystal_cluster', 700, 972, 120, 0], ['rock_cluster_low', 860, 948, 150, 1], ['ruined_pillar', 1060, 930, 238, 0], ['rock_cluster_crystal', 1420, 932, 170, 1],
    ['rock_stalagmite_group', 1830, 1030, 250, 0], ['crystal_cluster', 1935, 1032, 170, 0], ['rock_stepped_outcrop', 2080, 1032, 190, 1], ['crystal_cluster', 2360, 984, 95, 1], ['gothic_arch', 2700, 950, 400, 0], ['rock_spire_cluster', 2900, 942, 170, 1],
    ['crystal_cluster', 3130, 942, 105, 0], ['wood_scaffold', 3265, 942, 195, 0], ['rock_cluster_low', 3700, 882, 170, 0], ['crystal_cluster', 4250, 882, 125, 0], ['wood_scaffold', 4380, 884, 190, 1], ['rock_cluster_crystal', 4800, 962, 170, 1], ['ruined_pillar', 4990, 962, 250, 0], ['crystal_cluster', 5612, 902, 95, 1], ['gothic_arch', 5960, 934, 270, 0], ['rock_spire_cluster', 6130, 932, 190, 1],
    ['rock_stalagmite_group', 6540, 1012, 180, 0], ['crystal_cluster', 6620, 1012, 120, 1], ['wood_scaffold', 7110, 942, 205, 0], ['crystal_cluster', 7420, 982, 130, 0], ['rock_cluster_low', 7930, 882, 160, 0], ['rock_spire_cluster', 8260, 838, 250, 1]
  ];
  const braziers = [[1180, 934], [3470, 906], [4900, 964], [5990, 934], [7060, 944], [7850, 884]];
  return i => {
    const X0 = i * chunkW, X1 = X0 + chunkW, near = (x, m) => x > X0 - m && x < X1 + m, mk = () => { const c = makeCanvas(chunkW * scale + 1, (bottom - top) * scale), x = c.getContext('2d'); x.scale(scale, scale); x.translate(-X0, -top); return [c, x]; };
    // back wall
    const [bc, b] = mk(); b.save(); opening(b); b.clip(); tile(b, back, 430, X0, X1, top, bottom);
    const shade = b.createLinearGradient(0, 560, 0, 1040); shade.addColorStop(0, 'rgba(3,5,9,0.80)'); shade.addColorStop(0.42, 'rgba(6,9,14,0.42)'); shade.addColorStop(1, 'rgba(3,5,9,0.72)'); b.fillStyle = shade; b.fillRect(X0 - 4, top, chunkW + 10, bottom - top);
    // contact shadow all the way round the opening
    [150, 110, 78, 50, 28].forEach(w => { opening(b); b.strokeStyle = 'rgba(2,3,6,0.24)'; b.lineWidth = w; b.lineJoin = 'round'; b.stroke(); });
    props.forEach(([k, x, y, h, f]) => { const img = dressed(k, 'bg'); if (!img) return; const w = h * img.width / img.height; if (!near(x, w + 200)) return; const st = seatRock(k, x, lineAt(CAVE.walk, x), w, h, Boolean(f)); b.save(); b.translate(st.x, st.bottom); b.scale(f ? -1 : 1, 1); b.drawImage(img, -w / 2, -h, w, h); b.restore(); });
    if (near(330, 200) && caveParts.hanging_cage) { const im = caveParts.hanging_cage, h = 150; b.drawImage(im, 330 - h * im.width / im.height / 2, 632, h * im.width / im.height, h); }
    braziers.forEach(([x, y]) => { const im = caveParts.brazier, h = 125; if (im && near(x, 100)) b.drawImage(im, x - h * im.width / im.height / 2, y - h + 8, h * im.width / im.height, h); });
    b.restore();
    if (X1 > 3650 + LONGER) { b.globalCompositeOperation = 'destination-out'; const g = b.createLinearGradient(3700 + LONGER, 0, 4180 + LONGER, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.55, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,1)'); b.fillStyle = g; b.fillRect(X0 - 4, top, chunkW + 10, bottom - top); b.globalCompositeOperation = 'source-over'; }
    PITS.forEach(p => { if (!near(p[0], 300)) return; const g = b.createLinearGradient(0, p[1] - 30, 0, p[1] + 200); g.addColorStop(0, 'rgba(2,3,6,0)'); g.addColorStop(1, 'rgba(2,3,6,1)'); b.fillStyle = g; b.fillRect(p[0] - 60, p[1] - 30, p[2] - p[0] + 120, 800); });
    // surrounding rock: textured where it meets the air, swallowed by black further in
    const [tc, t] = mk(); tile(t, rock, 360, X0, X1, top, bottom);
    const [mc, m] = mk(); m.lineJoin = 'round'; [300, 235, 175, 125, 84, 50].forEach(w => { opening(m); m.strokeStyle = 'rgba(255,255,255,0.20)'; m.lineWidth = w; m.stroke(); });
    if (X1 > 3900 + LONGER) { m.globalCompositeOperation = 'destination-out'; const g = m.createLinearGradient(3950 + LONGER, 0, 4300 + LONGER, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.85)'); m.fillStyle = g; m.fillRect(X0 - 4, top, chunkW + 10, bottom - top); }
    t.setTransform(1, 0, 0, 1, 0, 0); t.globalCompositeOperation = 'destination-in'; t.drawImage(mc, 0, 0);
    const [fc, f] = mk(); f.fillStyle = '#05060a'; f.fillRect(X0 - 2, top, chunkW + 4, bottom - top); f.setTransform(1, 0, 0, 1, 0, 0); f.drawImage(tc, 0, 0); f.scale(scale, scale); f.translate(-X0, -top);
    f.globalCompositeOperation = 'destination-out'; opening(f); f.fill(); f.globalCompositeOperation = 'source-over';
    if (X1 > 4180 + LONGER) { f.globalCompositeOperation = 'destination-out'; const g = f.createLinearGradient(4430 + LONGER, 0, 4500 + LONGER, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)'); f.fillStyle = g; f.fillRect(4400 + LONGER, top, 1200, bottom - top); f.globalCompositeOperation = 'source-over'; }
    hang.forEach(o => {
      const src = caveParts[o.k]; if (!src || !near(o.x, 260)) return; const roof = lineAt(ceil, o.x), room = lineAt(CAVE.walk, o.x) - roof, h = clamp(room * 0.30, 62, 190) * o.h, w = h * src.width / src.height;
      const id = 'hang_' + o.k; if (!softCache[id]) { const c = makeCanvas(src.width, src.height), x = c.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-atop'; const g = x.createLinearGradient(0, 0, 0, c.height); g.addColorStop(0, 'rgba(5,6,10,0.92)'); g.addColorStop(0.55, 'rgba(10,14,20,0.46)'); g.addColorStop(1, 'rgba(10,14,20,0.30)'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); softCache[id] = fadeEdges(c, { t: 0.30, l: 0.12, r: 0.12 }); }
      f.save(); f.translate(o.x, roof - h * 0.36); f.scale(o.f ? -1 : 1, 1); f.drawImage(softCache[id], -w / 2, 0, w, h); f.restore();
    });
    // walkable stone
    UNIFIED_WORLD.platforms.filter(p => p.style === 'tunnel').forEach(p => { if (p.x < X1 + 60 && p.x + p.w > X0 - 60) { const c = makeCanvas(p.w * scale, 170 * scale), x = c.getContext('2d'); x.scale(scale, scale); x.translate(-p.x, -(p.y - 40)); layFloor(x, 'center_floor', p.x, p.y, p.x + p.w, p.y, 330, 18); const gapL = PITS.find(o => o[2] === p.x), gapR = PITS.find(o => o[0] === p.x + p.w); if (gapL) bite(x, pitR(gapL), p.x - 30); if (gapR) bite(x, pitL(gapR), p.x + p.w + 30); fadeEdges(c, { b: 0.62, r: p.x === 8095 ? 0.12 : 0, l: p.x === 0 ? 0.42 : 0 }); f.drawImage(c, p.x, p.y - 40, p.w, 170); } });
    UNIFIED_WORLD.slopes.filter(s => s.style === 'tunnel').forEach(s => { if (s.x1 < X1 + 60 && s.x2 > X0 - 60) { const y0 = Math.min(s.y1, s.y2) - 50, hh = Math.abs(s.y2 - s.y1) + 200, w = s.x2 - s.x1, c = makeCanvas(w * scale, hh * scale), x = c.getContext('2d'); x.scale(scale, scale); x.translate(-s.x1, -y0); layFloor(x, 'center_floor', s.x1, s.y1, s.x2, s.y2, 330, 18);
      x.globalCompositeOperation = 'destination-in'; const g = x.createLinearGradient(0, 0, 0, 1); void g; const a = Math.atan2(s.y2 - s.y1, w), lg = x.createLinearGradient(s.x1 - Math.sin(a) * 20, s.y1 + Math.cos(a) * 20, s.x1 - Math.sin(a) * 125, s.y1 + Math.cos(a) * 125); lg.addColorStop(0, '#000'); lg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = lg; x.fillRect(s.x1, y0, w, hh); fadeEdges(c, { l: 22 / w, r: 22 / w }); f.drawImage(c, s.x1, y0, w, hh); } });
    return { x: X0, bc, fc };
  };
}
function drawTunnel() {
  if (cameraX > CAVE_LEN + 400) return; if (!CAVE.bake && !(CAVE.bake = prepareCave())) return;
  const h = CAVE.bottom - CAVE.top, cw = CAVE.chunkW, end = Math.ceil((CAVE_LEN + 300) / cw), i0 = clamp(Math.floor((cameraX - 60) / cw), CAVE.first, end), i1 = clamp(Math.floor((cameraX + viewW + 60) / cw), CAVE.first, end - 1);
  for (let i = i0; i <= i1; i++) if (!CAVE.chunks[i]) CAVE.chunks[i] = CAVE.bake(i);
  for (let i = i1 + 1; i < end && i < i1 + 4; i++) if (!CAVE.chunks[i]) { CAVE.chunks[i] = CAVE.bake(i); break; } // paint ahead, one strip a frame
  for (const k in CAVE.chunks) if (k < i0 - 3 || k > i1 + 5) delete CAVE.chunks[k];
  for (const layer of ['bc', 'fc']) for (let i = i0; i <= i1; i++) ctx.drawImage(CAVE.chunks[i][layer], CAVE.chunks[i].x, CAVE.top, cw + 1 / CAVE.scale, h);
}

// ---- The cave-in -------------------------------------------------------------------------------------
function caveDust(x, y, n, spread = 60) { for (let i = 0; i < n; i++) particles.push({ kind: 'dust', x: x + (Math.random() - 0.5) * spread, y: y + (Math.random() - 0.5) * 40, vx: 40 + Math.random() * 160, vy: -30 + Math.random() * 90, life: 0.5 + Math.random() * 0.6, maxLife: 1.1, size: 22 + Math.random() * 34, color: '#777', floor: 1e9 }); }
function updateHollow(dt) {
  // Rock overhead is solid
  const roofed = c => { if (!c || c.x > 4250 + LONGER) return; const top = lineAt(CAVE.ceil, c.x) + 176; if (c.y < top && !c.onGround) { c.y = top; if (c.vy < 0) { c.vy = 60; if (c === player && Math.random() < 0.6) caveDust(c.x, top - 176, 2, 30); } } };
  roofed(player); roomEnemies.forEach(roofed);
  player.x = Math.max(player.x, introEscaped ? CAVE_LEN + 30 : 212);
  if (player.x < CAVE_LEN && player.y > 1190 && player.state !== 'death') { killPlayer(false, 1); return; }
  updateRockfall(dt); updateAltar(dt); updateImpacts(dt);
  if (introEscaped) return;
  if (!caveIn.on && player.x > 3040 && player.state !== 'death') {
    Object.assign(caveIn, { on: true, x: 2560, v: 250, t: 0, drop: 0.5 }); shake = 26; AUDIO.playAttack('explode'); checkpointRoom = 'cave_mouth'; checkpointX = 2700; checkpointY = 940; saveCurrentProgress(); showWorldToast('THE CAVE IS COMING DOWN. RUN!', 2600);
  }
  if (!caveIn.on) return;
  caveIn.t += dt; { const want = clamp(255 + (player.x - caveIn.x - 300) * 0.4, 255, 440); caveIn.v += clamp(want - caveIn.v, -260 * dt, 120 * dt); } // never lets up, never unfair
  if (player.state !== 'death') { player.stamina = Math.max(player.stamina, 45); player.exhausted = false; player.sprintLocked = false; } // running for your life
  const stop = CAVE_LEN - 170; if (player.state !== 'death') caveIn.x = Math.min(stop, caveIn.x + caveIn.v * dt);
  const gap = player.x - caveIn.x; shake = Math.max(shake, caveIn.x >= stop ? 0 : clamp(15 - gap * 0.018, 4, 14));
  if (caveIn.x < stop) {
    if (Math.random() < dt * 26) caveDust(caveIn.x + 30, lerp(lineAt(CAVE.ceil, caveIn.x), 900, Math.random()), 2);
    if ((caveIn.thud -= dt) <= 0) { caveIn.thud = 0.32 + Math.random() * 0.2; AUDIO.playAttack('jump_heavy_land'); }
    if ((caveIn.drop -= dt) <= 0 && player.x < 3990 + LONGER) { caveIn.drop = 0.62 + Math.random() * 0.45; const x = Math.min(4020 + LONGER, player.x + 60 + Math.random() * 430); caveIn.rocks.push({ x, y: lineAt(CAVE.ceil, x) - 20, vy: 0, wait: 0.38, r: 20 + Math.random() * 18, a: Math.random() * 6, va: (Math.random() - 0.5) * 7, k: Math.random() < 0.5 ? 'rock_cluster_low' : 'boulder_cluster', hit: false }); }
  }
  for (let i = caveIn.rocks.length - 1; i >= 0; i--) {
    const r = caveIn.rocks[i];
    if (r.wait > 0) { r.wait -= dt; if (Math.random() < dt * 40) particles.push({ kind: 'chip', x: r.x + (Math.random() - 0.5) * 30, y: r.y + 24, vx: 0, vy: 40, life: 0.5, maxLife: 0.5, size: 2 + Math.random() * 3, color: '#6a6660', floor: 1e9 }); continue; }
    r.vy += 1500 * dt; r.y += r.vy * dt; r.a += r.va * dt;
    if (!r.hit && player.invuln <= 0 && player.state !== 'death' && Math.abs(r.x - player.x) < r.r + 16 && r.y > player.y - 170 && r.y < player.y) { r.hit = true; if (rockHitsPlayer(r, 6, 'chase')) return; caveIn.rocks.splice(i, 1); continue; }
    const fl = caveFloor(r.x); if (r.y > Math.min(fl, 1300) - r.r * 0.5) { if (fl < 1200) { spawnDust(r.x, fl, 1, 6, 1.4); for (let j = 0; j < 7; j++) particles.push({ kind: 'chip', x: r.x, y: fl - 6, vx: (Math.random() - 0.5) * 420, vy: -100 - Math.random() * 240, life: 0.6, maxLife: 0.8, size: 3 + Math.random() * 4, color: '#4c4a49', floor: fl }); shake = Math.max(shake, 7); } caveIn.rocks.splice(i, 1); }
  }
  if (caveIn.x < stop && caveIn.x > player.x - 34 && player.state !== 'death') { caveDust(player.x, player.y - 90, 16, 140); killPlayer(true, 1); return; }
  if (player.x > CAVE_LEN + 60) { // out into the open
    introEscaped = true; checkpointRoom = 'cave_mouth'; checkpointX = CAVE_LEN + 340; checkpointY = 820; caveIn.x = stop; caveIn.sealed = true; caveIn.on = false; caveIn.rocks.length = 0;
    shake = 20; AUDIO.playAttack('explode'); caveDust(CAVE_LEN - 60, 640, 34, 260); saveCurrentProgress(); showWorldToast('YOU ESCAPED', 2200);
  }
}
function drawCaveIn(now) {
  if (!caveIn.on && !caveIn.sealed) return; const X = caveIn.x;
  if (X > cameraX - 300) {
    const g = ctx.createLinearGradient(X - 190, 0, X - 30, 0); g.addColorStop(0, '#05060a'); g.addColorStop(1, 'rgba(5,6,10,0)'); ctx.fillStyle = g; ctx.fillRect(Math.min(cameraX, X - 400) - 40, 300, X - 30 - Math.min(cameraX, X - 400) + 40, 1250);
    const roof = lineAt(CAVE.ceil, X), fl = Math.min(1040, lineAt(CAVE.walk, X)), ks = ['rock_cluster_low', 'boulder_cluster', 'rock_cluster_vine', 'rock_stepped_outcrop'], roll = caveIn.sealed || caveIn.x >= CAVE_LEN - 170 ? 0 : now * 0.004;
    const pile = ctx => {
    for (let row = 0, y = fl + 30; y > roof - 60; y -= 58, row++) for (let j = 0; j < 3; j++) {
      const img = dressed(ks[(row + j) % 4], 'pile'); if (!img) continue; const h = 128 + ((row * 37 + j * 53) % 60), w = h * img.width / img.height, slump = (fl - y) * -0.30 + 70;
      ctx.save(); ctx.translate(X - j * 88 + slump - 60 + Math.sin(row * 2.3) * 22, y - 40 + Math.sin(roll + row + j) * 5); ctx.rotate((roll ? Math.sin(roll * 0.8 + row * 1.7) * 0.35 : 0) + Math.sin(row * 1.9 + j) * 0.5); ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore();
    }
    };
    if (roll) pile(ctx);
    else { // settled for good: draw it once and keep the picture
      if (!softCache.pile) { const c = makeCanvas(620, 1000), x = c.getContext('2d'); x.translate(430 - X, -(fl - 860)); pile(x); softCache.pile = c; }
      if (softCache.pile) ctx.drawImage(softCache.pile, X - 430, fl - 860);
    }
  }
  caveIn.rocks.forEach(r => { if (r.wait > 0) return; const img = dressed(r.k, 'pile'); if (!img) return; const w = r.r * 2.9; ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.a); ctx.drawImage(img, -w / 2, -w * 0.3, w, w * img.height / img.width); ctx.restore(); });
}
// Tight framing underground, easing out as the cavern opens
function updateCaveCamera(dt) {
  const shot = cutsceneCam(); if (shot) { camZoom = shot.zoom; return; }
  const want = gameMode === 'story' && !introEscaped ? lerp(1.34, 1, smoothstep((player.x - 3850 - LONGER) / 520)) : 1; camZoom = Math.abs(want - camZoom) < 0.001 ? want : lerp(camZoom, want, Math.min(1, dt * 1.7));
}


// ---- Rocks shaken loose from the open cavern's roof -----------------------------------------------------
const fallers = []; let rockTimer = 1.2;
function updateRockfall(dt) {
  const z = player.state !== 'death' && ROCKFALLS.find(q => player.x > q[0] && player.x < q[1]);
  if (z && (rockTimer -= dt) <= 0) {
    const add = (x, wait, r, k) => { const g = groundUnder(x, 200); fallers.push({ x, y: Math.min(40, cameraY - 40), g: g ? g.y : 1650, open: !g, ledge: Boolean(z[2]), vy: 0, wait, r, a: Math.random() * 6, va: (Math.random() - 0.5) * 5, k, hit: new Set() }); };
    AUDIO.playAttack('jump_heavy_land');
    if (z[2]) { // platforms: one at the ledge you are on (or nearest), one at the next ledge along, one through a gap for show
      rockTimer = 2.3 + Math.random() * 1.3; shake = Math.max(shake, 4);
      const ledges = UNIFIED_WORLD.platforms.filter(q => q.oneWay && Math.abs(q.x + q.w / 2 - player.x) < 620).sort((a, b) => Math.abs(a.x + a.w / 2 - player.x) - Math.abs(b.x + b.w / 2 - player.x)), here = ledges[0], next = ledges.find(q => (q.x + q.w / 2 - player.x) * player.facing > 150);
      const on = q => q.x + 34 + Math.random() * (q.w - 68);
      if (here) add(player.onGround && player.x > here.x && player.x < here.x + here.w ? clamp(player.x + (Math.random() - 0.5) * 70, here.x + 20, here.x + here.w - 20) : on(here), 0.95, 22 + Math.random() * 8, 'rock_cluster_low');
      if (next && next !== here) add(on(next), 0.35 + Math.random() * 0.3, 22 + Math.random() * 10, 'boulder_cluster');
      for (let tries = 0; tries < 8; tries++) { const x = clamp(player.x + (Math.random() - 0.5) * 1100, z[0], z[1]); if (!groundUnder(x, 200)) { add(x, 0.2 + Math.random() * 0.8, 30 + Math.random() * 18, 'rock_stepped_outcrop'); break; } }
    } else { // open ground: one where you are heading, one behind, one ahead
      rockTimer = 3.0 + Math.random() * 1.6; shake = Math.max(shake, 6);
      for (let i = 0; i < 3; i++) add(clamp(player.x + [player.vx * 0.55, -150 - Math.random() * 60, 170 + Math.random() * 70][i], z[0] - 30, z[1] + 30), 0.55 + i * 0.28, 27 + Math.random() * 15, ['rock_cluster_low', 'boulder_cluster', 'rock_stepped_outcrop'][i]);
    }
  }
  for (let i = fallers.length - 1; i >= 0; i--) {
    const r = fallers[i];
    if (r.wait > 0) { r.wait -= dt; if (Math.random() < dt * 45) particles.push({ kind: 'chip', x: r.x + (Math.random() - 0.5) * 46, y: Math.max(cameraY, 60) + 20, vx: 0, vy: 160, life: 1.3, maxLife: 1.3, size: 2 + Math.random() * 4, color: '#77726b', floor: r.g }); continue; }
    r.vy = Math.min(1250, r.vy + 1700 * dt); r.y += r.vy * dt; r.a += r.va * dt;
    const strikes = c => c && c.hp > 0 && !r.hit.has(c) && Math.abs(c.x - r.x) < r.r + 17 && r.y + r.r > c.y - 165 && r.y < c.y;
    if (strikes(player) && player.invuln <= 0 && player.state !== 'death') {
      r.hit.add(player); if (rockHitsPlayer(r, r.ledge ? 13 : 18, r.ledge ? 'ledge' : 'open')) return;
      fallers.splice(i, 1); continue;
    }
    roomEnemies.forEach(e => { if (strikes(e)) { r.hit.add(e); const d = e.x < r.x ? -1 : 1; e.hp = Math.max(0, e.hp - 40); jolt(e, d, 1.8, e.y - 160); AUDIO.playHit('heavy'); rockImpact(r, e.y - 130, d, 0.8); sprayBlood({ x: e.x, y: e.y - 125, dx: d, dy: -0.4 }, true, e.y); if (e.hp > 0) startAction(e, 'hurt_heavy'); e.vx = d * 900; e.vy = -430; e.onGround = false; } }); // they are not safe either
    if (r.open) { if (r.y > 1640) fallers.splice(i, 1); continue; }
    if (r.y > r.g - r.r * 0.4) {
      spawnDust(r.x, r.g, 1, 9, 1.7); spawnDust(r.x, r.g, -1, 9, 1.7); AUDIO.playAttack('jump_heavy_land'); shake = Math.max(shake, 9);
      for (let j = 0; j < 12; j++) particles.push({ kind: 'chip', x: r.x, y: r.g - 8, vx: (Math.random() - 0.5) * 560, vy: -120 - Math.random() * 330, life: 0.8, maxLife: 0.9, size: 3 + Math.random() * 7, color: j % 2 ? '#55585c' : '#3e4146', floor: r.g });
      shatter(r.x, r.g - 12, r.r, 0, 4, r.g); fallers.splice(i, 1);
    }
  }
}
// ---- A rock landing on somebody ------------------------------------------------------------------------------
const impacts = [], debris = []; let hurtFlash = 0;
function shatter(x, y, size, dir, n, floor) {
  const ks = ['rock_cluster_low', 'boulder_cluster', 'rock_stepped_outcrop'];
  for (let i = 0; i < n; i++) debris.push({ x: x + (Math.random() - 0.5) * size, y: y + (Math.random() - 0.5) * size, vx: (Math.random() - 0.5) * 620 - dir * 160, vy: -160 - Math.random() * 420, a: Math.random() * 6, va: (Math.random() - 0.5) * 22, w: size * (0.55 + Math.random() * 0.75), k: ks[i % 3], life: 1.3, floor, hops: 0 });
}
function rockImpact(r, y, dir, power) {
  impacts.push({ x: r.x, y, t: 0, p: power, a: Math.random() * 6 }); shatter(r.x, y, r.r, dir, Math.round(9 * power), (groundUnder(r.x, y) || { y: 1700 }).y);
  for (let i = 0; i < 26 * power; i++) particles.push({ kind: 'chip', x: r.x, y, vx: (Math.random() - 0.5) * 900, vy: -520 + Math.random() * 640, life: 0.7, maxLife: 0.9, size: 2 + Math.random() * 6, color: i % 3 ? '#6b6e72' : '#a5a39c', floor: r.g || player.y });
  spawnSparks(r.x, y, dir, -0.6, 12, '#ffe2b0'); for (let i = 0; i < 9; i++) particles.push({ kind: 'dust', x: r.x, y, vx: (Math.random() - 0.5) * 420, vy: (Math.random() - 0.6) * 260, life: 0.6, maxLife: 0.9, size: 20 + Math.random() * 26, color: '#888', floor: 1e9 });
}
// Returns true when the hit kills
function rockHitsPlayer(r, dmg, where) {
  const away = where === 'chase' ? 1 : player.x < r.x ? -1 : 1, blocked = player.state === 'block', y = player.y - 140;
  player.hp = Math.max(0, player.hp - (blocked ? Math.ceil(dmg * 0.45) : dmg)); AUDIO.playHit('heavy'); AUDIO.playAttack('explode'); if (blocked) AUDIO.playAttack('block');
  jolt(player, away, 2.6, y); rockImpact(r, y, away, blocked ? 0.7 : 1.15); hitstop = blocked ? 0.07 : 0.13; shake = Math.max(shake, blocked ? 14 : 26); kickCamera(away * 4, 0, 0.06); hurtFlash = blocked ? 0.4 : 1;
  if (player.hp <= 0) { killPlayer(true, away); return true; }
  if (blocked) { player.vx = away * 1000; return false; }
  sprayBlood({ x: player.x, y, dx: away, dy: -0.4 }, true, player.y);
  const [vx, vy, state] = { open: [1320, -560, 'hurt_heavy'], ledge: [800, -430, 'hurt_light'], chase: [430, -300, 'hurt_light'] }[where]; // on platforms and in the chase you stay loose enough to jump again in mid-air
  let v = vx, up = vy; if (where === 'open') { const air = 2 * -vy / 1380; while (v > 250 && !groundUnder(player.x + away * (v * air + 60), player.y - 200)) v -= 60; } // thrown hard, but not straight off a cliff
  if (where === 'chase') { caveIn.v = Math.min(caveIn.v, 200); const over = PITS.find(q => player.x > q[0] - 45 && player.x < q[2] + 10 && !player.onGround); if (over) { v = clamp((over[2] + 55 - player.x) / 0.55, 120, 430); up = -400; } else if (PITS.some(q => q[0] > player.x - 10 && q[0] - player.x < 300)) v = 170; } // flung on ahead of the collapse, but not into the next pit
  startAction(player, state); player.vx = away * v; player.vy = up; player.onGround = false; player.jumpsRemaining = Math.max(1, player.jumpsRemaining); player.invuln = Math.max(player.invuln, 0.7); return false;
}
function updateImpacts(dt) {
  hurtFlash = Math.max(0, hurtFlash - dt * 1.9);
  for (let i = impacts.length - 1; i >= 0; i--) if ((impacts[i].t += dt) > 0.6) impacts.splice(i, 1);
  for (let i = debris.length - 1; i >= 0; i--) { const d = debris[i]; d.life -= dt; if (d.life <= 0) { debris.splice(i, 1); continue; } d.vy += 1500 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.a += d.va * dt; if (d.y > d.floor - d.w * 0.2 && d.vy > 0) { d.y = d.floor - d.w * 0.2; if (d.hops++ < 2) { d.vy *= -0.36; d.vx *= 0.55; d.va *= 0.5; } else { d.vy = 0; d.vx *= 0.8; d.va = 0; } } }
}
function drawImpacts() {
  debris.forEach(d => { const img = dressed(d.k, 'pile'); if (!img) return; ctx.save(); ctx.globalAlpha = clamp(d.life / 0.4, 0, 1); ctx.translate(d.x, d.y); ctx.rotate(d.a); const h = d.w * img.height / img.width; ctx.drawImage(img, -d.w / 2, -h / 2, d.w, h); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha *= 0.6; ctx.drawImage(img, -d.w / 2, -h / 2, d.w, h); ctx.restore(); });
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  impacts.forEach(m => {
    const f = clamp(1 - m.t / 0.10, 0, 1), q = m.t / 0.6, out = 1 - Math.pow(1 - q, 3); ctx.save(); ctx.translate(m.x, m.y);
    if (f > 0) { const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 105 * m.p); g.addColorStop(0, `rgba(255,240,214,${0.75 * f})`); g.addColorStop(0.35, `rgba(214,176,136,${0.32 * f})`); g.addColorStop(1, 'rgba(120,90,70,0)'); ctx.fillStyle = g; ctx.fillRect(-110 * m.p, -110 * m.p, 220 * m.p, 220 * m.p); }
    // stone splinters thrown out in an uneven spray, blurred along their path
    for (let i = 0; i < 26; i++) { const n = Math.sin(i * 91.7 + m.a * 13) * 43758.5, rr = n - Math.floor(n), n2 = Math.sin(i * 37.3 + m.a * 5) * 24634.6, r2 = n2 - Math.floor(n2), w = i * 0.2417 + rr * 0.5, r0 = (10 + out * (60 + 170 * rr)) * m.p, len = (14 + 46 * r2) * m.p * (1 - q) * (1 - q), a = (0.25 + 0.55 * r2) * (1 - q); if (len < 2) continue; ctx.save(); ctx.translate(0, 60 * q * q); ctx.rotate(w); const g = ctx.createLinearGradient(r0, 0, r0 + len, 0); g.addColorStop(0, 'rgba(200,190,176,0)'); g.addColorStop(1, `rgba(226,216,200,${a})`); ctx.fillStyle = g; ctx.fillRect(r0, -(0.6 + rr * 1.3), len, 1.2 + rr * 2.6); ctx.restore(); }
    ctx.restore();
  });
  ctx.globalCompositeOperation = 'source-over'; // rolling dust from the broken rock
  impacts.forEach((m, n) => { const q = m.t / 0.6; for (let i = 0; i < 4; i++) { const w = (120 + 300 * (1 - Math.pow(1 - q, 2.4))) * m.p, d = i * 1.7 + m.a; ctx.globalAlpha = 0.9 * (1 - q) * Math.min(1, m.t / 0.04); ctx.drawImage(fogSprite(i + n), m.x + Math.cos(d) * w * 0.22 - w / 2, m.y + Math.sin(d) * w * 0.14 - w * 0.25, w, w * 0.5); } });
  ctx.globalAlpha = 1;
  ctx.restore();
  if (hurtFlash > 0) { const cx = cameraX + viewW / 2, cy = cameraY + VIRTUAL_H / 2, g = ctx.createRadialGradient(cx, cy, VIRTUAL_H * 0.32, cx, cy, viewW * 0.62); g.addColorStop(0, 'rgba(150,10,8,0)'); g.addColorStop(1, `rgba(110,8,6,${0.36 * hurtFlash * hurtFlash})`); ctx.fillStyle = g; ctx.fillRect(cameraX - 60, cameraY - 60, viewW + 120, VIRTUAL_H + 120); }
}
function drawRockfall() {
  fallers.forEach(r => {
    if (!r.open) {
    const near = r.wait > 0 ? 0.18 : 0.25 + 0.75 * clamp((r.y - 40) / Math.max(1, r.g - 40), 0, 1), g = groundUnder(r.x, r.g - 20);
    ctx.save(); ctx.translate(r.x, r.g - 2); if (g) ctx.transform(1, g.slope, 0, 1, 0, 0); ctx.scale(1, 0.17); const w = r.r * (2.5 - near * 0.9), s = ctx.createRadialGradient(0, 0, 0, 0, 0, w); s.addColorStop(0, `rgba(0,0,0,${0.8 * near})`); s.addColorStop(0.6, `rgba(0,0,0,${0.45 * near})`); s.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = s; ctx.beginPath(); ctx.arc(0, 0, w, 0, 7); ctx.fill(); ctx.restore(); }
    if (r.wait > 0) return; const img = dressed(r.k, 'pile'); if (!img) return; const w2 = r.r * 3; ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.a); const h2 = w2 * img.height / img.width; ctx.drawImage(img, -w2 / 2, -h2 / 2, w2, h2); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.75; ctx.drawImage(img, -w2 / 2, -h2 / 2, w2, h2); ctx.restore(); // lifted so it reads against the dark
    if (r.vy > 120) { const tr = ctx.createLinearGradient(0, r.y - 40 - r.vy * 0.13, 0, r.y); tr.addColorStop(0, 'rgba(150,165,178,0)'); tr.addColorStop(1, 'rgba(150,165,178,0.20)'); ctx.fillStyle = tr; ctx.beginPath(); ctx.moveTo(r.x - 4, r.y - 40 - r.vy * 0.13); ctx.lineTo(r.x + 4, r.y - 40 - r.vy * 0.13); ctx.lineTo(r.x + r.r * 0.9, r.y); ctx.lineTo(r.x - r.r * 0.9, r.y); ctx.fill(); }
  });
}

// ---- The painted waterfalls start to run ---------------------------------------------------------------------
// The painting's own brushwork is slid downward inside a soft mask (two overlapping passes, so it never visibly restarts), with fast streaks on top.
// Coordinates are pixels in a 2576 x 1449 copy of background/2-0.jpeg.
const FALLS = [
  { x: 1440, y: 366, w: 230, h: 450, slide: 74, T: 0.95, fast: 1, poly: [[1530, 377], [1640, 368], [1634, 470], [1630, 560], [1622, 600], [1624, 800], [1472, 800], [1484, 660], [1494, 540], [1512, 440]] },
  { x: 1710, y: 326, w: 40, h: 430, slide: 60, T: 1.05, fast: 0.8, poly: [[1725, 332], [1736, 332], [1735, 560], [1740, 748], [1715, 748], [1719, 560]] },
  { x: 1384, y: 926, w: 156, h: 300, slide: 56, T: 0.9, fast: 0.9, poly: [[1432, 932], [1532, 932], [1528, 1010], [1502, 1120], [1500, 1215], [1392, 1215], [1400, 1080], [1424, 1010]] }
];
let streakCv = null;
function streaks() {
  if (streakCv) return streakCv; streakCv = makeCanvas(256, 512); const x = streakCv.getContext('2d'); let sd = 77; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 300; i++) { const px = rnd() * 256, py = rnd() * 512, len = 50 + rnd() * 190, w = 0.8 + rnd() * rnd() * 5, dark = rnd() < 0.3, a = dark ? 0.10 + rnd() * 0.16 : 0.10 + rnd() * 0.34; for (const oy of [0, -512]) { const g = x.createLinearGradient(0, py + oy, 0, py + oy + len), c = dark ? '14,26,36' : '222,240,250'; g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(0.7, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(px, py + oy, w, len); } }
  return streakCv;
}
function drawPaintedFalls(bg, px, py, scale, now) {
  const f = bg.width / 2576, s = scale * f, t = now * 0.001;
  FALLS.forEach((o, n) => {
    const X = px + o.x * s, Y = py + o.y * s, W2 = o.w * s, H2 = o.h * s; if (X > viewW + 80 || X + W2 < -80 || Y > VIRTUAL_H + 60) return;
    if (!o.cv) {
      o.cv = makeCanvas(o.w, o.h); const small = makeCanvas(o.w / 5, o.h / 5), m = small.getContext('2d'); m.scale(0.2, 0.2); m.translate(-o.x, -o.y); m.beginPath(); o.poly.forEach(([a, b], i) => i ? m.lineTo(a, b) : m.moveTo(a, b)); m.closePath(); m.fill(); // blurred by scaling back up
      o.mask = makeCanvas(o.w, o.h); const q = o.mask.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(small, 0, 0, o.w, o.h); fadeEdges(o.mask, { b: 0.26, t: 0.09 });
    }
    const c = o.cv.getContext('2d'); c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, o.w, o.h);
    for (let k = 0; k < 2; k++) { const ph = (t / o.T + k * 0.5) % 1, d = ph * o.slide; c.globalAlpha = k ? 1 - Math.abs(ph * 2 - 1) : 1; const lip = 24, up = d - o.slide; c.drawImage(bg, o.x * f, (o.y + lip) * f, o.w * f, (o.h + o.slide) * f, 0, up, o.w, o.h + o.slide); } // always samples water from below the lip, never the rock above it
    const st = streaks(); for (const [v, a, sx] of [[250, 0.9, 1], [390, 0.6, 1.7]]) { const off = (t * v * o.fast) % 512; c.globalAlpha = a; for (let y = off - 512; y < o.h; y += 512) c.drawImage(st, 0, y, 256 * sx, 512); }
    c.globalAlpha = 1; c.globalCompositeOperation = 'destination-in'; c.drawImage(o.mask, 0, 0);
    ctx.drawImage(o.cv, X, Y, W2, H2); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.26; ctx.drawImage(o.cv, X, Y, W2, H2); ctx.restore();
  });
  // spray boiling up where the big fall lands, and light running over the pool
  const bx = px + 1550 * s, by = py + 800 * s; if (bx < -300 || bx > viewW + 300) return;
  ctx.save(); for (let i = 0; i < 9; i++) { const q = (t * (0.17 + (i % 3) * 0.045) + i * 0.111) % 1, w = (150 + q * 260) * s, side = Math.sin(i * 5.1) * (55 + q * 95) * s; ctx.globalAlpha = Math.sin(q * Math.PI) * 0.62; ctx.drawImage(fogSprite(i), bx + side - w / 2, by - (q * 105 - 10) * s - w * 0.25, w, w * 0.5); }
  ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(214,236,246,0.75)'; for (let i = 0; i < 26; i++) { const q = (t * (0.75 + (i % 5) * 0.13) + i * 0.173) % 1, dir = Math.sin(i * 3.7), x = bx + (dir * 60 + dir * q * 62) * s, y = by - (Math.sin(q * Math.PI) * (26 + (i % 6) * 9) - 6) * s; ctx.globalAlpha = 0.7 * (1 - q); ctx.fillRect(x, y, 1.8, 1.8 + (i % 3)); }
  for (let i = 0; i < 7; i++) { const q = (t * 0.32 + i * 0.143) % 1, w = (26 + i % 3 * 16) * s; ctx.globalAlpha = Math.sin(q * Math.PI) * 0.34; ctx.fillRect(px + (1444 + (i * 37) % 80 - q * 14) * s - w / 2, py + (890 + q * 38) * s, w, 1.6); }
  ctx.restore();
}


// Water falling through the chasms in front of the painting: same streaks, soft sides, no hard column
function drawChasmFall(wf, now) {
  const t = now * 0.001, h = wf.yBottom - wf.yTop, cw = 200, ch = 560, c = (wf.cv || (wf.cv = makeCanvas(cw, ch))).getContext('2d'), st = streaks();
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.clearRect(0, 0, cw, ch); c.fillStyle = 'rgba(120,150,168,0.20)'; c.fillRect(0, 0, cw, ch);
  for (const [v, a, sx] of [[330, 0.9, 0.8], [470, 0.7, 1.3]]) { c.globalAlpha = a; for (let y = (t * v) % 512 - 512; y < ch; y += 512) c.drawImage(st, 0, y, 256 * sx, 512); }
  if (!wf.mask) { wf.mask = makeCanvas(cw, ch); const m = wf.mask.getContext('2d'); m.fillRect(0, 0, cw, ch); fadeEdges(wf.mask, { l: 0.42, r: 0.42, b: 0.42 }); }
  c.globalAlpha = 1; c.globalCompositeOperation = 'destination-in'; c.drawImage(wf.mask, 0, 0);
  ctx.save(); ctx.globalAlpha = 0.62; ctx.drawImage(wf.cv, wf.x, wf.yTop, wf.w, h);
  for (let i = 0; i < 6; i++) { const q = (t * (0.2 + (i % 3) * 0.05) + i * 0.17) % 1, w = 300 + q * 260; ctx.globalAlpha = Math.sin(q * Math.PI) * 0.5; ctx.drawImage(fogSprite(i), wf.x + wf.w / 2 + Math.sin(i * 4.3) * 90 - w / 2, wf.yBottom - 330 - q * 150, w, w * 0.45); }
  ctx.restore();
}

// Alias DUNGEON_ROOMS to UNIFIED_WORLD so existing save files & references stay 100% compatible!
const DUNGEON_ROOMS = {
  cave_mouth: UNIFIED_WORLD,
  sunken_chasm: UNIFIED_WORLD,
  crystal_spire: UNIFIED_WORLD,
  weeping_falls: UNIFIED_WORLD,
  abyssal_descent: UNIFIED_WORLD,
  cathedral_nave: UNIFIED_WORLD,
  boss_chamber: UNIFIED_WORLD
};

function drawAnimatedWaterfallAndMist(nowMs) {
  const tSec = nowMs * 0.001;
  (UNIFIED_WORLD.waterfalls || []).forEach(wf => {
    if (wf.x + wf.w < cameraX - 280 || wf.x > cameraX + viewW + 280) return;
    drawChasmFall(wf, nowMs);
  });
}

function getRoomFloorY(room) {
  return (room && room.height ? room.height : VIRTUAL_H) - 162;
}

function isOverFloorGap(room, x) {
  if (!room || !room.floorGaps) return false;
  return room.floorGaps.some(g => x > g.x1 + 8 && x < g.x2 - 8);
}

function getSlopeYAt(room, x) {
  if (!room || !room.slopes) return null;
  for (const s of room.slopes) {
    const minX = Math.min(s.x1, s.x2), maxX = Math.max(s.x1, s.x2);
    if (x >= minX && x <= maxX) {
      const t = (x - s.x1) / Math.max(1, s.x2 - s.x1);
      return lerp(s.y1, s.y2, clamp(t, 0, 1));
    }
  }
  return null;
}

function buildEnemyInstance(spec, floorY) {
  return {
    id: spec.id, x: spec.x, y: typeof spec.y === 'number' ? spec.y : floorY, baseY: typeof spec.y === 'number' ? spec.y : floorY, vx: 0, vy: 0, facing: -1, onGround: true,
    minX: typeof spec.minX === 'number' ? spec.minX : (spec.x - 260),
    maxX: typeof spec.maxX === 'number' ? spec.maxX : (spec.x + 260),
    hp: spec.hp, maxHp: spec.hp, state: 'idle', stateTime: 0, gaitPhase: 0,
    aiTimer: 1.0, hitApplied: false, vineTimer: 0, chillTimer: 0, exploded: false,
    buffs: { redLightning: 0, fire: 0, invisible: 0 },
    gear: { head: 'undead_skull', helmet: null, chest: spec.chest, arms: spec.arms, legs: spec.legs, sword: 0, shield: 'none', weight: 'medium' }
  };
}

function enterDungeonRoom(roomId, spawnX = null, forceRespawnMobs = false, spawnY = null) {
  cancelNarrative(); resetNpcs(); rearmCutsceneTriggers();
  const world = UNIFIED_WORLD;
  currentRoomId = 'cave_mouth';
  const rfY = getRoomFloorY(world);
  groundY = rfY;
  player.x = typeof spawnX === 'number' ? spawnX : CAVE_START.x;
  player.y = typeof spawnY === 'number' ? spawnY : CAVE_START.y;
  resetCaveIn(); camZoom = introEscaped ? 1 : 1.34;
  cameraX = clamp(player.x - viewW * 0.5, -1100, Math.max(0, world.width - viewW)); cameraY = clamp(player.y - VIRTUAL_H * 0.68, 0, world.height - VIRTUAL_H);
  player.vx = 0; player.vy = 0; player.onGround = true; player.jumpsRemaining = 2;
  roomFadeAlpha = 0.55;
  if (forceRespawnMobs || !roomEnemies._loaded) {
    roomEnemies = (world.enemies || []).map(s => buildEnemyInstance(s, rfY));
    roomEnemies._loaded = true;
  }
  if (world.boss && !bossDefeated) {
    dungeonBoss = {
      x: world.boss.x, y: world.boss.y, baseY: world.boss.y, minX: world.boss.minX, maxX: world.boss.maxX,
      vx: 0, vy: 0, facing: -1, onGround: true,
      name: world.boss.name, hp: world.boss.hp, maxHp: world.boss.hp,
      state: 'idle', stateTime: 0, gaitPhase: 0, aiTimer: 1.4, hitApplied: false,
      renderScale: 1.35, telegraphTimer: 0, vineTimer: 0, chillTimer: 0, exploded: false,
      buffs: { redLightning: 0, fire: 0, invisible: 0 },
      gear: { head: 'orc', helmet: 25, chest: world.boss.chest, arms: world.boss.arms, legs: world.boss.legs, sword: world.boss.sword, shield: 'none', weight: 'heavy' }
    };
  } else {
    dungeonBoss = null;
  }
  lastZoneName = (world.zones.find(z => player.x >= z.x0 && player.x <= z.x1) || world.zones[0]).name;
  showZoneToast(lastZoneName);
  saveCurrentProgress();
}

function restAtBonfire() {
  if (altar.t < 1.3) return;
  player.hp = player.maxHp;
  player.stamina = player.maxStamina;
  player.flasks = 5;
  player.exhausted = false;
  player.sprintLocked = false;
  checkpointRoom = 'cave_mouth';
  checkpointX = player.x;
  checkpointY = player.y;
  const rfY = getRoomFloorY(UNIFIED_WORLD);
  roomEnemies = (UNIFIED_WORLD.enemies || []).map(s => buildEnemyInstance(s, rfY));
  roomEnemies._loaded = true;
  AUDIO.playAttack('heal');
  lightAltar();
  saveCurrentProgress();
}

function collectLootItem(item) {
  if (!item || collectedLootIds.has(item.id)) return;
  collectedLootIds.add(item.id);
  if (!ownedInventory) ownedInventory = makeStarterInventory();
  if (item.slot === 'sword' && !ownedInventory.swords.includes(item.itemId)) ownedInventory.swords.push(item.itemId);
  else if (item.slot === 'chest' && !ownedInventory.chests.includes(item.itemId)) ownedInventory.chests.push(item.itemId);
  else if (item.slot === 'arms' && !ownedInventory.arms.includes(item.itemId)) ownedInventory.arms.push(item.itemId);
  else if (item.slot === 'legs' && !ownedInventory.legs.includes(item.itemId)) ownedInventory.legs.push(item.itemId);
  AUDIO.playAttack('parry_success');
  showWorldToast(`Acquired: ${item.label}`);
  saveCurrentProgress();
}

function triggerInteract() {
  if (!activeInteractTarget || gameMode !== 'story') return;
  if (activeInteractTarget.kind === 'bonfire') restAtBonfire();
  else if (activeInteractTarget.kind === 'npc') interactWithNpc(activeInteractTarget.npc);
  else if (activeInteractTarget.kind === 'loot') collectLootItem(activeInteractTarget.item);
  else if (activeInteractTarget.kind === 'exit') enterDungeonRoom(activeInteractTarget.exit.to, activeInteractTarget.exit.spawnX, true);
}

// =========================================================================
// Per-frame story updates and cave rendering, called in this order from tick() in main.js
// =========================================================================
// Zone banners, interaction target and prompt
function updateExploration() {
  const world = UNIFIED_WORLD;
  // Seamless zone name banner as you explore (NO loading, NO camera jump!)
  const curZone = (world.zones || []).find(z => player.x >= z.x0 && player.x <= z.x1 && player.y >= z.y0 && player.y <= z.y1);
  if (curZone && curZone.name !== lastZoneName) {
    lastZoneName = curZone.name;
    showZoneToast(curZone.name, 2000);
  }

  // Interactables: Bonfires & Loot
  activeInteractTarget = null;
  const promptEl = document.getElementById('interactPrompt');
  const nearBf = (world.bonfires || []).find(bf => !(caveIn.on && bf.x < CAVE_LEN) && Math.hypot(player.x - bf.x, player.y - bf.y) < 110);
  if (nearBf) {
    activeInteractTarget = { kind: 'bonfire' };
    if (promptEl) { promptEl.textContent = '[G] Rest at Bonfire (Save Checkpoint, Refresh Flasks & Respawn Skeletons)'; promptEl.classList.add('show'); }
  } else if (world.loot) {
    const nearLoot = world.loot.find(it => !collectedLootIds.has(it.id) && Math.hypot(player.x - it.x, player.y - it.y) < 95);
    if (nearLoot) {
      activeInteractTarget = { kind: 'loot', item: nearLoot };
      if (promptEl) { promptEl.textContent = `[G] Pick Up: ${nearLoot.label}`; promptEl.classList.add('show'); }
    }
  }
  const npc = nearestTalkableNpc(), here = nearBf || (activeInteractTarget && activeInteractTarget.item);
  if (npc && (!here || Math.hypot(player.x - npc.x, player.y - npc.y) < Math.hypot(player.x - here.x, player.y - here.y))) {
    activeInteractTarget = { kind: 'npc', npc };
    if (promptEl) { promptEl.textContent = `[G] Talk to ${npc.name}`; promptEl.classList.add('show'); }
  }
  if (!activeInteractTarget && promptEl) promptEl.classList.remove('show');
}

// Skeletons
function updateRoomEnemies(sdt) {
  // Edge-Aware Skeleton AI (with full knockback, vertical launch physics & player hit pushback!)
  roomEnemies.forEach(re => {
    re.stateTime += sdt;
    if (re.vineTimer > 0) re.vineTimer = Math.max(0, re.vineTimer - sdt);
    if (re.chillTimer > 0) re.chillTimer = Math.max(0, re.chillTimer - sdt);
    const reFloor = mobFloor(re);
    if (re.hp <= 0) {
      if (re.state !== 'death') startAction(re, 'death');
      re.vx *= Math.pow(0.002, sdt);
      re.x = clamp(re.x + re.vx * sdt, re.minX, re.maxX); if (re.onGround) re.y = mobFloor(re);
      if (!re.onGround || re.vy < 0) {
        re.onGround = false; re.vy += 1380 * sdt; re.y += re.vy * sdt;
        if (re.y >= reFloor) { re.y = reFloor; re.vy = 0; re.onGround = true; }
      }
      return;
    }
    const ddx = player.x - re.x, ddy = Math.abs(player.y - re.y), adx = Math.abs(ddx);
    if (['hurt_light', 'hurt_heavy', 'light1', 'heavy'].includes(re.state)) {
      re.vx *= Math.pow(re.onGround ? 0.002 : 0.35, sdt);
      const a = ANIMS[re.state]; let bite = null;
      if (a && !re.hitApplied && (re.state === 'light1' || re.state === 'heavy') && (bite = meleeContact(re, player)) && re.stateTime <= a.dur * (a.contact + 0.20)) {
        if (player.state !== 'death' && player.invuln <= 0) {
          re.hitApplied = true;
          const dmg = re.state === 'heavy' ? 28 : 15;
          if (player.state === 'parry') { AUDIO.playAttack('parry_success'); hitstop = 0.09; shake = 8; startAction(re, 'hurt_heavy'); re.vx = -re.facing * 200; }
          else if (player.state === 'block' && player.facing !== re.facing) { player.stamina = Math.max(0, player.stamina - 18); player.vx = re.facing * 120; AUDIO.playAttack('block'); bladeClash(re, player, re.state === 'heavy'); }
          else {
            player.hp = Math.max(0, player.hp - dmg);
            AUDIO.playHit(re.state === 'heavy' ? 'heavy' : 'light1');
            bladeBite(re, player, bite, re.state === 'heavy');
            if (player.hp <= 0) killPlayer();
            else { startAction(player, re.state === 'heavy' ? 'hurt_heavy' : 'hurt_light'); player.vx = re.facing * (re.state === 'heavy' ? 230 : 120); shake = Math.max(shake, re.state === 'heavy' ? 8 : 4); }
          }
        }
      }
      if (a && re.stateTime >= a.dur && re.onGround) { re.state = 'idle'; re.stateTime = 0; re.hitApplied = false; }
    } else if (re.onGround && player.state !== 'death' && ddy < 160 && adx < 680) {
      re.facing = ddx >= 0 ? 1 : -1;
      re.aiTimer -= sdt;
      if (re.vineTimer > 0) {
        re.vx = 0; re.state = 'idle';
      } else {
        const spd = re.chillTimer > 0 ? 60 : 120;
        const nextX = re.x + re.facing * spd * sdt;
        const atEdge = (re.facing < 0 && nextX <= re.minX) || (re.facing > 0 && nextX >= re.maxX);
        if (adx > 135 && !atEdge) {
          re.state = 'walk';
          re.vx = re.facing * spd;
          re.gaitPhase = (re.gaitPhase + (spd * sdt) / 121.43) % 1;
        } else if (adx <= 135 && re.aiTimer <= 0) {
          re.vx = 0;
          const useHeavy = Math.random() < 0.36;
          startAction(re, useHeavy ? 'heavy' : 'light1');
          AUDIO.playAttack(useHeavy ? 'heavy' : 'light1');
          re.aiTimer = 1.65 + Math.random() * 0.9;
        } else {
          re.vx *= Math.pow(0.002, sdt);
          re.state = 'idle';
        }
      }
    } else {
      re.vx *= Math.pow(0.002, sdt);
      re.state = 'idle';
    }
    re.x = clamp(re.x + re.vx * sdt, re.minX, re.maxX);
    if (!re.onGround || re.vy < 0) {
      re.onGround = false; re.vy += 1380 * sdt; re.y += re.vy * sdt;
      if (re.y >= reFloor) { re.y = reFloor; re.vy = 0; re.onGround = true; }
    } else {
      re.y = reFloor;
    }
  });
}

// Gravewarden
function updateBoss(sdt) {
  // Gravewarden Sentinel Boss AI (with knockback physics & weighty poise)
  const bossWrap = document.getElementById('bossBarWrap');
  const inSanctum = player.x > CAVE_LEN + CAUSEWAY + 9150 && player.x < CAVE_LEN + CAUSEWAY + 10320 && player.y < 1180;
  if (dungeonBoss && inSanctum) {
    dungeonBoss.stateTime += sdt;
    const bFloor = typeof dungeonBoss.baseY === 'number' ? dungeonBoss.baseY : groundY;
    if (dungeonBoss.hp <= 0) {
      if (dungeonBoss.state !== 'death') startAction(dungeonBoss, 'death');
      dungeonBoss.vx *= Math.pow(0.002, sdt);
      dungeonBoss.x = clamp(dungeonBoss.x + dungeonBoss.vx * sdt, dungeonBoss.minX, dungeonBoss.maxX);
      bossWrap.classList.remove('show');
    } else {
      bossWrap.classList.add('show');
      document.getElementById('bossNameLabel').textContent = dungeonBoss.name;
      document.getElementById('bossBarFill').style.width = `${clamp((dungeonBoss.hp / dungeonBoss.maxHp) * 100, 0, 100)}%`;
      const bdx = player.x - dungeonBoss.x, badx = Math.abs(bdx);
      if (dungeonBoss.telegraphTimer > 0) {
        dungeonBoss.vx *= Math.pow(0.002, sdt);
        dungeonBoss.telegraphTimer -= sdt;
        dungeonBoss.state = 'hurt_heavy';
        if (dungeonBoss.telegraphTimer <= 0) { startAction(dungeonBoss, 'heavy'); AUDIO.playAttack('heavy'); shake = Math.max(shake, 14); }
      } else if (['heavy', 'light1', 'hurt_light', 'hurt_heavy'].includes(dungeonBoss.state)) {
        dungeonBoss.vx *= Math.pow(dungeonBoss.onGround ? 0.002 : 0.35, sdt);
        const a = ANIMS[dungeonBoss.state]; let bite = null;
        if ((dungeonBoss.state === 'heavy' || dungeonBoss.state === 'light1') && !dungeonBoss.hitApplied && (bite = meleeContact(dungeonBoss, player)) && dungeonBoss.stateTime <= a.dur * (a.contact + 0.24) && player.state !== 'death' && player.invuln <= 0) {
          dungeonBoss.hitApplied = true;
          const dmg = dungeonBoss.state === 'heavy' ? 42 : 22;
          if (player.state === 'block' && player.facing !== dungeonBoss.facing) { player.stamina = Math.max(0, player.stamina - 28); player.vx = dungeonBoss.facing * 170; AUDIO.playAttack('block'); bladeClash(dungeonBoss, player, true); }
          else {
            player.hp = Math.max(0, player.hp - dmg);
            AUDIO.playHit('heavy');
            bladeBite(dungeonBoss, player, bite, true);
            if (player.hp <= 0) killPlayer();
            else { startAction(player, 'hurt_heavy'); player.vx = dungeonBoss.facing * (dungeonBoss.state === 'heavy' ? 290 : 165); shake = Math.max(shake, 11); }
          }
        }
        if (a && dungeonBoss.stateTime >= a.dur && dungeonBoss.onGround) { dungeonBoss.state = 'idle'; dungeonBoss.stateTime = 0; dungeonBoss.hitApplied = false; }
      } else if (dungeonBoss.onGround && player.state !== 'death') {
        dungeonBoss.facing = bdx >= 0 ? 1 : -1;
        dungeonBoss.aiTimer -= sdt;
        if (badx > 180) {
          dungeonBoss.state = 'walk';
          dungeonBoss.vx = dungeonBoss.facing * 145;
          dungeonBoss.gaitPhase = (dungeonBoss.gaitPhase + (145 * sdt) / 121.43) % 1;
        } else if (dungeonBoss.aiTimer <= 0) { dungeonBoss.vx = 0; dungeonBoss.telegraphTimer = 0.65; dungeonBoss.aiTimer = 2.1; }
        else { dungeonBoss.vx *= Math.pow(0.002, sdt); dungeonBoss.state = 'idle'; }
      }
      dungeonBoss.x = clamp(dungeonBoss.x + dungeonBoss.vx * sdt, dungeonBoss.minX, dungeonBoss.maxX);
      if (!dungeonBoss.onGround || dungeonBoss.vy < 0) {
        dungeonBoss.onGround = false; dungeonBoss.vy += 1380 * sdt; dungeonBoss.y += dungeonBoss.vy * sdt;
        if (dungeonBoss.y >= bFloor) { dungeonBoss.y = bFloor; dungeonBoss.vy = 0; dungeonBoss.onGround = true; }
      } else {
        dungeonBoss.y = bFloor;
      }
    }
  } else {
    bossWrap.classList.remove('show');
  }
}

// Everything behind the player
function renderStoryWorld(now, maxCam, maxCamY, simDt) {
  const world = UNIFIED_WORLD;
  ctx.fillStyle = '#05060a'; ctx.fillRect(0, 0, viewW, VIRTUAL_H);
  // Far parallax painting (background/2-0.jpeg) with muted atmospheric contrast
  if (arenaLayers.caveBgReady && arenaLayers.caveBg) {
    const bgScale = Math.max((viewW * 1.25) / arenaLayers.caveBg.width, (VIRTUAL_H * 1.15) / arenaLayers.caveBg.height);
    const bw = arenaLayers.caveBg.width * bgScale;
    const bh = arenaLayers.caveBg.height * bgScale;
    const px = maxCam > 0 ? -clamp((cameraX - CAVE_LEN) / Math.max(1, maxCam - CAVE_LEN), 0, 1) * Math.max(0, bw - viewW) : -(bw - viewW) * 0.5;
    const py = maxCamY > 0 ? -(cameraY / maxCamY) * Math.max(0, bh - VIRTUAL_H) : -(bh - VIRTUAL_H) * 0.5;
    ctx.drawImage(arenaLayers.caveBg, px, py, bw, bh);
    if (cameraX + viewW > CAVE_LEN - 700) drawPaintedFalls(arenaLayers.caveBg, px, py, bgScale, now);
    // Dark atmospheric haze so background recedes and playable floor/characters pop (Hollow Knight / hand-drawn Soulslike look)
    ctx.fillStyle = 'rgba(6, 9, 16, 0.48)';
    ctx.fillRect(0, 0, viewW, VIRTUAL_H);
  }

  ctx.save(); ctx.translate(-cameraX, -cameraY);

  // PASS A: Animated Waterfall + Drifting Chasm Fog (behind arches & bridges)
  drawAnimatedWaterfallAndMist(now);
  const fogT = now * 0.00035;
  (world.fogBands || []).forEach((fb, idx) => {
    if (fb.x + fb.w < cameraX - 200 || fb.x > cameraX + viewW + 200) return;
    const drift = Math.sin(fogT + idx * 1.7) * 55;
    const fg = ctx.createRadialGradient(
      fb.x + fb.w * 0.5 + drift, fb.y + fb.h * 0.5, fb.w * 0.08,
      fb.x + fb.w * 0.5 + drift, fb.y + fb.h * 0.5, Math.max(fb.w, fb.h) * 0.58
    );
    fg.addColorStop(0, fb.color);
    fg.addColorStop(1, 'rgba(5, 6, 10, 0)');
    ctx.fillStyle = fg;
    { const cx = fb.x + fb.w * 0.5 + drift, cy = fb.y + fb.h * 0.5, R0 = Math.max(fb.w, fb.h) * 0.58; ctx.save(); ctx.translate(0, cy); ctx.scale(1, Math.min(1, (fb.h * 0.62) / R0)); ctx.translate(0, -cy); ctx.beginPath(); ctx.arc(cx, cy, R0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); } // soft all round, no straight edge
  });

  // PASS B: Background Arches, Pillars, Braziers & Grounded Boulders (strict native aspect ratio!)
  if (arenaLayers.caveReady) {
    (world.props || []).filter(p => p.layer === 'far' || p.layer === 'bg').forEach(p => {
      if (p.x < cameraX - 520 || p.x > cameraX + viewW + 520) return;
      drawDressed(p);
    });
  }

  // PASS C: Solid Fade-to-Black Underground Mass + Natural Tapered Rock Cliff Edges
  // (Mixes boulder_cluster + base_rubble_mound + debris_boulders + under_bridge_arch — NEVER straight down!)
  if (arenaLayers.caveReady) {
    (world.platforms || []).forEach(pl => {
if (!pl.solid || !pl.fillH || pl.style === 'tunnel') return;
      if (pl.x + pl.w < cameraX - 360 || pl.x > cameraX + viewW + 360) return;

      const coreX = pl.x;
      const coreW = pl.w;
      const coreY = pl.y + 18;

      // 1) Pure black underground mass with horizontal fade-to-transparent near cliff edges
      //    (ONLY the black fades near the edge — the floor & cliff end caps stay 100% crisp!)
      const fadeW = 145;
      const solidStart = pl.edgeL ? (coreX + fadeW) : coreX;
      const solidEnd   = pl.edgeR ? (coreX + coreW - fadeW) : (coreX + coreW);
      if (solidEnd > solidStart) {
        ctx.fillStyle = '#05060a';
        ctx.fillRect(solidStart, coreY, solidEnd - solidStart, pl.fillH + 220);
      }
      if (pl.edgeL) {
        const egL = ctx.createLinearGradient(coreX, 0, coreX + fadeW, 0);
        egL.addColorStop(0.0, 'rgba(5, 6, 10, 0.0)');
        egL.addColorStop(0.45, 'rgba(5, 6, 10, 0.55)');
        egL.addColorStop(1.0, 'rgba(5, 6, 10, 1.0)');
        ctx.fillStyle = egL;
        ctx.fillRect(coreX, coreY, fadeW, pl.fillH + 220);
      }
      if (pl.edgeR) {
        const egR = ctx.createLinearGradient(coreX + coreW - fadeW, 0, coreX + coreW, 0);
        egR.addColorStop(0.0, 'rgba(5, 6, 10, 1.0)');
        egR.addColorStop(0.55, 'rgba(5, 6, 10, 0.55)');
        egR.addColorStop(1.0, 'rgba(5, 6, 10, 0.0)');
        ctx.fillStyle = egR;
        ctx.fillRect(coreX + coreW - fadeW, coreY, fadeW, pl.fillH + 220);
      }
    });
  }

  // PASS E: Solid black underground fill beneath slopes (always behind flat floors & feathered slopes)
  (world.slopes || []).forEach(sl => {
    if (sl.style === 'tunnel') return;
    const sx = Math.min(sl.x1, sl.x2);
    const sw = Math.abs(sl.x2 - sl.x1);
    if (sx + sw < cameraX - 320 || sx > cameraX + viewW + 320) return;
    const bottomY = world.height + 200;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(sl.x1 - 30, sl.y1 + 14);
    ctx.lineTo(sl.x2 + 30, sl.y2 + 14);
    ctx.lineTo(sl.x2 + 30, bottomY);
    ctx.lineTo(sl.x1 - 30, bottomY);
    ctx.closePath();
    ctx.fillStyle = '#05060a';
    ctx.fill();
    ctx.restore();
  });

  drawTunnel();
  drawCaveIn(now);

  // PASS F: Walkable Rock Floors (feathered slope joints + tapered end caps) & Jumping Platforms
  (world.platforms || []).forEach((pl, pIdx) => {
    if (pl.x + pl.w < cameraX - 360 || pl.x > cameraX + viewW + 360) return;
    if (!arenaLayers.caveReady) { ctx.fillStyle = '#33303a'; ctx.fillRect(pl.x, pl.y, pl.w, 22); return; }

    if (pl.style === 'tunnel') return; // painted by drawTunnel
    if (pl.solid) {
      const isVine = pl.style === 'vine_slab';
      const isFlag = pl.style === 'flagstone_slab';
      const mainRim = isFlag
        ? (caveParts.floor_flagstone_slab || caveParts.under_bridge_arch)
        : (caveParts.floor_vine_slab || caveParts.under_bridge_arch);

      const capLImg = pl.edgeL
        ? (isFlag ? caveParts.cap_flagstone_r : caveParts.cap_vine_l)
        : null;
      const capLFlip = Boolean(pl.edgeL && isFlag);
      const capRImg = pl.edgeR
        ? (isFlag ? caveParts.cap_flagstone_r : caveParts.cap_vine_r)
        : null;

      const topOff = isVine ? 32 : 28;
      const capYOff = isVine ? (topOff - 8) : topOff;
      const capW = 290; // same scale as the floor stones
      const runStart = capLImg ? (pl.x + Math.round(capW * 0.52)) : (pl.x - 24);
      const runEnd   = capRImg ? (pl.x + pl.w - Math.round(capW * 0.52)) : (pl.x + pl.w + 24);

      // 2) Feathered flat floor strip (no hard vertical clip lines where it meets slopes!)
      if (mainRim && runEnd > runStart) {
        const cachedFlat = getFeatheredFlatFloorCanvas(pl, pIdx, mainRim, topOff, runStart, runEnd, isFlag);
        if (cachedFlat) ctx.drawImage(cachedFlat.canvas, cachedFlat.x, cachedFlat.y);
      }

      // 3) Smooth black fade under the middle floor run (stops before cliff end caps so caps stay 100% crisp!)
      const fadeL = capLImg ? (pl.x + capW * 0.65) : (pl.x - 16);
      const fadeR = capRImg ? (pl.x + pl.w - capW * 0.65) : (pl.x + pl.w + 16);
      if (fadeR > fadeL) {
        const fg = ctx.createLinearGradient(0, pl.y + 42, 0, pl.y + 145);
        fg.addColorStop(0.0, 'rgba(5, 6, 10, 0.0)');
        fg.addColorStop(0.58, 'rgba(5, 6, 10, 0.78)');
        fg.addColorStop(1.0, 'rgba(5, 6, 10, 1.0)');
        ctx.fillStyle = fg;
        ctx.fillRect(fadeL, pl.y + 42, fadeR - fadeL, 125);
      }

      // 4) Crisp tapered cliff end caps (native aspect ratio, flush top alignment)
      if (capLImg) {
        const capH = Math.round(capW * (capLImg.height / Math.max(1, capLImg.width)));
        drawCaveSprite(softCap(isFlag ? 'cap_flagstone_r' : 'cap_vine_l', capLFlip), pl.x - 18, pl.y - capYOff, capW, capH, capLFlip, false, 1);
      }
      if (capRImg) {
        const capH = Math.round(capW * (capRImg.height / Math.max(1, capRImg.width)));
        drawCaveSprite(softCap(isFlag ? 'cap_flagstone_r' : 'cap_vine_r', true), pl.x + pl.w - capW + 18, pl.y - capYOff, capW, capH, false, false, 1);
      }
    } else if (pl.style === 'grey_ledge' && caveParts.ledge_grey_float) {
      const gImg = caveParts.ledge_grey_float;
      const dw = pl.w + 22;
      const dh = Math.round(dw * (gImg.height / Math.max(1, gImg.width)));
      ctx.drawImage(gImg, pl.x - 11, pl.y - Math.round(dh * 0.34), dw, dh);
    } else if (pl.style === 'crystal_ledge' && caveParts.cap_under_crystal) {
      const lImg = caveParts.cap_under_crystal;
      const dw = pl.w + 24;
      const dh = Math.round(dw * (lImg.height / Math.max(1, lImg.width)));
      ctx.drawImage(lImg, pl.x - 12, pl.y - Math.round(dh * 0.14), dw, dh);
    } else if (pl.style === 'stalact_ledge' && (caveParts.cap_under_stalact || caveParts.cap_under_crystal)) {
      const lImg = caveParts.cap_under_stalact || caveParts.cap_under_crystal;
      const dw = pl.w + 24;
      const dh = Math.round(dw * (lImg.height / Math.max(1, lImg.width)));
      ctx.drawImage(lImg, pl.x - 12, pl.y - Math.round(dh * 0.14), dw, dh);
    } else if (caveParts.floating_ledge) {
      const fl = caveParts.floating_ledge;
      const dw = pl.w + 20;
      const dh = Math.round(dw * (fl.height / Math.max(1, fl.width)));
      ctx.drawImage(fl, pl.x - 10, pl.y - Math.round(dh * 0.27), dw, dh);
    }
  });

  // PASS F2: Feathered Slopes + Subtle Joint Mist (blends seamlessly into flat floors with ZERO hard vertical lines!)
  if (arenaLayers.caveReady) {
    (world.slopes || []).forEach((sl, sIdx) => {
      if (sl.style === 'tunnel') return;
      const sx = Math.min(sl.x1, sl.x2);
      const sw = Math.abs(sl.x2 - sl.x1);
      if (sx + sw < cameraX - 320 || sx > cameraX + viewW + 320) return;
      const cachedSlope = getFeatheredSlopeCanvas(sl, sIdx);
      if (cachedSlope) ctx.drawImage(cachedSlope.canvas, cachedSlope.ox, cachedSlope.oy);
      // Soft atmospheric mist wisps hugging both slope joints
      [[sl.x1, sl.y1], [sl.x2, sl.y2]].forEach(([jx, jy]) => {
        const jg = ctx.createRadialGradient(jx, jy + 18, 6, jx, jy + 18, 72);
        jg.addColorStop(0.0, 'rgba(135, 175, 205, 0.14)');
        jg.addColorStop(0.55, 'rgba(18, 24, 34, 0.12)');
        jg.addColorStop(1.0, 'rgba(5, 6, 10, 0)');
        ctx.fillStyle = jg;
        ctx.beginPath();
        ctx.arc(jx, jy + 18, 72, 0, Math.PI * 2);
        ctx.fill();
      });
    });
  }

  // PASS G: Continuous Organic Cave Ceiling Overhang (using under_bridge_arch + stalactites fading to black!)
  if (arenaLayers.caveReady) {
    const archImg = caveParts.under_bridge_arch;
    if (archImg) {
      const segW = 420;
      const segH = Math.round(segW * (archImg.height / Math.max(1, archImg.width)));
      let ci = 0;
      for (let cx = CAVE_LEN + 130; cx < world.width + 60; cx += segW - 55, ci++) {
        if (cx + segW < cameraX - 240 || cx > cameraX + viewW + 240) continue;
        drawCaveSprite(archImg, cx, -18, segW, segH, (ci % 2) === 1, false, 1);
      }
      // Small crisp black fade along the very top of the ceiling
      const ceilGrad = ctx.createLinearGradient(0, 0, 0, 118);
      ceilGrad.addColorStop(0.0, 'rgba(5, 6, 10, 1.0)');
      ceilGrad.addColorStop(0.38, 'rgba(5, 6, 10, 0.82)');
      ceilGrad.addColorStop(0.75, 'rgba(5, 6, 10, 0.32)');
      ceilGrad.addColorStop(1.0, 'rgba(5, 6, 10, 0)');
      ctx.fillStyle = ceilGrad;
      if (cameraX + viewW > CAVE_LEN) ctx.fillRect(Math.max(cameraX - 40, CAVE_LEN + 130), 0, viewW + 80, 118);
      // Subtle drifting mist/fog along the cave ceiling
      const cFogSec = now * 0.001;
      for (let ci2 = 0; ci2 < 12; ci2++) {
        const cCycle = (cFogSec * (0.09 + (ci2 % 4) * 0.02) + ci2 * 0.41) % 1;
        const cfx = cameraX + ((ci2 * 230 + cFogSec * 22) % (viewW + 320)) - 160;
        const cfy = 42 + cCycle * 95;
        const cfr = 95 + (ci2 % 3) * 34;
        const cfa = cfx > CAVE_LEN + 400 ? Math.sin(cCycle * Math.PI) * 0.10 : 0;
        const cfg = ctx.createRadialGradient(cfx, cfy, cfr * 0.1, cfx, cfy, cfr);
        cfg.addColorStop(0.0, `rgba(155, 195, 225, ${cfa.toFixed(3)})`);
        cfg.addColorStop(1.0, 'rgba(90, 130, 165, 0)');
        ctx.fillStyle = cfg;
        ctx.beginPath();
        ctx.arc(cfx, cfy, cfr, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    (world.ceilingStalactites || []).forEach(st => {
      if (st.x < cameraX - 480 || st.x > cameraX + viewW + 480) return;
      drawCaveProp(st, 0.94);
    });
  }

  // PASS H: Bonfire Shrines (multiple checkpoints across the interconnected world)
  (world.bonfires || []).forEach(bf => {
    if (bf.x < cameraX - 240 || bf.x > cameraX + viewW + 240) return;
    if (arenaLayers.caveReady && caveParts.bonfire_shrine) {
      const bfImg = caveParts.bonfire_shrine;
      const bfH = bf.h || 186;
      const bfW = Math.round(bfH * (bfImg.width / Math.max(1, bfImg.height)));
      ctx.drawImage(bfImg, bf.x - bfW * 0.5, bf.y - bfH + 16, bfW, bfH);
    }
    const glowR = 64 + Math.sin(now * 0.012) * 8;
    const g = ctx.createRadialGradient(bf.x, bf.y - 64, 4, bf.x, bf.y - 64, glowR);
    g.addColorStop(0, 'rgba(255, 200, 95, 0.78)'); g.addColorStop(1, 'rgba(255, 110, 20, 0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bf.x, bf.y - 64, glowR, 0, Math.PI * 2); ctx.fill();
  });

  // PASS I: Glowing Loot Pickups
  (world.loot || []).forEach(it => {
    if (collectedLootIds.has(it.id)) return;
    if (it.x < cameraX - 160 || it.x > cameraX + viewW + 160) return;
    const pulse = 16 + Math.sin(now * 0.008) * 4;
    const lg = ctx.createRadialGradient(it.x, it.y - 28, 2, it.x, it.y - 28, pulse * 1.8);
    lg.addColorStop(0, '#fff3bf'); lg.addColorStop(0.5, 'rgba(255, 209, 102, 0.75)'); lg.addColorStop(1, 'rgba(255, 209, 102, 0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(it.x, it.y - 28, pulse * 1.8, 0, Math.PI * 2); ctx.fill();
  });

  // PASS J: Room Undead Skull Enemies (culled to visible viewport, full death collapse!)
  roomEnemies.forEach(re => {
    if (re.x < cameraX - 260 || re.x > cameraX + viewW + 260) return;
    const rPose = animateCharacter(re, simDt);
    renderCharacter(re, rPose, debugMode, re.y, false);
    if (re.hp > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(re.x - 32, re.y - 176, 64, 6);
      ctx.fillStyle = '#b52828'; ctx.fillRect(re.x - 31, re.y - 175, 62 * (re.hp / re.maxHp), 4);
    }
  });

  renderNpcs(simDt);

  // PASS K: Final Boss (Gravewarden Sentinel)
  if (dungeonBoss && dungeonBoss.x > cameraX - 360 && dungeonBoss.x < cameraX + viewW + 360) {
    const bPose = animateCharacter(dungeonBoss, simDt);
    ctx.save(); ctx.translate(dungeonBoss.x, dungeonBoss.y); ctx.scale(1.35, 1.35); ctx.translate(-dungeonBoss.x, -dungeonBoss.y);
    if (dungeonBoss.hp > 0 && dungeonBoss.telegraphTimer > 0) {
      ctx.strokeStyle = '#ff4d4d'; ctx.lineWidth = 4; ctx.strokeRect(dungeonBoss.x - 52, dungeonBoss.y - 190, 104, 190);
    }
    renderCharacter(dungeonBoss, bPose, debugMode, dungeonBoss.y, false);
    ctx.restore();
  }
  ctx.restore();
}

// Where the player's shadow falls
function storyFloorBelowPlayer() {
  let bestY = null;
  const sY = getSlopeYAt(UNIFIED_WORLD, player.x);
  if (sY !== null && sY >= player.y - 10) bestY = sY;
  (UNIFIED_WORLD.platforms || []).forEach(pl => {
    if (player.x >= pl.x - 16 && player.x <= pl.x + pl.w + 16 && pl.y >= player.y - 10) {
      if (bestY === null || pl.y < bestY) bestY = pl.y;
    }
  });
  return bestY !== null ? bestY : (player.y + 420);
}

// Foreground rocks, steam and vignette
function renderStoryForeground(now) {
  const world = UNIFIED_WORLD;
  (world.props || []).filter(p => p.layer === 'fg').forEach(p => {
    if (p.x < cameraX - 360 || p.x > cameraX + viewW + 360) return;
    drawCaveProp(p, 0.96);
  });
  // Procedural rising steam / ground fog drifting up from the bottom of the cavern (no sprite needed!)
  ctx.save();
  ctx.translate(cameraX, cameraY);
  const steamSec = now * 0.001;
  const openAir = smoothstep((cameraX + viewW * 0.5 - CAVE_LEN + 100) / 700);
  for (let i = 0; i < 14 && openAir > 0.01; i++) {
    const cycle = (steamSec * (0.045 + (i % 5) * 0.008) + i * 0.37) % 1, fw = 760 + (i % 4) * 190;
    const sx = ((i * 233 - cameraX * 0.45 + steamSec * (8 + i % 3 * 5)) % (viewW + fw) + (viewW + fw)) % (viewW + fw) - fw;
    ctx.globalAlpha = Math.sin(cycle * Math.PI) * 0.62 * openAir; ctx.drawImage(fogSprite(i), sx, VIRTUAL_H - 90 - cycle * 250, fw, fw * 0.36);
  }
  ctx.globalAlpha = 1;
  // Subtle continuous bottom mist band
  const botFog = ctx.createLinearGradient(0, VIRTUAL_H - 180, 0, VIRTUAL_H);
  botFog.addColorStop(0.0, 'rgba(130, 175, 205, 0)');
  botFog.addColorStop(1.0, 'rgba(130, 175, 205, 0.14)');
  ctx.fillStyle = botFog;
  ctx.fillRect(0, VIRTUAL_H - 180, viewW, 180);
  // Soft dark cavern vignette around viewport edges
  const vig = ctx.createRadialGradient(viewW * 0.5, VIRTUAL_H * 0.48, VIRTUAL_H * 0.34, viewW * 0.5, VIRTUAL_H * 0.5, viewW * 0.68);
  vig.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(4, 5, 10, 0.46)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, viewW, VIRTUAL_H);
  ctx.restore();
}
