// Casca do app: menu (gaveta), privacidade dentro do app, instalação, atalhos do ícone e busca de nova versão.
import { $, show, hide, via, standalone } from './ui.js';
import { S } from './state.js';
import { babyAge, initial, appAction, esc } from './util.js';
import { t, lang } from './i18n.js';
import { logout } from './session.js';
import { openBaby } from './family.js';
import { openPeople } from './members.js';
import { openGrowth } from './growth.js';
import { openSettings, exportCsv } from './settings.js';
import { whenLoaded, openForm, suggestedSide } from './feeds.js';
import { openFeedback } from './feedback.js';
import { openNews, renderNewsItem } from './news.js';

/* ---------- menu ---------- */
function openMenu(){
  const f=S.family;
  $('mAv').textContent=initial(f&&f.babyName);$('mBaby').textContent=f?f.babyName:'';
  $('mAge').textContent=f?babyAge(f.babyBirthDate):'';
  $('mAcct').textContent=t('signedInAs',{email:S.user&&S.user.email||''});
  $('mInstall').hidden=!canInstall();renderNewsItem();
  show($('drawer'));
}
const fromMenu=fn=>()=>via($('drawer'),fn);

/* ---------- privacidade: o texto de privacidade.html numa folha ---------- */
let privHtml='';
async function openPrivacy(){
  show($('privDlg'));
  const box=$('privBody');
  if(privHtml){box.innerHTML=privHtml;return}
  box.innerHTML='<p class="meta">'+esc(t('loading'))+'</p>';
  try{
    const r=await fetch(t('priv.file'));if(!r.ok)throw 0;
    const main=new DOMParser().parseFromString(await r.text(),'text/html').querySelector('main');
    main.querySelectorAll('.back,.langs,h1').forEach(e=>e.remove());
    privHtml=main.innerHTML;box.innerHTML=privHtml;
  }catch(e){box.innerHTML='<p>'+esc(t('priv.err'))+'</p>'}
}

/* ---------- instalação ---------- */
let bip=null;   // pedido de instalação guardado (Android e Chrome)
const ios=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
const canInstall=()=>!standalone()&&(!!bip||ios());
async function install(){
  if(bip){const p=bip;bip=null;try{await p.prompt()}catch(e){}return}
  show($('installDlg'),{replace:true});
}
addEventListener('beforeinstallprompt',e=>{e.preventDefault();bip=e});   // só pelo menu, sem barra automática
addEventListener('appinstalled',()=>{bip=null});

/* ---------- atalhos do ícone: ?acao=registrar | mamadeira ---------- */
let action=null;
export function captureAction(){
  const p=new URLSearchParams(location.search);if(!p.has('acao'))return;
  action=appAction(p.get('acao'));p.delete('acao');const q=p.toString();
  history.replaceState(history.state,'',location.pathname+(q?'?'+q:'')+location.hash);
}
// Chamado quando um diário abre: o formulário espera as mamadas, para sugerir o lado.
// Devolve true quando havia um atalho a abrir.
export function runAction(){
  const a=action;action=null;if(!a)return false;
  whenLoaded(()=>{if(!S.familyId)return;a==='mamadeira'?openForm(null,'M'):openForm(null,suggestedSide())});
  return true;
}

export function initShell(){
  $('bMenu').addEventListener('click',openMenu);
  $('mBabyB').addEventListener('click',fromMenu(()=>openBaby()));
  $('mGrowth').addEventListener('click',fromMenu(()=>openGrowth()));
  $('mPeople').addEventListener('click',fromMenu(()=>openPeople()));
  $('mSettings').addEventListener('click',fromMenu(()=>openSettings()));
  $('mFeedback').addEventListener('click',fromMenu(()=>openFeedback('menu')));
  $('mNews').addEventListener('click',fromMenu(openNews));
  $('mPriv').addEventListener('click',fromMenu(openPrivacy));
  $('mExport').addEventListener('click',()=>{hide($('drawer'));exportCsv()});
  $('mInstall').addEventListener('click',()=>{if(bip)hide($('drawer'));install()});
  $('mOut').addEventListener('click',()=>{hide($('drawer'));logout()});
  // Na tela de entrada, "Privacidade" também abre dentro do app.
  $('gPriv').addEventListener('click',e=>{e.preventDefault();openPrivacy()});
  // Procura versão nova ao voltar para o app (o aviso "Nova versão disponível" está em index.html).
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden||!('serviceWorker' in navigator))return;
    navigator.serviceWorker.getRegistration().then(r=>r&&r.update()).catch(()=>{});
  });
}
