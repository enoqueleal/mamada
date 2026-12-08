import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dur, clock, hm, dayKey, dayName, localInput, esc, feedData, legacyToFeed, timerId, lastSide, nextSide, csvRows, csvText } from '../../web/js/util.js';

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
  assert.deepEqual(Object.keys(d).sort(), ['by', 'byUid', 'end', 'last', 'ml', 'note', 'side', 'start', 'switched']);
  assert.equal(d.note.length, 300);
  assert.equal(d.by.length, 40);
  assert.equal(d.last, null);
  assert.equal(d.end, null);
  assert.equal(d.switched, false);
  assert.equal(feedData({ start: 1, side: 'A', last: 'D' }).last, 'D');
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
    { start: at(2026, 12, 8, 9, 0), end: null, side: 'M', ml: 90, by: 'Pedro', note: '' },
  ]);
  assert.deepEqual(rows[0], ['data', 'inicio', 'fim', 'duracao_min', 'tipo', 'ml', 'quem', 'observacao']);
  assert.deepEqual(rows[1].slice(1), ['07:00', '07:15', 15, 'Esquerdo', '', 'Ana', 'disse "oi"']);
  assert.deepEqual(rows[2].slice(1), ['09:00', '', '', 'Mamadeira', 90, 'Pedro', '']);
  const txt = csvText(rows);
  assert.ok(txt.startsWith('﻿"data";"inicio"'));
  assert.ok(txt.includes('"disse ""oi"""'));
  assert.equal(txt.split('\r\n').length, 3);
});

test('importação: mantém os campos, ganha byUid e descarta o resto', () => {
  const antiga = { start: 1, end: 2, side: 'A', ml: null, note: 'oi', by: 'Ana', switched: true, last: 'D', extra: 'x' };
  assert.deepEqual(legacyToFeed(antiga, 'uid-ana'),
    { start: 1, end: 2, side: 'A', ml: null, note: 'oi', by: 'Ana', byUid: 'uid-ana', switched: true, last: 'D' });
  const semLast = legacyToFeed({ start: 1, end: null, side: 'M', ml: 90, note: '', by: 'Pedro', switched: false }, 'u');
  assert.equal(semLast.last, null);
  assert.equal(semLast.ml, 90);
});
