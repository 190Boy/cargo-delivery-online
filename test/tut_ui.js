// NODE_PATH=<playwright> node test/tut_ui.js — 瀏覽器跑完整教學、提示框貼在目標旁且不蓋住目標／按鍵提示，截圖 /workspace/cargo_v3_tut_*.png
const { chromium } = require('playwright');
process.env.PORT = String(4900 + Math.floor(Math.random() * 90));
const { server } = require('../server.js');
const BASE = 'http://localhost:' + process.env.PORT + '/';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const errors = []; let pass = 0;
const ok = (c, m) => { if (c) pass++; else { errors.push(m); console.log('✗ ' + m); } };
const shots = [];
async function shot(pg, name) { const path = name.startsWith('/') ? name : '/workspace/' + name; await pg.screenshot({ path }); shots.push(path); }
const ev = (pg, f, a) => pg.evaluate(f, a);

function overlaps(a, b, pad) {
  if (!a || !b) return false; const p = pad || 0;
  return a.l < b.r + p && a.r > b.l - p && a.t < b.b + p && a.b > b.t - p;
}

async function checkLayout(pg, tag) {
  const L = await ev(pg, () => { if (__cg.placeTut) __cg.placeTut(); return __cg.tutLayout && __cg.tutLayout(); });
  if (!L) { ok(false, tag + '：沒有 tutLayout'); return L; }
  const { callout, target, names, popup, chips, onScreen, dist, dock } = L;
  if (target && callout) ok(!overlaps(callout, target, 2), tag + '：提示框蓋到目標 ' + JSON.stringify({ callout, target }));
  else ok(!!callout, tag + '：沒有提示框');
  if (callout && names) names.forEach(n => ok(!overlaps(callout, n, 1), tag + '：提示框蓋到名牌 ' + (n.text || n.kind)));
  if (callout && popup) ok(!overlaps(callout, popup, 2), tag + '：提示框蓋到彈窗');
  if (callout && chips) chips.forEach(c => ok(!overlaps(callout, c, 1), tag + '：提示框蓋到按鍵提示 ' + (c.text || '')));
  if (callout && target && onScreen) ok(dist != null && dist <= 260, tag + '：提示框離目標太遠 dist=' + (dist != null ? dist.toFixed(1) : 'null') + (dock ? '（靠邊緣）' : ''));
  return L;
}

async function playThrough(pg) {
  await ev(pg, () => { __cg.tutPlay = true; __cg.speed = 10; __cg.snapCam = true; });
  for (let i = 0; i < 600; i++) {
    const info = await ev(pg, () => ({ id: __cg.st && __cg.st.tut && __cg.st.tut.id, end: __cg.st && __cg.st.phase === 'end', hist: (__cg.st && __cg.st.tut && __cg.st.tut.history) || [] }));
    if (info.end && info.id === 'settlement') break;
    await sleep(30);
  }
  await ev(pg, () => { __cg.speed = 1; });
  return ev(pg, () => ({ hist: __cg.st.tut.history.slice(), phase: __cg.st.phase, id: __cg.st.tut.id, result: !!(__cg.st.result) }));
}

async function visitSteps(pg, vp, takeShots) {
  const wantShot = { cart1: 'cargo_v3_tut_cart.png', stretcher: 'cargo_v3_tut_ghost.png' };
  const ids = await ev(pg, () => __cg.CGTut.STEPS.map(s => s.id));
  for (let i = 0; i < ids.length; i++) {
    await ev(pg, i => {
      const st = __cg.st;
      if (st.phase === 'end') { st.phase = 'play'; st.result = null; }
      __cg.shownRes = false;
      document.querySelector('#result').classList.add('hide');
      __cg.CGTut.enter(st, i);
      st.phase = (__cg.CGTut.STEPS[i].last) ? st.phase : 'play';
      if (__cg.CGTut.STEPS[i].id === 'settlement') {
        if (st.phase !== 'end') __cg.CG.endNow(st);
        __cg.shownRes = false; // will show below
      }
      __cg.snapCam = true; __cg.pause = true;
    }, i);
    const id = ids[i];
    if (id === 'stretcher') {
      await ev(pg, () => {
        const st = __cg.st, stick = st.items.find(i => i.kind === 'stick' && i.st === 'ground');
        if (!stick) return;
        const p = st.players[0];
        p.hold = { k: 'item', id: stick.id }; stick.st = 'held';
        p.x = 1485; p.y = 445; p.fx = 1; p.fy = 0;
        if (st.players[1]) { st.players[1].x = 1360; st.players[1].y = 540; }
        __cg.cam.x = 1480; __cg.cam.y = 450; __cg.snapCam = true;
      });
    }
    if (id === 'settlement') {
      await ev(pg, () => { if (!__cg.shownRes && __cg.st.result) { /* showResult is not global */ } });
      // force result overlay
      await ev(pg, () => {
        if (__cg.st.phase !== 'end') __cg.CG.endNow(__cg.st);
      });
      // call the same path as the game: click nothing, just display
      await pg.evaluate(() => {
        const st = __cg.st;
        if (st.phase !== 'end' && typeof CG !== 'undefined') CG.endNow(st);
      });
      // show result UI if possible
      await ev(pg, () => {
        try {
          const evs = window;
        } catch (e) {}
      });
    }
    await sleep(50);
    if (id === 'settlement') {
      // Manually reveal result card so layout can avoid it
      await ev(pg, () => {
        const st = __cg.st; if (st.phase !== 'end') CG.endNow(st);
        const r = st.result; if (!r) return;
        const $ = s => document.querySelector(s);
        $('#resBody').innerHTML = '<div>📦 交貨結算（教學）</div>';
        $('#bSwap').classList.add('hide');
        $('#bAgain').textContent = '再學一次';
        ['#menu', '#lobby'].forEach(s => $(s).classList.add('hide'));
        $('#result').classList.remove('hide');
        $('#tut').classList.remove('hide');
        if (__cg.renderTut) __cg.renderTut();
        if (__cg.placeTut) __cg.placeTut();
      });
      await sleep(80);
    }
    await ev(pg, () => { __cg.snapCam = true; if (__cg.placeTut) __cg.placeTut(); });
    await sleep(40);
    await checkLayout(pg, vp.height + ' ' + id);
    if (takeShots && wantShot[id]) await shot(pg, wantShot[id]);
    await ev(pg, () => { __cg.pause = false; });
  }
}

