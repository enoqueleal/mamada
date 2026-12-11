// Ajudantes de tela: elementos, avisos, folhas (com o voltar do celular) e troca de telas.
import { t } from './i18n.js';

export const $=id=>document.getElementById(id);
export const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},
  del(k){try{localStorage.removeItem(k)}catch(e){}}};
export const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
export const buzz=()=>{try{navigator.vibrate&&navigator.vibrate(15)}catch(e){}};

/* ---------- aviso (toast), opcionalmente com ação ("Desfazer") ---------- */
// Fica na camada de cima (popover), para aparecer também sobre uma folha aberta.
export function toast(m,{label='',action=null}={}){
  const t=$('toast'),b=$('toastAct');
  $('toastMsg').textContent=m;b.hidden=!action;b.textContent=label;
  b.onclick=action?()=>{hideToast();action()}:null;
  t.classList.toggle('act',!!action);
  try{if(t.showPopover){if(t.matches(':popover-open'))t.hidePopover();t.showPopover()}}catch(e){}
  t.classList.add('show');clearTimeout(toast.h);toast.h=setTimeout(hideToast,action?5000:2600);
}
function hideToast(){const t=$('toast');t.classList.remove('show','act');$('toastAct').onclick=null;
  setTimeout(()=>{try{if(!t.classList.contains('show')&&t.matches(':popover-open'))t.hidePopover()}catch(e){}},250)}

/* ---------- folhas ---------- */
// Cada folha aberta ganha uma entrada no histórico (o endereço não muda): o voltar do celular fecha a de cima.
// Fechar pelo app volta o histórico também; enquanto essa volta não termina, novas folhas esperam na fila.
const stack=[];let pending=0;const queue=[];
let replaceNext=false;
const closeEl=d=>{try{d.close()}catch(e){d.removeAttribute('open')}};
// Foco na própria folha (não no primeiro botão nem num campo, que abriria o teclado no celular).
const openEl=d=>{try{d.showModal()}catch(e){d.setAttribute('open','')}try{d.focus({preventScroll:true})}catch(e){}};

export function show(d,{replace=false}={}){
  if(pending){queue.push([d,{replace}]);return}
  replace=replace||replaceNext;replaceNext=false;
  if(stack.includes(d))return;
  const top=stack[stack.length-1];
  if(replace&&top){stack.pop();closeEl(top);history.replaceState({sheet:d.id,depth:stack.length+1},'')}
  else history.pushState({sheet:d.id,depth:stack.length+1},'');
  openEl(d);stack.push(d);
}
// Fecha a folha e as que estiverem por cima dela.
export function hide(d){
  const i=stack.indexOf(d);
  if(i<0){if(d.open)closeEl(d);return}
  const n=stack.length-i;stack.splice(i).forEach(closeEl);
  pending++;history.go(-n);
}
export const hideAll=()=>{if(stack.length)hide(stack[0]);document.querySelectorAll('dialog[open]').forEach(closeEl)};
export const isOpen=d=>stack.includes(d);
// Ação disparada de dentro de uma folha (o menu) que abre outra: a nova substitui a de origem no histórico.
export function via(from,fn){
  replaceNext=isOpen(from);
  try{fn()}finally{if(replaceNext){replaceNext=false;hide(from)}}
}

addEventListener('popstate',()=>{
  if(pending){pending--;if(!pending)queue.splice(0).forEach(([d,o])=>show(d,o));return}
  // Fecha as folhas acima da profundidade da entrada atual (voltar uma ou várias de uma vez).
  const k=history.state&&history.state.depth||0;
  while(stack.length>k)closeEl(stack.pop());
});

function initSheets(){
  document.querySelectorAll('dialog').forEach(d=>{
    d.addEventListener('cancel',e=>{e.preventDefault();hide(d)});   // Esc
    // Toque fora (no fundo escurecido): fecha, menos nos formulários com dados digitados (data-keep).
    d.addEventListener('click',e=>{
      if(e.target!==d||d.hasAttribute('data-keep'))return;
      const r=d.getBoundingClientRect();
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)hide(d);
    });
  });
  document.addEventListener('click',e=>{const b=e.target.closest('[data-close]');if(b)hide(b.closest('dialog'))});
}
initSheets();

/* ---------- telas ---------- */
// gate (entrada), welcome (criar o diário), invite (convite) e app (o diário). Só uma aparece.
const SCREENS=['gate','welcome','invite','app'];
export function screen(name){
  SCREENS.forEach(s=>{$(s).hidden=s!==name});
  if(name!=='app')hideAll();
  window.scrollTo(0,0);
}
// Entrada. Carregando: só o ícone; o texto aparece se levar mais de 2 s.
export function gate(msg,{login=false,other=false,privacy=false}={}){
  screen('gate');const m=$('gMsg');clearTimeout(gate.h);
  m.textContent=msg;delete m.dataset.loading;
  $('bLogin').hidden=!login;$('bOther').hidden=!other;$('gPriv').hidden=!privacy}
export function loading(){
  gate('');const m=$('gMsg');m.dataset.loading='1';
  gate.h=setTimeout(()=>{if(m.dataset.loading&&!$('gate').hidden)m.textContent=t('loading')},2000);
}

// Botões de escolha (grupo .seg com data-v): um marcado ou nenhum; tocar de novo no marcado desmarca.
export function initChoice(g,{toggle=true}={}){
  g.addEventListener('click',e=>{const b=e.target.closest('button[data-v]');if(!b)return;
    const on=b.getAttribute('aria-pressed')==='true';
    g.querySelectorAll('button[data-v]').forEach(x=>x.setAttribute('aria-pressed','false'));
    if(!on||!toggle)b.setAttribute('aria-pressed','true');
    g.dispatchEvent(new CustomEvent('choice',{detail:getChoice(g)}));
  });
}
export const getChoice=g=>{const b=g.querySelector('button[aria-pressed="true"]');return b?b.dataset.v:null};
export const setChoice=(g,v)=>g.querySelectorAll('button[data-v]').forEach(b=>b.setAttribute('aria-pressed',String(v!=null&&b.dataset.v===String(v))));

// Botão de duas etapas: o primeiro toque troca o texto; o segundo, em até 3 s, confirma.
export function confirmTap(b,again,fn){
  if(b.dataset.c==='1'){b.dataset.c='';b.textContent=b.dataset.t;fn();return}
  b.dataset.t=b.dataset.t||b.textContent;b.dataset.c='1';b.textContent=again;
  clearTimeout(b._h);b._h=setTimeout(()=>{b.dataset.c='';b.textContent=b.dataset.t},3000);
}
