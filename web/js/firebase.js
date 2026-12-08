// Único arquivo que importa o SDK do Firebase: a versão fica num só lugar.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-app.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js';
import { initializeFirestore, persistentLocalCache, persistentMultipleTabManager, collection, doc }
  from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js';
import { getAnalytics } from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-analytics.js';
import { gate } from './ui.js';

export { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult, signOut }
  from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js';
export { collection, doc, setDoc, deleteDoc, onSnapshot, query, orderBy, limit, getDocs, writeBatch }
  from 'https://www.gstatic.com/firebasejs/13.2.0/firebase-firestore.js';

let cfg;
try{
  const r=await fetch('/__/firebase/init.json');if(!r.ok)throw 0;cfg=await r.json();
}catch(e){gate('Não consegui carregar a configuração. Abra o app pelo endereço do Firebase Hosting (…web.app) com internet ao menos uma vez.');throw e}
// Login no mesmo domínio do app: evita bloqueio de cookies de terceiros (Safari/iOS).
if(/\.(web\.app|firebaseapp\.com)$/.test(location.hostname))cfg.authDomain=location.host;
export const app=initializeApp(cfg);   // inclui o measurementId do Analytics, vindo do init.json
try{getAnalytics(app)}catch(e){}   // sem Analytics (ex.: bloqueador) o app segue funcionando
export const auth=getAuth(app);auth.languageCode='pt-BR';
export const db=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});
export const feedsCol=collection(db,'feeds'),nowRef=doc(db,'state','now');
