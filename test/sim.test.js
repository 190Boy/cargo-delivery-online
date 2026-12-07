// node test/sim.test.js — 規則測試：路線跑得完（帶／不帶繩子）、每種繩子用法、傷害數字、雨、防水布、擔架、火把、槍、削尖木棍、開場
const CG = require('../docs/sim.js'), B = require('../docs/bot.js');
let pass = 0, fail = 0; const errs = [];
function ok(c, m) { if (c) pass++; else { fail++; errs.push(m); console.log('✗ ' + m); } }
const dt = 1 / 60;
function game(o) { return CG.newGame(Object.assign({ players: [{ name: '甲' }, { name: '乙' }], local: true, skipOpening: true, seed: 7, T: { monSpeed: 0 } }, o || {})); }
function run(st, sec, inp) { const fx = []; for (let i = 0; i < sec * 60; i++) { (inp || []).forEach((v, k) => v && CG.setInput(st, k, typeof v === 'function' ? v(st, i) : v)); CG.step(st, dt); fx.push(...st.fx); st.fx = []; } return fx; }
function press(st, pid, b, hold) { CG.setInput(st, pid, { mx: 0, my: 0, b }); const fx = run(st, hold || 1 / 60); CG.setInput(st, pid, { mx: 0, my: 0, b: 0 }); fx.push(...run(st, 2 / 60)); return fx; }
const C = (st, id) => CG.cargoById(st, id);
function put(o, x, y) { o.x = x; o.y = y; o.vx = o.vy = 0; }
function isolate(st) { st.cargo.forEach((c, i) => { if (c.st === 'ground') put(c, 100 + i * 30, 270); }); st.items.forEach(it => { if (it.st === 'ground') it.st = 'used'; }); put(st.cart, 4000, 300); }

// 1. 整條路線：本機雙人，腳本按鍵
const res = {};
for (const rope of [true, false]) {
  const r = B.run(CG, { players: [{ name: '甲' }, { name: '乙' }], local: true, rope, tarp: true, seed: 11, T: { monSpeed: 0 } }, {}, 400);
  const st = r.st; res[rope] = st.result;
  ok(st.phase === 'end', (rope ? '帶' : '不帶') + '繩子：路線沒跑完 ' + st.phase + ' t=' + st.t.toFixed(0));
  ok(st.result && st.result.rows.every(x => x.status !== '沒送到'), (rope ? '帶' : '不帶') + '繩子：有貨沒送到 ' + JSON.stringify(st.result && st.result.rows));
  console.log((rope ? '帶繩子　' : '不帶繩子') + '：' + st.result.time + ' 秒，平均貨況 ' + st.result.cond + '%，🪙' + st.result.coins + '　' + st.result.rows.map(x => x.emoji + x.hp).join(' ') + (r.log.length ? '　bot:' + r.log.join(';') : ''));
}
ok(res[true].cond > res[false].cond, '帶繩子的貨況應該比較好');
ok(res[false].time > res[true].time, '不帶繩子應該比較慢（要繞路）');
// 開場也跑一次（散開 → 對講機 → 集合 → 清單 → 出發）
{ const r = B.run(CG, { players: [{ name: '甲' }, { name: '乙' }], local: true, rope: true, tarp: true, seed: 3, T: { monSpeed: 0 } }, {}, 400); ok(r.st.phase === 'end' && r.st.open > 0, '含開場的整局沒跑完'); ok(r.fx.some(f => f.k === 'manifest') && r.fx.some(f => f.k === 'go'), '開場沒有顯示清單／出發'); }

