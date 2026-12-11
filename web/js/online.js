// Operações que exigem o servidor: criar o diário, criar/ver/aceitar convite, e excluir o diário.
// O Firestore não falha uma escrita sem internet (ela fica pendente) e uma leitura cai no cache. Por isso
// essas operações conferem a conexão antes e usam transações ou leituras do servidor, com tempo-limite.
import { toast } from './ui.js';
import { t } from './i18n.js';

const TIMEOUT = 15000;
export class Offline extends Error {}

// Envolve uma promessa que depende do servidor: sem resposta em 15 s, ou erro de conexão, vira Offline.
export function server(p){
  let h;const t=new Promise((_,rej)=>{h=setTimeout(()=>rej(new Offline()),TIMEOUT)});
  return Promise.race([p,t]).finally(()=>clearTimeout(h)).catch(e=>{
    if(e instanceof Offline||e&&(e.code==='unavailable'||e.code==='deadline-exceeded'))throw new Offline();
    throw e});
}

export const offlineMsg=action=>t('offline.msg',{action});

// Roda fn só com internet. Sem conexão, mostra "Sem internet. Conecte-se para {action}." (ou chama onOffline);
// action já vem traduzida (chaves offline.* dos dicionários).
// e devolve OFFLINE. Outros erros seguem para quem chamou.
export const OFFLINE=Symbol('offline');
export async function needsServer(action,fn,onOffline=msg=>toast(msg)){
  try{
    if(!navigator.onLine)throw new Offline();
    return await fn();
  }catch(e){
    if(e instanceof Offline){onOffline(offlineMsg(action));return OFFLINE}
    throw e;
  }
}
