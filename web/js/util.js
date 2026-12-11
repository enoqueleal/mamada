// Funções puras: sem SDK, sem document e sem localStorage. Roda no navegador e no Node (testes unitários).
// Textos e formatos no idioma atual (i18n.js) e medidas na unidade atual (units.js).
import { t, lang, locale, decimal, ordinal } from './i18n.js';
import { fmtWeight, fmtLen, fmtWeightDelta, fmtPerDay, parseNum, parseLen, isUS, G_PER_OZ, ML_PER_OZ } from './units.js';
export { parseNum } from './units.js';

// Nome do tipo da mamada (E, D, A, M) e a letra do lado (E/D em português, L/R em inglês).
export const sideName=s=>s==='E'||s==='D'||s==='A'||s==='M'?t('side.'+s):'';
export const sideLetter=s=>t('side.letter.'+s);

export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const pad=n=>String(n).padStart(2,'0');
export const hm=x=>{const d=new Date(x);return lang()==='en'?d.toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):pad(d.getHours())+':'+pad(d.getMinutes())};
// Horário de 24 horas (CSV).
export const hm24=x=>{const d=new Date(x);return pad(d.getHours())+':'+pad(d.getMinutes())};
export const dur=ms=>{const m=Math.max(0,Math.floor(ms/60000));return m<60?t('dur.min',{n:m}):t('dur.hm',{h:Math.floor(m/60),m:pad(m%60)})};
export const clock=ms=>{const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?h+'h'+pad(m):m+':'+pad(s%60)};
export const dayKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
export const localInput=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes())};
const isYesterday=(x,today)=>{const y=new Date(today);y.setDate(y.getDate()-1);return dayKey(x)===dayKey(y)};
export const dayName=(x,today=Date.now())=>{
  if(dayKey(x)===dayKey(today))return t('day.today');if(isYesterday(x,today))return t('day.yesterday');
  return new Date(x).toLocaleDateString(locale(),{weekday:'long',day:'numeric',month:'short'})};

// last: lado em que a mamada terminou (E|D). Importa quando houve troca (side 'A').
// byUid: uid de quem registrou (o nome em `by` fica no registro para o histórico não depender dos membros).
// burped: arrotou (true/false) ou sem resposta (null). milk: leite da mamadeira ('breast'|'formula'), só com side 'M'.
export const feedData=o=>({start:o.start,end:o.end??null,side:o.side,ml:o.ml??null,note:String(o.note||'').slice(0,300),by:String(o.by||'').slice(0,40),
  byUid:o.byUid,switched:o.switched===true,last:o.last==='E'||o.last==='D'?o.last:null,
  burped:o.burped===true||o.burped===false?o.burped:null,milk:o.side==='M'&&MILK[o.milk]?o.milk:null});
export const MILK={breast:true,formula:true};
export const milkName=k=>MILK[k]?t('milk.'+k):'';
// Leite sugerido para uma mamadeira nova: o da mamadeira mais recente que tenha o tipo informado.
export const suggestedMilk=feeds=>{const f=feeds.find(x=>x.side==='M'&&MILK[x.milk]);return f?f.milk:null};
// Números de um dia (day: qualquer horário dentro dele): mamadas que começaram no dia, tempo no peito,
// ml de mamadeira com a divisão por leite (as sem tipo entram só no total) e intervalo médio entre os inícios.
// Intervalo: hoje, das últimas 24 horas; num dia anterior, das mamadas daquele dia.
export function daySummary(feeds,day,now=Date.now()){
  const k=dayKey(day),today=k===dayKey(now),td=feeds.filter(f=>dayKey(f.start)===k&&f.start<=now);
  const ml={total:0,breast:0,formula:0};
  td.forEach(f=>{if(f.side!=='M'||!f.ml)return;ml.total+=f.ml;if(f.milk==='breast'||f.milk==='formula')ml[f.milk]+=f.ml});
  const starts=(today?feeds.filter(f=>f.start<=now&&now-f.start<864e5):td).map(f=>f.start).sort((a,b)=>a-b);
  return {count:td.length,breastMs:td.filter(f=>f.side!=='M'&&f.end).reduce((a,f)=>a+(f.end-f.start),0),ml,
    interval:starts.length>1?(starts[starts.length-1]-starts[0])/(starts.length-1):null};
}
// ml de mamadeira de hoje (da meia-noite até agora).
export const mlToday=(feeds,now=Date.now())=>daySummary(feeds,now,now).ml;
// Título do resumo: "Hoje", "Ontem" ou "Quarta, 3 de dez.". Rótulo curto da barra: "hoje" ou "qua".
// Mamadas do dia `key` numa lista em ordem decrescente: posição da primeira e quantas são (contíguas).
export function dayRange(list,key){
  const from=list.findIndex(f=>dayKey(f.start)===key);if(from<0)return {from:0,count:0};
  let n=0;while(from+n<list.length&&dayKey(list[from+n].start)===key)n++;
  return {from,count:n};
}
// "Mamadas de ontem", "Mamadas de quinta, 3 de dez."
export function dayListTitle(x,today=Date.now()){
  if(isYesterday(x,today))return t('hist.yesterday');
  const s=dayTitle(x,today);return t('hist.day',{day:lang()==='en'?s:s.charAt(0).toLowerCase()+s.slice(1)})}
