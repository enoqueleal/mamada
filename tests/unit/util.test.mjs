import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dur, clock, hm, dayKey, dayName, localInput, esc, feedData, timerId, lastSide, nextSide, csvRows, csvText, suggestedMilk, burpText, mlToday } from '../../web/js/util.js';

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
