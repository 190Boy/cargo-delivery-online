/* 貨到為止 — 共用模擬（本機模式在瀏覽器跑；連線時伺服器跑，用同一份規則）
   題材：荒島墜機。從飛機殘骸出發 → 雨林（下雨）→ 斜坡 → 斷崖（垂降）→ 吊橋 → 海灘救援點。 */
(function (root, factory) { const m = factory(); if (typeof module === 'object' && module.exports) module.exports = m; else root.CG = m; })(typeof self !== 'undefined' ? self : this, function () {
'use strict';
const W = 4600, H = 1000;
const MAP = {
  W, H,
  A: [60, 280, 330, 440],                 // 飛機殘骸（起點）
  B: [4250, 280, 300, 440],               // 海灘救援點／木筏
  rally: [240, 500],
  rain: [[560, 250, 640, 500]],           // 雨林：下雨
  bumpy: [[780, 250, 400, 500], [2050, 880, 500, 100]],   // 樹根地、碎石坡道
  slope: [1280, 250, 440, 500],           // 往南（畫面下方）的斜坡，底下是岩石
  ledgeX: 2300, ledgeY0: 250, ledgeY1: 640,  // 斷崖：西邊高、東邊低
  chasm: [2750, 250, 400, 500], plank: [465, 535],   // 峽谷與吊橋
  solids: [
    [0, 0, W, 250], [0, 750, 2050, 250], [2550, 750, W - 2550, 250], [2050, 980, 500, 20],
    [2140, 640, 320, 250],                // 坡道中間的大岩塊（逼繞路）
    [0, 250, 40, 500], [W - 40, 250, 40, 500],
    [930, 600, 44, 44], [1060, 330, 40, 40],   // 雨林裡的樹
    [3400, 380, 60, 60], [3700, 560, 70, 60], [3950, 320, 50, 80]   // 海灘岩石
  ]
};
MAP.monSolids = MAP.solids.concat([[2750, 250, 400, 215], [2750, 535, 400, 215]]);

// 新手教學用地圖：同一套規則，路線縮短，每種工具走一次
const TUT_MAP = {
  W: 2600, H: 800,
  A: [60, 200, 220, 400],
  B: [2280, 220, 260, 360],
  rally: [160, 450],
  rain: [[1180, 200, 240, 400]],
  bumpy: [],
  slope: [0, 0, 0, 0],
  ledgeX: 1680, ledgeY0: 200, ledgeY1: 600,
  chasm: [1880, 200, 260, 400], plank: [430, 530],
  solids: [
    [0, 0, 2600, 200], [0, 600, 1880, 200], [2140, 600, 460, 200],
    [0, 200, 40, 400], [2560, 200, 40, 400]
  ]
};
TUT_MAP.monSolids = TUT_MAP.solids.concat([[1880, 200, 260, 230], [1880, 530, 260, 70]]);
let CUR = MAP;
function useMap(st) { CUR = (st && st.map) || MAP; return CUR; }

const T_DEFAULT = {
  walk: 105, accel: 1000,
  carryHands: 0.82, carryDuo: 0.72, oneEnd: 0.32, backWrap: 0.85, itemCarry: 0.95,
  cartSpeed1: 62, cartSpeed2: 105, cartLoadPenalty: 0.035, cartFric: 80, slopeCart1: 0.10, slopeCart2: 0.08,
  cartTurn: 10, cartInertia: 0.12, cartSlide: 1, cartCorner: 90,
  ropeLen: 70, ropeStiff: 40, ropeDamp: 3, ropeSnap: 1900, ropeJerk: 0.5, ropeUses: 6,
  tetherLen: 150, belayG: 220, belayBrake: 420, belayTensionK: 1.2, belayHeight: 130, hangG: 260,
  impactSafe: 90, dmgPerImp: 0.3, dropImp: 160, jumpImp: 210, ledgeImp: 260,
  bumpJolt: 1.0, bumpKnock: 0.12, lashDmg: 0.3, slopeG: 220, swayAmp: 60,
  rainDmg: 5, bagRain: 0.3, tarps: 2,
  monSpeed: 66, monAggro: 230, monHitImp: 170, whistles: 3,
  stretcherSpeed: 0.86, stretcherDmg: 0.4,
  radioRange: 1000, radioCost: 12
};
// 調整面板的範圍：[key, 名稱, min, max, step]
const TUNE = [
  ['ropeLen', '繩長', 30, 160, 1], ['ropeStiff', '繩子硬度', 5, 120, 1], ['ropeDamp', '繩子阻尼', 0, 12, 0.5],
  ['ropeSnap', '斷繩拉力', 500, 5000, 50], ['ropeJerk', '繩子緩衝（衝擊×）', 0, 1, 0.05], ['ropeUses', '繩子次數', 1, 20, 1],
  ['tetherLen', '安全繩長', 60, 300, 5], ['belayG', '垂降加速', 60, 600, 10], ['belayBrake', '垂降煞車', 50, 1200, 10],
  ['belayTensionK', '垂降拉力×', 0.2, 4, 0.1], ['hangG', '懸空重量×', 50, 600, 10],
  ['impactSafe', '撞擊安全值', 0, 250, 5], ['dmgPerImp', '撞擊傷害率', 0.05, 1, 0.01], ['dropImp', '失手掉落衝擊', 0, 400, 5],
  ['jumpImp', '抱著跳崖衝擊', 0, 400, 5], ['ledgeImp', '直接摔下崖衝擊', 0, 500, 5],
  ['bumpJolt', '樹根顛簸×', 0, 3, 0.1], ['bumpKnock', '顛簸掉貨機率', 0, 1, 0.05], ['lashDmg', '綁好後傷害×', 0, 1, 0.05],
  ['slopeG', '斜坡下滑力', 0, 500, 10], ['swayAmp', '吊橋搖晃', 0, 200, 5],
  ['walk', '走路速度', 50, 220, 5], ['carryHands', '手拿速度×', 0.3, 1, 0.02], ['carryDuo', '兩人抬速度×', 0.3, 1, 0.02],
  ['cartSpeed1', '推車速度（1 人）', 10, 200, 2], ['cartSpeed2', '推車速度（2 人）', 10, 250, 2], ['cartLoadPenalty', '推車載重懲罰', 0, 0.1, 0.002],
  ['cartTurn', '推車轉向速度', 2, 20, 0.5], ['cartInertia', '推車慣性', 0, 1, 0.02],
  ['cartSlide', '推車碰撞滑開', 0, 1, 0.05], ['cartCorner', '推車轉角輔助', 0, 200, 5],
  ['stretcherSpeed', '擔架速度×', 0.3, 1.2, 0.02], ['stretcherDmg', '擔架傷害×', 0, 1, 0.05],
  ['rainDmg', '淋雨傷害/秒', 0, 30, 0.5], ['bagRain', '背包防水（淋雨×）', 0, 1, 0.05],
  ['monSpeed', '山豬速度', 0, 160, 2], ['monAggro', '山豬發現距離', 50, 600, 10], ['radioRange', '對講機範圍', 200, 3000, 50]
];
const CARGO = [
  { id: 'pilot', name: '受傷機長', emoji: '🧑‍✈️', type: 'duo', mass: 7, frag: 1.0, water: 0, value: 80, r: 24, mu: 230, len: 60 },
  { id: 'fuel', name: '燃料桶', emoji: '🛢️', type: 'hands', mass: 5, frag: 0.3, water: 0, value: 20, r: 16, mu: 50 },
  { id: 'medkit', name: '醫療箱', emoji: '🧰', type: 'hands', mass: 2.5, frag: 0.9, water: 0.7, value: 30, r: 14, mu: 170 },
  { id: 'radio', name: '無線電零件', emoji: '📻', type: 'bag', mass: 0.6, frag: 1.0, water: 1.0, value: 25, r: 10, mu: 180 },
  { id: 'map', name: '航空地圖', emoji: '🗺️', type: 'bag', mass: 0.3, frag: 0.1, water: 1.0, value: 10, r: 10, mu: 200 }
];
const CARGO_POS = { pilot: [300, 400], fuel: [330, 640], medkit: [250, 640], radio: [150, 350], map: [190, 330] };
const SLOTS = c => c.type === 'duo' ? 2 : 1;
const PILOT_LINES = ['哎唷！', '輕一點啦！', '我的腰！', '你們是來救我的嗎？', '啊啊啊！'];

function rng(st) { let t = (st.seed = (st.seed + 0x6D2B79F5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const inR = (r, x, y) => x >= r[0] && x <= r[0] + r[2] && y >= r[1] && y <= r[1] + r[3];
const inAny = (rs, x, y) => rs.some(r => inR(r, x, y));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
function inChasm(x, y) { const c = CUR.chasm; return inR(c, x, y) && !(y >= CUR.plank[0] && y <= CUR.plank[1]); }
function onPlank(x, y) { const c = CUR.chasm; return x >= c[0] && x <= c[0] + c[2] && y >= CUR.plank[0] && y <= CUR.plank[1]; }
const inB = (x, y) => inR(CUR.B, x, y);

function newGame(o) {
  o = o || {};
  if (o.tutorial) { o.skipOpening = true; o.rope = true; o.tarp = true; if (!o.players || o.players.length < 2) o.players = [{ name: '你' }, { name: '幫手' }]; o.T = Object.assign({ monSpeed: 28, belayHeight: 70 }, o.T || {}); }
  const T = Object.assign({}, T_DEFAULT, o.T || {});
  const n = (o.players || [{ name: '玩家1' }]).length;
  const st = { v: 1, t: 0, open: 0, phase: o.skipOpening ? 'play' : 'opening', seed: (o.seed || 12345) | 0, T, opts: { rope: o.rope !== false, tarp: o.tarp !== false, local: !!o.local }, tutorial: !!o.tutorial, map: o.tutorial ? TUT_MAP : MAP,
    ropeUses: o.rope !== false ? T.ropeUses : 0, tarps: o.tarp !== false ? T.tarps : 0, whistles: T.whistles,
    players: [], cargo: [], items: [], ropes: [], cart: null, stretcher: null, mon: null, fx: [], pings: [], endT: 0, result: null, nid: 1, stats: { rainDmg: 0 } };
  // 開場：大家散落在殘骸附近（本機雙人散得近一點）
  useMap(st);
  const far = !o.local && n > 1;
  const spots = o.tutorial ? [[140, 440], [140, 500], [160, 400], [180, 520]] : far ? [[110, 420], [640, 690], [560, 330], [130, 690]] : [[170, 440], [330, 560], [120, 600], [300, 330]];
  (o.players || [{ name: '玩家1' }]).forEach((q, i) => {
    let [x, y] = o.tutorial ? spots[i % 4] : o.skipOpening ? [150 + (i % 2) * 40, 450 + i * 40] : spots[i % 4];
    st.players.push({ id: i, name: q.name || ('玩家' + (i + 1)), ci: q.ci != null ? q.ci : i, x, y, vx: 0, vy: 0, fx: 1, fy: 0, hold: null, bag: [], back: null,
      stun: 0, fall: 0, anchor: null, inp: { mx: 0, my: 0, b: 0 }, prev: 0, pend: null, ok: false, batt: 100, active: true,
      st: { dmg: 0, ropes: 0, chased: 0, saves: 0, push: 0, falls: 0, pings: 0, whistle: 0 } });
  });
  CARGO.forEach(d => { const [x, y] = CARGO_POS[d.id]; st.cargo.push(Object.assign({}, d, { x, y, vx: 0, vy: 0, hp: 100, st: 'ground', holders: [], covered: false, lastBy: -1, wet: 0, ang: 0, hang: false, cd: 0 })); });
  st.items.push({ id: 'stick1', kind: 'stick', x: 470, y: 300, st: 'ground' }, { id: 'stick2', kind: 'stick', x: 640, y: 700, st: 'ground' }, { id: 'cloth', kind: 'cloth', x: 420, y: 700, st: 'ground' });
  st.cart = { x: 360, y: 500, vx: 0, vy: 0, r: 22, load: [], lashed: null, covered: false, pushers: [], hx: 1, hy: 0, alive: true, cd: 0, bumpT: 0 };
  st.mon = { x: 1950, y: 330, vx: 0, vy: 0, r: 18, mode: 'sleep', tgt: -1, scared: 0, cd: 0 };
  return st;
}
function fx(st, e) { st.fx.push(e); }
function say(st, x, y, text, who) { fx(st, { k: 'say', x, y, text, who }); }
function cargoById(st, id) { return st.cargo.find(c => c.id === id); }

/* ---------- 傷害 ---------- */
function hit(st, c, imp, by, mult) {
  if (!c || c.st === 'lost') return 0;
  const T = st.T; let m = mult == null ? 1 : mult;
  if (c.st === 'back') m *= 0.7;
  if (c.st === 'stretcher') m *= T.stretcherDmg;
  if (c.st === 'cart' && st.cart.lashed) m *= T.lashDmg;
  const d = Math.max(0, imp - T.impactSafe) * T.dmgPerImp * c.frag * m;
  if (d < 0.5) return 0;
  c.hp = Math.max(0, c.hp - d);
  fx(st, { k: 'dmg', id: c.id, x: c.x, y: c.y, v: Math.round(d) });
  const who = by != null && by >= 0 ? by : c.lastBy; if (who >= 0 && st.players[who]) st.players[who].st.dmg += d;
  if (c.id === 'pilot' && d >= 2) say(st, c.x, c.y - 30, PILOT_LINES[Math.floor(rng(st) * PILOT_LINES.length)], 'pilot');
  return d;
}

/* ---------- 碰撞 ---------- */
function collideSolids(b, r, solids) {
  let imp = 0;
  for (const s of solids) {
    const cx = clamp(b.x, s[0], s[0] + s[2]), cy = clamp(b.y, s[1], s[1] + s[3]);
    let dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
    if (d >= r) continue;
    if (d < 1e-6) { // 中心在方塊裡：往最近的邊推出去
      const l = b.x - s[0], rr = s[0] + s[2] - b.x, t = b.y - s[1], bb = s[1] + s[3] - b.y, m = Math.min(l, rr, t, bb);
      if (m === l) { dx = -1; dy = 0; d = l; } else if (m === rr) { dx = 1; dy = 0; d = rr; } else if (m === t) { dx = 0; dy = -1; d = t; } else { dx = 0; dy = 1; d = bb; }
      b.x += dx * (r + d); b.y += dy * (r + d);
    } else { dx /= d; dy /= d; b.x += dx * (r - d); b.y += dy * (r - d); }
    const vn = b.vx * dx + b.vy * dy;
    if (vn < 0) { imp = Math.max(imp, -vn); const e = b.bounce || 0; b.vx -= (1 + e) * vn * dx; b.vy -= (1 + e) * vn * dy; }
  }
  return imp;
}
// 斷崖：從高處往東越過崖邊 → 掉下去；從低處往西 → 擋住
function ledgeCheck(b, px) {
  const L = CUR.ledgeX; if (b.y > CUR.ledgeY1 || b.y < CUR.ledgeY0) return false;
  if (px < L && b.x >= L) return true;
  if (px >= L && b.x < L) { b.x = L; if (b.vx < 0) b.vx = 0; }
  return false;
}
function integrate(b, r, dt, solids) { const px = b.x; b.x += b.vx * dt; b.y += b.vy * dt; const imp = collideSolids(b, r, solids || CUR.solids); return { imp, fell: ledgeCheck(b, px) }; }
function fric(b, mu, dt) { const s = Math.hypot(b.vx, b.vy); if (s < 1e-6) return; const ns = Math.max(0, s - mu * dt); b.vx *= ns / s; b.vy *= ns / s; }
const onSlope = (x, y) => inR(CUR.slope, x, y);
function angMove(ax, ay, tx, ty, rate, dt) {
  const a = Math.atan2(ay, ax), b = Math.atan2(ty, tx); let d = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const s = clamp(d, -rate * dt, rate * dt); return [Math.cos(a + s), Math.sin(a + s)];
}
const CART_HANDLE = 36;
function placePushers(st) {
  const cart = st.cart, pu = cart.pushers, P = st.players;
  pu.forEach((i, k) => {
    const p = P[i]; if (!p) return;
    const off = pu.length > 1 ? (k ? 13 : -13) : 0;
    p.x = cart.x - cart.hx * CART_HANDLE - cart.hy * off; p.y = cart.y - cart.hy * CART_HANDLE + cart.hx * off;
    const bx = p.x, by = p.y; collideSolids(p, 14, CUR.solids);
    if (p.x !== bx || p.y !== by) { const cx = p.x - bx, cy = p.y - by; if (cx * cart.hx + cy * cart.hy > 0) { cart.x += cx; cart.y += cy; collideSolids(cart, cart.r, CUR.solids); } }
    if (inR(CUR.chasm, p.x, p.y)) p.y = clamp(p.y, CUR.plank[0] + 8, CUR.plank[1] - 8);
    p.vx = cart.vx; p.vy = cart.vy; p.fx = cart.hx; p.fy = cart.hy;
  });
}
function cartAssist(b, r, solids, T, dt) {
  const amt = T.cartCorner || 0; if (amt <= 0) return;
  const hx = b.hx, hy = b.hy, lx = -hy, ly = hx, look = r + 10;
  let best = null, bestD = 1e9;
  for (const s of solids) {
    const x0 = s[0], y0 = s[1], x1 = s[0] + s[2], y1 = s[1] + s[3];
    const ax = b.x + hx * look, ay = b.y + hy * look;
    const cx = clamp(ax, x0, x1), cy = clamp(ay, y0, y1);
    const d = Math.hypot(ax - cx, ay - cy); if (d >= r + 4) continue;
    const scx = (x0 + x1) / 2 - b.x, scy = (y0 + y1) / 2 - b.y;
    if (hx * scx + hy * scy <= 0) continue;
    if (d < bestD) { bestD = d; best = { s, x0, y0, x1, y1, scx, scy }; }
  }
  if (!best) return;
  let side = best.scx * lx + best.scy * ly;
  if (Math.abs(side) < 8) {
    let pick = 1, cost = 1e9;
    [[best.x0, best.y0], [best.x1, best.y0], [best.x0, best.y1], [best.x1, best.y1]].forEach(([qx, qy]) => {
      const lat = (qx - b.x) * lx + (qy - b.y) * ly, c = Math.abs(lat);
      if (c < cost) { cost = c; pick = lat >= 0 ? 1 : -1; }
    });
    side = pick;
  } else side = side > 0 ? -1 : 1;
  b.x += lx * side * amt * dt; b.y += ly * side * amt * dt;
  b.vx += lx * side * amt * 0.45; b.vy += ly * side * amt * 0.45;
  const [nhx, nhy] = angMove(b.hx, b.hy, b.hx + lx * side, b.hy + ly * side, T.cartTurn * 1.4, dt);
  b.hx = nhx; b.hy = nhy;
}
function collideCart(b, r, solids, T, dt) {
  let imp = 0; const slide = T.cartSlide == null ? 1 : T.cartSlide;
  for (const s of solids) {
    const cx = clamp(b.x, s[0], s[0] + s[2]), cy = clamp(b.y, s[1], s[1] + s[3]);
    let dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy);
    if (d >= r) continue;
    if (d < 1e-6) {
      const l = b.x - s[0], rr = s[0] + s[2] - b.x, t = b.y - s[1], bb = s[1] + s[3] - b.y, m = Math.min(l, rr, t, bb);
      if (m === l) { dx = -1; dy = 0; d = l; } else if (m === rr) { dx = 1; dy = 0; d = rr; } else if (m === t) { dx = 0; dy = -1; d = t; } else { dx = 0; dy = 1; d = bb; }
      b.x += dx * (r + d); b.y += dy * (r + d);
    } else { dx /= d; dy /= d; b.x += dx * (r - d); b.y += dy * (r - d); }
    const vn = b.vx * dx + b.vy * dy;
    if (vn < 0) {
      imp = Math.max(imp, -vn);
      const txv = b.vx - vn * dx, tyv = b.vy - vn * dy;
      b.vx = txv * slide; b.vy = tyv * slide;
    }
    const into = b.hx * dx + b.hy * dy;
    if (into < -0.25) {
      const tsign = (-dy * b.hx + dx * b.hy) >= 0 ? 1 : -1;
      const [nhx, nhy] = angMove(b.hx, b.hy, -dy * tsign, dx * tsign, (T.cartTurn || 10) * 2, dt);
      b.hx = nhx; b.hy = nhy;
    }
  }
  return imp;
}

/* ---------- 位置：被拿著的東西跟著人 ---------- */
function cargoPos(st, c) {
  const P = st.players;
  if (c.st === 'held') { const p = P[c.holders[0]]; c.x = p.x + p.fx * 16; c.y = p.y + p.fy * 16 - 4; c.vx = p.vx; c.vy = p.vy; }
  else if (c.st === 'bag' || c.st === 'back') { const p = P[c.holders[0]]; if (!p) { c.st = 'ground'; c.holders = []; return; } c.x = p.x - p.fx * 8; c.y = p.y - 6; c.vx = p.vx; c.vy = p.vy; }
  else if (c.st === 'cart') { const k = st.cart.load.indexOf(c.id); c.x = st.cart.x + (k % 2 ? 7 : -7); c.y = st.cart.y + (k < 2 ? -5 : 5); c.vx = st.cart.vx; c.vy = st.cart.vy; }
  else if (c.st === 'stretcher') { const s = st.stretcher, k = s.load.indexOf(c.id); c.x = s.x + (k ? 10 : -6); c.y = s.y - 2; c.vx = s.vx; c.vy = s.vy; }
}
function wherePlayer(st, pid) { const p = st.players[pid]; return p; }

/* ---------- 情境動作（一個鍵，看旁邊有什麼） ---------- */
const REACH = 62;
function nearIt(st, p, r) { return st.items.filter(i => i.st === 'ground' && Math.hypot(i.x - p.x, i.y - p.y) < (r || REACH)); }
function heldItem(st, p) { return p.hold && p.hold.k === 'item' ? st.items.find(i => i.id === p.hold.id) : null; }
function heldCargo(st, p) { return p.hold && (p.hold.k === 'cargo' || p.hold.k === 'duo') ? cargoById(st, p.hold.id) : null; }
function slotsUsed(list, st) { return list.reduce((s, id) => s + SLOTS(cargoById(st, id)), 0); }
// 合成：只看「手上拿的」和「旁邊地上的」，符合常識的 2–3 件組合
function recipe(st, p, r) {
  r = r || 80;
  const h = heldItem(st, p); const near = nearIt(st, p, r);
  const has = k => (h && h.kind === k ? 1 : 0) + near.filter(i => i.kind === k).length;
  const pick = (k, n) => { const out = []; if (h && h.kind === k) out.push(h); for (const i of near) if (i.kind === k && out.length < n && out.indexOf(i) < 0) out.push(i); return out; };
  const fuel = st.cargo.find(c => c.id === 'fuel' && c.st !== 'lost' && Math.hypot(c.x - p.x, c.y - p.y) < r + 10);
  const whet = st.items.find(i => i.kind === 'whet' && Math.hypot(i.x - p.x, i.y - p.y) < 64);
  const holdingIngr = !h || h.kind === 'stick' || h.kind === 'cloth' || (h.kind === 'torch' && !h.lit);
  if (!holdingIngr) return null;
  if (h && h.kind === 'torch' && fuel) return { k: 'relight', label: '點火', use: [h], x: p.x, y: p.y };
  const spear = h && h.kind === 'stick' && whet ? { k: 'spear', label: '磨尖', use: [h], x: whet.x, y: whet.y, hold: 0.9 } : null;
  const both = r => { if (spear) { r.hold = 0.9; r.holdK = 'spear'; r.holdLabel = '磨尖'; } return r; };
  if (has('stick') >= 1 && has('cloth') >= 1 && fuel && (h || 0)) return both({ k: 'torch', label: '做火把', use: pick('stick', 1).concat(pick('cloth', 1)), x: p.x, y: p.y });
  const tarpOk = has('cloth') < 1 && st.tarps > 0;
  if (!st.stretcher && has('stick') >= 2 && (has('cloth') >= 1 || (tarpOk && h && h.kind === 'stick'))) {
    const use = pick('stick', 2).concat(has('cloth') ? pick('cloth', 1) : []);
    const cx = use.reduce((s, i) => s + i.x, 0) / use.length, cy = use.reduce((s, i) => s + i.y, 0) / use.length;
    return both({ k: 'stretcher', label: '做擔架', use, tarp: !has('cloth'), x: cx, y: cy });
  }
  return spear;
}
// 合成的預覽（手上拿著材料、旁邊有另一半時，畫淡淡的成品）
function ghost(st, p) { if (st.phase !== 'play') return null; const h = heldItem(st, p); if (!h) return null; const r = recipe(st, p, 150); if (!r) return null; const ready = !!recipe(st, p, 80); return { k: r.k, x: r.x, y: r.y, ready }; }

function ctxE(st, p) {
  if (p.fall > 0 || p.anchor) return null;
  if (st.phase === 'opening') return st.manifest && !p.ok ? { k: 'ok', label: '確認清單' } : null;
  if (st.phase !== 'play') return null;
  const cart = st.cart, S = st.stretcher;
  const dC = cart.alive ? Math.hypot(cart.x - p.x, cart.y - p.y) : 1e9, dS = S ? Math.hypot(S.x - p.x, S.y - p.y) : 1e9;
  const h = p.hold;
  if (h) {
    if (h.k === 'cart') return { k: 'release', label: '放開推車' };
    if (h.k === 'str') return { k: 'release', label: '放下擔架' };
    const rc = recipe(st, p); if (rc) return rc;
    if (h.k === 'item') return { k: 'drop', label: '放下' };
    const c = cargoById(st, h.id);
    if (dC < 70 && slotsUsed(cart.load, st) + SLOTS(c) <= 4) return { k: 'toCart', label: '放上推車', x: cart.x, y: cart.y };
    if (S && dS < 70 && slotsUsed(S.load, st) + SLOTS(c) <= 2 && !S.holders.length) return { k: 'toStr', label: '放上擔架', x: S.x, y: S.y };
    return { k: 'drop', label: h.k === 'duo' ? '放下這頭' : '放下' };
  }
  const rc = recipe(st, p); if (rc) return rc;
  const cands = [];
  for (const c of st.cargo) {
    if (c.st !== 'ground' || c.hang) continue;
    const d = Math.hypot(c.x - p.x, c.y - p.y); if (d > REACH + c.r) continue;
    const dS2 = S ? Math.hypot(S.x - c.x, S.y - c.y) : 1e9;
    if (S && dS2 < 80 && !S.holders.length && slotsUsed(S.load, st) + SLOTS(c) <= 2) cands.push({ d, k: 'loadStr', id: c.id, label: '搬上擔架', x: c.x, y: c.y });
    else if (c.type === 'bag' && p.bag.length < 2) cands.push({ d, k: 'bag', id: c.id, label: '收進包包', x: c.x, y: c.y });
    else if (c.type === 'duo') cands.push({ d, k: 'duo', id: c.id, label: c.holders.length ? '抬另一頭' : '抬一頭', x: c.x, y: c.y });
    else cands.push({ d, k: 'take', id: c.id, label: '拿起', x: c.x, y: c.y });
  }
  for (const c of st.cargo) if (c.st === 'duo' && c.holders.length === 1 && c.holders[0] !== p.id) { const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < REACH + c.r + 20) cands.push({ d: d - 5, k: 'duo', id: c.id, label: '抬另一頭', x: c.x, y: c.y }); }
  for (const i of nearIt(st, p)) if (i.kind !== 'whet') cands.push({ d: Math.hypot(i.x - p.x, i.y - p.y) + 4, k: 'pick', id: i.id, label: '撿起', x: i.x, y: i.y });
  if (dC < 72 && cart.pushers.length < 2) cands.push({ d: dC + 30, k: 'push', label: '推車', hold: cart.load.length ? 0.45 : 0, holdK: 'unloadCart', holdLabel: '卸貨', x: cart.x, y: cart.y });
  if (S && dS < 64 && S.holders.length < 2) cands.push({ d: dS + 30, k: 'grabStr', label: S.holders.length ? '抬另一頭' : '抬擔架', hold: S.load.length && !S.holders.length ? 0.45 : 0, holdK: 'unloadStr', holdLabel: '卸貨', x: S.x, y: S.y });
  cands.sort((a, b) => a.d - b.d); return cands[0] || null;
}
function myRope(st, p) { return st.ropes.find(r => r.p === p.id && r.mode !== 'lash'); }
function ctxQ(st, p) {
  if (st.phase !== 'play' || p.fall > 0) return null;
  const mine = myRope(st, p);
  if (mine && mine.mode === 'belay') return { k: 'belay', label: '按住放繩' };
  if (mine) return { k: 'untie', label: '解開繩子' };
  if (!st.opts.rope) return null;
  if (st.ropeUses <= 0) return { k: 'none', label: '沒繩子了' };
  const cart = st.cart, L = CUR.ledgeX;
  if (p.x > L - 80 && p.x < L && p.y < CUR.ledgeY1 && p.y > CUR.ledgeY0) {
    const hc = heldCargo(st, p);
    if (hc) return { k: 'belay', tk: 'cargo', id: hc.id, label: '垂降下去', x: hc.x, y: hc.y };
    let best = null, bd = 95;
    for (const c of st.cargo) if (c.st === 'ground' && !c.hang) { const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = c; } }
    const dC = cart.alive ? Math.hypot(cart.x - p.x, cart.y - p.y) : 1e9;
    if (dC < bd) return { k: 'belay', tk: 'cart', label: '推車垂降下去', x: cart.x, y: cart.y };
    if (best) return { k: 'belay', tk: 'cargo', id: best.id, label: '垂降下去', x: best.x, y: best.y };
  }
  const dC = cart.alive ? Math.hypot(cart.x - p.x, cart.y - p.y) : 1e9;
  if (dC < 75 && cart.load.length && !cart.lashed) return { k: 'lash', label: '把貨綁在推車上', x: cart.x, y: cart.y };
  const mate = st.players.filter(q => q.id !== p.id && q.active && q.fall <= 0 && !myRope(st, q) && Math.hypot(q.x - p.x, q.y - p.y) < 110).sort((a, b) => dist(a, p) - dist(b, p))[0];
  const ch = CUR.chasm; if (mate && p.x > ch[0] - 330 && p.x < ch[0] + ch[2] + 80) return { k: 'tether', id: mate.id, label: '跟隊友綁安全繩', x: mate.x, y: mate.y };
  let best = null, bd = 90;
  for (const c of st.cargo) { if (c.hang) continue; if (!(c.st === 'ground' || (c.st === 'held' && c.holders[0] === p.id) || (c.st === 'duo' && c.holders.indexOf(p.id) >= 0))) continue; if (st.ropes.some(r => r.tk === 'cargo' && r.id === c.id)) continue; const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < bd) { bd = d; best = c; } }
  if (best) return { k: 'tow', tk: 'cargo', id: best.id, label: '拖著走', x: best.x, y: best.y };
  if (dC < 75 && !st.ropes.some(r => r.tk === 'cart' && r.mode === 'tow')) return { k: 'tow', tk: 'cart', label: '用繩子拉推車', x: cart.x, y: cart.y };
  if (mate) return { k: 'tether', id: mate.id, label: '跟隊友綁安全繩', x: mate.x, y: mate.y };
  return null;
}
function ctxF(st, p) {
  if (st.phase !== 'play' || p.fall > 0 || !st.opts.tarp) return null;
  const hc = p.hold && p.hold.k === 'cargo' ? cargoById(st, p.hold.id) : null;
  if (hc && !p.back) return (hc.covered || st.tarps > 0) ? { k: 'wrap', label: '包好揹在背上' } : { k: 'none', label: '沒防水布了' };
  if (!p.hold && p.back) return { k: 'unwrap', label: '從背上拿下來' };
  const c = []; const cart = st.cart, S = st.stretcher;
  if (cart.alive) c.push({ d: Math.hypot(cart.x - p.x, cart.y - p.y), k: 'coverCart', on: cart.covered, x: cart.x, y: cart.y });
  if (S) c.push({ d: Math.hypot(S.x - p.x, S.y - p.y), k: 'coverStr', on: S.covered, x: S.x, y: S.y });
  for (const g of st.cargo) if (g.st === 'ground' && !g.hang) c.push({ d: Math.hypot(g.x - p.x, g.y - p.y) - 4, k: 'coverCargo', id: g.id, on: g.covered, x: g.x, y: g.y });
  const b = c.filter(q => q.d < 72).sort((a, b) => a.d - b.d)[0]; if (!b) return null;
  if (!b.on && st.tarps <= 0) return { k: 'none', label: '沒防水布了' };
  b.label = b.on ? '收起防水布' : '蓋上防水布'; return b;
}
function ctxSp(st, p) {
  if (p.fall > 0) return null;
  const h = heldItem(st, p);
  if (st.phase === 'play' && h && h.kind === 'gun') return { k: 'shoot', label: h.ammo > 0 ? '開槍（' + h.ammo + '）' : '沒子彈' };
  if (st.phase === 'play' && h && h.kind === 'spear') return { k: 'stab', label: '刺' };
  if (st.phase === 'play' && h && h.kind === 'torch' && h.lit) return { k: 'wave', label: '揮火把' };
  if (st.phase === 'end') return null;
  return { k: 'radio', label: p.batt > 0 ? '對講機' : '沒電' };
}
function contexts(st, pid) {
  const p = st.players[pid]; if (!p || !p.active) return {};
  useMap(st);
  const raw = { e: ctxE(st, p), q: ctxQ(st, p), f: ctxF(st, p), sp: ctxSp(st, p), ghost: ghost(st, p) };
  if (!st.tut || !st.tut.gate) return raw;
  const g = st.tut.gate, keep = (key, node) => {
    if (g[key] == null || g[key] === false) return null;
    if (g[key] === true) return node;
    return node && g[key].indexOf(node.k) >= 0 ? node : null;
  };
  return { e: keep('e', raw.e), q: keep('q', raw.q), f: keep('f', raw.f), sp: keep('sp', raw.sp), ghost: g.ghost ? raw.ghost : null };
}

/* ---------- 執行動作 ---------- */
function releaseHold(st, p, soft) {
  const h = p.hold; if (!h) return; p.hold = null;
  if (h.k === 'cart') { st.cart.pushers = st.cart.pushers.filter(i => i !== p.id); return; }
  if (h.k === 'str') { const S = st.stretcher; if (!S) return; S.holders = S.holders.filter(i => i !== p.id); if (!soft) S.load.forEach(id => hit(st, cargoById(st, id), st.T.dropImp * (S.holders.length ? 0.7 : 1), p.id)); return; }
  if (h.k === 'item') { const it = st.items.find(i => i.id === h.id); if (it) { it.st = 'ground'; it.x = p.x + p.fx * 14; it.y = p.y + p.fy * 14; } return; }
  const c = cargoById(st, h.id); if (!c) return;
  c.holders = c.holders.filter(i => i !== p.id);
  if (c.st === 'duo' && c.holders.length) { if (!soft) hit(st, c, st.T.dropImp * 0.7, p.id); return; }
  c.st = 'ground'; c.holders = []; c.vx = p.vx * 0.5; c.vy = p.vy * 0.5;
  if (!soft) hit(st, c, st.T.dropImp, p.id);
}
function placeOnCart(st, c, p) { (c.holders || []).forEach(i => { const q = st.players[i]; if (q && q.hold && q.hold.id === c.id) q.hold = null; }); c.st = 'cart'; c.holders = []; st.cart.load.push(c.id); c.lastBy = p.id; dropRopesOn(st, 'cargo', c.id); }
function placeOnStr(st, c, p) { (c.holders || []).forEach(i => { const q = st.players[i]; if (q && q.hold && q.hold.id === c.id) q.hold = null; }); c.st = 'stretcher'; c.holders = []; st.stretcher.load.push(c.id); c.lastBy = p.id; dropRopesOn(st, 'cargo', c.id); }
function unload(st, list, from, p) {
  const id = list.pop(); if (!id) return; const c = cargoById(st, id); c.st = 'ground'; c.x = from.x + p.fx * -30 + (from === st.cart ? 0 : 0); c.y = from.y + 30; c.vx = c.vy = 0;
  if (from === st.cart && !list.length && st.cart.lashed) { st.ropes = st.ropes.filter(r => r !== st.cart.lashed); st.cart.lashed = null; fx(st, { k: 'info', x: from.x, y: from.y, text: '繩子收起' }); }
}
function dropRopesOn(st, tk, id) { const before = st.ropes.length; st.ropes = st.ropes.filter(r => !(r.mode === 'tow' && r.tk === tk && r.id === id)); if (st.ropes.length < before) fx(st, { k: 'info', x: 0, y: 0, text: '繩子收起' }); }

function doE(st, p, c, isHold) {
  if (!c) return;
  const k = isHold ? c.holdK : c.k, cart = st.cart, S = st.stretcher;
  if (k === 'ok') { p.ok = true; return; }
  if (k === 'release') return releaseHold(st, p, true);
  if (k === 'drop') return releaseHold(st, p, true);
  if (k === 'toCart') { const g = heldCargo(st, p); if (g) placeOnCart(st, g, p); return; }
  if (k === 'toStr') { const g = heldCargo(st, p); if (g) placeOnStr(st, g, p); return; }
  if (k === 'loadStr') return placeOnStr(st, cargoById(st, c.id), p);
  if (k === 'bag') { const g = cargoById(st, c.id); g.st = 'bag'; g.holders = [p.id]; p.bag.push(g.id); g.lastBy = p.id; dropRopesOn(st, 'cargo', g.id); return; }
  if (k === 'take') { const g = cargoById(st, c.id); g.st = 'held'; g.holders = [p.id]; p.hold = { k: 'cargo', id: g.id }; g.lastBy = p.id; dropRopesOn(st, 'cargo', g.id); return; }
  if (k === 'duo') { const g = cargoById(st, c.id); if (g.holders.length >= 2) return; g.st = 'duo'; g.holders.push(p.id); p.hold = { k: 'duo', id: g.id }; g.lastBy = p.id; dropRopesOn(st, 'cargo', g.id); return; }
  if (k === 'pick') { const it = st.items.find(i => i.id === c.id); if (!it || it.st !== 'ground') return; it.st = 'held'; p.hold = { k: 'item', id: it.id }; return; }
  if (k === 'push') { if (cart.pushers.length >= 2) return; cart.pushers.push(p.id); p.hold = { k: 'cart' }; placePushers(st); return; }
  if (k === 'unloadCart') return unload(st, cart.load, cart, p);
  if (k === 'grabStr') { if (S.holders.length >= 2) return; S.holders.push(p.id); p.hold = { k: 'str' }; return; }
  if (k === 'unloadStr') return unload(st, S.load, S, p);
  if (k === 'relight') { const h = heldItem(st, p); h.lit = true; h.burn = 60; fx(st, { k: 'info', x: p.x, y: p.y, text: '🔥' }); return; }
  if (k === 'spear') { const h = heldItem(st, p); h.kind = 'spear'; h.uses = 4; fx(st, { k: 'info', x: p.x, y: p.y, text: '🗡️' }); return; }
  if (k === 'torch' || k === 'stretcher') {
    const r = recipe(st, p); if (!r || r.k !== k) return;
    r.use.forEach(i => { i.st = 'used'; });
    if (p.hold && p.hold.k === 'item' && r.use.some(i => i.id === p.hold.id)) p.hold = null;
    if (k === 'torch') { const t = { id: 'torch' + (st.nid++), kind: 'torch', x: p.x, y: p.y, st: 'held', lit: !inAny(CUR.rain, p.x, p.y), burn: 120 }; st.items.push(t); p.hold = { k: 'item', id: t.id }; fx(st, { k: 'info', x: p.x, y: p.y, text: t.lit ? '🔥' : '濕的點不著' }); }
    else { if (r.tarp) st.tarps--; st.stretcher = { x: r.x, y: r.y, vx: 0, vy: 0, r: 20, load: [], holders: [], covered: !!r.tarp, ang: 0, tarpLocked: !!r.tarp }; fx(st, { k: 'info', x: r.x, y: r.y, text: '🛠️ 擔架' }); }
  }
}
function addRope(st, p, r) { st.ropeUses--; p.st.ropes++; r.p = p.id; r.rid = st.nid++; st.ropes.push(r); return r; }
function doQ(st, p, c) {
  if (!c) return; const cart = st.cart;
  if (c.k === 'untie') { st.ropes = st.ropes.filter(r => r !== myRope(st, p)); return; }
  if (c.k === 'lash') { cart.lashed = addRope(st, p, { mode: 'lash', tk: 'cart' }); fx(st, { k: 'info', x: cart.x, y: cart.y, text: '🪢 綁好了' }); return; }
  if (c.k === 'tether') { addRope(st, p, { mode: 'tether', tk: 'player', id: c.id, len: st.T.tetherLen }); return; }
  if (c.k === 'tow') {
    if (c.tk === 'cargo') { const g = cargoById(st, c.id); if (g.st === 'held' || g.st === 'duo') { g.holders.forEach(i => { st.players[i].hold = null; }); g.holders = []; g.st = 'ground'; g.x = p.x - p.fx * 30; g.y = p.y - p.fy * 30; } g.lastBy = p.id; }
    addRope(st, p, { mode: 'tow', tk: c.tk, id: c.id, len: st.T.ropeLen }); return;
  }
  if (c.k === 'belay' && c.tk) {
    let g = null;
    if (c.tk === 'cargo') { g = cargoById(st, c.id); g.holders.forEach(i => { st.players[i].hold = null; }); g.holders = []; g.st = 'belay'; g.lastBy = p.id; dropRopesOn(st, 'cargo', g.id); }
    else { cart.pushers.forEach(i => { st.players[i].hold = null; }); cart.pushers = []; cart.belay = true; }
    p.anchor = { x: CUR.ledgeX - 18, y: p.y }; p.x = p.anchor.x;
    addRope(st, p, { mode: 'belay', tk: c.tk, id: c.id, h: 0, v: 0, y: clamp(p.y, CUR.ledgeY0 + 30, CUR.ledgeY1 - 30), was: false });
  }
}
function doF(st, p, c) {
  if (!c || c.k === 'none') return;
  if (c.k === 'wrap') { const g = cargoById(st, p.hold.id); if (!g.covered) { st.tarps--; g.covered = true; } p.hold = null; g.st = 'back'; p.back = g.id; return; }
  if (c.k === 'unwrap') { const g = cargoById(st, p.back); p.back = null; g.st = 'held'; p.hold = { k: 'cargo', id: g.id }; return; }
  const tog = (o) => { if (o.covered) { if (o.tarpLocked) return; o.covered = false; st.tarps++; } else if (st.tarps > 0) { o.covered = true; st.tarps--; } };
  if (c.k === 'coverCart') tog(st.cart); else if (c.k === 'coverStr') tog(st.stretcher); else if (c.k === 'coverCargo') tog(cargoById(st, c.id));
}
function scareMons(st, x, y, r, t, by) { for (const m of st.mons) { if (m.mode === 'gone') continue; const d = Math.hypot(m.x - x, m.y - y); if (d < r) { m.scared = Math.max(m.scared, t); const k = 260 / Math.max(20, d); m.vx = (m.x - x) * k; m.vy = (m.y - y) * k; if (m.mode === 'sleep') m.mode = 'chase'; } } }
function doSp(st, p, c) {
  if (!c) return; const T = st.T;
  if (c.k === 'radio') {
    if (p.batt <= 0) return; p.batt = Math.max(0, p.batt - T.radioCost); p.st.pings++;
    const heard = st.players.filter(q => q.id !== p.id && q.active && Math.hypot(q.x - p.x, q.y - p.y) <= T.radioRange).map(q => q.id);
    st.pings.push({ from: p.id, x: p.x, y: p.y, t: st.t + st.open, heard, range: T.radioRange });
    fx(st, { k: 'radio', pid: p.id, x: p.x, y: p.y, heard, range: T.radioRange }); return;
  }
  const h = heldItem(st, p);
  if (c.k === 'shoot') {
    if (h.ammo <= 0) { fx(st, { k: 'info', x: p.x, y: p.y, text: '喀' }); return; }
    h.ammo--; fx(st, { k: 'bang', x: p.x, y: p.y, fx: p.fx, fy: p.fy });
    let best = null, bd = 420;
    for (const m of st.mons) { if (m.mode === 'gone') continue; const dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy); if (d < bd && (dx * p.fx + dy * p.fy) / Math.max(1, d) > 0.75) { bd = d; best = m; } }
    if (best) { best.mode = 'gone'; best.vx = p.fx * 300; best.vy = p.fy * 300; fx(st, { k: 'info', x: best.x, y: best.y, text: '🐗💨' }); }
    // 槍聲會引來更多動物：附近睡著的醒來，叢林裡再冒出一隻
    for (const m of st.mons) if (m.mode === 'sleep' && Math.hypot(m.x - p.x, m.y - p.y) < 1400) { m.mode = 'chase'; m.tgt = p.id; }
    const side = rng(st) < 0.5 ? 262 : 738, nx = clamp(p.x + (rng(st) < 0.5 ? -420 : 420), 100, CUR.W - 100);
    if (!inChasm(nx, side)) st.mons.push(newMon(st, nx, side, 'chase', p.id));
    return;
  }
  if (c.k === 'stab') {
    let hitAny = false;
    for (const m of st.mons) { if (m.mode === 'gone') continue; const dx = m.x - p.x, dy = m.y - p.y, d = Math.hypot(dx, dy); if (d < 62 && (dx * p.fx + dy * p.fy) / Math.max(1, d) > 0.2) { m.scared = 2.5; m.stun = 0.8; m.vx = dx / d * 260; m.vy = dy / d * 260; hitAny = true; } }
    fx(st, { k: 'stab', x: p.x + p.fx * 30, y: p.y + p.fy * 30, hit: hitAny });
    if (hitAny && --h.uses <= 0) { h.st = 'used'; p.hold = null; fx(st, { k: 'info', x: p.x, y: p.y, text: '木棍斷了' }); }
    return;
  }
  if (c.k === 'wave') { scareMons(st, p.x, p.y, 230, 3, p.id); fx(st, { k: 'wave', x: p.x, y: p.y }); }
}
function newMon(st, x, y, mode, tgt) { return { id: 'm' + (st.nid++), x, y, vx: 0, vy: 0, r: 18, mode: mode || 'sleep', tgt: tgt == null ? -1 : tgt, scared: 0, cd: 0, stun: 0 }; }