// 2. 拖著走（Q）：手是空的、貨跟在身後、用掉 1 次
{ const st = game(); isolate(st); const p = st.players[0], c = C(st, 'fuel'); put(p, 900 - 700, 500); put(c, 160, 500);
  const before = st.ropeUses; const q = CG.contexts(st, 0).q; ok(q && q.k === 'tow' && q.id === 'fuel', '靠近燃料桶時 Q 應該是「拖著走」' + JSON.stringify(q));
  press(st, 0, 2); ok(st.ropes.some(r => r.mode === 'tow' && r.id === 'fuel'), '拖繩沒綁上'); ok(st.ropeUses === before - 1, '繩子次數沒扣'); ok(!p.hold, '拖著走時手應該是空的');
  run(st, 3, [{ mx: 1, my: 0, b: 0 }]); const d = Math.hypot(p.x - c.x, p.y - c.y); ok(p.x > 400 && c.x > 300 && d < st.T.ropeLen + 40, '貨沒有跟在身後 d=' + d.toFixed(0));
  ok(CG.contexts(st, 0).q.k === 'untie', '綁著時 Q 應該是解開'); press(st, 0, 2); ok(!st.ropes.length, 'Q 沒解開');
  // 拖過樹根地會磕碰；用手拿不會
  const st2 = game(); isolate(st2); const p2 = st2.players[0], c2 = C(st2, 'medkit'); put(p2, 760, 500); put(c2, 700, 500); press(st2, 0, 2);
  const fx2 = run(st2, 4, [{ mx: 1, my: 0, b: 0 }]); ok(fx2.some(f => f.k === 'dmg' && f.id === 'medkit'), '拖過樹根應該會磕傷');
  const st3 = game(); isolate(st3); const p3 = st3.players[0], c3 = C(st3, 'medkit'); put(p3, 720, 500); put(c3, 740, 500); press(st3, 0, 1); ok(p3.hold && p3.hold.id === 'medkit', 'E 沒拿起醫療箱');
  const fx3 = run(st3, 4, [{ mx: 1, my: 0, b: 0 }]); ok(!fx3.some(f => f.k === 'dmg'), '手拿著走樹根不應該受傷');
  // 甩動：急轉彎時拖著的貨會甩出去撞到東西
  const st4 = game(); isolate(st4); const p4 = st4.players[0], c4 = C(st4, 'fuel'); put(p4, 3300, 500); put(c4, 3250, 500); press(st4, 0, 2);
  run(st4, 1.5, [{ mx: 1, my: 0, b: 0 }]); const fx4 = run(st4, 0.6, [{ mx: 0, my: -1, b: 0 }]); const lat = Math.abs(c4.x - p4.x); ok(lat > 15, '急轉彎時滾動的燃料桶應該甩到旁邊 ' + lat.toFixed(0)); }

// 3. 綁在推車上（Q）：顛簸不會掉
{ let offFree = 0, offLashed = 0;
  for (let seed = 1; seed <= 6; seed++) for (const lash of [false, true]) {
    const st = game({ seed }); const cart = st.cart; put(cart, 620, 500); ['fuel', 'medkit'].forEach(id => { const c = C(st, id); c.st = 'cart'; cart.load.push(id); });
    const p = st.players[0], q = st.players[1]; put(p, 600, 470); put(q, 600, 530);
    if (lash) { const qq = CG.contexts(st, 0).q; ok(qq && qq.k === 'lash', 'Q 在推車旁應該是綁貨'); press(st, 0, 2); ok(!!cart.lashed, '沒綁上推車'); }
    put(p, 580, 485); put(q, 580, 515); press(st, 0, 1); press(st, 1, 1); ok(cart.pushers.length === 2, '兩人沒推到車');
    const fx = run(st, 7, [{ mx: 1, my: 0, b: 0 }, { mx: 1, my: 0, b: 0 }]); const n = fx.filter(f => f.text === '掉下車了！').length; if (lash) offLashed += n; else offFree += n;
  }
  console.log('樹根地：沒綁掉了 ' + offFree + ' 次，綁好掉了 ' + offLashed + ' 次（6 次試跑）');
  ok(offFree > 0, '沒綁的貨過樹根應該會掉'); ok(offLashed === 0, '綁好的貨不應該掉'); }

// 4. 垂降（按住 Q 放繩）
function belay(T, featherV, tk, relAt) {
  const st = game({ T: Object.assign({ monSpeed: 0 }, T || {}) }); isolate(st); const p = st.players[0]; put(p, 2270, 450);
  let c = null; if (tk === 'cart') { put(st.cart, 2230, 520); ['fuel', 'medkit', 'pilot'].forEach(id => { C(st, id).st = 'cart'; st.cart.load.push(id); }); } else { c = C(st, 'medkit'); put(c, 2250, 470); }
  const q = CG.contexts(st, 0).q; if (!q || q.k !== 'belay') return { err: 'ctx ' + JSON.stringify(q) };
  press(st, 0, 2); const fx = [];
  for (let i = 0; i < 60 * 40; i++) { const r = st.ropes.find(x => x.mode === 'belay'); if (!r) break; CG.setInput(st, 0, { mx: 0, my: 0, b: (relAt ? r.h < relAt : r.v < featherV) ? 2 : 0 }); CG.step(st, dt); fx.push(...st.fx); st.fx = []; }
  return { st, fx, land: fx.find(f => f.k === 'land'), dmg: fx.filter(f => f.k === 'dmg').reduce((s, f) => s + f.v, 0), snap: fx.some(f => f.k === 'snap') };
}
{ const soft = belay({}, 30); ok(soft.land && soft.land.soft && soft.dmg === 0, '慢慢放：應該穩穩落地、不受傷 ' + JSON.stringify(soft.land) + ' dmg ' + soft.dmg);
  ok(C(soft.st, 'medkit').x > CG.MAP.ledgeX && C(soft.st, 'medkit').st === 'ground', '垂降後貨應該在崖下');
  ok(!soft.st.players[0].anchor, '落地後應該自動解開、人可以走');
  const hard = belay({}, 9999); ok(hard.land && !hard.land.soft && hard.dmg >= 20, '一直按著放：應該重摔 ' + JSON.stringify(hard.land) + ' dmg ' + hard.dmg);
  // 沒有繩子：直接丟下崖
  const st = game({ rope: false }); isolate(st); const c = C(st, 'medkit'); put(c, 2280, 450); c.vx = 120; const fx = run(st, 1); const d = fx.filter(f => f.k === 'dmg').reduce((s, f) => s + f.v, 0);
  ok(d >= 40, '直接把醫療箱推下崖應該重傷 d=' + d); ok(CG.contexts(st, 0).q === null, '不帶繩子時 Q 不應該有動作');
  console.log('垂降：慢放落地速度 ' + soft.land.v + '、傷害 ' + soft.dmg + '；一直放 ' + hard.land.v + '、傷害 ' + hard.dmg + '；直接推下崖傷害 ' + d);
  // 太重又放太快：繩子斷
  const cs = belay({}, 9999, 'cart', 50); ok(cs.snap, '滿載推車放太快再煞車應該斷繩');
  const cf = belay({}, 20, 'cart'); ok(!cf.snap && cf.land && cf.land.soft, '滿載推車慢慢放應該安全 ' + JSON.stringify(cf.land));
  // 垂降時被山豬撞：手滑
  const sb = game({ T: {} }); isolate(sb); const pb = sb.players[0]; put(pb, 2270, 450); const cb = C(sb, 'medkit'); put(cb, 2250, 470); press(sb, 0, 2);
  sb.mons = [{ id: 'mx', x: 2200, y: 450, vx: 0, vy: 0, r: 18, mode: 'chase', tgt: 0, scared: 0, cd: 0, stun: 0 }];
  const fxb = run(sb, 4, [{ mx: 0, my: 0, b: 0 }]); ok(fxb.some(f => f.text === '手滑了！'), '垂降中被山豬撞應該手滑'); }

