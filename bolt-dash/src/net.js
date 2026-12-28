// Online play with the claude.ai "room": everyone who has this page open right now (for example the same account
// on two devices). A room has a name and a 4-letter code; the host picks a mode and starts. Each player moves their
// own Bolt; the others' Bolts follow what their pages say (positions travel in "presence", about 15 times a second).
// For testing on one computer, add #netmock to the address: two tabs then talk through a BroadcastChannel.
import { $, sfx, toast, save } from './core.js';
import { S } from './story.js';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// modes that work with only players (no bots) and the same level on every page
export const ONLINE_MODES = [['race', S('Obstacle race', 'سباق العقبات')], ['sprint', S('Sprint', 'سباق سريع')], ['maze', S('Moving maze', 'المتاهة المتحركة')], ['treasure', S('Treasure island', 'جزيرة الكنز')], ['climb', S('Climb', 'التسلق')], ['lava', S('Lava rising', 'الحمم')], ['fall', S('Falling tiles', 'البلاط اللي بيقع')]];

// ---------------------------------------------------------------- a stand-in room for tests (#netmock)
function mockNS() {
  const myPeer = Math.random().toString(36).slice(2, 10);
  return {
    async join(name) {
      const bc = new BroadcastChannel('bdroom-' + name), others = new Map(), evs = {}, peerFns = new Set(); let mine = {}, alive = true;
      const me = () => ({ peer: myPeer, by: null, isMe: true, sameTab: true, kind: 'viewer', guest: false, presence: mine, updatedAt: Date.now() });
      const list = () => [me(), ...[...others.values()].map((o) => o.p)];
      const tellPeers = () => { const peers = list(); for (const f of peerFns) f({ peers, joined: [], left: [], updated: [] }); };
      const sendPres = () => alive && bc.postMessage({ k: 'p', peer: myPeer, presence: mine });
      bc.onmessage = (e) => { const m = e.data; if (m.k === 'p') { const old = others.get(m.peer); others.set(m.peer, { t: Date.now(), p: { peer: m.peer, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: false, presence: m.presence, updatedAt: Date.now() } }); if (!old || JSON.stringify(old.p.presence) !== JSON.stringify(m.presence)) tellPeers(); }
        else if (m.k === 'e') for (const f of evs[m.topic] || []) f({ topic: m.topic, data: m.data, peer: m.peer, by: null, isMe: false, sameTab: false, kind: 'viewer', guest: false });
        else if (m.k === 'bye') { others.delete(m.peer); tellPeers(); } };
      const hb = setInterval(() => { sendPres(); const now = Date.now(); let ch = false; for (const [k, o] of others) if (now - o.t > 3000) { others.delete(k); ch = true; } if (ch) tellPeers(); }, 70);
      return {
        name, peers: list,
        emit: async (topic, data) => { bc.postMessage({ k: 'e', topic, data, peer: myPeer }); for (const f of evs[topic] || []) f({ topic, data, peer: myPeer, by: null, isMe: true, sameTab: true, kind: 'viewer', guest: false }); },
        on: (topic, fn) => { (evs[topic] ||= []).push(fn); return () => { evs[topic] = evs[topic].filter((x) => x !== fn); }; },
        presence: async (patch) => { mine = { ...mine }; for (const [k, v] of Object.entries(patch)) { if (v === null) delete mine[k]; else mine[k] = v; } sendPres(); tellPeers(); },
        onPeers: (fn) => { peerFns.add(fn); setTimeout(() => fn({ peers: list(), joined: list(), left: [], updated: [] }), 0); return () => peerFns.delete(fn); },
        connected: () => true, onConnection: (fn) => { setTimeout(() => fn(true), 0); return () => {}; },
        leave: async () => { alive = false; bc.postMessage({ k: 'bye', peer: myPeer }); clearInterval(hb); bc.close(); },
      };
    },
  };
}

