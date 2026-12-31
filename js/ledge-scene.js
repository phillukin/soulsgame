'use strict';

// THE FALL: what happens beyond the Gravewarden's gate, and the place it ends (js/regions/violet-grave.js).
//   startLedgeFall()   you walk to the cliff's edge and look out, the Gravewarden drops from the roof and kicks you off, you fall and land
//                      The second time on (flag `fell_to_grave`), the gate goes straight to the end of the fall.
//   startWyrmIntro()   the dragon breaks out of the wall. Shorter once seen (flag `seen_wyrm`)
//   drawGrave...()     the painted rock, the shaft, the locked door and the purple mist
// These are "films": code that moves the figures itself. `scene.film` is { t, update(dt), skip() }; the black bars, skip button and camera
// are the ordinary cutscene ones. player.puppet keeps the normal player code off him while a film runs.

// A held look over the edge, and the kick
// The sword stays in its resting hold: blade square to the fist. In line with the forearm it looks as if it hung beside his hand.
ANIMS.peer = { dur: 1.7, frames: [
  { t: 0, ...IDLE_KF }, { t: 0.4, ease: easeInOutQuad, ...IDLE_KF, hipX: 3, hipY: -94, torsoLean: 0.30, headPitch: 0.20, fgFootX: -30, bgFootX: 34, fgHandX: 4, fgHandY: -92, swordAng: -0.56, bgHandX: 46, bgHandY: -104 },
  { t: 0.75, ease: easeInOutQuad, ...IDLE_KF, hipX: 6, hipY: -92, torsoLean: 0.42, headPitch: 0.46, fgFootX: -30, bgFootX: 34, fgHandX: 4, fgHandY: -86, swordAng: -0.42, bgHandX: 48, bgHandY: -98 }, { t: 1, ease: easeInOutQuad, ...IDLE_KF, hipX: 5, hipY: -93, torsoLean: 0.38, headPitch: 0.42, fgFootX: -30, bgFootX: 34, fgHandX: 4, fgHandY: -88, swordAng: -0.46, bgHandX: 48, bgHandY: -100 }
] };
ANIMS.boot = { dur: 0.95, frames: [
  { t: 0, ...IDLE_KF }, { t: 0.30, ease: easeOutCubic, ...IDLE_KF, hipX: -14, hipY: -96, torsoLean: -0.16, headPitch: 0.06, fgFootX: -30, bgFootX: 14, bgFootY: -52, bgFootAng: -0.3, fgHandX: -26, fgHandY: -96, swordAng: 1.7, bgHandX: 26, bgHandY: -124 },
  { t: 0.44, ease: easeInCubic, ...IDLE_KF, hipX: 8, hipY: -96, torsoLean: -0.52, headPitch: 0.34, fgFootX: -26, bgFootX: 84, bgFootY: -88, bgFootAng: -1.25, fgHandX: -44, fgHandY: -92, swordAng: 2.2, bgHandX: 6, bgHandY: -128 },
  { t: 0.62, ease: easeInOutQuad, ...IDLE_KF, hipX: 8, hipY: -95, torsoLean: -0.48, headPitch: 0.30, fgFootX: -26, bgFootX: 80, bgFootY: -80, bgFootAng: -1.15, fgHandX: -42, fgHandY: -92, swordAng: 2.1, bgHandX: 8, bgHandY: -126 }, { t: 1, ease: easeInOutQuad, ...IDLE_KF }
] };