export function dayTitle(x,today=Date.now()){
  if(dayKey(x)===dayKey(today))return t('day.today');if(isYesterday(x,today))return t('day.yesterday');
  const d=new Date(x);
  if(lang()==='en')return d.toLocaleDateString('en-US',{weekday:'long',month:'short',day:'numeric'});
  const w=d.toLocaleDateString('pt-BR',{weekday:'long'}).replace('-feira','');
  return w[0].toUpperCase()+w.slice(1)+', '+d.toLocaleDateString('pt-BR',{day:'numeric',month:'short'});
}
export const dayShort=(x,today=Date.now())=>dayKey(x)===dayKey(today)?t('day.todayShort'):new Date(x).toLocaleDateString(locale(),{weekday:'short'}).replace('.','');
export const burpText=b=>b===true?t('burp.yes'):b===false?t('burp.no'):'';
// ID fixo pelo início do cronômetro: se os dois celulares encerrarem, gravam o mesmo registro (sem duplicar).
export const timerId=start=>'t'+start;

// feeds: mamadas da mais recente para a mais antiga.
// Lado em que a última mamada no peito terminou (E|D), ou 'A' se foi nos dois e não se sabe o final.
export function lastSide(feeds){const f=feeds.find(x=>x.side!=='M');if(!f)return null;return f.side==='A'?(f.last||'A'):f.side}
// Sugestão do próximo lado: começar pelo peito menos esvaziado.
// Sem troca: o outro lado. Com troca: o lado em que terminou (foi o segundo, mamou menos nele).
export function nextSide(feeds){const f=feeds.find(x=>x.side!=='M');if(!f)return null;
  if(f.side==='E')return 'D';if(f.side==='D')return 'E';return f.last||null}

// CSV no idioma e nas unidades do app: linhas (cabeçalho incluído) e o texto final, com BOM para o Excel abrir em UTF-8.
// Português: separado por ponto e vírgula, datas DD/MM/AAAA. Inglês: vírgula e AAAA-MM-DD. Horários sempre de 24 horas.
const csvDate=x=>{const d=new Date(x);return lang()==='en'?d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()):pad(d.getDate())+'/'+pad(d.getMonth()+1)+'/'+d.getFullYear()};
const csvAmount=ml=>ml?(isUS()?decimal(Math.round(ml/ML_PER_OZ*10)/10,1):ml):'';
export const csvRows=all=>[[t('csv.date'),t('csv.start'),t('csv.end'),t('csv.duration'),t('csv.type'),isUS()?'oz':'ml',t('csv.milk'),t('csv.burped'),t('csv.by'),t('csv.note')]].concat(all.map(f=>[
  csvDate(f.start),hm24(f.start),f.end?hm24(f.end):'',f.end&&f.side!=='M'?Math.round((f.end-f.start)/60000):'',sideName(f.side),csvAmount(f.ml),
  f.side==='M'&&MILK[f.milk]?t('csv.milk.'+f.milk):'',f.burped===true?t('csv.yes'):f.burped===false?t('csv.no'):'',f.by||'',f.note||'']));
