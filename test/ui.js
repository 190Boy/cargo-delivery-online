// NODE_PATH=<playwright> node test/ui.js — 真的瀏覽器：本機雙人（真鍵盤＋腳本按鍵跑完整條路，帶／不帶繩子）、線上兩人、截圖 /workspace/cargo_v1_*.png
const { chromium } = require('playwright');
process.env.PORT = String(4900 + Math.floor(Math.random() * 90));
const { server } = require('../server.js');
const BASE = 'http://localhost:' + process.env.PORT + '/';
const OUT = '/workspace/cargo_v1_'; const sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = []; let pass = 0; const ok = (c, m) => { if (c) pass++; else { errors.push(m); console.log('✗ ' + m); } };
const shots = [];
async function page(br, vp) { const pg = await br.newPage({ viewport: vp || { width: 1280, height: 800 } }); pg.on('pageerror', e => errors.push('頁面錯誤：' + e.message)); pg.on('console', m => { if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION/.test(m.text())) errors.push('console：' + m.text()); }); return pg; }
async function shot(pg, name) { await pg.screenshot({ path: OUT + name + '.png' }); shots.push(OUT + name + '.png'); }
const ev = (pg, f, a) => pg.evaluate(f, a);
async function start(pg, o) {
  await pg.goto(BASE + '?t=' + Date.now()); await sleep(400);
  if (o.rope === false) await pg.click('#tRope'); if (o.skip) await pg.click('#tSkip'); if (o.solo) await pg.click('[data-m=local1]');
  await pg.click('#bStart'); await sleep(300);
}
// 擺場景（只用來拍截圖／定位，動作本身都用按鍵）
async function setup(pg, f, a) { await ev(pg, f, a); await ev(pg, () => { __cg.snapCam = true; }); await sleep(120); }
async function key(pg, k, ms) { await pg.keyboard.down(k); await sleep(ms || 60); await pg.keyboard.up(k); await sleep(80); }

