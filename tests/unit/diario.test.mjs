import { test } from 'node:test';
import assert from 'node:assert/strict';
import { babyAge, babyError, isoDate, ddmm, isIsoDate, firstName, sameName } from '../../web/js/util.js';

const d = (y, m, dd) => new Date(y, m - 1, dd, 15, 30);

test('idade: cenários da spec', () => {
  assert.equal(babyAge('2026-12-08', d(2026, 12, 8)), 'Nasceu hoje');
  assert.equal(babyAge('2026-12-03', d(2026, 12, 8)), '5 dias');
  assert.equal(babyAge('2026-11-26', d(2026, 12, 8)), '1 semana e 5 dias');
  assert.equal(babyAge('2026-10-01', d(2026, 12, 8)), '9 semanas e 5 dias');
  assert.equal(babyAge('2026-09-08', d(2026, 12, 7)), '12 semanas e 6 dias');
  assert.equal(babyAge('2026-09-01', d(2026, 12, 8)), '3 meses e 7 dias');
  assert.equal(babyAge('2025-10-01', d(2026, 12, 8)), '1 ano e 2 meses');
});

test('idade: singular, plural e valores redondos', () => {
  assert.equal(babyAge('2026-12-07', d(2026, 12, 8)), '1 dia');
  assert.equal(babyAge('2026-12-01', d(2026, 12, 8)), '1 semana');
  assert.equal(babyAge('2026-11-24', d(2026, 12, 8)), '2 semanas');
  assert.equal(babyAge('2026-09-08', d(2026, 12, 8)), '3 meses');
  assert.equal(babyAge('2026-09-07', d(2026, 12, 8)), '3 meses e 1 dia');
  assert.equal(babyAge('2025-12-08', d(2026, 12, 8)), '1 ano');
  assert.equal(babyAge('2025-11-08', d(2026, 12, 8)), '1 ano e 1 mês');
  assert.equal(babyAge('2023-12-08', d(2026, 12, 8)), '3 anos');
  assert.equal(babyAge('2026-12-09', d(2026, 12, 8)), 'Nasceu hoje');   // data no futuro (não deveria acontecer)
});

test('idade: fim de mês conta pelo último dia do mês', () => {
  // nasceu em 30/11/2025: em 28/02/2026 (fevereiro sem dia 30) completa 3 meses
  assert.equal(babyAge('2025-11-30', d(2026, 2, 27)), '12 semanas e 5 dias');   // 89 dias
  assert.equal(babyAge('2025-11-30', d(2026, 2, 28)), '3 meses');
});

test('datas e nomes', () => {
  assert.equal(isoDate(d(2026, 1, 5)), '2026-01-05');
  assert.equal(ddmm(d(2026, 1, 5)), '05/01');
  assert.ok(isIsoDate('2026-10-01'));
  assert.ok(!isIsoDate('01/10/2026'));
  assert.ok(!isIsoDate(''));
  assert.equal(firstName('Ana Souza', 'ana@x.com'), 'Ana');
  assert.equal(firstName('', 'pedro.s@x.com'), 'pedro.s');
  assert.equal(firstName(null, null), 'Eu');
  assert.equal(firstName('x'.repeat(50)).length, 40);
  assert.ok(sameName(' helena ', 'Helena'));
  assert.ok(!sameName('Helen', 'Helena'));
});

test('validação do perfil do bebê', () => {
  const hoje = d(2026, 12, 8);
  const ok = { babyName: 'Helena', birth: '2026-10-01', name: 'Ana' };
  assert.equal(babyError(ok, { withName: true, today: hoje }), '');
  assert.equal(babyError({ ...ok, babyName: '  ' }, { today: hoje }), 'Informe o nome do bebê');
  assert.equal(babyError({ ...ok, birth: '' }, { today: hoje }), 'Informe a data de nascimento');
  assert.equal(babyError({ ...ok, birth: '2026-12-09' }, { today: hoje }), 'A data de nascimento não pode estar no futuro');
  assert.equal(babyError({ ...ok, birth: '2026-12-08' }, { today: hoje }), '');
  assert.equal(babyError({ ...ok, name: '' }, { withName: true, today: hoje }), 'Informe o seu nome');
  assert.equal(babyError({ ...ok, name: '' }, { today: hoje }), '');
});

test('bebê: data, sexo e inicial para a folha de consulta', async () => {
  const { brDate, sexLabel, initial, appAction } = await import('../../web/js/util.js');
  assert.equal(brDate('2026-10-01'), '01/10/2026');
  assert.equal(brDate('x'), '');
  assert.equal(sexLabel('F'), 'Menina');
  assert.equal(sexLabel('M'), 'Menino');
  assert.equal(sexLabel(null), 'Não informado');
  assert.equal(initial(' helena'), 'H');
  assert.equal(initial(''), '?');
  assert.equal(appAction('mamadeira'), 'mamadeira');
  assert.equal(appAction('iniciar'), null);
});
