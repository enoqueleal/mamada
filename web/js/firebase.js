// Único arquivo que importa o SDK do Firebase: a versão fica num só lugar.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js';
import { getAuth, connectAuthEmulator, onAuthStateChanged as _onAuth } from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator, waitForPendingWrites }
  from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js';
import { initializeAnalytics, logEvent, setUserProperties } from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-analytics.js';
import { $, gate, store } from './ui.js';
import { moveTarget } from './util.js';
import { t, lang } from './i18n.js';
import { units } from './units.js';

export { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, signOut }
  from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js';
export { collection, doc, getDoc, getDocs, getDocFromServer, getDocsFromServer, setDoc, updateDoc, deleteDoc,
  onSnapshot, query, where, orderBy, limit, writeBatch, runTransaction, serverTimestamp }
  from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js';

const DEV=/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
// site.json, gerado pelo deploy: domínio do app (APP_DOMAIN) e endereço da landing (LANDING_DOMAIN), os dois opcionais.
const str=v=>typeof v==='string'&&v?v:null;
const siteP=fetch('/site.json',{cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null)
  .then(j=>({domain:str(j&&j.domain),landing:/^https:\/\/[A-Za-z0-9.-]+$/.test(str(j&&j.landing)||'')?j.landing:null}));
let cfg;
try{
  const r=await fetch('/__/firebase/init.json');if(!r.ok)throw 0;cfg=await r.json();
}catch(e){gate(t('gate.noConfig'));throw e}
const site=await siteP;
export const siteDomain=site.domain;   // sem ele, o endereço em que o app abriu
export const siteLanding=site.landing; // link de "Indicar a outra família"; sem ele, o endereço do app
// Login no mesmo domínio do app (…web.app ou o domínio próprio): evita bloqueio de cookies de terceiros (Safari/iOS).
if(!DEV)cfg.authDomain=location.host;
export const app=initializeApp(cfg);   // inclui o measurementId do Analytics, vindo do init.json
let analytics=null;
// Grupo de conteúdo "app" em tudo o que o app envia: separa o app da landing ("landing") na mesma propriedade do GA.
// Vai em cada evento, porque a tag do Google (contêiner do Tag Manager) ignora o config da página. O page_view
// automático sai da própria tag: o grupo dele é definido no contêiner, não aqui (um page_view daqui seria contado em dobro).
const GROUP={content_group:'app'};
try{analytics=initializeAnalytics(app)}catch(e){}   // sem Analytics (ex.: bloqueador) o app segue funcionando
export const auth=getAuth(app);auth.languageCode=lang()==='en'?'en':'pt-BR';   // telas do Google no idioma do app
export const db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
// Desenvolvimento (npm run dev): no próprio computador e com projeto de demonstração, usa os emuladores.
if(DEV&&String(cfg.projectId).startsWith('demo-')){
  connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});
  connectFirestoreEmulator(db,'127.0.0.1',8080);
}

// Eventos de uso, sem dados pessoais (nada de nomes, e-mails, uids ou ids). Uma falha não atrapalha o app.
export function track(name,params){try{if(analytics)logEvent(analytics,name,{...params,...GROUP})}catch(e){}}
// Idioma e unidades do app, como propriedades de usuário (sem dados pessoais).
export function setUserProps(){try{if(analytics)setUserProperties(analytics,{app_language:lang(),units:units()})}catch(e){}}
setUserProps();

// Endereço antigo → domínio do app, sem perder registros: espera o login ser restaurado e, com pessoa logada,
// o envio dos registros pendentes (tudo em até 10 s). Sem internet ou se a espera falhar, fica onde está.
// Devolve true quando a página está sendo trocada.
export async function moveIfOld(){
  const url=moveTarget({host:location.hostname,domain:siteDomain,path:location.pathname,search:location.search,
    hash:location.hash,invite:store.get('mamadas.invite',null)});
  if(!url||!navigator.onLine)return false;
  const m=$('gMsg');delete m.dataset.loading;m.textContent=t('loading');   // sem o aviso de 12 s durante a espera
  let t;
  try{
    await Promise.race([
      new Promise((ok,no)=>{t=setTimeout(no,10000)}),
      new Promise(ok=>{const off=_onAuth(auth,u=>{off();ok(u)})}).then(u=>u&&waitForPendingWrites(db))]);
  }catch(e){m.dataset.loading='1';return false}
  finally{clearTimeout(t)}
  location.replace(url);return true;
}