const csvCell=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
export const csvSep=()=>lang()==='en'?',':';';
export const csvText=rows=>'﻿'+rows.map(r=>r.map(csvCell).join(csvSep())).join('\r\n');
export const csvName=day=>t('csv.file',{day});

// Tamanho dos lotes de exclusão do diário. Um lote cheio precisa passar nas regras
// (limite de consultas por escrita): tests/rules/lote.test.mjs confere com este valor.
export const BATCH_SIZE = 500;

/* ---------- diário ---------- */

export const DAY_MS = 864e5;
export const INVITE_TTL = 7 * DAY_MS;

// Data de calendário no formato AAAA-MM-DD (horário do aparelho).
export const isoDate = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) };
// Data curta: 05/12 em português, Dec 5 em inglês.
export const ddmm = x => { const d = new Date(x); return lang() === 'en' ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : pad(d.getDate()) + '/' + pad(d.getMonth() + 1) };
export const isIsoDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)));
// Primeiro nome da conta Google, para o nome nos registros (1 a 40 caracteres).
export const firstName = (displayName, email) => (String(displayName || email || '').trim().split(/[ @]/)[0] || 'Eu').slice(0, 40);
// Data completa: 05/12/2026 em português, Dec 5, 2026 em inglês.
export const brDate = iso => !isIsoDate(iso) ? '' : lang() === 'en'
  ? new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
  : iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4);
export const sexLabel = s => s === 'F' ? t('sex.F') : s === 'M' ? t('sex.M') : t('sex.none');
export const initial = name => (String(name || '').trim()[0] || '?').toUpperCase();
// ?acao= dos atalhos do ícone: 'registrar' ou 'mamadeira'; qualquer outro valor é ignorado.
export const appAction = v => v === 'registrar' || v === 'mamadeira' ? v : null;
export const sameName = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

// Idade do bebê: dias na primeira semana, semanas e dias até 3 meses completos, depois meses e dias,
// e anos e meses a partir de 12 meses. Meses contam pelo calendário (mesmo dia do mês, ou o último dia
// do mês quando ele não tem esse dia); semanas, a cada 7 dias completos.
export function babyAge(birth, today = new Date()) {
  const [by, bm, bd] = birth.split('-').map(Number);
  const tt = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((tt - Date.UTC(by, bm - 1, bd)) / DAY_MS);
  const u = (k, n) => t('age.' + k, { n });
  const and = (a, b) => b ? t('age.and', { a, b }) : a;
  if (days <= 0) return t('age.bornToday');
  if (days < 7) return u('days', days);
  const anniv = k => { const y = by + Math.floor((bm - 1 + k) / 12), m = (bm - 1 + k) % 12;
    return Date.UTC(y, m, Math.min(bd, new Date(Date.UTC(y, m + 1, 0)).getUTCDate())) };
  let months = 0; while (anniv(months + 1) <= tt) months++;
  if (months < 3) return and(u('weeks', Math.floor(days / 7)), days % 7 ? u('days', days % 7) : '');
  const rest = Math.round((tt - anniv(months)) / DAY_MS);
  if (months < 12) return and(u('months', months), rest ? u('days', rest) : '');
  const y = Math.floor(months / 12), m = months % 12;
  return and(u('years', y), m ? u('months', m) : '');
}

/* ---------- crescimento ---------- */

// Medidas na unidade da tela (units.js).
export const fmtKg = fmtWeight;
export const fmtCm = fmtLen;
export const fmtDelta = fmtWeightDelta;
// Dias entre duas datas AAAA-MM-DD (b − a), sem fuso.
export const daysBetween = (a, b) => Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / DAY_MS);
// Idade do bebê na data da medida, pela regra do cabeçalho; "Nascimento" no próprio dia.
export const ageAt = (birth, date) => date === birth ? t('age.birth') : babyAge(birth, new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)));

