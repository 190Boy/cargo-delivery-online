/* 測試用腳本玩家：用「按鍵輸入」把路線跑完（node 測試和瀏覽器測試共用） */
(function (root, factory) { const m = factory(); if (typeof module === 'object' && module.exports) module.exports = m; else root.CGBot = m; })(typeof self !== 'undefined' ? self : this, function () {
'use strict';
function makeBot(CG, st0, mode) {
  const api = { st: st0, inp: [], log: [] };
  const P = () => api.st.players;
  for (let i = 0; i < 4; i++) api.inp.push({ mx: 0, my: 0, b: 0 });
  const E = 1, Q = 2, F = 4, SP = 8;
  function* wait(n) { for (let i = 0; i < n; i++) yield; }
  function* go(pid, x, y, tol, maxT) {
    tol = tol || 10; let t = 0; const lim = (maxT || 40) * 60;
    let best = 1e9, stuck = 0, side = 0;
    while (t++ < lim) { const p = P()[pid]; let X = x, Y = y; if (typeof x === 'function') [X, Y] = x(); const dx = X - p.x, dy = Y - p.y, d = Math.hypot(dx, dy); if (d < tol) break;
      if (d < best - 2) { best = d; stuck = 0; } else if (++stuck > 30 && !side) { side = 30; stuck = 0; best = 1e9; }
      const s = Math.min(1, d / 25); if (side > 0) { side--; api.inp[pid].mx = -dy / d; api.inp[pid].my = dx / d; } else { api.inp[pid].mx = dx / d * s; api.inp[pid].my = dy / d * s; } yield; }
    api.inp[pid].mx = api.inp[pid].my = 0;
  }
  function* tap(pid, b) { api.inp[pid].b |= b; yield; api.inp[pid].b &= ~b; yield; }
  const ctx = (pid, key) => CG.contexts(api.st, pid)[key];
  function* tapWhen(pid, key, k, btn, maxT) { let t = 0; while (t++ < (maxT || 3) * 60) { const c = ctx(pid, key); if (c && c.k === k) { yield* tap(pid, btn); return true; } yield; } api.log.push('timeout ' + pid + ' ' + key + ' ' + k + ' got ' + JSON.stringify(ctx(pid, key)) + ' at ' + (P()[pid].x | 0) + ',' + (P()[pid].y | 0) + ' cart ' + (api.st.cart.x | 0) + ',' + (api.st.cart.y | 0) + ' t' + api.st.t.toFixed(1)); return false; }
  function* goAct(pid, tf, key, k, btn, maxT) {
    let t = 0, best = 1e9, stuck = 0, side = 0;
    while (t++ < (maxT || 30) * 60) {
      const c = ctx(pid, key); if (c && c.k === k) { api.inp[pid].mx = api.inp[pid].my = 0; yield* tap(pid, btn); return true; }
      const p = P()[pid]; const [X, Y] = tf(); const dx = X - p.x, dy = Y - p.y, d = Math.hypot(dx, dy) || 1;
      if (d < best - 2) { best = d; stuck = 0; } else if (++stuck > 40 && !side) { side = 25; stuck = 0; best = 1e9; }
      if (side > 0) { side--; api.inp[pid].mx = -dy / d; api.inp[pid].my = dx / d; } else { const s = Math.min(1, d / 20); api.inp[pid].mx = dx / d * s; api.inp[pid].my = dy / d * s; }
      yield;
    }
    api.inp[pid].mx = api.inp[pid].my = 0; api.log.push('goAct timeout ' + pid + ' ' + k + ' at ' + (P()[pid].x | 0) + ',' + (P()[pid].y | 0)); return false;
  }
  function* par(...gs) { const live = gs.slice(); while (live.length) { for (let i = live.length - 1; i >= 0; i--) if (live[i].next().done) live.splice(i, 1); if (live.length) yield; } }
  const cargo = id => api.st.cargo.find(c => c.id === id);
  function* fetchToCart(pid, id) { const c = cargo(id); yield* goAct(pid, () => [c.x, c.y], 'e', 'take', E); const cart = api.st.cart; yield* goAct(pid, () => [cart.x, cart.y], 'e', 'toCart', E); }
  function* grabCart(pid) { const cart = api.st.cart; const off = cart.pushers.length ? (pid ? 30 : -30) : 0; yield* goAct(pid, () => [cart.x - cart.hx * 40 - cart.hy * off, cart.y - cart.hy * 40 + cart.hx * off], 'e', 'push', E, 20); }
  // 兩人推車沿著路點走；被撞開就回來推；有貨掉下車就撿回去
  function* drive(pids, wps, tol) {
    let prev = [api.st.cart.x, api.st.cart.y];
    for (const w of wps) {
      const sx = w[0] - prev[0], sy = w[1] - prev[1], sl = Math.hypot(sx, sy) || 1, ux = sx / sl, uy = sy / sl; prev = w;
      let t = 0;
      while (t++ < 120 * 60) {
        const cart = api.st.cart; if (!cart.alive) return;
        if (Math.hypot(cart.x - w[0], cart.y - w[1]) < (tol || 22)) break;
        const fallen = api.st.cargo.filter(c => c.st === 'ground' && c.type !== 'bag');
        if (fallen.length) { yield* recover(pids, fallen); continue; }
        for (const pid of pids) {
          const p = P()[pid];
          if (!(p.hold && p.hold.k === 'cart')) { if (p.stun > 0) continue; const g = grabCart(pid); let r; while (!(r = g.next()).done) { yield; } continue; }
          const dx = w[0] - cart.x, dy = w[1] - cart.y, d = Math.hypot(dx, dy); const e = (cart.x - w[0]) * -uy + (cart.y - w[1]) * ux; const along = Math.max(-1, Math.min(1, (dx * ux + dy * uy) / 30)); let mx = ux * along + uy * e / 12, my = uy * along - ux * e / 12; const m = Math.hypot(mx, my); api.inp[pid].mx = mx / m; api.inp[pid].my = my / m;
        }
        yield;
      }
    }
    pids.forEach(pid => { api.inp[pid].mx = api.inp[pid].my = 0; }); yield* wait(40);
  }
  function* releaseAll(pids) { for (const pid of pids) { const p = P()[pid]; if (p.hold) yield* tap(pid, E); } yield* wait(5); }
  function* recover(pids, list) {
    api.log.push('recover ' + list.map(c => c.id).join(',')); pids.forEach(pid => { api.inp[pid].mx = api.inp[pid].my = 0; });
    for (const c of list) {
      if (c.type === 'duo') { yield* releaseAll(pids); const cart = api.st.cart;
        let ux = c.x - cart.x, uy = c.y - cart.y, ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
        yield* par(goAct(pids[0], () => [c.x - ux * 30, c.y - uy * 30], 'e', 'duo', E), (function* () { yield* wait(20); yield* goAct(pids[1], () => [c.x + ux * 30, c.y + uy * 30], 'e', 'duo', E); })());
        yield* par(goAct(pids[0], () => [cart.x + ux * 40, cart.y + uy * 40], 'e', 'toCart', E), go(pids[1], () => [cart.x + ux * 110, cart.y + uy * 110], 0, 10, 15)); }
      else { yield* releaseAll([pids[0]]); yield* fetchToCart(pids[0], c.id); }
    }
  }
  function* feather(pid) {   // 垂降：點放（速度慢就放一點，快了就鬆手煞車）
    let t = 0; while (t++ < 60 * 60) { const r = api.st.ropes.find(q => q.mode === 'belay' && q.p === pid); if (!r) break; if (r.v < (mode.featherV || 25)) api.inp[pid].b |= Q; else api.inp[pid].b &= ~Q; yield; }
    api.inp[pid].b &= ~Q;
  }
  function* script() {
    const st = api.st, a = 0, b = 1;
    if (st.phase === 'opening') { yield* par(go(a, 230, 480, 20), go(b, 260, 520, 20)); yield* tap(a, SP); yield* wait(10); yield* tapWhen(a, 'e', 'ok', E); yield* tapWhen(b, 'e', 'ok', E); yield* wait(5); }
    yield* par((function* () { yield* go(a, 150, 360, 8); yield* tapWhen(a, 'e', 'bag', E); yield* go(a, 190, 345, 8); yield* tapWhen(a, 'e', 'bag', E); yield* fetchToCart(a, 'fuel'); })(),
      fetchToCart(b, 'medkit'));
    const pl = cargo('pilot');
    yield* par(go(a, pl.x - 32, pl.y, 6), go(b, pl.x + 32, pl.y, 6)); yield* tapWhen(a, 'e', 'duo', E); yield* tapWhen(b, 'e', 'duo', E);
    yield* par(go(a, st.cart.x - 30, st.cart.y - 48, 8), go(b, st.cart.x + 30, st.cart.y - 48, 8)); yield* tapWhen(a, 'e', 'toCart', E);
    if (st.opts.rope && mode.lash !== false) yield* tapWhen(a, 'q', 'lash', Q);
    if (st.opts.tarp && mode.cover !== false) { yield* go(b, st.cart.x, st.cart.y + 40, 8); yield* tapWhen(b, 'f', 'coverCart', F); }
    yield* drive([a, b], [[700, 500], [1250, 470], [1720, 430], [2150, 470]]);
    if (st.opts.rope && mode.belay !== false) {
      yield* drive([a, b], [[2205, 480]]); yield* releaseAll([a, b]);
      // 揹包包的人走坡道（不跳崖，包包裡的東西才不會摔），另一個人垂降推車再跳下去
      yield* par((function* () { yield* go(b, 2240, 410, 8); yield* go(b, 2272, 440, 6); yield* tapWhen(b, 'q', 'belay', Q); yield* feather(b); yield* go(b, 2330, 440, 10); })(),
        (function* () { for (const w of [[2095, 600], [2095, 935], [2505, 935], [2505, 600], [2400, 440]]) yield* go(a, w[0], w[1], 14); })());
      yield* wait(40);
      yield* drive([a, b], [[2620, 500]]); yield* releaseAll([a, b]); yield* tapWhen(a, 'q', 'tether', Q);
    } else {
      yield* drive([a, b], [[2095, 600], [2095, 930], [2505, 930], [2505, 600], [2620, 500]]);
    }
    yield* drive([a, b], [[2700, 500], [3200, 500], [4380, 500]], 18);
    yield* releaseAll([a, b]);
    yield* par(go(a, 4400, 420, 10), go(b, 4400, 580, 10));
    while (true) yield;
  }
  const gen = script();
  api.tick = function (st) { api.st = st; gen.next(); return api.inp; };
  return api;
}
// 直接跑完整局（node 用）
function run(CG, opts, mode, maxT) {
  const st = CG.newGame(opts); const bot = makeBot(CG, st, mode || {}); const fx = [];
  const dt = 1 / 60; let n = 0;
  while (st.phase !== 'end' && n++ < (maxT || 600) * 60) { const inp = bot.tick(st); inp.forEach((v, i) => { if (st.players[i]) CG.setInput(st, i, v); }); CG.step(st, dt); fx.push(...st.fx); st.fx = []; }
  return { st, fx, log: bot.log };
}
return { makeBot, run };
});
