// Ajustes (nome, sair) e exportação CSV.
import { feedsCol, query, orderBy, getDocs } from './firebase.js';
import { $, toast, show, hide } from './ui.js';
import { session, setName, logout } from './session.js';
import { localInput, csvRows, csvText } from './util.js';

export function initSettings(){
  $('bGear').addEventListener('click',()=>{$('sAcct').textContent='Conectado como '+(session.user&&session.user.email||'');$('sName').value=session.name;show($('setup'))});
  $('sFrm').addEventListener('submit',e=>{e.preventDefault();const n=$('sName').value.trim().slice(0,40);if(n)setName(n);hide($('setup'));toast('Salvo')});
  $('sOut').addEventListener('click',async()=>{hide($('setup'));await logout()});
  $('sExport').addEventListener('click',async()=>{
    // Busca todos os registros (a tela só carrega os 500 mais recentes). Sem internet, usa o que está no aparelho.
    const b=$('sExport');if(b.disabled)return;b.disabled=true;toast('Preparando o CSV…');
    let all;
    try{all=(await getDocs(query(feedsCol,orderBy('start','asc')))).docs.map(d=>({id:d.id,...d.data()})).filter(f=>typeof f.start==='number')}
    catch(e){b.disabled=false;toast(e&&e.code==='permission-denied'?'Sem permissão para exportar':'Não foi possível exportar');return}
    b.disabled=false;
    const blob=new Blob([csvText(csvRows(all))],{type:'text/csv;charset=utf-8'});
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='mamadas-'+localInput(Date.now()).slice(0,10)+'.csv';
    document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000)});
}
