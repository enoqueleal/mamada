import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setLanguage } from '../../web/js/i18n.js';
import { setUnits, units, fmtVol, parseVol, volInput, fmtWeight, weightInput, fmtWeightDelta, fmtPerDay, fmtLen, lenInput, parseLen, chartConv, chartUnit } from '../../web/js/units.js';
import { growthInput, growthSummary, csvRows, csvText, csvName, hm, dur, dayTitle, ddmm, brDate, babyAge, percentileText, dayListTitle } from '../../web/js/util.js';

// Roda fn em inglês e/ou unidades americanas, e volta ao padrão (português, sem escolha).
const as = (lang, u, fn) => { setLanguage(lang); setUnits(u); try { fn() } finally { setLanguage('pt'); setUnits(null) } };
const at = (y, m, d, h = 12, mi = 0) => new Date(y, m - 1, d, h, mi).getTime();

test('unidades: padrão pelo idioma, escolha vale mais', () => {
  assert.equal(units(), 'metric');
  as('en', null, () => assert.equal(units(), 'us'));
  as('en', 'metric', () => assert.equal(units(), 'metric'));
  as('pt', 'us', () => assert.equal(units(), 'us'));
});

test('mamadeira em onças: ida e volta', () => {
  as('en', 'us', () => {
    assert.equal(parseVol('4'), 118);
    assert.equal(fmtVol(118), '4 oz');
    assert.equal(volInput(118), '4');
    assert.equal(fmtVol(75), '2.5 oz');
    assert.equal(parseVol('16.9'), 500);
    assert.ok(Number.isNaN(parseVol('17')));
    assert.equal(parseVol(''), null);
  });
  as('pt', 'us', () => assert.equal(fmtVol(75), '2,5 oz'));
  assert.equal(fmtVol(90), '90 ml');
  assert.equal(parseVol('90'), 90);
  assert.ok(Number.isNaN(parseVol('501')));
});

test('peso em libras e onças', () => {
  as('en', 'us', () => {
    assert.equal(fmtWeight(4880), '10 lb 12 oz');
    assert.equal(fmtWeight(3629), '8 lb');               // 128,0 oz
    assert.equal(fmtWeightDelta(180), '+6.3 oz');
    assert.equal(fmtPerDay(180 / 7), '0.9 oz');
    assert.deepEqual(weightInput(4880), { kg: '', lb: '10', oz: '12.1' });
    const r = growthInput({ date: '2026-12-05', lb: '10', oz: '12', length: '', head: '' }, { birth: '2026-10-01', today: new Date(2026, 11, 8) });
    assert.equal(r.data.weightG, 4876);
    const err = o => growthInput({ date: '2026-12-05', lb: '', oz: '', length: '', head: '', ...o }, { birth: '2026-10-01', today: new Date(2026, 11, 8) }).error;
    assert.equal(err({ oz: '172' }), 'Ounces must be between 0 and 15.9');
    assert.equal(err({ lb: '1', oz: '0' }), 'Weight must be between 1 lb 2 oz and 66 lb');
    assert.equal(err({ length: '50' }), 'Length must be between 9.9 and 47.2 in');
    assert.equal(err({ head: '5' }), 'Head circumference must be between 7.9 and 23.6 in');
  });
  assert.equal(fmtWeight(4880), '4,880 kg');
});

test('comprimento em polegadas: ida e volta', () => {
  as('en', 'us', () => {
    assert.equal(parseLen('21.5'), 54.6);
    assert.equal(fmtLen(54.6), '21.5 in');
    assert.equal(lenInput(54.6), '21.5');
    assert.equal(chartUnit('weight'), 'lb');
    assert.ok(Math.abs(chartConv('weight', 4.88) - 10.758) < 0.01);
  });
  as('en', 'metric', () => assert.equal(fmtLen(55.5), '55.5 cm'));
});

test('resumo do crescimento em onças', () => {
  as('en', 'us', () => {
    const s = growthSummary([{ id: 'b', date: '2026-12-05', weightG: 4880 }, { id: 'a', date: '2026-11-28', weightG: 4700 }]);
    assert.equal(s.gain, '+6.3 oz in 7 days · 0.9 oz/day');
  });
  const s = growthSummary([{ id: 'b', date: '2026-12-05', weightG: 4880 }, { id: 'a', date: '2026-11-28', weightG: 4700 }]);
  assert.equal(s.gain, '+180 g em 7 dias · 26 g/dia');
});

test('formatos em inglês', () => {
  as('en', null, () => {
    assert.equal(hm(at(2026, 12, 8, 15, 45)).replace(/\s/g, ' '), '3:45 PM');
    assert.equal(dur(180 * 60000), '3h 00m');
    assert.equal(dur(35 * 60000), '35 min');
    assert.equal(dayTitle(at(2026, 12, 8), at(2026, 12, 8)), 'Today');
    assert.equal(dayTitle(at(2026, 12, 3), at(2026, 12, 8)), 'Thursday, Dec 3');
    assert.equal(dayListTitle(at(2026, 12, 7), at(2026, 12, 8)), "Yesterday's feeds");
    assert.equal(ddmm(at(2026, 12, 5)), 'Dec 5');
    assert.equal(brDate('2026-12-05'), 'Dec 5, 2026');
    assert.equal(babyAge('2026-10-01', new Date(2026, 11, 5)), '9 weeks and 2 days');
    assert.equal(babyAge('2026-12-07', new Date(2026, 11, 8)), '1 day');
    assert.equal(percentileText(21.4), '21st percentile');
    assert.equal(percentileText(0.3), 'below the 1st percentile');
  });
});

test('CSV em inglês e unidades americanas', () => {
  as('en', 'us', () => {
    const rows = csvRows([{ start: at(2026, 12, 5, 15, 45), end: null, side: 'M', ml: 118, milk: 'formula', burped: true, by: 'Pedro', note: '' }]);
    assert.deepEqual(rows[0], ['date', 'start', 'end', 'duration_min', 'type', 'oz', 'milk', 'burped', 'by', 'note']);
    assert.deepEqual(rows[1], ['2026-12-05', '15:45', '', '', 'Bottle', '4.0', 'formula', 'yes', 'Pedro', '']);
    assert.ok(csvText(rows).split('\r\n')[0].includes('","'));
    assert.equal(csvName('2026-12-11'), 'feeds-2026-12-11.csv');
  });
  assert.equal(csvName('2026-12-11'), 'mamadas-2026-12-11.csv');
});