// Campos do formulário → { error } ou { data } com date, weightG, lengthCm, headCm.
// Métrico: kg, cm. Americano: lb e oz, in. Os limites são os das regras do Firestore, conferidos depois da conversão.
export function growthInput({ date, kg, lb, oz, length, head }, { birth, today = new Date() } = {}) {
  const us = isUS(), sys = us ? 'us' : 'metric';
  let g;
  if (us) {
    const L = parseNum(lb), O = parseNum(oz);
    if (O !== null && !(O >= 0 && O < 16)) return { error: t('growth.err.oz') };
    if (Number.isNaN(L)) return { error: t('growth.err.weight.us') };
    g = L === null && O === null ? null : Math.round(((L || 0) * 16 + (O || 0)) * G_PER_OZ);
  } else { const w = parseNum(kg); g = w === null ? null : Number.isNaN(w) ? NaN : Math.round(w * 1000) }
  const l = parseLen(length), h = parseLen(head);
  if (g === null && l === null && h === null) return { error: t('growth.err.none') };
  if (g !== null && !(g >= 500 && g <= 30000)) return { error: t('growth.err.weight.' + sys) };
  if (l !== null && !(l >= 25 && l <= 120)) return { error: t('growth.err.length.' + sys) };
  if (h !== null && !(h >= 20 && h <= 60)) return { error: t('growth.err.head.' + sys) };
  if (!isIsoDate(date)) return { error: t('growth.err.date') };
  if (date > isoDate(today)) return { error: t('growth.err.future') };
  if (birth && date < birth) return { error: t('growth.err.beforeBirth') };
  return { data: { date, weightG: g, lengthCm: l, headCm: h } };
}
export const growthData = o => ({ date: o.date, weightG: o.weightG ?? null, lengthCm: o.lengthCm ?? null, headCm: o.headCm ?? null,
  note: String(o.note || '').slice(0, 300), by: String(o.by || '').slice(0, 40), byUid: o.byUid, createdAt: o.createdAt });
// Mais recente primeiro: data e, no mesmo dia, ordem de registro.
export const sortGrowth = list => [...list].sort((a, b) => a.date < b.date ? 1 : a.date > b.date ? -1 : (b.createdAt || 0) - (a.createdAt || 0));
// Variação de peso de cada medida para a medida de peso anterior: id → gramas.
export function weightDeltas(sorted) {
  const r = {}, ws = sorted.filter(x => x.weightG != null);
  ws.forEach((x, i) => { if (ws[i + 1]) r[x.id] = x.weightG - ws[i + 1].weightG });
  return r;
}
// Resumo: último peso (com variação e g/dia), último comprimento e último perímetro.
export function growthSummary(sorted) {
  const ws = sorted.filter(x => x.weightG != null), last = k => sorted.find(x => x[k] != null) || null;
  let gain = '';
  if (ws[1]) {
    const d = ws[0].weightG - ws[1].weightG, days = daysBetween(ws[1].date, ws[0].date);
    gain = days > 0 ? t('growth.gain', { delta: fmtDelta(d), days: t('growth.days', { n: days }), perDay: fmtPerDay(d / days) }) : t('growth.sameDay', { delta: fmtDelta(d) });
  }
  return { weight: ws[0] || null, gain, length: last('lengthCm'), head: last('headCm') };
}

// Erros do formulário do bebê, na ordem da spec (o primeiro é mostrado). withName: o campo "Seu nome" existe.
export function babyError({babyName,birth,name},{withName=false,today=new Date()}={}){
  if(!String(babyName||'').trim())return t('baby.err.name');
  if(!birth)return t('baby.err.birth');
  if(!isIsoDate(birth))return t('baby.err.birth');
  if(birth>isoDate(today))return t('baby.err.future');
  if(withName&&!String(name||'').trim())return t('baby.err.yourName');
  return '';
}

// Mudança do endereço antigo (…web.app / …firebaseapp.com) para o domínio do app: URL de destino ou null.
// Mantém caminho, parâmetros e fragmento; acrescenta mudou=1 e o convite guardado no aparelho, se não estiver no endereço.
export function moveTarget({host,domain,path='/',search='',hash='',invite=null}){
  if(!domain||!/^[a-z0-9.-]+$/i.test(domain)||host===domain||!/\.(web\.app|firebaseapp\.com)$/.test(host))return null;
  const p=new URLSearchParams(search);p.delete('mudou');p.set('mudou','1');
  if(invite&&!p.has('convite'))p.set('convite',invite);
  return 'https://'+domain+path+'?'+p.toString()+hash;
}

