// Ajudantes de tela: elementos, avisos, diálogos e a tela de entrada.

export const $=id=>document.getElementById(id);
export const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
export const toast=m=>{const t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('show'),2200)};
export const show=d=>{try{d.showModal()}catch(e){d.setAttribute('open','')}};
export const hide=d=>{try{d.close()}catch(e){d.removeAttribute('open')}};
export const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
export function gate(msg,{login=false,other=false}={}){document.body.classList.remove('in');$('gMsg').textContent=msg;$('bLogin').hidden=!login;$('bOther').hidden=!other}