(async () => {
  const br = await chromium.launch();
  try {
    for (const vp of [{ width: 1280, height: 800 }, { width: 1280, height: 720 }]) {
      const pg = await br.newPage({ viewport: vp });
      pg.on('pageerror', e => errors.push('頁面錯誤：' + e.message));
      pg.on('console', m => { if (m.type() === 'error' && !/WebSocket|ERR_CONNECTION/.test(m.text())) errors.push('console：' + m.text()); });
      await pg.goto(BASE + '?t=' + Date.now()); await sleep(400);
      await pg.click('#bTut'); await sleep(250);
      ok(await ev(pg, () => !!(__cg.st && __cg.st.tutorial)), vp.height + '：按新手教學應該開始');
      const played = await playThrough(pg);
      const ids = await ev(pg, () => __cg.CGTut.STEPS.map(s => s.id));
      ok(played.phase === 'end' && played.result, vp.height + '：整段教學應該跑到結算 ' + JSON.stringify(played));
      ids.forEach(id => ok(played.hist.indexOf(id) >= 0, vp.height + '：過程沒經過 ' + id + ' hist=' + played.hist.join(',')));
      // 再從頭把每一步擺出來，檢查提示框、拍關鍵步驟
      await ev(pg, () => { document.querySelector('#result').classList.add('hide'); __cg.shownRes = true; });
      await visitSteps(pg, vp, vp.height === 800);
      await pg.close();
    }
    // 主路線推車手感：雨林裡繞樹
    const pg = await br.newPage({ viewport: { width: 1280, height: 800 } });
    pg.on('pageerror', e => errors.push('頁面錯誤：' + e.message));
    await pg.goto(BASE + '?t=' + Date.now()); await sleep(300);
    await pg.click('#tSkip'); await pg.click('#bStart'); await sleep(200);
    await ev(pg, () => {
      const st = __cg.st, CG = __cg.CG, cart = st.cart;
      st.T.monSpeed = 0;
      cart.load = [];
      ['fuel', 'medkit', 'pilot'].forEach(id => { const c = CG.cargoById(st, id); c.st = 'cart'; c.holders = []; cart.load.push(id); });
      cart.x = 900; cart.y = 560; cart.vx = 40; cart.vy = 20; cart.hx = 0.85; cart.hy = 0.53; cart.pushers = [0]; cart.alive = true;
      const p = st.players[0]; p.hold = { k: 'cart' }; p.x = cart.x - cart.hx * 36; p.y = cart.y - cart.hy * 36;
      st.players[1].x = 860; st.players[1].y = 620;
      __cg.cam.x = 930; __cg.cam.y = 540; __cg.cam.z = 1.05; __cg.snapCam = true; __cg.pause = true;
    });
    await sleep(150);
    await shot(pg, '/workspace/cargo_v2_cart.png');
    await pg.close();
  } finally {
    await br.close();
    try { server.close(); } catch (e) { }
  }
  console.log('教學 UI：' + pass + ' 通過，' + errors.length + ' 失敗');
  if (errors.length) errors.forEach(e => console.log('✗ ' + e));
  console.log('截圖：' + shots.join(' '));
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