/* ---------- pesquisa de satisfação e opiniões ---------- */
// Estado no aparelho, por conta: { firstSeen, saved, nextAt, dismissals }. Datas no formato AAAA-MM-DD.
export const SURVEY = { minDays: 7, minSaved: 10, againDays: 90, laterDays: 14, maxDismissals: 3 };
export const addDays = (iso, n) => { const t = new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) + n * DAY_MS);
  return t.getUTCFullYear() + '-' + pad(t.getUTCMonth() + 1) + '-' + pad(t.getUTCDate()) };
// Estado guardado (ou nada) → estado completo; a primeira abertura de um diário marca firstSeen.
export const surveyState = (s, today) => ({
  firstSeen: s && isIsoDate(s.firstSeen) ? s.firstSeen : today,
  saved: s && Number.isInteger(s.saved) && s.saved > 0 ? s.saved : 0,
  nextAt: s && isIsoDate(s.nextAt) ? s.nextAt : null,
  dismissals: s && Number.isInteger(s.dismissals) && s.dismissals > 0 ? s.dismissals : 0,
});
export const surveyCount = (s, today) => { const st = surveyState(s, today); return { ...st, saved: st.saved + 1 } };
export const surveyAnswered = (s, today) => ({ ...surveyState(s, today), nextAt: addDays(today, SURVEY.againDays), dismissals: 0 });
export const surveyDismissed = (s, today) => { const st = surveyState(s, today);
  return { ...st, nextAt: addDays(today, SURVEY.laterDays), dismissals: st.dismissals + 1 } };
export function surveyDue(s, { today, enabled = true }) {
  if (!enabled || !s) return false;
  const st = surveyState(s, today);
  return daysBetween(st.firstSeen, today) >= SURVEY.minDays && st.saved >= SURVEY.minSaved
    && (st.nextAt === null || today >= st.nextAt) && st.dismissals < SURVEY.maxDismissals;
}

export const FEEDBACK_MAX = 1000;
export const FEEDBACK_KINDS = { praise: true, problem: true, idea: true, other: true };
// Valida e monta a opinião (sem createdAt, gravado com o horário do servidor). Devolve { error } ou { data }.
export function feedbackInput({ source, score = null, category = null, message = '', withEmail = false },
  { uid, email = null, appVersion = '', installed = false }) {
  const sc = score == null || score === '' ? null : Number(score);
  const msg = String(message ?? '').trim().slice(0, FEEDBACK_MAX);
  if (sc !== null && !(Number.isInteger(sc) && sc >= 1 && sc <= 5)) return { error: t('fb.err.score') };
  if (source === 'survey') { if (sc === null) return { error: t('fb.err.score') } }
  else if (source === 'menu') {
    if (!FEEDBACK_KINDS[category]) return { error: t('fb.err.kind') };
    if (msg.replace(/\s/g, '').length < 3) return { error: t('fb.err.message') };
  } else return { error: 'Origem inválida' };
  return { data: { uid, source, score: sc, category: source === 'menu' ? category : null, message: msg,
    email: withEmail && email ? email : null, appVersion: String(appVersion || '').slice(0, 30), installed: !!installed } };
}
// Link de "Indicar a outra família": a landing (site.json) ou, sem ela, o endereço do app.
export const shareUrl = ({ landing = null, domain = null, origin }) => landing || (domain ? 'https://' + domain : origin);