// ---------------------------------------------------------------- the connection
export const net = { room: null, code: '', host: false, myPeer: null, peers: [], game: null, hooks: {}, sendT: 0 };
let nsP = null;
function getNS() {
  if (nsP) return nsP;
  nsP = (async () => {
    if (location.hash.includes('netmock')) return mockNS();
    try { return (await globalThis.claude?.use?.('room')) || null; } catch { return null; }
  })();
  return nsP;
}
export const inRoom = () => !!net.room;
const P = (p) => p.presence || {};
const members = () => net.peers.filter((p) => P(p).n != null && p.kind !== 'agent');
export const nameOf = (peer) => esc(P(net.peers.find((p) => p.peer === peer) || {}).n || S('Friend', 'صاحبك')).slice(0, 18);
export const equipOf = (peer) => { const e = P(net.peers.find((p) => p.peer === peer) || {}).eq; return e && typeof e === 'object' ? e : {}; };
export const stateOf = (peer) => P(net.peers.find((p) => p.peer === peer) || {}).g || null;

async function enter(code, host, roomName) {
  const ns = await getNS(); if (!ns) { toast(S('Online works when the game is open on claude.ai (signed in)', 'الأونلاين بيشتغل لما اللعبة تكون مفتوحة على claude.ai وإنت عامل تسجيل دخول'), 4); return false; }
  try { net.room = await ns.join('bd-' + code); } catch (e) { toast(S('Could not join the room: ', 'ما قدرتش أدخل الروم: ') + (e?.code || 'error'), 3); return false; }
  net.code = code; net.host = host;
  net.room.onPeers((ch) => { net.peers = ch.peers; const me = ch.peers.find((p) => p.sameTab); if (me) net.myPeer = me.peer; if (!$('ov').hidden && net.view === 'room') renderRoom(); });
  net.room.on('start', (m) => { const d = m.data || {}; if (!Array.isArray(d.roster) || !d.roster.includes(net.myPeer)) return; net.view = null; $('ov').hidden = true; net.hooks.start?.({ mode: String(d.mode), seed: d.seed | 0, roster: d.roster.map(String) }); });
  net.room.on('back', () => { net.hooks.back?.(); });
  await net.room.presence({ n: save.name || 'Bolt', eq: { ...save.equip }, host: host || null, nm: host ? roomName : null, st: 'lobby' });
  return true;
}
export async function leaveRoom() { const r = net.room; net.room = null; net.peers = []; net.game = null; try { await r?.leave(); } catch { /* already gone */ } }