/* ---------- 每一步 ---------- */
const BTN = { E: 1, Q: 2, F: 4, SP: 8 };
function setInput(st, pid, inp) { const p = st.players[pid]; if (!p) return; p.inp = { mx: clamp(+inp.mx || 0, -1, 1), my: clamp(+inp.my || 0, -1, 1), b: (inp.b | 0) & 15 }; }
function cargoMass(st, list) { return list.reduce((s, id) => s + cargoById(st, id).mass, 0); }
function swayAt(st, x) { return Math.sin(st.t * 1.7 + x * 0.013) * 0.7 + Math.sin(st.t * 3.1 + 1) * 0.3; }
function carryLoad(st, p) { return !!(p.hold && p.hold.k !== 'item') || !!p.back; }

function monHit(st, m, p) {
  const T = st.T; p.stun = 0.7; const d = Math.max(1, dist(m, p)); p.vx = (p.x - m.x) / d * 170; p.vy = (p.y - m.y) / d * 170;
  fx(st, { k: 'boar', x: p.x, y: p.y, pid: p.id });
  const h = p.hold;
  if (h && h.k === 'cart') { releaseHold(st, p, true); jolt(st, T.monHitImp * 0.9, p.id); }
  else if (h && h.k !== 'item') releaseHold(st, p, false);
  if (p.bag.length) hit(st, cargoById(st, p.bag[Math.floor(rng(st) * p.bag.length)]), T.monHitImp * 0.7, p.id);
  if (p.back) hit(st, cargoById(st, p.back), T.monHitImp * 0.8, p.id);
  if (p.anchor) { const r = myRope(st, p); if (r && r.mode === 'belay') { r.free = true; fx(st, { k: 'info', x: p.x, y: p.y, text: '手滑了！' }); } p.anchor = null; }
}
function jolt(st, imp, by) {
  const cart = st.cart;
  for (const id of cart.load.slice()) {
    const c = cargoById(st, id); hit(st, c, imp, by);
    if (!cart.lashed && imp > 65 && rng(st) < st.T.bumpKnock * Math.min(1, imp / 140)) {
      cart.load.splice(cart.load.indexOf(id), 1); c.st = 'ground'; const a = rng(st) * 6.28; c.x = cart.x + Math.cos(a) * 34; c.y = cart.y + Math.sin(a) * 34; c.vx = Math.cos(a) * 60; c.vy = Math.sin(a) * 60;
      hit(st, c, st.T.dropImp * 0.85, by); fx(st, { k: 'info', x: c.x, y: c.y, text: '掉下車了！' });
    }
  }
}
function lose(st, c, why) { if (c.st === 'lost') return; c.holders.forEach(i => { const q = st.players[i]; if (q && q.hold && q.hold.id === c.id) q.hold = null; if (q) { q.bag = q.bag.filter(x => x !== c.id); if (q.back === c.id) q.back = null; } }); c.holders = []; c.st = 'lost'; c.hp = 0; st.ropes = st.ropes.filter(r => !(r.tk === 'cargo' && r.id === c.id)); fx(st, { k: 'lost', id: c.id, x: c.x, y: c.y, text: why || '掉下去了' }); }
function playerFall(st, p) {
  // 吊橋：有安全繩、隊友站穩 → 拉住；不然掉下去
  const r = st.ropes.find(q => q.mode === 'tether' && (q.p === p.id || q.id === p.id));
  const mate = r ? st.players[r.p === p.id ? r.id : r.p] : null;
  const carried = (heldCargo(st, p) ? heldCargo(st, p).mass * (p.hold.k === 'duo' ? 0.5 : 1) : 0) + (p.back ? cargoById(st, p.back).mass : 0);
  if (r && mate && mate.fall <= 0 && !inChasm(mate.x, mate.y)) {
    const tension = st.T.hangG * (3 + carried);
    if (tension <= st.T.ropeSnap) {
      p.y = p.y < 500 ? 490 : 510; p.vx = p.vy = 0; r.hp = (r.hp == null ? 100 : r.hp) - 35; if (r.hp <= 0) { st.ropes = st.ropes.filter(q => q !== r); fx(st, { k: 'snap', x: p.x, y: p.y }); } p.stun = 0.8; mate.st.saves++; mate.stun = Math.max(mate.stun, 0.3);
      const hc = heldCargo(st, p); if (hc) hit(st, hc, st.T.dropImp * 1.1, p.id); if (p.back) hit(st, cargoById(st, p.back), st.T.dropImp, p.id);
      fx(st, { k: 'catch', x: p.x, y: p.y, pid: p.id, by: mate.id }); return;
    }
    st.ropes = st.ropes.filter(q => q !== r); fx(st, { k: 'snap', x: p.x, y: p.y });
  }
  p.st.falls++;
  const h = p.hold;
  if (h && h.k === 'cargo') lose(st, cargoById(st, h.id), '掉進峽谷');
  else if (h && h.k === 'item') { const it = st.items.find(i => i.id === h.id); if (it) it.st = 'used'; p.hold = null; }
  else if (h) releaseHold(st, p, false);
  for (const id of p.bag.slice()) lose(st, cargoById(st, id), '掉進峽谷');
  if (p.back) lose(st, cargoById(st, p.back), '掉進峽谷');
  st.ropes = st.ropes.filter(q => !(q.p === p.id || (q.mode === 'tether' && q.id === p.id)));
  p.hold = null; p.fall = 1.6; p.vx = p.vy = 0; fx(st, { k: 'fall', x: p.x, y: p.y, pid: p.id });
}
function playerJump(st, p) {   // 從斷崖跳下（沒有繩子時的捷徑）
  p.stun = Math.max(p.stun, 0.35); const h = p.hold;
  if (h && h.k === 'cargo') hit(st, cargoById(st, h.id), st.T.jumpImp, p.id);
  if (h && (h.k === 'cart' || h.k === 'str')) releaseHold(st, p, true);
  p.bag.forEach(id => hit(st, cargoById(st, id), st.T.jumpImp * 0.8, p.id)); if (p.back) hit(st, cargoById(st, p.back), st.T.jumpImp, p.id);
  fx(st, { k: 'jump', x: p.x, y: p.y });
}

