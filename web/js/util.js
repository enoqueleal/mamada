// Funções puras: sem SDK, sem document e sem localStorage. Roda no navegador e no Node (testes unitários).

export const SIDES={E:'Esquerdo',D:'Direito',A:'Os dois',M:'Mamadeira'};

export const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const pad=n=>String(n).padStart(2,'0');
export const hm=t=>{const d=new Date(t);return pad(d.getHours())+':'+pad(d.getMinutes())};
export const dur=ms=>{const m=Math.max(0,Math.floor(ms/60000));return m<60?m+' min':Math.floor(m/60)+'h'+pad(m%60)};
export const clock=ms=>{const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s%3600/60);return h?h+'h'+pad(m):m+':'+pad(s%60)};
export const dayKey=t=>{const d=new Date(t);return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate()};
export const localInput=t=>{const d=new Date(t);return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'T'+pad(d.getHours())+':'+pad(d.getMinutes())};
export const dayName=(t,today=Date.now())=>{const y=new Date(today);y.setDate(y.getDate()-1);
  if(dayKey(t)===dayKey(today))return 'Hoje';if(dayKey(t)===dayKey(y))return 'Ontem';
  return new Date(t).toLocaleDateString('pt-BR',{weekday:'long',day:'numeric',month:'short'})};

// last: lado em que a mamada terminou (E|D). Importa quando houve troca (side 'A').
// byUid: uid de quem registrou (o nome em `by` fica no registro para o histórico não depender dos membros).
// burped: arrotou (true/false) ou sem resposta (null). milk: leite da mamadeira ('breast'|'formula'), só com side 'M'.
export const feedData=o=>({start:o.start,end:o.end??null,side:o.side,ml:o.ml??null,note:String(o.note||'').slice(0,300),by:String(o.by||'').slice(0,40),
  byUid:o.byUid,switched:o.switched===true,last:o.last==='E'||o.last==='D'?o.last:null,
  burped:o.burped===true||o.burped===false?o.burped:null,milk:o.side==='M'&&MILK[o.milk]?o.milk:null});
export const MILK={breast:'leite materno',formula:'fórmula'};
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
export function dayListTitle(t,today=Date.now()){const s=dayTitle(t,today);return 'Mamadas de '+s.charAt(0).toLowerCase()+s.slice(1)}
export function dayTitle(t,today=Date.now()){
  const n=dayName(t,today);if(n==='Hoje'||n==='Ontem')return n;
  const d=new Date(t),w=d.toLocaleDateString('pt-BR',{weekday:'long'}).replace('-feira','');
  return w[0].toUpperCase()+w.slice(1)+', '+d.toLocaleDateString('pt-BR',{day:'numeric',month:'short'});
}
export const dayShort=(t,today=Date.now())=>dayKey(t)===dayKey(today)?'hoje':new Date(t).toLocaleDateString('pt-BR',{weekday:'short'}).replace('.','');
export const burpText=b=>b===true?'arrotou':b===false?'não arrotou':'';
// ID fixo pelo início do cronômetro: se os dois celulares encerrarem, gravam o mesmo registro (sem duplicar).
export const timerId=start=>'t'+start;

// feeds: mamadas da mais recente para a mais antiga.
// Lado em que a última mamada no peito terminou (E|D), ou 'A' se foi nos dois e não se sabe o final.
export function lastSide(feeds){const f=feeds.find(x=>x.side!=='M');if(!f)return null;return f.side==='A'?(f.last||'A'):f.side}
// Sugestão do próximo lado: começar pelo peito menos esvaziado.
// Sem troca: o outro lado. Com troca: o lado em que terminou (foi o segundo, mamou menos nele).
export function nextSide(feeds){const f=feeds.find(x=>x.side!=='M');if(!f)return null;
  if(f.side==='E')return 'D';if(f.side==='D')return 'E';return f.last||null}

