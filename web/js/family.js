// Diário do bebê: criar, abrir (escutas de perda de acesso), cabeçalho, folha "Bebê" (consulta e edição) e exclusão.
import { db, doc, collection, onSnapshot, runTransaction, updateDoc, writeBatch, getDocsFromServer, query, where, track } from './firebase.js';
import { $, toast, show, hide, screen, isOpen } from './ui.js';
import { S, nav, refs, isOwner } from './state.js';
import { needsServer, server, OFFLINE } from './online.js';
import { babyAge, babyError, isoDate, sameName, brDate, sexLabel, initial, fmtKg, BATCH_SIZE } from './util.js';
import { rememberBaby, lostAccess, otherAccount } from './session.js';
import { startFeeds, stopFeeds, renderEmpty } from './feeds.js';
import { startGrowth, stopGrowth, renderGrowth, latestWeight, openGrowth } from './growth.js';

let unsubs=[];
const sexValue=v=>v==='F'||v==='M'?v:null;

/* ---------- criar ---------- */
export function welcome(notice=''){
  screen('welcome');
  $('wNotice').textContent=notice;$('wNotice').hidden=!notice;
  $('wFrm').reset();$('wErr').textContent='';$('wBirth').max=isoDate();
  $('wName').value=S.profile?S.profile.name:'';
  const b=$('wFrm').querySelector('[type=submit]');b.disabled=false;
}
async function createDiary(e){
  e.preventDefault();
  const v={babyName:$('wBaby').value.trim(),birth:$('wBirth').value,name:$('wName').value.trim()};
  const err=babyError(v,{withName:true});$('wErr').textContent=err;if(err)return;
  const btn=$('wFrm').querySelector('[type=submit]');btn.disabled=true;
  const uid=S.user.uid,now=Date.now();
  const family={babyName:v.babyName.slice(0,40),babyBirthDate:v.birth,babySex:sexValue($('wSex').value),ownerUid:uid,createdAt:now};
  const name=v.name.slice(0,40),fref=doc(collection(db,'families'));
  try{
    const r=await needsServer('criar o diário',()=>server(runTransaction(db,async t=>{
      t.set(fref,family);
      t.set(refs.member(uid,fref.id),{name,email:S.user.email,role:'owner',joinedAt:now,inviteId:null});
      t.set(refs.user(),{name,familyId:fref.id,createdAt:S.profile.createdAt});
    })),msg=>{$('wErr').textContent=msg});
    if(r===OFFLINE){btn.disabled=false;return}
  }catch(e){$('wErr').textContent='Não foi possível criar o diário. Tente de novo.';btn.disabled=false;return}
  S.profile={...S.profile,name,familyId:fref.id};S.familyId=fref.id;S.family=family;rememberBaby(fref.id,family.babyName);
  track('family_created');
  openDiary();toast('Diário criado');
}

/* ---------- abrir e fechar ---------- */
export function openDiary(){
  closeDiary(true);screen('app');renderHeader();renderEmpty();
  const f=S.familyId;
  const lost=e=>{if(e&&e.code!=='permission-denied')return;if(S.familyId===f)lostAccess(f)};
  // Removida ou diário excluído: as regras passam a negar a leitura (permission-denied), ou o documento some.
  unsubs.push(onSnapshot(refs.family(f),s=>{
    if(!s.exists()){if(!s.metadata.fromCache)lost();return}
    S.family=s.data();rememberBaby(f,S.family.babyName);renderHeader();renderEmpty();
    if(isOpen($('babyView')))fillBabyView();
    renderGrowth();
  },lost));
  unsubs.push(onSnapshot(refs.members(f),s=>{
    S.members=new Map(s.docs.map(d=>[d.id,d.data()]));
    if(!S.members.has(S.user.uid)){if(!s.metadata.fromCache)lost();return}
    nav.membersChanged&&nav.membersChanged();
  },lost));
  startFeeds();startGrowth(()=>{if(isOpen($('babyView')))fillBabyView()});nav.diaryOpened&&nav.diaryOpened();
}
export function closeDiary(keepFamily=false){
  unsubs.forEach(u=>u());unsubs=[];stopFeeds();stopGrowth();S.members=new Map();
  if(!keepFamily){S.familyId=null;S.family=null;document.title='Baby Evolution'}
}
export function renderHeader(){
  if(!S.family)return;
  $('hBaby').textContent=S.family.babyName;
  $('hAge').textContent=babyAge(S.family.babyBirthDate);
  document.title=S.family.babyName+' · Baby Evolution';
}

