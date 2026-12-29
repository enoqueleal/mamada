import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// O app e a landing usam a mesma propriedade do GA: o grupo de conteúdo separa os dois nos relatórios.
// A tag do Google (contêiner do Tag Manager) ignora o config da página e manda o page_view sozinha:
// o grupo vai em cada evento próprio, e nenhum page_view sai do código (seria contado em dobro).
const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');

test('o app manda o grupo "app" em cada evento, sem page_view próprio', () => {
  const src = read('../../web/js/firebase.js');
  assert.match(src, /const GROUP=\{content_group:'app'\}/);
  assert.match(src, /logEvent\(analytics,name,\{\.\.\.params,\.\.\.GROUP\}\)/);
  assert.doesNotMatch(src, /'page_view'/);
});

test('a landing manda o grupo "landing" em cada evento, sem page_view próprio', () => {
  const src = read('../../landing/landing.js');
  assert.match(src, /var GROUP = \{ content_group: 'landing' \}/);
  assert.match(src, /gtag\('event', name, Object\.assign\(\{\}, params, GROUP\)\)/);
  assert.doesNotMatch(src, /'page_view'|send_page_view/);
});
