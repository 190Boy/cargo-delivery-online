'use strict';
/* 貨到為止 — 線上房間伺服器（伺服器權威：模擬在這裡跑，玩家只送按鍵；只依賴 ws） */
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');
const CG = require('./docs/sim.js');

const PORT = +process.env.PORT || 3000;
const TICK = 1000 / 30, SEND_MS = 66, ROOM_IDLE_MS = 10 * 60 * 1000, MAX_ROOMS = 500;
const PUB = path.join(__dirname, 'docs');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json' };

const server = http.createServer((req, res) => {
  const u = (req.url || '/').split('?')[0];
  if (u === '/health' || u === '/healthz') { res.writeHead(200, { 'content-type': 'text/plain' }); return res.end('ok'); }
  let rel; try { rel = decodeURIComponent(u === '/' ? '/index.html' : u); } catch (e) { rel = '/x'; }
  const file = path.normalize(path.join(PUB, rel));
  if (file.startsWith(PUB + path.sep) && MIME[path.extname(file)]) return fs.readFile(file, (e, d) => { if (e) { res.writeHead(404); return res.end('not found'); } res.writeHead(200, { 'content-type': MIME[path.extname(file)], 'cache-control': 'no-cache' }); res.end(d); });
  res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }); res.end('找不到頁面');
});

const rooms = new Map();
const send = (ws, m) => { if (ws && ws.readyState === 1) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); };
function newCode() { let c; do { c = String(1000 + crypto.randomInt(9000)); } while (rooms.has(c)); return c; }
const cleanName = n => String(n || '').replace(/[<>&"'`]/g, '').replace(/\s+/g, ' ').trim().slice(0, 10) || '玩家';
function roomView(r) { return { code: r.code, phase: r.st ? (r.st.phase === 'end' ? 'end' : 'play') : 'lobby', opts: r.opts, players: r.slots.map((p, i) => p ? { slot: i, name: p.name, host: p.host, online: !!p.ws } : null) }; }
function bRoom(r) { const v = { t: 'room', room: roomView(r) }; r.slots.forEach(p => p && send(p.ws, v)); }
function start(r) {
  const players = []; r.map = [];
  r.slots.forEach((p, i) => { if (p) { r.map[i] = players.length; players.push({ name: p.name, ci: i }); } });
  r.st = CG.newGame({ players, rope: r.opts.rope, tarp: r.opts.tarp, skipOpening: r.opts.skip, seed: crypto.randomInt(1, 2 ** 30), T: r.T });
  r.fx = []; r.lastSend = 0; bRoom(r);
  r.slots.forEach((p, i) => p && send(p.ws, { t: 'you', pid: r.map[i] }));
  if (!r.timer) r.timer = setInterval(() => tick(r), TICK);
}
function tick(r) {
  if (!r.st) return;
  if (!r.slots.some(p => p && p.ws)) return;
  const dt = 1 / 60; for (let i = 0; i < 2; i++) { CG.step(r.st, dt); r.fx.push(...r.st.fx); r.st.fx = []; }
  const now = Date.now();
  if (now - r.lastSend >= SEND_MS) { r.lastSend = now; const msg = JSON.stringify({ t: 's', s: r.st, fx: r.fx }); r.fx = []; r.slots.forEach(p => p && send(p.ws, msg)); }
}
function leave(ws) {
  const c = ws.ctx; if (!c) return; ws.ctx = null; const r = c.room, p = r.slots[c.slot]; if (!p || p.ws !== ws) return;
  p.ws = null; r.lastActive = Date.now();
  if (!r.st) { r.slots[c.slot] = null; if (p.host) { const n = r.slots.find(q => q); if (n) n.host = true; } }
  else if (r.st.players[r.map[c.slot]]) CG.setInput(r.st, r.map[c.slot], { mx: 0, my: 0, b: 0 });
  if (p.host && r.st) { const n = r.slots.find(q => q && q.ws); if (n) { p.host = false; n.host = true; } }
  bRoom(r);
}
setInterval(() => { const now = Date.now(); for (const [code, r] of rooms) if (!r.slots.some(p => p && p.ws) && now - r.lastActive > ROOM_IDLE_MS) { clearInterval(r.timer); rooms.delete(code); } }, 60 * 1000);

const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8 * 1024 });
wss.on('connection', ws => {
  let n = 0, win = Date.now();
  ws.on('message', raw => {
    const now = Date.now(); if (now - win > 10000) { win = now; n = 0; } if (++n > 600) return;
    let m; try { m = JSON.parse(raw); } catch (e) { return; } if (!m || typeof m !== 'object') return;
    const c = ws.ctx;
    if (m.t === 'create' && !c) {
      if (rooms.size >= MAX_ROOMS) return send(ws, { t: 'err', msg: '伺服器房間滿了' });
      const r = { code: newCode(), slots: [null, null, null, null], opts: { rope: true, tarp: true, skip: false }, st: null, T: {}, lastActive: now };
      rooms.set(r.code, r); r.slots[0] = { name: cleanName(m.name), host: true, ws }; ws.ctx = { room: r, slot: 0 };
      send(ws, { t: 'joined', code: r.code, slot: 0 }); return bRoom(r);
    }
    if (m.t === 'join' && !c) {
      const r = rooms.get(String(m.code || '').trim()); if (!r) return send(ws, { t: 'err', msg: '找不到這個房號' });
      if (r.st) return send(ws, { t: 'err', msg: '這房已經出發了' });
      const s = r.slots.findIndex(p => !p); if (s < 0) return send(ws, { t: 'err', msg: '房間滿了（最多 4 人）' });
      r.slots[s] = { name: cleanName(m.name), host: false, ws }; ws.ctx = { room: r, slot: s }; r.lastActive = now;
      send(ws, { t: 'joined', code: r.code, slot: s }); return bRoom(r);
    }
    if (!c) return;
    const r = c.room, me = r.slots[c.slot]; if (!me) return; r.lastActive = now;
    if (m.t === 'in') { if (r.st && r.map[c.slot] != null) CG.setInput(r.st, r.map[c.slot], { mx: +m.mx || 0, my: +m.my || 0, b: m.b | 0 }); return; }
    if (m.t === 'tune') { const k = String(m.k || ''), def = CG.TUNE.find(x => x[0] === k); if (!def || typeof m.v !== 'number' || !isFinite(m.v)) return; const v = Math.max(def[2], Math.min(def[3], m.v)); r.T[k] = v; if (r.st) r.st.T[k] = v; return; }
    if (!me.host) return;
    if (m.t === 'opts') { r.opts = { rope: !!m.rope, tarp: !!m.tarp, skip: !!m.skip }; return bRoom(r); }
    if (m.t === 'start' && !r.st) { if (r.slots.filter(p => p && p.ws).length < 1) return; return start(r); }
    if (m.t === 'again' && r.st && r.st.phase === 'end') return start(r);
    if (m.t === 'end' && r.st) { CG.endNow(r.st); return; }
  });
  ws.on('close', () => leave(ws));
});

if (require.main === module) server.listen(PORT, () => console.log('貨到為止 伺服器 :' + PORT));
else server.listen(PORT);
module.exports = { server, rooms };
