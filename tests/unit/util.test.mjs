import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dur, clock, hm, dayKey, dayName, localInput, esc, feedData, timerId, lastSide, nextSide, csvRows, csvText, suggestedMilk, burpText, mlToday, daySummary, dayTitle, dayShort, dayRange, dayListTitle, moveTarget } from '../../web/js/util.js';

const MIN = 60000;
const at = (y, mo, d, h = 0, mi = 0) => new Date(y, mo - 1, d, h, mi).getTime();

test('dur: minutos e horas', () => {
  assert.equal(dur(0), '0 min');
  assert.equal(dur(59 * MIN + 59000), '59 min');
  assert.equal(dur(60 * MIN), '1h00');
  assert.equal(dur(85 * MIN), '1h25');
  assert.equal(dur(-5 * MIN), '0 min');
});

test('clock: minutos:segundos e depois horas', () => {
  assert.equal(clock(0), '0:00');
  assert.equal(clock(9 * MIN + 5000), '9:05');
  assert.equal(clock(70 * MIN), '1h10');
});

test('hm e localInput no horário do aparelho', () => {
  assert.equal(hm(at(2026, 12, 8, 7, 5)), '07:05');
  assert.equal(localInput(at(2026, 12, 8, 7, 5)), '2026-12-08T07:05');
});

test('dayKey separa os dias', () => {
  assert.equal(dayKey(at(2026, 12, 8, 0, 0)), dayKey(at(2026, 12, 8, 23, 59)));
  assert.notEqual(dayKey(at(2026, 12, 8, 23, 59)), dayKey(at(2026, 12, 9, 0, 0)));
});

test('dayName: Hoje, Ontem e data', () => {
  const hoje = at(2026, 12, 8, 12);
  assert.equal(dayName(at(2026, 12, 8, 1), hoje), 'Hoje');
  assert.equal(dayName(at(2026, 12, 7, 23), hoje), 'Ontem');
  assert.match(dayName(at(2026, 12, 1, 10), hoje), /1/);
});

test('esc escapa HTML', () => {
  assert.equal(esc('<b a="1">&\'</b>'), '&lt;b a=&quot;1&quot;&gt;&amp;&#39;&lt;/b&gt;');
  assert.equal(esc(null), '');
});

test('feedData: campos fixos, limites e last só E ou D', () => {
  const d = feedData({ start: 1, side: 'A', note: 'x'.repeat(400), by: 'y'.repeat(50), last: 'A', extra: 1 });
  assert.deepEqual(Object.keys(d).sort(), ['burped', 'by', 'byUid', 'end', 'last', 'milk', 'ml', 'note', 'side', 'start', 'switched']);
  assert.equal(d.note.length, 300);
  assert.equal(d.by.length, 40);
  assert.equal(d.last, null);
  assert.equal(d.end, null);
  assert.equal(d.switched, false);
  assert.equal(feedData({ start: 1, side: 'A', last: 'D' }).last, 'D');
});

test('feedData: arrotou com três estados e leite só na mamadeira', () => {
  assert.equal(feedData({ start: 1, side: 'E' }).burped, null);
  assert.equal(feedData({ start: 1, side: 'E', burped: false }).burped, false);
  assert.equal(feedData({ start: 1, side: 'E', burped: 'sim' }).burped, null);
  assert.equal(feedData({ start: 1, side: 'M', milk: 'formula' }).milk, 'formula');
  assert.equal(feedData({ start: 1, side: 'D', milk: 'formula' }).milk, null);
  assert.equal(feedData({ start: 1, side: 'M', milk: 'misto' }).milk, null);
  assert.equal(burpText(true), 'arrotou');
  assert.equal(burpText(false), 'não arrotou');
  assert.equal(burpText(null), '');
});