// 5. 吊橋：安全繩拉住；沒綁就掉下去
{ const st = game(); isolate(st); const a = st.players[0], b = st.players[1]; put(a, 2700, 500); put(b, 2650, 500);
  const q = CG.contexts(st, 0).q; ok(q && q.k === 'tether', '橋頭 Q 應該是安全繩 ' + JSON.stringify(q)); press(st, 0, 2);
  const c = C(st, 'medkit'); c.st = 'held'; c.holders = [0]; a.hold = { k: 'cargo', id: 'medkit' };
  put(a, 2800, 500); const fx = run(st, 1.5, [{ mx: 0, my: 1, b: 0 }]);
  ok(fx.some(f => f.k === 'catch'), '安全繩應該拉住'); ok(a.fall <= 0 && C(st, 'medkit').st !== 'lost', '拉住後貨不應該掉');
  ok(fx.some(f => f.k === 'dmg' && f.id === 'medkit'), '被拉住的那一下貨還是會受傷');
  const s2 = game(); isolate(s2); const a2 = s2.players[0]; const c2 = C(s2, 'medkit'); c2.st = 'held'; c2.holders = [0]; a2.hold = { k: 'cargo', id: 'medkit' }; put(a2, 2800, 500);
  const fx2 = run(s2, 1.5, [{ mx: 0, my: 1, b: 0 }]); ok(fx2.some(f => f.k === 'fall') && C(s2, 'medkit').st === 'lost', '沒安全繩：應該掉下去、貨不見');
  // 拖著的貨掉出橋外：懸空、拉得住；太重就斷
  const s3 = game(); isolate(s3); const a3 = s3.players[0], f3 = C(s3, 'fuel'); put(a3, 2900, 500); put(f3, 2850, 500); press(s3, 0, 2); put(f3, 2850, 560);
  const fx3 = run(s3, 0.3); ok(f3.hang && f3.st === 'ground' && fx3.some(f => f.k === 'catch'), '拖著的燃料桶掉出橋外應該懸空被拉住');
  run(s3, 4, [{ mx: 1, my: 0, b: 0 }]); ok(f3.st !== 'lost' && !f3.hang, '往前走應該把燃料桶拉回來');
  const s4 = game({ T: { monSpeed: 0, ropeSnap: 900 } }); isolate(s4); const a4 = s4.players[0], f4 = C(s4, 'fuel'); put(a4, 2900, 500); put(f4, 2850, 500); press(s4, 0, 2); put(f4, 2850, 560);
  const fx4 = run(s4, 0.5); ok(fx4.some(f => f.k === 'snap') && f4.st === 'lost', '超重懸空應該斷繩掉下去'); }

