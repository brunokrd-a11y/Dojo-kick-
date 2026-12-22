// Dados: conversão, limpeza e importação. Corre com: node --test tests/*.test.js
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path');
const raiz = path.join(__dirname, '..'), html = fs.readFileSync(path.join(raiz, 'index.html'), 'utf8');
const bloco = html.match(/\/\* DADOS:INICIO[\s\S]*?DADOS:FIM \*\//)[0], def = html.match(/^const DEF=.*$/m)[0];
const D = new Function(def + bloco + ';return {DEF,ESQ,MIGS,convertData,cleanData,checkImport}')();
const bons = () => ({ ...D.DEF(), sessions: [{ id: 's', date: '2026-12-01', minutes: 20, title: 'A' }], classes: [{ id: 'c', date: '2026-12-02' }] });

test('registos do esquema atual passam sem alterações', () => { const o = bons(); assert.equal(D.convertData(o), o); assert.deepEqual(D.cleanData(o, D.DEF()), { data: o, dropped: 0 }); });
test('cópias das primeiras versões recebem os campos novos', () => {
  const r = D.checkImport({ v: 1, profile: { belt: 'verde' }, sessions: [], classes: [] }, D.DEF());
  assert.equal(r.profile.belt, 'verde'); assert.equal(r.profile.goal, 4); assert.deepEqual(r.posture, []);
});
test('campos desconhecidos são conservados', () => { const o = { ...bons(), futuro: 1 }; o.profile.mig09 = true; const r = D.checkImport(o, D.DEF()); assert.equal(r.futuro, 1); assert.equal(r.profile.mig09, true); });
test('converte esquema a esquema sem mexer no original', () => {
  const o = bons(), antes = structuredClone(o), m = { 1: (d) => { d.a = 1; return d; }, 2: (d) => ({ ...d, a: d.a + 1 }) };
  const r = D.convertData(o, 3, m); assert.equal(r.v, 3); assert.equal(r.a, 2); assert.equal(r.sessions.length, 1); assert.deepEqual(o, antes);
  assert.throws(() => D.convertData(bons(), 3, { 1: (d) => d }), /esquema 2/);
});
test('existe uma conversão para cada esquema anterior ao atual', () => { for (let n = 1; n < D.ESQ; n++) assert.equal(typeof D.MIGS[n], 'function'); assert.equal(D.DEF().v, D.ESQ); });
test('recusa o que não é da app e reconhece versões mais recentes', () => {
  for (const o of [null, [], 'x', {}, { v: '1' }, { v: 0 }]) assert.throws(() => D.convertData(o), /DOJO Kick/);
  assert.throws(() => D.convertData({ v: D.ESQ + 1 }), (e) => e.newer === true);
});
test('importar recusa cópias com registos ilegíveis; carregar tira só esses', () => {
  const o = bons(); o.sessions.push(null, { date: 'ontem', minutes: 5 }); o.skills = [];
  assert.throws(() => D.checkImport(o, D.DEF()), /3 registos ilegíveis/);
  const r = D.cleanData(o, D.DEF()); assert.equal(r.dropped, 3); assert.equal(r.data.sessions.length, 1); assert.deepEqual(r.data.skills, {});
  assert.throws(() => D.checkImport({ v: 1 }, D.DEF()), /incompatível/);
});
test('a versão é a mesma na app, no uso sem rede e no registo de alterações', () => {
  const v = html.match(/APPV='([\d.]+)'/)[1];
  assert.ok(fs.readFileSync(path.join(raiz, 'sw.js'), 'utf8').includes(`'dojo-kick-v${v}'`));
  assert.match(fs.readFileSync(path.join(raiz, 'CHANGELOG.md'), 'utf8'), new RegExp('^## ' + v.replace('.', '\\.'), 'm'));
});