// The fall: folded over the boot, thrown open, then down on his back with everything trailing above him. `fallNear` (0 to 1) brings the
// body down to the floor line for the landing, so the first frame of `floored` is the last one of the fall.
function plummetPose(ch, t) {
  const y = lerp(-92, -24, ch.fallNear || 0), a = Math.sin(t * 9.5), b = Math.sin(t * 8.1 + 1.9), c = Math.sin(t * 13 + 0.7);
  return { ...IDLE_KF, hipX: 0, hipY: y, torsoLean: -1.42 + b * 0.05, headPitch: -0.10 + a * 0.10,
    fgFootX: 68 + b * 7, fgFootY: y - 22 + a * 15, fgFootAng: -0.9 + a * 0.2, bgFootX: 60 - b * 7, bgFootY: y - 50 - a * 14, bgFootAng: -1.1 - a * 0.2,
    fgHandX: -72 + a * 12, fgHandY: y - 52 + c * 5, swordAng: -0.95 + a * 0.24, bgHandX: -8 - b * 12, bgHandY: y - 78 + a * 7, shieldAng: -1.0 + b * 0.16 };
}
const FOLDED = { ...IDLE_KF, hipX: -20, hipY: -96, torsoLean: 0.80, headPitch: 0.30, fgFootX: 26, fgFootY: -46, fgFootAng: -0.4, bgFootX: 40, bgFootY: -58, bgFootAng: -0.5, fgHandX: 36, fgHandY: -98, swordAng: -0.75, bgHandX: 56, bgHandY: -112, shieldAng: 0.3 };
ANIMS.plummet = { dur: 9, frames: [], pose: plummetPose };
ANIMS.knocked = { dur: 9, frames: [], pose: (ch, t) => blendPose(FOLDED, plummetPose(ch, t), (t - 0.10) / 0.50) };
// Key poses by the second instead of by share
const timed = keys => { const dur = keys[keys.length - 1][0]; return { dur, frames: keys.map(([t, o, ease = easeInOutQuad]) => ({ t: t / dur, ease, ...IDLE_KF, ...o })) }; };
const LYING = { hipX: 0, hipY: -21, torsoLean: -1.52, headPitch: 0.06, fgFootX: 58, fgFootY: -15, fgFootAng: -0.95, bgFootX: 68, bgFootY: -15, bgFootAng: -1.15, fgHandX: -14, fgHandY: -36, swordAng: 0.10, bgHandX: -84, bgHandY: -18, shieldAng: -1.45 };
// Flat on his back: struck, thrown up again by his own weight, limbs falling last, then only breath
ANIMS.floored = timed([
  [0, { hipX: 0, hipY: -24, torsoLean: -1.42, headPitch: -0.10, fgFootX: 68, fgFootY: -46, fgFootAng: -0.9, bgFootX: 60, bgFootY: -74, bgFootAng: -1.1, fgHandX: -72, fgHandY: -76, swordAng: -0.95, bgHandX: -8, bgHandY: -102, shieldAng: -1.0 }],
  [0.08, { ...LYING, hipY: -19, headPitch: -0.24, fgFootY: -36, bgFootX: 62, bgFootY: -58, fgHandX: -58, fgHandY: -62, swordAng: -0.60, bgHandX: -40, bgHandY: -84, shieldAng: -1.1 }, easeOutCubic],
  [0.30, { ...LYING, hipY: -48, torsoLean: -1.30, headPitch: 0.34, fgFootX: 54, fgFootY: -34, bgFootX: 62, bgFootY: -46, fgHandX: -34, fgHandY: -78, swordAng: -0.36, bgHandX: -66, bgHandY: -74, shieldAng: -1.2 }, easeOutCubic],
  [0.54, { ...LYING, hipY: -20, headPitch: -0.14, fgFootY: -24, bgFootY: -28, fgHandY: -40 }, easeInCubic],
  [0.66, { ...LYING, hipY: -26, torsoLean: -1.47, headPitch: 0.12 }, easeOutCubic], [0.80, LYING, easeInCubic],
  [1.15, { ...LYING, headPitch: 0.10, fgHandY: -39 }], [1.6, LYING]
]);
// And up again: head, elbow, sitting, a knee, his feet
ANIMS.getup = timed([
  [0, LYING],
  [0.34, { ...LYING, torsoLean: -1.24, headPitch: 0.52, fgFootX: 48, fgFootAng: -0.4, bgFootX: 56, bgFootAng: -0.5, fgHandX: -8, fgHandY: -46, swordAng: -0.10, bgHandX: -70, bgHandY: -8, shieldAng: -1.0 }],
  [0.50, { ...LYING, torsoLean: -1.28, headPitch: 0.40, fgFootX: 42, fgFootAng: -0.1, bgFootX: 54, bgFootAng: -0.1, fgHandX: -8, fgHandY: -44, swordAng: -0.10, bgHandX: -70, bgHandY: -8, shieldAng: -1.0 }],
  [0.88, { hipX: 0, hipY: -25, torsoLean: -0.22, headPitch: 0.34, fgFootX: 40, bgFootX: 54, fgHandX: 14, fgHandY: -44, swordAng: -0.60, bgHandX: -34, bgHandY: -24, shieldAng: -0.4 }],
  [1.12, { hipX: 6, hipY: -31, torsoLean: 0.42, headPitch: 0.20, fgFootX: 26, fgFootY: -19, fgFootAng: 0.2, bgFootX: 48, fgHandX: 34, fgHandY: -46, swordAng: -0.72, bgHandX: 40, bgHandY: -64, shieldAng: 0.1 }],
  [1.40, { hipX: 8, hipY: -50, torsoLean: 0.50, headPitch: 0.14, fgFootX: -32, fgFootY: -17, fgFootAng: 0.85, bgFootX: 40, fgHandX: 30, fgHandY: -62, swordAng: -0.72, bgHandX: 54, bgHandY: -78, shieldAng: 0.1 }],
  [1.68, { hipX: 7, hipY: -48, torsoLean: 0.56, headPitch: 0.22, fgFootX: -32, fgFootY: -17, fgFootAng: 0.85, bgFootX: 40, fgHandX: 28, fgHandY: -58, swordAng: -0.64, bgHandX: 54, bgHandY: -74, shieldAng: 0.1 }],
  [2.05, { hipX: 5, hipY: -80, torsoLean: 0.34, headPitch: -0.04, fgFootX: -30, fgFootAng: 0.2, bgFootX: 36, fgHandX: 22, fgHandY: -82 }],
  [2.40, {}]
]);
const FILM_STATES = ['peer', 'walk', 'jump', 'hurt_heavy', 'crouch', 'knocked', 'plummet', 'floored', 'getup'];

