'use strict';

// NET-COLYSEUS: the 1v1 arena over our own server (server/, Colyseus 0.18), with js/net-p2p.js as the casual way when there is none.
//
// HOW IT HOOKS IN: a room is dressed up as a PeerJS connection (roomLink()) and handed to adoptLink(). From there everything is
//   net-p2p.js as it always was: same packets, same heartbeat, same fights. Only linkLost() is wrapped, because here a lost line
//   is brought back by the Colyseus SDK, not by dialling a peer.
// WHICH WAY: Find Match, Host and Join try the server first. No server address, or no answer: the old P2P function runs instead.
//   Joining a code the server does not know also goes on to P2P: the host may be there.
// Each game still judges its own hits, so nothing here is ranked yet.
// SAVES: ONLINE.characters() and the rest read and change the characters kept on the server. Story mode does not use them yet.
const ONLINE_LIVE = ''; // the server's address once it is hosted, e.g. 'https://duel.example.com'. Empty: the live game is P2P only, as before
const ONLINE_SDK = { src: 'https://unpkg.com/@colyseus/sdk@0.18.11/dist/colyseus.js', integrity: 'sha384-9L7HDedLz8r8yvGeXMnLuBKqgpXbBuOyD8muxQF11wiRgaMXzNv4Aaxs2oGA2jFb' };
const ONLINE_KEY = 'ashen_duel_online', ONLINE_SERVER_KEY = 'ashen_duel_server'; // the guest account; another server address, for testing
const ONLINE = {
  url: (() => {
    let own = null; try { own = localStorage.getItem(ONLINE_SERVER_KEY); } catch (_) {}
    if (own && /^https?:\/\/[^/]+$/.test(own)) return own;
    return ['localhost', '127.0.0.1'].includes(location.hostname) ? 'http://127.0.0.1:2567' : ONLINE_LIVE;
  })(),
  client: null, sdk: null, account: null, lobby: null, rooms: [], room: null, // room: the one you wait or fight in
  characters: () => onlineCall('/characters'),
  createCharacter: (slot, head) => onlineCall('/characters', 'POST', { slot, head }),
  deleteCharacter: slot => onlineCall(`/characters/${slot}`, 'DELETE'),
  equip: (slot, gear) => onlineCall(`/characters/${slot}/equip`, 'POST', gear), // e.g. { sword: 3, shield: 'none' }
  levelUp: (slot, stat) => onlineCall(`/characters/${slot}/level`, 'POST', { stat })
};

// ---- Server, SDK and account ---------------------------------------------------------------------------------------
async function onlineFetch(path, method = 'GET', body, token) {
  const res = await fetch(ONLINE.url + path, {
    method, signal: AbortSignal.timeout(4000), body: body === undefined ? undefined : JSON.stringify(body),
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) }
  });
  const out = await res.json().catch(() => null);
  if (!res.ok) throw Object.assign(new Error((out && out.message) || `Server error ${res.status}`), { status: res.status });
  return out;
}
function onlineSdk() { // fetched only when there is a server to talk to
  if (window.Colyseus) return Promise.resolve();
  return ONLINE.sdk || (ONLINE.sdk = new Promise((done, fail) => {
    const s = document.createElement('script'); Object.assign(s, { src: ONLINE_SDK.src, integrity: ONLINE_SDK.integrity, crossOrigin: 'anonymous' });
    s.onload = () => done(); s.onerror = () => { ONLINE.sdk = null; s.remove(); fail(new Error('Colyseus failed to load')); }; document.head.appendChild(s);
  }));
}
// A guest account per server: a secret this browser keeps. A server that does not know it gets a new one, and the old secret is kept in case that server comes back
async function onlineAccount() {
  if (ONLINE.account) return ONLINE.account;
  let all = {}; try { all = JSON.parse(localStorage.getItem(ONLINE_KEY) || '{}') || {}; } catch (_) {}
  const mine = all[ONLINE.url];
  if (mine && mine.token) {
    try { const a = await onlineFetch('/account', 'GET', undefined, mine.token); return (ONLINE.account = { ...a, token: mine.token }); }
    catch (e) { if (e.status !== 401) throw e; }
  }
  const made = await onlineFetch('/account', 'POST', {});
  all[ONLINE.url] = { token: made.token, was: mine ? [...(mine.was || []), mine.token].slice(-5) : [] };
  try { localStorage.setItem(ONLINE_KEY, JSON.stringify(all)); } catch (_) {}
  return (ONLINE.account = made);
}
async function onlineCall(path, method, body) { return onlineFetch(path, method, body, (await onlineAccount()).token); }
// A client ready to join rooms, or null when the server cannot be used
async function onlineClient() {
  if (!ONLINE.url) return null;
  try {
    const hello = await onlineFetch('/health'); if (!hello || hello.game !== 'ashen-duel') return null;
    await onlineSdk(); const a = await onlineAccount();
    if (!ONLINE.client) ONLINE.client = new Colyseus.Client(ONLINE.url);
    ONLINE.client.auth.token = a.token; return ONLINE.client;
  } catch (e) { logNet(`Online server: ${e.message}`); return null; }
}

