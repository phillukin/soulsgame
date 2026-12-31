'use strict';

// =========================================================================
// CUTSCENE: loads data/dialogue.json, plays dialogue trees and cutscene timelines.
// data/dialogue.json is empty for now. Its format:
//
//   "speakers":  { "hermit": { "name": "The Hermit", "color": "#e8cfa6" } }
//
//   "dialogues": { "hermit_again": { "start": "a", "nodes": {
//       "a": { "speaker": "hermit", "text": "Back so soon?", "next": "b" },
//       "b": { "speaker": "hermit", "text": "Will you help?", "choices": [
//              { "text": "Yes", "set": { "helping_hermit": true }, "next": "c" },
//              { "text": "No" } ] },                      <- no "next" ends the conversation
//       "c": { "speaker": "hermit", "text": "Good.", "set": { "met_hermit": true } } } } }
//       A choice may also carry "if": { "flag": true } to hide it until the flag matches.
//
//   "cutscenes": { "hermit_intro": {
//       "once": true, "skippable": true,
//       "trigger": { "x0": 8800, "x1": 9000 },            <- optional: starts by itself when the player walks in
//       "if": { "met_hermit": false },                    <- optional
//       "steps": [
//         { "type": "camera", "x": 8900, "y": 820, "zoom": 1.2, "t": 1.5 },   <- "wait": false plays alongside the next step
//         { "type": "move", "actor": "player", "x": 8850 },                   <- "player" or an NPC id
//         { "type": "face", "actor": "hermit", "dir": -1 },
//         { "type": "say", "speaker": "hermit", "text": "..." },              <- add "auto": 2 to advance by itself after 2s
//         { "type": "dialogue", "id": "hermit_again" },
//         { "type": "wait", "t": 0.5 }, { "type": "sound", "kind": "heal" }, { "type": "toast", "text": "..." },
//         { "type": "set", "flags": { "met_hermit": true } } ] } }
//
// Skipping a cutscene still applies its remaining "set", "move" and "face" steps, so the world ends up the same.
// =========================================================================

// Used when the JSON cannot be read. Browsers block fetch() for a page opened straight from disk,
// so paste entries here too if you need them while testing without a server.
const DIALOGUE_FALLBACK = { version: 1, speakers: {}, dialogues: {}, cutscenes: {} };
let dialogueData = DIALOGUE_FALLBACK;

