// Mamadas e cronômetro: escuta em tempo real, escritas, cartão de status, resumo, histórico e formulário.
// Tudo dentro do diário aberto: families/{familyId}/feeds e families/{familyId}/state/now.
import { db, doc, setDoc, updateDoc, deleteDoc, onSnapshot, query, orderBy, limit, writeBatch, track } from './firebase.js';
import { $, store, toast, show, hide, buzz, initChoice, getChoice, setChoice } from './ui.js';
import { S, nav, refs, myName } from './state.js';
import { sideName, esc, hm, dur, clock, dayKey, localInput, dayName, feedData, timerId, lastSide, nextSide, milkName, suggestedMilk, burpText, daySummary, dayTitle, dayShort, dayRange, dayListTitle } from './util.js';
import { t } from './i18n.js';
import { fmtVol, volNumber, volInput, parseVol, volRangeMsg, volUnit, isUS } from './units.js';

let feeds=[],now=null,editId=null,editFeed=null,unsubs=[],loaded=false,onLoad=[];
// Executa fn quando as mamadas do diário aberto chegarem (do servidor ou do aparelho).
export function whenLoaded(fn){if(loaded)fn();else onLoad.push(fn)}

export function stopFeeds(){sel=null;unsubs.forEach(f=>f());unsubs=[];feeds=[];now=null;loaded=false;wake()}
export function startFeeds(){stopFeeds();setSync('');render();listen()}
// Sem acesso (removida ou diário excluído): quem cuida é a escuta do diário, em family.js.
const denied=()=>{if(S.familyId&&!S.leaving)nav.lostAccess(S.familyId)};

function listen(){
  const feedsCol=refs.feeds(),nowRef=refs.now();
  const q=query(feedsCol,orderBy('start','desc'),limit(500));
  unsubs.push(onSnapshot(q,{includeMetadataChanges:true},s=>{
    feeds=s.docs.map(d=>({id:d.id,...d.data(),_p:d.metadata.hasPendingWrites})).filter(f=>typeof f.start==='number');
    setSync(s.metadata.fromCache?'off':'ok',s.docs.some(d=>d.metadata.hasPendingWrites));
    const first=!loaded;loaded=true;render();if(first)onLoad.splice(0).forEach(f=>f());
  },e=>{if(e.code==='permission-denied')denied();else setSync('off')}));
  unsubs.push(onSnapshot(nowRef,s=>{const v=s.exists()?s.data():null;now=v&&typeof v.start==='number'?v:null;render();wake()},
    e=>{if(e.code==='permission-denied')denied()}));
}
function setSync(s,pending){const d=$('dot');d.className='dot'+(s==='ok'?' on':'');
  $('syncTxt').textContent=t(s==='ok'?(pending?'sync.sending':'sync.ok'):s==='off'?'sync.off':'sync.connecting')}

// Escritas: o Firestore aplica na hora (offline também) e envia quando houver rede. Não esperamos o servidor.
const fail=e=>toast(t(e&&e.code==='permission-denied'?'err.saveDenied':'err.save'));
const putFeed=(id,o)=>setDoc(doc(refs.feeds(),id),feedData(o)).catch(fail);
const delFeed=id=>deleteDoc(doc(refs.feeds(),id)).catch(fail);
const setNow=o=>(o?setDoc(refs.now(),feedData(o)):deleteDoc(refs.now())).catch(fail);
const newId=()=>doc(refs.feeds()).id;
// Encerrar: grava a mamada e apaga o cronômetro numa só escrita atômica. Fica com o nome de quem iniciou;
// se essa pessoa saiu do diário, com o de quem encerra (as regras exigem que o autor seja membro).
const stopTimer=(n,end)=>{const b=writeBatch(db);
  const starter=n.byUid&&S.members.has(n.byUid);
  b.set(doc(refs.feeds(),timerId(n.start)),feedData({start:n.start,end,side:n.switched?'A':n.side,last:n.side,
    by:starter?n.by:myName(),byUid:starter?n.byUid:S.user.uid}));
  b.delete(refs.now());track('feed_saved',{source:'timer'});return b.commit().catch(fail)};

