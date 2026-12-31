'use strict';

// AUDIO: sfx/ MP3s and background music.

// =========================================================================
// 0. WEB AUDIO ENGINE — SIMON'S THEME-INSPIRED GOTHIC BGM & COMBAT SFX
// =========================================================================
const AUDIO = (() => {
  let musicOn = true;
  let sfxOn = true;
  let bgmAudio = null;
  const TITLE_VOLUME = 0.45;

  const SFX_BASE = 'sfx/';
  const sfxPool = Object.create(null);

  const SFX_FILES = {
    block: 'sfx_block.mp3',
    block2: 'sfx_block2.mp3', land: 'sfx_land.mp3', hard_landing: 'sfx_hard_landing.mp3', parry_try: 'sfx_parry_try.mp3', charge_ready: 'sfx_charge_ready.mp3',
    explode: 'sfx_explode.mp3', flask: 'sfx_flask.mp3', swap: 'sfx_swap.mp3',
    heal: 'sfx_heal.mp3',
    heavy: 'sfx_heavy.mp3',
    hit_heavy: 'sfx_hit_heavy.mp3',
    hit_light: 'sfx_hit_light.mp3',
    jump: 'sfx_jump.mp3',
    light1: 'sfx_light1.mp3',
    light2: 'sfx_light2.mp3',
    light3: 'sfx_light3.mp3',
    parry_success: 'sfx_parry_success.mp3',
    roll: 'sfx_roll.mp3',
    bow_draw: 'sfx_bow_draw.mp3',
    bow_loose: 'sfx_bow_loose.mp3',
    arrow_hit: 'sfx_arrow_hit.mp3',
    q1: 'sfx_q1_green_thrust.mp3',
    q2: 'sfx_q2_red_lightning.mp3',
    q3: 'sfx_q3_holy_laser.mp3',
    q4: 'sfx_q4_fury_combo.mp3',
    q5: 'sfx_q5_shockwave_cleave.mp3',
    q6: 'sfx_q6_fire_blade.mp3',
    q7: 'sfx_q7_boomerang.mp3',
    q8: 'sfx_q8_ice_slash.mp3',
    q9: 'sfx_q9_void_burst.mp3',
    q10: 'sfx_q10_venom_burst.mp3',
    q11: 'sfx_q11_cryo_nova.mp3',
    q12: 'sfx_q12_blood_slash.mp3',
    q13: 'sfx_q13_thunder_strike.mp3',
    q14: 'sfx_q14_astral_nova.mp3',
    ice_shard: 'sfx_q_ice_shard.mp3', stalagmite: 'sfx_q_stalagmite.mp3', vine_snare: 'sfx_q_vine_snare.mp3', raise_skeleton: 'sfx_q_raise_skeleton.mp3', shadow_veil: 'sfx_q_shadow_veil.mp3', quake_slam: 'sfx_q_quake_slam.mp3'
  };

  // The dragon's own sounds. Not fetched with the rest at the start: loadWyrm() gets them as the player reaches the gate before him.
  // Each file is already cut to its attack and balanced against the others, because iPhones ignore `volume`.
  const WYRM_SFX = ['rumble', 'burst', 'roar', 'claw_raise', 'claw_slam', 'bite_windup', 'bite_snap', 'fire_charge', 'fire_breath', 'rear_up', 'ground_slam', 'shockwave', 'rock_fall', 'hit', 'stunned', 'death'];
  // Voices of fighters: who and when is in js/voices.js. All are cut to start at 0 and equally loud, because iPhones ignore `volume`.
  const VOICE_SFX = { bandit_hurt: 4, bandit_hurt_heavy: 2, bandit_death: 2, bandit_attack: 2, undead_hurt: 3, undead_death: 2, undead_attack: 2, hero_attack: 3,
    bat_death: 1, whelp_bite: 1, whelp_hurt: 1, whelp_death: 1, whelp_call: 1, sangrath_roar: 1, sangrath_death: 1,
    hero_hurt: 3, hero_death: 1, spider_cry: 1, spider_hurt: 1, spider_death: 1, bat_cry: 1, bat_hurt: 1, king_cry: 1, gravewarden_attack: 1, gravewarden_hurt: 1, gravewarden_death: 1 }; // how many takes there are
  Object.entries(VOICE_SFX).forEach(([k, n]) => { for (let i = 1; i <= n; i++) SFX_FILES[`vo_${k}_${i}`] = `sfx_vo_${k}_${i}.mp3`; });
  // The world and the menus: AUDIO.playWorld(name). Steps, clicks and rungs are soft in the file itself.
  const WORLD_SFX = { step_grass: 3, step_wood: 2, step_flesh: 2, step_stone: 3, ladder: 1, loot: 1, key_item: 1, door_locked: 1, stone_door: 1, flesh_door: 1, arcane_gate: 1, rock_impact: 1, cave_collapse: 1, boss_felled: 1, you_died: 1, menu_click: 1, menu_open: 1, dialogue_next: 1,
    shell_hit: 1, blood_splat: 1, blood_gush: 1, body_burst: 1, body_fall: 1, flesh_light: 4, flesh_heavy: 3, stab_in: 1, blade_out: 1, crush: 2, bone_hit: 1, bone_break: 1, spit: 1, acid_splash: 1 };
  Object.entries(WORLD_SFX).forEach(([k, n]) => { for (let i = 1; i <= n; i++) SFX_FILES[`w_${k}_${i}`] = `sfx_w_${k}_${i}.mp3`; });
  const CORE_SFX = Object.keys(SFX_FILES);
  WYRM_SFX.forEach(k => { SFX_FILES['wyrm_' + k] = `sfx_wyrm_${k}.mp3`; });
  const loadWyrm = () => phoneFx() ? WYRM_SFX.forEach(k => decodeFx('wyrm_' + k)) : WYRM_SFX.forEach(k => { const el = getTemplate('wyrm_' + k); if (el.readyState === 0 && el.networkState !== 2) el.load(); });
  // The greatswords' own sounds, fetched as soon as somebody holds one (gsSounds() in js/greatsword-arts.js). Cut and balanced like the dragon's.
  // Three of his are lent to them. Online a sound goes by its number in this list: add new ones at the end.
  const GS_SFX = ['swing', 'thrust', 'body_slam', 'drag', 'ground_stab', 'wrench_out', 'holy_ward', 'sword_appear', 'war_shout', 'tornado_hold', 'tornado_launch', 'charge_rush', 'hand_rise', 'hand_squeeze', 'meteor_fall', 'ice_throw', 'ice_freeze', 'rex_morph', 'rex_claw', 'rex_tail', 'hit', 'boom', 'erupt', 'slam', 'rumble', 'wave',
    'dome_up', 'dome_hit', 'blood_drink', 'blood_smash', 'mirror_up', 'pillar_rise', 'pillar_fall', 'skull', 'flame', 'frost',
    'impale', 'wind_thrust', 'green_enchant', 'bleed_tick', 'lava', 'dragon_roar', 'dragon_step', 'portal_step', 'ice_shatter', 'acid_swing', 'leg_break', 'holy_beam', 'harpoon_throw', 'harpoon_hit', 'titan_grow', 'boulder_roll'];
    // flame, frost, holy_beam, blood_drink, lava, boulder_roll: held, see HUMS in js/greatsword-arts.js
  const GS_LENT = { slam: 'wyrm_ground_slam', rumble: 'wyrm_rumble', wave: 'wyrm_shockwave' };
  GS_SFX.forEach(k => { SFX_FILES['gs_' + k] = `sfx_${GS_LENT[k] || 'gs_' + k}.mp3`; });
  const loadGs = () => { if (mobileGfx && !fxCtx) return; GS_SFX.forEach(k => { if (mobileGfx) decodeFx('gs_' + k); else getTemplate('gs_' + k); }); };
  const playGs = (name, rate = 1, volume = 1) => playMp3('gs_' + (typeof name === 'number' ? GS_SFX[name] : name), volume, rate);
  const gsNumber = name => GS_SFX.indexOf(name);
  const wyrmVoices = new Set(); // still sounding, so an attack that is broken off can be silenced
  function playWyrm(name, rate = 1, volume = 1) { const n = playMp3('wyrm_' + name, volume, rate); if (!n) return; const v = { name, n }; wyrmVoices.add(v); n.addEventListener('ended', () => wyrmVoices.delete(v), { once: true }); }
  const lastTake = {};
  const playVoice = (what, rate, volume) => playTake('vo_', VOICE_SFX, what, rate, volume), playWorld = (what, rate, volume) => playTake('w_', WORLD_SFX, what, rate, volume);
  const bloodSplat = rate => { if (!noBlood) playWorld('blood_splat', rate); }; // js/no-blood.js
  function playTake(group, list, what, rate = 1, volume = 1) { // never the same take twice in a row. False: there is no such sound yet
    const n = list[what]; if (!n) return false; let i = 1 + Math.floor(Math.random() * n); if (n > 1 && i === lastTake[what]) i = i % n + 1; lastTake[what] = i;
    playMp3(`${group}${what}_${i}`, volume, rate); return true;
  }
  function hushWyrm(names = null) { wyrmVoices.forEach(v => { if (!names || names.includes(v.name)) { try { v.n.pause(); } catch (_) {} wyrmVoices.delete(v); } }); }

  function getTemplate(key) {
    const file = SFX_FILES[key];
    if (!file) return null;
    if (!sfxPool[key]) {
      const el = new Audio(SFX_BASE + file);
      el.preload = 'auto';
      sfxPool[key] = el;
    }
    return sfxPool[key];
  }

  // ---- Phones only: sound effects through Web Audio ----
  // Starting an <audio> element holds up an iPhone's whole game for several frames, and every blow and falling rock starts one or more.
  // So each file is decoded once, ahead of time. Until it is ready, and wherever this fails, playMp3() falls back to <audio>.
  // Its own context: songContext() is suspended while the music is off.
  let fxCtx = null, fxFixedLoud = false; const fxBuffers = {}, fxAsked = {}; let fxQueue = Promise.resolve();
  function phoneFx() {
    if (!mobileGfx) return null;
    if (!fxCtx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) {}
      try { fxCtx = new AC(); } catch (_) { return null; }
      const probe = new Audio(); probe.volume = 0.5; fxFixedLoud = probe.volume === 1; // iPhones ignore `volume`: keep the balance they always had
    }
    if (fxCtx.state !== 'running') fxCtx.resume().catch(() => {});
    return fxCtx;
  }
  function decodeFx(key) { // one after another, so loading them never makes a hitch of its own
    if (fxAsked[key] || !SFX_FILES[key]) return; fxAsked[key] = true;
    fxQueue = fxQueue.then(() => fetch(SFX_BASE + SFX_FILES[key])).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then(raw => new Promise((yes, no) => { fxCtx.decodeAudioData(raw, yes, no); })).then(b => { fxBuffers[key] = b; })
      .catch(() => { setTimeout(() => { fxAsked[key] = false; }, 5000); });
  }
  function playPhoneFx(key, volume, rate) {
    const c = phoneFx(); if (!c) return null;
    if (!fxBuffers[key]) { decodeFx(key); return null; }
    if (c.state !== 'running') return null;
    const src = c.createBufferSource(), gain = c.createGain(); src.buffer = fxBuffers[key]; src.playbackRate.value = rate;
    gain.gain.value = fxFixedLoud ? 1 : Math.max(0, Math.min(1, volume)); src.connect(gain); gain.connect(c.destination); src.start();
    src.pause = () => src.stop(); return src; // hushWyrm() treats it like an <audio>
  }

  function playMp3(key, volume = 0.9, rate = 1.0) {
    if (!sfxOn) return;
    const quick = playPhoneFx(key, volume, rate); if (quick) return quick;
    const tpl = getTemplate(key);
    if (!tpl) return;
    try {
      const node = tpl.cloneNode(true);
      node.volume = Math.max(0, Math.min(1, volume));
      node.playbackRate = rate;
      const p = node.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});
      return node;
    } catch (_) {}
  }

  function ensureBgmAudio() {
    if (!bgmAudio) {
      bgmAudio = new Audio('sfx/Siege_of_the_Iron_Saint.mp3');
      bgmAudio.loop = true;
      bgmAudio.volume = TITLE_VOLUME;
      bgmAudio.preload = 'auto';
    }
    return bgmAudio;
  }

  // ---- Music. The title song is a plain <audio>; the cave song ("The Falling Cathedral") and the dragon's ("Iron Breath and Bone") are cut into
  // parts that switch on the exact moment, through Web Audio because iPhones ignore `volume` on <audio> and leave a gap when it loops.
  // The two long ones (autumn, pale) are whole songs, looped where one bar is the same as the other.
  // Each file starts on its hit. a, b: the loop, in seconds (none: plays once). It runs on a little past b, so a decoder's padding cannot be heard.
  // next: what may follow, made ready while this plays. fade: how long the part before takes to leave.
  const CAVE_SONG = {
    dread: { file: 'cave_dread.mp3', a: 16.1, b: 64.1, next: ['collapse', 'wonder'] },
    collapse: { file: 'cave_collapse.mp3', a: 16.1, b: 48.1, next: ['wonder', 'dread'] },
    wonder: { file: 'cave_wonder.mp3', a: 16.1, b: 64.1, next: [] },
    portal: { file: 'dragon_portal.mp3', a: 13.95, b: 20.05, next: ['wyrm', 'wonder'], fade: 0.5 },
    wyrm: { file: 'dragon_wyrm.mp3', a: 16.03, b: 64.03, next: ['rage', 'wonder'] },
    rage: { file: 'dragon_rage.mp3', a: 16.03, b: 80.03, next: ['end', 'wonder'] },
    end: { file: 'dragon_end.mp3', next: ['wonder'], fade: 0.8 },
    autumn: { file: 'Wind_Through_Broken_Stone.mp3', a: 15.94, b: 163.64, next: [], level: 0.66, soft: 1.6 },   // the Emberwood. soft: comes in gently, from its beginning. level: as loud as the others, the file is left as the user made it
    pale: { file: 'Sovereign_of_the_Pale_Path.mp3', a: 9.24, b: 137.24, next: ['wyrm'], level: 0.72, soft: 1.2 } // the Bleeding Dark
  };
  const songFiles = {}, songBuffers = {}; // files stay (small); decoded sound is big, so only what is needed next is kept
  let actx = null, songGain = null, shareGain = null, share = 1, windShare = 1, scene = 'title', voice = null, titleFade = 0;

  function songContext() {
    if (actx) return actx;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch (_) {} // iPhone: the ring switch must not mute it
    actx = new AC(); songGain = actx.createGain();
    songGain.gain.value = ensureBgmAudio().volume; // as loud as the title song (an iPhone reports 1, since it ignores the 0.45)
    songGain.connect(actx.destination); shareGain = actx.createGain(); shareGain.gain.value = share; shareGain.connect(songGain);
    if (!musicOn) actx.suspend().catch(() => {});
    return actx;
  }
  const fetchPart = k => songFiles[k] || (songFiles[k] = fetch(SFX_BASE + CAVE_SONG[k].file)
    .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).catch(e => { delete songFiles[k]; throw e; }));
  const decodePart = k => songBuffers[k] || (songBuffers[k] = fetchPart(k)
    .then(raw => new Promise((yes, no) => { songContext().decodeAudioData(raw.slice(0), yes, no); })).catch(e => { delete songBuffers[k]; throw e; }));
  const preloadCaveSong = () => ['dread', 'collapse', 'wonder'].forEach(k => fetchPart(k).catch(() => {}));
  // Called every frame near the portal: its first note must be ready before it is touched
  let dragonAskAt = 0;
  function preloadDragonSong() {
    if (Date.now() < dragonAskAt || !songContext()) return; dragonAskAt = Date.now() + 3000;
    decodePart('portal').then(() => ['wyrm', 'rage', 'end'].forEach(k => fetchPart(k).catch(() => {}))).catch(() => {});
  }

  function stopVoice(fade) {
    const v = voice; voice = null; if (!v) return; const t = actx.currentTime;
    v.gain.gain.cancelScheduledValues(t); v.gain.gain.setValueAtTime(v.gain.gain.value, t); v.gain.gain.linearRampToValueAtTime(0, t + fade);
    v.src.stop(t + fade + 0.05);
  }
  function startVoice(name, buffer, atLoop, fadeIn, fadeOut) {
    stopVoice(fadeOut);
    const src = actx.createBufferSource(), gain = actx.createGain(), part = CAVE_SONG[name], t = actx.currentTime;
    src.buffer = buffer; if (part.b) { src.loop = true; src.loopStart = part.a; src.loopEnd = part.b; }
    const level = part.level || 1; if (fadeIn > 0) { gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(level, t + fadeIn); } else gain.gain.value = level;
    src.connect(gain); gain.connect(shareGain); src.start(t, atLoop ? part.a : 0); voice = { name, src, gain };
    if (!part.b) src.onended = () => { if (voice && voice.src === src) { voice = null; played = name; } };
  }

  // Called every frame with what should be playing: 'title' or a part of CAVE_SONG (musicScene() in main.js)
  let retryAt = 0, played = ''; // played: a part without a loop that has run out
  function setScene(next) {
    if (next === played) next = 'wonder'; else if (next !== 'wonder') played = '';
    if (next === 'hush') { // a place without a song: only wind and fire
      if (scene !== 'hush') { scene = 'hush'; hushTitle(); if (actx) stopVoice(1.4); decodePart('dread').catch(() => {}); } windOn(true); return;
    }
    windOn(windShare > 0.32 && (next === 'dread' || next === 'autumn')); // on the threshold of a cave you hear both
    if (next === scene && (next === 'title' || (voice && voice.name === next) || Date.now() < retryAt)) return;
    const before = scene, changed = next !== scene; scene = next;
    if (next === 'title') { if (actx) stopVoice(0.6); Object.keys(songBuffers).forEach(k => delete songBuffers[k]); playTitle(changed); return; }
    if (changed) hushTitle();
    if (!songContext()) return;
    retryAt = Date.now() + 2000; // a failed download is asked for again
    const inCave = before === 'dread' || before === 'collapse', hit = next !== 'dread' && (next !== 'wonder' || inCave);
    decodePart(next).then(buffer => {
      if (scene !== next || (voice && voice.name === next)) return;
      if (CAVE_SONG[next].soft) startVoice(next, buffer, false, CAVE_SONG[next].soft, 1.6);
      else if (hit) startVoice(next, buffer, false, 0, CAVE_SONG[next].fade || 0.12); // lands on its drum hit
      else startVoice(next, buffer, next !== 'dread', next === 'dread' ? 0.4 : 1.5, 0.8);
      const keep = [next, ...CAVE_SONG[next].next];
      Object.keys(songBuffers).forEach(k => { if (!keep.includes(k)) delete songBuffers[k]; }); keep.forEach(k => decodePart(k).catch(() => {}));
    }).catch(() => {});
  }

  // Wind in the leaves and a crackling fire, made on the spot. `nearFire`: 0 to 1, how close the campfire is
  let wind = null, nearFire = 0;
  function windOn(on) {
    if (!on) { if (wind) { const w = wind, t = actx.currentTime; wind = null; w.out.gain.setTargetAtTime(0, t, 0.35); setTimeout(() => { try { w.src.stop(); w.sway.stop(); w.out.disconnect(); } catch (_) {} }, 2200); } return; }
    const c = songContext(); if (!c) return; const t = c.currentTime;
    if (!wind) {
      const len = c.sampleRate * 5, buf = c.createBuffer(2, len, c.sampleRate); // brown noise, its end faded over its start so the loop has no seam
      for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch), n = new Float32Array(len + 9000); let v = 0; for (let i = 0; i < n.length; i++) { v = (v + (Math.random() * 2 - 1) * 0.06) * 0.985; n[i] = v; } for (let i = 0; i < len; i++) d[i] = i < 9000 ? n[i] * (i / 9000) + n[len + i] * (1 - i / 9000) : n[i]; }
      const src = c.createBufferSource(), low = c.createBiquadFilter(), gust = c.createGain(), sway = c.createOscillator(), depth = c.createGain(), out = c.createGain();
      src.buffer = buf; src.loop = true; low.type = 'bandpass'; low.frequency.value = 520; low.Q.value = 0.5; gust.gain.value = 0.7; sway.frequency.value = 0.085; depth.gain.value = 0.32; out.gain.value = 0;
      src.connect(low); low.connect(gust); gust.connect(out); out.connect(c.destination); sway.connect(depth); depth.connect(gust.gain); src.start(); sway.start(); wind = { src, sway, out, pop: 0 };
    }
    wind.out.gain.setTargetAtTime(sfxOn ? 0.34 * windShare : 0, t, 0.8);
    if (sfxOn && nearFire > 0.03 && t > wind.pop && c.state === 'running') { // a crackle: a tiny burst of noise
      wind.pop = t + 0.03 + Math.random() * Math.random() * 0.5; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = wind.src.buffer; f.type = 'highpass'; f.frequency.value = 1400 + Math.random() * 2600;
      g.gain.setValueAtTime(nearFire * (0.8 + Math.random() * 2.4), t); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.02 + Math.random() * 0.05); s.connect(f); f.connect(g); g.connect(wind.out); s.start(t, Math.random() * 4); s.stop(t + 0.1);
    }
  }
  // Between two places: how much of the song and of the wind is heard, 0 to 1 (musicScene() in js/main.js, every frame)
  function setShare(song, air) { windShare = air; if (Math.abs(song - share) < 0.004) return; share = song; if (shareGain) shareGain.gain.setTargetAtTime(share, actx.currentTime, 0.25); }
  function playTitle(fromTop) {
    const a = ensureBgmAudio(); clearInterval(titleFade); titleFade = 0; a.volume = TITLE_VOLUME;
    if (!musicOn) return;
    if (fromTop) try { a.currentTime = 0; } catch (_) {}
    a.play().catch(() => {});
  }
  function hushTitle() {
    const a = ensureBgmAudio(); clearInterval(titleFade);
    titleFade = setInterval(() => { const v = a.volume - TITLE_VOLUME / 12; if (v > 0.01 && a.volume <= TITLE_VOLUME) a.volume = v; else { a.pause(); clearInterval(titleFade); titleFade = 0; } }, 50);
  }

  function startBgm() {
    if (!musicOn) return;
    if (scene === 'title') { const a = ensureBgmAudio(); if (a.paused) a.play().catch(() => {}); }
    const c = songContext(); if (c && c.state !== 'running') c.resume().catch(() => {}); // iPhones pause it after a call or a trip to another app
  }

  function unlock() {
    if (phoneFx()) CORE_SFX.forEach(decodeFx); else CORE_SFX.forEach(k => getTemplate(k));
    if (musicOn) startBgm();
  }

  function setMusic(on) {
    musicOn = on;
    if (musicOn) startBgm();
    else { ensureBgmAudio().pause(); if (actx) actx.suspend().catch(() => {}); }
    return musicOn;
  }

  function setSfx(on) {
    sfxOn = on;
    return sfxOn;
  }

  // playAttack() is called as a swing begins. The files start at 0, so the rush of air waits until the blade really comes round, in seconds. 'whoosh', 'dash': at once
  const SWING_AT = { light1: 0.12, light2: 0.14, light3: 0.13, sprint_attack: 0.12, crouch_light: 0.10, jump_light: 0.10, heavy: 0.34, crouch_heavy: 0.28, jump_heavy: 0.14, sprint_heavy: 0.32, special: 0.2, enemy_swing: 0.08 };
  function swing(kind, file, rate = 1) { const go = () => playMp3(file, 0.95, rate * (0.96 + Math.random() * 0.08)), at = SWING_AT[kind]; if (!at) { go(); return; } const n = setTimeout(go, at * 1000); if (kind === 'jump_heavy') diving = n; }
  let diving = 0; // a dive that is down already has no swing left to be heard
  function playAttack(kind) {
    if (!sfxOn) return;
    switch (kind) {
      case 'light1': case 'light2':
        swing(kind, kind);
        break;
      case 'light3': case 'sprint_attack': case 'crouch_light': case 'jump_light': case 'dash':
        swing(kind, 'light3', kind === 'sprint_attack' ? 1.08 : 1);
        break;
      case 'heavy': case 'crouch_heavy': case 'jump_heavy': case 'sprint_heavy': case 'special': case 'enemy_swing': case 'whoosh':
        swing(kind, 'heavy', kind === 'sprint_heavy' ? 1.06 : 1);
        break;
      case 'jump_heavy_land': case 'quake_slam_land':
        clearTimeout(diving); playMp3('hard_landing', 0.95, 0.96 + Math.random() * 0.08);
        break;
      case 'land':
        playMp3('land', 0.9, 0.94 + Math.random() * 0.12);
        break;
      case 'lava_explode':
        playMp3('q10', 0.90, 0.94);
        break;
      case 'fury_slice':
        playMp3('light1', 0.85, 1.05 + Math.random() * 0.14);
        break;
      case 'vine_stab':
        playMp3('light3', 0.88, 0.95);
        break;
      case 'vine_erupt':
        playMp3('q10', 0.90, 1.05);
        break;
      case 'roll':
        playMp3('roll', 0.92, 0.97 + Math.random() * 0.06);
        break;
      case 'jump':
        playMp3('jump', 0.92, 0.98 + Math.random() * 0.04);
        break;
      case 'parry':
        playMp3('parry_try', 0.85, 0.97 + Math.random() * 0.06);
        break;
      case 'parry_success':
        playMp3('parry_success', 1.0, 1.0);
        break;
      case 'block':
        playMp3(Math.random() < 0.5 ? 'block' : 'block2', 0.95, 0.96 + Math.random() * 0.08);
        break;
      case 'heal':
        playMp3('flask', 0.95, 1.0);
        break;
      case 'rest': // at a shrine
        playMp3('heal', 0.95, 1.0);
        break;
      case 'death':
        if (!noBlood) playWorld('blood_gush', 0.94 + Math.random() * 0.12); // the body is heard as it reaches the ground: js/voices.js
        break;
      case 'bow_draw': case 'bow_loose': case 'arrow_hit':
        playMp3(kind, 0.9, 0.96 + Math.random() * 0.08);
        break;
      case 'charged': // a held blow has reached its full strength
        playMp3('charge_ready', 0.9, 1);
        break;
      case 'swap':
        playMp3('swap', 0.9, 0.97 + Math.random() * 0.06);
        break;
      case 'explode':
        playMp3('explode', 1.0, 1.0);
        break;
    }
  }

  function playUnique(sw) { // the sword's number, or a sound by name
    if (!sfxOn) return;
    const map = {
      0: 'q1',
      1: 'q1',
      2: 'q2',
      3: 'q3',
      4: 'q4',
      5: 'q5',
      6: 'q6',
      7: 'q7',
      8: 'q8',
      9: 'q12',
      10: 'shadow_veil',
      11: 'stalagmite',
      12: 'vine_snare',
      13: 'raise_skeleton',
      14: 'q6',
      15: 'ice_shard'
    };
    const key = typeof sw === 'string' ? sw : map[sw];
    if (key) playMp3(key, 0.98, 1.0);
  }

  // opts, mostly from hitFeel() in js/voices.js: shell: a spider's armor. bones: the undead. bone: the dragon. dry: it hits the ground, nobody bleeds.
  // how: 'mace', 'stab', 'blunt' (feet, shield, bow), otherwise a cut. pulled: the point comes out again
  function playHit(hitKind = 'light1', opts = {}) {
    if (!sfxOn) return;
    const heavyKinds = new Set([
      'heavy', 'crouch_heavy', 'jump_heavy', 'sprint_heavy',
      'wave', 'quake', 'stalagmite', 'lava', 'laser', 'spear'
    ]);
    const heavy = hitKind === 'gs' || heavyKinds.has(hitKind), how = opts.how, any = () => 0.93 + Math.random() * 0.14;
    if (hitKind === 'gs' || hitKind === 'bash') { if (!opts.bone) playGs(hitKind === 'gs' ? 'hit' : 'body_slam', any()); } // a greatsword's blow, and his shoulder
    if (opts.bone) { playWyrm('hit', 0.92 + Math.random() * 0.2); if (heavy) playMp3('hit_heavy', 0.6, 0.9); } // steel on dragon bone
    else if (opts.dry) playMp3(heavy ? 'hit_heavy' : 'hit_light', 0.95);
    else if (opts.shell) { playWorld('shell_hit', any()); if (heavy && hitKind !== 'gs') playMp3('hit_heavy', 0.98, 1.0); }
    else if (opts.bones) { if (hitKind !== 'bash') playWorld(heavy || how === 'mace' ? 'bone_break' : 'bone_hit', any()); if (heavy && Math.random() < 0.5) bloodSplat(any()); }
    else if (how === 'blunt') playGs('body_slam', any());
    else if (hitKind !== 'bash') { // flesh
      if (how === 'stab') { playWorld('stab_in', any()); if (opts.pulled && Math.random() < 0.6) setTimeout(() => playWorld('blade_out', any()), 190); }
      else if (hitKind !== 'gs') playWorld(how === 'mace' ? 'crush' : heavy ? 'flesh_heavy' : 'flesh_light', how === 'mace' && !heavy ? any() * 1.1 : any());
      if (Math.random() < (heavy ? 0.7 : 0.25)) bloodSplat(any());
    }
    if (opts.redLightning) playMp3('q2', 0.55, 1.15);
    if (opts.fire) playMp3('q6', 0.50, 1.12);
  }

  return { setFire: v => { nearFire = v; }, loadWyrm, loadGs, playGs, gsNumber, playWyrm, hushWyrm, playVoice, playWorld, unlock, startBgm, setMusic, setScene, setShare, preloadCaveSong, preloadDragonSong, setSfx, playAttack, playUnique, playHit, isMusicOn: () => musicOn, isSfxOn: () => sfxOn, playing: () => ({ scene, part: voice && voice.name, title: Boolean(bgmAudio && !bgmAudio.paused), ctx: actx && actx.state }) };
})();
