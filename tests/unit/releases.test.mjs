import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RELEASES } from '../../web/js/releases.js';
import { newsSince, longDate, versionNumber, isIsoDate } from '../../web/js/util.js';
import { setLanguage } from '../../web/js/i18n.js';

const SW = readFileSync(new URL('../../web/sw.js', import.meta.url), 'utf8');
const VERSION = /const VERSION = '([^']+)'/.exec(SW)[1];

test('a versão mais nova da lista é a VERSION do sw.js', () => {
  assert.equal(RELEASES[0].version, VERSION, `falta a nota da versão ${VERSION} em web/js/releases.js`);
});

test('cada versão tem formato, data e itens; ordem decrescente e sem repetição', () => {
  const nums = RELEASES.map(r => versionNumber(r.version));
  assert.ok(nums.every(Number.isInteger), 'versões no formato mamadas-v2-{n}');
  assert.equal(new Set(nums).size, nums.length, 'versão repetida');
  nums.slice(1).forEach((n, i) => assert.ok(n < nums[i], `ordem: ${nums[i]} antes de ${n}`));
  for (const r of RELEASES) {
    assert.ok(isIsoDate(r.date), `${r.version}: data inválida`);
    for (const l of ['pt', 'en']) {
      const it = r.items && r.items[l];
      assert.ok(Array.isArray(it) && it.length && it.every(s => typeof s === 'string' && s.trim()),
        `${r.version}: falta a nota ${l === 'en' ? 'em inglês' : 'em português'}`);
    }
    assert.ok(r.minor === undefined || r.minor === true, `${r.version}: minor`);
  }
});

const L = [
  { version: 'mamadas-v2-21', items: ['d'] },
  { version: 'mamadas-v2-20', minor: true, items: ['c'] },
  { version: 'mamadas-v2-19', items: ['b'] },
  { version: 'mamadas-v2-18', items: ['a'] },
  { version: 'mamadas-v2-17', items: ['z'] },
  { version: 'mamadas-v2-16', items: ['y'] },
];
const v = list => list.map(r => r.version.slice(-2));

test('newsSince: primeira vez e versão igual não mostram nada', () => {
  assert.deepEqual(newsSince(L, null), []);
  assert.deepEqual(newsSince(L, 'mamadas-v2-21'), []);
});

test('newsSince: versões novas sem as minor, no máximo 3', () => {
  assert.deepEqual(v(newsSince(L, 'mamadas-v2-19')), ['21']);
  assert.deepEqual(v(newsSince(L, 'mamadas-v2-20')), ['21']);
  assert.deepEqual(v(newsSince(L, 'mamadas-v2-16')), ['21', '19', '18']);
  assert.deepEqual(newsSince([L[1], L[2]], 'mamadas-v2-19'), []);   // só minor
});

test('newsSince: versão vista fora da lista mostra as 3 mais novas sem minor', () => {
  assert.deepEqual(v(newsSince(L, 'mamadas-v2-3')), ['21', '19', '18']);
});

test('longDate por extenso', () => {
  assert.equal(longDate('2026-12-11'), '11 de dezembro de 2026');
  assert.equal(longDate('2027-03-01'), '1 de março de 2027');
  setLanguage('en');
  try { assert.equal(longDate('2026-12-11'), 'December 11, 2026') } finally { setLanguage('pt') }
});
