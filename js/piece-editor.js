'use strict';

// SELECT PIECE (in the Frame Viewer): take one piece of the character shown, move, turn or flip it, and get the prompt that asks for exactly that (the user asked for it).
//
// HOW IT WORKS
//   Figures draw every piece through onPiece(id, x, y, rot, draw) (js/combat-ik.js): (x, y) is its joint, rot the angle of its picture. Creatures and the Dragon Form are one piece, `body`.
//   Only while the viewer draws the one on show, `pieceDesk` is `desk`: draw() notes every piece and lays the user's change over it. The game never sets it.
//   LOOSE: the piece alone is shifted by dx, dy and turned by rot about its joint, in the space its onPiece() call is made in.
//   JOINED: the change goes into the pose instead, before the figure is put together: pose() and limb() move the hand or foot, and the elbow or knee follows. JOINED_TAKES says what a piece passes on.
//   Flips mirror the picture about its own middle (cx, cy, measured from the joint along the picture).
//   Changes belong to ONE frame of one clip (user's choice): desk.all[clip][frame][id]. They are kept until the page is reloaded and shown only while Select Piece is on.
//   To be taken hold of, a frame must be the one the simulation stands at (picking()): then it can be drawn again and again with the change in it.
const desk = { on: false, all: {}, recs: new Map(), layer: [0, 0], frame: -1, pick: null, miss: {}, loose: false, grab: null, hover: null, stale: false, dirty: false, undo: [], who: null, view: null };
const PIECE_NAMES = {
  body: 'Whole Picture', head: 'Head', chest: 'Chest', hips: 'Hips', weapon: 'Weapon', shield: 'Shield', forearm_near: 'Near Hand and Forearm', forearm_far: 'Far Hand and Forearm', upper_arm_near: 'Near Upper Arm', upper_arm_far: 'Far Upper Arm',
  thigh_near: 'Near Thigh', thigh_far: 'Far Thigh', shin_near: 'Near Shin', shin_far: 'Far Shin', boot_near: 'Near Foot', boot_far: 'Far Foot',
  wyrm_torso: 'Body', wyrm_skull: 'Skull', wyrm_jaw: 'Jaw', wyrm_upper_near: 'Near Upper Arm', wyrm_fore_near: 'Near Forearm', wyrm_claw_near: 'Near Claw', wyrm_upper_far: 'Far Upper Arm', wyrm_fore_far: 'Far Forearm', wyrm_claw_far: 'Far Claw'
};
const pieceName2 = id => PIECE_NAMES[id] || (/^wyrm_neck/.test(id) ? 'Neck Bone ' + id.slice(9) : titleCase(id.replace(/_/g, ' ')));
// m: its shift, r: its turn goes into the pose when joined. What is missing stays on the picture alone
const JOINED_TAKES = { chest: 'mr', hips: 'm', weapon: 'mr', shield: 'm', forearm_near: 'mr', forearm_far: 'mr', shin_near: 'mr', shin_far: 'mr', boot_near: 'mr', boot_far: 'mr' };
const JOINED_SAYS = { chest: 'hips and arms go along, the feet stay', hips: 'the upper body goes along, the feet stay', weapon: 'the hand holding it goes along', shield: 'the far hand goes along', forearm_near: 'the arm bends to follow, the weapon stays in the hand', forearm_far: 'the arm bends to follow', shin_near: 'the leg bends to follow', shin_far: 'the leg bends to follow', boot_near: 'the leg bends to follow', boot_far: 'the leg bends to follow' };
const bowInHand = () => Boolean(desk.who && desk.who.gear && !desk.who.kind && holds(desk.who) === 'bow');
const takes = id => (id === 'weapon' && bowInHand() ? 'm' : JOINED_TAKES[id] || '');

