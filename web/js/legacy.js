// Importação da versão anterior: copia feeds (raiz) para o diário, com os mesmos ids. Só leitura na origem.
import { db, doc, getDocs, getDocsFromServer, query, limit, writeBatch } from './firebase.js';
import { $, toast } from './ui.js';
import { S, refs, isOwner } from './state.js';
import { needsServer, server, OFFLINE } from './online.js';
import { legacyToFeed, BATCH_SIZE } from './util.js';

// Leitura de teste, só ao abrir "Ajustes": permitida para quem está em ALLOWED_EMAILS e com mamadas antigas.
export async function probeLegacy(){
  const b=$('sImport');b.hidden=true;
  if(!isOwner())return;
  try{const s=await getDocs(query(refs.legacyFeeds(),limit(1)));b.hidden=s.empty}catch(e){}
}

async function importLegacy(){
  const b=$('sImport');if(b.disabled||!isOwner())return;
  b.disabled=true;toast('Importando…');
  const uid=S.user.uid,f=S.familyId;
  try{
    const n=await needsServer('importar',async()=>{
      const s=await server(getDocsFromServer(refs.legacyFeeds()));
      const docs=s.docs.filter(d=>typeof d.data().start==='number');
      for(let i=0;i<docs.length;i+=BATCH_SIZE){
        const w=writeBatch(db);
        docs.slice(i,i+BATCH_SIZE).forEach(d=>w.set(doc(refs.feeds(f),d.id),legacyToFeed(d.data(),uid)));
        await server(w.commit());
      }
      return docs.length;
    });
    if(n!==OFFLINE)toast(n+' mamadas importadas');
  }catch(e){toast('Não foi possível importar. Tente de novo.')}
  finally{b.disabled=false}
}

export function initLegacy(){$('sImport').addEventListener('click',importLegacy)}
