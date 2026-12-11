// Idiomas do app: português do Brasil (pt) e inglês dos EUA (en).
// Os textos ficam em lang/pt.js e lang/en.js, com as mesmas chaves (tests/unit/i18n.test.mjs confere).
// Este módulo é puro: só applyI18n mexe no documento, e só quando chamado. A escolha do idioma fica em boot.js.
import pt from './lang/pt.js';
import en from './lang/en.js';

export const DICTS = { pt, en };
let cur = 'pt';
export const setLanguage = l => { cur = l === 'en' ? 'en' : 'pt' };
export const lang = () => cur;
export const locale = () => cur === 'en' ? 'en-US' : 'pt-BR';
export const htmlLang = () => cur === 'en' ? 'en' : 'pt-BR';

const warned = new Set();
// Texto da chave no idioma atual, com {marcadores}. Um texto com plural é { one, other } (e zero, opcional), escolhido por params.n.
// Sem texto no idioma atual, usa o português e avisa no console.
export function t(key, params) {
  let s = DICTS[cur][key];
  if (s == null) {
    s = pt[key];
    if (!warned.has(cur + key)) { warned.add(cur + key); try { console.warn('[i18n] falta "' + key + '" em ' + cur) } catch (e) {} }
    if (s == null) return '';
  }
  if (typeof s === 'object') { const n = params && params.n; s = n === 0 && s.zero != null ? s.zero : n === 1 ? s.one : s.other }
  return params ? s.replace(/\{(\w+)\}/g, (m, k) => params[k] != null ? String(params[k]) : m) : s;
}
// Número com o separador decimal do idioma (vírgula em português, ponto em inglês).
export const decimal = (n, d) => { const s = n.toFixed(d); return cur === 'en' ? s : s.replace('.', ',') };
// Ordinal: "21st" em inglês; o próprio número em português.
export function ordinal(n) {
  if (cur !== 'en') return String(n);
  const suf = { one: 'st', two: 'nd', few: 'rd', other: 'th' }[new Intl.PluralRules('en-US', { type: 'ordinal' }).select(n)];
  return n + suf;
}

// Idioma na abertura. stored: mamadas.lang ('pt' ou 'en' = escolha; 'auto' = segue o aparelho);
// param: ?lang; used: o aparelho já abriu um diário (mamadas.baby ou mamadas.seenVersion).
// save: o valor a gravar em mamadas.lang, ou null.
export function detectLanguage({ stored = null, param = null, languages = [], used = false } = {}) {
  if (stored === 'pt' || stored === 'en') return { lang: stored, save: null };
  // Sem mamadas.lang e com diário já aberto: usava o app antes desta versão, que era só em português.
  if (stored !== 'auto' && used) return { lang: 'pt', save: 'pt' };
  if (param === 'pt' || param === 'en') return { lang: param, save: param };
  // Pelo idioma do aparelho: grava 'auto', para este aparelho não ser confundido depois com um que já usava o app.
  const save = stored === 'auto' ? null : 'auto';
  for (const l of languages || []) {
    const s = String(l).toLowerCase();
    if (s.startsWith('pt')) return { lang: 'pt', save };
    if (s.startsWith('en')) return { lang: 'en', save };
  }
  return { lang: 'en', save };
}

// Textos do HTML: data-i18n (texto), data-i18n-html (HTML do próprio dicionário) e
// data-i18n-attr="aria-label:chave;placeholder:chave".
export function applyI18n(root) {
  root.querySelectorAll('[data-i18n]').forEach(e => { e.textContent = t(e.dataset.i18n) });
  root.querySelectorAll('[data-i18n-html]').forEach(e => { e.innerHTML = t(e.dataset.i18nHtml) });
  root.querySelectorAll('[data-i18n-attr]').forEach(e => {
    for (const pair of e.dataset.i18nAttr.split(';')) { const [a, k] = pair.split(':'); if (a && k) e.setAttribute(a.trim(), t(k.trim())) }
  });
}
