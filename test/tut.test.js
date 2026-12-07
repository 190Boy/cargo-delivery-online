// node test/tut.test.js — 新手教學每一步都跑得完（無瀏覽器）
const CG = require('../docs/sim.js'), Tut = require('../docs/tut.js');
let pass = 0, fail = 0;
function ok(c, m) { if (c) pass++; else { fail++; console.log('✗ ' + m); } }

const ids = Tut.STEPS.map(s => s.id);
const need = ['move', 'pick', 'drop', 'bag', 'hands', 'duo', 'cart1', 'cart2', 'tow', 'lash', 'cover', 'rain', 'wrap', 'stretcher', 'torch', 'spear', 'gun', 'radio', 'belay', 'tether', 'deliver', 'settlement'];
need.forEach(id => ok(ids.indexOf(id) >= 0, '教學缺少步驟 ' + id));
ok(Tut.STEPS.length === need.length && need.every((id, i) => ids[i] === id), '步驟順序應該正好是設計的清單：' + ids.join(','));

const r = Tut.run(CG, {}, 180);
console.log('教學腳本：' + (r.done ? '跑完' : '沒跑完') + '，最後 ' + r.step + '，' + r.st.t.toFixed(1) + ' 秒');
console.log('  ' + r.log.join(' | '));
ok(r.done, '教學應該跑完每一關 ' + r.step + ' t=' + r.st.t.toFixed(1));
ok(r.st.phase === 'end' && r.st.result, '最後應該進結算');
ok(r.i === Tut.STEPS.length - 1, '應該停在最後一關 i=' + r.i);

console.log('\n教學測試：' + pass + ' 通過，' + fail + ' 失敗');
process.exit(fail ? 1 : 0);
