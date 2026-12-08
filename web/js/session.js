// Login com Google e estado da sessão (usuário e nome que aparece nos registros).
import { auth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, signOut } from './firebase.js';
import { $, store, gate, standalone } from './ui.js';

export const session={user:null,name:store.get('mamadas.name','')};
export function setName(n){session.name=n;store.set('mamadas.name',n)}
export const logout=()=>signOut(auth);

function loginError(e){const c=e&&e.code||'';
  if(c==='auth/unauthorized-domain')return 'Este endereço não está autorizado no Firebase Authentication.';
  if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request')return 'Login cancelado.';
  if(c==='auth/network-request-failed')return 'Sem internet para entrar. Tente de novo quando conectar.';
  return 'Não foi possível entrar ('+c+').'}
async function login(){
  const p=new GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});
  gate('Abrindo o Google…');
  try{if(standalone())await signInWithRedirect(auth,p);else await signInWithPopup(auth,p)}
  catch(e){if(e&&e.code==='auth/popup-blocked'){await signInWithRedirect(auth,p);return}gate(loginError(e),{login:true})}
}
export function denied(){gate('A conta '+(session.user&&session.user.email||'')+' não tem acesso a este diário. Peça para incluírem o seu e-mail.',{other:true})}

// onIn: chamado ao entrar; onChange: chamado a cada troca de conta (antes de onIn), para limpar o estado.
export function initSession({onChange,onIn}){
  getRedirectResult(auth).catch(e=>gate(loginError(e),{login:true}));
  $('bLogin').addEventListener('click',login);
  $('bOther').addEventListener('click',async()=>{await signOut(auth);login()});
  onAuthStateChanged(auth,u=>{
    onChange();session.user=u;
    if(!u){gate('Registro das mamadas, compartilhado entre vocês dois.',{login:true});return}
    if(!session.name)setName((u.displayName||u.email||'').split(/[ @]/)[0].slice(0,40));
    document.body.classList.add('in');onIn();
  });
}