/* ---------- "Mamada salva": pergunta se arrotou, só no aparelho que encerrou ---------- */
export const ASK_BURP='mamadas.askBurp';   // ligado por padrão; Ajustes desliga neste aparelho
export const askBurp=()=>store.get(ASK_BURP,true)!==false;
let doneId=null;
const sideText=n=>t(n.switched?'done.both':n.side==='E'?'done.left':'done.right');
function askAfterStop(n,end){
  if(!askBurp()){toast(t('done.saved'));return}
  doneId=timerId(n.start);
  $('kSum').textContent=dur(end-n.start)+' · '+sideText(n);
  setChoice($('kBurp'),null);show($('doneDlg'));
}
const toBool=v=>v==='true'?true:v==='false'?false:null;

/* ---------- tela acesa durante a mamada (Wake Lock, onde houver) ---------- */
let lock=null;
async function wake(){
  const want=!!now&&!document.hidden&&'wakeLock' in navigator;
  if(want&&!lock){try{lock=await navigator.wakeLock.request('screen');lock.addEventListener('release',()=>{lock=null})}catch(e){lock=null}}
  else if(!want&&lock){const l=lock;lock=null;l.release().catch(()=>{})}
}
document.addEventListener('visibilitychange',wake);

/* ---------- tela ---------- */
export function render(){renderStatus();renderToday();renderHist()}
export function renderStatus(){
  const st=$('status'),t0=Date.now();
  if(now){
    st.classList.add('running');
    $('stLbl').textContent=t('st.running',{side:sideName(now.side)});
    $('stClock').textContent=clock(t0-now.start);
    $('stSub').textContent=t('st.started',{time:hm(now.start)})+(now.switched?' · '+t('st.switched'):'')+(now.by?' · '+now.by:'');
    $('stNext').textContent='';return}
  st.classList.remove('running');
  const f=feeds[0];
  if(!loaded){$('stLbl').textContent=t('st.last');$('stClock').textContent='—';$('stSub').textContent='';$('stNext').textContent='';return}
  if(!f){$('stLbl').textContent=t('st.last');$('stClock').textContent='—';$('stSub').textContent=t('st.empty');$('stNext').textContent='';return}
  const end=f.end||f.start;
  $('stLbl').textContent=t('st.since');
  $('stClock').textContent=clock(t0-f.start);
  $('stSub').textContent=t('st.at',{time:hm(f.start)})+' · '+sideName(f.side)+(f.end&&f.side!=='M'?' · '+dur(f.end-f.start):'')+(f.ml?' · '+fmtVol(f.ml):'')+(t0-end>60000?' · '+t('st.ended',{ago:dur(t0-end)}):'');
  const ls=lastSide(feeds),nx=nextSide(feeds);
  $('stNext').innerHTML=!ls?'':nx?'<span class="next '+(nx==='E'?'sL':'sR')+'">'+esc(t(nx==='E'?'st.nextLeft':'st.nextRight'))+'</span>':'<span class="next sB">'+esc(t('st.lastBoth'))+'</span>';
}
// Dia escolhido no gráfico (dayKey), ou null para hoje. Só na memória: volta para hoje ao reabrir o app.
let sel=null;
function renderToday(){
  const t0=Date.now(),days=[];for(let i=6;i>=0;i--){const d=new Date(t0);d.setDate(d.getDate()-i);d.setHours(12,0,0,0);days.push(d.getTime())}
  if(sel&&!days.slice(0,6).some(d=>dayKey(d)===sel))sel=null;   // saiu da janela de 7 dias (ou virou hoje)
  const day=sel?days.find(d=>dayKey(d)===sel):t0,s=daySummary(feeds,day,t0);
  $('tTitle').textContent=dayTitle(day,t0);$('tBack').hidden=!sel;
  $('kN').textContent=s.count;$('kT').textContent=dur(s.breastMs);$('kM').textContent=fmtVol(s.ml.total);
  $('kMs').hidden=!(s.ml.breast&&s.ml.formula);$('kMs').textContent=t('kpi.split',{breast:volNumber(s.ml.breast),formula:volNumber(s.ml.formula)});
  $('kI').textContent=s.interval==null?'—':dur(s.interval);
  const counts=days.map(d=>feeds.filter(f=>dayKey(f.start)===dayKey(d)).length),mx=Math.max(1,...counts),on=dayKey(day);
  $('bars').innerHTML=days.map((d,i)=>{const c=counts[i],k=dayKey(d);
    return '<button type="button" class="bar" data-k="'+esc(k)+'" aria-pressed="'+(k===on)+'" aria-label="'+esc(dayTitle(d,t0)+', '+t('bars.feeds',{n:c}))+'">'
      +'<b aria-hidden="true">'+c+'</b><span class="col"><i style="height:'+(c/mx*100)+'%"></i></span><span class="dl" aria-hidden="true">'+esc(dayShort(d,t0))+'</span></button>'}).join('');
  $('barl').innerHTML='<span>'+esc(t('bars.last7'))+'</span>';
}
function pickDay(k){sel=k&&k!==sel&&k!==dayKey(Date.now())?k:null;renderToday();renderHist()}
export function renderEmpty(){if(!feeds.length)renderHist()}
const SKELETON='<div class="skel" aria-hidden="true">'+'<div class="row"><i></i><i></i></div>'.repeat(4)+'</div>';
// Linhas agrupadas por dia: as `count` primeiras de `list`; a seguinte (se houver) só calcula o "+após a anterior".
function rowsHtml(list,count,heads=true){
  let html='',cur='';
  list.slice(0,count).forEach((f,i)=>{
    const k=dayKey(f.start);if(heads&&k!==cur){cur=k;html+='<h3>'+esc(dayName(f.start))+'</h3>'}
    const prev=list[i+1];
    const bits=[f.end&&f.side!=='M'?dur(f.end-f.start):'',f.ml?esc(fmtVol(f.ml)):'',f.side==='M'?esc(milkName(f.milk)):'',
      prev?esc(t('hist.after',{d:dur(f.start-prev.start)})):'',esc(f.by)].filter(Boolean).join(' · ');
    const burp=burpText(f.burped),mk=burp?'<span class="mk'+(f.burped?'':' no')+'">'+burp+'</span>':'';
    html+='<div class="row"><div class="tm">'+hm(f.start)+'</div><div><span class="chip c'+esc(f.side)+'">'+esc(sideName(f.side)||'?')+'</span><span class="meta">'+bits+'</span>'+mk
      +(f.note?'<div class="note">'+esc(f.note)+'</div>':'')+(f._p?'<div class="pend">'+esc(t('pending'))+'</div>':'')
      +'</div><button class="edit" data-id="'+esc(f.id)+'" aria-label="'+esc(t('edit'))+'">✎</button></div>'});
  return html;
}
// Tela principal: as 5 mais recentes ou, com um dia anterior escolhido no gráfico, todas daquele dia;
// "Ver todas as mamadas" abre a folha Histórico.
const RECENT=5;
const emptyText=()=>S.family?t('hist.empty',{baby:S.family.babyName}):t('hist.emptyNoBaby');
function renderHist(){
  $('bAll').hidden=!loaded||feeds.length<=RECENT;
  $('hTitle').textContent=sel?dayListTitle((([y,m,d])=>new Date(y,m-1,d,12).getTime())(sel.split('-').map(Number))):t('hist.recent');
  if(!loaded){$('hist').innerHTML=SKELETON;return}
  if(sel){const r=dayRange(feeds,sel);
    $('hist').innerHTML=r.count?rowsHtml(feeds.slice(r.from),r.count,false):'<p class="empty">'+esc(t('hist.noneDay'))+'</p>';return}
  if(!feeds.length){$('hist').innerHTML='<p class="empty">'+esc(emptyText())+'</p>';return}
  $('hist').innerHTML=rowsHtml(feeds,RECENT);
}