async function loadDialogueData() {
  if (location.protocol === 'file:') return;
  try {
    const res = await fetch('data/dialogue.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const d = await res.json(), section = k => (d && d[k] && typeof d[k] === 'object' && !Array.isArray(d[k]) ? d[k] : DIALOGUE_FALLBACK[k]);
    dialogueData = { version: (d && d.version) || 1, speakers: section('speakers'), dialogues: section('dialogues'), cutscenes: section('cutscenes') };
  } catch (err) {
    console.warn('data/dialogue.json not loaded, using the built-in fallback:', err.message);
  }
}

const letterboxEl = document.getElementById('cutsceneLetterbox');
const btnCutsceneSkip = document.getElementById('btnCutsceneSkip');
const dialogueBoxEl = document.getElementById('dialogueBox');
const dialogueSpeakerEl = document.getElementById('dialogueSpeaker');
const dialogueTextEl = document.getElementById('dialogueText');
const dialogueChoicesEl = document.getElementById('dialogueChoices');

const TEXT_SPEED = 46; // letters per second
let talk = null;  // line on screen: { nodes, node, text, shown, choices, pick, auto, onDone }
let scene = null; // cutscene running: { id, def, i, step, t, limit, cam, tween }

// Read by syncGameFlow() in main.js
const narrativeMode = () => (scene || gateWalk() ? 'cutscene' : talk ? 'dialogue' : null);

// ---- Dialogue playback ----
function startDialogue(id, onDone = null) {
  const d = dialogueData.dialogues[id], first = d && d.nodes && d.nodes[d.start];
  if (!first) { console.warn('Dialogue not found:', id); return false; }
  openLine(first, d.nodes, onDone); syncGameFlow(); return true;
}
function openLine(node, nodes, onDone) {
  AUDIO.playWorld('dialogue_next');
  if (node.set) setFlags(node.set);
  const who = dialogueData.speakers[node.speaker] || {};
  talk = { nodes, node, text: String(node.text || ''), shown: 0, choices: (node.choices || []).filter(c => flagsMatch(c.if)), pick: 0, auto: node.auto || 0, onDone };
  dialogueSpeakerEl.textContent = who.name || node.speaker || ''; dialogueSpeakerEl.style.color = who.color || '';
  dialogueTextEl.textContent = ''; dialogueChoicesEl.replaceChildren(); dialogueBoxEl.classList.remove('hidden', 'ready');
}
function revealLine() {
  talk.shown = talk.text.length; dialogueTextEl.textContent = talk.text; dialogueBoxEl.classList.add('ready');
  dialogueChoicesEl.replaceChildren(...talk.choices.map((c, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'dialogue-choice'; b.textContent = c.text;
    b.addEventListener('click', e => { e.stopPropagation(); chooseLine(i); }); return b;
  }));
  highlightChoice(0);
}
function highlightChoice(i) {
  const n = talk.choices.length; if (!n) return;
  talk.pick = (i + n) % n; [...dialogueChoicesEl.children].forEach((b, k) => b.classList.toggle('selected', k === talk.pick));
}
function chooseLine(i) { const c = talk && talk.choices[i]; if (!c) return; if (c.set) setFlags(c.set); followLine(c.next); }
function advanceLine() {
  if (!talk) return;
  if (talk.shown < talk.text.length) revealLine();
  else if (talk.choices.length) chooseLine(talk.pick);
  else followLine(talk.node.next);
}
function followLine(next) {
  const { nodes, onDone } = talk;
  if (next && nodes && nodes[next]) { openLine(nodes[next], nodes, onDone); return; }
  if (next) console.warn('Dialogue line not found:', next);
  closeLine(); if (onDone) onDone(); syncGameFlow();
}
function closeLine() { talk = null; dialogueBoxEl.classList.add('hidden'); dialogueChoicesEl.replaceChildren(); }

// ---- Cutscene playback ----
function startCutscene(id) {
  const def = dialogueData.cutscenes[id];
  if (!def || !Array.isArray(def.steps)) { console.warn('Cutscene not found:', id); return false; }
  if (scene || !flagsMatch(def.if) || (def.once && getFlag('seen_' + id))) return false;
  closeLine();
  scene = { id, def, i: -1, step: null, t: 0, limit: 0, drive: 0, cam: null, tween: null };
  letterboxEl.classList.remove('hidden'); btnCutsceneSkip.classList.toggle('hidden', def.skippable === false);
  document.body.classList.add('cutscene-active');
  syncGameFlow(); nextStep(); return true;
}
const num = (v, def) => (Number.isFinite(v) ? v : def);
const actorOf = id => (!id || id === 'player' ? player : findNpc(id));

function nextStep() {
  if (!scene) return;
  scene.i++; scene.t = 0; scene.drive = 0; const s = scene.step = scene.def.steps[scene.i];
  if (!s) { endCutscene(true); return; }
  if (s.type === 'camera') {
    const from = scene.cam || { x: cameraX + viewW * 0.5, y: cameraY + VIRTUAL_H * 0.68, zoom: camZoom };
    scene.cam = { ...from }; scene.tween = { from, to: { x: num(s.x, from.x), y: num(s.y, from.y), zoom: clamp(num(s.zoom, from.zoom), 0.5, 3) }, t: 0, dur: Math.max(0.01, num(s.t, 1)) };
  } else if (s.type === 'move') {
    const a = Number.isFinite(s.x) ? actorOf(s.actor) : null; if (a && a !== player) a.walkTo = { x: s.x, speed: s.speed || 110 };
    scene.limit = a ? 1.5 + Math.abs(s.x - a.x) / (a === player ? 234 : s.speed || 110) * 1.5 : 0; // a blocked path never hangs the scene
  } else if (s.type === 'say') openLine({ speaker: s.speaker, text: s.text, auto: s.auto }, null, nextStep);
  else if (s.type === 'dialogue') { if (!startDialogue(s.id, nextStep)) nextStep(); }
}
function applyInstant(s) {
  if (s.type === 'set') setFlags(s.flags);
  else if (s.type === 'face') { const a = actorOf(s.actor); if (a) a.facing = s.dir < 0 ? -1 : 1; }
}
function placeActor(s) {
  const a = actorOf(s.actor); if (!a || !Number.isFinite(s.x)) return; a.walkTo = null; a.x = s.x; const g = groundUnder(s.x, a.y - 200); if (g) { a.y = g.y; a.vy = 0; a.onGround = true; if (a !== player) a.baseY = g.y; }
}
// A mistake in the data ends the scene instead of locking the controls
function updateNarrative(dt) {
  try { stepNarrative(dt); } catch (err) { console.error('Scene stopped by an error:', err); cancelNarrative(); }
}
function stepNarrative(dt) {
  if (talk) {
    if (talk.shown < talk.text.length) { talk.shown = Math.min(talk.text.length, talk.shown + dt * TEXT_SPEED); dialogueTextEl.textContent = talk.text.slice(0, Math.floor(talk.shown)); if (talk.shown >= talk.text.length) revealLine(); }
    else if (talk.auto > 0 && !talk.choices.length && (talk.auto -= dt) <= 0) advanceLine();
  }
  if (!scene) return;
  if (scene.film) { const slow = hitstop > 0 ? 0.03 : 1; scene.film.update(dt * timeScale * slow); return; }
  if (scene.tween) {
    const w = scene.tween; w.t += dt; const q = smoothstep(w.t / w.dur);
    for (const k of ['x', 'y', 'zoom']) scene.cam[k] = lerp(w.from[k], w.to[k], q);
    if (w.t >= w.dur) scene.tween = null;
  }
  const s = scene.step; scene.t += dt;
  switch (s.type) {
    case 'say': case 'dialogue': return; // moves on when the text closes
    case 'wait': if (scene.t < (s.t || 0)) return; break;
    case 'camera': if (s.wait !== false && scene.tween) return; break;
    case 'move': {
      const a = actorOf(s.actor); if (!a) break;
      if (a !== player) { if (a.walkTo && scene.t < scene.limit) return; a.walkTo = null; break; }
      const d = s.x - player.x; if (Math.abs(d) > 8 && scene.t < scene.limit) { scene.drive = Math.sign(d); return; } player.vx = 0; break; // stop on the mark, no coasting
    }
    case 'sound': AUDIO.playAttack(s.kind); break;
    case 'toast': showWorldToast(s.text); break;
    default: applyInstant(s);
  }
  nextStep();
}
function skipCutscene() {
  if (!scene || scene.def.skippable === false) return;
  if (scene.film) { scene.film.skip(); return; }
  closeLine();
  for (let i = scene.i; i < scene.def.steps.length; i++) { const s = scene.def.steps[i]; if (s.type === 'move') placeActor(s); else if (s.type === 'set' || s.type === 'face') applyInstant(s); }
  endCutscene(true);
}
function endCutscene(finished) {
  const done = scene; scene = null; if (done && done.film) { player.puppet = false; player.spin = 0; }
  letterboxEl.classList.add('hidden'); document.body.classList.remove('cutscene-active');
  if (done && finished && done.def.once) setFlags({ ['seen_' + done.id]: true });
  syncGameFlow();
}
// Drop whatever is playing: death, respawn, loading a save, going back to the menu
function cancelNarrative() { if (!scene && !talk) return; closeLine(); if (scene) endCutscene(false); allNpcs().forEach(n => { n.walkTo = null; }); syncGameFlow(); }

function rearmCutsceneTriggers() { Object.values(dialogueData.cutscenes).forEach(c => { if (c) c._inside = false; }); }
function checkCutsceneTriggers() {
  for (const id in dialogueData.cutscenes) {
    const c = dialogueData.cutscenes[id], z = c && inRegion(c) && c.trigger;
    if (z && player.onGround && player.state !== 'death' && player.x >= z.x0 && player.x <= z.x1) {
      if (scene || c._inside) return; c._inside = true; if (startCutscene(id)) return; // re-arms only after you leave the zone
    } else if (c && c._inside) c._inside = false;
  }
}

// ---- Hooks read by the main loop ----
const cutsceneDrive = () => (scene ? (couch.cur === couch.lead ? scene.drive : 0) : gateWalk()); // -1 / 0 / 1: walks the player with normal physics
const cutsceneCam = () => (scene ? scene.cam : null);

// ---- Skip / advance controls ----
function handleNarrativeKey(e) {
  if (['Space', 'Enter', 'ArrowUp', 'ArrowDown', 'Escape', 'Tab'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Escape') { if (scene) skipCutscene(); return; }
  if (!talk) return;
  const ready = talk.shown >= talk.text.length, digit = /^Digit([1-9])$/.exec(e.code);
  if (ready && talk.choices.length && ['ArrowUp', 'KeyW'].includes(e.code)) highlightChoice(talk.pick - 1);
  else if (ready && talk.choices.length && ['ArrowDown', 'KeyS'].includes(e.code)) highlightChoice(talk.pick + 1);
  else if (ready && talk.choices.length && digit) chooseLine(Number(digit[1]) - 1);
  else if (['Space', 'Enter', 'KeyG', 'KeyE', 'KeyJ'].includes(e.code)) advanceLine();
}
dialogueBoxEl.addEventListener('click', () => { if (talk && !(talk.choices.length && talk.shown >= talk.text.length)) advanceLine(); });
btnCutsceneSkip.addEventListener('click', e => { e.stopPropagation(); btnCutsceneSkip.blur(); skipCutscene(); });