// 6. 傷害數字（依衝擊）
{ const st = game(); isolate(st); const p = st.players[0], c = C(st, 'medkit'); put(p, 2280, 400); c.st = 'held'; c.holders = [0]; p.hold = { k: 'cargo', id: 'medkit' };
  const fx = run(st, 0.5, [{ mx: 1, my: 0, b: 0 }]); const d = fx.find(f => f.k === 'dmg' && f.id === 'medkit');
  const want = Math.round((st.T.jumpImp - st.T.impactSafe) * st.T.dmgPerImp * c.frag); ok(d && d.v === want, '抱著醫療箱跳崖：傷害應該是 ' + want + '，得到 ' + (d && d.v));
  st.T.dmgPerImp = 0.6; const p2 = st.players[1]; const c2 = C(st, 'fuel'); put(p2, 2280, 500); c2.st = 'held'; c2.holders = [1]; p2.hold = { k: 'cargo', id: 'fuel' };
  const fx2 = run(st, 0.5, [null, { mx: 1, my: 0, b: 0 }]); const d2 = fx2.find(f => f.k === 'dmg' && f.id === 'fuel'); ok(d2 && d2.v === Math.round((st.T.jumpImp - st.T.impactSafe) * 0.6 * 0.3), '調整面板的傷害率應該即時生效 ' + (d2 && d2.v));
  // 輕放不受傷，失手（被撞）才會
  const s3 = game(); isolate(s3); const p3 = s3.players[0], c3 = C(s3, 'medkit'); put(p3, 300, 500); put(c3, 320, 500); press(s3, 0, 1); const fx3 = press(s3, 0, 1); ok(!fx3.some(f => f.k === 'dmg') && c3.st === 'ground', '按 E 輕放不應該受傷'); }

// 7. 雨＋防水布
{ const st = game(); isolate(st); const c = C(st, 'medkit'), r = C(st, 'radio'), m = C(st, 'map'); put(c, 900, 500); put(r, 950, 500); put(m, 1000, 500);
  m.covered = true; const p = st.players[0]; put(p, 1000, 700); r.st = 'bag'; r.holders = [0]; p.bag = ['radio'];
  run(st, 4); const lossC = 100 - c.hp, lossR = 100 - r.hp; ok(Math.abs(lossC - st.T.rainDmg * c.water * 4) < 0.5, '醫療箱淋雨 4 秒應該掉 ' + (st.T.rainDmg * c.water * 4) + '，掉了 ' + lossC.toFixed(1));
  ok(m.hp === 100, '蓋防水布的地圖不應該濕'); ok(Math.abs(lossR - st.T.rainDmg * 4 * st.T.bagRain) < 0.5, '包包裡的無線電只濕一點 ' + lossR.toFixed(1));
  // F：包好揹在背上（手空出來、不會濕、走比較慢）
  const s2 = game(); isolate(s2); const p2 = s2.players[0], c2 = C(s2, 'medkit'); put(p2, 300, 500); put(c2, 320, 500); press(s2, 0, 1);
  const f = CG.contexts(s2, 0).f; ok(f && f.k === 'wrap', '拿著醫療箱時 F 應該是包好揹著'); const t0 = s2.tarps; press(s2, 0, 4);
  ok(p2.back === 'medkit' && !p2.hold && s2.tarps === t0 - 1, '沒揹到背上');
  put(p2, 700, 500); run(s2, 3, [{ mx: 1, my: 0, b: 0 }]); ok(c2.hp === 100, '揹著的醫療箱淋雨不應該受損'); ok(p2.x < 700 + 3 * s2.T.walk * 0.9, '揹東西應該走比較慢');
  // 推車蓋防水布
  const s3 = game(); const cart = s3.cart; put(cart, 900, 500); const c3 = C(s3, 'medkit'); c3.st = 'cart'; cart.load.push('medkit'); put(s3.players[0], 880, 540);
  const f3 = CG.contexts(s3, 0).f; ok(f3 && f3.k === 'coverCart', '推車旁 F 應該是蓋推車'); press(s3, 0, 4); ok(cart.covered, '推車沒蓋到'); run(s3, 3); ok(c3.hp === 100, '蓋好的推車裡的貨不應該濕'); }