/* ---------- folha Histórico: escuta própria, 30 por vez (+1 para o "após a anterior"), só enquanto aberta ---------- */
const PAGE=30;
let all=[],shown=0,unsubAll=null;
function listenAll(){
  if(unsubAll)unsubAll();
  const q=query(refs.feeds(),orderBy('start','desc'),limit(shown+1));
  unsubAll=onSnapshot(q,{includeMetadataChanges:true},s=>{
    all=s.docs.map(d=>({id:d.id,...d.data(),_p:d.metadata.hasPendingWrites})).filter(f=>typeof f.start==='number');
    renderAll();
  },()=>{});
}
function renderAll(){
  $('histAll').innerHTML=all.length?rowsHtml(all,shown):'<p class="empty">'+esc(emptyText())+'</p>';
  $('bMore').hidden=all.length<=shown;
}
function openAll(){
  shown=PAGE;all=feeds.slice(0,PAGE+1);renderAll();   // mostra na hora o que já está na tela; a escuta completa em seguida
  show($('histDlg'));listenAll();
}
function closeAll(){if(unsubAll){unsubAll();unsubAll=null}all=[]}

/* ---------- ações ---------- */
function syncFields(){const m=$('fSide').value==='M';$('lMl').style.display=m?'':'none';$('lMilk').style.display=m?'':'none';$('lDur').style.display=m?'none':'';
  // Mamadeira nova sem leite escolhido: sugere o da última mamadeira.
  if(m&&!editId&&!getChoice($('fMilk')))setChoice($('fMilk'),suggestedMilk(feeds));
  $('fErr').textContent=''}