// ---- Running a film --------------------------------------------------------------------------------------------
function startFilm(film, cam = null) {
  if (scene) return false; closeLine();
  scene = { id: 'film', def: { steps: [] }, i: 0, step: { type: 'film' }, t: 0, limit: 0, drive: 0, cam, tween: null, film };
  player.puppet = true; player.spin = 0; player.vx = 0; player.vy = 0; player.invuln = 0;
  letterboxEl.classList.remove('hidden'); btnCutsceneSkip.classList.remove('hidden'); document.body.classList.add('cutscene-active');
  syncGameFlow(); return true;
}
function endFilm() { player.puppet = false; player.spin = 0; player.vx = 0; player.vy = 0; if (FILM_STATES.includes(player.state)) { player.state = 'idle'; player.stateTime = 0; } if (visiting()) player.x = Math.max(80, player.x - 64); endCutscene(false); couchGather(); tellAll({ k: 'filmDone' }); }
// Move to another region without the cutscene code letting go of the scene
function filmCut(x, y) { const s = scene; scene = null; enterDungeonRoom('violet_grave', x, false, y); scene = s; roomFadeAlpha = 0; document.getElementById('worldToast')?.classList.remove('show'); lastZoneName = ''; }
const filmWalk = (c, v, dt) => { c.state = 'walk'; c.x += c.facing * v * dt; c.gaitPhase = (c.gaitPhase + v * dt / 121.43) % 1; };
const filmCam = (x, y, zoom, dt, rate = 3) => { const c = scene.cam, q = 1 - Math.exp(-dt * rate); c.x = lerp(c.x, x, q); c.y = lerp(c.y, y, q); c.zoom = lerp(c.zoom, zoom, q); c.snap = false; };
const filmFollow = (x, y, zoom, dt) => { filmCam(x, y, zoom, dt, 6); scene.cam.y = y; scene.cam.snap = true; }; // keeps up with somebody falling

function landInGrave() { // the end state, however you got here
  const G = REGIONS.violet_grave.grave; if (activeRegion.id !== 'violet_grave') filmCut(G.land, G.floor);
  Object.assign(player, { x: G.land, y: G.floor, vx: 0, vy: 0, facing: 1, onGround: true, jumpsRemaining: 2, spin: 0, fallNear: 0, state: 'idle', stateTime: 0 });
}
function startLedgeFall(b) {
  AUDIO.loadWyrm();
  const again = filmShort('fell_to_grave'), G = REGIONS.violet_grave.grave, EDGE = 22684, STAND = EDGE - 34;
  const W = buildBossInstance(b.def), P = player, FL = b.y; let part = again ? 'fade' : 'walk', t = 0, dust = 0, thuds = 0; const pace = again ? 1.7 : 1, down = again ? 0.85 : 1.6; P.fallNear = 0; // later visits: up again sooner
  W.gate = null; W.x = EDGE - 196; W.y = -260; W.facing = 1; W.state = 'jump'; W.vy = 400; W.onGround = false;
  const go = p => { part = p; t = 0; };
  const fall = (dt, y1) => { P.vy = Math.min(1500, P.vy + 1500 * dt); P.y += P.vy * dt; P.x += P.vx * dt; P.onGround = false; return P.y >= y1; };
  startFilm({
    warden: null,
    update(dt) {
      t += dt; P.stateTime += dt; W.stateTime += dt;
      if (part === 'walk') { // along the arena, slowing down as the edge comes near
        const left = STAND - P.x, v = left > 260 ? 215 : lerp(62, 215, clamp((left - 20) / 240, 0, 1)); P.facing = 1; filmWalk(P, v, dt); const g = groundUnder(P.x, P.y - 40); if (g) P.y = g.y;
        const q = smoothstep(1 - left / 900); filmCam(P.x + lerp(170, 60, q), P.y - lerp(20, 60, q), lerp(1.02, 1.34, q), dt, 2.4);
        if (left <= 2) { P.x = STAND; startAction(P, 'peer'); go('look'); }
      } else if (part === 'look') { // out over the drop, then a trickle of dust from the roof behind
        const q = smoothstep(t / 1.5); filmCam(lerp(P.x + 60, EDGE + 210, q), P.y + 70, lerp(1.34, 1.1, q), dt, 2.6);
        if (P.stateTime > ANIMS.peer.dur) P.stateTime = ANIMS.peer.dur - 0.001;
        if (t > 1.5) { shake = Math.max(shake, 2.5); if (Math.random() < dt * 30) particles.push({ kind: 'chip', x: W.x + (Math.random() - 0.5) * 130, y: FL - 560, vx: 0, vy: 160, life: 0.9, maxLife: 0.9, size: 2 + Math.random() * 3, color: '#6a6660', floor: FL }); }
        if (t > 2.15) { go('drop'); this.warden = W; W.y = FL - 900; W.vy = 900; AUDIO.playAttack('enemy_swing'); }
      } else if (part === 'drop') {
        filmCam(W.x + 110, FL - 60, 1.24, dt, 7);
        if (!W.onGround) { W.vy += 2600 * dt; W.y += W.vy * dt; if (W.y >= FL) { W.y = FL; W.vy = 0; W.onGround = true; startAction(W, 'crouch'); groundStrike(W.x, FL, 1, 2.1); shake = 20; hitstop = 0.07; AUDIO.playAttack('quake_slam_land'); t = 0; } }
        else if (t > 0.42 && W.state === 'crouch') { startAction(W, 'boot'); AUDIO.playAttack('enemy_swing'); AUDIO.playVoice('gravewarden_attack'); P.facing = -1; startAction(P, 'idle'); } // he has just time to turn round
        else if (W.state === 'boot' && W.stateTime >= ANIMS.boot.dur * 0.44) {
          startAction(P, 'knocked'); P.vx = 430; P.vy = -330; P.onGround = false; hitstop = 0.2; shake = 18; AUDIO.playHit('heavy', { dry: true }); AUDIO.playVoice('hero_hurt'); kickCamera(16, -4, 0.03);
          hitBurst(P.x - 18, P.y - 92, 1, -0.4, true); spawnDust(P.x, P.y, 1, 8, 1.5); go('kicked');
        }
      } else if (part === 'kicked') {
        if (W.state === 'boot' && W.stateTime >= ANIMS.boot.dur) startAction(W, 'idle');
        P.spin = 0.5 * smoothstep((t - 0.35) / 0.9); // tipping over backwards, head first
        fall(dt, 1e9); P.vx *= Math.pow(0.6, dt);
        if (t < 0.5) filmCam(P.x - 90, FL - 40, 1.4, dt, 5); else filmFollow(P.x - 60, lerp(FL - 40, P.y - 20, smoothstep((t - 0.5) / 0.35)), 1.15, dt);
        this.dark = smoothstep((t - 0.95) / 0.28);
        if (t > 1.25) { this.warden = null; filmCut(G.land - 190, 260); setFlags({ fell_to_grave: true }); P.vy = 1150; P.vx = 30; P.onGround = false; P.facing = 1; P.state = 'plummet'; P.stateTime = 0; scene.cam = { x: G.land, y: P.y, zoom: 1.25 }; go('shaft'); }
      } else if (part === 'fade') { // later visits
        this.dark = smoothstep(t / 0.35); if (t > 0.4) { filmCut(G.land - 90, 1500); P.vy = 1300; P.vx = 60; P.onGround = false; P.facing = 1; P.state = 'plummet'; P.stateTime = 0; scene.cam = { x: G.land, y: P.y, zoom: 1.1 }; go('shaft'); }
      } else if (part === 'shaft') { // once over backwards, slowly, then flat on his back all the way down
        this.dark = 1 - smoothstep(t / 0.3); const hit = fall(dt, G.floor), left = G.floor - P.y, over = again ? 1 : smoothstep(t / 1.35), sway = 0.13 * Math.sin(t * 5.2) * over;
        P.fallNear = smoothstep(1 - left / 320); P.spin = (over < 1 ? -lerp(0.5, Math.PI * 2, over) : 0) + sway * (1 - P.fallNear);
        const near = smoothstep(1 - left / 1100); filmFollow(P.x + 30 * near, P.y + lerp(mobileGfx ? 20 : 150, 0, near), lerp(1.3, 1.12, near), dt);
        if ((dust -= dt) < 0) { dust = 0.012; particles.push({ kind: 'spark', x: P.x + (Math.random() - 0.5) * 900, y: P.y + 500, vx: 0, vy: -900, life: 0.5, maxLife: 0.5, size: 1.4, color: '#c9a6ff', floor: 1e9 }); }
        if (hit) {
          Object.assign(P, { y: G.floor, vy: 0, vx: 0, onGround: true, spin: 0, fallNear: 0, facing: 1 }); startAction(P, 'floored'); P.x = clamp(P.x, G.land - 120, G.land + 60);
          groundStrike(P.x, G.floor, 1, 2.4); spawnDust(P.x, G.floor, 1, 16, 2.6); spawnDust(P.x, G.floor, -1, 16, 2.6); shake = 30; hitstop = 0.13; kickCamera(0, 20, 0.03); graveGust = 1; graveGustX = P.x;
          AUDIO.playAttack('explode'); AUDIO.playAttack('quake_slam_land'); go('landed');
        }
      } else if (part === 'landed') {
        this.dark = 0; if (thuds < 1 && t > 0.52) { thuds = 1; shake = Math.max(shake, 9); [1, -1].forEach(d => spawnDust(P.x - 20, G.floor, d, 6, 1.4)); AUDIO.playHit('light1', { dry: true }); } // comes down a second time
        if (t < down + 2 / pace) graveGust = Math.max(graveGust, 0.8); // the mist he blew aside stays away until he is up
        if (P.state === 'floored') { P.stateTime = Math.min(P.stateTime, ANIMS.floored.dur - 0.001); if (t > down) startAction(P, 'getup'); }
        else if (P.state === 'getup') { P.stateTime += dt * (pace - 1); if (P.stateTime >= ANIMS.getup.dur) startAction(P, 'idle'); }
        if (t < down + 0.8 / pace) filmCam(P.x + 20, G.floor - 10, 1.3, dt, 2.5); else filmCam(P.x, G.floor, 1, dt, 2.2);
        if (P.state === 'idle' && P.stateTime > 0.25) endFilm();
      }
    },
    skip() { landInGrave(); setFlags({ fell_to_grave: true }); endFilm(); }
  }, { x: cameraX + viewW / 2, y: cameraY + VIRTUAL_H * 0.68, zoom: camZoom });
}