// ---- A Colyseus room that looks like a PeerJS connection -----------------------------------------------------------
function roomLink(room) {
  const on = {}, link = {
    online: true, room, open: true, left: false, selfDown: false, rivalDown: false,
    on(type, fn) { on[type] = fn; }, // one each: adoptLink() sets them anew when a match resumes
    send(packet) { if (link.open) room.send('relay', packet); },
    close() { if (link.left) return; link.left = true; link.open = false; if (ONLINE.room === link) ONLINE.room = null; syncOnlineUi(); room.leave().catch(() => {}); },
    hear(packet) { if (!link.left && on.data) on.data(packet); }
  };
  return link;
}

const p2pLinkLost = linkLost;
linkLost = function (conn, gen, why) {
  if (!conn || !conn.online) { p2pLinkLost(conn, gen, why); return; }
  if (!netAlive(gen) || conn !== pvp.conn || pvp.mode !== 'matched' || pvp.linkDown) return;
  pvp.linkDown = true; pvp.pingMs = null; pvp.remote.vx = 0; pvp.remote.state = 'idle'; pvp.remote.stateTime = 0;
  setPvpUi('matched', 'PVP: RECONNECTING...', 'Connection dropped, holding your match'); logNet(`Online link ${why}. Waiting for it to come back...`);
  if (!pvp.giveUpTimer) pvp.giveUpTimer = setTimeout(() => { if (netAlive(gen) && pvp.linkDown) matchOver('PVP: OPPONENT LOST', 'Could not reconnect'); }, NET.giveUp);
};

function enterRoom(room, gen, label) {
  const link = roomLink(room); ONLINE.room = link; pvp.pending.push(link); // pending: leavePvpMatch() closes it with the rest
  const resume = () => { if (netAlive(gen) && pvp.conn === link && pvp.linkDown && !link.selfDown && !link.rivalDown) adoptLink(link, pvp.role, { sender: pvp.remoteId, build: BUILD_VERSION }, label, gen); };
  const score = () => {
    const s = room.state; if (!netAlive(gen) || pvp.conn !== link || pvp.linkDown || !s || !s.duelists) return;
    const me = s.duelists.get(room.sessionId), foe = s.duelists.get(pvp.remoteId); if (me && foe) pvpSub.textContent = `${label} | You ${me.score} - ${foe.score} ${foe.name}${s.firstTo ? ` | first to ${s.firstTo}` : ''}`;
  };
  room.onMessage('matched', m => {
    if (!netAlive(gen)) return; pvp.pending = pvp.pending.filter(c => c !== link);
    adoptLink(link, m.role, { sender: m.sender, build: m.build }, label, gen); score(); syncOnlineUi();
  });
  room.onMessage('relay', packet => { if (netAlive(gen) && pvp.conn === link) { link.rivalDown = false; resume(); link.hear(packet); } });
  room.onMessage('rival', m => { link.rivalDown = !m.connected; if (link.rivalDown) linkLost(link, gen, 'of your opponent dropped'); else resume(); });
  room.onMessage('over', m => {
    if (!netAlive(gen)) return; const won = m.winner === room.sessionId; showWorldToast(won ? 'MATCH WON' : 'MATCH LOST', 2600);
    setTimeout(() => { if (!netAlive(gen)) return; leavePvpMatch(); setPvpUi('idle', won ? 'PVP: YOU WON' : 'PVP: YOU LOST', 'Unranked online match'); }, 2600);
  });
  room.onStateChange(() => { score(); syncOnlineUi(); });
  room.onDrop(() => { link.selfDown = true; link.open = false; linkLost(link, gen, 'dropped'); });
  room.onReconnect(() => { link.selfDown = false; link.open = !link.left; resume(); });
  room.onLeave(() => { const mine = link.left; link.left = true; link.open = false; if (ONLINE.room === link) ONLINE.room = null; syncOnlineUi(); if (!mine && netAlive(gen)) matchOver('PVP: CONNECTION LOST', 'The online room has closed'); });
  room.onError((code, text) => logNet(`Online room: ${text || code}`));
  setPvpUi('hosting', label === 'Quick Match' ? 'PVP: IN QUEUE' : `PVP: ROOM ${room.roomId}`, label === 'Quick Match' ? 'Online: waiting for an opponent...' : `Code: ${room.roomId}. Waiting for an opponent...`);
  room.send('ready', { build: BUILD_VERSION }); syncOnlineUi(); closeLobby();
}