// ---------------------------------------------------------------- the panel
export function openOnline() {
  sfx.click(); if (net.room) return renderRoom();
  net.view = 'pick';
  $('ovTitle').textContent = S('Play online', 'العب أونلاين');
  $('ovBody').innerHTML = `<p class="stHint">${S('Open the game on another device with the same account, then one of you makes a room and the other joins with its code.', 'افتح اللعبة على جهاز تاني بنفس الحساب، وواحد فيكم يعمل روم والتاني يدخل بالكود بتاعها.')}</p>
    <div class="netBox"><b>${S('Make a room', 'اعمل روم')}</b><input id="netName" maxlength="20" placeholder="${S('Room name', 'اسم الروم')}"><button class="btn primary" id="netMake">${S('Make', 'اعمل')}</button></div>
    <div class="netBox"><b>${S('Join a room', 'ادخل روم')}</b><input id="netCode" maxlength="4" placeholder="${S('Code (4 letters)', 'الكود (4 حروف)')}" style="text-transform:uppercase"><button class="btn" id="netJoin">${S('Join', 'ادخل')}</button></div>`;
  $('ov').hidden = false;
  $('netMake').onclick = async () => { sfx.click(); const nm = ($('netName').value || '').trim().slice(0, 20) || S('Bolt room', 'روم بولت'); const code = Array.from({ length: 4 }, () => 'abcdefghjkmnpqrstuvwxyz23456789'[Math.floor(Math.random() * 31)]).join(''); if (await enter(code, true, nm)) { net.view = 'room'; renderRoom(); } };
  $('netJoin').onclick = async () => { sfx.click(); const code = ($('netCode').value || '').trim().toLowerCase().replace(/[^a-z0-9]/g, ''); if (code.length !== 4) return toast(S('The code has 4 letters', 'الكود 4 حروف'), 2); if (await enter(code, false)) { net.view = 'room'; renderRoom(); } };
}
let pickMode = 'race';
function renderRoom() {
  net.view = 'room'; const ms = members(), host = ms.find((p) => P(p).host), iAmHost = net.host || (!host && ms[0]?.sameTab);
  $('ovTitle').textContent = S('Room: ', 'الروم: ') + (host ? esc(P(host).nm || '') : '');
  $('ovBody').innerHTML = `<div class="netCode">${S('Code', 'الكود')}: <b>${esc(net.code.toUpperCase())}</b></div>
    <div class="netList">${ms.map((p) => `<div>${p.sameTab ? '⭐ ' : ''}${esc(P(p).n || '?')}${P(p).host ? ' 👑' : ''}${p.sameTab ? ' (' + S('you', 'إنت') + ')' : ''} <em>${P(p).st === 'play' ? S('playing', 'بيلعب') : ''}</em></div>`).join('')}</div>
    ${iAmHost ? `<p class="stHint">${S('Pick a game, then start when everyone is here:', 'اختار لعبة، وابدأ لما الكل يدخل:')}</p><div class="netModes">${ONLINE_MODES.map(([id, n]) => `<button class="chipbtn ${id === pickMode ? 'on' : ''}" data-mode="${id}">${n}</button>`).join('')}</div><button class="btn primary" id="netStart" ${ms.length < 2 ? 'disabled' : ''}>${ms.length < 2 ? S('Waiting for a friend…', 'مستني صاحبك…') : S('Start!', 'ابدأ!')}</button>` : `<p class="stHint">${S('Waiting for the host to start…', 'مستني صاحب الروم يبدأ…')}</p>`}
    <button class="btn" id="netLeave">${S('Leave the room', 'اخرج من الروم')}</button>`;
  $('ov').hidden = false;
  $('ovBody').querySelectorAll('[data-mode]').forEach((b) => (b.onclick = () => { sfx.click(); pickMode = b.dataset.mode; renderRoom(); }));
  if ($('netStart')) $('netStart').onclick = () => { sfx.click(); const roster = members().map((p) => p.peer).sort(); net.room.emit('start', { mode: pickMode, seed: Math.floor(Math.random() * 1e9), roster }).catch((e) => toast(S('Could not start: ', 'ما قدرتش أبدأ: ') + (e?.code || ''), 3)); };
  $('netLeave').onclick = async () => { sfx.click(); await leaveRoom(); $('ov').hidden = true; toast(S('You left the room', 'خرجت من الروم'), 2); };
}
export function backToRoom() { if (!net.room) return; net.room.presence({ st: 'lobby', g: null }); renderRoom(); }

// ---------------------------------------------------------------- during a game
// send where my Bolt is (presence is made for this: it is shared many times a second)
export function sendMe(r, dt) {
  if (!net.room || !r) return; net.sendT -= dt; if (net.sendT > 0) return; net.sendT = 1 / 15;
  const p = r.body.position, v = r.body.velocity;
  net.room.presence({ st: 'play', g: { p: [+p.x.toFixed(2), +p.y.toFixed(2), +p.z.toFixed(2)], v: [+v.x.toFixed(1), +v.y.toFixed(1), +v.z.toFixed(1)], f: +r.facing.toFixed(2), s: r.state, gr: r.grounded ? 1 : 0, fin: r.finished ? 1 : 0, out: r.out ? 1 : 0 } }).catch(() => {});
}
// a seeded random, so every page builds the same level
export function mulberry(seed) { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