/* ---------- curvas da OMS (método LMS) ---------- */
// Escores-z dos percentis desenhados. Um mês tem 30,4375 dias, como nas tabelas da OMS.
export const WHO_Z = { 3: -1.880794, 15: -1.036433, 50: 0, 85: 1.036433, 97: 1.880794 };
export const MONTH_DAYS = 30.4375, WHO_DAYS = 730;
export const GROWTH_METRICS = {
  weight: { key: 'weightG', table: 'wfa', unit: 'kg', value: g => g / 1000 },
  length: { key: 'lengthCm', table: 'lhfa', unit: 'cm', value: c => c },
  head: { key: 'headCm', table: 'hcfa', unit: 'cm', value: c => c },
};
export const lmsValue = ([L, M, S], z) => L === 0 ? M * Math.exp(S * z) : M * Math.pow(1 + L * S * z, 1 / L);
export const lmsZ = ([L, M, S], x) => L === 0 ? Math.log(x / M) / S : (Math.pow(x / M, L) - 1) / (L * S);
// Distribuição normal padrão (Abramowitz e Stegun 26.2.17, erro < 7,5e-8).
export function normCdf(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
  const p = d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z >= 0 ? 1 - p : p;
}
export const percentileOf = z => normCdf(z) * 100;
export function percentileText(p) {
  if (p < 1) return t('pct.below');
  if (p > 99) return t('pct.above');
  return t('pct.n', { n: ordinal(Math.min(99, Math.max(1, Math.round(p)))) });
}
// Meses no eixo: meses completos hoje + 1, de 3 a 24.
export const chartMonths = ageDays => Math.min(24, Math.max(3, Math.floor(Math.max(0, ageDays) / MONTH_DAYS) + 1));
// Medidas de uma aba, da mais antiga para a mais nova, com a idade em dias. Depois de 730 dias, ficam de fora (later).
export function growthPoints(list, metric, birth) {
  const m = GROWTH_METRICS[metric], pts = [];let later = 0;
  for (const g of list) {
    if (g[m.key] == null || !isIsoDate(g.date)) continue;
    const day = daysBetween(birth, g.date);
    if (day < 0) continue;
    if (day > WHO_DAYS) { later++; continue }
    pts.push({ id: g.id, date: g.date, day, value: m.value(g[m.key]) });
  }
  pts.sort((a, b) => a.day - b.day || (a.date < b.date ? -1 : 1));
  return { points: pts, later };
}
// Percentil de uma medida: { z, p, text }.
export function measurePercentile(table, day, value) {
  const z = lmsZ(table[Math.min(WHO_DAYS, Math.max(0, day))], value), p = percentileOf(z);
  return { z, p, text: percentileText(p) };
}
// Curvas dos percentis até maxDay: um ponto por dia na primeira semana e depois a cada 7 dias (e o último dia).
export function curveData(table, maxDay) {
  const days = [];for (let d = 0; d <= maxDay; d += d < 7 ? 1 : 7) days.push(d);
  if (days[days.length - 1] !== maxDay) days.push(maxDay);
  const out = {};for (const p of Object.keys(WHO_Z)) out[p] = days.map(d => [d, lmsValue(table[d], WHO_Z[p])]);
  return out;
}
// Escala do gráfico: eixo X em dias (marcas por mês) e eixo Y com marcas redondas, cobrindo curvas e medidas.
export function chartScale(curves, points, months) {
  const x1 = Math.min(WHO_DAYS, Math.round(months * MONTH_DAYS));
  const ys = [...curves[3].map(c => c[1]), ...curves[97].map(c => c[1]), ...points.filter(p => p.day <= x1).map(p => p.value)];
  let lo = Math.min(...ys), hi = Math.max(...ys);const pad = (hi - lo) * 0.04;lo -= pad;hi += pad;
  const step = [0.5, 1, 2, 5, 10].find(s => (hi - lo) / s <= 7) || 20;
  const y0 = Math.floor(lo / step) * step, y1 = Math.ceil(hi / step) * step, yTicks = [];
  for (let v = y0; v <= y1 + 1e-9; v += step) yTicks.push(Math.round(v * 10) / 10);
  const every = months <= 12 ? 1 : 3, xTicks = [];
  for (let m = 0; m <= months; m += every) xTicks.push({ month: m, day: Math.min(x1, Math.round(m * MONTH_DAYS)) });
  return { x0: 0, x1, y0, y1, yTicks, xTicks };
}

/* ---------- novidades da versão ---------- */
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
export const longDate = iso => lang() === 'en'
  ? new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
  : +iso.slice(8, 10) + ' de ' + MONTHS[+iso.slice(5, 7) - 1] + ' de ' + iso.slice(0, 4);
export const versionNumber = v => { const m = /^mamadas-v2-(\d+)$/.exec(String(v)); return m ? +m[1] : NaN };
// O que mostrar depois de atualizar: as versões mais novas que a vista, sem as minor, no máximo 3.
// Sem versão vista (primeira vez no aparelho): nada. Versão vista fora da lista: as 3 mais novas sem minor.
export function newsSince(releases, seen, max = 3) {
  if (!seen || !releases.length || seen === releases[0].version) return [];
  const i = releases.findIndex(r => r.version === seen);
  return (i < 0 ? releases : releases.slice(0, i)).filter(r => !r.minor).slice(0, max);
}
