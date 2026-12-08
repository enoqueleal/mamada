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
export const feedData=o=>({start:o.start,end:o.end??null,side:o.side,ml:o.ml??null,note:(o.note||'').slice(0,300),by:(o.by||'').slice(0,40),
  switched:o.switched===true,last:o.last==='E'||o.last==='D'?o.last:null});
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
export const csvRows=all=>[['data','inicio','fim','duracao_min','tipo','ml','quem','observacao']].concat(all.map(f=>[
  new Date(f.start).toLocaleDateString('pt-BR'),hm(f.start),f.end?hm(f.end):'',f.end&&f.side!=='M'?Math.round((f.end-f.start)/60000):'',SIDES[f.side]||'',f.ml||'',f.by||'',f.note||'']));
const csvCell=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
export const csvText=rows=>'﻿'+rows.map(r=>r.map(csvCell).join(';')).join('\r\n');
