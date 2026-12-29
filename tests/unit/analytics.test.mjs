import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// O app e a landing usam a mesma propriedade do GA: o grupo de conteúdo separa os dois nos relatórios.
// Ele precisa ir em cada evento: no config, o gtag não o envia (conferido nas requisições /g/collect).
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('o app manda o grupo "app" no page_view e em cada evento', () => {
  const src = read('../../web/js/firebase.js');
  assert.match(src, /const GROUP=\{content_group:'app'\}/);
  assert.match(src, /initializeAnalytics\(app,\{config:\{send_page_view:false\}\}\);logEvent\(analytics,'page_view',GROUP\)/);
  assert.match(src, /logEvent\(analytics,name,\{\.\.\.params,\.\.\.GROUP\}\)/);
});

test('a landing manda o grupo "landing" no page_view e em cada evento', () => {
  const src = read('../../landing/landing.js');
  assert.match(src, /var GROUP = \{ content_group: 'landing' \}/);
  assert.match(src, /gtag\('config', GA, \{ send_page_view: false,/);
  assert.match(src, /gtag\('event', 'page_view', GROUP\)/);
  assert.match(src, /gtag\('event', name, Object\.assign\(\{\}, params, GROUP\)\)/);
});
