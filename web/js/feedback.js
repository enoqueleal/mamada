// Pesquisa de satisfação (cartão na tela principal) e opiniões (folha "Sua opinião" / "Enviar opinião").
// As opiniões vão para feedback/{id}, só de envio: sem id do diário nem dados do bebê.
import { db, doc, collection, setDoc, serverTimestamp, track, siteDomain, siteLanding } from './firebase.js';
import { $, store, toast, show, hide, standalone, buzz } from './ui.js';
import { S } from './state.js';
import { isoDate, surveyState, surveyCount, surveyAnswered, surveyDismissed, surveyDue, feedbackInput, shareUrl, FEEDBACK_MAX } from './util.js';

export const ASK_SURVEY='mamadas.askSurvey';   // ligado por padrão; Ajustes desliga neste aparelho
export const askSurvey=()=>store.get(ASK_SURVEY,true)!==false;
const key=()=>'mamadas.survey.'+S.user.uid;
const getState=()=>surveyState(store.get(key(),null),isoDate());
const putState=s=>store.set(key(),s);

// Versão do app: o nome do cache do service worker (a VERSION de sw.js).
let appVersion='';
try{caches.keys().then(k=>{appVersion=k.find(x=>x.startsWith('mamadas-'))||''}).catch(()=>{})}catch(e){}

/* ---------- cartão ---------- */
const card=()=>$('survey');
export function hideSurvey(){card().hidden=true}
function showSurvey(){if(!card().hidden)return;card().hidden=false;track('feedback_prompt_shown')}

// Um diário abriu: marca a primeira abertura (firstSeen) e esconde um cartão que tenha ficado de outro diário.
export function surveyDiaryOpened(){if(!S.user)return;hideSurvey();putState(getState())}
export function surveyOff(){hideSurvey()}

// Uma mamada nova foi salva por esta pessoa (cronômetro, formulário ou mamadeira). fromTimer: o cronômetro acabou de parar.
export function feedSaved({fromTimer=false,running=false}={}){
  if(!S.user)return;
  const s=surveyCount(store.get(key(),null),isoDate());putState(s);
  if(!surveyDue(s,{today:isoDate(),enabled:askSurvey()}))return;
  if(!fromTimer&&running)return;
  // "Mamada salva" (arrotou?) aberta: o cartão espera ela fechar.
  const done=$('doneDlg');
  if(done.open){done.addEventListener('close',()=>{if(!document.querySelector('dialog[open]'))showSurvey()},{once:true});return}
  if(document.querySelector('dialog[open]'))return;   // outra folha aberta: espera a próxima mamada
  showSurvey();
}

/* ---------- folha ---------- */
let mode='survey',done=false,lastSent=0,sendTimer=null;
const faces=()=>$('fbScore');
const score=()=>{const b=faces().querySelector('button[aria-pressed="true"]');return b?Number(b.dataset.v):null};
const setScore=v=>faces().querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(v!=null&&b.dataset.v===String(v))));
const kind=()=>{const b=$('fbKind').querySelector('button[aria-pressed="true"]');return b?b.dataset.v:null};
const setKind=v=>$('fbKind').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===v)));

function labels(){
  if(mode==='survey'){const s=score();$('fbMsgL').textContent=s&&s>=4?'Que bom! O que mais ajuda no seu dia?':'O que podemos melhorar?';$('fbHelp').textContent='Opcional'}
  else{$('fbMsgL').textContent='Sua mensagem';$('fbHelp').textContent=kind()==='problem'?'Conte o que aconteceu e o que você esperava':''}
}
function count(){const n=$('fbMsg').value.length;$('fbCount').textContent=n>=900?n+'/'+FEEDBACK_MAX:''}

