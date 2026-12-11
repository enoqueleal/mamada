// Novidades da versão: a folha "Novidades" depois de atualizar (uma vez por versão, por aparelho) e o histórico no menu.
import { track } from './firebase.js';
import { $, store, show } from './ui.js';
import { S } from './state.js';
import { whenLoaded } from './feeds.js';
import { esc, longDate, newsSince } from './util.js';
import { t, lang } from './i18n.js';
import { RELEASES } from './releases.js';

const SEEN='mamadas.seenVersion',MENU='mamadas.newsMenuSeen';
const current=()=>RELEASES[0].version;

function fill(list){
  $('newsBody').innerHTML=list.map(r=>'<section><h3>'+esc(longDate(r.date))+'</h3><ul>'
    +(r.items[lang()]||r.items.pt).map(i=>'<li>'+esc(i)+'</li>').join('')+'</ul></section>').join('');
}
function open(list,source){fill(list);show($('newsDlg'));try{$('newsDlg').scrollTop=0}catch(e){}track('release_notes_viewed',{source})}

// Diário aberto (sem atalho do ícone): depois das mamadas carregarem e se nenhuma outra folha estiver aberta.
export function newsOnDiaryOpen(){
  whenLoaded(()=>setTimeout(()=>{
    if(!S.familyId||$('app').hidden)return;
    const seen=store.get(SEEN,null);
    if(!seen){store.set(SEEN,current());return}   // primeira vez neste aparelho: nada a contar
    if(seen===current())return;
    const list=newsSince(RELEASES,seen);
    if(!list.length){store.set(SEEN,current());return}
    if(document.querySelector('dialog[open]'))return;   // fica para a próxima abertura
    store.set(SEEN,current());open(list,'auto');
  },600));
}

// Item do menu: ponto de destaque até o primeiro toque neste aparelho.
export function renderNewsItem(){
  const fresh=!store.get(MENU,false);
  $('mNewsDot').hidden=!fresh;
  $('mNews').setAttribute('aria-label',t(fresh?'news.menuNew':'news.menu'));
}
export function openNews(){store.set(MENU,true);renderNewsItem();open(RELEASES,'menu')}
