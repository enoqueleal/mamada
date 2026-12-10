import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lmsValue, lmsZ, normCdf, percentileOf, percentileText, WHO_Z, chartMonths, growthPoints, measurePercentile, curveData, chartScale } from '../../web/js/util.js';

const WHO = JSON.parse(readFileSync(new URL('../../web/who-growth.json', import.meta.url)));
const REF = JSON.parse(readFileSync(new URL('./who-reference.json', import.meta.url)));
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} ≠ ${b}`);

test('tabelas: 3 indicadores, 2 sexos, 731 dias com L, M e S', () => {
  for (const ind of ['wfa', 'lhfa', 'hcfa']) for (const sex of ['F', 'M']) {
    assert.equal(WHO[ind][sex].length, 731);
    assert.ok(WHO[ind][sex].every(r => r.length === 3 && r.every(Number.isFinite) && r[1] > 0 && r[2] > 0));
  }
  assert.match(WHO.url, /^https:\/\/www\.who\.int\//);
});

test('curvas iguais às colunas P3, P50 e P97 da OMS', () => {
  for (const [k, days] of Object.entries(REF)) {
    if (k === 'note') continue;
    const [ind, sex] = k.split('-'), tol = ind === 'wfa' ? 0.002 : 0.01;
    for (const [day, [p3, p50, p97]] of Object.entries(days)) {
      const t = WHO[ind][sex][day];
      near(lmsValue(t, WHO_Z[3]), p3, tol, `${k} dia ${day} P3`);
      near(lmsValue(t, WHO_Z[50]), p50, tol, `${k} dia ${day} P50`);
      near(lmsValue(t, WHO_Z[97]), p97, tol, `${k} dia ${day} P97`);
    }
  }
  near(lmsValue(WHO.lhfa.M[730], WHO_Z[97]), 93.55, 0.01, 'P97 do comprimento, menino, 730 dias');
});

test('escore-z é o inverso da curva, com L diferente de zero e igual a zero', () => {
  for (const t of [WHO.wfa.F[0], WHO.wfa.M[400], [0, 50, 0.04]])
    for (const z of [-2, -0.5, 0, 1.3]) near(lmsZ(t, lmsValue(t, z)), z, 1e-9, 'z');
});

test('distribuição normal e textos do percentil', () => {
  near(normCdf(0), 0.5, 1e-7, 'Φ(0)');
  near(normCdf(1.880794), 0.97, 1e-5, 'Φ(P97)');
  near(normCdf(-1.036433), 0.15, 1e-5, 'Φ(P15)');
  near(percentileOf(1.96), 97.5, 0.01, 'P(1,96)');
  assert.equal(percentileText(41.6), 'percentil 42');
  assert.equal(percentileText(0.4), 'abaixo do percentil 1');
  assert.equal(percentileText(99.6), 'acima do percentil 99');
  assert.equal(percentileText(98.6), 'percentil 99');
  assert.equal(percentileText(1), 'percentil 1');
});

test('menina com o peso da mediana ao nascer fica no percentil 50', () => {
  assert.equal(measurePercentile(WHO.wfa.F, 0, 3.232).text, 'percentil 50');
  assert.equal(measurePercentile(WHO.wfa.F, 0, 1.5).text, 'abaixo do percentil 1');
});

test('chartMonths: meses completos + 1, de 3 a 24', () => {
  assert.equal(chartMonths(0), 3);
  assert.equal(chartMonths(70), 3);       // 2 meses completos
  assert.equal(chartMonths(130), 5);      // 4 meses completos
  assert.equal(chartMonths(800), 24);
});

test('growthPoints: só a medida da aba, em ordem, sem as de depois dos 2 anos', () => {
  const list = [
    { id: 'c', date: '2026-12-05', weightG: 4880, lengthCm: null, headCm: 38 },
    { id: 'a', date: '2026-10-01', weightG: 3240, lengthCm: 49, headCm: 34 },
    { id: 'x', date: '2028-11-01', weightG: 12500, lengthCm: null, headCm: null },
  ];
  const w = growthPoints(list, 'weight', '2026-10-01');
  assert.deepEqual(w.points.map(p => [p.id, p.day, p.value]), [['a', 0, 3.24], ['c', 65, 4.88]]);
  assert.equal(w.later, 1);
  assert.deepEqual(growthPoints(list, 'length', '2026-10-01').points.map(p => p.id), ['a']);
});

test('curveData e chartScale cobrem a janela', () => {
  const months = chartMonths(70), c = curveData(WHO.wfa.F, Math.round(months * 30.4375));
  assert.deepEqual(Object.keys(c), ['3', '15', '50', '85', '97']);
  assert.deepEqual(c[50].slice(0, 8).map(p => p[0]), [0, 1, 2, 3, 4, 5, 6, 7]);
  assert.equal(c[50].at(-1)[0], 91);
  const s = chartScale(c, [{ day: 65, value: 4.88 }], months);
  assert.equal(s.x1, 91);
  assert.ok(s.y0 <= 2.44 && s.y1 >= c[97].at(-1)[1]);
  assert.deepEqual(s.xTicks.map(t => t.month), [0, 1, 2, 3]);
  assert.ok(s.yTicks.length >= 3 && s.yTicks.length <= 9);
  const big = chartScale(curveData(WHO.lhfa.M, 730), [{ day: 100, value: 200 }], 24);
  assert.ok(big.y1 >= 200);   // medida fora da escala estende o eixo
  assert.deepEqual(big.xTicks.map(t => t.month), [0, 3, 6, 9, 12, 15, 18, 21, 24]);
});
