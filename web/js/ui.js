// Ajudantes de tela: elementos, avisos, diálogos e troca de telas.

export const $=id=>document.getElementById(id);
export const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}},
  del(k){try{localStorage.removeItem(k)}catch(e){}}};
export const toast=m=>{const t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('show'),2600)};
export const show=d=>{try{d.showModal()}catch(e){d.setAttribute('open','')}};
export const hide=d=>{try{d.close()}catch(e){d.removeAttribute('open')}};
export const hideAll=()=>document.querySelectorAll('dialog[open]').forEach(hide);
export const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;

// Telas: gate (entrada), welcome (criar o diário), invite (convite) e app (o diário). Só uma aparece.
const SCREENS=['gate','welcome','invite','app'];
export function screen(name){
  SCREENS.forEach(s=>{$(s).hidden=s!==name});
  if(name!=='app')hideAll();
  window.scrollTo(0,0);
}
export function gate(msg,{login=false,other=false,privacy=false}={}){
  screen('gate');$('gMsg').textContent=msg;$('bLogin').hidden=!login;$('bOther').hidden=!other;$('gPriv').hidden=!privacy}

// Botão de duas etapas: o primeiro toque troca o texto; o segundo, em até 3 s, confirma.
export function confirmTap(b,again,fn){
  if(b.dataset.c==='1'){b.dataset.c='';b.textContent=b.dataset.t;fn();return}
  b.dataset.t=b.dataset.t||b.textContent;b.dataset.c='1';b.textContent=again;
  clearTimeout(b._h);b._h=setTimeout(()=>{b.dataset.c='';b.textContent=b.dataset.t},3000);
}