function startWyrmIntro(e) {
  tellAll({ k: 'wyrm', short: getFlag('seen_wyrm') });
  const quick = filmShort('seen_wyrm'), P = player, k = quick ? 0.55 : 1, T0 = 1.5 * k, T1 = T0 + 0.75, T2 = T1 + (quick ? 0.7 : 2.0), X = e.def.x; let t = 0;
  const ready = () => { e.hide = 0; e.burst = true; e.awake = true; wyrmGo(e, 'idle'); e.rest = 0.9; poseWyrm(e, 0.016); setFlags({ seen_wyrm: true }); };
  const burst = () => {
    e.burst = true; AUDIO.hushWyrm(); AUDIO.playWyrm('burst'); shake = 30; hitstop = 0.08; kickCamera(-18, 6, 0.03); graveGust = 1; graveGustX = X - 60;
    for (let i = 0; i < 15; i++) graveChunks.push({ x: X - 60 + Math.random() * 90, y: e.y - 60 - Math.random() * 640, vx: -160 - Math.random() * 620, vy: -340 + Math.random() * 380, a: Math.random() * 6, va: (Math.random() - 0.5) * 11, r: 22 + Math.random() * 46, t: 0, k: i % 3 ? 'rock_cluster_low' : 'boulder_cluster', floor: e.y });
    for (let i = 0; i < 5; i++) spawnDust(X - 60, e.y - i * 130, -1, 8, 3.2); const near = activeRegion.grave.ox + 1330; if (P.x > near) P.x = near;
  };
  if (!startFilm({
    update(dt) {
      const before = t; t += dt; e.clock += dt; P.stateTime += dt; const hit = at => before < at && t >= at;
      if (P.state !== 'idle' && P.state !== 'hurt_heavy') startAction(P, 'idle'); P.facing = 1;
      if (t < T0) { shake = Math.max(shake, 2 + t * 5 / T0); filmCam(lerp(P.x, X - 200, 0.72), e.y - 60, 1.12, dt, 2.2); if (Math.random() < dt * 34) particles.push({ kind: 'chip', x: X - 130 + Math.random() * 60, y: e.y - Math.random() * 700, vx: -60 - Math.random() * 160, vy: 40, life: 0.9, maxLife: 0.9, size: 3 + Math.random() * 5, color: '#57515c', floor: e.y }); if (hit(0.02)) AUDIO.playWyrm('rumble'); return; }
      if (hit(T0) || !e.burst) { burst(); e.state = 'idle'; e.stateTime = 0; e.pose = { ...WYRM_REST, hy: 900, jaw: 0.4, eye: 2.5 }; }
      e.hide = 1500 * (1 - WYRM_EASE.out(clamp((t - T0) / 0.75, 0, 1))); e.stateTime += dt;
      if (hit(T0 + 0.35)) groundStrike(wyrmX(e, 1500), e.y, -1, 2);
      if (hit(T1 - 0.1)) { wyrmGo(e, 'roar'); if (quick) e.stateTime = 0.2; AUDIO.playWyrm('roar'); }
      if (e.state === 'roar' && e.stateTime > 1.4 && t < T2) e.stateTime = Math.min(e.stateTime, 1.45);
      if (hit(T1 + 0.25)) shake = 20; if (t > T1 + 0.2 && t < T2 - 0.2) shake = Math.max(shake, 7);
      if (hit(T1 + 0.4) && !quick) showWorldToast(e.name, 1900);
      poseWyrm(e, dt); filmCam(lerp(P.x, X - 330, 0.72), e.y - 70, 1.0, dt, 3.4);
      if (t > T2) { ready(); endFilm(); }
    },
    skip() { AUDIO.hushWyrm(); if (!e.burst) burst(); ready(); endFilm(); }
  }, { x: cameraX + viewW / 2, y: cameraY + VIRTUAL_H * 0.68, zoom: camZoom })) return;
  startAction(P, 'idle');
}
// Drawn with the bosses, in front of the scenery
function drawFilmActors(simDt) {
  const W = scene && scene.film && scene.film.warden; if (!W) return; const pose = animateCharacter(W, simDt), k = W.renderScale;
  ctx.save(); ctx.translate(W.x, W.y); ctx.scale(k, k); ctx.translate(-W.x, -W.y); renderCharacter(W, pose, debugMode, W.y, false); ctx.restore();
}

