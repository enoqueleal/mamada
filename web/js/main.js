// Ponto de entrada: liga as peças e registra o service worker.
import { initSession } from './session.js';
import { initFeeds, startFeeds, stopFeeds, render, renderStatus } from './feeds.js';
import { initSettings } from './settings.js';

initFeeds();
initSettings();
initSession({onChange:stopFeeds,onIn:startFeeds});

setInterval(renderStatus,1000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)render()});
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