(async () => {
  const br = await chromium.launch();
  // ---------- 1. 本機雙人：真鍵盤 ----------
  const pg = await page(br);
  await start(pg, {});
  let s = await ev(pg, () => ({ ph: __cg.st.phase, m: !!__cg.st.manifest, n: __cg.st.players.length }));
  ok(s.ph === 'opening' && s.n === 2, '本機雙人應該從開場開始');
  await sleep(300); s = await ev(pg, () => !!__cg.st.manifest); ok(s, '本機雙人散得近，應該很快就跳出清單');
  await key(pg, 'Space'); s = await ev(pg, () => __cg.st.players[0].batt); ok(s < 100, '玩家 1 按 Space 應該用對講機');
  await key(pg, 'KeyE'); await key(pg, 'Enter'); await sleep(200);
  s = await ev(pg, () => __cg.st.phase); ok(s === 'play', '兩人都確認清單後應該出發（E 和 Enter）');
  // 玩家 1 用 WASD 走到醫療箱、E 拿起；玩家 2 用方向鍵走
  const p1x = await ev(pg, () => __cg.st.players[0].x);
  await pg.keyboard.down('KeyD'); await pg.keyboard.down('ArrowLeft'); await sleep(500); await pg.keyboard.up('KeyD'); await pg.keyboard.up('ArrowLeft');
  s = await ev(pg, () => [__cg.st.players[0].x, __cg.st.players[1].x]); ok(s[0] > p1x + 20, 'WASD 沒讓玩家 1 走'); 
  await setup(pg, () => { const st = __cg.st, c = __cg.CG.cargoById(st, 'medkit'); st.players[0].x = c.x - 18; st.players[0].y = c.y; });
  await key(pg, 'KeyE'); s = await ev(pg, () => __cg.st.players[0].hold && __cg.st.players[0].hold.id); ok(s === 'medkit', 'E 沒拿起醫療箱');
  await key(pg, 'KeyF'); s = await ev(pg, () => __cg.st.players[0].back); ok(s === 'medkit', 'F 沒把醫療箱包起來揹著');
  // 玩家 2：右 Shift 拖燃料桶
  await setup(pg, () => { const st = __cg.st, c = __cg.CG.cargoById(st, 'fuel'); st.players[1].x = c.x + 30; st.players[1].y = c.y; });
  await key(pg, 'ShiftRight'); s = await ev(pg, () => __cg.st.ropes.some(r => r.mode === 'tow' && r.p === 1 && r.id === 'fuel')); ok(s, '右 Shift 沒讓玩家 2 綁上燃料桶');
  await key(pg, 'ShiftRight'); s = await ev(pg, () => __cg.st.ropes.length); ok(s === 0, '右 Shift 再按一次應該解開');

  // 截圖 A：路線上拖著走（雨林樹根）＋隊友在斜坡
  await setup(pg, () => { const st = __cg.st, CG = __cg.CG; const f = CG.cargoById(st, 'fuel'), m = CG.cargoById(st, 'medkit'); const a = st.players[0], b = st.players[1];
    a.back = null; m.st = 'ground'; a.hold = null; st.ropes = []; a.x = 820; a.y = 470; f.x = 760; f.y = 480; b.x = 1330; b.y = 520; m.x = 1290; m.y = 520; });
  await key(pg, 'KeyQ'); await key(pg, 'Enter'); await key(pg, 'ShiftRight');
  await pg.keyboard.down('KeyD'); await pg.keyboard.down('ArrowRight'); await pg.keyboard.down('ArrowUp'); await sleep(1600); await pg.keyboard.up('ArrowUp'); await sleep(500);
  s = await ev(pg, () => __cg.st.ropes.map(r => r.mode + ':' + r.id + ':' + r.p).join(',')); ok(/tow:fuel:0/.test(s), '截圖場景：玩家 1 沒拖著燃料桶 ' + s);
  await shot(pg, 'rope_tow'); await pg.keyboard.up('KeyD'); await pg.keyboard.up('ArrowRight');

  // 截圖 B：斷崖垂降（推車綁好、按住 Q 放繩）
  await setup(pg, () => { const st = __cg.st, CG = __cg.CG; st.ropes = []; const cart = st.cart; cart.x = 2215; cart.y = 470; cart.vx = cart.vy = 0; cart.load = []; ['pilot', 'fuel', 'medkit'].forEach(id => { const c = CG.cargoById(st, id); c.st = 'cart'; c.holders = []; c.hp = 100; cart.load.push(id); });
    st.players.forEach(p => { p.hold = null; p.back = null; }); cart.pushers = []; const a = st.players[0], b = st.players[1]; a.x = 2160; a.y = 470; b.x = 2272; b.y = 430; st.mons.forEach(m => { m.mode = 'sleep'; m.x = 4400; m.y = 300; }); });
  await key(pg, 'KeyQ'); s = await ev(pg, () => !!__cg.st.cart.lashed); ok(s, 'Q 沒把貨綁上推車');
  s = await ev(pg, () => __cg.CG.contexts(__cg.st, 1).q); ok(s && s.k === 'belay', '玩家 2 在崖邊時右 Shift 應該是垂降 ' + JSON.stringify(s));
  await key(pg, 'ShiftRight'); s = await ev(pg, () => __cg.st.ropes.some(r => r.mode === 'belay')); ok(s, '右 Shift 沒開始垂降');
  for (let i = 0; i < 6; i++) { await pg.keyboard.down('ShiftRight'); await sleep(90); await pg.keyboard.up('ShiftRight'); await sleep(260); }
  s = await ev(pg, () => { const r = __cg.st.ropes.find(r => r.mode === 'belay'); return r ? r.h : -1; }); ok(s > 5, '按住放繩沒往下 h=' + s);
  await shot(pg, 'belay_cliff');
  let land = null; for (let i = 0; i < 60 && !land; i++) { await pg.keyboard.down('ShiftRight'); await sleep(90); await pg.keyboard.up('ShiftRight'); await sleep(280); land = await ev(pg, () => __cg.st.ropes.some(r => r.mode === 'belay') ? null : { x: __cg.st.cart.x }); }
  ok(land && land.x > 2300, '推車垂降沒落到崖下');
  s = await ev(pg, () => __cg.st.cargo.filter(c => c.st === 'cart').map(c => Math.round(c.hp))); ok(s.every(h => h >= 95), '用點放的方式垂降，貨應該幾乎沒事 ' + s);

  // 截圖 C：擔架（預覽 → 做好 → 機長躺上去、蓋防水布 → 兩人抬過雨林）
  await setup(pg, () => { const st = __cg.st, CG = __cg.CG; st.ropes = []; st.players.forEach(p => { p.hold = null; p.back = null; }); st.cart.x = 400; st.cart.y = 300; st.cart.load.forEach(id => { CG.cargoById(st, id).st = 'ground'; }); st.cart.load = []; st.cart.lashed = null;
    const pl = CG.cargoById(st, 'pilot'); pl.x = 760; pl.y = 460; pl.hp = 100; const a = st.players[0], b = st.players[1]; const s1 = st.items.find(i => i.id === 'stick1'), s2 = st.items.find(i => i.id === 'stick2'), cl = st.items.find(i => i.id === 'cloth1');
    s1.st = s2.st = cl.st = 'ground'; s1.x = 640; s1.y = 380; s2.x = 700; s2.y = 330; cl.x = 690; cl.y = 400; a.x = 600; a.y = 380; b.x = 800; b.y = 500; CG.cargoById(st, 'fuel').x = 300; CG.cargoById(st, 'fuel').y = 700; CG.cargoById(st, 'medkit').x = 250; CG.cargoById(st, 'medkit').y = 700; });
  await setup(pg, () => { const a = __cg.st.players[0]; a.x = 625; a.y = 380; });
  await key(pg, 'KeyE'); s = await ev(pg, () => __cg.st.players[0].hold && __cg.st.players[0].hold.id); ok(s === 'stick1', 'E 沒撿起木棍');
  await pg.keyboard.down('KeyD'); await sleep(450); await pg.keyboard.up('KeyD'); await sleep(150);
  s = await ev(pg, () => __cg.CG.contexts(__cg.st, 0).ghost); ok(s && s.k === 'stretcher', '拿著木棍靠近另一根和布，應該出現擔架預覽 ' + JSON.stringify(s));
  await shot(pg, 'ghost_preview');
  await key(pg, 'KeyE'); s = await ev(pg, () => !!__cg.st.stretcher); ok(s, 'E 沒做出擔架');
  await setup(pg, () => { const st = __cg.st, S = st.stretcher; S.x = 740; S.y = 420; st.players[1].x = 795; st.players[1].y = 475; });
  s = await ev(pg, () => __cg.CG.contexts(__cg.st, 1).e); ok(s && s.k === 'loadStr', '玩家 2 在機長旁 Enter 應該是搬上擔架 ' + JSON.stringify(s));
  await key(pg, 'Enter'); s = await ev(pg, () => __cg.CG.cargoById(__cg.st, 'pilot').st); ok(s === 'stretcher', 'Enter 沒把機長搬上擔架');
  await setup(pg, () => { const st = __cg.st; st.players[0].x = 740; st.players[0].y = 460; });
  await key(pg, 'KeyF'); s = await ev(pg, () => __cg.st.stretcher.covered); ok(s, 'F 沒幫擔架蓋防水布');
  await setup(pg, () => { const st = __cg.st, S = st.stretcher; st.players[0].x = S.x - 40; st.players[0].y = S.y; st.players[1].x = S.x + 40; st.players[1].y = S.y; });
  await key(pg, 'KeyE'); await key(pg, 'Enter'); s = await ev(pg, () => __cg.st.stretcher.holders.length); ok(s === 2, '兩人沒抬起擔架');
  const hpPilot = await ev(pg, () => __cg.CG.cargoById(__cg.st, 'pilot').hp);
  await pg.keyboard.down('KeyD'); await pg.keyboard.down('ArrowRight'); await sleep(1800); await shot(pg, 'rain_stretcher'); await sleep(600); await pg.keyboard.up('KeyD'); await pg.keyboard.up('ArrowRight');
  s = await ev(pg, () => ({ x: __cg.st.stretcher.x, hp: __cg.CG.cargoById(__cg.st, 'pilot').hp })); ok(s.x > 830, '擔架沒被抬著走'); ok(s.hp >= hpPilot - 0.1, '蓋好防水布的擔架穿過雨林，機長不該受損');

  // 截圖 D：火把＋山豬（拿火把的人護送搬醫療箱的人）
  await setup(pg, () => { const st = __cg.st, CG = __cg.CG; st.players.forEach(p => { p.hold = null; p.back = null; }); st.stretcher.holders = []; st.stretcher.x = 500; st.stretcher.y = 300;
    const s3 = st.items.find(i => i.id === 'stick3'), c2 = st.items.find(i => i.id === 'cloth2'), f = CG.cargoById(st, 'fuel'); f.x = 1860; f.y = 600; s3.st = c2.st = 'ground'; s3.x = 1800; s3.y = 560; c2.x = 1830; c2.y = 590;
    const a = st.players[0], b = st.players[1]; a.x = 1795; a.y = 560; b.x = 1760; b.y = 470; const m = CG.cargoById(st, 'medkit'); m.x = 1740; m.y = 470; m.hp = 100; st.mons = [{ id: 'mz', x: 2080, y: 420, vx: 0, vy: 0, r: 18, mode: 'chase', tgt: 1, scared: 0, cd: 0, stun: 0 }]; });
  await key(pg, 'KeyE'); await setup(pg, () => { const a = __cg.st.players[0]; a.x = 1825; a.y = 575; });
  s = await ev(pg, () => __cg.CG.contexts(__cg.st, 0).ghost); ok(s && s.k === 'torch', '拿木棍到布和燃料桶旁應該預覽火把 ' + JSON.stringify(s));
  await key(pg, 'KeyE'); s = await ev(pg, () => { const t = __cg.st.items.find(i => i.kind === 'torch'); return t && t.lit; }); ok(s, 'E 沒做出點著的火把');
  await key(pg, 'Enter'); s = await ev(pg, () => __cg.st.players[1].hold && __cg.st.players[1].hold.id); ok(s === 'medkit', '玩家 2 沒拿起醫療箱');
  await setup(pg, () => { const a = __cg.st.players[0]; a.x = 1830; a.y = 470; });
  await pg.keyboard.down('KeyD'); await pg.keyboard.down('ArrowRight'); await sleep(900); await pg.keyboard.up('KeyD'); await pg.keyboard.up('ArrowRight'); await key(pg, 'Space'); await sleep(250);
  await shot(pg, 'torch_boar');
  s = await ev(pg, () => ({ hit: __cg.fxs.filter(f => f.k === 'boar').length, sc: __cg.st.mons[0] && __cg.st.mons[0].scared })); ok(s.sc > 0, '揮火把應該嚇跑山豬');

  // 截圖 E：調整面板（`）＋複製數值
  await key(pg, 'Backquote'); s = await pg.isVisible('#tune'); ok(s, '` 沒打開調整面板');
  await pg.$eval('#tune .tr[data-k=ropeLen] input', el => { el.value = 95; el.dispatchEvent(new Event('input')); });
  s = await ev(pg, () => __cg.st.T.ropeLen); ok(s === 95, '拉滑桿沒有即時改繩長');
  await pg.click('#tCopy'); s = await pg.inputValue('#tOut'); ok(/"ropeLen":95/.test(s), '複製數值沒有包含改過的繩長');
  await shot(pg, 'tuning_panel'); await key(pg, 'F1'); s = await pg.isVisible('#tune'); ok(!s, 'F1 沒關掉調整面板');
  await ev(pg, () => localStorage.removeItem('cg_tune'));

  // ---------- 2. 腳本按鍵跑完整條路：帶／不帶繩子 ----------
  const R = {};
  for (const rope of [true, false]) {
    await start(pg, { rope, skip: true });
    await ev(pg, () => { __cg.st.T.monSpeed = 0; __cg.st.seed = 11; __cg.bot = CGBot.makeBot(__cg.CG, __cg.st, {}); __cg.botOnly = true; __cg.speed = 10; });
    if (rope) { await pg.waitForFunction(() => __cg.st.t > 45, null, { timeout: 60000 }).catch(() => {}); }
    await pg.waitForFunction(() => __cg.st && __cg.st.phase === 'end', null, { timeout: 90000 }).catch(() => errors.push((rope ? '帶' : '不帶') + '繩子：腳本沒在時間內跑完'));
    R[rope] = await ev(pg, () => __cg.st.result);
    ok(await pg.isVisible('#result'), '結算畫面沒出現');
    ok(R[rope] && R[rope].rows.every(r => r.status !== '沒送到'), (rope ? '帶' : '不帶') + '繩子：有貨沒送到');
    if (!rope) { await shot(pg, 'settlement'); const cmp = await pg.textContent('#resBody'); ok(/上一趟（帶繩子）/.test(cmp), '結算應該比較上一趟（帶繩子）'); }
    await ev(pg, () => { __cg.bot = null; __cg.speed = 1; });
  }
  ok(R[true] && R[false] && R[true].cond > R[false].cond, '帶繩子貨況應該比較好');
  console.log('瀏覽器腳本：帶繩子 ' + (R[true] && R[true].time) + ' 秒 ' + (R[true] && R[true].cond) + '%；不帶 ' + (R[false] && R[false].time) + ' 秒 ' + (R[false] && R[false].cond) + '%');
  const swapTxt = await pg.textContent('#swapTxt'); ok(swapTxt === '帶繩子', '結算的「換成…再跑」應該是換回帶繩子');
  await pg.click('#bSwap'); await sleep(300); s = await ev(pg, () => __cg.st.opts.rope && __cg.st.phase); ok(s === 'play', '「換成帶繩子再跑」沒重開');

  // ---------- 3. 線上兩人：開場散開、對講機 ----------
  const a = await page(br), b = await page(br);
  await a.goto(BASE); await b.goto(BASE); await sleep(300);
  await a.click('[data-m=online]'); await a.fill('#name', '百九'); await a.click('#bCreate'); await a.waitForFunction(() => /\d{4}/.test(document.querySelector('#rmCode').textContent));
  const code = await a.textContent('#rmCode');
  await b.click('[data-m=online]'); await b.fill('#name', '朋友'); await b.fill('#code', code); await b.click('#bJoin'); await sleep(500);
  ok((await a.textContent('#rmPlayers')).includes('朋友'), '房主沒看到朋友加入');
  await a.click('#bGo'); await sleep(800);
  s = await ev(b, () => __cg.st && __cg.st.phase); ok(s === 'opening', '線上應該從開場開始');
  s = await ev(b, () => { const p = __cg.st.players; return Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y); }); ok(s > 300, '線上開場應該散開 d=' + s);
  await b.keyboard.down('KeyW'); await sleep(400); await b.keyboard.up('KeyW');
  await key(b, 'Space'); await sleep(500); s = await ev(a, () => __cg.st.pings.length); ok(s >= 1, '朋友按對講機，房主應該收到定位');
  await shot(a, 'opening_radio');
  // 兩人走回殘骸集合
  for (const [pg2, pid] of [[a, 0], [b, 1]]) { /* 線上不能瞬移：按方向鍵走 */ }
  const walkTo = async (pg2, x, y) => { for (let i = 0; i < 40; i++) { const p = await ev(pg2, () => __cg.st.players[__cg.me]); const dx = x - p.x, dy = y - p.y; if (Math.hypot(dx, dy) < 60) break; const k = []; if (dx > 20) k.push('KeyD'); if (dx < -20) k.push('KeyA'); if (dy > 20) k.push('KeyS'); if (dy < -20) k.push('KeyW'); for (const kk of k) await pg2.keyboard.down(kk); await sleep(250); for (const kk of k) await pg2.keyboard.up(kk); } };
  await Promise.all([walkTo(a, 240, 500), walkTo(b, 240, 500)]); await sleep(400);
  s = await ev(a, () => !!__cg.st.manifest); ok(s, '線上集合後應該跳出清單');
  await key(a, 'KeyE'); await key(b, 'KeyE'); await sleep(500); s = await ev(a, () => __cg.st.phase); ok(s === 'play', '線上兩人確認後應該出發');
  await a.click('#bEnd'); await sleep(600); ok(await a.isVisible('#result') && await b.isVisible('#result'), '線上結算兩邊都應該看到');

  await br.close(); server.close();
  console.log('截圖：\n' + shots.join('\n'));
  console.log('瀏覽器測試：' + pass + ' 通過，' + errors.length + ' 個問題'); if (errors.length) console.log(errors);
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
