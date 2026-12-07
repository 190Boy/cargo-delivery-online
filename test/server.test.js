// node test/server.test.js — 線上房間：開房、加入、出發、送按鍵會動、調整數值、結算
process.env.PORT = String(4600 + Math.floor(Math.random() * 300));
const { rooms, server } = require('../server.js'); const WebSocket = require('ws');
const URL = 'ws://localhost:' + process.env.PORT + '/ws'; const sleep = ms => new Promise(r => setTimeout(r, ms));
let fail = 0, pass = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
function client() { const ws = new WebSocket(URL); const c = { ws, msgs: [], last: {} }; ws.on('message', d => { const m = JSON.parse(d); c.msgs.push(m); c.last[m.t] = m; }); c.send = m => ws.send(JSON.stringify(m)); c.open = new Promise(r => ws.on('open', r)); return c; }
(async () => {
  await sleep(200);
  const h = await (async () => { const c = client(); await c.open; return c; })(); h.send({ t: 'create', name: '百九' }); await sleep(200);
  ok(h.last.joined && /^\d{4}$/.test(h.last.joined.code), '開房沒拿到房號'); const code = h.last.joined.code;
  const g = client(); await g.open; g.send({ t: 'join', code, name: '朋友' }); await sleep(200);
  ok(g.last.joined && g.last.joined.slot === 1, '加入失敗'); ok(h.last.room.room.players.filter(Boolean).length === 2, '房間應該有 2 人');
  const bad = client(); await bad.open; bad.send({ t: 'join', code: '0000', name: 'x' }); await sleep(150); ok(bad.last.err, '錯的房號應該回錯誤'); bad.ws.close();
  g.send({ t: 'start' }); await sleep(150); ok(!rooms.get(code).st, '非房主不能出發');
  h.send({ t: 'opts', rope: false, tarp: true, skip: true }); await sleep(100); ok(h.last.room.room.opts.rope === false, '房主改設定沒生效');
  h.send({ t: 'start' }); await sleep(400);
  ok(h.last.s && g.last.s && h.last.s.s.phase === 'play', '出發後兩人都應該收到狀態'); ok(g.last.you && g.last.you.pid === 1, '應該知道自己是幾號');
  ok(h.last.s.s.opts.rope === false && h.last.s.s.ropeUses === 0, '不帶繩子的設定沒帶進遊戲');
  const x0 = g.last.s.s.players[1].x; g.send({ t: 'in', mx: 1, my: 0, b: 0 }); await sleep(800); g.send({ t: 'in', mx: 0, my: 0, b: 0 }); await sleep(150);
  const x1 = g.last.s.s.players[1].x; ok(x1 > x0 + 50, '送按鍵後角色應該會動 ' + x0 + '→' + x1);
  h.send({ t: 'tune', k: 'walk', v: 180 }); await sleep(150); ok(rooms.get(code).st.T.walk === 180, '調整數值沒生效'); h.send({ t: 'tune', k: 'walk', v: 99999 }); await sleep(100); ok(rooms.get(code).st.T.walk <= 220, '調整數值應該有上限');
  h.send({ t: 'tune', k: '__proto__', v: 1 }); await sleep(50);
  h.send({ t: 'end' }); await sleep(300); ok(h.last.s.s.phase === 'end' && h.last.s.s.result, '結算沒出來');
  h.send({ t: 'again' }); await sleep(300); ok(h.last.s.s.phase === 'play', '再跑一次沒開始');
  const r = await fetch('http://localhost:' + process.env.PORT + '/healthz'); ok((await r.text()) === 'ok', 'healthz');
  const idx = await fetch('http://localhost:' + process.env.PORT + '/'); ok((await idx.text()).includes('貨到為止'), '首頁');
  const trav = await fetch('http://localhost:' + process.env.PORT + '/..%2fserver.js'); ok(trav.status === 404, '不能讀到伺服器檔案');
  h.ws.close(); g.ws.close(); await sleep(100);
  console.log('伺服器測試：' + pass + ' 通過，' + fail + ' 失敗'); server.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
