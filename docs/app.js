/* 貨到為止 — 前端：本機（一台鍵盤 1–2 人）與線上房間 */
'use strict';
const $ = s => document.querySelector(s);
const cv = $('#cv'), cx = cv.getContext('2d');
const Q = new URLSearchParams(location.search);
const COLORS = ['#ff6b6b', '#4dabf7', '#ffd43b', '#69db7c'];
const G = { mode: 'local2', rope: true, tarp: true, skip: false, st: null, local: true, me: 0, ws: null, room: null, slot: -1, keys: new Set(), fxs: [], speed: +Q.get('speed') || 1, pause: false, bot: null, cam: { x: 300, y: 500, z: 1 }, sm: {}, last: null, T: Object.assign({}, CG.T_DEFAULT), lastRes: null, tutPlay: false };
window.__cg = G; G.CG = CG; if (typeof CGTut !== 'undefined') G.CGTut = CGTut;
const SAVED = (() => { try { return JSON.parse(localStorage.getItem('cg_tune') || '{}'); } catch (e) { return {}; } })();
Object.assign(G.T, SAVED);

/* ---------- 按鍵 ---------- */
const KM = {
  p1: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], E: ['KeyE'], Q: ['KeyQ'], F: ['KeyF'], SP: ['Space'] },
  p2: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], E: ['Enter', 'NumpadEnter', 'Numpad1'], Q: ['ShiftRight', 'Numpad2'], F: ['Slash', 'Numpad3'], SP: ['Period', 'Numpad0'] }
};
const KEYNAME = { p1: { E: 'E', Q: 'Q', F: 'F', SP: '␣' }, p2: { E: 'Enter', Q: '⇧', F: '/', SP: '.' }, solo: { E: 'E', Q: 'Q', F: 'F', SP: '␣' } };
function readMap(m) { const k = a => a.some(c => G.keys.has(c)); return { mx: (k(m.right) ? 1 : 0) - (k(m.left) ? 1 : 0), my: (k(m.down) ? 1 : 0) - (k(m.up) ? 1 : 0), b: (k(m.E) ? 1 : 0) | (k(m.Q) ? 2 : 0) | (k(m.F) ? 4 : 0) | (k(m.SP) ? 8 : 0) }; }
function merge(a, b) { return { mx: Math.max(-1, Math.min(1, a.mx + b.mx)), my: Math.max(-1, Math.min(1, a.my + b.my)), b: a.b | b.b }; }
function inputsFor() {
  if (G.local && G.mode === 'local2') return [readMap(KM.p1), readMap(KM.p2)];
  return [merge(readMap(KM.p1), readMap(KM.p2))];
}
const GAMEKEYS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Slash', 'Period', 'Enter', 'Backquote', 'F1', 'ShiftRight', 'Quote']);
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT' && e.target.type !== 'range') return;
  if (e.code === 'Backquote' || e.code === 'F1') { e.preventDefault(); toggleTune(); return; }
  if (!G.st) return;
  if (GAMEKEYS.has(e.code)) e.preventDefault();
  G.keys.add(e.code);
});
addEventListener('keyup', e => { G.keys.delete(e.code); });
addEventListener('blur', () => G.keys.clear());

/* ---------- 選單 ---------- */
function setOn(el, v) { el.classList.toggle('on', !!v); }
document.querySelectorAll('#modeRow button').forEach(b => b.onclick = () => { G.mode = b.dataset.m; document.querySelectorAll('#modeRow button').forEach(x => setOn(x, x === b)); $('#onlineBox').classList.toggle('hide', G.mode !== 'online'); $('#localStart').classList.toggle('hide', G.mode === 'online'); });
$('#tRope').onclick = () => { G.rope = !G.rope; setOn($('#tRope'), G.rope); $('#tRope').textContent = G.rope ? '🪢 帶繩子' : '🚫 不帶繩子'; };
$('#tTarp').onclick = () => { G.tarp = !G.tarp; setOn($('#tTarp'), G.tarp); $('#tTarp').textContent = G.tarp ? '🟦 帶防水布' : '🚫 不帶防水布'; };
$('#tSkip').onclick = () => { G.skip = !G.skip; setOn($('#tSkip'), G.skip); };
$('#bStart').onclick = () => startLocal();
if ($('#bTut')) $('#bTut').onclick = () => startTutorial();
$('#bMenu').onclick = () => toMenu();
$('#bEnd').onclick = () => { if (G.local) { CG.endNow(G.st); } else send({ t: 'end' }); };
$('#bTune').onclick = () => toggleTune();
$('#bAgain').onclick = () => { if (G.st && G.st.tutorial) startTutorial(); else again(false); };
$('#bSwap').onclick = () => again(true);
$('#bBack').onclick = () => toMenu();
function show(id) {
  ['#menu', '#lobby', '#result'].forEach(s => $(s).classList.toggle('hide', s !== id));
  $('#hudBtns').classList.toggle('hide', !!id);
  const tutOn = !!(G.st && G.st.tutorial && (!id || id === '#result'));
  if ($('#tut')) $('#tut').classList.toggle('hide', !tutOn);
}
function toMenu() { if (G.ws) { try { G.ws.close(); } catch (e) { } G.ws = null; } G.st = null; G.bot = null; G.tutPlay = false; if ($('#tut')) $('#tut').classList.add('hide'); show('#menu'); }
function startLocal(o) {
  o = o || {}; G.local = true; G.me = 0; G.fxs = []; G.sm = {}; G.shownRes = false; G.tutPlay = false;
  const n = G.mode === 'local2' ? 2 : 1;
  const names = n === 2 ? [{ name: '玩家1' }, { name: '玩家2' }] : [{ name: '你' }];
  G.st = CG.newGame({ players: names, local: true, rope: G.rope, tarp: G.tarp, skipOpening: o.skip != null ? o.skip : G.skip, seed: o.seed || (Date.now() & 0xffff), T: G.T });
  G.cam = { x: 300, y: 500, z: 1 }; show(null); buildTune();
}
function startTutorial() {
  G.local = true; G.me = 0; G.fxs = []; G.sm = {}; G.shownRes = false; G.tutPlay = false;
  const names = [{ name: '你' }, { name: G.mode === 'local2' ? '玩家2' : '幫手' }];
  G.st = CG.newGame({ tutorial: true, players: names, local: true, rope: true, tarp: true, skipOpening: true, seed: 11, T: G.T });
  CGTut.begin(G.st, { autoP2: true });
  G.cam = { x: 220, y: 450, z: 1.05 }; G.snapCam = true; show(null); buildTune(); renderTut();
}
function again(swap) {
  if (swap) { G.rope = !G.rope; setOn($('#tRope'), G.rope); $('#tRope').textContent = G.rope ? '🪢 帶繩子' : '🚫 不帶繩子'; }
  if (G.local) startLocal({ skip: true }); else { send({ t: 'opts', rope: swap ? !G.room.opts.rope : G.room.opts.rope, tarp: G.room.opts.tarp, skip: true }); send({ t: 'again' }); }
}

/* ---------- 線上 ---------- */
function serverUrl() {
  if (Q.get('server')) return Q.get('server');
  if (/github\.io$/.test(location.hostname) || location.protocol === 'file:') return 'wss://cargo-delivery-online.onrender.com/ws';
  return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
}
function send(m) { if (G.ws && G.ws.readyState === 1) G.ws.send(JSON.stringify(m)); }
let waitT = 0, waitTimer = null;
function connect(first) {
  const url = serverUrl(); $('#srvLine').textContent = '連線中…';
  const ws = new WebSocket(url); G.ws = ws; const t0 = Date.now();
  clearInterval(waitTimer); waitTimer = setInterval(() => { if (ws.readyState === 0) $('#srvLine').textContent = '正在喚醒伺服器…（已等 ' + Math.round((Date.now() - t0) / 1000) + ' 秒，免費主機第一次要 30–60 秒）'; }, 1000);
  ws.onopen = () => { clearInterval(waitTimer); $('#srvLine').textContent = '已連線'; send(first); };
  ws.onclose = () => { clearInterval(waitTimer); if (G.ws === ws) { if (G.st && !G.local) { $('#srvLine').textContent = '連線中斷'; } G.ws = null; if (!G.local && G.st) toMenu(); } };
  ws.onerror = () => { $('#srvLine').textContent = '連不上伺服器（' + url + '）'; };
  ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch (e) { return; } onMsg(m); };
}
function onMsg(m) {
  if (m.t === 'joined') { G.slot = m.slot; G.local = false; $('#rmCode').textContent = m.code; show('#lobby'); }
  else if (m.t === 'you') { G.me = m.pid; }
  else if (m.t === 'err') { $('#srvLine').textContent = m.msg; }
  else if (m.t === 'room') { G.room = m.room; renderLobby(); }
  else if (m.t === 's') {
    const first = !G.st || G.st.phase === 'end' && m.s.phase !== 'end';
    G.st = m.s; (m.fx || []).forEach(addFx);
    if (first) { G.sm = {}; show(null); buildTune(); }
    if (G.st.phase === 'end' && !G.shownRes) showResult();
    if (G.st.phase !== 'end') G.shownRes = false;
  }
}
function renderLobby() {
  const r = G.room; if (!r) return;
  $('#rmPlayers').innerHTML = r.players.map(p => p ? '<div class="pl" style="border-left:4px solid ' + COLORS[p.slot] + '">' + esc(p.name) + (p.host ? '（房主）' : '') + (p.online ? '' : ' ・離線') + '</div>' : '').join('');
  const host = r.players[G.slot] && r.players[G.slot].host;
  [['#oRope', 'rope', '🪢 帶繩子', '🚫 不帶繩子'], ['#oTarp', 'tarp', '🟦 帶防水布', '🚫 不帶防水布'], ['#oSkip', 'skip', '⏭️ 跳過開場', '⏭️ 跳過開場']].forEach(([s, k, a, b]) => { const el = $(s); setOn(el, r.opts[k]); el.textContent = r.opts[k] ? a : b; el.disabled = !host; el.onclick = () => send({ t: 'opts', ...r.opts, [k]: !r.opts[k] }); });
  $('#bGo').disabled = !host; $('#rmNote').textContent = host ? '' : '等房主出發';
  if (r.phase === 'lobby' && G.st && !G.local) { G.st = null; show('#lobby'); }
}
$('#bCreate').onclick = () => connect({ t: 'create', name: $('#name').value || '玩家' });
$('#bJoin').onclick = () => connect({ t: 'join', code: $('#code').value.trim(), name: $('#name').value || '玩家' });
$('#bGo').onclick = () => send({ t: 'start' });
$('#bLeave').onclick = () => toMenu();
function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

