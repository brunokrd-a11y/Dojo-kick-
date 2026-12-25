// Percursos no Chromium em formato telemóvel. Precisa do Playwright: NODE_PATH=$(npm root -g) node tests/navegador.js [hoje.png] [corrida.png] [registo.png]
const { chromium } = require('playwright'), assert = require('node:assert/strict'), fs = require('fs'), path = require('path'), http = require('http');
const raiz = path.join(__dirname, '..'), KEY = 'dojo.kick.v1', tipos = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const bons = (n = 1) => ({ v: 1, profile: { belt: 'laranja', beltDate: '2026-01-10', mig09: true }, sessions: Array.from({ length: n }, (_, i) => ({ id: 's' + i, date: '2026-12-01', minutes: 20, title: 'Treino ' + i })), classes: [{ id: 'c', date: '2026-12-02' }] });
let passos = 0; const passo = (t) => { passos++; console.log('ok ' + passos + ' - ' + t); };
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(raiz, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(raiz + path.sep) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', tipos[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const url = 'http://127.0.0.1:' + srv.address().port + '/', b = await chromium.launch(), erros = [];
  const abrir = async (guardado = {}) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(); p.on('pageerror', (e) => erros.push(e.message));
    await p.route('**/semear', (r) => r.fulfill({ contentType: 'text/html', body: '' })); await p.goto(url + 'semear');
    await p.evaluate((g) => { for (const k in g) localStorage.setItem(k, g[k]); }, guardado); await p.goto(url); return p;
  };
  const ler = (p, k = KEY) => p.evaluate((k) => localStorage.getItem(k), k), dlg = (p) => p.textContent('#dlg');

  let p = await abrir({ [KEY]: JSON.stringify(bons(2)) });
  assert.equal(await p.evaluate(() => S.sessions.length), 2); assert.equal((await dlg(p)).trim(), '');
  for (const t of await p.locator('nav button').all()) { await t.click(); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
  passo('abre registos da v1.6 e todos os separadores');
  assert.equal(JSON.parse(await ler(p, KEY + '.auto')).length, 1); passo('faz a cópia automática do dia');
  if (process.argv[2]) await p.screenshot({ path: process.argv[2] });

  await p.evaluate(() => addSession({ minutes: 15, title: '<img src=x onerror=erro()>' })); await p.evaluate(() => { save(); ui.tab = 'registo'; render(); });
  assert.equal(JSON.parse(await ler(p)).sessions.length, 3); assert.equal(await p.locator('img[src=x]').count(), 0); passo('regista um treino e mostra o texto sem o executar');

  const importar = async (o, ok) => { const r = p.evaluate((o) => importData(o).then((v) => v, (e) => e.message), o); if (ok) await p.click('[data-dlg=ok]'); return r; };
  const antes = await ler(p);
  assert.match(await importar({ ...bons(), sessions: [null] }), /ilegível/); assert.match(await importar({ v: 2 }), /mais recente/); assert.equal(await ler(p), antes); passo('recusa cópias inválidas sem mudar nada');
  assert.equal(await importar(bons(5), true), true); assert.equal(JSON.parse(await ler(p)).sessions.length, 5); passo('importa uma cópia válida depois de confirmar');

  const est = '{estragado';
  p = await abrir({ [KEY]: est, [KEY + '.auto']: JSON.stringify([{ date: '2026-12-20', data: JSON.stringify(bons(4)) }]) });
  assert.equal(await p.evaluate(() => S.sessions.length), 4); assert.equal(await ler(p, KEY + '.broken'), est); assert.match(await dlg(p), /recuperados/); passo('registos danificados: repõe a cópia automática e guarda o original');
  p = await abrir({ [KEY]: est }); assert.equal(await ler(p, KEY + '.broken'), est); assert.match(await dlg(p), /danificados/); passo('sem cópia automática: avisa e guarda o original');
  const mau = JSON.stringify({ ...bons(2), sessions: [null, ...bons(2).sessions] });
  p = await abrir({ [KEY]: mau }); assert.equal(await p.evaluate(() => S.sessions.length), 2); assert.equal(await ler(p, KEY + '.broken'), mau); assert.match(await dlg(p), /Um registo/); passo('um registo ilegível não impede a app de abrir');
  const novo = JSON.stringify({ ...bons(3), v: 2 });
  p = await abrir({ [KEY]: novo }); assert.match(await dlg(p), /mais recente/); await p.click('[data-dlg=ok]'); await p.evaluate(() => { S.sessions.push({ id: 'x', date: today(), minutes: 9 }); save(); }); assert.equal(await ler(p), novo); passo('registos de uma versão mais recente nunca são gravados por cima');

  p = await abrir({ [KEY]: JSON.stringify(bons(1)) }); const val = (i) => p.inputValue('#' + i), sess = async () => JSON.parse(await ler(p)).sessions, nivel = await p.evaluate(() => S.profile.level + '/' + S.profile.easy);
  await p.click('[data-act=runNew]'); await p.click('[data-act=runSave]'); assert.match(await dlg(p), /dois destes três/); await p.click('[data-dlg=ok]');
  await p.fill('#ru_km', '5,2'); await p.fill('#ru_m', '28'); await p.fill('#ru_s', '30'); assert.equal(await val('ru_pm') + ':' + await val('ru_ps'), '5:29');
  if (process.argv[3]) await p.screenshot({ path: process.argv[3] });
  await p.fill('#ru_note', '<img src=x>'); await p.click('[data-act=ck][data-k=rpe][data-v="3"]'); await p.click('[data-act=runSave]');
  let c = (await sess())[1]; assert.deepEqual(c.run, { km: 5.2, secs: 1710 }); assert.equal(c.minutes, 29); assert.equal(c.cat, 'cond'); assert.equal(c.load, 87); assert.equal(await p.evaluate(() => S.profile.level + '/' + S.profile.easy), nivel); passo('regista uma corrida e calcula o pace, sem mexer no nível');
  await p.click('[data-act=runNew]'); await p.fill('#ru_date', '2026-12-10'); await p.fill('#ru_pm', '6'); await p.fill('#ru_km', '12'); assert.equal([await val('ru_h'), await val('ru_m'), await val('ru_s')].join(':'), '1:12:00');
  await p.fill('#ru_km', ''); assert.equal(await val('ru_m'), ''); await p.fill('#ru_h', '1'); assert.equal(await val('ru_km'), '10'); await p.click('[data-act=runSave]');
  c = (await sess())[2]; assert.deepEqual([c.date, c.run], ['2026-12-10', { km: 10, secs: 3600 }]); passo('calcula o tempo ou a distância a partir do pace');
  await p.evaluate(() => { ui.tab = 'registo'; render(); }); assert.match(await p.textContent('#runs'), /15,2 km/); assert.match(await p.textContent('#app'), /5,2 km · 28:30 · 5:29 min\/km/); assert.equal(await p.locator('img[src=x]').count(), 0); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  if (process.argv[4]) await p.screenshot({ path: process.argv[4] });
  await p.locator('[data-act=runEdit]').first().click(); assert.equal(await val('ru_km'), '5,2'); await p.fill('#ru_km', '50'); await p.click('[data-act=runSave]'); assert.match(await dlg(p), /não parece certo/); await p.click('[data-dlg=ok]');
  await p.fill('#ru_km', '6'); await p.click('[data-act=runSave]'); c = await sess(); assert.equal(c.length, 3); assert.deepEqual(c[1].run, { km: 6, secs: 1710 }); assert.equal(c[1].note, '<img src=x>'); assert.equal(c[1].rpe, 3); passo('edita uma corrida e recusa valores impossíveis');
  await p.locator('[data-act=delSession]').first().click(); await p.click('[data-dlg=ok]'); assert.equal((await sess()).length, 2); passo('apaga uma corrida');

  const r = await p.evaluate(() => {
    const falhas = []; for (const w of KW) { const st = buildKick(w.id); if (!st || !st.length || st.some((s) => !(s.secs > 0) || !s.label)) falhas.push(w.id); }
    for (const f of ['combos', 'exame', 'mobilidade', 'forcaA', 'forcaB']) for (const m of [5, 10, 20, 30, 45, 60]) { const st = buildWorkout(m, f, 2, () => 0); if (!st.length || st.some((s) => !(s.secs > 0))) falhas.push(f + m); }
    const aulas = Array.from({ length: 20 }, (_, i) => ({ date: '2026-03-' + String(i + 1).padStart(2, '0') }));
    return { n: KW.length, falhas, max12: countableClasses(aulas), fev: addMonths('2026-01-31', 1), dias: activeDays([{ date: 'a', minutes: 4 }, { date: 'b', minutes: 5 }, { date: 'b', minutes: 9 }]).size };
  });
  assert.ok(r.n > 20); assert.deepEqual(r.falhas, []); passo('todos os ' + r.n + ' treinos do catálogo e os gerados têm passos válidos');
  assert.equal(r.max12, 12); assert.equal(r.fev, '2026-02-28'); assert.equal(r.dias, 1); passo('regras do cinto e da semana');

  p = await abrir(); const perfil = () => p.evaluate(() => ({ ...S.profile }));
  let pf = await perfil(); assert.deepEqual([pf.beltDate, pf.prevClasses], ['', 0]); assert.equal(await ler(p), null); assert.equal(await p.locator('#welcome').count(), 1); passo('colega novo: não recebe a data do cinto nem as aulas do autor, e vê as boas-vindas');
  await p.selectOption('#w_belt', 'amarelo'); await p.fill('#w_date', '2026-09-15'); await p.fill('#w_prev', '22'); await p.click('[data-act=welcomeSave]');
  pf = await perfil(); assert.deepEqual([pf.belt, pf.beltDate, pf.prevClasses, pf.welcomed], ['amarelo', '2026-09-15', 22, true]); assert.equal(JSON.parse(await ler(p)).profile.belt, 'amarelo'); assert.equal(await p.locator('#welcome').count(), 0);
  await p.click('nav button[data-v=cinto]'); assert.match(await p.textContent('#app'), /Para o cinto Laranja/); passo('boas-vindas: guarda cinto, data e aulas, e o Cinto calcula o caminho');
  await p.evaluate(() => { S.sessions.push({ id: 'f1', date: today(), minutes: 20, title: 'A' }); S.classes.push({ id: 'k1', date: today() }); save(); ui.tab = 'mais'; render(); });
  await p.fill('#fb_tx', 'falta <b>som</b>'); const fb = await p.evaluate(() => feedbackText()); assert.match(fb, /DOJO Kick 1\.9/); assert.match(fb, /falta <b>som<\/b>/); assert.match(fb, /1 treinos em 1 dias, 1 aulas/);
  await p.uncheck('#fb_st'); assert.doesNotMatch(await p.evaluate(() => feedbackText()), /semanas/); passo('opinião: texto com versão e, se a pessoa quiser, resumo de uso só com números');
  p = await abrir({ [KEY]: JSON.stringify({ v: 1, profile: { belt: 'laranja' }, sessions: [], classes: [] }) }); pf = await perfil(); assert.deepEqual([pf.beltDate, pf.prevClasses, pf.mig09], ['2026-03-21', 17, true]); assert.equal(await p.locator('#welcome').count(), 0); passo('registos antigos do autor sem a conversão da v0.9 continuam a recebê-la');

  p = await abrir({ [KEY]: JSON.stringify(bons(2)) }); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForFunction(() => navigator.serviceWorker.controller);
  srv.closeAllConnections(); await new Promise((r) => srv.close(r)); await p.reload(); assert.equal(await p.evaluate(() => S.sessions.length), 2); passo('abre sem rede com os registos');
  assert.deepEqual(erros, []); passo('nenhum erro de código em todos os percursos'); await b.close();
})().catch((e) => { console.error('FALHOU: ' + e.stack); process.exit(1); });
