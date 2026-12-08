// Ponto de entrada: liga as peças e registra o service worker.
import { S, nav } from './state.js';
import { initSession, route, loadFamily, lostAccess } from './session.js';
import { initFamily, openDiary, closeDiary, welcome } from './family.js';
import { captureInvite, showInvite, initInvites } from './invites.js';
import { initMembers, renderPeople } from './members.js';
import { initFeeds, render, renderStatus } from './feeds.js';
import { initSettings } from './settings.js';
import { initLegacy } from './legacy.js';

captureInvite();
Object.assign(nav,{route,loadFamily,lostAccess,openDiary,closeDiary,welcome,invite:showInvite,membersChanged:renderPeople});

initFeeds();
initFamily();
initInvites();
initMembers();
initSettings();
initLegacy();
initSession();

setInterval(()=>{if(S.familyId)renderStatus()},1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.familyId)render()});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