// ---- Server first, P2P after ---------------------------------------------------------------------------------------
// open(client) gives a room. casual: the P2P function to run when there is no server; none: say so instead
async function goOnline(open, label, casual, missingIsCasual = false) {
  const instead = why => { leavePvpMatch(); setNetTier('casual'); logNet(`${why} Playing casual (P2P).`); casual(); };
  if (!ONLINE.url && casual) { casual(); return; }
  leavePvpMatch(); const gen = pvp.generation; setPvpUi('searching', 'PVP: CONNECTING...', 'Reaching the online server...');
  const client = await onlineClient(); if (!netAlive(gen)) return;
  if (!client) { if (casual) instead('No online server.'); else matchOver('PVP: NO SERVER', 'The online server cannot be reached'); return; }
  try {
    const room = await open(client); if (!netAlive(gen)) { room.leave().catch(() => {}); return; }
    setNetTier('online'); enterRoom(room, gen, label || `Room ${room.roomId}`);
  } catch (e) {
    if (!netAlive(gen)) return; const text = String((e && e.message) || 'Could not enter the room'), full = /locked/i.test(text), missing = !full && /not found/i.test(text);
    if (missing && missingIsCasual) { instead('The online server does not know that code.'); return; }
    matchOver('PVP: ONLINE FAILED', full ? 'That room is full' : missing ? 'That room is gone' : text);
  }
}
const netTierEl = document.getElementById('netTier');
function setNetTier(tier) { netTierEl.textContent = { online: 'ONLINE SERVER', casual: 'CASUAL (P2P)' }[tier] || ''; }

// Find Match is bound to the function itself in net-p2p.js, so it is caught on the way down. While something runs the button means Cancel or Leave, as before
btnPvpMatch.parentElement.addEventListener('click', e => {
  if (e.target !== btnPvpMatch || !ONLINE.url || (pvp.mode !== 'idle' && pvp.mode !== 'error')) return;
  e.stopPropagation(); goOnline(c => c.joinOrCreate('arena', { quick: true, build: BUILD_VERSION }), 'Quick Match', findMatch);
}, true);
const p2pHost = hostMatchWithCode, p2pJoin = joinMatchWithCode, onlineCode = code => /^[A-Z0-9]{4,8}$/.test(code);
hostMatchWithCode = raw => { const code = cleanCode(raw); if (!onlineCode(code)) return p2pHost(raw); return goOnline(c => c.create('arena', { code, private: true, build: BUILD_VERSION }), `Room ${code}`, () => p2pHost(code)); };
joinMatchWithCode = raw => { const code = cleanCode(raw); if (!onlineCode(code)) return p2pJoin(raw); return goOnline(c => c.joinById(code, { build: BUILD_VERSION }), `Room ${code}`, () => p2pJoin(code), true); };

// ---- Online Rooms (Options > Network) ------------------------------------------------------------------------------
const onlineBox = document.getElementById('onlineBox'), onlineForm = document.getElementById('onlineForm'), onlineList = document.getElementById('onlineList'), onlineNote = document.getElementById('onlineNote');
const onlineName = document.getElementById('onlineName'), onlineFirstTo = document.getElementById('onlineFirstTo'), onlinePrivate = document.getElementById('onlinePrivate'), onlineJoinCode = document.getElementById('onlineJoinCode');
const btnOnlineBrowse = document.getElementById('btnOnlineBrowse'), btnOnlineCreate = document.getElementById('btnOnlineCreate'), btnOnlineOpen = document.getElementById('btnOnlineOpen');
let onlineFormOpen = false, lobbyGen = 0;
const onlineSettings = () => ({ name: onlineName.value, private: onlinePrivate.checked, firstTo: Number(onlineFirstTo.value) });
// Your own room, still waiting: its settings can be changed. Not a quick match, and not once the fight is on
const waitingRoom = () => { const r = ONLINE.room, s = r && r.room.state; return s && s.phase === 'waiting' && s.hostId === r.room.sessionId && s.name !== 'Quick Match' ? r.room : null; };

