import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, surveyState, surveyCount, surveyAnswered, surveyDismissed, surveyDue, feedbackInput, shareUrl } from '../../web/js/util.js';

const due = (s, today, enabled = true) => surveyDue(s, { today, enabled });
const used = o => ({ firstSeen: '2026-12-01', saved: 30, nextAt: null, dismissals: 0, ...o });

test('addDays atravessa meses e anos', () => {
  assert.equal(addDays('2026-12-25', 14), '2027-01-08');
  assert.equal(addDays('2026-02-20', 90), '2026-05-21');
  assert.equal(addDays('2026-03-08', 0), '2026-03-08');
});

test('surveyState completa o que falta e marca a primeira abertura', () => {
  assert.deepEqual(surveyState(null, '2026-12-10'), { firstSeen: '2026-12-10', saved: 0, nextAt: null, dismissals: 0 });
  assert.deepEqual(surveyState({ firstSeen: 'x', saved: -2, nextAt: 3, dismissals: 'a' }, '2026-12-10'),
    { firstSeen: '2026-12-10', saved: 0, nextAt: null, dismissals: 0 });
  assert.equal(surveyState(used(), '2026-12-10').firstSeen, '2026-12-01');
});

test('surveyCount soma uma mamada nova', () => {
  assert.equal(surveyCount(null, '2026-12-10').saved, 1);
  assert.equal(surveyCount(used({ saved: 9 }), '2026-12-10').saved, 10);
});

test('surveyDue: ainda é cedo', () => {
  assert.equal(due(used({ firstSeen: '2026-12-07', saved: 12 }), '2026-12-10'), false);   // 4º dia
  assert.equal(due(used({ saved: 9 }), '2026-12-10'), false);                            // poucas mamadas
  assert.equal(due(null, '2026-12-10'), false);
});

test('surveyDue: depois de uma semana de uso', () => {
  assert.equal(due(used(), '2026-12-08'), true);    // 7 dias desde 01/12
  assert.equal(due(used(), '2026-12-07'), false);
  assert.equal(due(used(), '2026-12-10', false), false);   // interruptor desligado
});

test('surveyDue respeita nextAt e os "Agora não"', () => {
  assert.equal(due(used({ nextAt: '2026-12-20' }), '2026-12-19'), false);
  assert.equal(due(used({ nextAt: '2026-12-20' }), '2026-12-20'), true);
  assert.equal(due(used({ dismissals: 2 }), '2026-12-10'), true);
  assert.equal(due(used({ dismissals: 3 }), '2027-06-10'), false);
});

test('responder adia 90 dias e zera os "Agora não"', () => {
  const s = surveyAnswered(used({ dismissals: 2 }), '2026-12-10');
  assert.equal(s.nextAt, '2027-03-10');
  assert.equal(s.dismissals, 0);
  assert.equal(s.saved, 30);
  assert.equal(due(s, '2027-03-09'), false);
  assert.equal(due(s, '2027-03-10'), true);
});

test('"Agora não" adia 14 dias; na terceira, para', () => {
  let s = surveyDismissed(used(), '2026-12-10');
  assert.deepEqual([s.nextAt, s.dismissals], ['2026-12-24', 1]);
  s = surveyDismissed(surveyDismissed(s, '2026-12-24'), '2027-01-07');
  assert.equal(s.dismissals, 3);
  assert.equal(due(s, '2027-12-31'), false);
});

const who = { uid: 'ana', email: 'ana@exemplo.com', appVersion: 'mamadas-v2-16', installed: true };

test('feedbackInput: pesquisa com e sem texto', () => {
  assert.deepEqual(feedbackInput({ source: 'survey', score: 5 }, who).data,
    { uid: 'ana', source: 'survey', score: 5, category: null, message: '', email: null, appVersion: 'mamadas-v2-16', installed: true });
  const d = feedbackInput({ source: 'survey', score: '2', message: '  o gráfico confunde ', withEmail: true }, who).data;
  assert.equal(d.score, 2);
  assert.equal(d.message, 'o gráfico confunde');
  assert.equal(d.email, 'ana@exemplo.com');
  assert.equal(feedbackInput({ source: 'survey', score: null }, who).error, 'Escolha uma nota');
  assert.equal(feedbackInput({ source: 'survey', score: 6 }, who).error, 'Escolha uma nota');
});

test('feedbackInput: menu exige tipo e mensagem', () => {
  assert.equal(feedbackInput({ source: 'menu', message: 'uma ideia' }, who).error, 'Escolha o tipo da mensagem');
  assert.equal(feedbackInput({ source: 'menu', category: 'idea', message: '  a  b ' }, who).error, 'Escreva sua mensagem');
  const d = feedbackInput({ source: 'menu', category: 'problem', message: 'o cronômetro parou quando a tela apagou' }, who).data;
  assert.equal(d.category, 'problem');
  assert.equal(d.score, null);
  assert.equal(d.email, null);
  assert.equal(feedbackInput({ source: 'menu', category: 'praise', score: 4, message: 'ótimo' }, who).data.score, 4);
});

test('feedbackInput corta em 1000 caracteres e não leva nada do diário', () => {
  const d = feedbackInput({ source: 'survey', score: 3, message: 'x'.repeat(1200), familyId: 'helena' }, { ...who, babyName: 'Helena' }).data;
  assert.equal(d.message.length, 1000);
  assert.deepEqual(Object.keys(d).sort(), ['appVersion', 'category', 'email', 'installed', 'message', 'score', 'source', 'uid']);
});

test('shareUrl: landing, domínio do app ou endereço atual', () => {
  assert.equal(shareUrl({ landing: 'https://babyevolution.app', domain: 'web.babyevolution.app', origin: 'https://x.web.app' }), 'https://babyevolution.app');
  assert.equal(shareUrl({ landing: null, domain: 'web.babyevolution.app', origin: 'https://x.web.app' }), 'https://web.babyevolution.app');
  assert.equal(shareUrl({ origin: 'https://meu-projeto.web.app' }), 'https://meu-projeto.web.app');
});