/* ---------- 主迴圈 ---------- */
let lastT = performance.now(), acc = 0, lastSent = '', lastSentT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - lastT) / 1000); lastT = now;
  const st = G.st;
  if (st && G.local && !G.pause && st.phase !== 'end') {
    acc += dt * G.speed; let n = 0;
    while (acc >= 1 / 60 && n++ < 60 * Math.max(1, G.speed)) {
      acc -= 1 / 60;
      let inp = inputsFor();
      if (G.bot) { const b = G.bot.tick(st); inp = b.map((v, i) => G.botOnly || !inp[i] ? v : merge(v, inp[i])); }
      if (st.tutorial && G.tutPlay && typeof CGTut !== 'undefined') inp[0] = CGTut.actP1(st);
      inp.forEach((v, i) => { if (st.players[i]) CG.setInput(st, i, v); });
      if (st.tutorial && typeof CGTut !== 'undefined') {
        if (G.mode === 'local2' && inp[1] && (inp[1].mx || inp[1].my || inp[1].b)) st.tut.p2Until = st.t + 1;
        CGTut.steer(st);
      }
      CG.step(st, 1 / 60); st.fx.forEach(addFx); st.fx = [];
      if (st.tutorial && typeof CGTut !== 'undefined') { const ev = CGTut.after(st); if (ev) { G.snapCam = true; renderTut(); } }
      if (st.phase === 'end') { if (!G.shownRes) showResult(); break; }
    }
  } else if (st && !G.local && G.ws) {
    const inp = inputsFor()[0], key = JSON.stringify(inp);
    if (key !== lastSent || now - lastSentT > 250) { send({ t: 'in', ...inp }); lastSent = key; lastSentT = now; }
  }
  render(dt);
}
requestAnimationFrame(frame);
function addFx(f) { f.t0 = performance.now(); G.fxs.push(f); if (G.fxs.length > 200) G.fxs.splice(0, G.fxs.length - 200); }