const clipKey = () => JSON.stringify([viewer.model, viewer.anim, isHero(modelNow()) ? viewer.gear : 0, targetOn()]);
const clipEdits = () => desk.all[clipKey()] || (desk.all[clipKey()] = {});
const frameEdits = (n = viewer.at) => clipEdits()[n] || {};
const blankEdit = () => ({ dx: 0, dy: 0, rot: 0, fx: false, fy: false, cx: 0, cy: 0, loose: false });
const isBlank = e => !e || (Math.abs(e.dx) < 0.005 && Math.abs(e.dy) < 0.005 && Math.abs(e.rot) < 0.0002 && !e.fx && !e.fy);
const isLoose = (id, e) => !takes(id) || e.loose;
const picking = () => desk.on && viewer.known && !viewer.playing && !viewer.trouble;
const settled = () => picking() && viewer.head === viewer.at && viewer.kept.has(viewer.at) && desk.frame === viewer.at;

// =========================================================================
// WHILE A FIGURE IS DRAWN
// =========================================================================
// What is left to do on the picture itself: [dx, dy, rot]
function leftOver(id, e) { const t = isLoose(id, e) ? '' : takes(id); return [t.includes('m') ? 0 : e.dx, t.includes('m') ? 0 : e.dy, t.includes('r') ? 0 : e.rot]; }
function layPiece(id, x, y, rot, e, draw) {
  if (isBlank(e)) { draw(); return; }
  const [dx, dy, r] = leftOver(id, e); ctx.save(); ctx.translate(x + dx, y + dy); ctx.rotate(rot + r);
  if (e.fx || e.fy) { ctx.translate(e.cx, e.cy); ctx.scale(e.fx ? -1 : 1, e.fy ? -1 : 1); ctx.translate(-e.cx, -e.cy); }
  ctx.rotate(-rot); ctx.translate(-x, -y); try { draw(); } finally { ctx.restore(); }
}
desk.edits = {};
desk.draw = (id, x, y, rot, draw) => {
  if (desk.noting) {
    const had = desk.recs.get(id); if (had) had.draws.push(draw);
    else { const m = ctx.getTransform(); if (ctx.canvas === bodyCv) { m.e += desk.layer[0]; m.f += desk.layer[1]; } desk.recs.set(id, { id, x, y, rot, m, draws: [draw] }); }
  }
  layPiece(id, x, y, rot, desk.edits[id], draw);
};
const joinedEdit = id => { const e = desk.edits[id]; return e && !isBlank(e) && !isLoose(id, e) ? e : null; };
function pulled(ids, turner, arm) { // where a hand or foot is wanted
  const t = joinedEdit(turner), r = t ? t.rot : 0, c = Math.cos(r), s = Math.sin(r), vx = arm.ex - arm.jx, vy = arm.ey - arm.jy; let x = arm.jx + vx * c - vy * s, y = arm.jy + vx * s + vy * c;
  ids.forEach(id => { const e = joinedEdit(id); if (e) { x += e.dx; y += e.dy; } }); return [x, y];
}
const LIMB_OF = { arm_far: ['forearm_far', 'shield'], leg_near: ['shin_near', 'boot_near'], leg_far: ['shin_far', 'boot_far'] };
desk.limb = (name, arm, x, y, l1, l2, bend) => {
  const ids = name === 'arm_far' && bowInHand() ? [...LIMB_OF[name], 'weapon'] : LIMB_OF[name]; if (!ids.some(joinedEdit)) return arm;
  const [tx, ty] = pulled(ids, ids[0], arm), out = solve2BoneIK(x, y, tx, ty, l1, l2, bend); ids.forEach(id => { desk.miss[id] = [tx - out.ex, ty - out.ey]; }); return out;
};
desk.pose = (ch, p) => {
  const q = { ...p }, chest = joinedEdit('chest'), hips = joinedEdit('hips');
  [chest, hips].forEach(e => { if (e) for (const k of ['hip', 'bgHand', 'fgHand']) { q[k + 'X'] = (q[k + 'X'] || 0) + e.dx; q[k + 'Y'] = (q[k + 'Y'] || 0) + e.dy; } });
  if (chest) q.torsoLean += chest.rot;
  const bn = joinedEdit('boot_near'), bf = joinedEdit('boot_far'); if (bn) q.fgFootAng += bn.rot; if (bf) q.bgFootAng += bf.rot;
  const ids = bowInHand() ? ['forearm_near'] : ['forearm_near', 'weapon'];
  if (ids.some(joinedEdit)) {
    const u = solveSwordArm(q, false), [tx, ty] = pulled(ids, 'forearm_near', u.arm), turn = ids.reduce((a, id) => a + (joinedEdit(id) ? joinedEdit(id).rot : 0), 0);
    Object.assign(q, { usePolarArm: 0, fgHandX: tx, fgHandY: ty, swordAng: u.phi + turn }); const got = solveSwordArm(q, false).arm; ids.forEach(id => { desk.miss[id] = [tx - got.ex, ty - got.ey]; });
  }
  return q;
};
// The layer a figure is painted on reaches as far as the screen does, so a piece can be put anywhere. No further: zoomed in it would be huge
desk.box = (B, ch) => {
  const M = ctx.getTransform(), c = ctx.canvas, k = Math.abs(M.a) || 1; if (c === scratch && c.width <= 64) return B; const at = (v, most) => Math.min(most, v) + 4;
  return { l: Math.max(B.l, at(ch.x + M.e / k, 2400)), r: Math.max(B.r, at((c.width - M.e) / k - ch.x, 2400)), t: Math.max(B.t, at(ch.y + M.f / k, 2400)), b: Math.max(B.b, at((c.height - M.f) / k - ch.y, 1200)) };
};
// Around the drawing of the one on show (drawStage()). `real`: onto a picture that will be seen
function withDesk(who, f) {
  const c = ctx.canvas, real = c !== scratch && viewer.head === viewer.at; if (!desk.on) { f(); return; }
  desk.who = who; desk.edits = frameEdits(viewer.head); desk.noting = real && picking(); desk.miss = {}; if (desk.noting) { desk.recs = new Map(); desk.boxes = new Map(); desk.frame = viewer.head; }
  pieceDesk = desk; try { f(); } finally { pieceDesk = null; } if (desk.noting) noteEnds();
}
function noteEnds() { // where every changed piece ended up, for the prompt
  for (const id in desk.edits) { const e = desk.edits[id], r = desk.recs.get(id); if (!r) continue; const [dx, dy, t] = leftOver(id, e); e.end = [r.x + dx, r.y + dy, r.rot + t]; e.fwd = forwardOf(r); e.cw = turnOf(r); e.says = id === 'weapon' && bowInHand() ? 'the far hand holding it goes along' : JOINED_SAYS[id]; }
}
const turnOf = r => (r.m.a * r.m.d - r.m.b * r.m.c < 0 ? -1 : 1); // mirrored: a turn to the right in there is one to the left on the screen
const forwardOf = r => (turnOf(r) < 0 || r.id !== 'body' ? 1 : desk.who.facing);

