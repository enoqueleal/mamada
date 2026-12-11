// Crescimento: medidas (peso, comprimento e perímetro da cabeça) em families/{familyId}/growth, em tempo real.
// Folha "Crescimento" (menu ☰), formulário de medida e a linha "Último peso" da folha "Bebê".
import { doc, setDoc, deleteDoc, onSnapshot, query, orderBy, limit, track } from './firebase.js';
import { $, toast, show, hide, isOpen } from './ui.js';
import { S, refs, myName } from './state.js';
import { renderChart, resetChart } from './charts.js';
import { esc, isoDate, brDate, ddmm, fmtKg, fmtCm, fmtDelta, ageAt, growthInput, growthData, sortGrowth, weightDeltas, growthSummary } from './util.js';
import { t } from './i18n.js';
import { isUS, weightInput, lenInput } from './units.js';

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
  if(!loaded){$('gList').innerHTML='<p class="empty">'+esc(t('loading'))+'</p>';return}
  renderChart(list,loaded);
  const s=growthSummary(list),box=(lbl,val,sub)=>'<div><dt>'+lbl+'</dt><dd>'+val+'</dd>'+(sub?'<small>'+sub+'</small>':'')+'</div>';
  $('gSum').innerHTML=(s.weight?box(esc(t('growth.weight')),esc(fmtKg(s.weight.weightG)),esc(ddmm(day(s.weight.date))+(s.gain?' · '+s.gain:''))):'')
    +(s.length?box(esc(t('growth.length')),esc(fmtCm(s.length.lengthCm)),esc(ddmm(day(s.length.date)))):'')
    +(s.head?box(esc(t('growth.head')),esc(fmtCm(s.head.headCm)),esc(ddmm(day(s.head.date)))):'');
  const dl=weightDeltas(list);
  $('gList').innerHTML=list.map(g=>{
    const bits=[g.weightG!=null?'<b>'+esc(fmtKg(g.weightG))+'</b>':'',g.lengthCm!=null?esc(fmtCm(g.lengthCm)):'',g.headCm!=null?esc(t('growth.headRow',{v:fmtCm(g.headCm)})):'',
      dl[g.id]!=null?'<span class="gd">'+esc(fmtDelta(dl[g.id]))+'</span>':''].filter(Boolean).join(' · ');
    return '<div class="row grow"><div><div class="gdate">'+esc(brDate(g.date))+' <span class="meta">· '+esc(birth?ageAt(birth,g.date):'')+'</span></div>'
      +'<div class="gm">'+bits+'</div>'+(g.by?'<div class="meta">'+esc(g.by)+'</div>':'')+(g.note?'<div class="note">'+esc(g.note)+'</div>':'')
      +(g._p?'<div class="pend">'+esc(t('pending'))+'</div>':'')+'</div><button class="edit" data-id="'+esc(g.id)+'" aria-label="'+esc(t('edit'))+'">✎</button></div>'}).join('');
}
const day=iso=>new Date(+iso.slice(0,4),+iso.slice(5,7)-1,+iso.slice(8,10));

/* ---------- formulário ---------- */
// Campos na unidade da tela. Ao editar, guarda o que foi mostrado: um campo não alterado mantém o valor gravado.
let shown={};
const fields=()=>({kg:$('gKg').value,lb:$('gLb').value,oz:$('gOz').value,length:$('gLen').value,head:$('gHead').value});
export function syncGrowthUnits(){
  const us=isUS();$('gWkg').hidden=us;$('gWus').hidden=!us;
  $('lLen').textContent=t(us?'growth.f.length.us':'growth.f.length.metric');
  $('lHead').textContent=t(us?'growth.f.head.us':'growth.f.head.metric');
  $('gLen').placeholder=t(us?'growth.ph.length.us':'growth.ph.length.metric');
  $('gHead').placeholder=t(us?'growth.ph.head.us':'growth.ph.head.metric');
}
function openForm(g,date){
  editG=g||null;syncGrowthUnits();
  $('gTitle').textContent=t(g?'growth.edit':'growth.new');
  $('gDate').value=g?g.date:(date||isoDate());$('gDate').max=isoDate();$('gDate').min=S.family?S.family.babyBirthDate:'';
  const w=weightInput(g?g.weightG:null);
  $('gKg').value=w.kg;$('gLb').value=w.lb;$('gOz').value=w.oz;$('gLen').value=lenInput(g?g.lengthCm:null);$('gHead').value=lenInput(g?g.headCm:null);
  shown=fields();
  $('gNote').value=g?g.note||'':'';$('gErr').textContent='';$('gDel').style.display=g?'':'none';
  show($('gDlg'));
}
const fail=e=>toast(t(e&&e.code==='permission-denied'?'err.saveDenied':'err.save'));
const put=(id,o)=>setDoc(doc(col(),id),growthData(o)).catch(fail);
function save(e){
  e.preventDefault();
  const v=fields(),r=growthInput({date:$('gDate').value,...v},{birth:S.family&&S.family.babyBirthDate});
  $('gErr').textContent=r.error||'';if(r.error)return;
  if(editG){   // campos não alterados: o valor gravado, sem converter de novo
    if(v.kg===shown.kg&&v.lb===shown.lb&&v.oz===shown.oz)r.data.weightG=editG.weightG??null;
    if(v.length===shown.length)r.data.lengthCm=editG.lengthCm??null;
    if(v.head===shown.head)r.data.headCm=editG.headCm??null;
  }
  const note=$('gNote').value.trim();
  if(editG)put(editG.id,{...editG,...r.data,note});
  else{put(doc(col()).id,{...r.data,note,by:myName(),byUid:S.user.uid,createdAt:Date.now()});track('growth_saved')}
  hide($('gDlg'));toast(t('growth.saved'));
}
function remove(){
  const g=editG;if(!g)return;const copy=growthData(g);
  hide($('gDlg'));deleteDoc(doc(col(),g.id)).catch(fail);
  toast(t('growth.deleted'),{label:t('undo'),action:()=>{put(g.id,copy);toast(t('growth.restored'))}});
}

export function initGrowth(){
  $('gAdd').addEventListener('click',()=>openForm(null));
  $('gBirth').addEventListener('click',()=>openForm(null,S.family&&S.family.babyBirthDate));
  $('gList').addEventListener('click',e=>{const b=e.target.closest('.edit');if(b)openForm(list.find(g=>g.id===b.dataset.id))});
  $('gFrm').addEventListener('submit',save);
  $('gDel').addEventListener('click',remove);
  $('gCancel').addEventListener('click',()=>hide($('gDlg')));
}