function step(st, dt) {
  if (st.phase === 'end') return;
  useMap(st);
  const T = st.T, P = st.players, cart = st.cart, S = st.stretcher;
  if (st.phase === 'opening') st.open += dt; else st.t += dt;
  // 1. 按鍵
  for (const p of P) {
    if (!p.active) continue;
    const b = p.inp.b, pr = b & ~p.prev, rl = ~b & p.prev; p.prev = b;
    if (pr & BTN.E) { const c = ctxE(st, p); if (c && c.hold) p.pend = { c, t: 0 }; else doE(st, p, c); }
    else if ((b & BTN.E) && p.pend) { p.pend.t += dt; if (p.pend.t >= p.pend.c.hold) { doE(st, p, p.pend.c, !!p.pend.c.holdK); p.pend = null; } }
    if ((rl & BTN.E) && p.pend) { if (p.pend.c.holdK) doE(st, p, p.pend.c); p.pend = null; }
    if (pr & BTN.Q) { const c = ctxQ(st, p); if (c && !(c.k === 'belay' && !c.tk)) doQ(st, p, c); }
    if (pr & BTN.F) doF(st, p, ctxF(st, p));
    if (pr & BTN.SP) doSp(st, p, ctxSp(st, p));
  }
  // 2. 人走路
  for (const p of P) {
    if (!p.active) continue;
    if (p.fall > 0) { p.fall -= dt; if (p.fall <= 0) { p.x = 2700; p.y = 500; p.stun = 0.4; } continue; }
    p.stun = Math.max(0, p.stun - dt);
    if (p.anchor) { p.x = p.anchor.x; p.y = p.anchor.y; p.vx = p.vy = 0; continue; }
    let mx = p.inp.mx, my = p.inp.my; const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
    if (m > 0.1) { const n = Math.hypot(mx, my); p.fx = mx / n; p.fy = my / n; }
    if (p.hold && p.hold.k === 'cart') { p.st.push += dt; continue; }
    let sp = T.walk; const h = p.hold;
    if (h && h.k === 'cargo') sp *= T.carryHands * (1 - 0.03 * cargoById(st, h.id).mass);
    else if (h && h.k === 'duo') sp *= cargoById(st, h.id).holders.length > 1 ? T.carryDuo : T.oneEnd;
    else if (h && h.k === 'str') sp *= S && S.holders.length > 1 ? T.stretcherSpeed : T.oneEnd;
    else if (h && h.k === 'item') sp *= T.itemCarry;
    if (p.back) sp *= T.backWrap;
    sp *= 1 - 0.03 * p.bag.length;
    const tow = st.ropes.find(r => r.p === p.id && r.mode === 'tow'); if (tow) { const g = tow.tk === 'cart' ? 5 + cargoMass(st, cart.load) : cargoById(st, tow.id).mass; sp *= Math.max(0.3, 1 - g * (tow.tk === 'cart' ? 0.025 : 0.06)); }
    if (inAny(CUR.bumpy, p.x, p.y)) sp *= 0.88;
    if (p.stun > 0) sp = 0;
    let tx = mx * sp, ty = my * sp;
    if (onSlope(p.x, p.y)) ty += carryLoad(st, p) ? 26 : 12;
    if (onPlank(p.x, p.y)) ty += T.swayAmp * swayAt(st, p.x) * (carryLoad(st, p) ? 1 : 0.35);
    const ax = clamp(tx - p.vx, -T.accel * dt, T.accel * dt), ay = clamp(ty - p.vy, -T.accel * dt, T.accel * dt);
    if (p.stun > 0) { fric(p, 400, dt); } else { p.vx += ax; p.vy += ay; }
  }
  // 3. 推車（街機手感：車頭跟著推的方向轉、人固定在把手後、碰到東西會滑開）
  if (cart.alive && !cart.belay) {
    const pu = cart.pushers.map(i => P[i]).filter(p => p && p.stun <= 0);
    if (pu.length) {
      let dx = 0, dy = 0, n = 0; pu.forEach(p => { const m = Math.hypot(p.inp.mx, p.inp.my); if (m > 0.1) { dx += p.inp.mx; dy += p.inp.my; n++; } });
      const m = Math.hypot(dx, dy);
      const M = cargoMass(st, cart.load), two = pu.length >= 2;
      const sp = (two ? T.cartSpeed2 : T.cartSpeed1) * Math.max(0.35, 1 - M * T.cartLoadPenalty * (two ? 0.7 : 1)) * (inAny(CUR.bumpy, cart.x, cart.y) ? 0.85 : 1);
      let tx = 0, ty = 0;
      if (m > 0.1) {
        dx /= m; dy /= m;
        const [nhx, nhy] = angMove(cart.hx, cart.hy, dx, dy, T.cartTurn, dt);
        cart.hx = nhx; cart.hy = nhy;
        tx = cart.hx * sp; ty = cart.hy * sp;
      }
      if (onSlope(cart.x, cart.y)) {
        ty += T.slopeG * (two ? T.slopeCart2 : T.slopeCart1) * (m > 0.1 ? 1 : 0.1);
        if (m > 0.1 && dy < -0.15) ty = Math.min(ty, cart.hy * sp * 0.7);
      }
      if (onPlank(cart.x, cart.y)) ty += T.swayAmp * 0.6 * swayAt(st, cart.x);
      const tau = 0.03 + (T.cartInertia || 0) * 0.5, k = 1 - Math.exp(-dt / Math.max(0.008, tau));
      cart.vx += (tx - cart.vx) * k; cart.vy += (ty - cart.vy) * k;
    } else { fric(cart, T.cartFric, dt); if (onSlope(cart.x, cart.y)) cart.vy += T.slopeG * 0.8 * dt; }
  }
  // 4. 移動＋碰撞
  for (const p of P) {
    if (!p.active || p.fall > 0 || p.anchor || (p.hold && p.hold.k === 'cart')) continue;
    const r = integrate(p, 14, dt); if (r.fell) playerJump(st, p);
  }
  if (cart.alive && !cart.belay) {
    const px = cart.x; cart.x += cart.vx * dt; cart.y += cart.vy * dt;
    if (cart.pushers.length) cartAssist(cart, cart.r, CUR.solids, T, dt);
    const imp = collideCart(cart, cart.r, CUR.solids, T, dt);
    const r = { imp, fell: ledgeCheck(cart, px) };
    if (r.imp > 40) jolt(st, r.imp * 1.1, cart.pushers[0]);
    if (r.fell) { cart.pushers.forEach(i => { P[i].hold = null; }); cart.pushers = []; jolt(st, T.ledgeImp, -1); fx(st, { k: 'info', x: cart.x, y: cart.y, text: '推車摔下去了！' }); }
    const sp = Math.hypot(cart.vx, cart.vy);
    placePushers(st);
    if (inAny(CUR.bumpy, cart.x, cart.y) && sp > 15) { cart.bumpT += dt; if (cart.bumpT > 0.22) { cart.bumpT = 0; jolt(st, sp * T.bumpJolt * (0.6 + 0.8 * rng(st)), cart.pushers[0]); } }
  }
  // 5. 兩人抬（機長）與擔架：兩個人之間保持距離
  const pair = (obj, holders, len, r) => {
    const hs = holders.map(i => P[i]);
    const px = obj.x;
    if (hs.length === 2) {
      const [a, b] = hs; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
      if (d > len * 2.3) return 'snap';
      const corr = (d - len) * 0.5 * 0.6; dx /= d; dy /= d;
      if (!a.anchor && a.stun <= 0) { a.x += dx * corr; a.y += dy * corr; } if (!b.anchor && b.stun <= 0) { b.x -= dx * corr; b.y -= dy * corr; }
      obj.x = (a.x + b.x) / 2; obj.y = (a.y + b.y) / 2; obj.vx = (a.vx + b.vx) / 2; obj.vy = (a.vy + b.vy) / 2; obj.ang = Math.atan2(b.y - a.y, b.x - a.x);
    } else if (hs.length === 1) {
      const a = hs[0]; let dx = obj.x - a.x, dy = obj.y - a.y, d = Math.hypot(dx, dy) || 1;
      if (d > len * 0.55) { obj.x = a.x + dx / d * len * 0.55; obj.y = a.y + dy / d * len * 0.55; }
      obj.vx = a.vx; obj.vy = a.vy; obj.ang = Math.atan2(dy, dx);
    }
    const tmp = { x: obj.x, y: obj.y, vx: obj.vx, vy: obj.vy };
    const imp = collideSolids(tmp, r, CUR.solids); const sx = tmp.x - obj.x, sy = tmp.y - obj.y;
    if (sx || sy) { obj.x = tmp.x; obj.y = tmp.y; hs.forEach(h => { h.x += sx; h.y += sy; }); }
    const fell = px < CUR.ledgeX && obj.x >= CUR.ledgeX && obj.y < CUR.ledgeY1;
    return { imp, fell };
  };
  for (const c of st.cargo) {
    if (c.st !== 'duo') continue;
    const r = pair(c, c.holders, c.len, 16);
    if (r === 'snap') { const far = P[c.holders[1]]; releaseHold(st, far, false); continue; }
    if (r.imp > 30) hit(st, c, r.imp + 40, c.lastBy);
    if (r.fell) hit(st, c, T.ledgeImp * 0.8, c.lastBy);
    if (c.holders.length === 1 && Math.hypot(c.vx, c.vy) > 20 && rng(st) < dt * 2) hit(st, c, T.impactSafe + 12, c.holders[0]);   // 一個人拖著：一路磕碰
  }
  if (S) {
    if (S.holders.length) {
      const r = pair(S, S.holders, 70, 18);
      if (r === 'snap') releaseHold(st, P[S.holders[1]], false);
      else { if (r.imp > 30) S.load.forEach(id => hit(st, cargoById(st, id), r.imp + 40)); if (r.fell) S.load.forEach(id => hit(st, cargoById(st, id), T.jumpImp)); }
    } else { fric(S, 300, dt); integrate(S, 18, dt); }
  }
  // 6. 地上的貨（會滑、會滾、會撞）
  for (const c of st.cargo) {
    if (c.st !== 'ground') continue;
    if (onSlope(c.x, c.y) && !c.hang) c.vy += T.slopeG * dt;
    if (!c.hang) fric(c, c.mu, dt); else { c.vx *= 0.96; c.vy *= 0.96; }
    c.bounce = 0.3; const r = integrate(c, c.r, dt, c.hang ? [] : CUR.solids);
    if (r.imp > 0) hit(st, c, r.imp, c.lastBy);
    if (r.fell) { const tw = st.ropes.find(q => q.mode === 'tow' && q.tk === 'cargo' && q.id === c.id); hit(st, c, T.ledgeImp * (tw ? 0.6 : 1), c.lastBy); if (tw) { st.ropes = st.ropes.filter(q => q !== tw); fx(st, { k: 'info', x: c.x, y: c.y, text: '繩子鬆脫' }); } }
  }
  // 7. 繩子
  for (const r of st.ropes.slice()) {
    const p = P[r.p];
    if (r.mode === 'tow') {
      const tg = r.tk === 'cart' ? cart : cargoById(st, r.id); if (!tg || (r.tk === 'cargo' && tg.st !== 'ground') || (r.tk === 'cart' && !cart.alive)) { st.ropes.splice(st.ropes.indexOf(r), 1); continue; }
      const mass = r.tk === 'cart' ? 5 + cargoMass(st, cart.load) : tg.mass;
      let dx = p.x - tg.x, dy = p.y - tg.y, d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
      const vrel = (p.vx - tg.vx) * dx + (p.vy - tg.vy) * dy;
      let tension = 0;
      if (d > r.len) {
        tension = T.ropeStiff * (d - r.len) + T.ropeDamp * Math.max(0, vrel) * mass;
        if (r.slack && vrel > 0) { hit(st, tg.id ? tg : null, vrel * T.ropeJerk, r.p); if (r.tk === 'cart') jolt(st, vrel * T.ropeJerk, r.p); }
        r.slack = false;
        tg.vx += dx * tension / mass * dt; tg.vy += dy * tension / mass * dt;
        if (!p.anchor && !(p.hold && p.hold.k === 'cart')) { p.vx -= dx * tension * dt / 40; p.vy -= dy * tension * dt / 40; }
      } else r.slack = true;
      if (tg.hang) tension = Math.max(tension, mass * T.hangG);
      r.tension = tension;
      if (tension > T.ropeSnap) { st.ropes.splice(st.ropes.indexOf(r), 1); fx(st, { k: 'snap', x: (p.x + tg.x) / 2, y: (p.y + tg.y) / 2 }); continue; }
      if (r.tk === 'cargo' && inB(tg.x, tg.y) && inB(p.x, p.y)) { st.ropes.splice(st.ropes.indexOf(r), 1); fx(st, { k: 'info', x: tg.x, y: tg.y, text: '繩子收起' }); }
      if (r.tk === 'cargo' && inAny(CUR.bumpy, tg.x, tg.y)) { const s = Math.hypot(tg.vx, tg.vy); r.bt = (r.bt || 0) + dt; if (r.bt > 0.3 && s > 20) { r.bt = 0; hit(st, tg, s * T.bumpJolt * (0.9 + 0.6 * rng(st)), r.p); } }
    } else if (r.mode === 'tether') {
      const q = P[r.id]; if (!q || !q.active) { st.ropes.splice(st.ropes.indexOf(r), 1); continue; }
      let dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1;
      if (d > r.len && p.fall <= 0 && q.fall <= 0) { const corr = (d - r.len) * 0.15; dx /= d; dy /= d; if (!p.anchor && !(p.hold && p.hold.k === 'cart')) { p.x += dx * corr; p.y += dy * corr; } if (!q.anchor && !(q.hold && q.hold.k === 'cart')) { q.x -= dx * corr; q.y -= dy * corr; } }
      if (p.x > 3200 && q.x > 3200) { st.ropes.splice(st.ropes.indexOf(r), 1); fx(st, { k: 'info', x: p.x, y: p.y, text: '安全繩收起' }); }
    } else if (r.mode === 'belay') {
      const tg = r.tk === 'cart' ? cart : cargoById(st, r.id);
      const mass = r.tk === 'cart' ? 5 + cargoMass(st, cart.load) : tg.mass;
      const pay = (p.inp.b & BTN.Q) && !r.free && p.anchor;
      if (r.free) r.v += T.belayG * 1.3 * dt;
      else if (pay) { r.v += T.belayG * dt; r.paid = true; }
      else if (r.v > 0) {
        const tension = mass * (40 + r.v * T.belayTensionK); r.tension = tension;
        if (tension > T.ropeSnap) { r.free = true; fx(st, { k: 'snap', x: tg.x, y: tg.y }); }
        else { if (r.was && r.v > 90) hit(st, r.tk === 'cart' ? null : tg, r.v * T.ropeJerk, r.p); r.v = Math.max(0, r.v - T.belayBrake / Math.max(1, Math.sqrt(mass / 4)) * dt); }
      }
      r.was = pay;
      r.h += r.v * dt;
      tg.x = CUR.ledgeX + 32; tg.y = r.y; tg.vx = tg.vy = 0;
      if (r.h >= T.belayHeight) {
        const v = r.v; st.ropes.splice(st.ropes.indexOf(r), 1); if (p.anchor) p.anchor = null;
        if (r.tk === 'cart') { cart.belay = false; cart.x = CUR.ledgeX + 40; cart.y = r.y; jolt(st, v, r.p); }
        else { tg.st = 'ground'; tg.x = CUR.ledgeX + 40; hit(st, tg, v, r.free ? -1 : r.p); }
        if (v < T.impactSafe && !r.free) p.st.saves++;
        fx(st, { k: 'land', x: CUR.ledgeX + 40, y: r.y, v: Math.round(v), soft: v < T.impactSafe });
      }
    }
  }
  // 8. 峽谷
  for (const p of P) if (p.active && p.fall <= 0 && !p.anchor && inChasm(p.x, p.y)) playerFall(st, p);
  for (const c of st.cargo) {
    if (c.st === 'ground') { const inC = inChasm(c.x, c.y); const tw = st.ropes.find(q => q.mode === 'tow' && q.tk === 'cargo' && q.id === c.id);
      if (inC && tw) { if (!c.hang) { c.hang = true; hit(st, c, 170 * T.ropeJerk * 2, tw.p); P[tw.p].st.saves++; fx(st, { k: 'catch', x: c.x, y: c.y }); } }
      else if (inC) lose(st, c, '掉進峽谷'); else c.hang = false; }
    if (c.st === 'duo' && inChasm(c.x, c.y)) lose(st, c, '掉進峽谷');
  }
  if (cart.alive && !cart.belay && inChasm(cart.x, cart.y)) {
    const tw = st.ropes.find(q => q.mode === 'tow' && q.tk === 'cart');
    if (tw) cart.hang = true; else { cart.alive = false; cart.pushers.forEach(i => { P[i].hold = null; }); cart.pushers = []; cart.load.slice().forEach(id => lose(st, cargoById(st, id), '跟推車一起掉下去')); cart.load = []; fx(st, { k: 'info', x: cart.x, y: cart.y, text: '推車掉下去了…' }); }
  } else if (cart.alive) cart.hang = false;
  if (S && inChasm(S.x, S.y)) { S.holders.forEach(i => { P[i].hold = null; }); S.load.forEach(id => lose(st, cargoById(st, id), '跟擔架一起掉下去')); st.stretcher = null; }
  // 9. 跟著人走的東西
  for (const c of st.cargo) cargoPos(st, c);
  for (const it of st.items) if (it.st === 'held') { const p = P.find(q => q.hold && q.hold.k === 'item' && q.hold.id === it.id); if (p) { it.x = p.x + p.fx * 14; it.y = p.y + p.fy * 14; } else it.st = 'ground'; }
  // 10. 人、貨、車互相推開
  const bodies = [];
  for (const p of P) if (p.active && p.fall <= 0) bodies.push({ o: p, r: 14, m: 3, fixed: !!p.anchor || !!(p.hold && p.hold.k === 'cart') });
  for (const c of st.cargo) if (c.st === 'ground' && !c.hang) bodies.push({ o: c, r: c.r, m: c.mass, c });
  if (cart.alive && !cart.belay) bodies.push({ o: cart, r: cart.r, m: 6 + cargoMass(st, cart.load), cart: true, fixed: cart.pushers.length > 0 });
  for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
    const A = bodies[i], B = bodies[j]; if (A.fixed && B.fixed) continue;
    if (A.cart && B.o.hold && B.o.hold.k === 'cart') continue; if (B.cart && A.o.hold && A.o.hold.k === 'cart') continue;
    let dx = B.o.x - A.o.x, dy = B.o.y - A.o.y, d = Math.hypot(dx, dy), rr = A.r + B.r; if (d >= rr || d < 1e-6) continue;
    dx /= d; dy /= d; const pen = rr - d, wa = A.fixed ? 0 : B.fixed ? 1 : B.m / (A.m + B.m), wb = 1 - wa;
    A.o.x -= dx * pen * wa; A.o.y -= dy * pen * wa; B.o.x += dx * pen * wb; B.o.y += dy * pen * wb;
    const vn = (B.o.vx - A.o.vx) * dx + (B.o.vy - A.o.vy) * dy;
    if (vn < 0) { if (A.c) hit(st, A.c, -vn); if (B.c) hit(st, B.c, -vn); if (A.cart && -vn > 60) jolt(st, -vn * 0.6); if (B.cart && -vn > 60) jolt(st, -vn * 0.6);
      if (!A.fixed) { A.o.vx += dx * vn * wa; A.o.vy += dy * vn * wa; } if (!B.fixed) { B.o.vx -= dx * vn * wb; B.o.vy -= dy * vn * wb; } }
  }
  // 11. 雨（雨林）與火把
  for (const c of st.cargo) {
    if (c.st === 'lost' || !c.water || !inAny(CUR.rain, c.x, c.y)) continue;
    let ex = 1;
    if (c.covered || c.st === 'back') ex = 0; else if (c.st === 'bag') ex = T.bagRain; else if (c.st === 'cart' && cart.covered) ex = 0; else if (c.st === 'stretcher' && S && S.covered) ex = 0;
    const d = T.rainDmg * c.water * ex * dt; if (d > 0) { c.hp = Math.max(0, c.hp - d); c.wet += d; st.stats.rainDmg += d; c.wetT = (c.wetT || 0) + dt; if (c.wetT > 0.6) { c.wetT = 0; fx(st, { k: 'wet', id: c.id, x: c.x, y: c.y }); } }
  }
  for (const it of st.items) if (it.kind === 'torch' && it.lit && it.st !== 'used') { it.burn -= dt; if (inAny(CUR.rain, it.x, it.y)) { it.lit = false; fx(st, { k: 'info', x: it.x, y: it.y, text: '嘶…火把被雨淋熄了' }); } else if (it.burn <= 0) { it.lit = false; fx(st, { k: 'info', x: it.x, y: it.y, text: '火把燒完了' }); } }
  // 12. 山豬
  const torches = st.items.filter(i => i.kind === 'torch' && i.lit && i.st === 'held');
  for (const m of st.mons) {
    m.cd = Math.max(0, m.cd - dt); m.scared = Math.max(0, m.scared - dt); m.stun = Math.max(0, (m.stun || 0) - dt);
    if (m.mode === 'gone') { m.x += m.vx * dt; m.y += m.vy * dt; continue; }
    const alive = P.filter(p => p.active && p.fall <= 0);
    if (m.mode === 'sleep') { if (st.phase === 'play' && alive.some(p => dist(p, m) < T.monAggro)) { m.mode = 'chase'; m.tgt = alive.sort((a, b) => dist(a, m) - dist(b, m))[0].id; fx(st, { k: 'info', x: m.x, y: m.y, text: '🐗！' }); } continue; }
    let tg = P[m.tgt]; if (!tg || !tg.active || tg.fall > 0) { tg = alive.sort((a, b) => dist(a, m) - dist(b, m))[0]; if (tg) m.tgt = tg.id; }
    if (!tg) continue; tg.st.chased += dt;
    const fire = torches.find(t => Math.hypot(t.x - m.x, t.y - m.y) < 140);
    let tx = 0, ty = 0;
    if (m.stun > 0) { fric(m, 600, dt); }
    else if (m.scared > 0 || fire) { const src = fire || alive.sort((a, b) => dist(a, m) - dist(b, m))[0]; const d = Math.max(1, dist(src, m)); tx = (m.x - src.x) / d * T.monSpeed * 1.4; ty = (m.y - src.y) / d * T.monSpeed * 1.4; if (fire) m.scared = Math.max(m.scared, 0.4); }
    else { const d = Math.max(1, dist(tg, m)); tx = (tg.x - m.x) / d * T.monSpeed; ty = (tg.y - m.y) / d * T.monSpeed; }
    if (m.stun <= 0) { m.vx += clamp(tx - m.vx, -300 * dt, 300 * dt); m.vy += clamp(ty - m.vy, -300 * dt, 300 * dt); }
    m.x += m.vx * dt; m.y += m.vy * dt; collideSolids(m, m.r, CUR.monSolids);
    if (m.cd > 0 || m.scared > 0 || m.stun > 0) continue;
    for (const p of alive) if (dist(p, m) < 30 && !(p.hold && p.hold.k === 'item' && heldItem(st, p) && heldItem(st, p).kind === 'torch' && heldItem(st, p).lit)) { monHit(st, m, p); m.cd = 1.4; break; }
    if (m.cd > 0) continue;
    for (const c of st.cargo) if (c.st === 'ground' && !c.hang && Math.hypot(c.x - m.x, c.y - m.y) < c.r + m.r + 2) { hit(st, c, T.monHitImp * 0.8, -1); const d = Math.max(1, Math.hypot(c.x - m.x, c.y - m.y)); c.vx += (c.x - m.x) / d * 120; c.vy += (c.y - m.y) / d * 120; m.cd = 1.4; break; }
    if (m.cd <= 0 && cart.alive && Math.hypot(cart.x - m.x, cart.y - m.y) < cart.r + m.r + 2) { jolt(st, T.monHitImp * 0.8, -1); m.cd = 1.4; }
  }
  st.mons = st.mons.filter(m => !(m.mode === 'gone' && (m.x < -200 || m.x > CUR.W + 200 || m.y < -200 || m.y > CUR.H + 200 || Math.hypot(m.vx, m.vy) < 1)));
  // 13. 開場：集合＋確認清單
  if (st.phase === 'opening') {
    const act = P.filter(p => p.active);
    if (!st.manifest && act.every(p => Math.hypot(p.x - CUR.rally[0], p.y - CUR.rally[1]) < 170)) { st.manifest = true; fx(st, { k: 'manifest' }); }
    if (st.manifest && act.every(p => p.ok)) { st.phase = 'play'; fx(st, { k: 'go' }); }
    return;
  }
  // 14. 結束
  const live = st.cargo.filter(c => c.st !== 'lost');
  const done = live.every(c => inB(c.x, c.y) && c.st !== 'belay' && !c.hang);
  st.endT = done ? st.endT + dt : 0;
  if (st.endT > 1.5 || !live.length || st.t > 900) finish(st);
}