/* ---------- 畫面 ---------- */
let M = CG.MAP;
function useM(st) { M = (st && st.map) || CG.MAP; return M; }
let VW = 0, VH = 0, DPR = 1, shake = 0;
function resize() { DPR = Math.min(2, devicePixelRatio || 1); VW = innerWidth; VH = innerHeight; cv.width = VW * DPR; cv.height = VH * DPR; }
addEventListener('resize', resize); resize();
function sm(key, x, y, dt) { if (G.local) return [x, y]; const o = G.sm[key]; if (!o || Math.hypot(o[0] - x, o[1] - y) > 160) { G.sm[key] = [x, y]; return [x, y]; } const k = 1 - Math.exp(-dt * 14); o[0] += (x - o[0]) * k; o[1] += (y - o[1]) * k; return o; }
function viewers() { const st = G.st; if (!st) return []; return G.local ? st.players.map(p => p.id) : [G.me]; }
function keyset(pid) { if (!G.local) return 'solo'; if (G.mode === 'local2') return pid ? 'p2' : 'p1'; return 'solo'; }
const R = (a, b) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s); };
function emoji(e, x, y, size, rot) { cx.save(); cx.translate(x, y); if (rot) cx.rotate(rot); cx.font = size + 'px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(e, 0, 0); cx.restore(); }
function text(t, x, y, size, col, align, bold) { cx.font = (bold ? '700 ' : '') + size + 'px "Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif'; cx.textAlign = align || 'center'; cx.textBaseline = 'middle'; cx.fillStyle = col || '#fff'; cx.fillText(t, x, y); }
function rr(x, y, w, h, r) { cx.beginPath(); cx.moveTo(x + r, y); cx.arcTo(x + w, y, x + w, y + h, r); cx.arcTo(x + w, y + h, x, y + h, r); cx.arcTo(x, y + h, x, y, r); cx.arcTo(x, y, x + w, y, r); cx.closePath(); }
function ring(x, y, r, col, dash, w) { cx.save(); cx.strokeStyle = col; cx.lineWidth = w || 3; if (dash) cx.setLineDash(dash); cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.stroke(); cx.restore(); }

function camera(dt) {
  const st = G.st, c = G.cam; let xs = [], ys = [];
  for (const pid of viewers()) { const p = st.players[pid]; if (!p || !p.active) continue; xs.push(p.x); ys.push(p.y); }
  if (st.phase === 'opening' && G.local) { xs.push(M.rally[0]); ys.push(M.rally[1]); }
  const belay = st.ropes.find(r => r.mode === 'belay'); if (belay && G.local) { xs.push(M.ledgeX + 60); ys.push(belay.y); }
  if (st.tutorial && typeof CGTut !== 'undefined') { const tg = CGTut.target(st); if (tg) { xs.push(tg.x); ys.push(tg.y); } }
  if (!xs.length) { xs = [c.x]; ys = [c.y]; }
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const tx = (x0 + x1) / 2, ty = (y0 + y1) / 2;
  const tz = Math.max(0.55, Math.min(1.2, Math.min(VW / (x1 - x0 + 560), VH / (y1 - y0 + 420))));
  const k = 1 - Math.exp(-dt * 5); c.x += (tx - c.x) * k; c.y += (ty - c.y) * k; c.z += (tz - c.z) * k;
  if (G.snapCam) { c.x = tx; c.y = ty; c.z = tz; G.snapCam = false; }
  const hw = VW / 2 / c.z, hh = VH / 2 / c.z;
  c.x = hw * 2 >= M.W ? M.W / 2 : Math.max(hw, Math.min(M.W - hw, c.x));
  c.y = hh * 2 >= M.H ? M.H / 2 : Math.max(hh, Math.min(M.H - hh, c.y));
}
function render(dt) {
  cx.setTransform(DPR, 0, 0, DPR, 0, 0); cx.fillStyle = '#0f1a14'; cx.fillRect(0, 0, VW, VH);
  const st = G.st;
  useM(st);
  if (!st) { G.cam.x += dt * 40; if (G.cam.x > M.W - 200) G.cam.x = 300; G.cam.y = Math.min(500, M.H / 2); G.cam.z = 0.8; drawWorld(null, dt); return; }
  camera(dt); drawWorld(st, dt); drawHud(st); if (st.tutorial) placeTut();
}
function worldTf() { const c = G.cam; let sx = 0, sy = 0; if (shake > 0) { sx = (Math.random() - 0.5) * shake; sy = (Math.random() - 0.5) * shake; shake *= 0.9; } cx.setTransform(DPR * c.z, 0, 0, DPR * c.z, DPR * (VW / 2 - c.x * c.z + sx), DPR * (VH / 2 - c.y * c.z + sy)); }
function toScreen(x, y) { const c = G.cam; return [VW / 2 + (x - c.x) * c.z, VH / 2 + (y - c.y) * c.z]; }

function drawGround(t) {
  cx.fillStyle = '#4c7a3d'; cx.fillRect(0, 0, M.W, M.H);
  const A = M.A; cx.fillStyle = '#d6c08a'; cx.fillRect(A[0] - 20, A[1] - 30, A[2] + 220, A[3] + 80);
  const rf = M.rain && M.rain[0];
  if (rf) { cx.fillStyle = '#35603a'; cx.fillRect(rf[0], rf[1], rf[2], rf[3]);
    for (let i = 0; i < 140; i++) { const x = rf[0] + R(i, 1) * rf[2], y = rf[1] + R(i, 2) * rf[3]; cx.fillStyle = i % 3 ? 'rgba(25,60,30,.35)' : 'rgba(90,140,80,.25)'; cx.beginPath(); cx.ellipse(x, y, 10 + R(i, 3) * 16, 5 + R(i, 4) * 8, R(i, 5) * 3, 0, 7); cx.fill(); } }
  for (const b of (M.bumpy || [])) { cx.save(); cx.beginPath(); cx.rect(b[0], b[1], b[2], b[3]); cx.clip(); cx.strokeStyle = 'rgba(120,88,52,.6)'; cx.lineWidth = 4; cx.lineCap = 'round';
    for (let i = 0; i < b[2] * b[3] / 2600; i++) { const x = b[0] + R(i, 7 + b[0]) * b[2], y = b[1] + R(i, 8 + b[1]) * b[3]; cx.beginPath(); cx.moveTo(x, y); cx.quadraticCurveTo(x + 14, y - 10, x + 30, y + 3); cx.stroke(); } cx.restore(); }
  const s = M.slope; if (s && s[2] > 0) { const g = cx.createLinearGradient(0, s[1], 0, s[1] + s[3]); g.addColorStop(0, '#6f8e4a'); g.addColorStop(1, '#45603a'); cx.fillStyle = g; cx.fillRect(s[0], s[1], s[2], s[3]);
    cx.strokeStyle = 'rgba(255,255,255,.16)'; cx.lineWidth = 4; for (let x = s[0] + 40; x < s[0] + s[2]; x += 90) for (let y = s[1] + 50; y < s[1] + s[3] - 20; y += 90) { cx.beginPath(); cx.moveTo(x - 14, y - 8); cx.lineTo(x, y + 6); cx.lineTo(x + 14, y - 8); cx.stroke(); } }
  cx.fillStyle = '#3b6430'; cx.fillRect(M.ledgeX, M.ledgeY0, Math.max(0, M.chasm[0] - M.ledgeX), M.ledgeY1 - M.ledgeY0);
  const cg = cx.createLinearGradient(M.ledgeX, 0, M.ledgeX + 40, 0); cg.addColorStop(0, '#2a1f14'); cg.addColorStop(1, 'rgba(42,31,20,0)'); cx.fillStyle = cg; cx.fillRect(M.ledgeX, M.ledgeY0, 40, M.ledgeY1 - M.ledgeY0);
  cx.fillStyle = '#6b5235'; cx.fillRect(M.ledgeX - 6, M.ledgeY0, 8, M.ledgeY1 - M.ledgeY0);
  for (let y = M.ledgeY0; y < M.ledgeY1; y += 22) { cx.fillStyle = '#4e3a24'; cx.beginPath(); cx.moveTo(M.ledgeX + 2, y); cx.lineTo(M.ledgeX + 12, y + 11); cx.lineTo(M.ledgeX + 2, y + 22); cx.fill(); }
  const detour = (M.bumpy || []).find(b => b[1] > 700); if (detour) { cx.fillStyle = '#8b806a'; cx.fillRect(detour[0], detour[1] - 40, detour[2], 360); }
  const c = M.chasm; const cg2 = cx.createLinearGradient(c[0], 0, c[0] + c[2], 0); cg2.addColorStop(0, '#0a0d0c'); cg2.addColorStop(0.5, '#14201b'); cg2.addColorStop(1, '#0a0d0c'); cx.fillStyle = cg2; cx.fillRect(c[0], c[1], c[2], c[3]);
  cx.fillStyle = 'rgba(160,200,220,.06)'; for (let i = 0; i < 8; i++) cx.fillRect(c[0], c[1] + ((i * 67 + t * 12) % c[3]), c[2], 18);
  cx.fillStyle = '#dcc68e'; cx.fillRect(c[0] + c[2], M.ledgeY0, M.W - (c[0] + c[2]), M.H - M.ledgeY0);
  cx.fillStyle = '#e8d6a2'; cx.fillRect(M.B[0] - 40, M.B[1] - 30, M.W - M.B[0] + 80, M.B[3] + 80);
}
function drawBridge(st, t) {
  const c = M.chasm, y0 = M.plank[0], y1 = M.plank[1];
  for (let x = c[0] - 6; x < c[0] + c[2] + 6; x += 13) { const sw = st ? CG_sway(st, x) * 5 : 0; cx.fillStyle = (x / 13 | 0) % 2 ? '#8a6338' : '#7a5530'; cx.fillRect(x, y0 + sw, 11, y1 - y0); }
  cx.strokeStyle = '#c9a26b'; cx.lineWidth = 3; [y0, y1].forEach(y => { cx.beginPath(); cx.moveTo(c[0] - 10, y); for (let x = c[0]; x <= c[0] + c[2]; x += 20) cx.lineTo(x, y + (st ? CG_sway(st, x) * 5 : 0) + Math.sin((x - c[0]) / c[2] * Math.PI) * 6); cx.lineTo(c[0] + c[2] + 10, y); cx.stroke(); });
  [[c[0] - 10, y0], [c[0] - 10, y1], [c[0] + c[2] + 10, y0], [c[0] + c[2] + 10, y1]].forEach(([x, y]) => { cx.fillStyle = '#5c3d1e'; cx.fillRect(x - 5, y - 5, 10, 10); });
}
function CG_sway(st, x) { return Math.sin(st.t * 1.7 + x * 0.013) * 0.7 + Math.sin(st.t * 3.1 + 1) * 0.3; }
function drawSolids(t) {
  for (const s of M.solids) {
    const big = s[2] > 300;
    if (big && s[1] >= 740 && s[0] >= 2550) { cx.fillStyle = '#2f7fb0'; cx.fillRect(s[0], s[1], s[2], s[3]); cx.fillStyle = 'rgba(255,255,255,.25)'; for (let x = s[0]; x < s[0] + s[2]; x += 60) cx.fillRect(x + ((t * 20) % 60), s[1] + 8 + Math.sin(x + t) * 3, 30, 3); continue; }
    if (big || s[2] <= 40 && s[3] >= 400) { cx.fillStyle = '#1d3a22'; cx.fillRect(s[0], s[1], s[2], s[3]);
      if (big) for (let x = s[0] + 20; x < s[0] + s[2]; x += 70) { const y = s[1] < 300 ? s[1] + s[3] - 26 : s[1] + 26; emoji(x > 3150 && s[1] < 300 ? '🌴' : '🌳', x + R(x, s[1]) * 20, y, 40); } continue; }
    if (s[0] === 2140) { cx.fillStyle = '#6e6a63'; rr(s[0], s[1], s[2], s[3], 16); cx.fill(); cx.fillStyle = '#5a5650'; for (let i = 0; i < 12; i++) { cx.beginPath(); cx.arc(s[0] + 20 + R(i, 9) * (s[2] - 40), s[1] + 20 + R(i, 10) * (s[3] - 40), 10 + R(i, 11) * 18, 0, 7); cx.fill(); } continue; }
    if (s[0] < 1200) { emoji('🌳', s[0] + s[2] / 2, s[1] + s[3] / 2, 54); continue; }
    cx.fillStyle = '#7d7a72'; rr(s[0], s[1], s[2], s[3], 12); cx.fill(); cx.fillStyle = '#96938a'; rr(s[0] + 6, s[1] + 4, s[2] - 16, s[3] / 2, 8); cx.fill();
  }
}
function drawWreck(t) {
  const A = M.A; cx.save(); cx.translate(A[0] + 125, A[1] + 10); cx.rotate(-0.08);
  cx.fillStyle = '#c9ccd1'; rr(-130, -30, 250, 56, 26); cx.fill(); cx.fillStyle = '#9aa0a8'; rr(-130, 6, 250, 20, 10); cx.fill();
  cx.fillStyle = '#3d4b5c'; for (let i = 0; i < 8; i++) { rr(-100 + i * 26, -18, 14, 12, 4); cx.fill(); }
  cx.fillStyle = '#c33'; cx.fillRect(-128, -6, 250, 4);
  cx.fillStyle = '#2b2b2b'; cx.beginPath(); cx.moveTo(120, -30); cx.lineTo(140, -10); cx.lineTo(126, 4); cx.lineTo(140, 20); cx.lineTo(120, 26); cx.fill();
  cx.restore();
  cx.save(); cx.translate(A[0] + 220, A[1] + A[3] - 10); cx.rotate(0.12); cx.fillStyle = '#b8bcc2'; cx.beginPath(); cx.moveTo(-90, -8); cx.lineTo(90, -16); cx.lineTo(110, 8); cx.lineTo(-90, 10); cx.fill(); cx.restore();
  for (let i = 0; i < 6; i++) { const k = ((t * 0.25 + i / 6) % 1); cx.fillStyle = 'rgba(90,90,90,' + (0.35 * (1 - k)) + ')'; cx.beginPath(); cx.arc(A[0] + 258 + k * 30 + Math.sin(k * 6 + i) * 8, A[1] - 20 - k * 120, 10 + k * 26, 0, 7); cx.fill(); }
}
function drawB(t) {
  const b = M.B; cx.save(); cx.setLineDash([14, 10]); cx.strokeStyle = 'rgba(255,255,255,.7)'; cx.lineWidth = 4; rr(b[0], b[1], b[2], b[3], 30); cx.stroke(); cx.restore();
  emoji('🛶', b[0] + b[2] - 60, b[1] + 60, 64); emoji('🚩', b[0] + 50, b[1] + 40, 40);
  cx.fillStyle = 'rgba(255,255,255,.85)'; rr(b[0] + b[2] / 2 - 70, b[1] + b[3] - 46, 140, 30, 10); cx.fill(); text('SOS 救援點', b[0] + b[2] / 2, b[1] + b[3] - 31, 18, '#244', 'center', true);
}
function drawRain(t) {
  for (const r of M.rain) {
    cx.strokeStyle = 'rgba(200,225,250,.45)'; cx.lineWidth = 1.4; cx.beginPath();
    for (let i = 0; i < 260; i++) { const x = r[0] + ((R(i, 20) * r[2] + t * 40) % r[2]), y = r[1] + ((R(i, 21) * r[3] + t * 620) % r[3]); cx.moveTo(x, y); cx.lineTo(x - 4, y + 14); }
    cx.stroke();
  }
}

function hpCol(h) { return h >= 90 ? '#69db7c' : h >= 50 ? '#ffd43b' : h > 0 ? '#ff922b' : '#ff6b6b'; }
function bar(x, y, w, v) { cx.fillStyle = 'rgba(0,0,0,.55)'; rr(x - w / 2 - 1, y - 1, w + 2, 6, 3); cx.fill(); cx.fillStyle = hpCol(v); rr(x - w / 2, y, w * Math.max(0, v) / 100, 4, 2); cx.fill(); }
function drawTarp(x, y, w, h, a) { cx.save(); cx.translate(x, y); if (a) cx.rotate(a); cx.fillStyle = 'rgba(40,120,210,.82)'; rr(-w / 2, -h / 2, w, h, 6); cx.fill(); cx.strokeStyle = 'rgba(255,255,255,.35)'; cx.lineWidth = 1.5; for (let i = -w / 2 + 6; i < w / 2; i += 8) { cx.beginPath(); cx.moveTo(i, -h / 2 + 2); cx.lineTo(i, h / 2 - 2); cx.stroke(); } cx.restore(); }
function drawStick(x, y, a, len, col) { cx.save(); cx.translate(x, y); cx.rotate(a || 0); cx.strokeStyle = col || '#8b5a2b'; cx.lineWidth = 5; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(-len / 2, 0); cx.lineTo(len / 2, 0); cx.stroke(); cx.restore(); }
function drawItem(it, x, y, a) {
  if (it.kind === 'stick') drawStick(x, y, a == null ? 0.5 : a, 40);
  else if (it.kind === 'cloth') { cx.save(); cx.translate(x, y); cx.rotate(0.2); cx.fillStyle = '#ff8c3a'; rr(-14, -10, 28, 20, 4); cx.fill(); cx.fillStyle = '#fff'; cx.fillRect(-14, -2, 28, 4); cx.restore(); }
  else if (it.kind === 'gun') emoji('🔫', x, y, 24);
  else if (it.kind === 'whet') { cx.fillStyle = '#8f8b84'; cx.beginPath(); cx.ellipse(x, y, 24, 15, 0, 0, 7); cx.fill(); cx.fillStyle = '#a9a59d'; cx.beginPath(); cx.ellipse(x - 4, y - 4, 14, 7, 0, 0, 7); cx.fill(); }
  else if (it.kind === 'spear') { drawStick(x, y, a == null ? -0.6 : a, 46, '#9b6a35'); cx.save(); cx.translate(x, y); cx.rotate(a == null ? -0.6 : a); cx.fillStyle = '#e8d5b0'; cx.beginPath(); cx.moveTo(23, -4); cx.lineTo(34, 0); cx.lineTo(23, 4); cx.fill(); cx.restore(); }
  else if (it.kind === 'torch') { drawStick(x, y, a == null ? -1.2 : a, 34); if (it.lit) { const fl = 1 + Math.sin(performance.now() / 80) * 0.12; emoji('🔥', x + Math.cos(a == null ? -1.2 : a) * 18, y + Math.sin(a == null ? -1.2 : a) * 18 - 4, 22 * fl); } else { cx.fillStyle = '#333'; cx.beginPath(); cx.arc(x + Math.cos(a == null ? -1.2 : a) * 17, y + Math.sin(a == null ? -1.2 : a) * 17, 5, 0, 7); cx.fill(); } }
}
function cargoDraw(st, c, x, y) {
  if (c.st === 'lost') return;
  if (c.st === 'bag') return;
  const sz = c.r * 1.7;
  if (c.st === 'ground' || c.st === 'belay') { cx.fillStyle = 'rgba(0,0,0,.25)'; cx.beginPath(); cx.ellipse(x, y + c.r * 0.6, c.r, c.r * 0.45, 0, 0, 7); cx.fill(); }
  if (c.covered && c.st !== 'back') drawTarp(x, y, c.r * 2.4, c.r * 2, 0);
  if (c.id === 'pilot') {
    cx.save(); cx.translate(x, y); cx.rotate((c.ang || 0)); cx.fillStyle = '#2e4a7a'; rr(-26, -10, 52, 20, 9); cx.fill(); cx.fillStyle = '#fff'; cx.fillRect(-4, -10, 7, 20); cx.restore();
    emoji('🧑‍✈️', x + Math.cos(c.ang || 0) * 22, y + Math.sin(c.ang || 0) * 22, 26);
  } else if (c.st === 'back') { emoji(c.emoji, x, y - 6, sz * 0.8); drawTarp(x, y - 6, c.r * 1.8, c.r * 1.5, 0.1); }
  else emoji(c.emoji, x, y, sz);
  if (c.hp < 100 || c.st === 'ground') bar(x, y + c.r + 6, 30, c.hp);
}
function drawCart(st, cart, x, y) {
  if (!cart.alive) return;
  const a = Math.atan2(cart.hy, cart.hx);
  cx.save(); cx.translate(x, y); cx.rotate(a);
  cx.fillStyle = 'rgba(0,0,0,.28)'; rr(-28, -18, 58, 42, 8); cx.fill();
  cx.fillStyle = '#2a2a2a'; [[-18, -21], [12, -21], [-18, 17], [12, 17]].forEach(([u, v]) => { rr(u, v, 12, 6, 3); cx.fill(); });
  cx.fillStyle = '#9c6b3c'; rr(-26, -18, 52, 36, 6); cx.fill(); cx.strokeStyle = '#5f3e1f'; cx.lineWidth = 3; cx.strokeRect(-26, -18, 52, 36);
  cx.strokeStyle = '#444'; cx.lineWidth = 4; cx.beginPath(); cx.moveTo(-26, -12); cx.lineTo(-38, -14); cx.moveTo(-26, 12); cx.lineTo(-38, 14); cx.moveTo(-38, -14); cx.lineTo(-38, 14); cx.stroke();
  cx.restore();
  cart.load.forEach((id, k) => { const c = CG.cargoById(st, id); emoji(c.id === 'pilot' ? '🧑‍✈️' : c.emoji, x + (k % 2 ? 9 : -9), y + (k < 2 ? -6 : 6), c.id === 'pilot' ? 24 : 20); });
  if (cart.covered) drawTarp(x, y, 50, 34, a);
  if (cart.lashed) { cx.save(); cx.translate(x, y); cx.rotate(a); cx.strokeStyle = '#d9a560'; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(-24, -16); cx.lineTo(24, 16); cx.moveTo(-24, 16); cx.lineTo(24, -16); cx.stroke(); cx.restore(); }
  if (cart.load.length) { const lo = Math.min(...cart.load.map(id => CG.cargoById(st, id).hp)); bar(x, y + 26, 34, lo); }
}
function drawStretcher(st, S, x, y) {
  const a = S.ang || 0; cx.save(); cx.translate(x, y); cx.rotate(a);
  cx.strokeStyle = '#8b5a2b'; cx.lineWidth = 5; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(-40, -11); cx.lineTo(40, -11); cx.moveTo(-40, 11); cx.lineTo(40, 11); cx.stroke();
  cx.fillStyle = S.covered && S.tarpLocked ? 'rgba(40,120,210,.9)' : '#ff8c3a'; cx.fillRect(-28, -11, 56, 22); cx.restore();
  S.load.forEach((id, k) => { const c = CG.cargoById(st, id); if (c.id === 'pilot') { emoji('🧑‍✈️', x, y, 26); } else emoji(c.emoji, x + (k ? 12 : -8), y, 20); });
  if (S.covered) drawTarp(x, y, 50, 28, a);
}
function drawPlayer(st, p, x, y, t) {
  if (!p.active) return;
  const col = COLORS[p.ci % 4];
  if (p.fall > 0) { const k = p.fall / 1.6; cx.globalAlpha = k; cx.fillStyle = col; cx.beginPath(); cx.arc(x, y, 14 * k, 0, 7); cx.fill(); cx.globalAlpha = 1; if (k > 0.7) text('啊——', x, y - 30, 16, '#fff', 'center', true); return; }
  cx.fillStyle = 'rgba(0,0,0,.3)'; cx.beginPath(); cx.ellipse(x, y + 10, 13, 6, 0, 0, 7); cx.fill();
  cx.fillStyle = col; cx.beginPath(); cx.arc(x, y, 14, 0, 7); cx.fill(); cx.strokeStyle = '#1b1b1b'; cx.lineWidth = 2; cx.stroke();
  const ex = p.fx * 5, ey = p.fy * 5; cx.fillStyle = '#fff'; [[-4, -3], [4, -3]].forEach(([u, v]) => { cx.beginPath(); cx.arc(x + u * Math.abs(p.fy || 0.3) + ex, y + v + ey, 3, 0, 7); cx.fill(); });
  if (p.bag.length) { cx.fillStyle = '#6b4a2b'; rr(x - p.fx * 14 - 7, y - p.fy * 14 - 7, 14, 14, 4); cx.fill(); }
  if (p.stun > 0) emoji('💫', x, y - 22, 16);
  if (p.anchor) { cx.strokeStyle = '#d9a560'; cx.lineWidth = 3; cx.beginPath(); cx.arc(x, y, 18, -1, 1); cx.stroke(); }
  text(p.name, x, y - 26, 12, '#fff', 'center', true);
}
function ropeLine(x0, y0, x1, y1, len, ratio) {
  const d = Math.hypot(x1 - x0, y1 - y0), slack = Math.max(0, (len || d) - d);
  const col = ratio > 0.8 ? '#ff4d4d' : ratio > 0.5 ? '#ff9f43' : '#e2b878';
  cx.strokeStyle = 'rgba(0,0,0,.35)'; cx.lineWidth = 5; cx.beginPath(); cx.moveTo(x0, y0 + 3); cx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + slack * 0.6 + 3, x1, y1 + 3); cx.stroke();
  cx.strokeStyle = col; cx.lineWidth = 3; cx.beginPath(); cx.moveTo(x0, y0); cx.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + slack * 0.6, x1, y1); cx.stroke();
}
function chip(x, y, key, label, col) {
  const m = chipMetrics(key, label); const x0 = x - m.w / 2; cx.fillStyle = 'rgba(12,18,14,.82)'; rr(x0, y - 11, m.w, 22, 7); cx.fill();
  cx.fillStyle = col; rr(x0 + 2, y - 9, m.kw - 2, 18, 5); cx.fill(); text(key, x0 + m.kw / 2 + 1, y, 13, '#111', 'center', true); text(label, x0 + m.kw + m.lw / 2 - 2, y, 13, '#fff');
}
function chipMetrics(key, label) {
  cx.font = '700 13px "Noto Sans TC",sans-serif'; const kw = cx.measureText(key).width + 10; cx.font = '13px "Noto Sans TC",sans-serif'; const lw = cx.measureText(label).width + 10;
  return { kw, lw, w: kw + lw, h: 22 };
}
function hintChips(st, pid) {
  const p = st.players[pid]; if (!p || !p.active || p.fall > 0) return [];
  const cxs = CG.contexts(st, pid), ks = KEYNAME[keyset(pid)], out = [];
  if (cxs.e) out.push({ key: ks.E, label: cxs.e.holdK ? cxs.e.label + '／按住' + cxs.e.holdLabel : (cxs.e.hold ? '按住' + cxs.e.label : cxs.e.label), col: '#ffd43b', ring: cxs.e.x != null ? { x: cxs.e.x, y: cxs.e.y, r: 24 } : null });
  const q = cxs.q, busy = p.hold && p.hold.k !== 'item';
  const qUseful = q && (st.tutorial || ['belay', 'lash', 'untie', 'none'].includes(q.k) || (q.k === 'tether' && p.x > M.chasm[0] - 330 && p.x < M.chasm[0] + M.chasm[2] + 80) || (q.k === 'tow' && !busy));
  if (qUseful) out.push({ key: ks.Q, label: '🪢 ' + q.label, col: '#e2b878', ring: q.x != null ? { x: q.x, y: q.y, r: 29 } : null });
  const fUseful = cxs.f && (st.tutorial || (cxs.f.k === 'wrap' && p.x < 1250 || cxs.f.k === 'unwrap' && p.x > 1250 || cxs.f.on && p.x > 1250 || (p.x < 1250 && !cxs.f.on && (cxs.f.k === 'coverCart' ? st.cart.load.some(id => CG.cargoById(st, id).water) : cxs.f.k === 'coverStr' ? true : cxs.f.k === 'coverCargo' && CG.cargoById(st, cxs.f.id).water))));
  if (fUseful) out.push({ key: ks.F, label: cxs.f.label, col: '#4dabf7', ring: cxs.f.x != null ? { x: cxs.f.x, y: cxs.f.y, r: 34 } : null });
  if (cxs.sp && (cxs.sp.k !== 'radio' || st.phase === 'opening')) out.push({ key: ks.SP, label: cxs.sp.label + (cxs.sp.k === 'radio' ? ' ' + Math.round(p.batt) + '%' : ''), col: '#c0eb75', ring: null });
  const near = viewers().some(o => o !== pid && st.players[o] && Math.hypot(st.players[o].x - p.x, st.players[o].y - p.y) < 150);
  const other = near ? viewers().find(o => o !== pid) : null;
  const off = other != null && p.x <= st.players[other].x ? -75 : near ? 75 : 0;
  return out.map((c, i) => Object.assign(c, { x: p.x + off, y: p.y - 46 - i * 25 }));
}
function drawGhost(g, t) {
  const pul = g.ready ? 0.45 + 0.25 * Math.sin(t * 6) : 0.28; cx.globalAlpha = pul;
  if (g.k === 'stretcher') { cx.save(); cx.translate(g.x, g.y); cx.strokeStyle = '#fff'; cx.setLineDash([6, 5]); cx.lineWidth = 3; cx.beginPath(); cx.moveTo(-40, -11); cx.lineTo(40, -11); cx.moveTo(-40, 11); cx.lineTo(40, 11); cx.stroke(); cx.fillStyle = '#ffb27a'; cx.fillRect(-28, -11, 56, 22); cx.restore(); }
  else if (g.k === 'torch') { drawStick(g.x, g.y - 30, -1.2, 34, '#fff'); emoji('🔥', g.x + 6, g.y - 50, 22); }
  else if (g.k === 'spear') { drawItem({ kind: 'spear' }, g.x, g.y - 34, -0.6); }
  else if (g.k === 'relight') emoji('🔥', g.x, g.y - 40, 22);
  cx.globalAlpha = 1;
}