// ---- The grave itself: rock, shaft and door, each painted once --------------------------------------------------
let graveArt = null, graveGust = 0, graveGustX = 0; const graveChunks = [];
function paintGrave() {
  const rockImg = caveParts.fill_rock_earth; if (!rockImg || !caveParts.ruin_arch_gothic || !caveParts.rock_cluster_low) return null; const q = 0.75;
  const cool = makeCanvas(rockImg.width, rockImg.height); { const x = cool.getContext('2d'); x.drawImage(rockImg, 0, 0); x.globalCompositeOperation = 'color'; x.fillStyle = '#4a4458'; x.globalAlpha = 0.9; x.fillRect(0, 0, cool.width, cool.height); x.globalAlpha = 1; x.globalCompositeOperation = 'multiply'; x.fillStyle = '#c9c0de'; x.fillRect(0, 0, cool.width, cool.height); }
  const tile = (x, w, h, s = 330) => { for (let i = 0; i * s < w; i++) for (let j = 0; j * s < h; j++) { x.save(); x.translate((i + (i & 1)) * s, (j + (j & 1)) * s); x.scale(i & 1 ? -1 : 1, j & 1 ? -1 : 1); x.drawImage(cool, cool.width * 0.02, cool.height * 0.02, cool.width * 0.96, cool.height * 0.96, 0, 0, s + 0.6, s + 0.6); x.restore(); } };
  // A mass of rock with a broken outline: textured, lit violet from below, dark towards `dark` (0 left, 1 right)
  const mass = (w, h, edge, dark, repeats = false) => {
    const c = makeCanvas(w * q, h * q), x = c.getContext('2d'); x.scale(q, q); let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    const line = []; for (let i = 0; i < edge.length - 1; i++) { const [x0, y0] = edge[i], [x1, y1] = edge[i + 1], n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 30)); for (let j = 0; j < n; j++) { const u = j / n, r = i + j ? 26 : 0; line.push([lerp(x0, x1, u) + (rnd() - 0.5) * r, lerp(y0, y1, u) + (rnd() - 0.5) * r]); } } line.push(edge[edge.length - 1]);
    const trace = () => { x.beginPath(); line.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); const far = dark ? w + 20 : -20; x.lineTo(far, h + 20); x.lineTo(far, -20); x.closePath(); };
    x.save(); trace(); x.clip(); tile(x, w, h); const g = x.createLinearGradient(dark ? 0 : w, 0, dark ? w : 0, 0); g.addColorStop(0, 'rgba(6,4,12,0)'); g.addColorStop(0.5, 'rgba(6,4,12,0.22)'); g.addColorStop(1, 'rgba(6,4,12,0.80)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    if (!repeats) { const v = x.createLinearGradient(0, 0, 0, h); v.addColorStop(0, 'rgba(4,3,9,0.75)'); v.addColorStop(0.4, 'rgba(4,3,9,0.12)'); v.addColorStop(1, 'rgba(4,3,9,0.05)'); x.fillStyle = v; x.fillRect(0, 0, w, h); }
    x.lineJoin = 'round'; [[70, 0.16], [40, 0.2], [18, 0.3]].forEach(([lw, a]) => { x.beginPath(); line.forEach(([a1, b1], i) => i ? x.lineTo(a1, b1) : x.moveTo(a1, b1)); x.strokeStyle = `rgba(3,2,7,${a})`; x.lineWidth = lw; x.stroke(); });
    x.beginPath(); line.forEach(([a1, b1], i) => i ? x.lineTo(a1, b1) : x.moveTo(a1, b1)); x.strokeStyle = 'rgba(158,132,196,0.34)'; x.lineWidth = 3; x.stroke(); x.restore(); return c;
  };
  // The end of the mountain: a face of rock that hangs over, and under it the way into the Bleeding Dark. The rock itself is the door's frame, no masonry (user's rule)
  const mountain = mass(960, 1100, [[520, 0], [470, 90], [512, 200], [474, 320], [530, 430], [500, 540], [548, 640], [520, 720], [470, 762], [416, 776], [402, 850], [412, 950], [400, 1030], [408, 1100]], 0);
  { const x = mountain.getContext('2d'); x.setTransform(q, 0, 0, q, 0, 0); let sd = 31; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, hole = [[420, 768], [372, 756], [322, 764], [288, 786], [272, 840], [280, 910], [268, 980], [276, 1050], [270, 1100], [420, 1100]], line = [];
    hole.forEach(([a, b], i) => { const n = hole[i + 1]; line.push([a, b]); if (n && i < 8) for (let j = 1; j < 3; j++) line.push([lerp(a, n[0], j / 3) + (rnd() - 0.5) * 12, lerp(b, n[1], j / 3) + (rnd() - 0.5) * 12]); });
    const path = open => { x.beginPath(); (open ? line.slice(0, -1) : line).forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); if (!open) x.closePath(); }; x.lineJoin = 'round';
    x.globalCompositeOperation = 'source-atop'; [[64, 0.20], [38, 0.26], [20, 0.4]].forEach(([w, a]) => { path(true); x.strokeStyle = `rgba(3,2,7,${a})`; x.lineWidth = w; x.stroke(); }); // the rock darkens towards the opening
    x.save(); x.globalCompositeOperation = 'source-atop'; path(); x.clip(); const g = x.createLinearGradient(262, 0, 420, 0); g.addColorStop(0, '#050104'); g.addColorStop(0.55, '#12030a'); g.addColorStop(1, '#1d0710'); x.fillStyle = g; x.fillRect(250, 740, 180, 370); const t = x.createLinearGradient(0, 752, 0, 860); t.addColorStop(0, 'rgba(2,1,4,0.95)'); t.addColorStop(1, 'rgba(2,1,4,0)'); x.fillStyle = t; x.fillRect(250, 740, 180, 130); x.restore();
    path(true); x.strokeStyle = 'rgba(158,132,196,0.30)'; x.lineWidth = 2.5; x.stroke(); mountain.hole = line; }
  const wall = mass(760, 1300, [[150, 0], [110, 180], [150, 330], [96, 470], [120, 640], [70, 800], [100, 960], [50, 1120], [30, 1300]], 1), plug = mass(420, 1300, [[120, 0], [80, 200], [140, 380], [60, 560], [110, 720], [40, 880], [84, 1040], [10, 1300]], 1);
  const side = mass(520, 1320, [[430, 0], [360, 150], [420, 300], [330, 460], [440, 620], [370, 790], [430, 940], [340, 1120], [430, 1320]], 0, true);
  return { mountain, wall, plug, side };
}
// The door from before the user's own art, two iron-bound leaves: only shown while that is missing
function paintGraveDoor() {
  const door = makeCanvas(300 * 1.5, 400 * 1.5); { const x = door.getContext('2d'); x.scale(1.5, 1.5); const arch = () => { x.beginPath(); x.moveTo(14, 400); x.lineTo(14, 150); x.quadraticCurveTo(20, 50, 150, 4); x.quadraticCurveTo(280, 50, 286, 150); x.lineTo(286, 400); x.closePath(); };
    x.save(); arch(); x.clip(); x.fillStyle = '#17121c'; x.fillRect(0, 0, 300, 400);
    for (let i = 0; i < 10; i++) { const X = 14 + i * 27.2, g = x.createLinearGradient(X, 0, X + 27, 0), tone = [52, 44, 58, 48, 54][i % 5]; g.addColorStop(0, '#0b080f'); g.addColorStop(0.16, `rgb(${tone + 14},${tone + 6},${tone + 12})`); g.addColorStop(0.8, `rgb(${tone + 4},${tone - 3},${tone + 4})`); g.addColorStop(1, '#09070c'); x.fillStyle = g; x.fillRect(X, 0, 27.2, 400); x.strokeStyle = 'rgba(0,0,0,0.35)'; x.lineWidth = 1; for (let j = 0; j < 4; j++) { const gx = X + 5 + (i * 7 + j * 5) % 18; x.beginPath(); x.moveTo(gx, 0); x.bezierCurveTo(gx + 3, 130, gx - 3, 270, gx + 1, 400); x.stroke(); } }
    [112, 226, 340].forEach(Y => { const g = x.createLinearGradient(0, Y - 15, 0, Y + 15); g.addColorStop(0, '#6d6578'); g.addColorStop(0.25, '#433d4d'); g.addColorStop(1, '#1b1722'); x.fillStyle = 'rgba(0,0,0,0.5)'; x.fillRect(0, Y - 11, 300, 32); x.fillStyle = g; x.fillRect(0, Y - 14, 300, 28); x.strokeStyle = '#0c0a10'; x.lineWidth = 2; x.strokeRect(-2, Y - 14, 304, 28); for (let i = 0; i < 9; i++) { const X = 30 + i * 30; x.fillStyle = '#0c0a10'; x.beginPath(); x.arc(X, Y + 1, 6, 0, 7); x.fill(); x.fillStyle = '#857c92'; x.beginPath(); x.arc(X - 1, Y - 1, 3.6, 0, 7); x.fill(); } });
    x.fillStyle = '#050308'; x.fillRect(147, 0, 6, 400);
    const chain = (x0, y0, x1, y1, sag) => { const n = 17; for (let i = 0; i <= n; i++) { const u = i / n, X = lerp(x0, x1, u), Y = lerp(y0, y1, u) + Math.sin(u * Math.PI) * sag, a = Math.atan2(y1 - y0 + Math.cos(u * Math.PI) * sag * Math.PI, x1 - x0); x.save(); x.translate(X, Y); x.rotate(a); x.lineWidth = 7; x.strokeStyle = '#08060b'; x.beginPath(); x.ellipse(0, 0, 11, i & 1 ? 3 : 7, 0, 0, 7); x.stroke(); x.lineWidth = 3.4; x.strokeStyle = i & 1 ? '#5d5568' : '#8b8199'; x.stroke(); x.restore(); } };
    chain(10, 150, 290, 330, 16); chain(290, 150, 10, 330, 16);
    x.fillStyle = '#0a080e'; x.beginPath(); x.arc(150, 250, 47, 0, 7); x.fill(); const lg = x.createRadialGradient(138, 236, 5, 150, 250, 43); lg.addColorStop(0, '#8d839c'); lg.addColorStop(1, '#2d2736'); x.fillStyle = lg; x.beginPath(); x.arc(150, 250, 42, 0, 7); x.fill(); x.strokeStyle = '#120e17'; x.lineWidth = 3; x.beginPath(); x.arc(150, 250, 31, 0, 7); x.stroke(); x.fillStyle = '#08050c'; x.beginPath(); x.arc(150, 243, 8, 0, 7); x.fill(); x.beginPath(); x.moveTo(146, 246); x.lineTo(154, 246); x.lineTo(158, 268); x.lineTo(142, 268); x.fill();
    const s = x.createLinearGradient(0, 0, 0, 400); s.addColorStop(0, 'rgba(4,2,8,0.55)'); s.addColorStop(0.4, 'rgba(4,2,8,0)'); s.addColorStop(1, 'rgba(4,2,8,0.25)'); x.fillStyle = s; x.fillRect(0, 0, 300, 400); x.restore(); x.save(); arch(); x.clip(); arch(); x.strokeStyle = 'rgba(2,1,4,0.8)'; x.lineWidth = 26; x.stroke(); x.restore(); }
  return door;
}
// fogSprite() in this region's colour
const tintedFog = {};
function mistSprite(i, c0 = activeRegion.mist) { if (!c0) return fogSprite(i); const id = c0 + i % 3; if (tintedFog[id]) return tintedFog[id]; const src = fogSprite(i), c = makeCanvas(src.width, src.height), x = c.getContext('2d'); x.drawImage(src, 0, 0); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = `rgb(${c0})`; x.fillRect(0, 0, c.width, c.height); return (tintedFog[id] = c); }