/* ---------- bebê: consulta para todos, edição só para a responsável ---------- */
function fillBabyView(){
  const f=S.family;if(!f)return;
  $('vAv').textContent=initial(f.babyName);$('vName').textContent=f.babyName;$('vAge').textContent=babyAge(f.babyBirthDate);
  $('vBirth').textContent=brDate(f.babyBirthDate);$('vSex').textContent=sexLabel(f.babySex);
  $('vEdit').hidden=!isOwner();
  const w=latestWeight();$('vWeight').hidden=!w;
  if(w)$('vWeight').textContent='Último peso: '+fmtKg(w.weightG)+' em '+w.date.slice(8,10)+'/'+w.date.slice(5,7);
}
export function openBaby(opts){fillBabyView();show($('babyView'),opts)}
// back: aberta por cima de outra folha (as curvas da OMS); salvar ou cancelar volta para ela.
let editBack=false;
export function openBabyEdit({back=false}={}){
  if(!isOwner())return;editBack=back;
  $('bName').value=S.family.babyName;$('bBirth').value=S.family.babyBirthDate;$('bBirth').max=isoDate();
  $('bSex').value=S.family.babySex||'';$('bErr').textContent='';show($('baby'),{replace:!back});
}
function saveBaby(e){
  e.preventDefault();
  const v={babyName:$('bName').value.trim(),birth:$('bBirth').value};
  const err=babyError(v);$('bErr').textContent=err;if(err)return;
  updateDoc(refs.family(),{babyName:v.babyName.slice(0,40),babyBirthDate:v.birth,babySex:sexValue($('bSex').value)})
    .catch(e=>toast(e&&e.code==='permission-denied'?'Sem permissão para salvar':'Não foi possível salvar'));
  S.family={...S.family,babyName:v.babyName.slice(0,40),babyBirthDate:v.birth,babySex:sexValue($('bSex').value)};
  renderHeader();renderGrowth();
  if(editBack)hide($('baby'));else openBaby({replace:true});
  toast('Salvo');
}

/* ---------- excluir ---------- */
function openDelete(){
  const n=S.family.babyName;
  $('dText').textContent='Isso apaga todas as mamadas, medidas e pessoas do diário de '+n+'. Não dá para desfazer.';
  $('dLblTxt').textContent='Digite '+n+' para confirmar';
  $('dName').value='';$('dErr').textContent='';$('dGo').disabled=true;
  show($('delDlg'),{replace:true});
}
// Apaga em lotes; se a conexão cair, o que foi apagado é enviado depois e repetir continua do que sobrou.
async function deleteAll(list){
  for(let i=0;i<list.length;i+=BATCH_SIZE){
    const b=writeBatch(db);list.slice(i,i+BATCH_SIZE).forEach(r=>b.delete(r));await server(b.commit());
  }
}
async function deleteDiary(e){
  e.preventDefault();
  if(!sameName($('dName').value,S.family.babyName)||!isOwner())return;
  const f=S.familyId,uid=S.user.uid,go=$('dGo');go.disabled=true;$('dErr').textContent='Excluindo…';
  S.leaving=true;
  try{
    const r=await needsServer('excluir o diário',async()=>{
      const feeds=await server(getDocsFromServer(refs.feeds(f)));
      await deleteAll([...feeds.docs.map(d=>d.ref),refs.now(f)]);
      const growth=await server(getDocsFromServer(refs.growth(f)));
      await deleteAll(growth.docs.map(d=>d.ref));
      const inv=await server(getDocsFromServer(query(refs.invites(),where('createdBy','==',uid))));
      await deleteAll(inv.docs.filter(d=>d.data().familyId===f).map(d=>d.ref));
      const mem=await server(getDocsFromServer(refs.members(f)));
      await deleteAll(mem.docs.filter(d=>d.id!==uid).map(d=>d.ref));
      // Por último, numa só escrita: o diário, o membro da responsável e o familyId dela.
      const b=writeBatch(db);b.delete(refs.family(f));b.delete(refs.member(uid,f));b.update(refs.user(),{familyId:null});
      await server(b.commit());
    },msg=>{$('dErr').textContent=msg});
    if(r===OFFLINE){S.leaving=false;go.disabled=false;return}
  }catch(err){S.leaving=false;go.disabled=false;$('dErr').textContent='Não foi possível excluir. Tente de novo.';return}
  hide($('delDlg'));closeDiary();S.profile.familyId=null;S.leaving=false;
  welcome();toast('Diário excluído');
}

export function initFamily(){
  $('wFrm').addEventListener('submit',createDiary);
  $('wOther').addEventListener('click',otherAccount);
  $('bFrm').addEventListener('submit',saveBaby);
  $('vEdit').addEventListener('click',()=>openBabyEdit());
  $('vWeight').addEventListener('click',()=>openGrowth({replace:true}));
  $('bCancel').addEventListener('click',()=>{if(editBack)hide($('baby'));else openBaby({replace:true})});
  $('bDelete').addEventListener('click',openDelete);
  $('dFrm').addEventListener('submit',deleteDiary);
  $('dCancel').addEventListener('click',()=>hide($('delDlg')));
  $('dName').addEventListener('input',()=>{$('dGo').disabled=!sameName($('dName').value,S.family&&S.family.babyName)});
  setInterval(renderHeader,60000);
}