// 8. 擔架：兩根木棍＋布（看到預覽）→ 兩人抬、摔了比較輕
{ const st = game(); const p = st.players[0]; st.items.forEach(it => { if (it.kind === 'cloth' || it.kind === 'stick') it.st = 'used'; });
  const s1 = st.items.find(i => i.id === 'stick1'), s2 = st.items.find(i => i.id === 'stick2'), cl = st.items.find(i => i.id === 'cloth1'); [s1, s2, cl].forEach(i => { i.st = 'ground'; });
  put(s1, 500, 450); put(s2, 600, 450); put(cl, 560, 500); put(p, 495, 450); press(st, 0, 1); ok(p.hold && p.hold.id === 'stick1', '沒撿起木棍');
  ok(CG.contexts(st, 0).ghost === null || CG.contexts(st, 0).ghost.k === 'stretcher', '預覽類型不對');
  put(p, 450, 450); run(st, 1 / 60); const gFar = CG.contexts(st, 0).ghost; put(p, 560, 460); run(st, 1 / 60); const g = CG.contexts(st, 0).ghost;
  ok(g && g.k === 'stretcher' && g.ready, '拿著木棍靠近另一根木棍和布時，應該看到擔架預覽 ' + JSON.stringify(g)); ok(!gFar || !gFar.ready, '離太遠不應該顯示「可以做了」');
  ok(CG.contexts(st, 0).e.k === 'stretcher', 'E 應該是做擔架'); press(st, 0, 1); ok(!!st.stretcher && [s1, s2, cl].every(i => i.st === 'used'), '擔架沒做出來／材料沒用掉');
  // 機長搬上擔架，兩人抬，故意鬆手
  const pl = C(st, 'pilot'); put(st.stretcher, 600, 520); put(pl, 640, 560); put(p, 680, 560); const e = CG.contexts(st, 0).e; ok(e && e.k === 'loadStr', 'E 應該是搬上擔架 ' + JSON.stringify(e)); press(st, 0, 1); ok(pl.st === 'stretcher', '機長沒上擔架');
  const q = st.players[1]; put(p, 560, 520); put(q, 640, 520); press(st, 0, 1); press(st, 1, 1); ok(st.stretcher.holders.length === 2, '兩人沒抬起擔架');
  const x0 = st.stretcher.x; run(st, 2, [{ mx: 1, my: 0, b: 0 }, { mx: 1, my: 0, b: 0 }]); ok(st.stretcher.x > x0 + 100, '擔架沒被抬著走');
  const hp0 = pl.hp; q.stun = 0; const lbl = CG.contexts(st, 1).e; ok(lbl.k === 'release', '抬著擔架時 E 應該是放下');
  // 被山豬撞到鬆手（失手）：擔架上傷害 ×stretcherDmg
  st.mons = [{ id: 'mx', x: q.x + 25, y: q.y, vx: 0, vy: 0, r: 18, mode: 'chase', tgt: 1, scared: 0, cd: 0, stun: 0 }]; st.T.monSpeed = 60;
  run(st, 0.3); const dS = hp0 - pl.hp;
  const s3 = game(); const pl3 = C(s3, 'pilot'); const a3 = s3.players[0], b3 = s3.players[1]; put(a3, 300, 600); put(b3, 360, 600); put(pl3, 330, 600); isolate(s3); put(pl3, 330, 600);
  press(s3, 0, 1); press(s3, 1, 1); ok(pl3.st === 'duo' && pl3.holders.length === 2, '兩人沒抬起機長'); s3.T.monSpeed = 60;
  s3.mons = [{ id: 'mx', x: b3.x + 25, y: b3.y, vx: 0, vy: 0, r: 18, mode: 'chase', tgt: 1, scared: 0, cd: 0, stun: 0 }]; const hp3 = pl3.hp; run(s3, 0.3); const dD = hp3 - pl3.hp;
  ok(dS > 0 && dD > 0 && dS < dD * 0.6, '擔架上的機長摔到應該比直接抬輕：擔架 ' + dS.toFixed(1) + ' vs 直接 ' + dD.toFixed(1));
  console.log('機長被撞鬆手：擔架上 -' + dS.toFixed(1) + '，直接抬 -' + dD.toFixed(1));
  // 沒有布：用防水布做（做好就是蓋著的）
  const s4 = game(); s4.items.forEach(it => { if (it.kind === 'cloth' || it.kind === 'stick') it.st = 'used'; }); const k1 = s4.items.find(i => i.id === 'stick3'), k2 = s4.items.find(i => i.id === 'stick4'); k1.st = k2.st = 'ground'; put(k1, 1500, 500); put(k2, 1540, 500);
  const p4 = s4.players[0]; put(p4, 1495, 500); press(s4, 0, 1); put(p4, 1520, 510); run(s4, 1 / 60); const t4 = s4.tarps; ok(CG.contexts(s4, 0).e.k === 'stretcher', '沒有布時應該能用防水布做擔架'); press(s4, 0, 1); ok(s4.stretcher && s4.stretcher.covered && s4.tarps === t4 - 1, '防水布擔架應該是蓋好的'); }

