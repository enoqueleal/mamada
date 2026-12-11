// Pessoas do diário: lista em tempo real, remover (responsável) e sair (membro).
import { db, writeBatch, deleteDoc } from './firebase.js';
import { $, toast, show, hide, isOpen, confirmTap } from './ui.js';
import { S, nav, refs, isOwner } from './state.js';
import { esc, initial } from './util.js';
import { t } from './i18n.js';
import { loadPending } from './invites.js';

export function openPeople(opts){
  $('pInvite').hidden=!isOwner();$('pLeave').hidden=isOwner();
  $('pLeave').textContent=t('people.leave');$('pLeave').dataset.c='';$('pLeave').dataset.t='';
  $('pPend').hidden=true;$('pInvites').innerHTML='';
  show($('people'),opts);renderPeople();loadPending();
}
export function renderPeople(){
  if(!isOpen($('people')))return;
  const me=S.user.uid,owner=S.family&&S.family.ownerUid;
  const list=[...S.members.entries()].sort(([a,x],[b,y])=>(a===owner?-1:b===owner?1:x.joinedAt-y.joinedAt));
  $('pList').innerHTML=list.map(([uid,m])=>{
    const tags=[uid===owner?t('people.owner'):'',uid===me?t('people.you'):''].filter(Boolean).map(x=>'<span class="tag">'+esc(x)+'</span>').join('');
    const rm=isOwner()&&uid!==me?'<button type="button" class="del" data-rm="'+esc(uid)+'">'+esc(t('people.remove'))+'</button>':'';
    return '<li><span class="av">'+esc(initial(m.name))+'</span><div class="who"><b>'+esc(m.name)+'</b>'+tags+'<div class="meta">'+esc(m.email)+'</div></div>'+rm+'</li>'}).join('');
}
function remove(b){
  const uid=b.dataset.rm,m=S.members.get(uid);if(!m)return;
  confirmTap(b,t('people.removeAgain'),()=>{
    deleteDoc(refs.member(uid)).catch(()=>toast(t('people.removeErr')));
    toast(t('people.removed',{name:m.name}))});
}
function leave(){
  if(isOwner())return;
  confirmTap($('pLeave'),t('people.leaveAgain'),()=>{
    // Numa só escrita: apaga o próprio membro e zera o familyId (funciona sem internet).
    S.leaving=true;
    const b=writeBatch(db);b.delete(refs.member());b.update(refs.user(),{familyId:null});
    b.commit().catch(()=>{});
    hide($('people'));nav.closeDiary();S.profile.familyId=null;S.leaving=false;
    nav.welcome();toast(t('people.left'));
  });
}

export function initMembers(){
  $('pList').addEventListener('click',e=>{const b=e.target.closest('[data-rm]');if(b)remove(b)});
  $('pLeave').addEventListener('click',leave);
}