/* ---------- 結算 ---------- */
function status(c, delivered) { if (!delivered) return '沒送到'; if (c.hp >= 90) return '完好'; if (c.hp >= 50) return '輕損'; return '重損'; }
function finish(st) {
  st.phase = 'end';
  const rows = st.cargo.map(c => { const ok = c.st !== 'lost' && inB(c.x, c.y); const hp = ok ? Math.round(c.hp) : 0; return { id: c.id, name: c.name, emoji: c.emoji, hp, status: status(c, ok), coins: ok ? Math.round(c.value * c.hp / 100) : 0, wet: Math.round(c.wet) }; });
  const base = rows.reduce((s, r) => s + r.coins, 0), t = Math.round(st.t);
  const bonus = t <= 120 ? 15 : t <= 180 ? 8 : t <= 240 ? 3 : 0;
  const cond = Math.round(rows.reduce((s, r) => s + r.hp, 0) / rows.length);
  const P = st.players.filter(p => p.active); const top = (k, min) => { const p = P.slice().sort((a, b) => b.st[k] - a.st[k])[0]; return p && p.st[k] > (min || 0) ? p : null; };
  const awards = [];
  const a1 = top('dmg', 8); if (a1) awards.push({ t: '摔貨王', who: a1.name, why: '害貨物掉了 ' + Math.round(a1.st.dmg) + '% 的血' });
  const a2 = top('chased', 6); if (a2) awards.push({ t: '山豬最愛', who: a2.name, why: '被山豬追了 ' + Math.round(a2.st.chased) + ' 秒' });
  const a3 = top('saves', 0); if (a3) awards.push({ t: '神救援', who: a3.name, why: '用繩子救回 ' + a3.st.saves + ' 次' });
  const a4 = top('ropes', 2); if (a4) awards.push({ t: '繩索達人', who: a4.name, why: '用了 ' + a4.st.ropes + ' 次繩子' });
  const a5 = top('falls', 0); if (a5) awards.push({ t: '高空彈跳', who: a5.name, why: '掉下峽谷 ' + a5.st.falls + ' 次' });
  const a6 = top('push', 25); if (a6) awards.push({ t: '推車苦力', who: a6.name, why: '推車推了 ' + Math.round(a6.st.push) + ' 秒' });
  if (st.stats.rainDmg > 10) awards.push({ t: '雨中漫步', who: '全隊', why: '貨物淋雨掉了 ' + Math.round(st.stats.rainDmg) + '%' });
  if (rows.every(r => r.hp >= 95)) awards.push({ t: '完美快遞', who: '全隊', why: '每件都完好送到' });
  st.result = { rows, base, bonus, coins: base + bonus, time: t, cond, rope: st.opts.rope, tarp: st.opts.tarp, ropeLeft: st.ropeUses, awards: awards.slice(0, 4) };
}
function endNow(st) { if (st.phase === 'play') finish(st); }

