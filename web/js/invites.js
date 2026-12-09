// Convites por link: guardar o código, mostrar e aceitar o convite, criar, compartilhar e listar pendentes.
import { siteDomain, db, doc, getDoc, getDocs, getDocFromServer, deleteDoc, runTransaction, query, where, track } from './firebase.js';
import { $, store, toast, show, screen } from './ui.js';
import { S, nav, refs, isOwner } from './state.js';
import { needsServer, server, OFFLINE } from './online.js';
import { esc, ddmm, INVITE_TTL } from './util.js';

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
  current=null;inviteMsg('Convite','Carregando o convite…');
  let snap;
  try{
    snap=await needsServer('ver o convite',()=>server(getDocFromServer(refs.invite(code))),msg=>inviteMsg('Convite',msg));
    if(snap===OFFLINE)return;   // o código continua guardado para a próxima abertura
  }catch(e){snap=null}
  if(!snap||!snap.exists()){inviteMsg('Convite','Este convite não existe ou foi cancelado.');return}
  const inv=snap.data(),baby=inv.babyName,title='Convite para o diário de '+baby;
  const f=S.profile.familyId;
  if(f===inv.familyId&&await nav.loadFamily(f)==='ok'){
    dropInvite();nav.openDiary();toast('Você já participa deste diário');return}
  if(inv.usedBy){inviteMsg(title,'Este convite já foi usado.');return}
  if(inv.expiresAt<=Date.now()){inviteMsg(title,'Este convite expirou. Peça um novo para quem convidou você.');return}
  const other=f&&f!==inv.familyId?await otherDiary(f):null;
  if(other){inviteMsg(title,other.owner
    ?'Você é responsável pelo diário de '+other.name+'. Para aceitar este convite, exclua esse diário no menu ☰ → Bebê → Editar.'
    :'Você já participa do diário de '+other.name+'. Para aceitar este convite, saia dele no menu ☰ → Pessoas do diário.');return}
  current={code,inv};
  inviteMsg(title,inv.createdByName+' convidou você para acompanhar as mamadas de '+baby+'.',true);
}

async function accept(){
  if(!current)return;
  const {code,inv}=current,uid=S.user.uid,b=$('iAccept');b.disabled=true;
  try{
    const r=await needsServer('aceitar o convite',()=>server(runTransaction(db,async t=>{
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
  if(await nav.loadFamily(inv.familyId)==='ok'){nav.openDiary();toast('Boas-vindas ao diário de '+inv.babyName)}
  else nav.route();
}
function later(){dropInvite();current=null;nav.route({skipInvite:true})}

/* ---------- criar e compartilhar (só a responsável) ---------- */
let link='';
const inviteText=()=>'Você recebeu um convite para acompanhar as mamadas de '+S.family.babyName+' no Baby Evolution. O convite vale por 7 dias.';
async function createInvite(){
  if(!isOwner())return;
  const b=$('pInvite');b.disabled=true;
  const ref=doc(refs.invites()),now=Date.now();
  try{
    const r=await needsServer('criar o convite',()=>server(runTransaction(db,async t=>{
      t.set(ref,{familyId:S.familyId,babyName:S.family.babyName,createdBy:S.user.uid,createdByName:S.profile.name,
        createdAt:now,expiresAt:now+INVITE_TTL,usedBy:null,usedAt:null});
    })));
    if(r===OFFLINE)return;
  }catch(e){toast('Não foi possível criar o convite');return}
  finally{b.disabled=false}
  track('invite_created');
  link=(siteDomain?'https://'+siteDomain:location.origin)+'/?convite='+ref.id;
  $('cTitle').textContent='Convite para o diário de '+S.family.babyName;
  $('cValid').textContent='Vale até '+ddmm(now+INVITE_TTL)+' · uso único';
  show($('invDlg'));loadPending();
}
async function copyLink(){
  // A área de transferência pode ficar esperando permissão: depois de 1,5 s, usa a cópia pelo campo escondido.
  try{await Promise.race([navigator.clipboard.writeText(link),new Promise((_,rej)=>setTimeout(()=>rej(new Error('tempo')),1500))])}
  catch(e){const t=document.createElement('textarea');t.value=link;t.setAttribute('readonly','');t.style.position='fixed';t.style.opacity='0';
    $('invDlg').appendChild(t);t.select();try{document.execCommand('copy')}catch(_){}t.remove()}
  toast('Link copiado');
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
  box.innerHTML=list.map(v=>'<li><span>Criado em '+ddmm(v.createdAt)+' · vale até '+ddmm(v.expiresAt)+'</span>'
    +'<button type="button" class="del" data-inv="'+esc(v.id)+'">Cancelar convite</button></li>').join('');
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
    toast('Convite cancelado')});
}