// CSV: linhas (cabeçalho incluído) e o texto final, com BOM para o Excel abrir em UTF-8.
const csvMilk={breast:'materno',formula:'fórmula'};
export const csvRows=all=>[['data','inicio','fim','duracao_min','tipo','ml','leite','arrotou','quem','observacao']].concat(all.map(f=>[
  new Date(f.start).toLocaleDateString('pt-BR'),hm(f.start),f.end?hm(f.end):'',f.end&&f.side!=='M'?Math.round((f.end-f.start)/60000):'',SIDES[f.side]||'',f.ml||'',
  f.side==='M'&&csvMilk[f.milk]||'',f.burped===true?'sim':f.burped===false?'não':'',f.by||'',f.note||'']));
const csvCell=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
export const csvText=rows=>'﻿'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n');

// Tamanho dos lotes de exclusão do diário. Um lote cheio precisa passar nas regras
// (limite de consultas por escrita): tests/rules/lote.test.mjs confere com este valor.
export const BATCH_SIZE = 500;

/* ---------- diário ---------- */

export const DAY_MS = 864e5;
export const INVITE_TTL = 7 * DAY_MS;

// Data de calendário no formato AAAA-MM-DD (horário do aparelho).
export const isoDate = (t = Date.now()) => { const d = new Date(t); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) };
export const ddmm = t => { const d = new Date(t); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) };
export const isIsoDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)));
// Primeiro nome da conta Google, para o nome nos registros (1 a 40 caracteres).
export const firstName = (displayName, email) => (String(displayName || email || '').trim().split(/[ @]/)[0] || 'Eu').slice(0, 40);
export const brDate = iso => isIsoDate(iso) ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '';
export const sexLabel = s => s === 'F' ? 'Menina' : s === 'M' ? 'Menino' : 'Não informado';
export const initial = name => (String(name || '').trim()[0] || '?').toUpperCase();
// ?acao= dos atalhos do ícone: 'registrar' ou 'mamadeira'; qualquer outro valor é ignorado.
export const appAction = v => v === 'registrar' || v === 'mamadeira' ? v : null;
export const sameName = (a, b) => String(a ?? '').trim().toLowerCase() === String(b ?? '').trim().toLowerCase();

// Idade do bebê: dias na primeira semana, semanas e dias até 3 meses completos, depois meses e dias,
// e anos e meses a partir de 12 meses. Meses contam pelo calendário (mesmo dia do mês, ou o último dia
// do mês quando ele não tem esse dia); semanas, a cada 7 dias completos.
export function babyAge(birth, today = new Date()) {
  const [by, bm, bd] = birth.split('-').map(Number);
  const t = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  const days = Math.round((t - Date.UTC(by, bm - 1, bd)) / DAY_MS);
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);
  const andDays = d => d ? ' e ' + plural(d, 'dia', 'dias') : '';
  if (days <= 0) return 'Nasceu hoje';
  if (days < 7) return plural(days, 'dia', 'dias');
  const anniv = k => { const y = by + Math.floor((bm - 1 + k) / 12), m = (bm - 1 + k) % 12;
    return Date.UTC(y, m, Math.min(bd, new Date(Date.UTC(y, m + 1, 0)).getUTCDate())) };
  let months = 0; while (anniv(months + 1) <= t) months++;
  if (months < 3) return plural(Math.floor(days / 7), 'semana', 'semanas') + andDays(days % 7);
  if (months < 12) return months + ' meses' + andDays(Math.round((t - anniv(months)) / DAY_MS));
  const y = Math.floor(months / 12), m = months % 12;
  return plural(y, 'ano', 'anos') + (m ? ' e ' + plural(m, 'mês', 'meses') : '');
}

/* ---------- crescimento ---------- */

// Número digitado com vírgula ou ponto: null se vazio, NaN se inválido.
export const parseNum = s => { const t = String(s ?? '').trim().replace(',', '.'); return t === '' ? null : /^\d+(\.\d+)?$/.test(t) ? Number(t) : NaN };
const dec = (n, d) => n.toFixed(d).replace('.', ',');
export const fmtKg = g => dec(g / 1000, 3) + ' kg';
export const fmtCm = c => dec(c, 1) + ' cm';
export const fmtDelta = g => (g > 0 ? '+' : g < 0 ? '−' : '') + Math.abs(g) + ' g';
// Dias entre duas datas AAAA-MM-DD (b − a), sem fuso.
export const daysBetween = (a, b) => Math.round((Date.UTC(+b.slice(0, 4), +b.slice(5, 7) - 1, +b.slice(8, 10)) - Date.UTC(+a.slice(0, 4), +a.slice(5, 7) - 1, +a.slice(8, 10))) / DAY_MS);
// Idade do bebê na data da medida, pela regra do cabeçalho; "Nascimento" no próprio dia.
export const ageAt = (birth, date) => date === birth ? 'Nascimento' : babyAge(birth, new Date(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)));

