// Login com Google e destino depois do login: convite, diário ou criação do diário.
import { auth, GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, signOut,
  getDoc, setDoc, updateDoc } from './firebase.js';
import { $, store, gate, loading, standalone } from './ui.js';
import { S, nav, refs } from './state.js';
import { firstName } from './util.js';
import { pendingInvite } from './invites.js';

const TXT_IN='Registre as mamadas e o crescimento do seu bebê e acompanhe junto com quem cuida dele.';
const TXT_INVITE='Você recebeu um convite para acompanhar um bebê no Baby Evolution. Entre com o Google para aceitar.';
const NO_NET_FIRST='Sem internet. Conecte-se para abrir o diário pela primeira vez neste aparelho.';
const BABY_KEY='mamadas.baby';   // nome do bebê da última leitura, para o aviso de perda de acesso

export const logout=()=>signOut(auth);
export const rememberBaby=(f,name)=>store.set(BABY_KEY,{f,name});

function loginError(e){const c=e&&e.code||'';
  if(c==='auth/unauthorized-domain')return 'Este endereço não está autorizado no Firebase Authentication.';
  if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request')return 'Login cancelado.';
  if(c==='auth/network-request-failed')return 'Sem internet para entrar. Tente de novo quando conectar.';
  return 'Não foi possível entrar ('+c+').'}
const gateIn=msg=>gate(msg||(pendingInvite()?TXT_INVITE:TXT_IN),{login:true,privacy:true});
async function login(){
  const p=new GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});
  gate('Abrindo o Google…');
  // Redirecionamento no app instalado (e nos emuladores, em desenvolvimento); popup no navegador.
  try{if(standalone()||auth.emulatorConfig)await signInWithRedirect(auth,p);else await signInWithPopup(auth,p)}
  catch(e){if(e&&e.code==='auth/popup-blocked'){await signInWithRedirect(auth,p);return}gateIn(loginError(e))}
}
export async function otherAccount(){await signOut(auth);login()}

export function initSession(){
  getRedirectResult(auth).catch(e=>gateIn(loginError(e)));
  $('bLogin').addEventListener('click',login);
  $('bOther').addEventListener('click',otherAccount);
  onAuthStateChanged(auth,u=>{
    nav.closeDiary();S.user=u;S.profile=null;
    if(!u){gateIn();return}
    route();
  });
}

// Lê o diário e o próprio membro (do servidor, ou do aparelho sem internet).
// 'ok': abre; 'lost': não existe ou não é mais membro; 'offline': nada guardado no aparelho.
export async function loadFamily(f){
  try{
    const [fs,ms]=await Promise.all([getDoc(refs.family(f)),getDoc(refs.member(S.user.uid,f))]);
    if(!fs.exists()||!ms.exists())return 'lost';
    S.familyId=f;S.family=fs.data();rememberBaby(f,S.family.babyName);
    return 'ok';
  }catch(e){console.warn('[mamadas] abrir diário:',e&&e.code,e&&e.message);return e&&e.code==='permission-denied'?'lost':'offline'}
}

export async function route({skipInvite=false}={}){
  const u=S.user;loading();
  let snap;
  try{snap=await getDoc(refs.user())}catch(e){console.warn('[mamadas] ler usuário:',e&&e.code,e&&e.message);if(S.user===u)gate(NO_NET_FIRST,{other:true});return}
  if(S.user!==u)return;
  if(snap.exists())S.profile=snap.data();
  else{S.profile={name:firstName(u.displayName,u.email),familyId:null,createdAt:Date.now()};setDoc(refs.user(),S.profile).catch(()=>{})}
  const code=!skipInvite&&pendingInvite();
  if(code){nav.invite(code);return}
  const f=S.profile.familyId;
  if(f){
    const r=await loadFamily(f);
    if(S.user!==u)return;
    if(r==='ok'){nav.openDiary();return}
    if(r==='offline'){gate(NO_NET_FIRST,{other:true});return}
    lostAccess(f);return;
  }
  nav.welcome();
}

// Removida do diário, ou diário excluído: zera familyId e volta à criação com o aviso.
export function lostAccess(f){
  if(S.leaving)return;
  const b=store.get(BABY_KEY,null),name=b&&b.f===f?b.name:'';
  nav.closeDiary();
  if(S.profile&&S.profile.familyId===f){S.profile.familyId=null;updateDoc(refs.user(),{familyId:null}).catch(e=>console.warn('[mamadas] zerar familyId:',e&&e.code,e&&e.message))}
  nav.welcome(name?'Você não faz mais parte do diário de '+name+'.':'');
}