// 9. 防身：火把、槍、削尖木棍；雙手搬東西就不能用
{ // 火把：木棍＋布＋燃料桶旁
  const st = game({ T: {} }); const p = st.players[0]; const s1 = st.items.find(i => i.id === 'stick1'), cl = st.items.find(i => i.id === 'cloth1'), f = C(st, 'fuel');
  put(f, 800 - 300, 600); put(s1, 470, 560); put(cl, 520, 560); put(p, 465, 560); st.items.filter(i => i.kind === 'stick' && i !== s1).forEach(i => i.st = 'used');
  press(st, 0, 1); put(p, 500, 570); run(st, 1 / 60); const g = CG.contexts(st, 0).ghost; ok(g && g.k === 'torch', '拿木棍靠近布和燃料桶應該預覽火把 ' + JSON.stringify(g));
  press(st, 0, 1); const torch = st.items.find(i => i.kind === 'torch'); ok(torch && torch.lit && p.hold && p.hold.id === torch.id, '火把沒做出來／沒點著');
  // 山豬不敢靠近火把；揮火把會嚇跑
  put(p, 1900, 470); st.mons = [{ id: 'm1', x: 2050, y: 470, vx: 0, vy: 0, r: 18, mode: 'chase', tgt: 0, scared: 0, cd: 0, stun: 0 }];
  const fx = run(st, 5, [{ mx: 0, my: 0, b: 0 }]); ok(!fx.some(f => f.k === 'boar'), '拿著火把時山豬不應該撞到你'); ok(Math.hypot(st.mons[0].x - p.x, st.mons[0].y - p.y) > 100, '山豬應該保持距離');
  ok(CG.contexts(st, 0).sp.k === 'wave', 'Space 應該是揮火把'); press(st, 0, 8); ok(st.mons[0].scared > 1, '揮火把應該嚇跑山豬');
  put(p, 900, 500); run(st, 0.2); ok(!torch.lit, '火把進雨林應該被淋熄');
  // 槍：很有效、子彈很少、槍聲引來更多動物
  const s2 = game({ T: {} }); const a = s2.players[0]; const gun = s2.items.find(i => i.id === 'gun'); put(a, gun.x + 10, gun.y); press(s2, 0, 1); ok(a.hold && a.hold.id === 'gun', '沒撿起槍');
  put(a, 1700, 450); a.fx = 1; a.fy = 0; s2.mons = [{ id: 'm1', x: 1900, y: 450, vx: 0, vy: 0, r: 18, mode: 'chase', tgt: 0, scared: 0, cd: 0, stun: 0 }, { id: 'm2', x: 2500, y: 690, vx: 0, vy: 0, r: 18, mode: 'sleep', tgt: -1, scared: 0, cd: 0, stun: 0 }];
  const n0 = s2.mons.length; CG.setInput(s2, 0, { mx: 0, my: 0, b: 8 }); CG.step(s2, dt); CG.setInput(s2, 0, { mx: 0, my: 0, b: 0 });
  ok(gun.ammo === 2, '子彈沒扣'); ok(s2.mons.find(m => m.id === 'm1').mode === 'gone', '被打中的山豬應該逃走'); ok(s2.mons.find(m => m.id === 'm2').mode === 'chase', '槍聲應該吵醒別的山豬'); ok(s2.mons.length > n0, '槍聲應該引來新的動物');
  run(s2, 0.1); press(s2, 0, 8); press(s2, 0, 8); ok(gun.ammo === 0, '子彈應該用完'); const fxe = press(s2, 0, 8); ok(fxe.some(f => f.text === '喀'), '沒子彈應該「喀」');
  // 削尖木棍：在磨刀石旁按住 E
  const s3 = game({ T: {} }); const b = s3.players[0]; const st1 = s3.items.find(i => i.id === 'stick1'); const wh = s3.items.find(i => i.id === 'whet1'); s3.items.filter(i => i.kind === 'cloth').forEach(i => i.st = 'used');
  put(b, st1.x - 5, st1.y); press(s3, 0, 1); put(b, wh.x + 30, wh.y); run(s3, 1 / 60); const e = CG.contexts(s3, 0).e; ok(e && e.k === 'spear' && e.hold, '拿木棍到磨刀石旁應該可以按住磨尖 ' + JSON.stringify(e));
  press(s3, 0, 0.3); ok(st1.kind === 'stick', '按一下不應該就磨好'); press(s3, 0, 1, 1.0); ok(st1.kind === 'spear' && st1.uses === 4, '按住沒磨好');
  put(b, 1800, 450); b.fx = 1; b.fy = 0; s3.mons = [{ id: 'm1', x: 1845, y: 450, vx: 0, vy: 0, r: 18, mode: 'chase', tgt: 0, scared: 0, cd: 0, stun: 0 }];
  CG.setInput(s3, 0, { mx: 0, my: 0, b: 8 }); CG.step(s3, dt); CG.setInput(s3, 0, { mx: 0, my: 0, b: 0 }); ok(s3.mons[0].stun > 0 && st1.uses === 3, '刺中應該讓山豬暈、次數扣 1');
  for (let i = 0; i < 3; i++) { put(s3.mons[0], b.x + 45, b.y); s3.mons[0].scared = 0; s3.mons[0].stun = 0; run(s3, 0.1); press(s3, 0, 8); }
  ok(st1.st === 'used' && !b.hold, '用 4 次後木棍應該斷掉');
  // 雙手搬東西時不能拿武器
  const s4 = game({ T: {} }); const c4 = s4.players[0]; const m4 = C(s4, 'medkit'); put(c4, m4.x - 15, m4.y); press(s4, 0, 1); ok(c4.hold && c4.hold.id === 'medkit', '沒拿起醫療箱');
  ok(CG.contexts(s4, 0).sp.k === 'radio', '手上搬貨時 Space 不應該能用武器');
  put(c4, 1900, 450); s4.mons = [{ id: 'm1', x: 1930, y: 450, vx: 0, vy: 0, r: 18, mode: 'chase', tgt: 0, scared: 0, cd: 0, stun: 0 }];
  const fx4 = run(s4, 0.3); ok(fx4.some(f => f.k === 'boar') && m4.st === 'ground' && m4.hp < 100, '被山豬撞到，手上的貨應該掉下來受傷'); }

