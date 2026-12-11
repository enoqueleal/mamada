// Convites por link: guardar o código, mostrar e aceitar o convite, criar, compartilhar e listar pendentes.
import { siteDomain, db, doc, getDoc, getDocs, getDocFromServer, deleteDoc, runTransaction, query, where, track } from './firebase.js';
import { $, store, toast, show, screen } from './ui.js';
import { S, nav, refs, isOwner } from './state.js';
import { needsServer, server, OFFLINE } from './online.js';
import { esc, ddmm, INVITE_TTL } from './util.js';
import { t } from './i18n.js';

const KEY='mamadas.invite';
export const pendingInvite=()=>store.get(KEY,null);
const dropInvite=()=>store.del(KEY);

// ?convite=código: guarda no aparelho (sobrevive ao login por redirecionamento) e tira do endereço.
export function captureInvite(){
  const p=new URLSearchParams(location.search),c=p.get('convite');
  if(c===null)return;
  if(/^[A-Za-z0-9]{1,64}$/.test(c))store.set(KEY,c);
  p.delete('convite');const q=p.toString();
  history.replaceState(null,'',location.pathname+(q?'?'+q:'')+location.hash);
}

/* ---------- tela do convite ---------- */
let current=null;   // { code, inv }
function inviteMsg(title,msg,canAccept=false){
  screen('invite');$('iTitle').textContent=title;$('iMsg').textContent=msg;
  $('iAccept').hidden=!canAccept;$('iAccept').disabled=false;
}
// A pessoa participa de outro diário? Devolve { name, owner } ou null.
async function otherDiary(f){
  try{
    const [fs,ms]=await Promise.all([getDoc(refs.family(f)),getDoc(refs.member(S.user.uid,f))]);
    if(!fs.exists()||!ms.exists())return null;
    return {name:fs.data().babyName,owner:fs.data().ownerUid===S.user.uid};
  }catch(e){return null}
}

export async function showInvite(code){
  current=null;inviteMsg(t('inv.title'),t('inv.loading'));
  let snap;
  try{
    snap=await needsServer(t('offline.seeInvite'),()=>server(getDocFromServer(refs.invite(code))),msg=>inviteMsg(t('inv.title'),msg));
    if(snap===OFFLINE)return;   // o código continua guardado para a próxima abertura
  }catch(e){snap=null}
  if(!snap||!snap.exists()){inviteMsg(t('inv.title'),t('inv.missing'));return}
  const inv=snap.data(),baby=inv.babyName,title=t('inv.for',{baby});
  const f=S.profile.familyId;
  if(f===inv.familyId&&await nav.loadFamily(f)==='ok'){
    dropInvite();nav.openDiary();toast(t('inv.already'));return}
  if(inv.usedBy){inviteMsg(title,t('inv.used'));return}
  if(inv.expiresAt<=Date.now()){inviteMsg(title,t('inv.expired'));return}
  const other=f&&f!==inv.familyId?await otherDiary(f):null;
  if(other){inviteMsg(title,other.owner
    ?t('inv.otherOwner',{baby:other.name})
    :t('inv.otherMember',{baby:other.name}));return}
  current={code,inv};
  inviteMsg(title,t('inv.invited',{name:inv.createdByName,baby}),true);
}

async function accept(){
  if(!current)return;
  const {code,inv}=current,uid=S.user.uid,b=$('iAccept');b.disabled=true;
  try{
    const r=await needsServer(t('offline.acceptInvite'),()=>server(runTransaction(db,async t=>{
      const s=await t.get(refs.invite(code)),d=s.data();
      if(!s.exists()||d.usedBy||d.expiresAt<=Date.now()||d.familyId!==inv.familyId)throw new Error('convite inválido');
      const now=Date.now();
      t.set(refs.member(uid,inv.familyId),{name:S.profile.name,email:S.user.email,role:'member',joinedAt:now,inviteId:code});
      t.update(refs.invite(code),{usedBy:uid,usedAt:now});
      t.set(refs.user(),{name:S.profile.name,familyId:inv.familyId,createdAt:S.profile.createdAt});
    })),msg=>{$('iMsg').textContent=msg;b.disabled=false});
    if(r===OFFLINE)return;
  }catch(e){showInvite(code);return}   // mostra o motivo (usado, expirado, outro diário…)
  dropInvite();track('invite_accepted');S.profile.familyId=inv.familyId;
  if(await nav.loadFamily(inv.familyId)==='ok'){nav.openDiary();toast(t('inv.welcome',{baby:inv.babyName}))}
  else nav.route();
}
function later(){dropInvite();current=null;nav.route({skipInvite:true})}

