// Ajustes (conta, nome nos registros, idioma, unidades e perguntas) e exportação CSV.
import { db, query, orderBy, getDocs, writeBatch, setUserProps } from './firebase.js';
import { $, store, toast, show, hide, initChoice, setChoice } from './ui.js';
import { S, nav, refs } from './state.js';
import { localInput, csvRows, csvText, csvName } from './util.js';
import { t, lang } from './i18n.js';
import { units, setUnits } from './units.js';
import { LANG_KEY, UNITS_KEY } from './boot.js';
import { ASK_BURP, askBurp } from './feeds.js';
import { ASK_SURVEY, askSurvey, surveyOff } from './feedback.js';

export function openSettings(opts){
  $('sAcct').textContent=t('signedInAs',{email:S.user&&S.user.email||''});
  setChoice($('sLang'),lang());setChoice($('sUnits'),units());
  $('sName').value=S.profile?S.profile.name:'';
  $('sAskBurp').checked=askBurp();
  $('sAskSurvey').checked=askSurvey();
  show($('setup'),opts);
}
// Nome em users/{uid} e no membro, numa só escrita (funciona sem internet).
function saveName(e){
  e.preventDefault();
  const n=$('sName').value.trim().slice(0,40);if(!n){toast(t('baby.err.yourName'));return}
  const b=writeBatch(db);b.update(refs.user(),{name:n});b.update(refs.member(),{name:n});
  b.commit().catch(()=>toast(t('err.save')));
  S.profile.name=n;hide($('setup'));toast(t('saved'));
}
let exporting=false;
export async function exportCsv(){
  // Busca todos os registros do diário (a tela só carrega os 500 mais recentes). Sem internet, usa o que está no aparelho.
  if(exporting)return;exporting=true;toast(t('csv.preparing'));
  let all;
  try{all=(await getDocs(query(refs.feeds(),orderBy('start','asc')))).docs.map(d=>({id:d.id,...d.data()})).filter(f=>typeof f.start==='number')}
  catch(e){exporting=false;toast(t(e&&e.code==='permission-denied'?'csv.denied':'csv.err'));return}
  exporting=false;
  const blob=new Blob([csvText(csvRows(all))],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=csvName(localInput(Date.now()).slice(0,10));
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}

export function initSettings(){
  $('sFrm').addEventListener('submit',saveName);
  // Vale na hora, só neste aparelho.
  $('sAskBurp').addEventListener('change',e=>store.set(ASK_BURP,e.target.checked));
  $('sAskSurvey').addEventListener('change',e=>{store.set(ASK_SURVEY,e.target.checked);if(!e.target.checked)surveyOff()});
  // Idioma: grava e recarrega (o app redesenha tudo no novo idioma). Unidades: valem na hora.
  initChoice($('sLang'),{toggle:false});initChoice($('sUnits'),{toggle:false});
  $('sLang').addEventListener('choice',e=>{const v=e.detail;if(!v||v===lang())return;store.set(LANG_KEY,v);location.reload()});
  $('sUnits').addEventListener('choice',e=>{const v=e.detail;if(!v||v===units())return;
    store.set(UNITS_KEY,v);setUnits(v);setUserProps();nav.unitsChanged&&nav.unitsChanged()});
}