// 10. 開場：散開、對講機（有範圍、會耗電）、集合、確認清單
{ const st = CG.newGame({ players: [{ name: '甲' }, { name: '乙' }, { name: '丙' }], local: false, seed: 5, T: { radioRange: 300 } });
  ok(st.phase === 'opening', '應該從開場開始'); const [a, b, c] = st.players; const far = Math.max(Math.hypot(a.x - b.x, a.y - b.y), Math.hypot(a.x - c.x, a.y - c.y)); ok(far > 300, '線上開場應該散開');
  const loc = CG.newGame({ players: [{ name: '甲' }, { name: '乙' }], local: true }); ok(Math.hypot(loc.players[0].x - loc.players[1].x, loc.players[0].y - loc.players[1].y) < 260, '本機雙人散得近一點');
  ok(CG.contexts(st, 0).e === null && CG.contexts(st, 0).q === null, '開場時還不能搬貨');
  put(b, a.x + 200, a.y); put(c, a.x + 600, a.y); const fx = press(st, 0, 8); const pg = fx.find(f => f.k === 'radio'); ok(pg && pg.heard.includes(1) && !pg.heard.includes(2), '對講機：範圍內收得到、範圍外收不到 ' + JSON.stringify(pg && pg.heard)); ok(a.batt === 100 - st.T.radioCost, '對講機應該耗電');
  st.players.forEach((p, i) => put(p, 230 + i * 20, 500)); run(st, 0.1); ok(st.manifest, '大家集合後應該跳出清單'); ok(CG.contexts(st, 0).e.k === 'ok', 'E 應該是確認清單');
  press(st, 0, 1); press(st, 1, 1); ok(st.phase === 'opening', '還有人沒確認不應該出發'); press(st, 2, 1); ok(st.phase === 'play' && st.t < 0.2, '全部確認後應該出發、計時從 0 開始'); }

// 11. 推車：一個人推很慢、兩個人快；下坡沒人扶會自己滑
{ const sp = n => { const st = game(); const cart = st.cart; put(cart, 2400, 500); ['fuel', 'medkit', 'pilot'].forEach(id => { C(st, id).st = 'cart'; cart.load.push(id); }); isolate(st); put(cart, 3300, 500);
    for (let i = 0; i < n; i++) { put(st.players[i], 3262, 500 + (i ? 14 : -14)); press(st, i, 1); } const x0 = cart.x; run(st, 3, [{ mx: 1, my: 0, b: 0 }, { mx: 1, my: 0, b: 0 }]); return (cart.x - x0) / 3; };
  const v1 = sp(1), v2 = sp(2); ok(v2 > v1 * 1.8, '兩人推應該快很多：1 人 ' + v1.toFixed(0) + '、2 人 ' + v2.toFixed(0)); console.log('滿載推車：1 人 ' + v1.toFixed(0) + ' px/s、2 人 ' + v2.toFixed(0) + ' px/s');
  const st = game(); put(st.cart, 1400, 300); run(st, 3); ok(st.cart.y > 450, '斜坡上沒人扶的推車應該自己滑下去'); }

// 12. 有山豬的整局（看看亂不亂；不要求一定送完）
{ const r = B.run(CG, { players: [{ name: '甲' }, { name: '乙' }], local: true, rope: true, tarp: true, seed: 11 }, {}, 500); const st = r.st;
  console.log('有山豬的腳本局：' + st.phase + '，' + (st.result ? st.result.time + ' 秒、貨況 ' + st.result.cond + '%、獎項 ' + st.result.awards.map(a => a.t).join('／') : '')); ok(st.phase === 'end', '有山豬的整局應該也能結束（結算）'); }

