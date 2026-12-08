// Único arquivo que importa o SDK do Firebase: a versão fica num só lugar.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js';
import { getAuth, connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator }
  from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js';
import { getAnalytics, logEvent } from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-analytics.js';
import { gate } from './ui.js';

export { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, signOut }
  from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js';
export { collection, doc, getDoc, getDocs, getDocFromServer, getDocsFromServer, setDoc, updateDoc, deleteDoc,
  onSnapshot, query, where, orderBy, limit, writeBatch, runTransaction }
  from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js';

let cfg;
try{
  const r=await fetch('/__/firebase/init.json');if(!r.ok)throw 0;cfg=await r.json();
}catch(e){gate('Não consegui carregar a configuração. Abra o app pelo endereço do Firebase Hosting (…web.app) com internet ao menos uma vez.');throw e}
// Login no mesmo domínio do app: evita bloqueio de cookies de terceiros (Safari/iOS).
if(/\.(web\.app|firebaseapp\.com)$/.test(location.hostname))cfg.authDomain=location.host;
export const app=initializeApp(cfg);   // inclui o measurementId do Analytics, vindo do init.json
let analytics=null;
try{analytics=getAnalytics(app)}catch(e){}   // sem Analytics (ex.: bloqueador) o app segue funcionando
export const auth=getAuth(app);auth.languageCode='pt-BR';
export const db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
// Desenvolvimento (npm run dev): no próprio computador e com projeto de demonstração, usa os emuladores.
if(/^(localhost|127\.0\.0\.1)$/.test(location.hostname)&&String(cfg.projectId).startsWith('demo-')){
  connectAuthEmulator(auth,'http://127.0.0.1:9099',{disableWarnings:true});
  connectFirestoreEmulator(db,'127.0.0.1',8080);
}

// Eventos de uso, sem dados pessoais (nada de nomes, e-mails, uids ou ids). Uma falha não atrapalha o app.
export function track(name,params){try{if(analytics)logEvent(analytics,name,params)}catch(e){}}