test('ml do dia: só mamadeiras de hoje, com divisão por leite', () => {
  const now = at(2026, 12, 9, 15, 0);
  const feeds = [
    { start: at(2026, 12, 9, 14, 0), side: 'M', ml: 90, milk: 'formula' },
    { start: at(2026, 12, 9, 10, 0), side: 'E', ml: null },
    { start: at(2026, 12, 9, 8, 0), side: 'M', ml: 60, milk: 'breast' },
    { start: at(2026, 12, 9, 0, 0), side: 'M', ml: 30, milk: null },          // meia-noite: conta, sem tipo
    { start: at(2026, 12, 8, 23, 30), side: 'M', ml: 120, milk: 'breast' },  // ontem: não conta
  ];
  assert.deepEqual(mlToday(feeds, now), { total: 180, breast: 60, formula: 90 });
  assert.deepEqual(mlToday([], now), { total: 0, breast: 0, formula: 0 });
});

test('leite sugerido: a mamadeira mais recente com tipo', () => {
  assert.equal(suggestedMilk([]), null);
  assert.equal(suggestedMilk([{ side: 'E' }, { side: 'M', milk: null }]), null);
  assert.equal(suggestedMilk([{ side: 'M', milk: null }, { side: 'E' }, { side: 'M', milk: 'formula' }, { side: 'M', milk: 'breast' }]), 'formula');
});

test('timerId é o mesmo para o mesmo início', () => {
  assert.equal(timerId(1765180800000), 't1765180800000');
});

test('nextSide e lastSide', () => {
  assert.equal(nextSide([]), null);
  assert.equal(nextSide([{ side: 'E' }]), 'D');
  assert.equal(nextSide([{ side: 'D' }]), 'E');
  // Mamadeira é ignorada: vale a última mamada no peito.
  assert.equal(nextSide([{ side: 'M' }, { side: 'E' }]), 'D');
  // Com troca: começa pelo lado em que terminou.
  assert.equal(nextSide([{ side: 'A', last: 'E' }]), 'E');
  assert.equal(nextSide([{ side: 'A', last: null }]), null);
  assert.equal(lastSide([{ side: 'A', last: null }]), 'A');
  assert.equal(lastSide([{ side: 'A', last: 'D' }]), 'D');
  assert.equal(lastSide([{ side: 'M' }]), null);
});

test('CSV: cabeçalho, linhas e aspas', () => {
  const rows = csvRows([
    { start: at(2026, 12, 8, 7, 0), end: at(2026, 12, 8, 7, 15), side: 'E', ml: null, by: 'Ana', note: 'disse "oi"' },
    { start: at(2026, 12, 8, 9, 0), end: null, side: 'M', ml: 90, milk: 'formula', burped: true, by: 'Pedro', note: '' },
  ]);
  assert.deepEqual(rows[0], ['data', 'inicio', 'fim', 'duracao_min', 'tipo', 'ml', 'leite', 'arrotou', 'quem', 'observacao']);
  assert.deepEqual(rows[1].slice(1), ['07:00', '07:15', 15, 'Esquerdo', '', '', '', 'Ana', 'disse "oi"']);
  assert.deepEqual(rows[2].slice(1), ['09:00', '', '', 'Mamadeira', 90, 'fórmula', 'sim', 'Pedro', '']);
  const txt = csvText(rows);
  assert.ok(txt.startsWith('﻿"data";"inicio"'));
  assert.ok(txt.includes('"disse ""oi"""'));
  assert.equal(txt.split('\r\n').length, 3);
});

