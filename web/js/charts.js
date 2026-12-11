// Curvas da OMS na folha "Crescimento": abas, gráfico em SVG, legenda da medida escolhida e casos sem sexo ou sem tabela.
// As tabelas (L, M e S por dia, 0 a 730 dias) vêm de who-growth.json, carregado só quando a folha abre.
import { $, buzz } from './ui.js';
import { S, nav, isOwner } from './state.js';
import { esc, ddmm, fmtKg, fmtCm, ageAt, GROWTH_METRICS, WHO_Z, chartMonths, growthPoints, measurePercentile, curveData, chartScale, daysBetween, isoDate } from './util.js';
import { t, decimal } from './i18n.js';
import { chartUnit, chartConv } from './units.js';

let whoP=null,who=null,metric='weight',selId=null;
// Carrega uma vez; se falhar (sem internet na primeira abertura), tenta de novo na próxima.
function loadWho(){
  if(!whoP)whoP=fetch('who-growth.json').then(r=>{if(!r.ok)throw 0;return r.json()}).then(j=>{who=j;return j})
    .catch(e=>{whoP=null;throw e});
  return whoP;
}
// A folha abriu: volta para "Peso" e para a medida mais recente.
export function resetChart(){metric='weight';selId=null}

const W=340,H=244,ML=34,MR=24,MT=24,MB=36;
const sexText=s=>t(s==='F'?'chart.girls':'chart.boys');
const ownerName=()=>{for(const m of S.members.values())if(m.role==='owner')return m.name;return t('chart.owner')};
const valueText=(m,v)=>m==='weight'?fmtKg(Math.round(v*1000)):fmtCm(v);
const num=v=>{const r=Math.round(v*10)/10;return Number.isInteger(r)?String(r):decimal(r,1)};

