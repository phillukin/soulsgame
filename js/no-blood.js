'use strict';

// NO-BLOOD: the switch in the options (user's choice: blood only. Bodies still burst apart, and the Bleeding Dark keeps its walls of flesh, but not the blood painted on them).
// With it on, everything that bled gives off black fog and smoke instead. Nothing else in the game knows about it: the same code makes the same particles and stains, and only here and where
// they are drawn (js/combat-ik.js, js/crimson.js) do they turn into smoke. So the Blood Harvest mace still fills up: it drinks the smoke.
// Kept per device (NO_BLOOD_KEY), not in the save, and never sent: every player sees what he chose.
const NO_BLOOD_KEY = 'ashen_duel_no_blood';
let noBlood = false; try { noBlood = localStorage.getItem(NO_BLOOD_KEY) === '1'; } catch (_) {}
const BLOOD_REDS = new Set(['#c92a2a', '#a81414', '#8f0f0f', '#d01822', '#c4141c', '#a81212', '#7a0909', '#7c0d0d']); // the reds that mean blood, not fire or magic
const sooty = c => (noBlood ? c.replace(/^rgba\(\d+,\d+,\d+/, 'rgba(12,11,16') : c); // a stain painted in code: black instead of red

// The user's pictures of blood, each turned into a drift of black fog of the same shape. Put back when the switch goes off
const BLOOD_ART = { blood_puddle: 'fog', blood_splatter_1: 'fog', blood_splatter_2: 'fog', blood_stain: 'fog', mart_4: 'ink', mart_12: 'ink', mart_13: 'ink' }, bloodKept = {};
function smokeCopy(img, how) {
  const w = img.width, h = img.height, c = makeCanvas(w, h), x = c.getContext('2d');
  if (how === 'ink') { x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(10,9,14,0.80)'; x.fillRect(0, 0, w, h); return c; }
  const s = makeCanvas(Math.max(6, w / 16), Math.max(4, h / 16)), q = s.getContext('2d'); q.imageSmoothingQuality = 'high'; q.drawImage(img, s.width * 0.1, s.height * 0.12, s.width * 0.8, s.height * 0.76); // small and back up again: soft edges
  q.globalCompositeOperation = 'source-in'; q.fillStyle = '#08080c'; q.fillRect(0, 0, s.width, s.height); x.imageSmoothingQuality = 'high'; x.globalAlpha = 0.85; x.drawImage(s, 0, 0, w, h); return c;
}
function syncBloodArt() { // every frame: pictures arrive whenever their pack does
  for (const k in BLOOD_ART) {
    const img = spriteParts[k]; if (!img) continue;
    if (noBlood && !img.smoke) { bloodKept[k] = img; const c = smokeCopy(img, BLOOD_ART[k]); c.smoke = true; spriteParts[k] = c; } else if (!noBlood && img.smoke) spriteParts[k] = bloodKept[k];
  }
}
function setNoBlood(on) {
  noBlood = on; try { localStorage.setItem(NO_BLOOD_KEY, on ? '1' : '0'); } catch (_) {}
  syncBloodArt(); for (const k in stampCv) if (['mist', 'drop', 'wound', 'bloodfall', 'redmote'].includes(k) || k.startsWith('flash')) delete stampCv[k]; // painted anew in the other color
  for (const k in bloodyBlades) delete bloodyBlades[k]; redBlade.img = redMace.img = null; sealArt = null; passagePaint = null; lipArt.clear(); // the blood is painted into the cave's walls and floors
  particles.forEach(p => { if (isBloodBit(p)) p.life = 0; }); bloodDecals.length = 0; syncNoBlood();
}
const isBloodBit = p => p.kind === 'blood' || p.isBlood || p.kind === 'mist' || BLOOD_REDS.has(p.color);

// ---- Smoke: three soft puffs, stamped, so it costs no more than the drops it stands for ----
const smokeStamp = i => stamp('smoke' + i, 64, 64, x => { let sd = 31 + i * 17; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let n = 0; n < 7; n++) { const px = 32 + (rnd() - 0.5) * 24, py = 32 + (rnd() - 0.5) * 24, r = 10 + rnd() * 12, g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, 'rgba(9,8,13,0.42)'); g.addColorStop(1, 'rgba(9,8,13,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); } });
function drawSmokeBit(p) {
  const a = clamp(p.life / p.maxLife, 0, 1), r = p.kind === 'mist' ? p.size * (2.9 - a * 1.2) : (6 + p.size * 3.2) * (1.9 - a);
  ctx.globalAlpha = Math.min(1, a * 1.5) * 0.62; ctx.drawImage(smokeStamp((p.size * 7 | 0) % 3), p.x - r, p.y - r, r * 2, r * 2);
}
// It is thrown out like blood, slows down in the air, and drifts up. What reaches the ground, or fades low over it, lies there as fog for a while
function stepSmokeBit(p, dt) {
  const d = Math.pow(0.035, dt); p.vx *= d; p.vy = p.vy * d - 60 * dt; p.x += p.vx * dt; p.y += p.vy * dt; const fl = typeof p.floor === 'number' ? p.floor : groundY; if (p.y > fl) { p.y = fl; p.vy = -Math.abs(p.vy) * 0.2; }
  p.life -= dt * 0.8; if (p.life <= 0 && p.kind === 'blood' && fl - p.y < 260 && Math.random() < 0.6 && bloodDecals.length < (mobileGfx ? 60 : 110)) bloodDecals.push({ drop: true, x: p.x, y: fl, w: p.size * (3 + Math.random() * 4), h: p.size * 1.3, life: 4.5, maxLife: 4.5, grow: 0.5 });
}
function drawFogDecal(d, w, fade) { const W2 = 26 + w * 2.6, H2 = W2 * 0.30, t = d.maxLife - d.life; ctx.globalAlpha = 0.62 * fade * Math.min(1, t * 3); ctx.drawImage(smokeStamp(Math.abs(d.x | 0) % 3), d.x - W2 / 2 + Math.sin(t * 0.8 + d.x) * 4, d.y - H2 * 0.72 - t * 1.5, W2, H2); ctx.globalAlpha = 1; }

const btnNoBlood = document.getElementById('btnNoBlood');
function syncNoBlood() { btnNoBlood.textContent = 'No Blood: ' + (noBlood ? 'ON' : 'OFF'); btnNoBlood.classList.toggle('active', noBlood); btnNoBlood.setAttribute('aria-pressed', noBlood); }
btnNoBlood.addEventListener('click', () => setNoBlood(!noBlood)); syncNoBlood();
