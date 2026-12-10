// Crescimento: medidas (peso, comprimento e perímetro da cabeça) em families/{familyId}/growth, em tempo real.
// Folha "Crescimento" (menu ☰), formulário de medida e a linha "Último peso" da folha "Bebê".
import { doc, setDoc, deleteDoc, onSnapshot, query, orderBy, limit, track } from './firebase.js';
import { $, toast, show, hide, isOpen } from './ui.js';
import { S, refs, myName } from './state.js';
import { renderChart, resetChart } from './charts.js';
import { esc, isoDate, brDate, ddmm, fmtKg, fmtCm, fmtDelta, ageAt, growthInput, growthData, sortGrowth, weightDeltas, growthSummary } from './util.js';

const col=()=>refs.growth();
let list=[],unsub=null,editG=null,loaded=false,onChange=null;

export function startGrowth(changed){
  stopGrowth();onChange=changed||null;
  unsub=onSnapshot(query(col(),orderBy('date','desc'),limit(500)),{includeMetadataChanges:true},s=>{
    list=sortGrowth(s.docs.map(d=>({id:d.id,...d.data(),_p:d.metadata.hasPendingWrites})).filter(g=>typeof g.date==='string'));
    loaded=true;renderGrowth();onChange&&onChange();
  },()=>{});   // sem acesso: quem cuida é a escuta do diário (family.js)
}
export function stopGrowth(){if(unsub)unsub();unsub=null;list=[];loaded=false}
// Última medida de peso (para a folha "Bebê").
export const latestWeight=()=>list.find(g=>g.weightG!=null)||null;

/* ---------- folha Crescimento ---------- */
// Abre antes de desenhar: renderGrowth só desenha com a folha aberta.
export function openGrowth(opts){resetChart();show($('growthDlg'),opts);renderGrowth()}
export function renderGrowth(){
  if(!isOpen($('growthDlg')))return;
  const birth=S.family&&S.family.babyBirthDate;
  $('gEmpty').hidden=!loaded||list.length>0;$('gSum').hidden=!list.length;
  if(!loaded){$('gList').innerHTML='<p class="empty">Carregando…</p>';return}
  renderChart(list,loaded);
  const s=growthSummary(list),box=(lbl,val,sub)=>'<div><dt>'+lbl+'</dt><dd>'+val+'</dd>'+(sub?'<small>'+sub+'</small>':'')+'</div>';
  $('gSum').innerHTML=(s.weight?box('Peso',esc(fmtKg(s.weight.weightG)),esc(ddmm(day(s.weight.date))+(s.gain?' · '+s.gain:''))):'')
    +(s.length?box('Comprimento',esc(fmtCm(s.length.lengthCm)),esc(ddmm(day(s.length.date)))):'')
    +(s.head?box('Perímetro da cabeça',esc(fmtCm(s.head.headCm)),esc(ddmm(day(s.head.date)))):'');
  const dl=weightDeltas(list);
  $('gList').innerHTML=list.map(g=>{
    const bits=[g.weightG!=null?'<b>'+esc(fmtKg(g.weightG))+'</b>':'',g.lengthCm!=null?esc(fmtCm(g.lengthCm)):'',g.headCm!=null?'cabeça '+esc(fmtCm(g.headCm)):'',
      dl[g.id]!=null?'<span class="gd">'+esc(fmtDelta(dl[g.id]))+'</span>':''].filter(Boolean).join(' · ');
    return '<div class="row grow"><div><div class="gdate">'+esc(brDate(g.date))+' <span class="meta">· '+esc(birth?ageAt(birth,g.date):'')+'</span></div>'
      +'<div class="gm">'+bits+'</div>'+(g.by?'<div class="meta">'+esc(g.by)+'</div>':'')+(g.note?'<div class="note">'+esc(g.note)+'</div>':'')
      +(g._p?'<div class="pend">aguardando envio</div>':'')+'</div><button class="edit" data-id="'+esc(g.id)+'" aria-label="Editar">✎</button></div>'}).join('');
}
const day=iso=>new Date(+iso.slice(0,4),+iso.slice(5,7)-1,+iso.slice(8,10));

/* ---------- formulário ---------- */
const num=(v,d)=>v==null?'':(d?(v/1000).toFixed(3):String(v)).replace('.',',');
function openForm(g,date){
  editG=g||null;
  $('gTitle').textContent=g?'Editar medida':'Registrar medida';
  $('gDate').value=g?g.date:(date||isoDate());$('gDate').max=isoDate();$('gDate').min=S.family?S.family.babyBirthDate:'';
  $('gKg').value=g?num(g.weightG,true):'';$('gLen').value=g?num(g.lengthCm):'';$('gHead').value=g?num(g.headCm):'';
  $('gNote').value=g?g.note||'':'';$('gErr').textContent='';$('gDel').style.display=g?'':'none';
  show($('gDlg'));
}
const fail=e=>toast(e&&e.code==='permission-denied'?'Sem permissão para salvar':'Não foi possível salvar');
const put=(id,o)=>setDoc(doc(col(),id),growthData(o)).catch(fail);
function save(e){
  e.preventDefault();
  const r=growthInput({date:$('gDate').value,kg:$('gKg').value,length:$('gLen').value,head:$('gHead').value},{birth:S.family&&S.family.babyBirthDate});
  $('gErr').textContent=r.error||'';if(r.error)return;
  const note=$('gNote').value.trim();
  if(editG)put(editG.id,{...editG,...r.data,note});
  else{put(doc(col()).id,{...r.data,note,by:myName(),byUid:S.user.uid,createdAt:Date.now()});track('growth_saved')}
  hide($('gDlg'));toast('Medida salva');
}
function remove(){
  const g=editG;if(!g)return;const copy=growthData(g);
  hide($('gDlg'));deleteDoc(doc(col(),g.id)).catch(fail);
  toast('Medida apagada',{label:'Desfazer',action:()=>{put(g.id,copy);toast('Medida restaurada')}});
}

export function initGrowth(){
  $('gAdd').addEventListener('click',()=>openForm(null));
  $('gBirth').addEventListener('click',()=>openForm(null,S.family&&S.family.babyBirthDate));
  $('gList').addEventListener('click',e=>{const b=e.target.closest('.edit');if(b)openForm(list.find(g=>g.id===b.dataset.id))});
  $('gFrm').addEventListener('submit',save);
  $('gDel').addEventListener('click',remove);
  $('gCancel').addEventListener('click',()=>hide($('gDlg')));
}
