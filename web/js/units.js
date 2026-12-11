// Unidades na tela: métrico (ml, kg, cm) ou americano (oz, lb e oz, in). O Firestore guarda sempre
// ml, gramas e centímetros: aqui só se converte o que entra e o que aparece. Módulo puro.
import { lang, decimal, t } from './i18n.js';

export const ML_PER_OZ = 29.5735, G_PER_OZ = 28.3495, CM_PER_IN = 2.54;
let chosen = null;   // mamadas.units; sem escolha, segue o idioma
export const setUnits = u => { chosen = u === 'us' || u === 'metric' ? u : null };
export const chosenUnits = () => chosen;
export const units = () => chosen || (lang() === 'en' ? 'us' : 'metric');
export const isUS = () => units() === 'us';

// Número digitado com vírgula ou ponto: null se vazio, NaN se inválido.
export const parseNum = s => { const v = String(s ?? '').trim().replace(',', '.'); return v === '' ? null : /^\d+(\.\d+)?$/.test(v) ? Number(v) : NaN };
// Uma casa decimal, sem ",0" sobrando.
const one = n => { const r = Math.round(n * 10) / 10; return Number.isInteger(r) ? String(r) : decimal(r, 1) };

/* ---------- mamadeira ---------- */
export const volUnit = () => isUS() ? 'oz' : 'ml';
export const volNumber = ml => isUS() ? one(ml / ML_PER_OZ) : String(ml);
export const fmtVol = ml => volNumber(ml) + ' ' + volUnit();
// Campo da quantidade → ml inteiros, null (vazio) ou NaN (inválido ou fora de 0 a 500 ml).
export function parseVol(s) {
  const v = parseNum(s);
  if (v === null) return null;
  if (isNaN(v)) return NaN;
  const ml = Math.round(isUS() ? v * ML_PER_OZ : v);
  return ml >= 0 && ml <= 500 ? ml : NaN;
}
export const volInput = ml => ml == null ? '' : volNumber(ml);

/* ---------- peso ---------- */
// Gramas → libras e onças inteiras (16 oz sobem para a libra seguinte).
export const lbOz = g => { const total = Math.round(g / G_PER_OZ); return { lb: Math.floor(total / 16), oz: total % 16 } };
export function fmtWeight(g) {
  if (!isUS()) return decimal(g / 1000, 3) + ' kg';
  const { lb, oz } = lbOz(g);
  return oz ? lb + ' lb ' + oz + ' oz' : lb + ' lb';
}
// Variação em gramas: "+180 g" ou "+6.3 oz".
export const fmtWeightDelta = d => (d > 0 ? '+' : d < 0 ? '−' : '') + (isUS() ? one(Math.abs(d) / G_PER_OZ) + ' oz' : Math.abs(d) + ' g');
// Ganho por dia: "26 g" ou "0.9 oz".
export const fmtPerDay = d => (d < 0 ? '−' : '') + (isUS() ? one(Math.abs(d) / G_PER_OZ) + ' oz' : Math.abs(Math.round(d)) + ' g');
// Valores dos campos para editar uma medida: { kg } ou { lb, oz } (onças com uma casa).
export function weightInput(g) {
  if (g == null) return { kg: '', lb: '', oz: '' };
  if (!isUS()) return { kg: decimal(g / 1000, 3), lb: '', oz: '' };
  const ozTotal = Math.round(g / G_PER_OZ * 10) / 10;
  let lb = Math.floor(ozTotal / 16), oz = Math.round((ozTotal - lb * 16) * 10) / 10;
  if (oz >= 16) { lb++; oz = 0 }
  return { kg: '', lb: String(lb), oz: one(oz) };
}

/* ---------- comprimento e perímetro ---------- */
export const lenUnit = () => isUS() ? 'in' : 'cm';
export const fmtLen = cm => isUS() ? decimal(Math.round(cm / CM_PER_IN * 10) / 10, 1) + ' in' : decimal(cm, 1) + ' cm';
export const lenInput = cm => cm == null ? '' : isUS() ? decimal(Math.round(cm / CM_PER_IN * 10) / 10, 1) : one(cm);
// Campo em cm ou in → cm com uma casa (null vazio, NaN inválido).
export const parseLen = s => { const v = parseNum(s); if (v === null || isNaN(v)) return v; return Math.round((isUS() ? v * CM_PER_IN : v) * 10) / 10 };

/* ---------- curvas da OMS ---------- */
// Valor métrico do gráfico (kg ou cm) na unidade da tela, e a unidade do eixo.
export const chartUnit = metric => isUS() ? (metric === 'weight' ? 'lb' : 'in') : (metric === 'weight' ? 'kg' : 'cm');
export const chartConv = (metric, v) => isUS() ? (metric === 'weight' ? v * 1000 / G_PER_OZ / 16 : v / CM_PER_IN) : v;

/* ---------- mensagens de validação com os limites na unidade da tela ---------- */
export const volRangeMsg = () => t(isUS() ? 'units.vol.range.us' : 'units.vol.range.metric');