test('crescimento: números com vírgula, validação e conversão', async () => {
  const { parseNum, growthInput } = await import('../../web/js/util.js');
  assert.equal(parseNum('4,88'), 4.88); assert.equal(parseNum(''), null); assert.ok(Number.isNaN(parseNum('4,8,8')));
  const opt = { birth: '2026-10-01', today: new Date(2026, 11, 9) };
  assert.deepEqual(growthInput({ date: '2026-12-05', kg: '4,88', length: '55.5', head: '38' }, opt).data,
    { date: '2026-12-05', weightG: 4880, lengthCm: 55.5, headCm: 38 });
  assert.deepEqual(growthInput({ date: '2026-12-05', kg: '', length: '', head: '38,04' }, opt).data,
    { date: '2026-12-05', weightG: null, lengthCm: null, headCm: 38 });
  const err = o => growthInput({ date: '2026-12-05', kg: '', length: '', head: '', ...o }, opt).error;
  assert.equal(err({}), 'Informe pelo menos uma medida');
  assert.equal(err({ kg: '4820' }), 'O peso deve ficar entre 0,5 e 30 kg (ex.: 4,82)');
  assert.equal(err({ kg: 'abc' }), 'O peso deve ficar entre 0,5 e 30 kg (ex.: 4,82)');
  assert.equal(err({ length: '130' }), 'O comprimento deve ficar entre 25 e 120 cm');
  assert.equal(err({ head: '19' }), 'O perímetro da cabeça deve ficar entre 20 e 60 cm');
  assert.equal(err({ kg: '4', date: '' }), 'Informe a data');
  assert.equal(err({ kg: '4', date: '2026-12-10' }), 'A data não pode estar no futuro');
  assert.equal(err({ kg: '4', date: '2026-09-20' }), 'A data não pode ser antes do nascimento');
});

test('crescimento: resumo, variação, idade e formatação', async () => {
  const { sortGrowth, weightDeltas, growthSummary, ageAt, fmtKg, fmtCm, fmtDelta } = await import('../../web/js/util.js');
  const list = sortGrowth([
    { id: 'a', date: '2026-11-28', weightG: 4700, lengthCm: 54, headCm: null, createdAt: 1 },
    { id: 'b', date: '2026-12-05', weightG: 4880, lengthCm: null, headCm: 38, createdAt: 2 },
    { id: 'c', date: '2026-12-05', weightG: null, lengthCm: null, headCm: 38.2, createdAt: 3 },
    { id: 'n', date: '2026-10-01', weightG: 3250, lengthCm: 49, headCm: null, createdAt: 0 },
  ]);
  assert.deepEqual(list.map(x => x.id), ['c', 'b', 'a', 'n']);
  assert.deepEqual(weightDeltas(list), { b: 180, a: 1450 });
  const s = growthSummary(list);
  assert.equal(s.weight.id, 'b'); assert.equal(s.gain, '+180 g em 7 dias · 26 g/dia');
  assert.equal(s.length.id, 'a'); assert.equal(s.head.id, 'c');
  assert.equal(growthSummary([]).weight, null);
  assert.equal(ageAt('2026-10-01', '2026-12-05'), '9 semanas e 2 dias');
  assert.equal(ageAt('2026-10-01', '2026-10-01'), 'Nascimento');
  assert.equal(fmtKg(4880), '4,880 kg'); assert.equal(fmtCm(38), '38,0 cm'); assert.equal(fmtDelta(-40), '−40 g');
});

test('resumo de um dia: hoje (24 h) e dia anterior (o próprio dia)', () => {
  const now = at(2026, 12, 9, 7, 0);
  const m = (d, h, o = {}) => ({ start: at(2026, 12, d, h, 0), end: at(2026, 12, d, h, 15), side: 'E', ...o });
  const feeds = [
    m(9, 6), m(9, 4, { side: 'M', end: null, ml: 90, milk: 'formula' }),
    m(8, 22), m(8, 13, { side: 'M', end: null, ml: 150, milk: 'breast' }), m(8, 1),
    m(7, 10),
  ].sort((a, b) => b.start - a.start);
  const today = daySummary(feeds, now, now);
  assert.equal(today.count, 2); assert.equal(today.breastMs, 15 * 60000); assert.equal(today.ml.total, 90);
  assert.equal(today.interval, 17 * 3600e3 / 3);   // 13:00 (ontem), 22:00, 04:00, 06:00 nas últimas 24 h → 17h/3
  const y = daySummary(feeds, at(2026, 12, 8, 12, 0), now);
  assert.equal(y.count, 3); assert.equal(y.breastMs, 30 * 60000);
  assert.deepEqual(y.ml, { total: 150, breast: 150, formula: 0 });
  assert.equal(y.interval, 10.5 * 3600e3);    // 01:00 a 22:00, 3 mamadas
  assert.equal(daySummary(feeds, at(2026, 12, 7, 12, 0), now).interval, null);
  assert.equal(daySummary(feeds, at(2026, 12, 3, 12, 0), now).count, 0);
});

