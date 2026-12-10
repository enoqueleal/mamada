// Ajustes (conta e nome nos registros) e exportação CSV.
import { db, query, orderBy, getDocs, writeBatch } from './firebase.js';
import { $, store, toast, show, hide } from './ui.js';
import { S, refs } from './state.js';
import { localInput, csvRows, csvText } from './util.js';
import { ASK_BURP, askBurp } from './feeds.js';
import { ASK_SURVEY, askSurvey, surveyOff } from './feedback.js';

export function openSettings(opts){
  $('sAcct').textContent='Conectado como '+(S.user&&S.user.email||'');
  $('sName').value=S.profile?S.profile.name:'';
  $('sAskBurp').checked=askBurp();
  $('sAskSurvey').checked=askSurvey();
  show($('setup'),opts);
}
// Nome em users/{uid} e no membro, numa só escrita (funciona sem internet).
function saveName(e){
  e.preventDefault();
  const n=$('sName').value.trim().slice(0,40);if(!n){toast('Informe o seu nome');return}
  const b=writeBatch(db);b.update(refs.user(),{name:n});b.update(refs.member(),{name:n});
  b.commit().catch(()=>toast('Não foi possível salvar'));
  S.profile.name=n;hide($('setup'));toast('Salvo');
}
let exporting=false;
export async function exportCsv(){
  // Busca todos os registros do diário (a tela só carrega os 500 mais recentes). Sem internet, usa o que está no aparelho.
  if(exporting)return;exporting=true;toast('Preparando o CSV…');
  let all;
  try{all=(await getDocs(query(refs.feeds(),orderBy('start','asc')))).docs.map(d=>({id:d.id,...d.data()})).filter(f=>typeof f.start==='number')}
  catch(e){exporting=false;toast(e&&e.code==='permission-denied'?'Sem permissão para exportar':'Não foi possível exportar');return}
  exporting=false;
  const blob=new Blob([csvText(csvRows(all))],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='mamadas-'+localInput(Date.now()).slice(0,10)+'.csv';
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}

export function initSettings(){
  $('sFrm').addEventListener('submit',saveName);
  // Vale na hora, só neste aparelho.
  $('sAskBurp').addEventListener('change',e=>store.set(ASK_BURP,e.target.checked));
  $('sAskSurvey').addEventListener('change',e=>{store.set(ASK_SURVEY,e.target.checked);if(!e.target.checked)surveyOff()});
}