// Behind everybody: the shaft on the way down, then the mountain and its door
function drawGraveBack(now) {
  const G = activeRegion.grave; if (!G || !(graveArt = graveArt || paintGrave())) return; const A = graveArt, high = smoothstep((G.floor - 1500 - cameraY) / 700);
  if (high > 0.01) { // rock walls racing past, nearer ones faster
    ctx.save(); ctx.translate(cameraX, cameraY); ctx.globalAlpha = high; ctx.fillStyle = 'rgba(5,3,12,0.62)'; ctx.fillRect(-60, -60, viewW + 120, VIRTUAL_H + 120); const H1 = 1320;
    [[0.55, 0.8, 0.7], [1.25, 1.3, 1]].forEach(([speed, k, a], n) => { const w = 520 * k, h = H1 * k, off = -((cameraY * speed + n * 500) % h); ctx.globalAlpha = high * a; for (let y = off - h; y < VIRTUAL_H; y += h) { ctx.drawImage(A.side, n ? -190 : 60, y, w, h + 1); ctx.save(); ctx.translate(viewW, 0); ctx.scale(-1, 1); ctx.drawImage(A.side, n ? -210 : 40, y + h * 0.4 - (y > 0 ? 0 : 0), w, h + 1); ctx.restore(); } });
    ctx.globalAlpha = high * 0.6; for (let i = 0; i < 7; i++) { const s = 0.7 + (i % 3) * 0.25, y = ((i * 310 - cameraY * s) % 1500 + 1500) % 1500 - 260, w = 900 + (i % 3) * 200; ctx.drawImage(mistSprite(i), ((i * 377) % (viewW + 300)) - 420, y, w, w * 0.36); }
    ctx.restore();
  }
  if (cameraX < G.ox + 960) {
    ctx.drawImage(A.mountain, G.ox - 40, G.floor - 1086, 960, 1100);
    if (cameraX < G.ox + 340) { const g = ctx.createLinearGradient(G.ox - 40, 0, G.ox + 170, 0); g.addColorStop(0, '#05040a'); g.addColorStop(1, 'rgba(5,4,10,0)'); ctx.fillStyle = '#05040a'; ctx.fillRect(cameraX - 60, cameraY - 60, Math.max(0, G.ox - 39 - cameraX + 60), VIRTUAL_H + 120); ctx.fillStyle = g; ctx.fillRect(G.ox - 40, cameraY - 60, 210, VIRTUAL_H + 120); ctx.fillStyle = '#05060a'; ctx.fillRect(cameraX - 60, G.floor + 16, Math.max(0, G.ox + 340 - cameraX + 60), 900); } // the inside of the mountain
  }
}
// Pieces of a wall that has just come down, here or anywhere else (js/crimson.js)
function drawGraveChunks(dt) {
  for (let i = graveChunks.length - 1; i >= 0; i--) { const c = graveChunks[i], img = caveParts[c.k]; c.t += dt; c.vy += 1500 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt; if (c.y > c.floor - c.r * 0.5) { c.y = c.floor - c.r * 0.5; c.vy *= -0.32; c.vx *= 0.55; c.va *= 0.5; } if (c.t > 2.2 || !img) { graveChunks.splice(i, 1); continue; } const h = c.r * 2, w = h * img.width / img.height; ctx.save(); ctx.globalAlpha = clamp((2.2 - c.t) / 0.5, 0, 1); ctx.translate(c.x, c.y); ctx.rotate(c.a); ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore(); }
}
// In front of the dragon's back: the wall he came out of, and pieces of it
function drawGraveFront(now, dt) {
  drawGraveChunks(dt); const G = activeRegion.grave; if (!G || !graveArt) return; const A = graveArt, e = theWyrm(), open = !e || e.burst;
  if (cameraX + viewW > G.wall - 420) {
    if (open) { const g = ctx.createLinearGradient(G.wall - 190, 0, G.wall + 60, 0); g.addColorStop(0, 'rgba(4,2,8,0)'); g.addColorStop(1, 'rgba(4,2,8,0.92)'); ctx.fillStyle = g; ctx.fillRect(G.wall - 190, G.floor - 1300, 260, 1312); }
    if (!open) ctx.drawImage(A.plug, G.wall - 170 + Math.sin(now * 0.09) * Math.min(3, scene ? shake * 0.3 : 0), G.floor - 1286, 420, 1300);
    ctx.drawImage(A.wall, G.wall - 60, G.floor - 1286, 760, 1300);
    [['rock_cluster_low', -6, 150, 0], ['rock_spire_cluster', 120, 270, 1], ['boulder_cluster', 250, 190, 0]].forEach(([k, x, h, f]) => { const img = dressed(k, 'bg'); if (img) { const w = h * img.width / img.height; drawCaveSprite(img, G.wall + x - w / 2 + (open ? 0 : -60), G.floor - h + 34, w, h, Boolean(f), false, 1); } });
  }
}
// Purple mist lying over the whole floor, thickest at the ankles. A heavy landing blows a hole in it.
function drawGraveMist(now, dt) {
  const G = activeRegion.grave; if (!G || cameraY < G.floor - 1700) return; const t = now * 0.001; graveGust = Math.max(0, graveGust - dt * 0.55);
  const n = mobileLowFx() ? 9 : 15, span = activeRegion.width - G.ox + 900, door = activeRegion.passage ? activeRegion.passage.mouth : -1e9; // it stays in the hall
  ctx.save();
  for (let i = 0; i < n; i++) {
    const back = i % 3 === 0, w = 700 + (i % 4) * 150, dir = i % 2 ? 1 : -1; let x = ((i * span / n + dir * t * (14 + i % 5 * 5)) % span + span) % span - 700 + G.ox; const y = G.floor - (back ? 205 : 128) + Math.sin(t * 0.45 + i * 1.9) * 14;
    const mid = x + w / 2 - graveGustX, push = graveGust * 420 * Math.exp(-Math.abs(mid) / 520); x += Math.sign(mid || 1) * push; if (x + w < cameraX || x > cameraX + viewW) continue;
    ctx.globalAlpha = smoothstep((x + w * 0.35 - door) / 260) * (back ? 0.36 : 0.30) * (0.85 + Math.sin(t * 0.7 + i) * 0.15) * (1 - 0.75 * graveGust * Math.exp(-Math.abs(mid) / 420)); ctx.drawImage(mistSprite(i), x, y, w, back ? 270 : 210);
  }
  ctx.globalAlpha = 1; const g = ctx.createLinearGradient(0, G.floor - 120, 0, G.floor + 60); g.addColorStop(0, `rgba(${activeRegion.mist},0)`); g.addColorStop(1, `rgba(${activeRegion.mist},0.14)`); ctx.fillStyle = g; ctx.fillRect(Math.max(cameraX - 20, door), G.floor - 120, viewW + 40, 180); ctx.restore();
}
