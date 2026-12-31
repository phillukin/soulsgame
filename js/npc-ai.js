'use strict';

// =========================================================================
// NPC-AI: NPC entities, idle/patrol, talk prompts, and story flags (quest state).
// The camp's people stand in the hub with one placeholder line each. Add more to NPC_DEFS; what they say is in data/dialogue.json.
//
//   {
//     id: 'hermit', name: 'The Hermit',
//     region: 'undead_caves',             // optional, the caves if left out
//     x: 8900, y: 820,                    // position in that region; feet snap to the nearest ground
//     patrol: { minX: 8840, maxX: 8980, speed: 60, pause: 2.5 },   // optional, stands still without it
//     talkRange: 110,                     // optional
//     if: { met_hermit: false },          // optional: only present while these flags match
//     talk: [                             // first entry whose `if` matches is used
//       { if: { met_hermit: true }, dialogue: 'hermit_again' },
//       { cutscene: 'hermit_intro' }      // `dialogue` or `cutscene`, by id
//     ],
//     onInteract: npc => {},              // optional hook, runs just before the talk entry
//     gear: { head: 'elder_beard', chest: 3 }   // optional, same fields as player.gear
//   }
// =========================================================================
const NPC_DEFS = [
  { id: 'camp_merchant', name: 'Osric the Merchant', region: 'hub', x: 12480, y: 2290, talk: [{ dialogue: 'camp_merchant' }], gear: { head: 'beard_rugged', chest: 8, arms: 8, legs: 8 } },
  { id: 'camp_elder', name: 'Old Maren', region: 'hub', x: 11440, y: 2290, facing: 1, talk: [{ if: { learned_cinder: true }, dialogue: 'camp_elder' }, { dialogue: 'elder_teaches' }], gear: { head: 'elder_alt', chest: 10, arms: 10, legs: 10 } },
  { id: 'camp_ranger', name: 'Wren', region: 'hub', x: 12130, y: 2290, patrol: { minX: 12030, maxX: 12300, speed: 55, pause: 4 }, talk: [{ dialogue: 'camp_ranger' }], gear: { head: 'woman_braid', chest: 7, arms: 7, legs: 7, sword: 4 } },
  { id: 'camp_guard', name: 'Sergeant Hale', region: 'hub', x: 10080, y: 2290, facing: -1, talk: [{ dialogue: 'camp_guard' }], gear: { head: 'merc_crop', chest: 12, arms: 12, legs: 12, sword: 1 } }
];
// NPCs and cutscene triggers belong to one region
const inRegion = (def, r = activeRegion) => (def.region || START_REGION.id) === r.id;

const NPC_GEAR = { head: 'elder_beard', helmet: null, chest: 1, arms: 1, legs: 1, sword: 0, shield: 'none', weight: 'light' };

// ---- Story flags: saved with the slot as `flags`. A flag that was never set counts as false. ----
let storyFlags = {};
const getFlag = name => (Object.prototype.hasOwnProperty.call(storyFlags, name) ? storyFlags[name] : false);
const flagsMatch = cond => !cond || Object.keys(cond).every(k => getFlag(k) === cond[k]);
function setFlags(changes) {
  if (!changes) return;
  storyFlags = { ...storyFlags, ...changes };
  saveCurrentProgress();
}
// Called whenever a save is loaded, a new game starts, or the sandbox is entered
function restoreFlags(saved) { storyFlags = saved && typeof saved === 'object' && !Array.isArray(saved) ? { ...saved } : {}; }

// ---- Entities ----
let npcs = null; // built on first use, once the world exists
function buildNpc(def) {
  const g = groundUnder(def.x, def.y - 40), y = g ? g.y : def.y;
  return {
    def, id: def.id, name: def.name || def.id, x: def.x, y, baseY: y, vx: 0, vy: 0, facing: def.facing || -1, onGround: true,
    hp: 1, maxHp: 1, state: 'idle', stateTime: 0, gaitPhase: 0, vineTimer: 0, chillTimer: 0, exploded: false,
    patrolDir: 1, pauseTimer: 1, walkTo: null,
    buffs: { redLightning: 0, fire: 0, invisible: 0 }, gear: { ...NPC_GEAR, ...def.gear }
  };
}
const allNpcs = () => npcs || (npcs = NPC_DEFS.filter(d => inRegion(d)).map(buildNpc));
const presentNpcs = () => allNpcs().filter(n => flagsMatch(n.def.if));
const findNpc = id => allNpcs().find(n => n.id === id) || null;
function resetNpcs() { npcs = null; }

// Runs during gameplay, dialogue and cutscenes; patrols only advance during gameplay
function updateNpcs(dt) {
  presentNpcs().forEach(n => {
    n.stateTime += dt;
    let dir = 0, speed = 0;
    if (n.walkTo !== null) { // sent somewhere by a cutscene
      const d = n.walkTo.x - n.x; speed = n.walkTo.speed;
      if (Math.abs(d) <= speed * dt) { n.x = n.walkTo.x; n.walkTo = null; } else dir = Math.sign(d);
    } else if (gameFlowMode === 'gameplay') {
      const p = n.def.patrol, close = Math.abs(player.x - n.x) < (n.def.talkRange || 110) && Math.abs(player.y - n.y) < 120;
      if (close) n.facing = player.x >= n.x ? 1 : -1; // stops and turns to you
      else if (p) {
        if (n.pauseTimer > 0) n.pauseTimer -= dt;
        else {
          speed = p.speed || 60; dir = n.patrolDir;
          if ((dir > 0 && n.x >= p.maxX) || (dir < 0 && n.x <= p.minX)) { n.patrolDir = -dir; n.pauseTimer = p.pause ?? 2; dir = 0; }
        }
      }
    }
    if (dir) {
      n.facing = dir; n.vx = dir * speed; n.x += n.vx * dt; n.state = 'walk';
      n.gaitPhase = (n.gaitPhase + (speed * dt) / 121.43) % 1;
    } else { n.vx = 0; if (n.state !== 'idle') { n.state = 'idle'; n.stateTime = 0; } }
    n.y = mobFloor(n);
  });
}

function renderNpcs(dt) {
  presentNpcs().forEach(n => {
    if (n.x < cameraX - 260 || n.x > cameraX + viewW + 260) return;
    renderCharacter(n, animateCharacter(n, dt), debugMode, n.y, false);
  });
}

// ---- Prompts & interaction ----
const talkEntry = n => (n.def.talk || []).find(t => flagsMatch(t.if)) || null;
function nearestTalkableNpc() {
  let best = null, bd = Infinity;
  presentNpcs().forEach(n => {
    const d = Math.hypot(player.x - n.x, player.y - n.y);
    if (d < (n.def.talkRange || 110) && d < bd && (talkEntry(n) || n.def.onInteract)) { best = n; bd = d; }
  });
  return best;
}
function interactWithNpc(n) {
  n.facing = player.x >= n.x ? 1 : -1; player.facing = -n.facing;
  if (typeof n.def.onInteract === 'function') n.def.onInteract(n);
  const t = talkEntry(n); if (!t) return;
  if (t.cutscene) startCutscene(t.cutscene); else if (t.dialogue) startDialogue(t.dialogue);
}