// 物品擺放（固定，不是收集資源）
function placeItems(st) {
  st.items = [
    { id: 'gun', kind: 'gun', x: 110, y: 520, st: 'ground', ammo: 3 },
    { id: 'stick1', kind: 'stick', x: 470, y: 300, st: 'ground' }, { id: 'stick2', kind: 'stick', x: 600, y: 330, st: 'ground' },
    { id: 'stick3', kind: 'stick', x: 1230, y: 700, st: 'ground' }, { id: 'stick4', kind: 'stick', x: 1760, y: 290, st: 'ground' },
    { id: 'cloth1', kind: 'cloth', x: 520, y: 690, st: 'ground' }, { id: 'cloth2', kind: 'cloth', x: 1800, y: 690, st: 'ground' },
    { id: 'whet1', kind: 'whet', x: 690, y: 560, st: 'fixed' }, { id: 'whet2', kind: 'whet', x: 2160, y: 300, st: 'fixed' }
  ];
  st.mons = [newMon(st, 1980, 330, 'sleep'), newMon(st, 3500, 690, 'sleep')];
}
const _newGame = newGame;
function newGame2(o) {
  o = o || {};
  const st = _newGame(o); delete st.mon;
  st.map = o.tutorial ? TUT_MAP : MAP; st.tutorial = !!o.tutorial; useMap(st);
  if (o.tutorial) {
    st.items = []; st.mons = [];
    st.cargo.forEach(c => { c.x = -200; c.y = -200; c.st = 'ground'; c.holders = []; c.covered = false; });
    st.cart.x = 760; st.cart.y = 450; st.cart.vx = st.cart.vy = 0; st.cart.load = []; st.cart.pushers = [];
  } else placeItems(st);
  return st;
}

return { MAP, TUT_MAP, T_DEFAULT, TUNE, CARGO, BTN, newGame: newGame2, step, setInput, contexts, endNow, inChasm, onPlank, inB, inR, inAny, cargoById, recipe, useMap };
});
