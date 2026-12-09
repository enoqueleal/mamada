// Pessoas do diário: lista em tempo real, remover (responsável) e sair (membro).
import { db, writeBatch, deleteDoc } from './firebase.js';
import { $, toast, show, hide, isOpen, confirmTap } from './ui.js';
import { S, nav, refs, isOwner } from './state.js';
import { esc, initial } from './util.js';
import { loadPending } from './invites.js';

export function openPeople(opts){
  $('pInvite').hidden=!isOwner();$('pLeave').hidden=isOwner();
  $('pLeave').textContent='Sair do diário';$('pLeave').dataset.c='';$('pLeave').dataset.t='';
  $('pPend').hidden=true;$('pInvites').innerHTML='';
  show($('people'),opts);renderPeople();loadPending();
}
export function renderPeople(){
  if(!isOpen($('people')))return;
  const me=S.user.uid,owner=S.family&&S.family.ownerUid;
  const list=[...S.members.entries()].sort(([a,x],[b,y])=>(a===owner?-1:b===owner?1:x.joinedAt-y.joinedAt));
  $('pList').innerHTML=list.map(([uid,m])=>{
    const tags=[uid===owner?'responsável':'',uid===me?'você':''].filter(Boolean).map(t=>'<span class="tag">'+t+'</span>').join('');
    const rm=isOwner()&&uid!==me?'<button type="button" class="del" data-rm="'+esc(uid)+'">Remover</button>':'';
    return '<li><span class="av">'+esc(initial(m.name))+'</span><div class="who"><b>'+esc(m.name)+'</b>'+tags+'<div class="meta">'+esc(m.email)+'</div></div>'+rm+'</li>'}).join('');
}
function remove(b){
  const uid=b.dataset.rm,m=S.members.get(uid);if(!m)return;
  confirmTap(b,'Toque de novo para remover',()=>{
    deleteDoc(refs.member(uid)).catch(()=>toast('Não foi possível remover'));
    toast(m.name+' não faz mais parte do diário')});
}
function leave(){
  if(isOwner())return;
  confirmTap($('pLeave'),'Toque de novo para sair',()=>{
    // Numa só escrita: apaga o próprio membro e zera o familyId (funciona sem internet).
    S.leaving=true;
    const b=writeBatch(db);b.delete(refs.member());b.update(refs.user(),{familyId:null});
    b.commit().catch(()=>{});
    hide($('people'));nav.closeDiary();S.profile.familyId=null;S.leaving=false;
    nav.welcome();toast('Você saiu do diário');
  });
}

export function initMembers(){
  $('pList').addEventListener('click',e=>{const b=e.target.closest('[data-rm]');if(b)remove(b)});
  $('pLeave').addEventListener('click',leave);
}