// 13. 推車街機手感：轉向跟著輸入、從哪邊抓都會到把手後、兩人輸入平均、單人滿載能過雨林／樹根／斜坡不卡住
{ const T = CG.T_DEFAULT; ok(T.cartTurn > 0 && T.cartInertia >= 0 && T.cartSlide > 0 && T.cartCorner > 0, '應該有轉向／慣性／滑開／轉角輔助的預設值');
  ok(CG.TUNE.some(r => r[0] === 'cartTurn') && CG.TUNE.some(r => r[0] === 'cartInertia') && CG.TUNE.some(r => r[0] === 'cartSlide') && CG.TUNE.some(r => r[0] === 'cartCorner'), '調整面板應該有推車轉向、慣性、滑開、轉角輔助');
  const st = game(); isolate(st); const cart = st.cart, p = st.players[0]; put(cart, 2400, 500); cart.hx = 1; cart.hy = 0; put(p, 2445, 500);
  const e = CG.contexts(st, 0).e; ok(e && e.k === 'push', '在推車前面應該也能抓'); press(st, 0, 1);
  ok(p.hold && p.hold.k === 'cart', '沒抓到推車'); ok(p.x < cart.x - 20, '從前面抓應該被放到把手後面 x=' + p.x.toFixed(0) + ' cart=' + cart.x);
  CG.setInput(st, 0, { mx: 0, my: -1, b: 0 }); run(st, 0.25);
  ok(cart.hy < -0.5, '車頭應該跟著輸入往上轉 hy=' + cart.hy.toFixed(2));
}
{ const st = game(); isolate(st); const cart = st.cart; put(cart, 3300, 500);
  ['fuel', 'medkit', 'pilot'].forEach(id => { C(st, id).st = 'cart'; cart.load.push(id); });
  put(st.players[0], 3264, 486); put(st.players[1], 3264, 514); press(st, 0, 1); press(st, 1, 1);
  ok(cart.pushers.length === 2, '兩人應該都抓住推車');
  CG.setInput(st, 0, { mx: 1, my: 0, b: 0 }); CG.setInput(st, 1, { mx: 0, my: 1, b: 0 }); run(st, 0.4);
  ok(cart.hx > 0.3 && cart.hy > 0.3, '兩人一右一上，車頭應該朝右上 hx=' + cart.hx.toFixed(2) + ' hy=' + cart.hy.toFixed(2));
}
{ function drive(st, waypoints, timeout) {
    const cart = st.cart, dt = 1 / 60; let wi = 0, stuck = 0, stuckT = 0, t0 = st.t, last = [cart.x, cart.y];
    for (let i = 0; i < (timeout || 80) * 60; i++) {
      if (wi >= waypoints.length) break;
      const w = waypoints[wi], dx = w[0] - cart.x, dy = w[1] - cart.y, d = Math.hypot(dx, dy);
      if (d < 30) { wi++; stuckT = 0; last = [cart.x, cart.y]; continue; }
      CG.setInput(st, 0, { mx: dx / d, my: dy / d, b: 0 }); CG.step(st, dt);
      const moved = Math.hypot(cart.x - last[0], cart.y - last[1]); last = [cart.x, cart.y];
      if (moved < 8 * dt) { stuckT++; if (stuckT === 18) stuck++; } else stuckT = 0;
    }
    CG.setInput(st, 0, { mx: 0, my: 0, b: 0 });
    return { time: +(st.t - t0).toFixed(2), arrived: wi >= waypoints.length, stuck, x: cart.x, y: cart.y };
  }
  function loaded(x, y) {
    const st = game(); const cart = st.cart; put(cart, x, y); cart.hx = 1; cart.hy = 0;
    ['fuel', 'medkit', 'pilot'].forEach(id => { C(st, id).st = 'cart'; cart.load.push(id); });
    put(st.players[0], x - 40, y); press(st, 0, 1); return st;
  }
  const weave = [[700, 500], [900, 620], [1000, 640], [1080, 400], [1180, 360], [1250, 500], [1500, 500], [1760, 500]];
  const r = drive(loaded(520, 500), weave, 90);
  // 改手前：weave 90 秒仍卡住（stuck 1，到不了，停在樹旁 908,639）；straight 同樣 90 秒卡在斜坡南牆 1499,728
  console.log('單人滿載推車穿過雨林／樹根／斜坡：' + r.time + ' 秒，到達 ' + r.arrived + '，卡住 ' + r.stuck + ' 次（改手前：90 秒內沒到達、卡住 1 次）');
  ok(r.arrived, '單人滿載應該能穿過雨林、樹根地和斜坡 r=' + JSON.stringify({ time: r.time, stuck: r.stuck, x: r.x | 0, y: r.y | 0 }));
  ok(r.stuck === 0, '途中不應該卡住 stuck=' + r.stuck);
  ok(r.time < 70, '不該比改手前的超時還慢 t=' + r.time);
  const around = drive(loaded(800, 622), [[1100, 640], [1300, 500], [1760, 500]], 90);
  ok(around.arrived && around.stuck === 0, '對著樹推再繞過去應該滑開 around=' + JSON.stringify({ time: around.time, stuck: around.stuck, x: around.x | 0 }));
}

console.log('\n規則測試：' + pass + ' 通過，' + fail + ' 失敗'); process.exit(fail ? 1 : 0);