export const suggestedSide=()=>nextSide(feeds)||'E';
export function openForm(f,side){
  if(!f&&!side)return;editId=f?f.id:null;
  $('fTitle').textContent=t(f?'form.edit':side==='M'?'form.bottle':'form.new');
  $('fStart').value=localInput(f?f.start:Date.now());
  $('fSide').value=f?f.side:side;
  $('fDur').value=f?(f.end?Math.round((f.end-f.start)/60000):''):15;
  $('fMl').value=f&&f.ml?volInput(f.ml):'';$('fNote').value=f?f.note||'':'';
  setChoice($('fBurp'),f?f.burped:null);setChoice($('fMilk'),f&&f.side==='M'?f.milk:null);
  $('fDel').style.display=f?'':'none';editFeed=f||null;
  syncFields();show($('dlg'));
}

// Unidade da mamadeira (ml ou oz): botão, rótulo e teclado do campo; redesenha o diário.
export function refreshUnits(){
  $('bBottleU').textContent=volUnit();
  $('lMlT').textContent=t(isUS()?'form.amount.us':'form.amount.metric');
  $('fMl').inputMode=isUS()?'decimal':'numeric';
  if(S.familyId)render();
}
export function initFeeds(){
  refreshUnits();
  document.querySelectorAll('.side').forEach(b=>b.addEventListener('click',()=>{
    const s=b.dataset.side;if(s==='M'){openForm(null,'M');return}
    buzz();setNow({start:Date.now(),side:s,by:myName(),byUid:S.user.uid,switched:false});toast(t('timer.started'))}));
  $('bSwap').addEventListener('click',()=>{if(!now)return;buzz();setNow({...now,side:now.side==='E'?'D':'E',switched:true});toast(t('timer.swapped'))});
  $('bStop').addEventListener('click',()=>{if(!now)return;buzz();const n=now,end=Date.now();stopTimer(n,end);askAfterStop(n,end);
    nav.feedSaved&&nav.feedSaved({fromTimer:true})});
  initChoice($('kBurp'),{toggle:false});
  $('kBurp').addEventListener('choice',e=>{const id=doneId,v=toBool(e.detail);doneId=null;hide($('doneDlg'));if(!id||v===null)return;
    updateDoc(doc(refs.feeds(),id),{burped:v}).catch(fail);toast(t('done.noted'))});
  initChoice($('fBurp'));initChoice($('fMilk'));
  $('fMilk').addEventListener('choice',()=>{$('fErr').textContent=''});
  // Cancelar age na hora; "Desfazer" regrava o cronômetro como estava, se ninguém tiver iniciado outro.
  $('bCancel').addEventListener('click',()=>{if(!now)return;const copy=now;setNow(null);
    toast(t('timer.canceled'),{label:t('undo'),action:()=>{
      if(now){toast(t('timer.busy'));return}
      setNow(copy);toast(t('timer.resumed'))}})});
  $('bManual').addEventListener('click',()=>openForm(null,suggestedSide()));
  $('hist').addEventListener('click',e=>{const b=e.target.closest('.edit');if(b)openForm(feeds.find(f=>f.id===b.dataset.id))});
  $('histAll').addEventListener('click',e=>{const b=e.target.closest('.edit');if(b)openForm(all.find(f=>f.id===b.dataset.id))});
  $('bAll').addEventListener('click',openAll);
  $('bars').addEventListener('click',e=>{const b=e.target.closest('.bar');if(b){buzz();pickDay(b.dataset.k)}});
  $('tBack').addEventListener('click',()=>pickDay(null));
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&sel){sel=null;renderToday();renderHist()}});
  $('bMore').addEventListener('click',()=>{shown+=PAGE;renderAll();listenAll()});
  $('histDlg').addEventListener('close',closeAll);

  $('fSide').addEventListener('change',syncFields);
  $('fCancel').addEventListener('click',()=>hide($('dlg')));
  // Apagar age na hora; "Desfazer" grava de novo com o mesmo id e os mesmos dados.
  $('fDel').addEventListener('click',()=>{const id=editId,f=editFeed;if(!f)return;
    const copy=feedData(f);hide($('dlg'));delFeed(id);
    toast(t('form.deleted'),{label:t('undo'),action:()=>{putFeed(id,copy);toast(t('form.restored'))}})});
  $('frm').addEventListener('submit',e=>{e.preventDefault();
    const start=new Date($('fStart').value).getTime();if(!start){toast(t('form.err.time'));return}
    const side=$('fSide').value,m=side==='M',d=parseInt($('fDur').value,10),ml=m?parseVol($('fMl').value):null;
    if(m&&Number.isNaN(ml)){$('fErr').textContent=volRangeMsg();return}
    const old=editId?editFeed:null;
    const milk=m?getChoice($('fMilk')):null;
    if(m&&!milk&&!old){$('fErr').textContent=t('form.err.milk');return}
    // Mantém o lado final de uma mamada com troca se o tipo continuar "os dois lados".
    const last=side==='A'?(old&&old.side==='A'?old.last:null):side==='M'?null:side;
    // Edição mantém quem registrou (by e byUid); mamada nova leva o nome e o uid de quem registra.
    putFeed(editId||newId(),{start,end:!m&&!isNaN(d)&&d>=0?start+d*60000:null,side,ml:m?ml:null,
      note:$('fNote').value.trim(),by:old?old.by||'':myName(),byUid:old?old.byUid||S.user.uid:S.user.uid,last,
      burped:toBool(getChoice($('fBurp'))),milk});
    if(!old)track('feed_saved',{source:m?'bottle':'manual'});
    hide($('dlg'));toast(t('saved'));
    if(!old&&nav.feedSaved)nav.feedSaved({running:!!now})});
}