function drawWorld(st, dt) {
  useM(st); const t = performance.now() / 1000; worldTf();
  drawGround(t); drawSolids(t); drawWreck(t); drawBridge(st, t); drawB(t);
  if (!st) { drawRain(t); return; }
  // 開場的集合點
  if (st.phase === 'opening') { const k = 0.5 + 0.5 * Math.sin(t * 3); ring(M.rally[0], M.rally[1], 150 + k * 10, 'rgba(255,220,120,.8)', [12, 10], 4); emoji('🔥', M.rally[0], M.rally[1] + 20, 34); }
  if (st.tutorial && st.tut && st.tut.show && st.tut.show.mark) { const mk = st.tut.show.mark, k = 0.55 + 0.45 * Math.sin(t * 4); ring(mk.x, mk.y, 26 + k * 8, 'rgba(255,220,80,.95)', [8, 6], 4); text(mk.label || '這裡', mk.x, mk.y - 36, 15, '#ffd43b', 'center', true); }
  for (const it of st.items) { if (it.st !== 'ground' && it.st !== 'fixed') continue; if (st.tutorial && typeof CGTut !== 'undefined' && !CGTut.vis(st, 'items', it.id) && st.tut.show.items !== true) continue; drawItem(it, it.x, it.y); }
  if (st.stretcher && !st.stretcher.holders.length) { const S = st.stretcher, [x, y] = sm('S', S.x, S.y, dt); drawStretcher(st, S, x, y); }
  for (const c of st.cargo) if (c.st === 'ground' || c.st === 'belay') { if (st.tutorial && typeof CGTut !== 'undefined' && !CGTut.vis(st, 'cargo', c.id)) continue; const [x, y] = sm('c' + c.id, c.x, c.y, dt); if (c.st === 'belay') continue; cargoDraw(st, c, x, y); }
  if (st.cart.alive && !st.cart.belay && !(st.tutorial && typeof CGTut !== 'undefined' && !CGTut.vis(st, 'cart'))) { const [x, y] = sm('cart', st.cart.x, st.cart.y, dt); drawCart(st, st.cart, x, y); }
  // 繩子
  for (const r of st.ropes) {
    const p = st.players[r.p]; const [px, py] = sm('p' + p.id, p.x, p.y, dt);
    if (r.mode === 'tow') { const tg = r.tk === 'cart' ? st.cart : CG.cargoById(st, r.id); const [tx, ty] = sm(r.tk === 'cart' ? 'cart' : 'c' + tg.id, tg.x, tg.y, dt); ropeLine(px, py, tx, ty, r.len, (r.tension || 0) / st.T.ropeSnap); if (tg.hang) text('懸空中！', tx, ty - 34, 14, '#ffd43b', 'center', true); }
    else if (r.mode === 'tether') { const q = st.players[r.id]; const [qx, qy] = sm('p' + q.id, q.x, q.y, dt); ropeLine(px, py, qx, qy, r.len, 0); }
  }
  for (const p of st.players) {
    if (!p.active) continue; const [x, y] = sm('p' + p.id, p.x, p.y, dt);
    drawPlayer(st, p, x, y, t);
    const h = p.hold;
    if (h && h.k === 'cargo') { const c = CG.cargoById(st, h.id); cargoDraw(st, c, x + p.fx * 16, y + p.fy * 16 - 4); }
    if (h && h.k === 'item') { const it = st.items.find(i => i.id === h.id); if (it) drawItem(it, x + p.fx * 16, y + p.fy * 16, it.kind === 'gun' ? 0 : Math.atan2(p.fy, p.fx) - 0.4); }
    if (p.back) cargoDraw(st, CG.cargoById(st, p.back), x - p.fx * 6, y - 4);
  }
  for (const c of st.cargo) if (c.st === 'duo') { const [x, y] = sm('c' + c.id, c.x, c.y, dt); cargoDraw(st, c, x, y); }
  if (st.stretcher && st.stretcher.holders.length) { const S = st.stretcher, [x, y] = sm('S', S.x, S.y, dt); drawStretcher(st, S, x, y); }
  // 垂降
  for (const r of st.ropes) if (r.mode === 'belay') {
    const p = st.players[r.p], tg = r.tk === 'cart' ? st.cart : CG.cargoById(st, r.id), H = st.T.belayHeight, k = Math.min(1, r.h / H);
    const bx = M.ledgeX + 34, by = r.y; ropeLine(p.x, p.y, bx, by + k * 30, 0, (r.tension || 0) / st.T.ropeSnap);
    cx.save(); cx.globalAlpha = 0.6 + 0.4 * k; const sc = 1 - 0.35 * (1 - k);
    if (r.tk === 'cart') { cx.translate(bx, by + k * 30); cx.scale(sc, sc); drawCart(st, st.cart, 0, 0); } else { cx.translate(bx, by + k * 30); cx.scale(sc, sc); cargoDraw(st, tg, 0, 0); }
    cx.restore();
    // 側面量尺：越往下越接近地面；顏色表示速度
    const gx = M.ledgeX + 86, gy = by - 60, gh = 120; cx.fillStyle = 'rgba(10,14,12,.8)'; rr(gx - 12, gy - 8, 24, gh + 16, 8); cx.fill();
    cx.fillStyle = '#6b5235'; cx.fillRect(gx - 4, gy, 8, gh); const v = r.v, vc = v < st.T.impactSafe * 0.8 ? '#69db7c' : v < st.T.impactSafe * 1.4 ? '#ffd43b' : '#ff6b6b';
    cx.fillStyle = vc; cx.beginPath(); cx.arc(gx, gy + k * gh, 9, 0, 7); cx.fill(); cx.fillStyle = '#3d2'; cx.fillRect(gx - 10, gy + gh, 20, 4);
    if (r.free) text('自由落下！', gx, gy - 20, 15, '#ff6b6b', 'center', true);
  }
  for (const m of st.mons) { if (st.tutorial && typeof CGTut !== 'undefined' && !CGTut.vis(st, 'mon')) continue; const [x, y] = sm(m.id, m.x, m.y, dt); cx.save(); cx.translate(x, y); if (m.vx > 2) cx.scale(-1, 1); emoji('🐗', 0, 0, 38); cx.restore(); if (m.mode === 'sleep') emoji('💤', x + 16, y - 22, 16); else if (m.scared > 0) emoji('💦', x + 16, y - 22, 16); else if (m.mode === 'chase') emoji('❗', x, y - 26, 16); }
  drawRain(t);
  // 雨林的樹冠比較暗；火把照亮
  for (const it of st.items) if (it.kind === 'torch' && it.lit && it.st !== 'used') { const g = cx.createRadialGradient(it.x, it.y, 10, it.x, it.y, 150); g.addColorStop(0, 'rgba(255,190,90,.35)'); g.addColorStop(1, 'rgba(255,190,90,0)'); cx.fillStyle = g; cx.beginPath(); cx.arc(it.x, it.y, 150, 0, 7); cx.fill(); }
  // 線上開場：天色暗，只看得到身邊
  if (!G.local && st.phase === 'opening') { const p = st.players[G.me]; if (p) { const g = cx.createRadialGradient(p.x, p.y, 160, p.x, p.y, 420); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.88)'); cx.fillStyle = g; cx.fillRect(p.x - 3000, p.y - 3000, 6000, 6000); } }
  // 對講機定位
  const now = st.t + st.open;
  for (const pg of st.pings) { const age = now - pg.t; if (age > 7) continue; for (const v of viewers()) { if (v !== pg.from && pg.heard.indexOf(v) < 0) continue; const col = COLORS[st.players[pg.from].ci % 4]; ring(pg.x, pg.y, 20 + (age % 1) * 30, col, null, 3); emoji('📻', pg.x, pg.y - 34, 20); } }
  // 提示：可互動的目標圈起來＋按鍵小標籤
  for (const pid of viewers()) {
    const p = st.players[pid]; if (!p || !p.active || p.fall > 0) continue; const cxs = CG.contexts(st, pid);
    if (cxs.ghost) drawGhost(cxs.ghost, t);
    hintChips(st, pid).forEach(c => {
      if (c.ring) ring(c.ring.x, c.ring.y, c.ring.r, c.col, [6, 5], 3);
      chip(c.x, c.y, c.key, c.label, c.col);
    });
    if (p.pend && p.pend.c.hold) { const k = Math.min(1, p.pend.t / p.pend.c.hold); cx.strokeStyle = '#ffd43b'; cx.lineWidth = 4; cx.beginPath(); cx.arc(p.x, p.y, 22, -1.57, -1.57 + k * 6.28); cx.stroke(); }
  }
  drawFx(st, t);
}
function drawFx(st, t) {
  const now = performance.now();
  G.fxs = G.fxs.filter(f => now - f.t0 < (f.k === 'say' ? 2200 : f.k === 'radio' ? 1600 : 1400));
  for (const f of G.fxs) {
    const a = (now - f.t0) / 1000, k = Math.min(1, a / 1.4); cx.globalAlpha = 1 - k * k;
    if (f.k === 'dmg') text('-' + f.v, f.x + 10, f.y - 20 - a * 30, 18, '#ff6b6b', 'center', true);
    else if (f.k === 'wet') emoji('💧', f.x + 12, f.y - 10 + a * 20, 14);
    else if (f.k === 'say') { cx.globalAlpha = 1; cx.font = '14px "Noto Sans TC",sans-serif'; const w = cx.measureText(f.text).width + 16; cx.fillStyle = '#fff'; rr(f.x - w / 2, f.y - 40, w, 24, 10); cx.fill(); cx.beginPath(); cx.moveTo(f.x - 5, f.y - 17); cx.lineTo(f.x, f.y - 8); cx.lineTo(f.x + 5, f.y - 17); cx.fill(); text(f.text, f.x, f.y - 28, 14, '#222'); }
    else if (f.k === 'info' && f.x) text(f.text, f.x, f.y - 40 - a * 20, 15, '#fff', 'center', true);
    else if (f.k === 'snap') { text('啪！繩子斷了', f.x, f.y - 30 - a * 20, 18, '#ff6b6b', 'center', true); }
    else if (f.k === 'catch') text('拉住了！', f.x, f.y - 30 - a * 20, 17, '#69db7c', 'center', true);
    else if (f.k === 'land') text(f.soft ? '穩穩落地' : '砰！', f.x, f.y - 30 - a * 20, 18, f.soft ? '#69db7c' : '#ff6b6b', 'center', true);
    else if (f.k === 'lost') text(f.text, f.x, f.y - 20 - a * 20, 16, '#bbb', 'center', true);
    else if (f.k === 'jump') text('咚！', f.x, f.y - 26, 16, '#fff', 'center', true);
    else if (f.k === 'boar') emoji('💥', f.x, f.y - 6, 30);
    else if (f.k === 'bang') { if (a < 0.05) shake = 14; emoji('💥', f.x + f.fx * 30, f.y + f.fy * 30, 26); text('砰！', f.x, f.y - 40, 22, '#fff', 'center', true); }
    else if (f.k === 'stab') emoji(f.hit ? '💢' : '〰️', f.x, f.y, 22);
    else if (f.k === 'wave') ring(f.x, f.y, 30 + a * 140, 'rgba(255,160,60,.8)', null, 4);
    else if (f.k === 'radio') { ring(f.x, f.y, Math.min(f.range, a * f.range * 1.2), 'rgba(192,235,117,.7)', [10, 8], 3); if (!f.heard.length && a < 1.2 && viewers().indexOf(f.pid) >= 0) text('📻 沙沙…沒人收到', f.x, f.y - 60, 15, '#c0eb75', 'center', true); }
    cx.globalAlpha = 1;
  }
}

/* ---------- 抬頭資訊 ---------- */
const STATE_ICON = { ground: '', held: '✋', duo: '👥', bag: '🎒', back: '🎒', cart: '🛒', stretcher: '🛏️', belay: '🪢', lost: '💀' };
const TYPE_ICON = { duo: '👥 兩人抬', hands: '✋ 手拿', bag: '🎒 包包' };
function drawHud(st) {
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  // 左上：時間與工具
  const tt = Math.floor(st.t), clock = st.phase === 'opening' ? '開場' : Math.floor(tt / 60) + ':' + String(tt % 60).padStart(2, '0');
  const items = ['⏱ ' + clock]; if (st.opts.rope) items.push('🪢×' + st.ropeUses); if (st.opts.tarp) items.push('🟦×' + st.tarps);
  const gun = st.items.find(i => i.kind === 'gun' && i.st !== 'used'); if (gun && st.players.some(p => p.hold && p.hold.id === 'gun')) items.push('🔫×' + gun.ammo);
  cx.fillStyle = 'rgba(12,20,15,.82)'; rr(10, 10, 96 + items.length * 70, 34, 10); cx.fill();
  items.forEach((s, i) => text(s, 22 + i * 76, 27, 16, '#fff', 'left', i === 0));
  // 貨物狀態
  st.cargo.forEach((c, i) => {
    const x = 10 + i * 74, y = 50; cx.fillStyle = 'rgba(12,20,15,.82)'; rr(x, y, 70, 40, 9); cx.fill();
    emoji(c.emoji, x + 16, y + 17, 20); text((STATE_ICON[c.st] || '') + (CG.inB(c.x, c.y) && c.st !== 'lost' ? '✅' : ''), x + 52, y + 15, 13, '#fff');
    cx.fillStyle = '#333'; rr(x + 6, y + 31, 58, 5, 2); cx.fill(); cx.fillStyle = hpCol(c.hp); rr(x + 6, y + 31, 58 * c.hp / 100, 5, 2); cx.fill();
    if (c.water) text('💧', x + 62, y + 6, 10, '#fff');
  });
  // 開場提示與清單
  if (st.phase === 'opening') {
    if (!st.manifest) { cx.fillStyle = 'rgba(12,20,15,.85)'; rr(VW / 2 - 190, 56, 380, 38, 12); cx.fill(); text('📻 找到隊友，回飛機殘骸旁 🔥 集合', VW / 2, 75, 17, '#fff', 'center', true); }
    else drawManifest(st);
    const ks = G.local && G.mode === 'local2' ? '玩家1 WASD・E・Q・F・Space　｜　玩家2 方向鍵・Enter・右Shift・/・.' : 'WASD／方向鍵 走・E 手・Q 繩子・F 防水布・Space 道具／對講機';
    cx.fillStyle = 'rgba(12,20,15,.75)'; cx.font = '13px sans-serif'; const w = cx.measureText(ks).width + 30; rr(VW / 2 - w / 2, VH - 64, w, 26, 8); cx.fill(); text(ks, VW / 2, VH - 51, 13, '#cfd8cc');
  }
  // 對講機：畫面外的隊友位置箭頭
  const now = st.t + st.open;
  for (const pg of st.pings) { if (now - pg.t > 7) continue; for (const v of viewers()) { if (pg.heard.indexOf(v) < 0) continue; edgeArrow(pg.x, pg.y, COLORS[st.players[pg.from].ci % 4], Math.round(Math.hypot(pg.x - st.players[v].x, pg.y - st.players[v].y) / 10) + 'm'); } }
  // 對講機電量（開場時）
  if (st.phase === 'opening') viewers().forEach((pid, i) => { const p = st.players[pid]; cx.fillStyle = 'rgba(12,20,15,.82)'; rr(10 + i * 120, 96, 112, 26, 8); cx.fill(); text('📻 ' + p.name + ' ' + Math.round(p.batt) + '%', 18 + i * 120, 109, 13, p.batt > 20 ? '#c0eb75' : '#ff6b6b', 'left'); });
  drawMini(st);
}
function edgeArrow(x, y, col, label) {
  const [sx, sy] = toScreen(x, y); if (sx > 20 && sx < VW - 20 && sy > 20 && sy < VH - 20) return;
  const cxm = VW / 2, cym = VH / 2, a = Math.atan2(sy - cym, sx - cxm); const ex = Math.max(30, Math.min(VW - 30, sx)), ey = Math.max(130, Math.min(VH - 80, sy));
  cx.save(); cx.translate(ex, ey); cx.rotate(a); cx.fillStyle = col; cx.beginPath(); cx.moveTo(16, 0); cx.lineTo(-10, -10); cx.lineTo(-10, 10); cx.fill(); cx.restore(); text('📻 ' + label, ex, ey - 20, 13, '#fff', 'center', true);
}
function drawManifest(st) {
  const w = 420, h = 64 + st.cargo.length * 30 + 46, x = VW / 2 - w / 2, y = Math.max(100, VH / 2 - h / 2);
  cx.fillStyle = 'rgba(245,238,220,.97)'; rr(x, y, w, h, 14); cx.fill();
  text('📋 運送清單', x + 20, y + 28, 20, '#2b2b2b', 'left', true); text('送到海邊的 SOS 救援點', x + w - 20, y + 28, 13, '#666', 'right');
  st.cargo.forEach((c, i) => { const yy = y + 62 + i * 30; emoji(c.emoji, x + 34, yy, 22); text(c.name, x + 58, yy, 16, '#222', 'left', true); text(TYPE_ICON[c.type] + (c.water ? '　💧怕水' : '') + (c.frag >= 0.9 ? '　⚠️易碎' : ''), x + 170, yy, 14, '#444', 'left'); text('$' + c.value, x + w - 20, yy, 14, '#866', 'right'); });
  const yy = y + h - 26; let s = ''; st.players.forEach(p => { s += (p.ok ? '✅ ' : '⬜ ') + p.name + '　'; }); text(s, x + 20, yy, 14, '#333', 'left');
  const me = viewers().map(pid => st.players[pid]).filter(p => !p.ok); if (me.length) text('按 ' + me.map(p => KEYNAME[keyset(p.id)].E).join('／') + ' 確認', x + w - 20, yy, 14, '#b5651d', 'right', true);
}
function drawMini(st) {
  const w = Math.min(560, VW - 40), h = 38, x0 = VW / 2 - w / 2, y0 = VH - 30 - h + 20, sx = w / M.W, sy = h / 500;
  cx.fillStyle = 'rgba(12,20,15,.7)'; rr(x0 - 6, y0 - 6, w + 12, h + 12, 8); cx.fill();
  const z = (r, c) => { cx.fillStyle = c; cx.fillRect(x0 + r[0] * sx, y0 + (r[1] - 250) * sy, r[2] * sx, r[3] * sy); };
  z([0, 250, M.W, 500], '#4c7a3d'); z(M.A, '#d6c08a'); if (M.rain[0]) z(M.rain[0], '#2c5131'); if (M.slope && M.slope[2]) z(M.slope, '#6f8e4a'); z(M.chasm, '#0a0d0c'); z([M.chasm[0], M.plank[0], M.chasm[2], M.plank[1] - M.plank[0]], '#8a6338'); z([M.chasm[0] + M.chasm[2], 250, M.W - (M.chasm[0] + M.chasm[2]), 500], '#dcc68e'); z(M.B, '#f4e3b0');
  cx.fillStyle = '#6b5235'; cx.fillRect(x0 + M.ledgeX * sx - 1, y0, 2, (M.ledgeY1 - 250) * sy);
  const dot = (x, y, c, r) => { cx.fillStyle = c; cx.beginPath(); cx.arc(x0 + x * sx, y0 + Math.max(0, Math.min(500, y - 250)) * sy, r, 0, 7); cx.fill(); };
  st.mons.forEach(m => dot(m.x, m.y, '#a0522d', 3)); if (st.cart.alive) dot(st.cart.x, st.cart.y, '#c08040', 3.5);
  st.cargo.forEach(c => { if (c.st !== 'lost') dot(c.x, c.y, '#fff', 2); }); st.players.forEach(p => { if (p.active) dot(p.x, p.y, COLORS[p.ci % 4], 3.5); });
}

/* ---------- 結算 ---------- */
function showResult() {
  const st = G.st, r = st.result; if (!r) return; G.shownRes = true;
  let prev = G.lastRes; if (!prev) { try { prev = JSON.parse(localStorage.getItem('cg_last') || 'null'); } catch (e) { } }
  G.lastRes = { rope: r.rope, cond: r.cond, time: r.time, coins: r.coins }; try { localStorage.setItem('cg_last', JSON.stringify(G.lastRes)); } catch (e) { }
  let h = '<table class="res">' + r.rows.map(x => '<tr><td>' + x.emoji + ' ' + x.name + '</td><td class="st-' + x.status + '">' + x.status + '</td><td class="n">' + x.hp + '%</td><td class="n">' + (x.wet ? '💧' + x.wet : '') + '</td><td class="n">🪙 ' + x.coins + '</td></tr>').join('') + '</table>';
  h += '<div class="row" style="justify-content:space-between"><div>⏱ ' + Math.floor(r.time / 60) + ':' + String(r.time % 60).padStart(2, '0') + '　平均貨況 ' + r.cond + '%</div><div style="font-size:20px"><b>🪙 ' + r.coins + '</b> <small style="color:#a9b5a6">（含時間獎勵 ' + r.bonus + '）</small></div></div>';
  h += '<div class="cmp">這趟：' + (r.rope ? '🪢 帶繩子（剩 ' + r.ropeLeft + ' 次）' : '🚫 不帶繩子') + '　' + (r.tarp ? '🟦 防水布' : '🚫 防水布') + '</div>';
  if (prev) h += '<div class="cmp">上一趟（' + (prev.rope ? '帶繩子' : '不帶繩子') + '）：貨況 ' + prev.cond + '%・' + prev.time + ' 秒・🪙 ' + prev.coins + '</div>';
  h += r.awards.map(a => '<div class="aw">🏆 <b>' + a.t + '</b>　' + esc(a.who) + '<br><small>' + a.why + '</small></div>').join('');
  $('#resBody').innerHTML = h; $('#swapTxt').textContent = r.rope ? '不帶繩子' : '帶繩子';
  const host = G.local || (G.room && G.room.players[G.slot] && G.room.players[G.slot].host); $('#bAgain').disabled = $('#bSwap').disabled = !host;
  if (st.tutorial) { $('#bSwap').classList.add('hide'); $('#bAgain').textContent = '再學一次'; } else { $('#bSwap').classList.remove('hide'); $('#bAgain').textContent = '再跑一次'; }
  show('#result');
}

/* ---------- 調整面板 ---------- */
function curT() { return G.st ? G.st.T : G.T; }
function buildTune() {
  const T = curT(), D = CG.T_DEFAULT;
  let h = '<h3>⚙️ 手感調整 <small style="color:#a9b5a6">（` 或 F1 關閉）</small></h3>';
  h += CG.TUNE.map(([k, n, a, b, s]) => '<div class="tr' + (T[k] !== D[k] ? ' ch' : '') + '" data-k="' + k + '"><span>' + n + '</span><input type="range" min="' + a + '" max="' + b + '" step="' + s + '" value="' + T[k] + '"><span class="v">' + fmt(T[k]) + '</span></div>').join('');
  h += '<div class="row"><button id="tCopy">📋 複製數值</button><button id="tReset">↺ 預設</button></div><textarea id="tOut" readonly placeholder="按「複製數值」後，這裡也會顯示，可以直接貼給我"></textarea>';
  $('#tune').innerHTML = h;
  $('#tune').querySelectorAll('.tr').forEach(row => { const k = row.dataset.k, inp = row.querySelector('input'); inp.oninput = () => { const v = +inp.value; setTune(k, v); row.querySelector('.v').textContent = fmt(v); row.classList.toggle('ch', v !== CG.T_DEFAULT[k]); }; });
  $('#tCopy').onclick = () => { const T = curT(), diff = {}; for (const [k] of CG.TUNE) if (T[k] !== CG.T_DEFAULT[k]) diff[k] = T[k]; const txt = '貨到為止 v3 手感數值（改過的）：' + JSON.stringify(diff) + '\n全部：' + JSON.stringify(Object.fromEntries(CG.TUNE.map(([k]) => [k, T[k]]))); $('#tOut').value = txt; try { navigator.clipboard.writeText(txt).catch(() => { }); } catch (e) { } $('#tOut').select(); try { document.execCommand('copy'); } catch (e) { } $('#tCopy').textContent = '✅ 已複製'; setTimeout(() => { $('#tCopy').textContent = '📋 複製數值'; }, 1500); };
  $('#tReset').onclick = () => { for (const [k] of CG.TUNE) setTune(k, CG.T_DEFAULT[k]); buildTune(); };
}
function fmt(v) { return Math.abs(v) < 1 && v !== 0 ? v.toFixed(3).replace(/0+$/, '') : String(Math.round(v * 100) / 100); }
function setTune(k, v) { G.T[k] = v; if (G.st && G.local) G.st.T[k] = v; if (!G.local) send({ t: 'tune', k, v }); try { const s = {}; for (const [kk] of CG.TUNE) if (G.T[kk] !== CG.T_DEFAULT[kk]) s[kk] = G.T[kk]; localStorage.setItem('cg_tune', JSON.stringify(s)); } catch (e) { } }
function toggleTune() { const el = $('#tune'); if (el.classList.contains('hide')) { buildTune(); el.classList.remove('hide'); } else el.classList.add('hide'); }
buildTune();

/* ---------- 新手教學提示框（貼在目標旁邊，帶小箭頭；目標在畫面外才靠邊緣） ---------- */
function tutRect(l, t, r, b) { return { l, t, r, b, w: r - l, h: b - t }; }
function tutHit(a, b, pad) { if (!a || !b) return false; const p = pad == null ? 0 : pad; return a.l < b.r + p && a.r > b.l - p && a.t < b.b + p && a.b > b.t - p; }
function tutCenters(a, b) { return Math.hypot((a.l + a.r) / 2 - (b.l + b.r) / 2, (a.t + a.b) / 2 - (b.t + b.b) / 2); }
function tutWorldBox(x, y, w, h) {
  const [x0, y0] = toScreen(x - w / 2, y - h / 2), [x1, y1] = toScreen(x + w / 2, y + h / 2);
  return tutRect(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1));
}
function tutTargetRect() {
  if (!G.st || !G.st.tutorial || typeof CGTut === 'undefined') return null;
  const tg = CGTut.target(G.st); if (!tg) return null;
  const r = tg.r || 26;
  return Object.assign(tutWorldBox(tg.x, tg.y, r * 2, r * 2), { kind: tg.kind, id: tg.id, label: tg.label });
}
function tutNameRects() {
  const out = [], st = G.st; if (!st) return out;
  st.players.forEach(p => {
    if (!p.active || p.fall > 0) return;
    const label = p.name, [sx, sy] = toScreen(p.x, p.y - 26);
    cx.font = '700 12px "Noto Sans TC",sans-serif';
    const w = cx.measureText(label).width + 10;
    out.push(Object.assign(tutRect(sx - w / 2, sy - 10, sx + w / 2, sy + 10), { kind: 'player', text: label }));
  });
  const tg = typeof CGTut !== 'undefined' && CGTut.target(st);
  if (tg && tg.label && tg.kind !== 'mark') {
    const [sx, sy] = toScreen(tg.x, tg.y - (tg.r || 24) - 16);
    cx.font = '700 13px "Noto Sans TC",sans-serif';
    const w = cx.measureText(tg.label).width + 12;
    out.push(Object.assign(tutRect(sx - w / 2, sy - 11, sx + w / 2, sy + 11), { kind: 'target', text: tg.label }));
  }
  return out;
}
function tutPlayerRects() {
  const st = G.st, out = []; if (!st) return out;
  st.players.forEach(p => { if (p.active && p.fall <= 0) out.push(Object.assign(tutWorldBox(p.x, p.y, 32, 32), { kind: 'body', id: p.id })); });
  return out;
}
function tutHudRects() {
  const out = [];
  [['#hudBtns', 0], ['#tune', 0], ['#result .card', 0]].forEach(([sel]) => {
    const e = document.querySelector(sel); if (!e || e.classList.contains('hide') || e.classList.contains('hidden')) return;
    const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden') return;
    const b = e.getBoundingClientRect(); if (b.width > 2 && b.height > 2) out.push(tutRect(b.left, b.top, b.right, b.bottom));
  });
  out.push(tutRect(8, 8, 10 + 5 * 74, 94));
  out.push(tutRect(VW / 2 - 290, VH - 56, VW / 2 + 290, VH - 4));
  return out;
}
function tutChipRects() {
  const out = [], st = G.st; if (!st) return out;
  for (const pid of viewers()) {
    hintChips(st, pid).forEach(c => {
      const m = chipMetrics(c.key, c.label);
      const [x0, y0] = toScreen(c.x - m.w / 2, c.y - 11), [x1, y1] = toScreen(c.x + m.w / 2, c.y + 11);
      out.push(Object.assign(tutRect(Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)), { kind: 'chip', text: c.key + ' ' + c.label }));
    });
  }
  return out;
}
function tutPopupRect() {
  const e = document.querySelector('#result:not(.hide) .card'); if (!e) return null;
  const r = e.getBoundingClientRect(); return tutRect(r.left, r.top, r.right, r.bottom);
}
function tutTargetOnScreen(tg, canvas) {
  if (!tg) return false;
  const l = Math.max(tg.l, canvas.l), t = Math.max(tg.t, canvas.t), r = Math.min(tg.r, canvas.r), b = Math.min(tg.b, canvas.b);
  return r - l > 20 && b - t > 20;
}
function renderTut() {
  const b = $('#tut'), st = G.st; if (!b || !st || !st.tutorial || typeof CGTut === 'undefined') return;
  const s = CGTut.cur(st); if (!s) { b.classList.add('hide'); return; }
  b.classList.remove('hide');
  const n = CGTut.STEPS.length;
  b.innerHTML = '<i class="ptr" aria-hidden="true"></i><div class="st">🎓 新手教學　' + (st.tut.i + 1) + ' / ' + n + '　' + (s.title || '') + '</div><div class="tx">' + s.t + '</div><div class="row" style="margin:8px 0 0">' + (s.last ? '<button class="big" id="tutHome">🏠 回主選單</button>' : '<button id="tutSkip">跳過教學</button>') + '</div>';
  b.querySelector('#tutSkip') && (b.querySelector('#tutSkip').onclick = () => { toMenu(); });
  b.querySelector('#tutHome') && (b.querySelector('#tutHome').onclick = () => { toMenu(); });
}
function placeTut() {
  const b = $('#tut'); if (!b || !G.st || !G.st.tutorial) return;
  useM(G.st); if (CG.useMap) CG.useMap(G.st);
  if (b.dataset.i !== String(G.st.tut.i)) { renderTut(); b.dataset.i = String(G.st.tut.i); G.tutSide = null; }
  const cw = Math.max(200, b.offsetWidth || 260), ch = Math.max(64, b.offsetHeight || 96);
  const CLEAR = 8, GAP = 16, NEAR = 260;
  const canvas = tutRect(CLEAR, CLEAR, VW - CLEAR, VH - CLEAR);
  const tg = tutTargetRect(), names = tutNameRects(), players = tutPlayerRects();
  const huds = tutHudRects(), chips = tutChipRects(), pop = tutPopupRect();
  const on = tutTargetOnScreen(tg, canvas);
  const obstacles = names.concat(chips, players, huds, pop ? [pop] : []);
  const blocked = (placed) => {
    if (placed.l < canvas.l - 0.5 || placed.t < canvas.t - 0.5 || placed.r > canvas.r + 0.5 || placed.b > canvas.b + 0.5) return true;
    if (tg && on && tutHit(placed, tg, CLEAR)) return true;
    if (pop && tutHit(placed, pop, CLEAR)) return true;
    if (chips.some(n => tutHit(placed, n, CLEAR))) return true;
    if (names.some(n => tutHit(placed, n, CLEAR))) return true;
    if (players.some(n => tutHit(placed, n, CLEAR))) return true;
    if (huds.some(n => tutHit(placed, n, CLEAR))) return true;
    return false;
  };
  // 目標＋貼在它上頭的名牌，當成一塊來選邊
  let box = tg;
  if (tg) {
    box = tutRect(tg.l, tg.t, tg.r, tg.b);
    names.filter(n => n.kind === 'target' || tutHit(n, tg, 12)).forEach(n => { box = tutRect(Math.min(box.l, n.l), Math.min(box.t, n.t), Math.max(box.r, n.r), Math.max(box.b, n.b)); });
  }
  const clampPos = (x0, y0) => {
    const x = Math.max(canvas.l, Math.min(canvas.r - cw, x0));
    const y = Math.max(canvas.t, Math.min(canvas.b - ch, y0));
    return { x, y, placed: tutRect(x, y, x + cw, y + ch) };
  };
  const score = (x0, y0, id, tail) => {
    const c = clampPos(x0, y0);
    let sc = 200 - Math.abs(c.x - x0) - Math.abs(c.y - y0);
    if (tg) {
      const d = tutCenters(c.placed, tg);
      sc += Math.max(0, 280 - d);
      if (d > NEAR + 20) sc -= (d - NEAR) * 2;
    }
    if (blocked(c.placed)) sc -= 2000;
    if (id === 'right') sc += 12;
    if (G.tutSide && id === G.tutSide) sc += 80;
    return { id, tail, x: c.x, y: c.y, sc, placed: c.placed };
  };
  const cands = [];
  if (on && box) {
    const midY = (box.t + box.b) / 2, midX = (box.l + box.r) / 2;
    const ys = [];
    for (let y = midY - ch / 2 - 80; y <= midY - ch / 2 + 80; y += 14) ys.push(y);
    ys.unshift(midY - ch / 2);
    const xs = [];
    for (let x = midX - cw / 2 - 80; x <= midX - cw / 2 + 80; x += 14) xs.push(x);
    xs.unshift(midX - cw / 2);
    [GAP, GAP + 12, GAP + 28, GAP + 48].forEach(g => {
      ys.forEach(y => { cands.push(score(box.r + g, y, 'right', 'left')); cands.push(score(box.l - g - cw, y, 'left', 'right')); });
      xs.forEach(x => { cands.push(score(x, box.t - g - ch, 'above', 'bottom')); cands.push(score(x, box.b + g, 'below', 'top')); });
    });
  }
  cands.sort((a, b) => b.sc - a.sc);
  const goodSide = c => c && (c.id === 'right' || c.id === 'left' || c.id === 'above' || c.id === 'below') && !blocked(c.placed) && (!tg || tutCenters(c.placed, tg) <= NEAR);
  let pick = cands.find(goodSide);
  if (G.tutSide) {
    const keep = cands.find(c => c.id === G.tutSide && goodSide(c));
    if (keep && pick && (keep.id === pick.id || pick.sc - keep.sc < 70)) pick = keep;
  }
  // 目標在畫面外（或沒有世界目標，例如結算）：才靠邊緣停
  if (!pick && (!on || !tg)) {
    const docks = [];
    const cxm = tg ? (tg.l + tg.r) / 2 : VW / 2, cym = tg ? (tg.t + tg.b) / 2 : VH / 2;
    const edgeX = cxm < VW / 2 ? canvas.l + 4 : canvas.r - cw - 4;
    const edgeY = Math.max(canvas.t + 4, Math.min(canvas.b - ch - 4, cym - ch / 2));
    docks.push(score(edgeX, edgeY, 'dock', ''));
    docks.push(score(canvas.l + 4, canvas.t + 4, 'dock', ''));
    docks.push(score(canvas.r - cw - 4, canvas.t + 4, 'dock', ''));
    docks.push(score(canvas.l + 4, canvas.b - ch - 4, 'dock', ''));
    docks.push(score(canvas.r - cw - 4, canvas.b - ch - 4, 'dock', ''));
    docks.sort((a, b) => b.sc - a.sc);
    pick = docks.find(c => !blocked(c.placed)) || docks[0];
  }
  if (!pick && cands.length) pick = cands.find(c => !blocked(c.placed)) || cands[0];
  if (!pick) pick = { x: canvas.l, y: canvas.t, id: 'dock', tail: '', placed: tutRect(canvas.l, canvas.t, canvas.l + cw, canvas.t + ch) };
  const dock = !on || !tg || pick.id === 'dock' || !pick.tail;
  if (!dock) G.tutSide = pick.id;
  b.style.left = Math.round(pick.x) + 'px';
  b.style.top = Math.round(pick.y) + 'px';
  b.dataset.side = dock ? '' : (pick.tail || '');
  b.classList.toggle('dock', dock);
  if (!dock && tg) {
    if (pick.tail === 'left' || pick.tail === 'right') {
      const mid = (tg.t + tg.b) / 2 - pick.y;
      b.style.setProperty('--ptr', Math.max(14, Math.min(ch - 14, mid)) + 'px');
    } else {
      const mid = (tg.l + tg.r) / 2 - pick.x;
      b.style.setProperty('--ptr', Math.max(16, Math.min(cw - 16, mid)) + 'px');
    }
  }
}
function tutLayout() {
  placeTut();
  const b = $('#tut'), br = b && !b.classList.contains('hide') ? b.getBoundingClientRect() : null;
  const callout = br ? tutRect(br.left, br.top, br.right, br.bottom) : null;
  const target = tutTargetRect();
  const canvas = tutRect(8, 8, VW - 8, VH - 8);
  return {
    callout, target, names: tutNameRects(), chips: tutChipRects(), players: tutPlayerRects(),
    hud: tutHudRects(), popup: tutPopupRect(),
    onScreen: tutTargetOnScreen(target, canvas),
    dist: callout && target ? tutCenters(callout, target) : null,
    side: b ? b.dataset.side : '', dock: !!(b && b.classList.contains('dock'))
  };
}
G.placeTut = placeTut; G.tutLayout = tutLayout; G.startTutorial = startTutorial; G.renderTut = renderTut;
