// Ponto de entrada: liga as peças e registra o service worker.
import { S, nav } from './state.js';
import { initSession, route, loadFamily, lostAccess, captureMoved } from './session.js';
import { initFamily, openDiary, closeDiary, welcome } from './family.js';
import { captureInvite, showInvite, initInvites } from './invites.js';
import { initMembers, renderPeople } from './members.js';
import { initFeeds, render, renderStatus } from './feeds.js';
import { initSettings } from './settings.js';
import { initGrowth } from './growth.js';
import { initShell, captureAction, runAction } from './shell.js';
import { initFeedback, feedSaved, surveyDiaryOpened } from './feedback.js';
import { moveIfOld } from './firebase.js';

// Endereço antigo: leva ao domínio do app antes de guardar o convite (que sai do endereço).
if(!await moveIfOld())start();

function start(){
  captureMoved();
  captureInvite();
  captureAction();
  Object.assign(nav,{route,loadFamily,lostAccess,openDiary,closeDiary,welcome,invite:showInvite,membersChanged:renderPeople,feedSaved,
    diaryOpened:()=>{surveyDiaryOpened();runAction()}});

  initFeeds();
  initFamily();
  initInvites();
  initMembers();
  initSettings();
  initGrowth();
  initShell();
  initFeedback();
  initSession();

  setInterval(()=>{if(S.familyId)renderStatus()},1000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.familyId)render()});
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
}
