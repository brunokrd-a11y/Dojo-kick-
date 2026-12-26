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
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: +process.env.ESCALA || 1 }), p = await c.newPage(); p.on('pageerror', (e) => erros.push(e.message));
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

  p = await abrir({ [KEY]: JSON.stringify(bons(1)) }); const val = (i) => p.inputValue('#' + i), fechar = async () => { const b = p.locator('.win [data-act=sheetClose]'); if (await b.count()) await b.click(); }, sess = async () => JSON.parse(await ler(p)).sessions, nivel = await p.evaluate(() => S.profile.level + '/' + S.profile.easy);
  await p.evaluate(() => { ui.tab = 'registo'; render(); }); await p.click('[data-act=runNew]'); await p.click('[data-act=runSave]'); assert.match(await dlg(p), /dois destes três/); await p.click('[data-dlg=ok]');
  await p.fill('#ru_km', '5,2'); await p.fill('#ru_m', '28'); await p.fill('#ru_s', '30'); assert.equal(await val('ru_pm') + ':' + await val('ru_ps'), '5:29');
  if (process.argv[3]) await p.screenshot({ path: process.argv[3] });
  await p.fill('#ru_note', '<img src=x>'); await p.click('[data-act=ck][data-k=rpe][data-v="3"]'); await p.click('[data-act=runSave]');
  let c = (await sess())[1]; assert.match(await p.textContent('.win'), /5 km de uma vez/); await p.click('[data-act=sheetClose]'); assert.deepEqual(c.run, { km: 5.2, secs: 1710 }); assert.equal(c.minutes, 29); assert.equal(c.cat, 'cond'); assert.equal(c.load, 87); assert.equal(await p.evaluate(() => S.profile.level + '/' + S.profile.easy), nivel); passo('regista uma corrida e calcula o pace, sem mexer no nível');
  await p.click('[data-act=runNew]'); await p.fill('#ru_date', '2026-12-10'); await p.fill('#ru_pm', '6'); await p.fill('#ru_km', '12'); assert.equal([await val('ru_h'), await val('ru_m'), await val('ru_s')].join(':'), '1:12:00');
  await p.fill('#ru_km', ''); assert.equal(await val('ru_m'), ''); await p.fill('#ru_h', '1'); assert.equal(await val('ru_km'), '10'); await p.click('[data-act=runSave]');
  await fechar(); c = (await sess())[2]; assert.deepEqual([c.date, c.run], ['2026-12-10', { km: 10, secs: 3600 }]); passo('calcula o tempo ou a distância a partir do pace');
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

  p = await abrir({ [KEY]: JSON.stringify(bons(12)) });
  const j = await p.evaluate(() => {
    const base = () => { const s = DEF(); s.profile.goal = 3; return s; }, tr = (date, minutes, x) => ({ id: date + minutes, date, minutes, title: 'T', ...x }), out = {};
    let s = base(); out.zero = gamePoints(s); s.sessions = [tr('2026-11-02', 40), tr('2026-11-02', 50)]; out.limite = gamePoints(s);
    s.sessions.push(tr('2026-11-03', 10), tr('2026-11-05', 10)); out.semana = gamePoints(s);
    s = base(); for (const d of ['02', '03', '04', '09', '10', '11', '24', '25', '26']) s.sessions.push(tr('2026-11-' + d, 10)); out.seq = bestWeeks(s);
    s = base(); s.profile.goal = 6; s.sessions = [tr('2026-11-02', 10), tr('2026-11-10', 10)]; out.metas = pickMissions(s, '2026-11-16')[0][1]; out.domingo = pickMissions(s, '2026-11-22')[0][1];
    s = base(); out.semCinto = planPhase(s, '2026-11-01'); s.profile.beltDate = '2026-03-21'; s.profile.prevClasses = 17;
    out.fases = [['2026-04-01', ''], ['2026-06-01', '2026-07-01'], ['2026-06-20', '2026-07-01'], ['2026-06-20', '2026-06-01']].map(([r, e]) => { s.profile.examDate = e; return planPhase(s, r).k; });
    out.links = Object.values(CIENCIA).every((c) => c[2].length && c[2].every((l) => l[1].startsWith('https://')));
    out.ids = new Set(BADGES.map((b) => b[0])).size === BADGES.length; out.ganhas = Object.keys(S.game.b); out.gravado = JSON.parse(localStorage.getItem(KEY)).game.b.t10;
    return out;
  });
  assert.equal(j.zero, 0); assert.equal(j.limite, 80); assert.equal(j.semana, 80 + 60 + 50); assert.equal(j.seq, 2); assert.equal(j.metas, 2); assert.equal(j.domingo, 1); passo('pontos com limite por dia, sequência e missões ajustadas');
  assert.equal(j.semCinto, null); assert.deepEqual(j.fases.slice(1, 3), ['exame', 'afinar']); assert.ok(j.fases[0] !== 'exame' && j.fases[3] !== 'afinar'); assert.ok(j.links); passo('fases do plano até ao exame, e fontes em todas as justificações');
  assert.ok(j.ids); assert.ok(j.ganhas.includes('t10')); assert.equal(j.gravado, ''); assert.equal(await p.locator('.win').count(), 0); passo('quem já tinha registos recebe as conquistas sem festejos');
  for (const g of [[], ['exame', 'forca'], ['flex'], ['resist']]) { const t = await p.evaluate((g) => { S.profile.goals = g; S.profile.testSnooze = '2099-01-01'; ui.tab = 'hoje'; render(); return document.querySelector('#app').innerText; }, g);
    for (const x of ['Porquê este treino', 'No plano maior', 'O que diz a ciência', 'Missões da semana', 'Próximos objetivos', 'O teu plano maior']) assert.ok(t.toLowerCase().includes(x.toLowerCase()), g + ': ' + x); assert.ok(!/undefined|NaN|null/.test(t)); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); } passo('o treino de hoje e o seguinte vêm justificados, com e sem objetivos');
  await p.click('[data-act=quick5]'); await p.evaluate(() => finishRun()); await p.click('[data-act=runFinish]'); await p.click('[data-act=ck][data-k=rpe][data-v="4"]'); await p.click('[data-act=fbSave]');
  assert.match(await p.textContent('.gain'), /\+\d+ pontos/); if (process.argv[5]) { await p.waitForTimeout(3500); await p.screenshot({ path: process.argv[5] }); } await p.click('[data-act=sheetClose]'); assert.match(await p.textContent('.coach'), /Já treinaste hoje/); assert.equal(await p.locator('[data-act=quick5]').count(), 0); passo('no fim do treino mostra os pontos e muda a frase do dia');
  await p.click('#lvl'); assert.match(await p.textContent('#modal'), /O teu percurso/); await p.click('#modal [data-act=sheetClose]');
  await p.evaluate(() => { S.sessions = S.sessions.slice(0, 3); gameSync(S, true); }); assert.equal(await p.evaluate(() => S.game.b.t10), undefined); passo('apagar treinos retira a conquista que deixou de ser verdade');
  p = await abrir(); const perfil = () => p.evaluate(() => ({ ...S.profile }));
  let pf = await perfil(); assert.deepEqual([pf.beltDate, pf.prevClasses], ['', 0]); assert.equal(await ler(p), null); assert.equal(await p.locator('#welcome').count(), 1); passo('colega novo: não recebe a data do cinto nem as aulas do autor, e vê as boas-vindas');
  await p.selectOption('#w_belt', 'amarelo'); await p.fill('#w_date', '2026-09-15'); await p.fill('#w_prev', '22'); await p.click('[data-act=welcomeSave]');
  pf = await perfil(); assert.deepEqual([pf.belt, pf.beltDate, pf.prevClasses, pf.welcomed], ['amarelo', '2026-09-15', 22, true]); assert.equal(JSON.parse(await ler(p)).profile.belt, 'amarelo'); assert.equal(await p.locator('#welcome').count(), 0);
  await p.click('nav button[data-v=cinto]'); assert.match(await p.textContent('#app'), /Para o cinto Laranja/); passo('boas-vindas: guarda cinto, data e aulas, e o Cinto calcula o caminho');
  await p.evaluate(() => { S.sessions.push({ id: 'f1', date: today(), minutes: 20, title: 'A' }); S.classes.push({ id: 'k1', date: today() }); save(); ui.tab = 'mais'; render(); });
  await p.fill('#fb_tx', 'falta <b>som</b>'); const fb = await p.evaluate(() => feedbackText()); assert.match(fb, /DOJO Kick \d+\.\d+/); assert.match(fb, /falta <b>som<\/b>/); assert.match(fb, /1 treinos em 1 dias, 1 aulas/);
  await p.uncheck('#fb_st'); assert.doesNotMatch(await p.evaluate(() => feedbackText()), /semanas/); passo('opinião: texto com versão e, se a pessoa quiser, resumo de uso só com números');
  p = await abrir({ [KEY]: JSON.stringify({ v: 1, profile: { belt: 'laranja' }, sessions: [], classes: [] }) }); pf = await perfil(); assert.deepEqual([pf.beltDate, pf.prevClasses, pf.mig09], ['2026-03-21', 17, true]); assert.equal(await p.locator('#welcome').count(), 0); passo('registos antigos do autor sem a conversão da v0.9 continuam a recebê-la');

  p = await abrir({ [KEY]: JSON.stringify(bons(3)) });
  const kit = await p.evaluate(() => {
    const mas = [], kits = []; for (let i = 0; i < 16; i++) kits.push(KITALL.filter((_, j) => i >> j & 1));
    const pede = (st, k, q) => { for (const s of st) { if (!(s.secs > 0) || !s.label) mas.push(q + ' passo'); for (const id of [s.ex, s.img]) if (id && !canDo(id, k)) mas.push(q + ' ' + k + ' pede ' + id); } };
    for (const k of kits) {
      for (const f in FOCUSNAME) for (const m of [5, 15, 20, 45]) { const st = buildWorkout(m, f, 2, () => 0, k); pede(st, k, f + m); if (Math.abs(sumSecs(st) - m * 60) > 60) mas.push(f + m + ' dura ' + sumSecs(st)); }
      for (const v of ['A', 'B']) for (const d of [new Date(2026, 11, 1), new Date(2026, 11, 15)]) { const e = strengthPlan(v, d, k); if (new Set(e).size !== 6 || e.some((x) => !EX[x] || !IMG[x])) mas.push(v + k + ': ' + e); }
      for (const w of KW.filter((w) => kwFits(w, k))) pede(buildKick(w.id, k), k, w.id);
      const pr = propFor(k).list; if (!pr.length || pr.some(([w]) => !kwFits(w, k))) mas.push('propostas ' + k);
    }
    const fs = Object.keys(FOCUSNAME); for (const a of fs) for (const b of fs) if (a !== b) { const c = buildCombo([a, b], [15, 15], 2, KITALL), t = sumSecs(c.steps) / 60; if (Math.abs(t - 30) > 2.5 || Math.abs(c.mins[0] + c.mins[1] - t) > 1) mas.push(a + '+' + b + ' ' + t); }
    return { mas, cheio: ['A', 'B'].flatMap((v) => [1, 15].map((d) => strengthPlan(v, new Date(2026, 11, d)).join())) };
  });
  assert.deepEqual(kit.mas, []); assert.deepEqual(kit.cheio.sort(), ['deadlift,floorPress,row,lunge,reverseFly,hangKnee', 'gobletSquat,pullup,pushup,rdl,ohp,plank', 'gobletSquat,pushup,pullup,donkey,ohp,plank', 'lunge,row,floorPress,bridge,reverseFly,hangKnee'].sort()); passo('nenhum treino pede material que falta, em todas as combinações; com tudo, o plano de força é o de sempre');
  await p.evaluate(() => { ui.focus = 'forcaA'; ui.mins = 20; render(); }); await p.locator('.hero [data-act=kitOpen]').click(); await p.click('#modal [data-act=kitTog][data-v=body]'); await p.click('#modal [data-act=kitSave]');
  assert.match(await p.textContent('.hero'), /só peso do corpo/); assert.doesNotMatch(await p.textContent('.hero'), /halter(?!.*tiveres)|com barra/i); assert.equal(await p.locator('#kitProp .kw').count(), 3);
  let g = JSON.parse(await ler(p)).profile; assert.deepEqual([g.kit, Object.values(g.kitDay)], [null, [[]]]); assert.deepEqual(await p.evaluate(() => kitOn(addDays(today(), 1)).length), 4); passo('material só para hoje: adapta o treino, propõe outros e não muda amanhã');
  if (process.argv[6]) await p.screenshot({ path: process.argv[6], fullPage: true });
  await p.click('#kitProp [data-act=tab]'); assert.match(await p.textContent('#ckit'), /Propostos para ti/); await p.click('#ckit [data-v=halt]'); await p.click('[data-act=cat][data-v=forca]'); assert.match(await p.textContent('#app'), /Só halteres: corpo inteiro/); assert.match(await p.textContent('#app details'), /Falta: /); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); passo('o filtro de Treinos mostra os do material e à parte os que pedem mais');
  await p.evaluate(() => { ui.tab = 'hoje'; ui.focus = 'maos'; S.profile.level = 2; S.profile.easy = 0; render(); }); await p.click('[data-act=combo]');
  assert.notEqual(await p.inputValue('[data-act=coF][data-v="0"]'), await p.inputValue('[data-act=coF][data-v="1"]')); await p.selectOption('[data-act=coF][data-v="1"]', 'forcaB'); await p.selectOption('[data-act=coF][data-v="0"]', 'maos'); await p.selectOption('[data-act=coM][data-v="0"]', '15'); await p.selectOption('[data-act=coM][data-v="1"]', '15');
  if (process.argv[7]) await p.screenshot({ path: process.argv[7] });
  await p.click('[data-act=coGo]'); await p.evaluate(() => finishRun()); await p.click('[data-act=runFinish]'); await p.click('[data-act=ck][data-k=rpe][data-v="3"]'); await p.locator('[id^=ck_r_]').first().fill('12'); await p.click('[data-act=fbSave]');
  const dois = (await sess()).slice(-2); assert.deepEqual(dois.map((s) => [s.cat, s.title, !!s.ex, s.load === 3 * s.minutes]), [['kick', 'Mãos · 15 min', false, true], ['forca', 'Força B (corpo inteiro) · 15 min', true, true]]); assert.equal(await p.evaluate(() => S.profile.easy), 1); await fechar(); passo('dois treinos seguidos: ficam registados os dois e o nível conta uma vez');

  const figs = await p.evaluate(() => {
    const usadas = new Set([...Object.keys(IMG), ...Object.values(DRILLIMG), ...KW.map((w) => w.img), ...CATS.map((c) => c[2])]), mas = [];
    for (const k of usadas) { if (!(k in IMG)) { mas.push('falta ' + k); continue; } let h = figSVG(k, true) + figSVG(k, false); if (IMG[k]) for (let t = 0; t < 2600; t += 100) h += animFrame(k, t); if (/NaN|undefined|Infinity/.test(h)) mas.push(k); }
    return { n: usadas.size, mas };
  });
  assert.deepEqual(figs.mas, []); passo('as ' + figs.n + ' ilustrações existem e desenham-se em toda a animação');

  // v1.14: treinos feitos fora da app
  p = await abrir({ [KEY]: JSON.stringify(bons(2)) });
  const est14 = () => p.evaluate(() => ({ s: S.sessions, c: S.classes, feitas: beltStatus(S.profile, S.classes).done, nivel: S.profile.level })), fecha = () => p.evaluate(() => { ui.sheet = null; sheet(); });
  const tipo = async (k) => { await p.evaluate(() => { ui.tab = 'registo'; render(); }); await p.click('[data-act=manual]'); await p.click(`[data-act=manAct][data-v=${k}]`); };
  const n0 = await est14(), hoje = await p.evaluate(() => today());
  await tipo('aula'); assert.equal(await p.inputValue('#mm'), '60'); await p.fill('#mm', '75'); await p.fill('#mnote', '<img src=x>'); await p.click('[data-act=ck][data-k=rpe][data-v="7"]');
  if (process.env.ECRAS) await p.screenshot({ path: process.env.ECRAS + '/aula.png' });
  await p.click('[data-act=manualSave]'); await fecha();
  let e = await est14(), u = e.s.at(-1); assert.equal(e.feitas, n0.feitas + 1); assert.equal(e.nivel, n0.nivel); assert.deepEqual([u.act, u.cat, u.minutes, u.load, u.classId, u.date], ['aula', 'kick', 75, 525, e.c.at(-1).id, hoje]); passo('uma aula na escola conta como treino e uma vez para o cinto');
  await tipo('aula'); await p.click('[data-act=manualSave]'); assert.match(await dlg(p), /Já tens uma aula/); await p.click('[data-dlg=no]'); await fecha(); assert.equal((await est14()).c.length, e.c.length);
  await p.evaluate(() => { ui.tab = 'registo'; render(); }); assert.equal(await p.locator('img[src=x]').count(), 0);
  await tipo('aula'); assert.equal(await p.inputValue('#mm'), '75'); await p.fill('#mdate', '2026-12-02'); await p.click('[data-act=manualSave]'); await fecha();
  e = await est14(); assert.equal(e.feitas, n0.feitas + 1); assert.equal(e.s.at(-1).classId, 'c'); passo('a aula já marcada no Cinto não conta duas vezes');
  const idA = e.s.at(-1).id; await p.click(`[data-act=manEdit][data-v="${idA}"]`); await p.fill('#mdate', '2026-12-03'); await p.click('[data-act=manualSave]'); e = await est14(); assert.equal(e.c.find((c) => c.id === 'c').date, '2026-12-03'); assert.equal(e.c.length, 2);
  await p.click(`[data-act=manEdit][data-v="${idA}"]`); await p.click('[data-act=manAct][data-v=saco]'); assert.equal(await p.inputValue('#mdate'), '2026-12-03'); await p.click('[data-act=manualSave]'); e = await est14(); assert.equal(e.c.length, 1); assert.equal(e.s.find((s) => s.id === idA).classId, undefined); passo('editar a data ou o tipo acerta as aulas do cinto');
  await p.click(`[data-act=delSession][data-v="${u.id}"]`); assert.match(await dlg(p), /deixa de contar/); await p.click('[data-dlg=ok]'); e = await est14(); assert.equal(e.c.length, 0); assert.equal(e.s.length, 3); passo('apagar o treino retira a aula');
  await tipo('aula'); await p.click('[data-act=manualSave]'); await fecha(); await p.evaluate(() => { ui.tab = 'cinto'; render(); }); await p.click('[data-act=classes]'); await p.click('[data-act=classDel]'); assert.match(await dlg(p), /60 min|75 min/); await p.click('[data-dlg=ok]'); e = await est14(); assert.equal(e.c.length, 0); assert.equal(e.s.length, 3); passo('apagar a aula retira o treino ligado'); await fecha();
  await p.evaluate(() => { ui.tab = 'hoje'; render(); }); await tipo('outro'); await p.click('[data-act=manualSave]'); assert.match(await dlg(p), /Falta o nome/); await p.click('[data-dlg=ok]');
  await p.fill('#mt', 'Escalada'); await p.click('[data-act=manualSave]'); assert.match(await dlg(p), /Falta escolher/); await p.click('[data-dlg=ok]'); await p.click('[data-act=ck][data-k=cat][data-v=forca]'); assert.ok(await p.evaluate(() => document.querySelector('.modal>div').scrollWidth <= innerWidth));
  await p.click('[data-act=manualSave]'); await fecha(); e = await est14(); assert.deepEqual([e.s.at(-1).title, e.s.at(-1).cat], ['Escalada', 'forca']);
  await tipo('ginasio'); await p.fill('#mdate', '2030-01-01'); await p.click('[data-act=manualSave]'); assert.match(await dlg(p), /data/); await p.click('[data-dlg=ok]'); await p.click('[data-act=manAct][data-v=corrida]'); assert.match(await p.textContent('.modal'), /Registar corrida/); await fecha(); assert.equal((await est14()).s.length, e.s.length); passo('outros tipos, com nome e categoria, e recusa dados em falta');
  // v1.15: acrescentar só no Registo
  await p.evaluate(() => { S.classVids = [{ id: 'v1', url: 'https://youtu.be/a', title: '<b>Pernas</b>', cat: 'flex', mins: 25, note: '', date: today(), done: 0 }]; save(); });
  const soRegisto = await p.evaluate(() => [...document.querySelectorAll('nav button')].map((b) => b.dataset.v).filter((t) => { ui.tab = t; render(); return document.querySelector('#app [data-act=manual],#app [data-act=runNew],#app [data-act=addClass],#app [data-act=cvDone]'); }));
  assert.deepEqual(soRegisto, ['registo']); await p.evaluate(() => { ui.tab = 'cinto'; render(); }); await p.click('[data-act=classes]'); assert.equal(await p.locator('#cdate').count(), 0); await fecha();
  await tipo('video'); assert.equal(await p.inputValue('#mm'), '25'); await p.click('[data-act=manualSave]'); await fecha(); e = await est14(); assert.deepEqual([e.s.at(-1).title, e.s.at(-1).cat, e.s.at(-1).vidId], ['Aula: <b>Pernas</b>', 'mob', 'v1']); assert.equal(await p.evaluate(() => S.classVids[0].done), 1);
  await p.evaluate(() => { S.classVids = []; render(); }); await p.click(`[data-act=manEdit][data-v="${e.s.at(-1).id}"]`); await p.fill('#mm', '40'); await p.click('[data-act=manualSave]'); e = await est14(); assert.deepEqual([e.s.at(-1).minutes, e.s.at(-1).title], [40, 'Aula: <b>Pernas</b>']); passo('só o Registo permite acrescentar treinos, incluindo aulas em vídeo');
  if (process.env.ECRAS) { await p.click('[data-act=manual]'); await p.screenshot({ path: process.env.ECRAS + '/tipos.png' }); await fecha(); await p.evaluate(() => { ui.tab = 'registo'; render(); scrollTo(0, 0); }); await p.screenshot({ path: process.env.ECRAS + '/registo.png' }); }

  // v1.17: ver os exercícios sem começar
  p = await abrir({ [KEY]: JSON.stringify(bons(2)) }); const parado = async () => { assert.equal(await p.evaluate(() => R), null); assert.equal(await p.locator('#run.show').count(), 0); };
  const pv = await p.evaluate(() => {
    const mas = [], ve = (sh, q) => { ui.sheet = sh; sheet(); const o = prevOf(sh), el = document.querySelector('#prev'); if (!el || !el.querySelector('.step') || /undefined|NaN|null/.test(el.innerText) || el.scrollWidth > innerWidth) mas.push(q); const n = o.steps.filter((s) => s.kind !== 'rest' && s.kind !== 'prep').length, k = prevGroups(o.steps).flatMap((g) => g.items).reduce((a, i) => a + i.secs.length, 0); if (n !== k) mas.push(q + ' ' + n + '/' + k); };
    for (const f in FOCUSNAME) for (const m of [5, 20, 60]) { ui.focus = f; ui.mins = m; ve({ type: 'prev', k: 'dia' }, f + m); }
    ui.focus = null; ui.mins = null; ve({ type: 'prev', k: 'seg' }, 'seg'); for (const l of AULAS) for (const s of [false, true]) ve({ type: 'prev', k: 'les', id: l.id, s }, l.id + s);
    const n = nextTraining(), d = parse(n.r.date), certo = (() => { const D = Date; try { globalThis.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(+d); } static now() { return +d; } }; return buildWorkout(n.r.mins, n.r.focus, S.profile.level, statusOf, kitOn(n.r.date)); } finally { globalThis.Date = D; } })();
    const igual = JSON.stringify(prevOf({ k: 'seg' }).steps) === JSON.stringify(certo); ui.sheet = null; sheet(); return { mas, igual, bday: BDAY };
  });
  assert.deepEqual(pv, { mas: [], igual: true, bday: null }); passo('todos os treinos e aulas mostram os exercícios, e o próximo treino é o que vai sair nesse dia');
  await p.evaluate(() => { ui.focus = 'forcaA'; ui.mins = 20; ui.tab = 'hoje'; render(); }); const antesV = await ler(p); await p.click('.hero [data-act=prevOpen]'); assert.match(await p.textContent('#prev'), /Aquecimento.*Treino.*Retorno à calma/s); await parado();
  if (process.env.ECRAS) await p.screenshot({ path: process.env.ECRAS + '/ver_hoje.png' });
  await p.evaluate(() => { document.querySelector('#prev').scrollTop = 200; }); const sc = await p.evaluate(() => document.querySelector('#prev').scrollTop); assert.ok(sc > 0); await p.evaluate(() => document.querySelectorAll('#prev .tn[data-act]')[5].click()); assert.equal(await p.locator('#ytq, #modal ol').count() > 0, true); if (process.env.ECRAS) await p.screenshot({ path: process.env.ECRAS + '/ver_exercicio.png' });
  await p.click('#modal [data-act=sheetClose]'); assert.equal(await p.evaluate(() => document.querySelector('#prev').scrollTop), sc); await p.click('#prev [data-act=sheetClose]'); assert.equal(await p.locator('.modal').count(), 0); await parado(); assert.equal(await ler(p), antesV); passo('ver o treino de hoje não começa nem grava nada, e volta-se ao mesmo sítio da lista');
  await p.click('.hero [data-act=prevOpen]'); await p.click('#prev [data-act=startWorkout]'); assert.equal(await p.locator('.modal').count(), 0); assert.equal(await p.locator('#run.show').count(), 1); await p.evaluate(() => { stopRun(); render(); });
  await p.click('[data-act=combo]'); const cf = await p.inputValue('[data-act=coF][data-v="1"]'); await p.click('#modal [data-act=prevOpen]'); assert.match(await p.textContent('#prev'), /1\.º treino.*2\.º treino/s); if (process.env.ECRAS) await p.screenshot({ path: process.env.ECRAS + '/ver_dois.png' }); await p.click('#prev [data-act=sheetClose]'); assert.equal(await p.inputValue('[data-act=coF][data-v="1"]'), cf);
  await p.click('#modal [data-act=prevOpen]'); await p.click('#prev [data-act=coGo]'); assert.equal(await p.evaluate(() => R.meta.combo.length), 2); await p.evaluate(() => { stopRun(); render(); }); await p.click('#nextUp [data-act=prevOpen]'); assert.equal(await p.locator('#prev .pri').count(), 0); await p.click('#prev [data-act=sheetClose]');
  await p.click('nav button[data-v=timer]'); if (process.env.ECRAS) { await p.locator('.kw').first().scrollIntoViewIfNeeded(); await p.screenshot({ path: process.env.ECRAS + '/treinos.png' }); } await p.locator('.kw .ver').first().click(); assert.ok(await p.locator('.modal .step').count() > 2); await parado(); await p.click('#modal [data-act=sheetClose]'); passo('da lista de exercícios também se começa, e nos outros treinos vê-se sem começar');

  // v1.16: aulas guiadas
  p = await abrir({ [KEY]: JSON.stringify(bons(2)) });
  const au = await p.evaluate(() => {
    const mas = [], cob = new Set(), dur = [];
    for (const l of AULAS) {
      lesTech(l).forEach((x) => cob.add(x)); if (l.ok.length !== 3 || l.pts.length !== 3 || l.err.length < 2 || !LMOD[l.m] || l.s.some((k) => !LSRC[k])) mas.push(l.id + ' dados');
      for (const c of [0, 1]) { const st = buildLesson(l.id, c), wk = st.filter((s) => s.kind === 'work'); dur.push([l.id, c, lesMins(l.id, c)]);
        for (const s of st) { if (!(s.secs > 0) || !s.label || !s.cue || !(s.img in IMG) || /undefined|null/.test(s.label + s.cue)) mas.push(l.id + ' ' + s.label); if (s.ex && !canDo(s.ex, [])) mas.push(l.id + ' pede material'); }
        if (wk.some((s, i) => s.round !== i + 1 || s.rounds !== wk.length) || st.some((s, i) => i && s.kind === 'rest' && st[i - 1].kind === 'rest')) mas.push(l.id + ' rounds'); }
    }
    return { mas, dur, falta: examList('verde').filter((x) => x.g !== 'o' && !cob.has(x.id)).map((x) => x.id), novas: AULAS.filter((l) => l.t).flatMap(lesTech), ids: new Set(AULAS.map((l) => l.id)).size, links: Object.values(LSRC).every((x) => x[1].startsWith('https://')) };
  });
  assert.deepEqual(au.mas, []); assert.deepEqual(au.falta, []); assert.equal(au.ids, 24); assert.equal(new Set(au.novas).size, au.novas.length); assert.ok(au.links);
  assert.ok(au.dur.every(([, c, m]) => c ? m >= 8 && m <= 15 : m >= 17 && m <= 30), JSON.stringify(au.dur)); passo('24 aulas guiadas com passos válidos, sem material, que cobrem as técnicas todas do exame de verde');
  const fazAula = async (oks) => { await p.evaluate(() => { ui.tab = 'aulas'; render(); }); await p.click('#les_prog [data-act=lesGo][data-s="1"]'); await p.evaluate(() => finishRun()); await p.click('[data-act=runFinish]'); await p.click('[data-act=ck][data-k=rpe][data-v="5"]');
    for (let i = 0; i < oks.length; i++) await p.click(`[data-act=ck][data-k=les_${i}][data-v="${oks[i]}"]`); await p.click('[data-act=fbSave]'); };
  const ontem = () => p.evaluate(() => { S.sessions.forEach((s) => { if (s.les) s.date = addDays(s.date, -2); }); save(); render(); }), prox = () => p.evaluate(() => { const n = lesNext(); return [n.l.id, n.rep]; });
  assert.match(await p.textContent('#les_hoje'), /Aula 1: Guarda e passos/); await p.click('#les_hoje [data-act=lesOpen]'); assert.match(await p.textContent('.modal'), /Porquê esta aula/); assert.equal(await p.locator('.modal .why a').count() > 0, true);
  if (process.env.ECRAS) await p.screenshot({ path: process.env.ECRAS + '/aula1.png' });
  await p.click('.modal [data-act=prevOpen]:not([data-s])'); await p.locator('.modal .step .tn').first().click(); await p.click('#modal [data-act=sheetClose]'); await p.click('#prev [data-act=sheetClose]'); assert.match(await p.textContent('.modal'), /Erros comuns/); await p.click('#modal [data-act=closeSheet]'); passo('a aula abre com o porquê e as fontes, e volta-se a ela depois de ver um exercício');
  await fazAula([1, 0]); assert.match(await dlg(p), /Falta um ponto/); await p.click('[data-dlg=ok]'); await p.click('[data-act=ck][data-k=les_2][data-v="0"]'); await p.click('[data-act=fbSave]'); await fechar();
  let au1 = (await sess()).at(-1); assert.deepEqual([au1.les, au1.cat, au1.title], [{ id: 'a01', ok: [1, 0, 0] }, 'kick', 'Aula 1: Guarda e passos']); assert.deepEqual(await prox(), ['a01', 1]); assert.equal((await est14()).c.length, 1);
  assert.match(await p.textContent('#les_hoje'), /Já fizeste uma aula hoje/); assert.equal(await p.locator('#les_hoje [data-act=lesGo]').count(), 0); passo('guarda o que se conseguiu, propõe repetir, não conta para o cinto e deixa um dia de intervalo');
  await ontem(); await fazAula([1, 1, 0]); await fechar(); assert.deepEqual(await prox(), ['a02', 0]); await ontem(); await fazAula([0, 0, 0]); await fechar(); await ontem(); await fazAula([0, 1, 0]); await fechar(); assert.deepEqual(await prox(), ['a03', 0]);
  assert.equal(await p.evaluate(() => lesReview(lesBy('a07'))[0].id), 'a02'); await p.evaluate(() => { S.sessions.pop(); S.sessions.pop(); gameSync(S, true); }); assert.deepEqual(await prox(), ['a02', 0]); passo('repete só uma vez, a revisão começa pelo que falhou e apagar o treino desfaz a aula');
  await p.evaluate(() => { S.sessions.at(-1).date = today(); S.sessions.at(-1).pain = 'forte'; delete S.sessions.at(-1).les; ui.tab = 'hoje'; render(); }); assert.match(await p.textContent('#les_hoje'), /dor forte/); assert.equal(await p.locator('#les_hoje [data-act=lesGo]').count(), 0); passo('com dor forte não propõe aula');
  await p.evaluate(() => { for (const l of AULAS) S.sessions.push({ id: 'z' + l.id, date: '2026-12-10', minutes: 20, title: l.n, les: { id: l.id, ok: [1, 1, l.id === 'a09' ? 0 : 1] } }); S.sessions.push({ id: 'zz', date: '2026-12-11', minutes: 9, les: { id: 'nada' } }); }); assert.equal((await prox())[1], 2);
  for (const t of ['hoje', 'timer', 'aulas']) { await p.evaluate((t) => { ui.sheet = null; sheet(); ui.tab = t; render(); }, t); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), t); assert.ok(!/undefined|NaN/.test(await p.textContent('#app'))); }
  for (const l of await p.evaluate(() => AULAS.map((l) => l.id))) { await p.evaluate((v) => { ui.sheet = { type: 'les', id: v }; sheet(); }, l); assert.ok(await p.evaluate(() => { const m = document.querySelector('.modal>div'); return m.scrollWidth <= m.clientWidth && !/undefined|NaN/.test(m.textContent); }), l); } passo('programa concluído, registo desconhecido e todas as fichas sem falhas');

  p = await abrir({ [KEY]: JSON.stringify(bons(2)) });
  const pr = await p.evaluate(() => {
    const mas = [], ve = (st, q) => { const w = withPrep(st), ver = new Set(), act = (l) => l.filter((s) => s.kind !== 'prep' && s.kind !== 'rest'), nome = (s) => s.label.replace(/ · lado (direito|esquerdo)$| \(2\.ª vez\)$/, ''); let ult = null;
      if (JSON.stringify(act(w)) !== JSON.stringify(act(st))) mas.push(q + ' mudou exercícios');
      w.forEach((s, i) => { if (s.kind === 'prep' || s.kind === 'rest') return; const g = w[i - 1], n = nome(s), pausa = g && (g.kind === 'prep' || g.kind === 'rest'); if (!s.img) mas.push(q + ' sem figura ' + n); if (n !== ult && !pausa) mas.push(q + ' sem pausa ' + n); if (!ver.has(n) && !(pausa && g.secs >= 15)) mas.push(q + ' pausa curta ' + n); ver.add(n); ult = n; }); };
    for (const w of KW) ve(buildKick(w.id), w.id); for (const f in FOCUSNAME) for (const m of [5, 20, 45]) ve(buildWorkout(m, f, 2, () => 0), f + m); for (const l of AULAS) for (const c of [0, 1]) ve(buildLesson(l.id, c), l.id + c); ve(buildCombo(['maos', 'forcaA'], [15, 15], 2, KITALL).steps, 'dois');
    return mas; });
  assert.deepEqual(pr, []); passo('em todos os treinos há pelo menos 15 s para ver cada exercício novo');
  const lab = () => p.textContent('#run .lab'), kind = () => p.evaluate(() => R.steps[R.idx].kind), falta = () => p.evaluate(() => (R.paused ? R.remMs : R.stepEnd - Date.now()) / 1000);
  await p.evaluate(() => kwStart('rapido')); const l1 = await lab(); assert.match(await p.textContent('#run'), /a seguir:/); assert.ok(await falta() > 13); await p.click('[data-act=runMore]'); assert.ok(await falta() > 28);
  await p.click('[data-act=runPause]'); await p.click('[data-act=runMore]'); assert.ok(await falta() > 43); await p.click('[data-act=runHow]'); await p.click('[data-act=sheetClose]'); await p.click('text=Começar já'); assert.equal(await lab(), l1); assert.equal(await kind(), 'warm');
  await p.click('[data-act=runSkip]'); assert.equal(await kind(), 'prep'); await p.evaluate(() => { R.stepEnd = Date.now() - 1; tick(); }); assert.equal(await kind(), 'work'); await p.click('[data-act=runSkip]'); assert.equal(await kind(), 'rest'); assert.ok(await p.locator('#run .fig').isVisible());
  const minut = await p.evaluate(() => { const x = Math.round(sumSecs(buildKick('rapido')) / 60); finishRun(); return x; }); await p.click('[data-act=runFinish]'); assert.equal(await p.evaluate(() => ui.sheet.minutes), minut); await p.evaluate(() => { ui.sheet = null; sheet(); ui.tab = 'mais'; render(); });
  await p.selectOption('[data-act=prepSecs]', '30'); await p.reload(); assert.equal(await p.evaluate(() => { kwStart('rapido'); return R.steps[0].secs; }), 30); await p.evaluate(() => { stopRun(); runSteps(timerSteps({ prep: 10, round: 60, rest: 20, rounds: 2, warn: 10 }), { timerOnly: true }); }); assert.equal(await p.evaluate(() => R.steps.map((s) => s.secs).join()), '10,60,20,60'); assert.equal(await p.locator('[data-act=runMore]').count(), 0); await p.evaluate(() => stopRun());
  passo('a preparação mostra o exercício, dá mais tempo, não conta no registo e respeita a escolha');

  p = await abrir({ [KEY]: JSON.stringify({ ...bons(2), tests: [{ id: 't0', date: '2026-11-20', v: { reach: -8 } }] }) }); const testes = () => p.evaluate(() => { ui.sheet = { type: 'tests' }; sheet(); }), sinal = (v) => p.click(`[data-act=sign][data-v="${v}"]`), ligado = () => p.locator('#sg_reach .on').allTextContents();
  await testes(); assert.equal(await p.getAttribute('#tv_reach', 'placeholder'), 'último: -8 (20 nov)'); await sinal('-'); await p.keyboard.type('5,5'); assert.equal(await p.inputValue('#tv_reach'), '-5,5'); assert.match((await ligado()).join(), /^− Não chego/);
  await sinal('+'); assert.equal(await p.inputValue('#tv_reach'), '5,5'); assert.match((await ligado()).join(), /^\+ Passo/); await sinal('-'); await sinal('-'); assert.equal(await p.inputValue('#tv_reach'), '-5,5'); if (process.argv[5]) await p.screenshot({ path: process.argv[5] });
  await p.click('[data-act=testSave]'); await p.reload(); assert.equal(await p.evaluate(() => S.tests.at(-1).v.reach), -5.5); await p.evaluate(() => { ui.sheet = null; sheet(); ui.tab = 'registo'; render(); }); assert.match(await p.textContent('#evo'), /Sentado: chegar aos pés▲ Melhorou: \+2,5 cm desde 20 nov−5,5 cm/);
  assert.equal(await p.evaluate(() => records(S).t_reach.f), '-5,5 cm'); assert.equal(await p.evaluate(() => num('−3')), -3); passo('o teste sentado aceita valores negativos sem a tecla menos');

  // v1.22: evolução de cada teste, mesmo feitos em dias diferentes
  p = await abrir({ [KEY]: JSON.stringify(bons(2)) });
  const tr = await p.evaluate(() => {
    const T = (...a) => { S.tests = a.map(([n, v], i) => ({ id: 'x' + i, date: addDays(today(), -n), v })); }, st = (k, ...a) => { T(...a.map(([n, x]) => [n, { [k]: x }])); return testTrend(k).st; };
    const o = { um: st('pushups', [0, 10]), cedo: st('pushups', [10, 10], [0, 11]), igual: st('pushups', [30, 10], [0, 11]), melhor: st('pushups', [30, 10], [0, 12]), devagar: st('pushups', [60, 10], [30, 11], [0, 12]), talvez: st('pushups', [30, 20], [0, 17]), pior: st('pushups', [60, 20], [30, 17], [0, 16]), recupera: st('pushups', [60, 20], [30, 10], [0, 18]), baixo: st('hrRest', [30, 70], [0, 60]), alto: st('hrRest', [60, 60], [30, 70], [0, 70]), peso: st('weight', [30, 80], [0, 70]), ombros: [st('shoulder', [30, 118], [0, 120]), st('shoulder', [60, 118], [30, 120], [0, 121]), st('shoulder', [30, 121], [0, 117])], mesmoDia: st('pushups', [30, 10], [0, 5], [0, 14]), desordem: st('pushups', [0, 14], [30, 10]) };
    T([60, { pushups: 20, reach: 0 }], [30, { pullups: 5 }], [2, { pushups: 20 }], [1, { reach: 5 }], [0, { hrEnd: 150 }]); o.flags = testFlags('forca').map((f) => f.k); o.mob = testFlags('mob').length; o.rec = testTrend('hrRec'); o.bonus = testBonus('forca');
    T([200, { pushups: 20 }], [90, { pushups: 20 }]); o.velho = testFlags('forca').length; T([90, { pushups: 30, pullups: 9, plank: 90 }], [40, { pushups: 20, pullups: 5, plank: 40 }], [1, { pushups: 20, pullups: 5, plank: 40 }]); o.teto = testBonus('forca');
    const ids = (f, m, kit) => [...new Set(buildWorkout(m, f, 2, () => 0, kit || KITALL).filter((x) => x.kind === 'work').map((x) => x.ex))]; o.ab = ['forcaA', 'forcaB'].map((f) => { const l = ids(f, 45); return l.includes('pushup') && l.includes('pullup') && l.includes('plank') && l.length === 6; }); o.semBarra = ids('forcaA', 45, []).includes('pullup');
    T([90, { reach: 5, wall: 1 }], [30, { reach: 5, wall: 1 }]); o.mobil = ids('mobilidade', 5); S.tests = []; o.vazio = [testBonus('forca'), testPick('mob').length]; return o; });
  assert.deepEqual([tr.um, tr.cedo, tr.igual, tr.melhor, tr.devagar, tr.talvez, tr.pior, tr.recupera, tr.baixo, tr.alto, tr.peso, tr.mesmoDia, tr.desordem], ['primeiro', 'cedo', 'igual', 'melhor', 'melhor', 'talvez', 'pior', 'melhor', 'melhor', 'pior', 'neutro', 'melhor', 'melhor']);
  assert.deepEqual(tr.ombros, ['perto', 'neutro', 'neutro']); assert.deepEqual([tr.flags, tr.mob, tr.rec, tr.bonus, tr.velho, tr.teto], [['pushups'], 0, null, .5, 0, 1.5]); assert.deepEqual(tr.ab, [true, true]); assert.equal(tr.semBarra, false); assert.equal(tr.mobil[0], 'hamstring'); assert.deepEqual(tr.vazio, [0, 0]); passo('compara cada teste consigo próprio, com margem, e ajusta os exercícios só quando é preciso');
  const dia = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const evoT = [{ id: 'a', date: dia(86), v: { pushups: 18, pullups: 4, plank: 60, rope: 110, hrEnd: 160, hrAfter: 128, hrRest: 66, kneeR: 9, kneeL: 8, reach: -8, wall: 3, weight: 78.5, waist: 88, shoulder: 118, sleep: 3, energy: 3, aches: 2 } }, { id: 'b', date: dia(58), v: { pushups: 21, plank: 75, reach: -6, hrRest: 63 } }, { id: 'c', date: dia(55), v: { pullups: 4, rope: 118, hrEnd: 158, hrAfter: 124, kneeR: 9.5, kneeL: 8 } }, { id: 'd', date: dia(29), v: { pushups: 24, plank: 90, reach: -5.5, weight: 77.8, wall: 2, shoulder: 119.5 } }, { id: 'e', date: dia(3), v: { pullups: 4, pushups: 26, hrEnd: 160, shoulder: 121.5 } }];
  p = await abrir({ [KEY]: JSON.stringify({ ...bons(2), profile: { ...bons().profile, themeSet: true, goals: ['forca', 'tecnica'], avail: [30, 30, 30, 30, 30, 30, 30] }, tests: evoT }) });
  const pq = await p.evaluate(() => { const r = recommend(); return [r.focus.slice(0, 5), document.querySelector('.hero .why').textContent]; }); assert.equal(pq[0], 'forca'); assert.match(pq[1], /Pelos teus testes.*Elevações na barra: não mudou o suficiente \(4 rep a .* 4 rep a .*prioridade a: elevações na barra/s); if (process.env.ECRAS) { await p.locator('.hero details').first().evaluate((d) => { d.open = true; }).catch(() => {}); await p.locator('.hero .why').scrollIntoViewIfNeeded(); await p.screenshot({ path: process.env.ECRAS + '/porque.png' }); }
  assert.ok(await p.evaluate(() => { S.profile.goals = ['tecnica', 'forca']; for (const g of [1, 2, 3, 4, 5, 6]) for (const c of ['forca', 'mob', 'cond', 'kick']) for (const f of ['forcaA', 'mobilidade', 'condicao', 'maos']) { const h = testWhy({ date: today(), mins: 30, cat: c, semTestes: 'kick' }, f); if (/undefined|NaN|null/.test(h)) return false; } S.profile.goals = ['forca', 'tecnica']; return true; }));
  await p.click('nav button[data-v=registo]'); assert.equal(await p.locator('.tev').count(), 16); assert.match(await p.textContent('#evo'), /Flexões seguidas▲ Melhorou: \+2 rep/); assert.match(await p.textContent('#evo'), /O que isto muda nos treinos.*Elevações na barra.*prioridade: elevações na barra/s); if (process.env.ECRAS) await p.locator('#evo').screenshot({ path: process.env.ECRAS + '/evolucao.png' });
  await p.click('.tev[data-v=pushups]'); assert.equal(await p.locator('#thist .sk').count(), 4); assert.equal(await p.locator('#tchart circle').count(), 4); await p.locator('#tchart [data-v="0"]').click(); assert.match(await p.textContent('#tchart'), /18 rep/); if (process.env.ECRAS) await p.screenshot({ path: process.env.ECRAS + '/grafico.png' }); await p.click('#modal [data-act=closeSheet]');
  for (const k of await p.evaluate(() => TLIST.map((t) => t[0]).filter((k) => testAll(k).length))) { await p.click(`.tev[data-v=${k}]`); assert.ok(await p.evaluate(() => { const m = document.querySelector('.modal>div'); return m.scrollWidth <= m.clientWidth && !/undefined|NaN|null/.test(m.innerHTML); }), k); await p.click('#modal [data-act=closeSheet]'); }
  await p.click('.tev[data-v=shoulder]'); assert.match(await p.textContent('#thist'), /\+3,5 cm desde .*3 cm para cada lado.*com músculo ou com gordura.*Wang 2010/s); if (process.env.ECRAS) await p.screenshot({ path: process.env.ECRAS + '/ombros.png' }); await p.click('#modal [data-act=closeSheet]');
  await p.click('.tev[data-v=hrRec]'); assert.match(await p.textContent('#thist'), /só 160 bpm logo a seguir/); await p.click('#modal [data-act=closeSheet]'); passo('cada teste abre com gráfico e todos os valores');
  await p.click('#evo [data-act=tests]'); assert.match(await p.getAttribute('#tv_kneeR', 'placeholder'), /^último: 9,5 \(/); if (process.env.ECRAS) { await p.locator('#tv_shoulder').scrollIntoViewIfNeeded(); await p.screenshot({ path: process.env.ECRAS + '/registar.png' }); } await p.fill('#tv_kneeR', '12'); await p.click('[data-act=testSave]'); await fechar(); await p.reload(); assert.equal(await p.evaluate(() => S.tests.length), 6); assert.deepEqual(await p.evaluate(() => S.tests.slice(0, 5)), evoT); assert.match(await p.evaluate(() => testState('kneeR')), /Melhorou/); passo('fazer só um teste não apaga nem esconde os outros');
  await p.click('nav button[data-v=registo]'); await p.click('.tev[data-v=pushups]'); await p.locator('#thist [data-act=testDel]').first().click(); await p.click('[data-dlg=ok]'); await p.waitForFunction(() => document.querySelectorAll('#thist .sk').length === 3); assert.deepEqual((JSON.parse(await ler(p))).tests[4].v, { pullups: 4, hrEnd: 160, shoulder: 121.5 }); await p.click('#modal [data-act=closeSheet]');
  await p.click('.tev[data-v=kneeR]'); await p.locator('#thist [data-act=testDel]').first().click(); await p.click('[data-dlg=ok]'); await p.waitForFunction(() => S.tests.length === 5); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); passo('apaga só o valor errado, depois de confirmar');

  // v1.23: plano de melhoria
  p = await abrir({ [KEY]: JSON.stringify(bons(2)) });
  const pl = await p.evaluate(() => {
    const T = (v, n = 0) => { S.tests = [{ id: 't', date: addDays(today(), -n), v }]; }, foto = (view, m, n = 0) => ({ id: 'f' + view + n, date: addDays(today(), -n), view, m }), ids = (P) => P.now.map((x) => x.a.id), exs = (P) => P.now.flatMap((x) => x.ex.map((e) => e.id)), o = {};
    S.tests = []; S.posture = []; o.vazio = [planoOf(), planoEx('forca').length, buildPlano(15)];
    T({ pushups: 10 }); o.um = [ids(planoOf()), planoOf().falta.length]; T({ pushups: 10 }, 60); o.velho = planoOf();
    T({ pushups: 4, pullups: 1, plank: 15, reach: -12, kneeR: 9, kneeL: 5, rope: 70, wall: 7 });
    for (const g of ['forca', 'flex', 'postura', 'resist', 'exame']) { S.profile.goals = [g]; o[g] = ids(planoOf()); } S.profile.goals = ['forca'];
    o.corpo = exs(planoOf([])); o.tudo = exs(planoOf(KITALL)); o.varia = planoOf().now.map((x) => x.ex[0].n);
    S.profile.goals = ['flex']; o.lado = buildPlano(20).filter((s) => s.ex === 'calfWall' && s.kind === 'work').map((s) => s.label.split(' ').pop())[0];
    T({ pushups: 4, aches: 5 }); S.profile.goals = ['forca']; o.dores = [buildPlano(15), planoEx('forca').length, planoBonus('forca', planoOf())];
    T({ pushups: 30, pullups: 12, plank: 90, reach: 3, kneeR: 12, kneeL: 12, rope: 140, wall: 0 }); o.bem = [planoOf().now.length, planoOf().ok.length, buildPlano(15)];
    S.tests = []; const front = { shTilt: 7, hipTilt: 0, headTilt: 1, shift: 0 }, side = { neck: 25, trunk: 1, hipOff: 1, shOff: 1, earOff: 1, kneeOff: 1 }; S.posture = [foto('front', front), foto('side', side)]; const P = planoOf(); o.foto = [ids(P), P.now.map((x) => x.r.foto)];
    S.posture = [foto('front', front, 28), foto('front', front), foto('side', side, 28), foto('side', side)]; o.duas = planoOf().now.map((x) => x.r.foto); S.posture = [];
    T({ pushups: 4, plank: 15 }); S.sessions.push({ id: 'dor', date: today(), minutes: 20, title: 'x', pain: 'forte', rpe: 5 }); o.dor = [/planoGo/.test(planoCard('hoje')), /dor forte/.test(planoCard('hoje'))]; S.sessions.pop();
    o.maus = []; const V = [null, 0, 3, 9, 25, 100, -9]; let n = 7; const rnd = () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let i = 0; i < 300; i++) { S.tests = [40, 10].map((d, j) => ({ id: 'r' + j, date: addDays(today(), -d), v: Object.fromEntries(TESTS.map((t) => [t[0], V[Math.floor(rnd() * V.length)]]).filter((x) => x[1] != null)) })); S.posture = rnd() < .5 ? [foto('side', side)] : []; S.profile.goals = GOALS.map((g) => g[0]).filter(() => rnd() < .3).slice(0, 5); const kit = KITALL.filter(() => rnd() < .5); S.profile.kit = kit;
      const P = planoOf(); for (const h of [planoCard('hoje'), P ? planoSheet() : '']) if (/undefined|NaN|\bnull\b/.test(h)) o.maus.push('texto ' + i);
      if (P && P.now.some((x) => !x.ex.length || x.ex.some((e) => e.id !== 'rope' && !canDo(e.id, kit)))) o.maus.push('material ' + i);
      for (const m of [10, 15, 20, 30]) { const st = buildPlano(m, kit); if (st && (st.some((s) => !(s.secs > 0) || !s.label) || sumSecs(st) > m * 60 + 60 || !st.some((s) => s.kind === 'work'))) o.maus.push('treino ' + i + '/' + m + '/' + sumSecs(st)); }
      for (const f of ['forcaA', 'forcaB', 'mobilidade']) for (const m of [5, 20, 45]) if (sumSecs(buildWorkout(m, f, 2, () => 0, kit)) !== m * 60 && f === 'mobilidade') o.maus.push('dia ' + f + m); }
    return o; });
  assert.deepEqual(pl.vazio, [null, 0, null]); assert.deepEqual(pl.um, [['empurrar'], 8]); assert.equal(pl.velho, null); passo('plano de melhoria: funciona com um só teste e ignora valores com mais de 8 semanas');
  assert.deepEqual(pl.forca.sort(), ['empurrar', 'puxar']); assert.deepEqual(pl.flex.sort(), ['posterior', 'tornozelo']); assert.equal(pl.postura[0], 'postura'); assert.equal(pl.resist[0], 'folego'); assert.equal(pl.exame[0], 'tronco'); passo('os objetivos mudam por onde o plano começa');
  assert.deepEqual(pl.corpo.sort(), ['pushup', 'superman']); assert.ok(pl.tudo.includes('pullup')); assert.ok(pl.varia.includes('Flexões com as mãos num banco')); assert.equal(pl.lado, 'esquerdo'); passo('os exercícios respeitam o material, o nível e o lado mais curto');
  assert.deepEqual(pl.dores, [null, 0, 0]); assert.deepEqual(pl.dor, [false, true]); assert.deepEqual(pl.bem, [0, 7, null]); assert.deepEqual(pl.foto, [['postura', 'alinhar'], [true, true]]); assert.deepEqual(pl.duas, [false, false]); assert.deepEqual(pl.maus, []); passo('a dor trava o plano, uma só foto fica por confirmar e 300 perfis dão planos válidos');
  const plS = { ...bons(2), profile: { ...bons().profile, beltDate: dia(280), themeSet: true, goals: ['exame', 'forca', 'postura'], avail: [30, 30, 30, 30, 30, 30, 30] }, tests: [{ id: 'a', date: dia(5), v: { pushups: 12, pullups: 2, plank: 40, rope: 95, kneeR: 9, kneeL: 6.5, reach: -5.5, wall: 4, weight: 78 } }], posture: [{ id: 'f', date: dia(5), view: 'side', m: { neck: 18, trunk: 3, earOff: 7, shOff: 2, hipOff: 1, kneeOff: 1 } }, { id: 'g', date: dia(5), view: 'front', m: { shTilt: 1, hipTilt: 1, headTilt: 1, shift: 0 } }] };
  p = await abrir({ [KEY]: JSON.stringify(plS) }); assert.match(await p.textContent('#melhoria'), /1\. .*Próxima meta.*2\. /s); if (process.env.ECRAS) await p.locator('#melhoria').screenshot({ path: process.env.ECRAS + '/plano_hoje.png' });
  await p.click('#melhoria [data-act=planoOpen]'); const cabe = () => p.evaluate(() => { const m = document.querySelector('.modal>div'); return m.scrollWidth <= m.clientWidth; }); assert.ok(await cabe()); assert.match(await p.textContent('#plano'), /Por onde começar.*Conta para: passar no próximo exame.*A sequência.*Agora, até.*A seguir.*Mais à frente.*cinto verde.*O que dizem os teus resultados.*não é um diagnóstico/s);
  if (process.env.ECRAS) { await p.locator('#plano details').evaluate((d) => { d.open = true; }); const a = await p.evaluate(() => { const m = document.querySelector('.modal>div'); m.style.maxHeight = 'none'; return m.scrollHeight; }); await p.setViewportSize({ width: 390, height: a + 20 }); await p.screenshot({ path: process.env.ECRAS + '/plano_folha.png' }); await p.setViewportSize({ width: 390, height: 844 }); await p.evaluate(() => { document.querySelector('.modal>div').style.maxHeight = ''; }); }
  await p.locator('#plano [data-act=tech]').first().click(); await p.click('#modal [data-act=sheetClose]'); assert.ok(await p.locator('#plano').isVisible()); passo('o plano explica a leitura, a prioridade e as etapas, e volta ao mesmo sítio');
  await p.locator('#plano [data-act=planoGo]').click(); assert.match(await p.evaluate(() => R.meta.title), /^Plano de melhoria · \d+ min$/); await p.evaluate(() => finishRun()); await p.click('[data-act=runFinish]'); await p.click('[data-act=ck][data-k=rpe][data-v="5"]'); await p.click('[data-act=fbSave]'); await fechar(); assert.match((await sess()).at(-1).title, /^Plano de melhoria/); assert.ok(['forca', 'mob', 'cond'].includes((await sess()).at(-1).cat));
  await p.click('nav button[data-v=registo]'); assert.ok(await p.locator('#melhoria').isVisible()); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.equal(JSON.parse(await ler(p)).v, 1); passo('treinar o plano fica registado e nada muda no formato dos dados');

  // v1.24: objetivos novos, até 5, por ordem
  const p30 = [30, 30, 30, 30, 30, 30, 30], obj = (goals, x) => ({ [KEY]: JSON.stringify({ ...bons(2), profile: { ...bons().profile, themeSet: true, testSnooze: '2099-01-01', goals, avail: p30, ...x } }) });
  p = await abrir(obj(['exame', 'forca', 'postura']));
  const g24 = await p.evaluate(() => {
    const o = {}, sess = (n, cat, title) => ({ id: 'x' + n + cat, date: addDays(today(), -n), minutes: 30, cat, title: title || 'T' }), ex = (f, kit = KITALL, m = 45) => [...new Set(buildWorkout(m, f, 2, () => 0, kit).filter((x) => x.kind === 'work').map((x) => x.ex))];
    S.classes = []; S.profile.beltDate = ''; S.tests = []; S.sessions = [];
    const G = (...g) => { S.profile.goals = g; }, sim = (n) => { const r = []; S.sessions = []; for (let d = n; d > 0; d--) { const real = today, x = recommend(-d); r.push(x.focus); S.sessions.push({ id: 'd' + d, date: addDays(today(), -d), minutes: 30, cat: focusCat(x.focus), title: FOCUSNAME[x.focus] }); } S.sessions = []; return r; };
    G('forca'); const base = ['forcaA', 'forcaB'].flatMap((f) => ex(f)); G('gluteos'); o.glu = ['forcaA', 'forcaB'].map((f) => ex(f)); o.gluCorpo = ['forcaA', 'forcaB'].map((f) => ex(f, [])); o.gluHalt = ['forcaA', 'forcaB'].map((f) => ex(f, ['halt'])); o.gluCurto = ex('forcaA', KITALL, 20); o.base = base.includes('bridge') && base.includes('bridge1');
    G('potencia'); o.pot = ex('forcaB'); G('altos'); o.altos = ex('mobilidade', KITALL, 10).slice(0, 3); G('massa'); o.dica = buildWorkout(20, 'forcaA', 2, () => 0).some((x) => /mais 1 ou 2/.test(x.cue)); G('forca'); o.semDica = buildWorkout(20, 'forcaA', 2, () => 0).some((x) => /mais 1 ou 2/.test(x.cue));
    o.sims = {}; for (const g of [['defesa'], ['tecnica'], ['altos', 'tecnica'], ['combate'], ['forca', 'gluteos', 'massa', 'potencia'], ['massa'], ['gluteos', 'exame', 'forca']]) { G(...g); o.sims[g.join()] = sim(28); }
    /* a ordem conta: com os mesmos objetivos, o primeiro manda */
    G('gluteos', 'flex', 'resist', 'tecnica', 'postura'); o.o1 = recommend().cat; G('flex', 'gluteos', 'resist', 'tecnica', 'postura'); const sc1 = recommend().scores; o.o2 = sc1.mob > sc1.forca; G('tecnica', 'flex', 'gluteos', 'forca', 'massa'); const s2 = recommend().scores; o.o3 = s2.forca < s2.mob + .5; 
    /* perto do exame, a lista alterna com o foco; nas últimas 2 semanas só a lista */
    const ss = [sess(2, 'kick', FOCUSNAME.exame), sess(4, 'kick', FOCUSNAME.defesa)]; G('defesa', 'exame'); o.ex = [focusOf('kick', ss, true), focusOf('kick', ss.map((x, i) => ({ ...x, date: addDays(today(), i ? -1 : -9) })), true), focusOf('kick', ss, true, today(), true)]; G('exame', 'forca'); o.ex.push(focusOf('kick', ss, true));
    /* plano: sem o teste diz o que falta; com ele, a zona dos glúteos entra primeiro */
    const T = (v) => { S.tests = [{ id: 't', date: today(), v }]; }; G('gluteos'); T({ pushups: 10 }); o.falta = /falta o teste “Ponte numa perna”/.test(planoCard('hoje')); T({ pushups: 4, pullups: 1, bridge: 5 }); o.zona = planoOf().now[0].a.id; o.niveis = [5, 10, 20].map((v) => { T({ bridge: v }); const z = planoOf().L.find((x) => x.a.id === 'gluteos'); return [z.r.nv, ...z.ex.map((e) => e.id)].join(); }); o.semFalta = /falta o teste/.test(planoCard('hoje'));
    /* justificação sem falhas em todos os objetivos, categorias e materiais */
    o.maus = []; S.tests = []; for (const g of GOALS) { if (!g[3].d || !g[3].g) o.maus.push(g[0]); G(g[0]); for (const f of Object.keys(FOCUSNAME)) { const h = whyPlan({ date: today(), mins: 20, why: [] }, f); if (/undefined|NaN|\bnull\b/.test(h)) o.maus.push(g[0] + f); } for (const k of g[3].kw || []) if (!KW.some((w) => w.id === k)) o.maus.push('kw ' + k); for (const e of g[3].ex || []) if (!EX[e]) o.maus.push('ex ' + e); if (!propFor([]).list.length) o.maus.push('prop ' + g[0]); }
    G('gluteos'); o.porque = goalWhy({ date: today(), mins: 30 }, 'forcaA'); o.prop = propFor([]).list.find(([w]) => catOf(w)[0] === 'forca')[0].id; return o; });
  assert.ok(g24.glu[0].includes('bridge') && g24.glu[0].includes('lunge') && g24.glu[1].includes('deadlift') && g24.glu[1].includes('bridge1')); assert.equal(g24.base, false); assert.ok(g24.gluCorpo[0].includes('bridge1') && g24.gluCorpo[0].includes('lungeBw')); assert.ok(g24.gluHalt[0].includes('bridge') && g24.gluHalt[1].includes('rdlDb')); assert.ok(g24.gluCurto.includes('bridge')); assert.equal(g24.prop, 'gl15'); assert.match(g24.porque, /Glúteos mais fortes: por isso entram afundo.*Krause Neto/s); passo('glúteos: ponte, afundos e peso morto entram nos treinos, conforme o material');
  assert.ok(g24.pot.includes('deadlift')); assert.deepEqual(g24.altos.slice().sort(), ['deepSquat', 'hamstring', 'hipFlexor']); assert.deepEqual([g24.dica, g24.semDica], [true, false]); const conta = (g, f) => g24.sims[g].filter((x) => f.includes(x)).length;
  assert.ok(conta('defesa', ['defesa']) > conta('defesa', ['maos']) && conta('defesa', ['defesa']) > conta('tecnica', ['defesa'])); assert.ok(conta('defesa', ['maos']) > 0); assert.ok(conta('altos,tecnica', ['pernas']) > conta('altos,tecnica', ['maos'])); assert.ok(conta('combate', ['condicao']) >= 5 && conta('combate', ['combos', 'defesa']) > conta('combate', ['maos', 'pernas']));
  for (const k in g24.sims) assert.ok(g24.sims[k].every((f, i, a) => !i || !(f.startsWith('forca') && a[i - 1].startsWith('forca'))), k); assert.ok(conta('massa', ['forcaA', 'forcaB']) >= 8); passo('cada objetivo novo muda os treinos e nunca há força em dois dias seguidos');
  assert.equal(g24.o1, 'forca'); assert.ok(g24.o2 && g24.o3); assert.deepEqual(g24.ex, ['defesa', 'exame', 'exame', 'exame']); assert.deepEqual([g24.falta, g24.semFalta, g24.zona], [true, false, 'gluteos']); assert.deepEqual(g24.niveis, ['2,bridge1,gobletSquat', '1,bridge1,lunge', '0,bridge,deadlift']); assert.deepEqual(g24.maus, []); passo('a ordem continua a contar, o exame não se perde e os glúteos entram no plano com o teste');
  if (process.env.SIMS) console.log(g24.sims);
  p = await abrir(obj(['exame', 'forca', 'postura'])); await p.click('nav button[data-v=mais]'); await p.click('#goalsMais [data-act=goalsEdit]'); const marcados = () => p.locator('[data-act=goalTog].on').allTextContents(); assert.deepEqual((await marcados()).sort(), ['1. Passar no próximo exame', '2. Força', '3. Postura']); assert.equal(await p.locator('#gFoco').count(), 0);
  if (process.env.ECRAS) await p.screenshot({ path: process.env.ECRAS + '/objetivos.png' });
  await p.click('[data-v=gluteos]'); assert.ok(await p.locator('#gFoco').count()); await p.click('[data-v=altos]'); await p.click('[data-v=massa]'); assert.equal((await marcados()).length, 5); assert.match(await p.textContent('#gMuda'), /Glúteos mais fortes.*Pontapés mais altos/s); assert.ok(await p.evaluate(() => { const m = document.querySelector('.modal>div'); return m.scrollWidth <= m.clientWidth; }));
  if (process.env.ECRAS) { await p.waitForTimeout(3000); await p.locator('#gFoco').evaluate((e) => e.scrollIntoView()); await p.screenshot({ path: process.env.ECRAS + '/objetivos5.png' }); }
  await p.click('[data-act=goalsSave]'); await p.reload(); assert.deepEqual((JSON.parse(await ler(p))).profile.goals, ['exame', 'forca', 'postura', 'gluteos', 'altos']); assert.equal(JSON.parse(await ler(p)).v, 1); passo('os objetivos guardados mantêm-se, escolhem-se até 5 e a app avisa quando o foco se divide');
  p = await abrir(obj(['gluteos'])); if (process.env.ECRAS) { await p.evaluate(() => { ui.focus = 'forcaA'; render(); }); await p.locator('.hero .why').evaluate((e) => { const d = e.closest('details'); if (d) d.open = true; e.scrollIntoView(); }); await p.screenshot({ path: process.env.ECRAS + '/gluteos.png' }); await p.evaluate(() => { S.tests = [{ id: 't', date: today(), v: { bridge: 6, pushups: 12 } }]; ui.focus = null; ui.sheet = { type: 'plano' }; sheet(); }); await p.screenshot({ path: process.env.ECRAS + '/plano.png' }); }

  // v1.26: passagem para uma versão nova, com a página guardada 10 minutos pelo navegador como no GitHub Pages
  { let vv = null; const s2 = http.createServer((q, r) => { const f = path.join(raiz, q.url.split('?')[0].replace(/\/$/, '/index.html')); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } let d = fs.readFileSync(f); if (vv && /(index\.html|sw\.js)$/.test(f)) d = Buffer.from(d.toString().replace(/APPV='[\d.]+'/, `APPV='${vv}'`).replace(/dojo-kick-v[\d.]+'/, `dojo-kick-v${vv}'`)); r.setHeader('content-type', tipos[path.extname(f)] || 'application/octet-stream'); r.setHeader('cache-control', 'max-age=600'); r.end(d); });
    await new Promise((r) => s2.listen(0, '127.0.0.1', r)); const u2 = 'http://127.0.0.1:' + s2.address().port + '/', c2 = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: +process.env.ESCALA || 1 }), q = await c2.newPage(); q.on('pageerror', (e) => erros.push(e.message));
    await q.goto(u2); await q.evaluate(() => { S.sessions.push({ id: 'z', date: today(), minutes: 20, title: 'z' }); save(); return navigator.serviceWorker.ready; }); await q.reload(); await q.waitForFunction(() => navigator.serviceWorker.controller); await q.waitForTimeout(300); assert.equal(await q.locator('#novaBtn').count(), 0);
    vv = '99.1'; await q.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await q.waitForSelector('#novaBtn'); if (process.env.ECRAS) await q.screenshot({ path: process.env.ECRAS + '/nova.png' }); assert.ok(await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await Promise.all([q.waitForNavigation(), q.click('#novaBtn')]); assert.equal(await q.evaluate(() => APPV), '99.1'); await q.waitForTimeout(300); assert.equal(await q.locator('#novaBtn').count(), 0); assert.equal(await q.evaluate(() => S.sessions.length), 1);
    vv = '99.2'; await q.goto(u2); assert.equal(await q.evaluate(() => APPV), '99.2'); await c2.close(); s2.closeAllConnections(); await new Promise((r) => s2.close(r)); passo('uma versão nova aparece logo ao abrir, e com a app aberta há um aviso para atualizar'); }

  // v1.25: sem "capture", o iPhone deixa escolher entre câmara, fotos e ficheiros
  p = await abrir({ [KEY]: JSON.stringify(bons()) }); await p.click('nav button[data-v=mais]'); assert.equal(await p.getAttribute('#vidfile', 'accept'), 'video/*,image/*'); assert.ok(!/<input[^>]*\scapture\b/.test(fs.readFileSync(path.join(raiz, 'index.html'), 'utf8')));
  if (process.env.ECRAS) { await p.locator('#vidfile').evaluate((e) => e.closest('.card').scrollIntoView({ block: 'center' })); await p.screenshot({ path: process.env.ECRAS + '/video.png' }); }
  await p.setInputFiles('#vidfile', { name: 'treino.mov', mimeType: 'video/quicktime', buffer: Buffer.from('video de teste') }); await p.fill('#vtag', 'circular'); assert.equal(await p.locator('.modal video').count(), 1); await p.click('[data-act=vidSave]'); await p.waitForFunction(() => S.videos.length === 1 && !ui.sheet);
  await p.reload(); assert.deepEqual(await p.evaluate(async () => { const v = S.videos[0], f = await IDB.get(v.id); return [v.tag, v.type, await f.text()]; }), ['circular', 'video/quicktime', 'video de teste']); passo('um vídeo escolhido do telemóvel abre, guarda-se e continua lá depois de fechar');

  p = await abrir({ [KEY]: JSON.stringify(bons(2)) }); await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForFunction(() => navigator.serviceWorker.controller);
  srv.closeAllConnections(); await new Promise((r) => srv.close(r)); await p.reload(); assert.equal(await p.evaluate(() => S.sessions.length), 2); passo('abre sem rede com os registos');
  assert.deepEqual(erros, []); passo('nenhum erro de código em todos os percursos'); await b.close();
})().catch((e) => { console.error('FALHOU: ' + e.stack); process.exit(1); });
