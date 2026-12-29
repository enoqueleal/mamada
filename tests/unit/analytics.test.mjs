import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// O app e a landing usam a mesma propriedade do GA: o grupo de conteúdo separa os dois nos relatórios.
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('o app ativa o Analytics com o grupo de conteúdo "app"', () => {
  const src = read('../../web/js/firebase.js');
  assert.match(src, /initializeAnalytics\(app,\{config:\{content_group:'app'\}\}\)/);
  assert.doesNotMatch(src, /getAnalytics/, 'getAnalytics não aceita o grupo de conteúdo');
});

test('a landing envia o grupo de conteúdo "landing"', () => {
  assert.match(read('../../landing/landing.js'), /gtag\('config', GA, \{ content_group: 'landing',/);
});