test('títulos do resumo e rótulos das barras', () => {
  const now = at(2026, 12, 9, 7, 0);
  assert.equal(dayTitle(now, now), 'Hoje');
  assert.equal(dayTitle(at(2026, 12, 8, 12, 0), now), 'Ontem');
  assert.equal(dayTitle(at(2026, 12, 3, 12, 0), now), 'Quinta, 3 de dez.');
  assert.equal(dayShort(now, now), 'hoje');
  assert.equal(dayShort(at(2026, 12, 3, 12, 0), now), 'qui');
});

test('dayRange: mamadas de um dia numa lista decrescente', () => {
  const list = [at(2026,12,9,8), at(2026,12,9,2), at(2026,12,8,22), at(2026,12,8,13), at(2026,12,8,1), at(2026,12,7,22,30)].map(start => ({ start }));
  assert.deepEqual(dayRange(list, dayKey(at(2026,12,8,12))), { from: 2, count: 3 });
  assert.deepEqual(dayRange(list, dayKey(at(2026,12,9,12))), { from: 0, count: 2 });
  assert.deepEqual(dayRange(list, dayKey(at(2026,12,5,12))), { from: 0, count: 0 });
  // a seguinte ao fim do dia é a anterior da primeira mamada do dia (para o "+após a anterior")
  const r = dayRange(list, dayKey(at(2026,12,8,12)));
  assert.equal(list[r.from + r.count].start, at(2026,12,7,22,30));
});

test('dayListTitle', () => {
  const now = at(2026, 12, 9, 15);
  assert.equal(dayListTitle(at(2026, 12, 8, 12), now), 'Mamadas de ontem');
  assert.equal(dayListTitle(at(2026, 12, 3, 12), now), 'Mamadas de quinta, 3 de dez.');
});

test('moveTarget: endereço antigo leva ao domínio do app', () => {
  const D = 'web.babyevolution.app', old = 'mamadas-67dc5.web.app';
  assert.equal(moveTarget({ host: old, domain: D, path: '/', search: '' }), 'https://web.babyevolution.app/?mudou=1');
  assert.equal(moveTarget({ host: 'mamadas-67dc5.firebaseapp.com', domain: D }), 'https://web.babyevolution.app/?mudou=1');
  // atalho do ícone e fragmento
  assert.equal(moveTarget({ host: old, domain: D, path: '/', search: '?acao=mamadeira', hash: '#x' }),
    'https://web.babyevolution.app/?acao=mamadeira&mudou=1#x');
  // convite guardado no aparelho, quando não está no endereço
  assert.equal(moveTarget({ host: old, domain: D, invite: 'ABC123' }), 'https://web.babyevolution.app/?mudou=1&convite=ABC123');
  assert.equal(moveTarget({ host: old, domain: D, search: '?convite=XYZ', invite: 'ABC123' }),
    'https://web.babyevolution.app/?convite=XYZ&mudou=1');
  // página de privacidade
  assert.equal(moveTarget({ host: old, domain: D, path: '/privacidade.html' }), 'https://web.babyevolution.app/privacidade.html?mudou=1');
});

test('moveTarget: quando não muda', () => {
  const D = 'web.babyevolution.app';
  assert.equal(moveTarget({ host: 'mamadas-67dc5.web.app', domain: null }), null);   // sem APP_DOMAIN
  assert.equal(moveTarget({ host: D, domain: D }), null);                             // já no domínio
  assert.equal(moveTarget({ host: 'localhost', domain: D }), null);                   // emuladores
  assert.equal(moveTarget({ host: '127.0.0.1', domain: D }), null);
  assert.equal(moveTarget({ host: 'mamadas-67dc5.web.app', domain: 'evil.com/x?' }), null);   // domínio malformado
});