// The frame once more, with the changes as they are now. Nothing moves on meanwhile
function redrawPieces() {
  const v = viewer, c = v.kept.get(v.at), seed = v.seed; if (!c || v.head !== v.at) return;
  inSim(() => drawStage(c.getContext('2d'), c.width, c.height)); v.seed = seed; desk.stale = false; desk.dirty = true; v.shown = null;
}
// Called every frame by viewerFrame()
function deskFrame() {
  if (!desk.on) return; if (desk.stale && settled()) redrawPieces();
  const key = settled() ? viewer.at + clipKey() : ''; if (key !== desk.key) { desk.key = key; viewer.shown = null; if (key) listPieces(); syncDesk(); }
}

// =========================================================================
// FINDING PIECES ON THE PICTURE
// =========================================================================
const probe = document.createElement('canvas'), probeCtx = probe.getContext('2d', { willReadFrequently: true });
function onProbe(w, h, f) { const keep = ctx, seed = viewer.seed; probe.width = w; probe.height = h; ctx = probeCtx; try { inSim(f); } finally { ctx = keep; viewer.seed = seed; } return probeCtx.getImageData(0, 0, w, h).data; }
function pieceHit(r, x, y) { // is there any of it under this point of the picture?
  const d = onProbe(5, 5, () => { ctx.setTransform(r.m.a, r.m.b, r.m.c, r.m.d, r.m.e - x + 2.5, r.m.f - y + 2.5); layPiece(r.id, r.x, r.y, r.rot, desk.edits[r.id], () => r.draws.forEach(f => f())); });
  for (let i = 3; i < d.length; i += 4) if (d[i] > 70) return true; return false;
}
function pieceAt(x, y) { let hit = null; for (const r of [...desk.recs.values()].reverse()) if (pieceHit(r, x, y)) { hit = r.id; break; } return hit; }
// Its outline along its own picture, from the joint: [x0, y0, x1, y1], or null when nothing of it is drawn
function pieceBox(id) {
  if (desk.boxes.has(id)) return desk.boxes.get(id); const r = desk.recs.get(id); if (!r) return null;
  const R = /^wyrm/.test(id) ? 3000 : id === 'body' ? 800 : 400, N = 500, k = N / (2 * R), d = onProbe(N, N, () => { ctx.setTransform(k, 0, 0, k, N / 2, N / 2); ctx.rotate(-r.rot); ctx.translate(-r.x, -r.y); r.draws.forEach(f => f()); });
  let x0 = N, y0 = N, x1 = -1, y1 = -1; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (d[(y * N + x) * 4 + 3] > 90) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const b = x1 < 0 ? null : [x0 / k - R, y0 / k - R, (x1 + 1) / k - R, (y1 + 1) / k - R]; desk.boxes.set(id, b); return b;
}
const through = (m, x, y) => [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f];
function pieceShape(id) { // on the picture: corners, joint, and the handle it is turned by
  const r = desk.recs.get(id), b = r && pieceBox(id); if (!b) return null; const e = desk.edits[id] || blankEdit(), [dx, dy, t] = leftOver(id, e), a = r.rot + t, c = Math.cos(a), s = Math.sin(a), jx = r.x + dx, jy = r.y + dy;
  const at = (x, y) => through(r.m, jx + x * c - y * s, jy + x * s + y * c), px = desk.px || 1;
  const quad = [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(([x, y]) => at(x, y)), joint = at(0, 0), mid = at((b[0] + b[2]) / 2, (b[1] + b[3]) / 2);
  let ux = mid[0] - joint[0], uy = mid[1] - joint[1], far = Math.hypot(ux, uy); if (far < 4) { ux = 0; uy = -1; far = 1; } ux /= far; uy /= far; if (id === 'body') { ux = 0; uy = -1; }
  const out = Math.max(...quad.map(q => (q[0] - joint[0]) * ux + (q[1] - joint[1]) * uy)) + 34 * px; return { quad, joint, handle: [joint[0] + ux * out, joint[1] + uy * out] };
}
// Over the shown picture, from paintViewer()
function drawDesk(c) {
  if (!desk.on || !settled()) return; const px = desk.px = canvas.width / (canvas.clientWidth || 1);
  const ring = (id, col, w) => { const S = pieceShape(id); if (!S) return null; for (const [s, l] of [['rgba(0,0,0,0.65)', w + 2], [col, w]]) { c.strokeStyle = s; c.lineWidth = l * px; c.beginPath(); S.quad.forEach((q, i) => c[i ? 'lineTo' : 'moveTo'](...q)); c.closePath(); c.stroke(); } return S; };
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.lineJoin = 'round'; if (desk.hover && desk.hover !== desk.pick && !desk.grab) ring(desk.hover, 'rgba(255,255,255,0.7)', 1);
  const S = desk.pick && ring(desk.pick, '#ffc65c', 1.5);
  if (S) {
    for (const [s, l] of [['rgba(0,0,0,0.65)', 3.5], ['#ffc65c', 1.5]]) { c.strokeStyle = s; c.lineWidth = l * px; c.beginPath(); c.moveTo(...S.joint); c.lineTo(...S.handle); c.stroke(); }
    c.fillStyle = '#ffc65c'; c.strokeStyle = '#1a1206'; c.lineWidth = 2 * px; c.beginPath(); c.arc(...S.handle, 9 * px, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(...S.joint, 4 * px, 0, 7); c.fill(); c.stroke();
  }
  c.restore();
}

// =========================================================================
// CHANGING THEM
// =========================================================================
const editOf = id => { const f = clipEdits()[viewer.at] || (clipEdits()[viewer.at] = {}); if (!f[id]) f[id] = { ...blankEdit(), loose: desk.loose }; desk.edits = f; return f[id]; };
const currentEdit = () => frameEdits()[desk.pick] || null;
function remember() { const s = JSON.stringify(clipEdits()), key = clipKey(), l = desk.undo[desk.undo.length - 1]; if (l && l.s === s && l.key === key) return; desk.undo.push({ key, s }); if (desk.undo.length > 100) desk.undo.shift(); }
function undoPiece() { let u; while ((u = desk.undo.pop())) if (u.key === clipKey() && u.s !== JSON.stringify(clipEdits())) { desk.all[u.key] = JSON.parse(u.s); forgetOthers(); break; } changed(); }
function forgetOthers() { for (const n of [...viewer.kept.keys()]) if (n !== viewer.at) { viewer.spare.push(viewer.kept.get(n)); viewer.kept.delete(n); } }
function changed() { desk.stale = true; syncDesk(); }
function settleEdit() { // a hand cannot be pulled further than the arm is long: what was too much is taken back, so that the numbers are true
  if (desk.stale && settled()) redrawPieces(); const f = frameEdits(), e = f[desk.pick], m = desk.miss[desk.pick]; if (e && m && !isLoose(desk.pick, e) && Math.hypot(...m) > 0.02) { e.dx -= m[0]; e.dy -= m[1]; changed(); }
  for (const id in f) if (isBlank(f[id])) delete f[id]; if (!Object.keys(f).length) delete clipEdits()[viewer.at]; syncDesk();
}
function alter(f) { if (!desk.pick || !settled() || !desk.recs.has(desk.pick)) return; remember(); f(editOf(desk.pick), desk.recs.get(desk.pick)); changed(); settleEdit(); }
const nudge = (x, y) => alter((e, r) => { const [a, b] = inward(r, x, y), n = Math.hypot(a, b) || 1; e.dx += a / n; e.dy += b / n; });
const turnBy = deg => alter((e, r) => { e.rot = wrapPi(e.rot + deg * Math.PI / 180 * turnOf(r)); });
const flipPiece = k => alter(e => { const b = pieceBox(desk.pick); if (!b) return; if (!e.fx && !e.fy) { e.cx = (b[0] + b[2]) / 2; e.cy = (b[1] + b[3]) / 2; } e[k] = !e[k]; });
const inward = (r, x, y) => { const { a, b, c, d } = r.m, D = a * d - b * c; return [(d * x - c * y) / D, (a * y - b * x) / D]; }; // a way on the picture, in the piece's own space
function choosePiece(id) { desk.pick = id; const e = currentEdit(); if (e) desk.loose = e.loose; viewer.shown = null; syncDesk(); }
function setLoose(on) { desk.loose = on; if (currentEdit()) alter(e => { e.loose = on; }); syncDesk(); }

// ---- Mouse and finger: [x, y] on the picture ----
function onPicture(e) { const r = canvas.getBoundingClientRect(); return turnedPage() ? [(e.clientY - r.top) / r.height * canvas.width, (r.right - e.clientX) / r.width * canvas.height] : [(e.clientX - r.left) / r.width * canvas.width, (e.clientY - r.top) / r.height * canvas.height]; }
function deskDown(e) { // true: it is ours, the view stays where it is
  if (!desk.on || e.button) return false; if (!settled()) return picking(); const p = onPicture(e), px = desk.px || 1, S = desk.pick && pieceShape(desk.pick);
  if (S && Math.hypot(p[0] - S.handle[0], p[1] - S.handle[1]) < (e.pointerType === 'touch' ? 24 : 14) * px) { remember(); const ed = editOf(desk.pick); desk.grab = { turn: true, at: Math.atan2(p[1] - S.joint[1], p[0] - S.joint[0]), joint: S.joint, rot: ed.rot, moved: false }; return true; }
  const top = pieceAt(...p), held = desk.pick && desk.recs.has(desk.pick) && pieceHit(desk.recs.get(desk.pick), ...p), id = held ? desk.pick : top; if (!id) return false;
  if (id !== desk.pick) choosePiece(id); const had = frameEdits()[id] || blankEdit(); desk.grab = { from: p, dx: had.dx, dy: had.dy, top, moved: false }; return true;
}
function deskMove(e) {
  const g = desk.grab; if (!g) { if (desk.on && settled() && !viewer.drag && e.pointerType === 'mouse') { const p = onPicture(e), S = desk.pick && pieceShape(desk.pick), h = pieceAt(...p), grip = S && Math.hypot(p[0] - S.handle[0], p[1] - S.handle[1]) < 14 * (desk.px || 1); if (h !== desk.hover) { desk.hover = h; viewer.shown = null; } fv('fvStage').style.cursor = grip || h ? 'pointer' : ''; } return; }
  const r = desk.recs.get(desk.pick); if (!r || !settled()) return; const p = onPicture(e);
  if (g.turn) { const ed = editOf(desk.pick); let a = wrapPi(Math.atan2(p[1] - g.joint[1], p[0] - g.joint[0]) - g.at); if (e.shiftKey) a = Math.round(a / (Math.PI / 36)) * Math.PI / 36; g.moved = true; ed.rot = wrapPi(g.rot + a * turnOf(r)); changed(); return; }
  let x = p[0] - g.from[0], y = p[1] - g.from[1]; if (!g.moved && Math.hypot(x, y) < 3 * (desk.px || 1)) return; if (!g.moved) { remember(); g.moved = true; } if (e.shiftKey) { if (Math.abs(x) > Math.abs(y)) y = 0; else x = 0; }
  const ed = editOf(desk.pick), [dx, dy] = inward(r, x, y); ed.dx = g.dx + dx; ed.dy = g.dy + dy; changed();
}
function deskUp() { const g = desk.grab; if (!g) return; desk.grab = null; if (!g.moved && g.top && g.top !== desk.pick) choosePiece(g.top); settleEdit(); viewer.shown = null; }

// =========================================================================
// THE PROMPT AND THE PANEL
// =========================================================================
const deskNum = (v, d = 1) => { const n = Number(v.toFixed(d)); return Object.is(n, -0) ? 0 : n; }, DEG_OF = 180 / Math.PI;
function gearWords() {
  const m = modelNow(), g = isHero(m) ? viewer.gear : viewer.foe && viewer.foe.gear; if (!g) return ''; const w = [`weapon ${g.sword || 0} ${weaponName(g.sword || 0)}`, g.shield && g.shield !== 'none' && `shield ${g.shield}`, g.helmet ? `helmet ${g.helmet}` : g.head && `head ${g.head}`, `chest ${g.chest}, arms ${g.arms}, legs ${g.legs}`]; return ` (${w.filter(Boolean).join(', ')})`;
}
function editWords(id, e) {
  const out = [], fwd = deskNum(e.dx * (e.fwd || 1)), up = deskNum(-e.dy), deg = deskNum(e.rot * DEG_OF * (e.cw || 1)), loose = isLoose(id, e);
  const go = [fwd && `${Math.abs(fwd)} px ${fwd > 0 ? 'forward' : 'back'}`, up && `${Math.abs(up)} px ${up > 0 ? 'up' : 'down'}`].filter(Boolean); if (go.length) out.push('Move it ' + go.join(' and ') + '.');
  if (deg) out.push(`Turn it ${Math.abs(deg)} degrees ${deg > 0 ? 'clockwise' : 'counterclockwise'}, as seen in the Frame Viewer, about its joint.`);
  if (e.fx) out.push('Flip its picture left to right.'); if (e.fy) out.push('Flip its picture upside down.');
  out.push(loose ? (takes(id) ? 'Loose: move only this piece, everything else stays.' : 'Only this piece moves, everything else stays.') : `Joined: ${e.says || JOINED_SAYS[id]}.`);
  const q = [`dx ${deskNum(e.dx, 2)}`, `dy ${deskNum(e.dy, 2)}`, `rot ${deskNum(e.rot, 4)}`]; if (e.fx || e.fy) q.push(`flip ${[e.fx && 'x', e.fy && 'y'].filter(Boolean).join('')} about (${deskNum(e.cx, 2)}, ${deskNum(e.cy, 2)})`);
  out.push(`Exact: ${q.join(', ')}.${e.end && id !== 'body' ? ` Joint ends at (${deskNum(e.end[0], 2)}, ${deskNum(e.end[1], 2)}), angle ${deskNum(e.end[2], 4)}.` : ''}`); return out;
}
function piecePrompt() {
  const all = clipEdits(), frames = Object.keys(all).map(Number).filter(n => Object.values(all[n]).some(e => !isBlank(e))).sort((a, b) => a - b); if (!frames.length) return '';
  const L = [`I placed pieces by hand with Select Piece in the Frame Viewer (${BUILD_VERSION}). Put them in exactly these spots in the game.`, '', `Character: ${modelNow().name}${gearWords()}`, `Animation: ${moveNow().name} (${viewer.anim}), target ${targetOn() ? 'on' : 'off'}`];
  frames.forEach(n => { const t = viewer.notes[n]; L.push('', `Frame ${n + 1} of ${viewer.total} only${t ? `: state ${t.st} at ${t.t.toFixed(3)} s${t.pic ? ', picture ' + t.pic : ''}` : ''}`); Object.entries(all[n]).filter(([, e]) => !isBlank(e)).forEach(([id, e]) => { L.push(`- ${pieceName2(id)} (piece "${id}")`); editWords(id, e).forEach(w => L.push('  ' + w)); }); });
  L.push('', `Change only ${frames.length > 1 ? 'these frames' : 'this frame'}. CLAUDE.md, "Select Piece", says what the numbers mean. Afterwards compare it with the same frame in Select Piece.`); return L.join('\n');
}
const deskUi = { side: fv('fvSide'), pick: fv('fvPick'), list: fv('fvPieces'), hint: fv('fvHint'), joined: fv('fvJoined'), loose: fv('fvLoose'), x: fv('fvX'), y: fv('fvY'), turn: fv('fvTurn'), flipX: fv('fvFlipX'), flipY: fv('fvFlipY'), undo: fv('fvUndo'), reset: fv('fvPieceReset'), prompt: fv('fvPrompt'), copy: fv('fvCopy'), clear: fv('fvClear') };
function listPieces() { const s = deskUi.list; s.innerHTML = ''; s.appendChild(new Option('Choose a piece', '')); [...desk.recs.keys()].filter(id => pieceBox(id)).sort((a, b) => pieceName2(a).localeCompare(pieceName2(b), 'en', { numeric: true })).forEach(id => s.appendChild(new Option(pieceName2(id), id))); }
function syncDesk() {
  const u = deskUi, ready = settled(), r = ready && desk.pick ? desk.recs.get(desk.pick) : null, e = r && (currentEdit() || { ...blankEdit(), loose: desk.loose }), can = Boolean(r), joins = can && Boolean(takes(desk.pick)), put = (el, v) => { if (document.activeElement !== el) el.value = v; };
  u.pick.classList.toggle('active', desk.on); u.pick.setAttribute('aria-pressed', desk.on); if (!desk.on) return; u.list.value = can ? desk.pick : ''; u.list.disabled = !ready;
  [u.x, u.y, u.turn, u.flipX, u.flipY, u.reset].forEach(b => { b.disabled = !can; }); u.undo.disabled = !desk.undo.some(q => q.key === clipKey());
  [u.joined, u.loose].forEach(b => { b.disabled = !joins; }); const free = can && isLoose(desk.pick, e); u.joined.classList.toggle('active', can && !free); u.loose.classList.toggle('active', free); u.joined.setAttribute('aria-pressed', can && !free); u.loose.setAttribute('aria-pressed', free);
  if (can) { put(u.x, deskNum(e.dx * forwardOf(r))); put(u.y, deskNum(-e.dy)); put(u.turn, deskNum(e.rot * DEG_OF * turnOf(r))); u.flipX.classList.toggle('active', e.fx); u.flipY.classList.toggle('active', e.fy); } else { [u.x, u.y, u.turn].forEach(b => { b.value = ''; }); [u.flipX, u.flipY].forEach(b => b.classList.remove('active')); }
  u.hint.textContent = viewer.playing ? 'Pause to select a piece.' : !ready ? 'Getting this frame ready...' : !desk.recs.size ? 'There are no pieces on this frame.' : !can ? 'Click a piece on the character.' : !joins ? (desk.pick === 'body' ? 'This one is a single picture, so it moves as a whole.' : 'This piece moves by itself.') : free ? 'Only this piece moves.' : `Joined: ${desk.pick === 'weapon' && bowInHand() ? 'the far hand holding it goes along' : JOINED_SAYS[desk.pick]}.`;
  const t = viewer.known ? piecePrompt() : ''; if (u.prompt.value !== t) { u.prompt.value = t; u.copy.textContent = 'Copy Prompt'; } u.copy.disabled = u.clear.disabled = !t;
}
function setDesk(on) {
  if (desk.on === on) return; desk.on = on; desk.grab = desk.hover = null; desk.key = ''; desk.frame = -1; desk.recs = new Map(); desk.boxes = new Map(); if (on) viewer.playing = false; else { bodyCv.width = bodyCv.height = 1; }
  deskUi.side.classList.toggle('hidden', !on); viewerRoot.classList.toggle('fv-picking', on); fv('fvStage').style.cursor = ''; forgetFrames(); syncViewer(); syncDesk();
}
deskUi.pick.addEventListener('click', () => setDesk(!desk.on)); deskUi.list.addEventListener('change', () => choosePiece(deskUi.list.value || null));
deskUi.joined.addEventListener('click', () => setLoose(false)); deskUi.loose.addEventListener('click', () => setLoose(true)); deskUi.flipX.addEventListener('click', () => flipPiece('fx')); deskUi.flipY.addEventListener('click', () => flipPiece('fy'));
[[deskUi.x, (e, r, v) => { e.dx = v * forwardOf(r); }], [deskUi.y, (e, r, v) => { e.dy = -v; }], [deskUi.turn, (e, r, v) => { e.rot = wrapPi(v / DEG_OF * turnOf(r)); }]].forEach(([el, f]) => el.addEventListener('change', () => { const v = Number(el.value); if (Number.isFinite(v)) alter((e, r) => f(e, r, v)); el.blur(); syncDesk(); }));
deskUi.undo.addEventListener('click', undoPiece); deskUi.reset.addEventListener('click', () => { if (!currentEdit()) return; remember(); delete frameEdits()[desk.pick]; changed(); settleEdit(); });
deskUi.clear.addEventListener('click', () => { remember(); desk.all[clipKey()] = {}; forgetOthers(); changed(); });
deskUi.copy.addEventListener('click', async () => {
  const t = deskUi.prompt; let ok = false; try { await navigator.clipboard.writeText(t.value); ok = true; } catch (_) { t.focus(); t.select(); try { ok = document.execCommand('copy'); } catch (_) {} }
  deskUi.copy.textContent = ok ? 'Copied' : 'Press Ctrl+C'; if (ok) setTimeout(() => { deskUi.copy.textContent = 'Copy Prompt'; }, 1600);
});
function deskKey(e) { // true: done
  if (!desk.on) return false; if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { undoPiece(); return true; } if (e.ctrlKey || e.metaKey) return false;
  const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code]; if (way && desk.pick && (e.shiftKey || way[1])) { nudge(...way); return true; }
  if (e.code === 'KeyQ' || e.code === 'KeyE') { turnBy(e.code === 'KeyE' ? 1 : -1); return true; } return false;
}
