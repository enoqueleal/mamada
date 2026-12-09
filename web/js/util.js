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
// ml de mamadeira do dia (da meia-noite até agora), com a divisão por leite (as sem tipo entram só no total).
export function mlToday(feeds,now=Date.now()){
  const k=dayKey(now),r={total:0,breast:0,formula:0};
  feeds.forEach(f=>{if(f.side!=='M'||!f.ml||dayKey(f.start)!==k||f.start>now)return;
    r.total+=f.ml;if(f.milk==='breast'||f.milk==='formula')r[f.milk]+=f.ml});
  return r;
}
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

// Erros do formulário do bebê, na ordem da spec (o primeiro é mostrado). withName: o campo "Seu nome" existe.
export function babyError({babyName,birth,name},{withName=false,today=new Date()}={}){
  if(!String(babyName||'').trim())return 'Informe o nome do bebê';
  if(!birth)return 'Informe a data de nascimento';
  if(!isIsoDate(birth))return 'Informe a data de nascimento';
  if(birth>isoDate(today))return 'A data de nascimento não pode estar no futuro';
  if(withName&&!String(name||'').trim())return 'Informe o seu nome';
  return '';
}