export function openFeedback(m='menu',s=null){
  mode=m;done=false;
  $('fbTitle').textContent=m==='survey'?'Sua opinião':'Enviar opinião';
  $('fbKindW').hidden=m==='survey';setKind(null);setScore(s);
  $('fbScoreL').textContent=m==='survey'?'Sua nota':'Nota (opcional)';
  $('fbMsg').value='';$('fbMail').checked=false;$('fbErr').textContent='';
  $('fbMailL').textContent='Pode me responder por e-mail ('+(S.user&&S.user.email||'')+')';
  $('fbSkip').hidden=m!=='survey';
  $('fbForm').hidden=false;$('fbThanks').hidden=true;
  labels();count();
  // Depois de um envio, "Enviar" fica desabilitado por 30 s.
  clearTimeout(sendTimer);const wait=lastSent+30000-Date.now();
  $('fbSend').disabled=wait>0;if(wait>0)sendTimer=setTimeout(()=>{$('fbSend').disabled=false},wait);
  show($('fbDlg'));
}

// Grava sem esperar o servidor (fila do Firestore, também sem internet).
function send({skip=false}={}){
  const r=feedbackInput({source:mode,score:score(),category:kind(),message:skip?'':$('fbMsg').value,withEmail:!skip&&$('fbMail').checked},
    {uid:S.user.uid,email:S.user.email,appVersion:appVersion||'dev',installed:standalone()});
  if(r.error){$('fbErr').textContent=r.error;return false}
  setDoc(doc(collection(db,'feedback')),{...r.data,createdAt:serverTimestamp()})
    .catch(e=>toast(e&&e.code==='permission-denied'?'Sem permissão para enviar':'Não foi possível enviar'));
  done=true;lastSent=Date.now();
  putState(surveyAnswered(store.get(key(),null),isoDate()));
  track('feedback_sent',r.data.score?{source:mode,score:r.data.score}:{source:mode});
  return r.data;
}
function skip(){if(done)return;if(send({skip:true})){hide($('fbDlg'));toast('Obrigado pela nota!')}}

async function share(){
  const url=shareUrl({landing:siteLanding,domain:siteDomain,origin:location.origin});
  const data={title:'Baby Evolution',text:'Uso este app para registrar as mamadas do bebê. É gratuito:',url};
  if(navigator.share){try{await navigator.share(data)}catch(e){}return}
  try{await navigator.clipboard.writeText(url);toast('Link copiado')}catch(e){toast(url)}
}

export function initFeedback(){
  $('svFaces').addEventListener('click',e=>{const b=e.target.closest('button[data-v]');if(!b)return;
    buzz();hideSurvey();openFeedback('survey',Number(b.dataset.v))});
  $('svNo').addEventListener('click',()=>{hideSurvey();putState(surveyDismissed(store.get(key(),null),isoDate()));track('feedback_prompt_dismissed')});

  // Nota: na pesquisa troca mas não desmarca; no menu, tocar de novo desmarca.
  faces().addEventListener('click',e=>{const b=e.target.closest('button[data-v]');if(!b)return;
    const v=Number(b.dataset.v);setScore(mode==='menu'&&score()===v?null:v);labels()});
  $('fbKind').addEventListener('click',e=>{const b=e.target.closest('button[data-v]');if(!b)return;
    setKind(b.dataset.v);$('fbErr').textContent='';labels()});
  $('fbMsg').addEventListener('input',()=>{count();$('fbErr').textContent=''});
  $('fbFrm').addEventListener('submit',e=>{e.preventDefault();if(done||$('fbSend').disabled)return;
    const d=send();if(!d)return;
    $('fbForm').hidden=true;$('fbThanks').hidden=false;
    $('fbOff').hidden=navigator.onLine;$('fbShare').hidden=!(d.score>=4);
    try{$('fbDlg').focus({preventScroll:true})}catch(e){}});
  $('fbSkip').addEventListener('click',skip);
  // Fechar a pesquisa (× ou voltar do celular) vale como "Pular": a nota já foi dada.
  $('fbDlg').addEventListener('close',()=>{if(mode==='survey'&&!done&&S.user)skip()});
  $('fbShare').addEventListener('click',share);
}