export function renderChart(list,loaded){
  const f=S.family;if(!f)return;
  const sex=f.babySex==='F'||f.babySex==='M'?f.babySex:null;
  $('gWhoErr').hidden=true;
  $('gNoSex').hidden=!!sex;$('gWhoBody').hidden=!sex;
  if(!sex){
    const own=isOwner();
    $('gNoSexT').textContent=t('chart.noSex')+' '+(own?t('chart.noSexOwner'):t('chart.noSexMember',{owner:ownerName()}));
    $('gSexBtn').hidden=!own;return;
  }
  document.querySelectorAll('#gTabs button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.v===metric)));
  if(!who){
    $('gChart').innerHTML='<p class="meta gload">'+esc(t('chart.loading'))+'</p>';$('gCap').textContent='';
    loadWho().then(()=>nav.growthChanged&&nav.growthChanged()).catch(()=>{
      $('gWhoBody').hidden=true;$('gWhoErr').hidden=false});
    return;
  }
  draw(list,f,sex);
}

function draw(list,f,sex){
  const m=GROWTH_METRICS[metric],table=who[m.table][sex],birth=f.babyBirthDate;
  const months=chartMonths(daysBetween(birth,isoDate())),maxDay=Math.min(730,Math.round(months*30.4375));
  // As medidas não passam de hoje (validação do formulário), então cabem na janela.
  const {points:raw,later}=growthPoints(list,metric,birth),cvRaw=curveData(table,maxDay);
  // Na tela, a unidade escolhida (lb, in); o percentil usa os valores métricos (raw).
  const pts=raw.map(p=>({...p,metric:p.value,value:chartConv(metric,p.value)})),cv={};
  for(const k of Object.keys(cvRaw))cv[k]=cvRaw[k].map(([d,v])=>[d,chartConv(metric,v)]);
  const sc=chartScale(cv,pts,months);
  const x=d=>ML+d/sc.x1*(W-ML-MR),y=v=>MT+(1-(v-sc.y0)/(sc.y1-sc.y0))*(H-MT-MB);
  const path=c=>c.map((p,i)=>(i?'L':'M')+x(p[0]).toFixed(1)+' '+y(p[1]).toFixed(1)).join('');
  if(!pts.some(p=>p.id===selId))selId=pts.length?pts[pts.length-1].id:null;
  let s='<svg viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(ariaLabel(f,sex,pts,table))+'">';
  // grade e eixos
  for(const v of sc.yTicks)s+='<line class="gl" x1="'+ML+'" x2="'+(W-MR)+'" y1="'+y(v).toFixed(1)+'" y2="'+y(v).toFixed(1)+'"/>'
    +'<text class="ty" x="'+(ML-5)+'" y="'+(y(v)+4).toFixed(1)+'">'+num(v)+'</text>';
  for(const t of sc.xTicks)s+='<line class="gl" x1="'+x(t.day).toFixed(1)+'" x2="'+x(t.day).toFixed(1)+'" y1="'+MT+'" y2="'+(H-MB)+'"/>'
    +'<text class="tx" x="'+x(t.day).toFixed(1)+'" y="'+(H-MB+15)+'">'+t.month+'</text>';
  s+='<text class="tu" x="'+(ML-5)+'" y="'+(MT-12)+'">'+chartUnit(metric)+'</text>';
  s+='<text class="tt" x="'+((ML+W-MR)/2)+'" y="'+(H-4)+'">'+esc(t('chart.age'))+'</text>';
  // faixa P15–P85 e curvas
  s+='<path class="band" d="'+path(cv[15])+path(cv[85].slice().reverse()).replace(/^M/,'L')+'Z"/>';
  // Números dos percentis no fim das curvas, afastados uns dos outros pelo menos 10 unidades.
  let prev=-Infinity;
  for(const p of Object.keys(WHO_Z).reverse()){
    s+='<path class="cv c'+p+'" d="'+path(cv[p])+'"/>';
    const e=cv[p][cv[p].length-1],ly=Math.max(y(e[1])+3.5,prev+10);prev=ly;
    s+='<text class="tp" x="'+(x(e[0])+3)+'" y="'+ly.toFixed(1)+'">'+p+'</text>';
  }
  // medidas do bebê
  if(pts.length>1)s+='<path class="baby" d="'+path(pts.map(p=>[p.day,p.value]))+'"/>';
  for(const p of pts)s+='<circle class="pt'+(p.id===selId?' sel':'')+'" cx="'+x(p.day).toFixed(1)+'" cy="'+y(p.value).toFixed(1)+'" r="'+(p.id===selId?6:4)+'"/>';
  s+='</svg>';
  $('gChart').innerHTML=s;
  $('gChart').dataset.pts=JSON.stringify(pts.map(p=>[p.id,x(p.day)]));
  caption(pts,table,birth);
  $('gWhoNote').textContent=t('chart.note',{sex:sexText(sex)})+(later?' '+t('chart.upTo2'):'');
}

function caption(pts,table,birth){
  const p=pts.find(q=>q.id===selId);
  if(!p){$('gCap').textContent=t('chart.none.'+metric);return}
  $('gCap').textContent=ddmm(new Date(+p.date.slice(0,4),+p.date.slice(5,7)-1,+p.date.slice(8,10)))+' · '+ageAt(birth,p.date)
    +' · '+valueText(metric,p.metric)+' · '+measurePercentile(table,p.day,p.metric).text.replace(/ (\d+)$/,'\u00a0$1').replace(/^(\d+\w*) /,'$1\u00a0');
}
function ariaLabel(f,sex,pts,table){
  const n=pts.length;
  const last=n?t('chart.aria.last',{pct:measurePercentile(table,pts[n-1].day,pts[n-1].metric).text}):'';
  return t('chart.aria.'+metric,{baby:f.babyName,sex:sexText(sex)})+', '+t('chart.aria.count',{n})+last;
}

// Toque no gráfico: a medida mais próxima na horizontal, a até 24 px de tela.
function pick(e){
  const svg=$('gChart').querySelector('svg');if(!svg)return;
  const pts=JSON.parse($('gChart').dataset.pts||'[]');if(!pts.length)return;
  const r=svg.getBoundingClientRect(),k=r.width/W,px=e.clientX-r.left;
  let best=null,dist=Infinity;
  for(const [id,sx] of pts){const d=Math.abs(sx*k-px);if(d<dist){dist=d;best=id}}
  if(dist>24||best===selId)return;
  selId=best;buzz();nav.growthChanged&&nav.growthChanged();
}

export function initCharts(){
  $('gTabs').addEventListener('click',e=>{const b=e.target.closest('button[data-v]');if(!b||b.dataset.v===metric)return;
    metric=b.dataset.v;selId=null;nav.growthChanged&&nav.growthChanged()});
  $('gChart').addEventListener('click',pick);
  $('gSexBtn').addEventListener('click',()=>nav.editBaby&&nav.editBaby({back:true}));
}
