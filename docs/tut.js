/* 貨到為止 — 新手教學（本機、可一個人用一把鍵盤完成；也當每次更新的回歸） */
(function (root, factory) {
  const CG = (typeof root !== 'undefined' && root.CG) || (typeof require === 'function' ? require('./sim.js') : null);
  const m = factory(CG);
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.CGTut = m;
})(typeof self !== 'undefined' ? self : this, function (CG) {
'use strict';
const E = 1, Q = 2, F = 4, SP = 8;
const hypot = Math.hypot;
function C(st, id) { return CG.cargoById(st, id); }
function P(st, i) { return st.players[i]; }
function put(o, x, y) { if (!o) return; o.x = x; o.y = y; o.vx = o.vy = 0; }
function hideCargo(st) { st.cargo.forEach(c => { c.x = -200; c.y = -200; c.st = 'ground'; c.holders = []; c.covered = false; c.hp = 100; c.wet = 0; c.hang = false; }); }
function parkCart(st, x, y) { const cart = st.cart; cart.alive = true; cart.belay = false; cart.hang = false; cart.load = []; cart.lashed = null; cart.covered = false; cart.pushers = []; put(cart, x, y); cart.hx = 1; cart.hy = 0; }
function clearHolds(st) {
  st.players.forEach(p => { p.hold = null; p.bag = []; p.back = null; p.anchor = null; p.pend = null; p.ok = false; p.stun = 0; p.fall = 0; p.inp = { mx: 0, my: 0, b: 0 }; p.prev = 0; });
  st.ropes = []; st.stretcher = null;
  hideCargo(st); parkCart(st, 760, 450);
}
function show(st, opt) { st.tut.show = Object.assign({ cargo: [], items: [], cart: false, mons: false, mark: null }, opt || {}); }
function vis(st, kind, id) {
  if (!st.tut || !st.tut.show) return true;
  const s = st.tut.show;
  if (kind === 'cart') return !!s.cart;
  if (kind === 'mon') return !!s.mons;
  if (kind === 'mark') return !!s.mark;
  const list = s[kind];
  return !!(list && (list === true || list.indexOf(id) >= 0));
}
function near(a, x, y, r) { return hypot(a.x - x, a.y - y) < r; }
function walkInp(p, x, y, stop) {
  const dx = x - p.x, dy = y - p.y, d = hypot(dx, dy);
  if (d < (stop || 10)) return { mx: 0, my: 0, b: 0 };
  return { mx: dx / d, my: dy / d, b: 0 };
}
function item(st, kind, x, y, extra) {
  const it = Object.assign({ id: kind + (st.nid++), kind, x, y, st: 'ground' }, extra || {});
  st.items.push(it); return it;
}

const STEPS = [
  { id: 'move', title: '走路', t: '用 <kbd>WASD</kbd> 走到發光的地點。', gate: {},
    setup(st) { clearHolds(st); show(st, { mark: { x: 300, y: 450, label: '這裡' } }); put(P(st, 0), 140, 440); put(P(st, 1), 140, 500); },
    target: st => st.tut.show.mark,
    done: st => near(P(st, 0), 300, 450, 36) },
  { id: 'pick', title: '撿起來', t: '走到 <b>航空地圖</b> 旁，按 <kbd>E</kbd> 撿起來。', gate: { e: ['take', 'bag'] },
    setup(st) { clearHolds(st); const c = C(st, 'map'); c.st = 'ground'; put(c, 400, 400); put(P(st, 0), 300, 440); put(P(st, 1), 300, 500); show(st, { cargo: ['map'] }); },
    target: st => { const c = C(st, 'map'); return { x: c.x, y: c.y, r: 22, kind: 'cargo', id: 'map', label: c.name }; },
    done: st => { const p = P(st, 0), c = C(st, 'map'); return (p.hold && p.hold.id === 'map') || c.st === 'bag'; },
    use: 'e' },
  { id: 'drop', title: '放下', t: '再按 <kbd>E</kbd> 放下。', gate: { e: ['drop', 'release'] },
    setup(st) {
      clearHolds(st); const c = C(st, 'map'), p = P(st, 0);
      c.st = 'held'; c.holders = [0]; p.hold = { k: 'cargo', id: 'map' }; put(p, 400, 440); put(P(st, 1), 400, 500); show(st, { cargo: ['map'] });
    },
    target: st => { const p = P(st, 0); return { x: p.x, y: p.y, r: 26, kind: 'player', id: 0, label: '放下' }; },
    done: st => C(st, 'map').st === 'ground',
    use: 'e' },
  { id: 'bag', title: '放進包包', t: '走到 <b>無線電零件</b> 旁，按 <kbd>E</kbd> 放進包包。', gate: { e: ['bag', 'take'] },
    setup(st) { clearHolds(st); const c = C(st, 'radio'); c.st = 'ground'; put(c, 500, 400); put(P(st, 0), 420, 440); put(P(st, 1), 420, 500); show(st, { cargo: ['radio'] }); },
    target: st => { const c = C(st, 'radio'); return { x: c.x, y: c.y, r: 20, kind: 'cargo', id: 'radio', label: c.name }; },
    done: st => C(st, 'radio').st === 'bag',
    use: 'e' },
  { id: 'hands', title: '用手搬', t: '醫療箱只能<b>用手搬</b>。走到旁邊按 <kbd>E</kbd>。', gate: { e: ['take'] },
    setup(st) { clearHolds(st); const c = C(st, 'medkit'); c.st = 'ground'; put(c, 500, 520); put(P(st, 0), 430, 500); put(P(st, 1), 430, 440); show(st, { cargo: ['medkit'] }); },
    target: st => { const c = C(st, 'medkit'); return { x: c.x, y: c.y, r: 22, kind: 'cargo', id: 'medkit', label: c.name }; },
    done: st => C(st, 'medkit').st === 'held' && P(st, 0).hold && P(st, 0).hold.id === 'medkit',
    use: 'e' },
  { id: 'duo', title: '兩人抬', t: '受傷機長要<b>兩個人抬</b>。按 <kbd>E</kbd> 抬一頭，另一人按 <kbd>Enter</kbd>（一個人玩時，幫手會自動抬另一頭）。', gate: { e: ['duo', 'drop', 'release'] },
    setup(st) { clearHolds(st); const c = C(st, 'pilot'); c.st = 'ground'; put(c, 620, 450); put(P(st, 0), 560, 450); put(P(st, 1), 680, 450); show(st, { cargo: ['pilot'] }); st.tut.needP2 = 'duo'; },
    target: st => { const c = C(st, 'pilot'); return { x: c.x, y: c.y, r: 28, kind: 'cargo', id: 'pilot', label: c.name }; },
    done: st => C(st, 'pilot').st === 'duo' && C(st, 'pilot').holders.length >= 2,
    use: 'e',
    auto(st, p2) {
      const c = C(st, 'pilot');
      if (c.holders.indexOf(1) >= 0) return { mx: 0, my: 0, b: 0 };
      const side = c.holders.indexOf(0) >= 0 ? [c.x + 36, c.y] : [c.x + 36, c.y];
      const inp = walkInp(p2, side[0], side[1], 16);
      const ctx = CG.contexts(st, 1);
      if (ctx.e && ctx.e.k === 'duo') inp.b = E;
      return inp;
    } },
  { id: 'cart1', title: '一個人推車', t: '到推車旁按 <kbd>E</kbd>，再推到前方發光處。車頭會跟著你推的方向轉。', gate: { e: ['push', 'release'] },
    setup(st) { clearHolds(st); parkCart(st, 760, 450); put(P(st, 0), 720, 450); put(P(st, 1), 720, 500); show(st, { cart: true, mark: { x: 980, y: 450, label: '推到這裡' } }); },
    target: st => st.cart.pushers.length ? st.tut.show.mark : { x: st.cart.x, y: st.cart.y, r: 28, kind: 'cart', label: '推車' },
    done: st => st.cart.pushers.indexOf(0) >= 0 && near(st.cart, 980, 450, 40),
    use: 'e' },
  { id: 'cart2', title: '兩人推車', t: '兩個人一起推會<b>比較快</b>。幫手會來推另一邊（或按 <kbd>Enter</kbd>）。一起推到前面。', gate: { e: ['push', 'release'] },
    setup(st) {
      clearHolds(st); parkCart(st, 980, 450); st.cart.pushers = [0]; P(st, 0).hold = { k: 'cart' };
      put(P(st, 0), 944, 450); put(P(st, 1), 944, 500); show(st, { cart: true, mark: { x: 1140, y: 450, label: '一起推' } }); st.tut.needP2 = 'cart'; st.tut.cartT0 = st.t; st.tut.cartX0 = st.cart.x;
    },
    target: st => st.tut.show.mark,
    done: st => st.cart.pushers.length >= 2 && near(st.cart, 1140, 450, 42),
    use: 'e',
    auto(st, p2) {
      if (st.cart.pushers.indexOf(1) >= 0) {
        const m = st.tut.show.mark; return walkInp(p2, m.x, m.y, 20);
      }
      const hx = st.cart.hx, hy = st.cart.hy;
      const x = st.cart.x - hx * 36 - hy * 16, y = st.cart.y - hy * 36 + hx * 16;
      const inp = walkInp(p2, x, y, 18);
      const ctx = CG.contexts(st, 1);
      if (ctx.e && ctx.e.k === 'push') inp.b = E;
      return inp;
    } },
  { id: 'tow', title: '繩子拖著走', t: '走到 <b>燃料桶</b> 旁按 <kbd>Q</kbd>，拖到前方。手是空的。', gate: { q: ['tow', 'untie'] },
    setup(st) { clearHolds(st); const c = C(st, 'fuel'); c.st = 'ground'; put(c, 900, 520); put(P(st, 0), 850, 520); put(P(st, 1), 850, 450); show(st, { cargo: ['fuel'], mark: { x: 1040, y: 520, label: '拖到這裡' } }); },
    target: st => st.ropes.some(r => r.mode === 'tow') ? st.tut.show.mark : { x: C(st, 'fuel').x, y: C(st, 'fuel').y, r: 22, kind: 'cargo', id: 'fuel', label: '燃料桶' },
    done: st => st.ropes.some(r => r.mode === 'tow' && r.id === 'fuel') && near(C(st, 'fuel'), 1040, 520, 44),
    use: 'q' },
  { id: 'lash', title: '綁上推車', t: '先按 <kbd>E</kbd> 把貨放上推車，再按 <kbd>Q</kbd> 用繩子<b>綁好</b>，樹根就震不掉。', gate: { e: ['take', 'toCart', 'push', 'release'], q: ['lash', 'untie'] },
    setup(st) {
      clearHolds(st); parkCart(st, 1080, 450);
      const c = C(st, 'medkit'); c.st = 'ground'; put(c, 1040, 500);
      put(P(st, 0), 1040, 450); put(P(st, 1), 1040, 400); show(st, { cargo: ['medkit'], cart: true });
    },
    target: st => {
      if (!st.cart.load.length) { const c = C(st, 'medkit'); return { x: c.st === 'held' ? st.cart.x : c.x, y: c.st === 'held' ? st.cart.y : c.y, r: 24, kind: c.st === 'held' ? 'cart' : 'cargo', id: 'medkit', label: c.st === 'held' ? '放上推車' : c.name }; }
      return { x: st.cart.x, y: st.cart.y, r: 28, kind: 'cart', label: '綁好' };
    },
    done: st => !!st.cart.lashed && st.cart.load.indexOf('medkit') >= 0,
    use: 'auto' },
  { id: 'cover', title: '蓋防水布', t: '在推車旁按 <kbd>F</kbd>，把防水布蓋上去。', gate: { f: ['coverCart'] },
    setup(st) {
      clearHolds(st); parkCart(st, 1080, 450);
      const c = C(st, 'medkit'); c.st = 'cart'; st.cart.load = ['medkit']; st.cart.covered = false;
      put(P(st, 0), 1080, 500); put(P(st, 1), 1080, 400); show(st, { cargo: ['medkit'], cart: true });
    },
    target: st => ({ x: st.cart.x, y: st.cart.y, r: 28, kind: 'cart', label: '蓋上防水布' }),
    done: st => !!st.cart.covered,
    use: 'f' },
  { id: 'rain', title: '下雨會濕', t: '醫療箱<b>怕雨</b>。拿著它走進雨裡，看看會受傷。', gate: { e: ['take', 'drop'] },
    setup(st) {
      clearHolds(st); const c = C(st, 'medkit'); c.st = 'ground'; c.hp = 100; c.wet = 0; put(c, 1140, 450);
      put(P(st, 0), 1100, 450); put(P(st, 1), 1100, 500); show(st, { cargo: ['medkit'], mark: { x: 1280, y: 450, label: '雨裡' } }); st.tut.rainHp = 100;
    },
    target: st => {
      const c = C(st, 'medkit');
      if (c.st !== 'held') return { x: c.x, y: c.y, r: 22, kind: 'cargo', id: 'medkit', label: c.name };
      return st.tut.show.mark;
    },
    done: st => { const c = C(st, 'medkit'); return c.st === 'held' && CG.inAny(st.map.rain, c.x, c.y) && (c.hp < 99.5 || c.wet > 0); },
    use: 'e' },
  { id: 'wrap', title: '包起來揹著', t: '按 <kbd>F</kbd> 用防水布把醫療箱<b>包起來揹在背上</b>，就不怕雨了。', gate: { f: ['wrap'] },
    setup(st) {
      clearHolds(st); const c = C(st, 'medkit'), p = P(st, 0);
      c.st = 'held'; c.holders = [0]; p.hold = { k: 'cargo', id: 'medkit' }; c.hp = Math.min(c.hp, 96);
      put(p, 1280, 450); put(P(st, 1), 1280, 500); show(st, { cargo: ['medkit'] });
    },
    target: st => { const p = P(st, 0); return { x: p.x, y: p.y, r: 26, kind: 'player', id: 0, label: '包起來' }; },
    done: st => P(st, 0).back === 'medkit',
    use: 'f' },
  { id: 'stretcher', title: '做擔架', t: '撿起一根<b>木棍</b>，靠近另一根和布。出現淡淡的擔架時按 <kbd>E</kbd>。', gate: { e: ['pick', 'drop', 'stretcher'], ghost: true },
    setup(st) {
      clearHolds(st); st.items = [];
      item(st, 'stick', 1440, 420); item(st, 'stick', 1500, 420); item(st, 'cloth', 1470, 470);
      put(P(st, 0), 1400, 450); put(P(st, 1), 1400, 500); show(st, { items: true, cargo: [] });
    },
    target: st => {
      const g = CG.contexts(st, 0).ghost; if (g) return { x: g.x, y: g.y, r: 36, kind: 'ghost', label: '擔架預覽' };
      const sticks = st.items.filter(i => i.kind === 'stick' && i.st === 'ground');
      const it = sticks[0] || st.items.find(i => i.kind === 'cloth' && i.st === 'ground');
      return it ? { x: it.x, y: it.y, r: 20, kind: 'item', id: it.id, label: it.kind === 'cloth' ? '布' : '木棍' } : { x: 1470, y: 440, r: 30, label: '材料' };
    },
    done: st => !!st.stretcher,
    use: 'e' },
  { id: 'torch', title: '做火把', t: '拿木棍靠近<b>布</b>和<b>燃料桶</b>，按 <kbd>E</kbd> 做成火把。', gate: { e: ['pick', 'drop', 'torch'], ghost: true },
    setup(st) {
      clearHolds(st); st.items = [];
      item(st, 'stick', 1460, 520); item(st, 'cloth', 1500, 520);
      const c = C(st, 'fuel'); c.st = 'ground'; put(c, 1480, 560);
      put(P(st, 0), 1420, 530); put(P(st, 1), 1420, 480); show(st, { items: true, cargo: ['fuel'] });
    },
    target: st => {
      const g = CG.contexts(st, 0).ghost; if (g) return { x: g.x, y: g.y, r: 28, kind: 'ghost', label: '火把預覽' };
      const it = st.items.find(i => i.kind === 'stick' && i.st === 'ground') || st.items.find(i => i.kind === 'cloth' && i.st === 'ground');
      return it ? { x: it.x, y: it.y, r: 20, kind: 'item', id: it.id, label: it.kind === 'cloth' ? '布' : '木棍' } : { x: 1480, y: 540, r: 24, label: '燃料桶' };
    },
    done: st => st.items.some(i => i.kind === 'torch'),
    use: 'e' },
  { id: 'spear', title: '磨尖木棍', t: '拿木棍走到<b>石頭</b>旁，<b>按住 E</b> 磨尖。', gate: { e: ['pick', 'drop', 'spear'], ghost: true },
    setup(st) {
      clearHolds(st); st.items = [];
      item(st, 'stick', 1520, 400); item(st, 'whet', 1560, 400);
      put(P(st, 0), 1480, 400); put(P(st, 1), 1480, 460); show(st, { items: true }); st.tut.holdE = true;
    },
    target: st => {
      const w = st.items.find(i => i.kind === 'whet');
      const s = st.items.find(i => i.kind === 'stick' && i.st !== 'used');
      if (P(st, 0).hold && w) return { x: w.x, y: w.y, r: 22, kind: 'item', id: w.id, label: '磨刀石' };
      return s ? { x: s.x, y: s.y, r: 20, kind: 'item', id: s.id, label: '木棍' } : { x: 1560, y: 400, r: 22, label: '磨刀石' };
    },
    done: st => st.items.some(i => i.kind === 'spear'),
    use: 'e-hold' },
  { id: 'gun', title: '開槍', t: '撿起槍，對準山豬按 <kbd>Space</kbd> 開一槍。槍聲會<b>引來更多動物</b>。', gate: { e: ['pick', 'drop'], sp: ['shoot'] },
    setup(st) {
      clearHolds(st); st.items = []; st.mons = [];
      const g = item(st, 'gun', 1520, 500, { ammo: 1 });
      st.mons.push({ id: 'm1', x: 1600, y: 500, vx: 0, vy: 0, r: 18, mode: 'sleep', tgt: -1, scared: 0, cd: 0, stun: 0 });
      const p = P(st, 0); put(p, 1500, 500); p.fx = 1; p.fy = 0; put(P(st, 1), 1500, 440);
      show(st, { items: true, mons: true }); st.tut.ammo0 = 1;
    },
    target: st => {
      const g = st.items.find(i => i.kind === 'gun');
      if (!(P(st, 0).hold && P(st, 0).hold.id === (g && g.id))) return { x: g.x, y: g.y, r: 20, kind: 'item', id: g.id, label: '槍' };
      const m = st.mons[0]; return { x: m.x, y: m.y, r: 26, kind: 'mon', label: '山豬' };
    },
    done: st => { const g = st.items.find(i => i.kind === 'gun'); return !g || g.ammo < 1 || st.mons.some(m => m.mode === 'chase'); },
    use: 'sp' },
  { id: 'radio', title: '對講機', t: '按 <kbd>Space</kbd> 用對講機呼叫隊友，對方會看到你的位置。', gate: { sp: ['radio'] },
    setup(st) { clearHolds(st); st.mons = []; st.items = []; put(P(st, 0), 1500, 450); put(P(st, 1), 1620, 450); P(st, 0).batt = 100; show(st, {}); st.tut.pings0 = st.players[0].st.pings; },
    target: st => { const p = P(st, 1); return { x: p.x, y: p.y, r: 24, kind: 'player', id: 1, label: p.name }; },
    done: st => P(st, 0).st.pings > (st.tut.pings0 || 0) || st.pings.length > 0,
    use: 'sp' },
  { id: 'belay', title: '垂降', t: '把推車推到斷崖邊，按 <kbd>Q</kbd> 開始垂降。<b>點按 Q</b> 慢慢放，一直按著會越放越快。', gate: { e: ['push', 'release'], q: ['belay', 'untie'] },
    setup(st) {
      clearHolds(st); parkCart(st, 1640, 450); C(st, 'fuel').st = 'cart'; st.cart.load = ['fuel'];
      put(P(st, 0), 1600, 450); put(P(st, 1), 1600, 500); show(st, { cart: true, cargo: ['fuel'] });
    },
    target: st => {
      const r = st.ropes.find(r => r.mode === 'belay');
      if (r) return { x: st.map.ledgeX + 40, y: r.y, r: 30, kind: 'belay', label: '點按放繩' };
      return { x: st.cart.x, y: st.cart.y, r: 28, kind: 'cart', label: '垂降' };
    },
    done: st => st.cart.x > st.map.ledgeX + 20 && !st.cart.belay && !st.ropes.some(r => r.mode === 'belay'),
    use: 'q-belay' },
  { id: 'tether', title: '安全繩', t: '在橋邊靠近隊友按 <kbd>Q</kbd> 綁上安全繩，再過橋。掉下去會被拉住。', gate: { q: ['tether', 'untie'] },
    setup(st) {
      clearHolds(st);
      const ch = st.map.chasm;
      put(P(st, 0), ch[0] - 40, 480); put(P(st, 1), ch[0] - 40, 510);
      show(st, { mark: { x: ch[0] + ch[2] + 50, y: 480, label: '橋對面' } }); st.tut.needP2 = 'tether'; st.tut.slipped = false;
    },
    target: st => {
      if (!st.ropes.some(r => r.mode === 'tether')) { const p = P(st, 1); return { x: p.x, y: p.y, r: 24, kind: 'player', id: 1, label: '綁安全繩' }; }
      return st.tut.show.mark;
    },
    done: st => P(st, 0).st.saves > 0 || (st.ropes.some(r => r.mode === 'tether') && P(st, 0).x > st.map.chasm[0] + st.map.chasm[2] - 10),
    use: 'q',
    auto(st, p2) {
      const ch = st.map.chasm;
      // stay on the west end of the plank as the anchor
      const inp = walkInp(p2, ch[0] - 20, 510, 12);
      return inp;
    } },
  { id: 'deliver', title: '送到救援點', t: '把貨送到海邊的 <b>SOS 救援點</b>。', gate: { e: ['push', 'release', 'take', 'toCart', 'drop'] },
    setup(st) {
      clearHolds(st); const B = st.map.B;
      parkCart(st, B[0] - 80, 450); C(st, 'medkit').st = 'cart'; C(st, 'fuel').st = 'cart'; st.cart.load = ['medkit', 'fuel'];
      C(st, 'radio').st = 'bag'; C(st, 'radio').holders = [0]; C(st, 'map').st = 'bag'; C(st, 'map').holders = [0]; P(st, 0).bag = ['radio', 'map'];
      const pil = C(st, 'pilot'); pil.st = 'cart'; st.cart.load.push('pilot');
      put(P(st, 0), B[0] - 120, 450); put(P(st, 1), B[0] - 120, 500);
      show(st, { cart: true, cargo: ['medkit', 'fuel', 'radio', 'map', 'pilot'], mark: { x: B[0] + B[2] / 2, y: B[1] + B[3] / 2, label: 'SOS 救援點' } });
    },
    target: st => st.tut.show.mark,
    done: st => st.phase === 'end' || CG.inB(P(st, 0).x, P(st, 0).y) || CG.inB(st.cart.x, st.cart.y),
    use: 'e' },
  { id: 'settlement', title: '結算', t: '這是交貨結算：貨況、時間、金幣和獎項都會列在這裡。', gate: {},
    setup(st) {
      if (st.phase !== 'end') {
        const B = st.map.B;
        st.cargo.forEach(c => { if (c.st !== 'lost') { c.x = B[0] + 80; c.y = B[1] + 80; if (c.st === 'ground' || c.st === 'held' || c.st === 'duo') c.st = 'ground'; } });
        put(st.cart, B[0] + 80, B[1] + 160);
        if (typeof CG.endNow === 'function') CG.endNow(st);
      }
      show(st, {});
    },
    target: () => null,
    done: st => st.phase === 'end' && !!st.result,
    last: true }
];

function cur(st) { return st.tut ? STEPS[st.tut.i] : null; }
function enter(st, i) {
  st.tut.i = i; st.tut.n = STEPS.length; st.tut.gate = STEPS[i] && STEPS[i].gate || {};
  st.tut.needP2 = null; st.tut.holdE = false; st.tut.entered = st.t;
  const s = STEPS[i]; if (s && s.setup) s.setup(st);
  if (s) { st.tut.id = s.id; st.tut.history = st.tut.history || []; if (st.tut.history[st.tut.history.length - 1] !== s.id) st.tut.history.push(s.id); }
}
function begin(st, o) {
  o = o || {};
  st.tut = { i: 0, n: STEPS.length, autoP2: o.autoP2 !== false, p2Until: 0, show: {}, gate: {}, id: STEPS[0].id, history: [] };
  enter(st, 0);
  return st;
}
function target(st) { const s = cur(st); return s && s.target ? s.target(st) : null; }
function advance(st) {
  const s = cur(st); if (!s) return false;
  if (st.tut.i >= STEPS.length - 1) return false;
  enter(st, st.tut.i + 1);
  return true;
}
function after(st) {
  if (!st.tut || st.phase === 'end' && cur(st) && cur(st).id === 'settlement' && st.result) {
    if (st.tut && cur(st) && cur(st).id !== 'settlement' && st.phase === 'end') { enter(st, STEPS.length - 1); return 'settlement'; }
    return st.tut && cur(st) && cur(st).id === 'settlement' ? 'settlement' : null;
  }
  const s = cur(st); if (!s) return null;
  // 過橋示範：綁好安全繩走到橋中再滑一次，讓人看到被拉住
  if (s.id === 'tether' && !st.tut.slipped) {
    const p = P(st, 0), ch = st.map.chasm;
    if (st.ropes.some(r => r.mode === 'tether') && p.x > ch[0] + 40 && p.x < ch[0] + ch[2] - 40 && CG.onPlank(p.x, p.y)) {
      p.y = st.map.plank[0] - 18; p.vy = -40; st.tut.slipped = true;
    }
  }
  if (s.id === 'deliver' && st.phase === 'play' && (CG.inB(P(st, 0).x, P(st, 0).y) || CG.inB(st.cart.x, st.cart.y))) {
    const B = st.map.B;
    st.cargo.forEach(c => { if (c.st !== 'lost') { if (c.st === 'bag' || c.st === 'back' || c.st === 'cart' || c.st === 'held' || c.st === 'duo' || c.st === 'ground') { c.x = B[0] + 80; c.y = B[1] + 100; } } });
    CG.endNow(st); enter(st, STEPS.length - 1); return 'settlement';
  }
  if (s.done(st)) {
    if (s.last) return 'settlement';
    advance(st); return cur(st) && cur(st).id;
  }
  return null;
}
function p2Busy(st) { return st.t < (st.tut.p2Until || 0); }
function noteP2() { /* app sets tut.p2Until when P2 keys are used */ }
function steer(st) {
  if (!st.tut || !st.tut.autoP2 || p2Busy(st) || st.phase === 'end') return;
  const s = cur(st), p2 = P(st, 1); if (!s || !p2 || !p2.active) return;
  let inp = { mx: 0, my: 0, b: 0 };
  if (s.auto) inp = s.auto(st, p2) || inp;
  else {
    // 跟著玩家走，不要擋住
    const p1 = P(st, 0); inp = walkInp(p2, p1.x - 30, p1.y + 40, 28);
  }
  CG.setInput(st, 1, inp);
}
// 測試用：依目前步驟幫玩家 1 按該按的鍵
function tap(st, inp, hold) {
  if (!inp.b) { st.tut.heldBtn = false; return inp; }
  if (hold) return inp;
  if (st.tut.heldBtn) { inp.b = 0; st.tut.heldBtn = false; } else st.tut.heldBtn = true;
  return inp;
}
function actP1(st) {
  const s = cur(st), p = P(st, 0); if (!s || !p || st.phase === 'end') return { mx: 0, my: 0, b: 0 };
  const ctx = CG.contexts(st, 0), tg = s.target(st) || { x: p.x, y: p.y };
  const use = s.use;
  const out = (inp, hold) => tap(st, inp, hold);
  // 垂降：先推到崖邊按 Q，然後點放
  if (use === 'q-belay') {
    const r = st.ropes.find(x => x.mode === 'belay');
    if (r) return out({ mx: 0, my: 0, b: (r.v < 22 ? Q : 0) }, false);
    if (ctx.q && ctx.q.k === 'belay') return out({ mx: 0, my: 0, b: Q });
    if (!(p.hold && p.hold.k === 'cart') && ctx.e && ctx.e.k === 'push') return out({ mx: 0, my: 0, b: E });
    const dest = { x: st.map.ledgeX - 30, y: st.cart.y };
    return walkInp(p.hold && p.hold.k === 'cart' ? st.cart : p, dest.x, dest.y, 16);
  }
  if (use === 'e-hold') {
    if (ctx.e && (ctx.e.k === 'spear' || ctx.e.holdK === 'spear')) return out({ mx: 0, my: 0, b: E }, true);
    if (ctx.e && ctx.e.k === 'pick') return out({ mx: 0, my: 0, b: E });
    return walkInp(p, tg.x, tg.y, 14);
  }
  if (use === 'auto' || !use) {
    // lash：先拿、放上車、再綁
    if (ctx.e && (ctx.e.k === 'take' || ctx.e.k === 'toCart' || ctx.e.k === 'push' || ctx.e.k === 'bag' || ctx.e.k === 'duo' || ctx.e.k === 'pick' || ctx.e.k === 'stretcher' || ctx.e.k === 'torch')) return out({ mx: 0, my: 0, b: E });
    if (ctx.q && ctx.q.k === 'lash') return out({ mx: 0, my: 0, b: Q });
    if (ctx.f && (ctx.f.k === 'coverCart' || ctx.f.k === 'wrap')) return out({ mx: 0, my: 0, b: F });
    return walkInp(p, tg.x, tg.y, 16);
  }
  const pressE = ['take', 'bag', 'duo', 'pick', 'push', 'toCart', 'stretcher', 'torch', 'spear', 'ok'];
  if (ctx.e && pressE.includes(ctx.e.k) && (use === 'e' || use === 'auto' || !use)) return out({ mx: 0, my: 0, b: E });
  if (s.id === 'drop' && ctx.e && (ctx.e.k === 'drop' || ctx.e.k === 'release')) return out({ mx: 0, my: 0, b: E });
  if (use === 'q' && ctx.q && ctx.q.k !== 'untie') return out({ mx: 0, my: 0, b: Q });
  if (use === 'f' && ctx.f) return out({ mx: 0, my: 0, b: F });
  if (use === 'sp' && ctx.sp) return out({ mx: 0, my: 0, b: SP });
  return walkInp(p.hold && p.hold.k === 'cart' ? st.cart : p, tg.x, tg.y, 14);
}
function run(CG_, opts, maxT) {
  const engine = CG_ || CG;
  const st = engine.newGame(Object.assign({ tutorial: true, local: true, skipOpening: true, seed: 11, T: { monSpeed: 0 } }, opts || {}));
  begin(st, { autoP2: true });
  const log = []; let prev = st.tut.id;
  const limit = (maxT || 180) * 60;
  for (let i = 0; i < limit; i++) {
    const inp = actP1(st);
    engine.setInput(st, 0, inp);
    steer(st);
    engine.step(st, 1 / 60);
    const ev = after(st);
    if (ev && ev !== prev) { log.push(prev + '→' + ev + ' @' + st.t.toFixed(1)); prev = st.tut.id; }
    if (st.tut.id === 'settlement' && st.phase === 'end' && st.result) break;
  }
  engine.setInput(st, 0, { mx: 0, my: 0, b: 0 });
  if (st.players[1]) engine.setInput(st, 1, { mx: 0, my: 0, b: 0 });
  return { st, log, step: st.tut && st.tut.id, i: st.tut && st.tut.i, n: STEPS.length, done: !!(st.result && st.tut && st.tut.id === 'settlement') };
}

return { STEPS, begin, enter, cur, target, after, advance, steer, actP1, run, vis, show, E, Q, F, SP };
});
