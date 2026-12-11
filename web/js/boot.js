// Primeiro módulo a rodar (importado no topo de main.js): escolhe o idioma e as unidades e traduz o HTML
// antes de qualquer texto aparecer. A tela de entrada começa só com o ícone, então nada pisca no idioma errado.
import { setLanguage, detectLanguage, applyI18n, htmlLang, lang } from './i18n.js';
import { setUnits } from './units.js';
import { store } from './ui.js';

export const LANG_KEY = 'mamadas.lang', UNITS_KEY = 'mamadas.units';

const p = new URLSearchParams(location.search);
// Quem já abriu um diário antes desta versão (mamadas.baby ou mamadas.seenVersion) continua em português.
let used = false;
try { used = localStorage.getItem('mamadas.baby') !== null || localStorage.getItem('mamadas.seenVersion') !== null } catch (e) {}
const d = detectLanguage({ stored: store.get(LANG_KEY, null), param: p.get('lang'), languages: navigator.languages || [navigator.language], used });
if (d.save) store.set(LANG_KEY, d.save);
if (p.has('lang')) {   // o idioma do link já foi usado: sai do endereço
  p.delete('lang'); const q = p.toString();
  history.replaceState(history.state, '', location.pathname + (q ? '?' + q : '') + location.hash);
}
setLanguage(d.lang);
setUnits(store.get(UNITS_KEY, null));
document.documentElement.lang = htmlLang();
applyI18n(document);
if (lang() === 'en') {
  const m = document.querySelector('link[rel="manifest"]'); if (m) m.href = 'manifest-en.webmanifest';
}
