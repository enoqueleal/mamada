// Ajustes: nome nos registros, dados do bebê, pessoas, importação, exportação CSV, privacidade e sair.
import { db, query, orderBy, getDocs, writeBatch } from './firebase.js';
import { $, toast, show, hide } from './ui.js';
import { S, refs, isOwner } from './state.js';
import { localInput, csvRows, csvText } from './util.js';
import { logout } from './session.js';
import { openBaby } from './family.js';
import { openPeople } from './members.js';
import { probeLegacy } from './legacy.js';

function openSettings(){
  $('sAcct').textContent='Conectado como '+(S.user&&S.user.email||'');
  $('sName').value=S.profile?S.profile.name:'';
  $('sBaby').hidden=!isOwner();
  show($('setup'));probeLegacy();
}
// Nome em users/{uid} e no membro, numa só escrita (funciona sem internet).
function saveName(e){
  e.preventDefault();
  const n=$('sName').value.trim().slice(0,40);if(!n){toast('Informe o seu nome');return}
  const b=writeBatch(db);b.update(refs.user(),{name:n});b.update(refs.member(),{name:n});
  b.commit().catch(()=>toast('Não foi possível salvar'));
  S.profile.name=n;toast('Salvo');
}
async function exportCsv(){
  // Busca todos os registros do diário (a tela só carrega os 500 mais recentes). Sem internet, usa o que está no aparelho.
  const b=$('sExport');if(b.disabled)return;b.disabled=true;toast('Preparando o CSV…');
  let all;
  try{all=(await getDocs(query(refs.feeds(),orderBy('start','asc')))).docs.map(d=>({id:d.id,...d.data()})).filter(f=>typeof f.start==='number')}
  catch(e){b.disabled=false;toast(e&&e.code==='permission-denied'?'Sem permissão para exportar':'Não foi possível exportar');return}
  b.disabled=false;
  const blob=new Blob([csvText(csvRows(all))],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='mamadas-'+localInput(Date.now()).slice(0,10)+'.csv';
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}

export function initSettings(){
  $('bGear').addEventListener('click',openSettings);
  $('sFrm').addEventListener('submit',saveName);
  $('sClose').addEventListener('click',()=>hide($('setup')));
  $('sBaby').addEventListener('click',()=>{hide($('setup'));openBaby()});
  $('sPeople').addEventListener('click',()=>{hide($('setup'));openPeople()});
  $('sExport').addEventListener('click',exportCsv);
  $('sOut').addEventListener('click',async()=>{hide($('setup'));await logout()});
}
