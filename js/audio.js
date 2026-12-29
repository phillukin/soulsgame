'use strict';

// AUDIO: sfx/ MP3s and background music.

// =========================================================================
// 0. WEB AUDIO ENGINE — SIMON'S THEME-INSPIRED GOTHIC BGM & COMBAT SFX
// =========================================================================
const AUDIO = (() => {
  let musicOn = true;
  let sfxOn = true;
  let bgmAudio = null;

  const SFX_BASE = 'sfx/';
  const sfxPool = Object.create(null);

  const SFX_FILES = {
    block: 'sfx_block.mp3',
    explode: 'sfx_explode.mp3',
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
    q15: 'sfx_q13_thunder_strike.mp3' // no Q15 file; shares thunder strike
  };

  // The dragon's own sounds. Not fetched with the rest at the start: loadWyrm() gets them as the player reaches the gate before him.
  // Each file is already cut to its attack and balanced against the others, because iPhones ignore `volume`.
  const WYRM_SFX = ['rumble', 'burst', 'roar', 'claw_raise', 'claw_slam', 'bite_windup', 'bite_snap', 'fire_charge', 'fire_breath', 'rear_up', 'ground_slam', 'shockwave', 'rock_fall', 'hit', 'stunned', 'death'];
  const CORE_SFX = Object.keys(SFX_FILES);
  WYRM_SFX.forEach(k => { SFX_FILES['wyrm_' + k] = `sfx_wyrm_${k}.mp3`; });
  const loadWyrm = () => WYRM_SFX.forEach(k => { const el = getTemplate('wyrm_' + k); if (el.readyState === 0 && el.networkState !== 2) el.load(); });
  const wyrmVoices = new Set(); // still sounding, so an attack that is broken off can be silenced
  function playWyrm(name, rate = 1, volume = 1) { const n = playMp3('wyrm_' + name, volume, rate); if (!n) return; const v = { name, n }; wyrmVoices.add(v); n.addEventListener('ended', () => wyrmVoices.delete(v), { once: true }); }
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

  function playMp3(key, volume = 0.9, rate = 1.0) {
    if (!sfxOn) return;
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
      bgmAudio.volume = 0.45;
      bgmAudio.preload = 'auto';
    }
    return bgmAudio;
  }

  function startBgm() {
    const a = ensureBgmAudio();
    if (!musicOn) return;
    a.play().catch(() => {});
  }

  function unlock() {
    CORE_SFX.forEach(k => getTemplate(k));
    if (musicOn) startBgm();
  }

  function setMusic(on) {
    musicOn = on;
    const a = ensureBgmAudio();
    if (musicOn) a.play().catch(() => {});
    else a.pause();
    return musicOn;
  }

  function setSfx(on) {
    sfxOn = on;
    return sfxOn;
  }

  function playAttack(kind) {
    if (!sfxOn) return;
    switch (kind) {
      case 'light1':
        playMp3('light1', 0.92, 1.0);
        break;
      case 'light2':
        playMp3('light2', 0.92, 1.0);
        break;
      case 'light3':
      case 'sprint_attack':
      case 'crouch_light':
      case 'jump_light':
        playMp3('light3', 0.95, kind === 'sprint_attack' ? 1.08 : 1.0);
        break;
      case 'heavy':
      case 'crouch_heavy':
      case 'jump_heavy':
      case 'sprint_heavy':
      case 'special':
      case 'enemy_swing':
        playMp3('heavy', 0.96, kind === 'sprint_heavy' ? 1.06 : 1.0);
        break;
      case 'jump_heavy_land':
      case 'quake_slam_land':
        playMp3('hit_heavy', 0.95, 0.92);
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
        playMp3('block', 0.85, 1.22);
        break;
      case 'parry_success':
        playMp3('parry_success', 1.0, 1.0);
        break;
      case 'block':
        playMp3('block', 0.95, 1.0);
        break;
      case 'heal':
        playMp3('heal', 0.95, 1.0);
        break;
      case 'death':
        playMp3('hit_heavy', 0.95, 0.78);
        break;
      case 'explode':
        playMp3('explode', 1.0, 1.0);
        break;
    }
  }

  function playUnique(sw) {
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
      10: 'q9',
      11: 'q11',
      12: 'q10',
      13: 'q14',
      14: 'q6',
      15: 'q13'
    };
    const key = map[sw];
    if (key) playMp3(key, 0.98, 1.0);
  }

  function playHit(hitKind = 'light1', opts = {}) {
    if (!sfxOn) return;
    const heavyKinds = new Set([
      'heavy', 'crouch_heavy', 'jump_heavy', 'sprint_heavy',
      'wave', 'quake', 'stalagmite', 'lava', 'laser'
    ]);
    if (opts.bone) { playWyrm('hit', 0.92 + Math.random() * 0.2); if (heavyKinds.has(hitKind)) playMp3('hit_heavy', 0.6, 0.9); } // steel on dragon bone
    else if (heavyKinds.has(hitKind)) {
      playMp3('hit_heavy', 0.98, 1.0);
    } else {
      playMp3('hit_light', 0.95, hitKind === 'fury' ? (0.98 + (opts.step || 1) * 0.05) : 1.0);
    }
    if (opts.redLightning) playMp3('q2', 0.55, 1.15);
    if (opts.fire) playMp3('q6', 0.50, 1.12);
  }

  return { loadWyrm, playWyrm, hushWyrm, unlock, startBgm, setMusic, setSfx, playAttack, playUnique, playHit, isMusicOn: () => musicOn, isSfxOn: () => sfxOn };
})();