function syncOnlineUi() {
  onlineBox.style.display = ONLINE.url ? '' : 'none'; onlineForm.style.display = onlineFormOpen ? '' : 'none'; onlineList.style.display = ONLINE.lobby ? '' : 'none';
  btnOnlineCreate.textContent = waitingRoom() ? 'Room Settings' : 'Create Room'; btnOnlineOpen.textContent = waitingRoom() ? 'Save Settings' : 'Open Room'; btnOnlineBrowse.textContent = ONLINE.lobby ? 'Close List' : 'Browse Rooms';
  btnOnlineCreate.classList.toggle('active', onlineFormOpen); btnOnlineBrowse.classList.toggle('active', Boolean(ONLINE.lobby));
}
function renderRooms() {
  const rows = ONLINE.rooms.filter(r => r.metadata && !r.metadata.quick && !r.locked && r.clients < r.maxClients).map(r => {
    const m = r.metadata, row = document.createElement('div'), text = document.createElement('span'), b = document.createElement('button'), same = m.build === BUILD_VERSION;
    row.className = 'panel-row'; text.className = 'pvp-sub'; text.style.flex = '1'; text.textContent = `${m.name} | ${m.host} | ${m.firstTo ? `first to ${m.firstTo}` : 'endless'}`;
    b.type = 'button'; b.className = 'btn pvp-find'; b.textContent = same ? 'Join' : 'Other version'; b.disabled = !same; b.addEventListener('click', () => goOnline(c => c.joinById(r.roomId, { build: BUILD_VERSION })));
    row.append(text, b); return row;
  });
  onlineNote.textContent = rows.length ? '' : 'No open rooms right now.'; onlineList.replaceChildren(...rows, onlineNote);
}
function closeLobby() { lobbyGen++; const l = ONLINE.lobby; ONLINE.lobby = null; ONLINE.rooms = []; if (l) l.leave().catch(() => {}); syncOnlineUi(); }
async function openLobby() {
  const gen = ++lobbyGen; btnOnlineBrowse.textContent = 'Loading...';
  const client = await onlineClient(); let lobby = null;
  if (client && gen === lobbyGen) try { lobby = await client.joinOrCreate('lobby', { filter: { name: 'arena' } }); } catch (e) { logNet(`Lobby: ${e.message}`); }
  if (gen !== lobbyGen) { if (lobby) lobby.leave().catch(() => {}); return; }
  if (!lobby) { syncOnlineUi(); btnOnlineBrowse.textContent = 'No Server. Try Again'; return; }
  const mine = f => m => { if (gen === lobbyGen) { f(m); renderRooms(); } }; ONLINE.lobby = lobby;
  lobby.onMessage('rooms', mine(list => { ONLINE.rooms = list; }));
  lobby.onMessage('+', mine(([id, r]) => { ONLINE.rooms = [...ONLINE.rooms.filter(q => q.roomId !== id), r]; }));
  lobby.onMessage('-', mine(id => { ONLINE.rooms = ONLINE.rooms.filter(q => q.roomId !== id); }));
  lobby.onLeave(() => { if (gen === lobbyGen) closeLobby(); });
  renderRooms(); syncOnlineUi();
}
btnOnlineBrowse.addEventListener('click', () => { if (ONLINE.lobby) closeLobby(); else openLobby(); });
btnOnlineCreate.addEventListener('click', () => { onlineFormOpen = !onlineFormOpen; syncOnlineUi(); });
btnOnlineOpen.addEventListener('click', () => {
  const own = waitingRoom(); onlineFormOpen = false; syncOnlineUi();
  if (own) own.send('settings', onlineSettings()); else goOnline(c => c.create('arena', { ...onlineSettings(), build: BUILD_VERSION }));
});
const joinOnlineCode = () => { const code = cleanCode(onlineJoinCode.value); if (onlineCode(code)) goOnline(c => c.joinById(code, { build: BUILD_VERSION })); else onlineJoinCode.focus(); };
document.getElementById('btnOnlineJoin').addEventListener('click', joinOnlineCode);
[onlineName, onlineJoinCode].forEach(box => box.addEventListener('keydown', e => { if (e.code !== 'Escape') e.stopPropagation(); })); // typing a name must not open the bag
onlineJoinCode.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); joinOnlineCode(); } });
syncOnlineUi();