/* ---------- criar e compartilhar (só a responsável) ---------- */
let link='';
const inviteText=()=>t('inv.shareText',{baby:S.family.babyName});
async function createInvite(){
  if(!isOwner())return;
  const b=$('pInvite');b.disabled=true;
  const ref=doc(refs.invites()),now=Date.now();
  try{
    const r=await needsServer(t('offline.createInvite'),()=>server(runTransaction(db,async t=>{
      t.set(ref,{familyId:S.familyId,babyName:S.family.babyName,createdBy:S.user.uid,createdByName:S.profile.name,
        createdAt:now,expiresAt:now+INVITE_TTL,usedBy:null,usedAt:null});
    })));
    if(r===OFFLINE)return;
  }catch(e){toast(t('inv.createErr'));return}
  finally{b.disabled=false}
  track('invite_created');
  link=(siteDomain?'https://'+siteDomain:location.origin)+'/?convite='+ref.id;
  $('cTitle').textContent=t('inv.for',{baby:S.family.babyName});
  $('cValid').textContent=t('inv.valid',{date:ddmm(now+INVITE_TTL)});
  show($('invDlg'));loadPending();
}
async function copyLink(){
  // A área de transferência pode ficar esperando permissão: depois de 1,5 s, usa a cópia pelo campo escondido.
  try{await Promise.race([navigator.clipboard.writeText(link),new Promise((_,rej)=>setTimeout(()=>rej(new Error('tempo')),1500))])}
  catch(e){const t=document.createElement('textarea');t.value=link;t.setAttribute('readonly','');t.style.position='fixed';t.style.opacity='0';
    $('invDlg').appendChild(t);t.select();try{document.execCommand('copy')}catch(_){}t.remove()}
  toast(t('linkCopied'));
}
async function share(){
  if(!navigator.share){copyLink();return}
  try{await navigator.share({title:'Baby Evolution',text:inviteText(),url:link})}
  catch(e){if(!e||e.name!=='AbortError')copyLink()}
}

/* ---------- pendentes ---------- */
// Lista os convites da responsável (filtro createdBy, exigido pelas regras); apaga os vencidos sem uso.
export async function loadPending(){
  const box=$('pInvites');
  if(!isOwner()){$('pPend').hidden=true;return}
  let s;try{s=await getDocs(query(refs.invites(),where('createdBy','==',S.user.uid)))}catch(e){return}
  const now=Date.now(),list=[];
  s.docs.forEach(d=>{const v=d.data();
    if(v.familyId!==S.familyId||v.usedBy)return;
    if(v.expiresAt<=now){deleteDoc(d.ref).catch(()=>{});return}
    list.push({id:d.id,...v})});
  list.sort((a,b)=>a.createdAt-b.createdAt);
  $('pPend').hidden=!list.length;
  box.innerHTML=list.map(v=>'<li><span>'+esc(t('inv.pendingRow',{created:ddmm(v.createdAt),until:ddmm(v.expiresAt)}))+'</span>'
    +'<button type="button" class="del" data-inv="'+esc(v.id)+'">'+esc(t('inv.cancel'))+'</button></li>').join('');
}

export function initInvites(){
  $('iAccept').addEventListener('click',accept);
  $('iLater').addEventListener('click',later);
  $('pInvite').addEventListener('click',createInvite);
  $('cShare').addEventListener('click',share);
  $('cCopy').addEventListener('click',copyLink);
  $('pInvites').addEventListener('click',e=>{const b=e.target.closest('[data-inv]');if(!b)return;
    deleteDoc(refs.invite(b.dataset.inv)).catch(()=>{});b.closest('li').remove();
    if(!$('pInvites').children.length)$('pPend').hidden=true;
    toast(t('inv.canceled'))});
}