// Campos do formulário → { error } ou { data } com date, weightG, lengthCm, headCm.
export function growthInput({ date, kg, length, head }, { birth, today = new Date() } = {}) {
  const w = parseNum(kg), l = parseNum(length), h = parseNum(head);
  if (w === null && l === null && h === null) return { error: 'Informe pelo menos uma medida' };
  if (w !== null && !(w >= 0.5 && w <= 30)) return { error: 'O peso deve ficar entre 0,5 e 30 kg (ex.: 4,82)' };
  if (l !== null && !(l >= 25 && l <= 120)) return { error: 'O comprimento deve ficar entre 25 e 120 cm' };
  if (h !== null && !(h >= 20 && h <= 60)) return { error: 'O perímetro da cabeça deve ficar entre 20 e 60 cm' };
  if (!isIsoDate(date)) return { error: 'Informe a data' };
  if (date > isoDate(today)) return { error: 'A data não pode estar no futuro' };
  if (birth && date < birth) return { error: 'A data não pode ser antes do nascimento' };
  const cm = v => v === null ? null : Math.round(v * 10) / 10;
  return { data: { date, weightG: w === null ? null : Math.round(w * 1000), lengthCm: cm(l), headCm: cm(h) } };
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
    gain = fmtDelta(d) + (days > 0 ? ' em ' + days + (days === 1 ? ' dia' : ' dias') + ' · ' + (d < 0 ? '−' : '') + Math.abs(Math.round(d / days)) + ' g/dia' : ' no mesmo dia');
  }
  return { weight: ws[0] || null, gain, length: last('lengthCm'), head: last('headCm') };
}

// Erros do formulário do bebê, na ordem da spec (o primeiro é mostrado). withName: o campo "Seu nome" existe.
export function babyError({babyName,birth,name},{withName=false,today=new Date()}={}){
  if(!String(babyName||'').trim())return 'Informe o nome do bebê';
  if(!birth)return 'Informe a data de nascimento';
  if(!isIsoDate(birth))return 'Informe a data de nascimento';
  if(birth>isoDate(today))return 'A data de nascimento não pode estar no futuro';
  if(withName&&!String(name||'').trim())return 'Informe o seu nome';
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
export const FEEDBACK_KINDS = { praise: 'Elogio', problem: 'Problema', idea: 'Ideia', other: 'Outro' };
// Valida e monta a opinião (sem createdAt, gravado com o horário do servidor). Devolve { error } ou { data }.
export function feedbackInput({ source, score = null, category = null, message = '', withEmail = false },
  { uid, email = null, appVersion = '', installed = false }) {
  const sc = score == null || score === '' ? null : Number(score);
  const msg = String(message ?? '').trim().slice(0, FEEDBACK_MAX);
  if (sc !== null && !(Number.isInteger(sc) && sc >= 1 && sc <= 5)) return { error: 'Escolha uma nota' };
  if (source === 'survey') { if (sc === null) return { error: 'Escolha uma nota' } }
  else if (source === 'menu') {
    if (!FEEDBACK_KINDS[category]) return { error: 'Escolha o tipo da mensagem' };
    if (msg.replace(/\s/g, '').length < 3) return { error: 'Escreva sua mensagem' };
  } else return { error: 'Origem inválida' };
  return { data: { uid, source, score: sc, category: source === 'menu' ? category : null, message: msg,
    email: withEmail && email ? email : null, appVersion: String(appVersion || '').slice(0, 30), installed: !!installed } };
}
// Link de "Indicar a outra família": a landing (site.json) ou, sem ela, o endereço do app.
export const shareUrl = ({ landing = null, domain = null, origin }) => landing || (domain ? 'https://' + domain : origin);
