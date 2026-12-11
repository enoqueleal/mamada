import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import pt from '../../web/js/lang/pt.js';
import en from '../../web/js/lang/en.js';
import { t, setLanguage, detectLanguage, ordinal } from '../../web/js/i18n.js';

const marks = v => [...new Set(JSON.stringify(v).match(/\{\w+\}/g) || [])].sort().join(',');
const forms = v => typeof v === 'object' ? Object.keys(v).sort().join(',') : 'texto';

test('pt.js e en.js têm as mesmas chaves', () => {
  for (const k of Object.keys(pt)) assert.ok(k in en, `falta ${k} em en.js`);
  for (const k of Object.keys(en)) assert.ok(k in pt, `falta ${k} em pt.js`);
});

test('cada chave tem os mesmos marcadores e as mesmas formas de plural nos dois idiomas', () => {
  for (const k of Object.keys(pt)) {
    assert.equal(marks(en[k]), marks(pt[k]), `marcadores diferentes em ${k}`);
    assert.equal(forms(en[k]), forms(pt[k]), `plurais diferentes em ${k}`);
  }
});

test('toda chave usada no index.html existe nos dicionários', () => {
  const html = readFileSync(new URL('../../web/index.html', import.meta.url), 'utf8');
  const keys = [...html.matchAll(/data-i18n(?:-html)?="([^"]+)"/g)].map(m => m[1]);
  for (const m of html.matchAll(/data-i18n-attr="([^"]+)"/g)) for (const p of m[1].split(';')) keys.push(p.split(':')[1]);
  assert.ok(keys.length > 100);
  for (const k of keys) assert.ok(k in pt && k in en, `chave ${k} do index.html sem texto`);
});

test('toda chave usada com t() nos módulos existe nos dicionários', () => {
  const dir = new URL('../../web/js/', import.meta.url);
  const files = ['boot', 'charts', 'family', 'feedback', 'feeds', 'firebase', 'growth', 'invites', 'members', 'news', 'online', 'session', 'settings', 'shell', 'ui', 'units', 'util'];
  for (const f of files) {
    const src = readFileSync(new URL(f + '.js', dir), 'utf8');
    for (const m of src.matchAll(/\bt[r]?\('([a-zA-Z0-9.]+)'/g)) if (!m[1].endsWith('.')) assert.ok(m[1] in pt, `${f}.js usa a chave ${m[1]}, que não existe`);
  }
});

test('marcadores, plurais e ordinais', () => {
  setLanguage('en');
  try {
    assert.equal(t('bars.feeds', { n: 1 }), '1 feed');
    assert.equal(t('bars.feeds', { n: 0 }), '0 feeds');
    assert.equal(t('chart.aria.count', { n: 0 }), 'no measurements');
    assert.equal(t('inv.for', { baby: 'Helena' }), "Invitation to Helena's diary");
    assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22, 99].map(ordinal), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '99th']);
  } finally { setLanguage('pt') }
  assert.equal(t('bars.feeds', { n: 0 }), '0 mamadas');
  assert.equal(ordinal(21), '21');
});

test('escolha do idioma', () => {
  assert.deepEqual(detectLanguage({ languages: ['pt-BR'] }), { lang: 'pt', save: 'auto' });
  assert.deepEqual(detectLanguage({ languages: ['es-MX', 'en-US'] }), { lang: 'en', save: 'auto' });
  assert.deepEqual(detectLanguage({ languages: ['es-ES', 'pt-PT', 'en'] }), { lang: 'pt', save: 'auto' });
  assert.deepEqual(detectLanguage({ languages: ['fr-FR'] }), { lang: 'en', save: 'auto' });
  assert.deepEqual(detectLanguage({ param: 'en', languages: ['pt-BR'] }), { lang: 'en', save: 'en' });
  assert.deepEqual(detectLanguage({ stored: 'pt', param: 'en', languages: ['en-US'] }), { lang: 'pt', save: null });
  // quem já usava o app continua em português, mesmo com o celular em inglês e um link ?lang=en
  assert.deepEqual(detectLanguage({ used: true, param: 'en', languages: ['en-US'] }), { lang: 'pt', save: 'pt' });
  assert.deepEqual(detectLanguage({ stored: 'en', used: true }), { lang: 'en', save: null });
  // aparelho novo que já abriu o diário nesta versão ('auto'): continua seguindo o aparelho, e ?lang ainda vale
  assert.deepEqual(detectLanguage({ stored: 'auto', used: true, languages: ['en-US'] }), { lang: 'en', save: null });
  assert.deepEqual(detectLanguage({ stored: 'auto', used: true, languages: ['es'] }), { lang: 'en', save: null });
  assert.deepEqual(detectLanguage({ stored: 'auto', param: 'pt', languages: ['en-US'] }), { lang: 'pt', save: 'pt' });
});
