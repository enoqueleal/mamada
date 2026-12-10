// Gera as imagens da landing page (landing/img/) a partir do app rodando nos emuladores, com uma família fictícia:
// telas do app em claro e escuro (WebP, celular de 390×844 com escala 2), as prévias de compartilhamento (og-*.png)
// e o QR code do app (qr.svg).
//
// Uso: com `npm run dev` rodando em outro terminal, `npm run landing:screens`.
// Atenção: apaga as contas e os dados dos emuladores (só deles; nada de produção é tocado).
// Precisa do Google Chrome instalado (ou CHROME_PATH apontando para ele).
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import QRCode from 'qrcode';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, deleteDoc, setLogLevel } from 'firebase/firestore';

const P = 'demo-mamadas', APP = 'http://127.0.0.1:5005', APP_URL = 'https://web.babyevolution.app';
const OUT = new URL('../landing/img/', import.meta.url);
const CHROME = process.env.CHROME_PATH || [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
].find(existsSync);
if (!CHROME) { console.error('Não achei o Google Chrome. Defina CHROME_PATH.'); process.exit(1); }

try { await fetch(APP); } catch { console.error('Os emuladores não estão rodando. Rode `npm run dev` em outro terminal.'); process.exit(1); }

/* ---------- dados fictícios ---------- */
const DAY = 864e5, now = Date.now();
const iso = t => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const birth = now - 52 * DAY;
const people = { ana: 'Ana', pedro: 'Pedro', lucia: 'Lúcia' };
const PEDRO = 'demo-pedro', LUCIA = 'demo-lucia';

function feeds(owner) {
  const list = [], who = [[people.ana, owner], [people.pedro, PEDRO], [people.ana, owner], [people.lucia, LUCIA]];
  let t = now - 40 * 60e3, i = 0, side = 'D';
  while (t > now - 8 * DAY) {
    const [by, byUid] = who[i % who.length], bottle = i % 5 === 3;
    const dur = (11 + ((i * 7) % 13)) * 60e3;
    side = bottle ? side : side === 'E' ? 'D' : 'E';
    list.push({ id: 'f' + i, start: t, end: bottle ? null : t + dur, side: bottle ? 'M' : side, ml: bottle ? 60 + (i % 3) * 20 : null,
      note: i === 2 ? 'Arrotou bem' : '', by, byUid, switched: false, last: bottle ? null : side,
      burped: i % 4 === 0 ? true : null, milk: bottle ? (i % 10 === 3 ? 'formula' : 'breast') : null });
    t -= (2.4 + ((i * 5) % 9) / 10) * 3600e3; i++;
  }
  return list;
}
const growth = owner => [
  [0, 3240, 49, 34], [6, 3110, null, null], [15, 3560, 51, 35.5], [30, 4180, 53.5, 37], [45, 4790, 55.5, 38],
].map(([d, w, l, h], i) => ({ id: 'g' + i, date: iso(birth + d * DAY), weightG: w, lengthCm: l, headCm: h, note: '',
  by: people.ana, byUid: owner, createdAt: birth + d * DAY }));

async function resetEmulators() {
  await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${P}/databases/(default)/documents`, { method: 'DELETE' });
  await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${P}/accounts`, { method: 'DELETE' });
}

setLogLevel('silent');
const env = await initializeTestEnvironment({ projectId: P, firestore: { host: '127.0.0.1', port: 8080,
  rules: readFileSync(new URL('../tests/rules/firestore.test.rules', import.meta.url), 'utf8') } });
const admin = fn => env.withSecurityRulesDisabled(c => fn(c.firestore()));

async function seed(uid) {
  const F = 'demo-helena';
  await admin(async db => {
    await setDoc(doc(db, 'families', F), { babyName: 'Helena', babyBirthDate: iso(birth), babySex: 'F', ownerUid: uid, createdAt: birth });
    const member = (id, name, email, role, at) => setDoc(doc(db, 'families', F, 'members', id), { name, email, role, joinedAt: at, inviteId: role === 'owner' ? null : 'old-' + id });
    await member(uid, people.ana, 'ana@exemplo.com', 'owner', birth);
    await member(PEDRO, people.pedro, 'pedro@exemplo.com', 'member', birth + DAY);
    await member(LUCIA, people.lucia, 'lucia@exemplo.com', 'member', birth + 9 * DAY);
    await setDoc(doc(db, 'users', uid), { name: people.ana, familyId: F, createdAt: birth });
    for (const { id, ...f } of feeds(uid)) await setDoc(doc(db, 'families', F, 'feeds', id), f);
    for (const { id, ...g } of growth(uid)) await setDoc(doc(db, 'families', F, 'growth', id), g);
    await setDoc(doc(db, 'invites', 'DEMO7K2Q'), { familyId: F, babyName: 'Helena', createdBy: uid, createdByName: people.ana,
      createdAt: now - 3600e3, expiresAt: now + 7 * DAY - 3600e3, usedBy: null, usedAt: null });
  });
  return F;
}
const timer = (F, on) => admin(db => on
  ? setDoc(doc(db, 'families', F, 'state', 'now'), { start: now - 8 * 60e3 - 23e3, end: null, side: 'E', ml: null, note: '',
      by: people.pedro, byUid: PEDRO, switched: false, last: 'E', burped: null, milk: null })
  : deleteDoc(doc(db, 'families', F, 'state', 'now')));

/* ---------- telas ---------- */
const wait = ms => new Promise(r => setTimeout(r, ms));
await resetEmulators();
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--lang=pt-BR'] });
const page = await browser.newPage();
await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.goto(APP, { waitUntil: 'load' });

// Login com o Google no emulador de Auth: uma credencial fictícia, sem janela.
const uid = await page.evaluate(async () => {
  const { auth } = await import('/js/firebase.js');
  const a = await import('https://www.gstatic.com/firebasejs/13.2.0/firebase-auth.js');
  const cred = a.GoogleAuthProvider.credential(JSON.stringify({ sub: 'demo-ana', email: 'ana@exemplo.com', name: 'Ana Souza', email_verified: true }));
  return (await a.signInWithCredential(auth, cred)).user.uid;
});
await page.waitForFunction(() => { const w = document.getElementById('welcome'); return w && !w.hidden; }, { timeout: 15000 });
const F = await seed(uid);

const visible = sel => page.waitForFunction(s => { const e = document.querySelector(s); return e && e.offsetParent !== null; }, { timeout: 15000 }, sel);
const shot = async name => { await wait(700); await page.screenshot({ path: new URL(name + '.webp', OUT).pathname, type: 'webp', quality: 82 }); console.log('•', name); };
const menu = async id => { await page.click('#bMenu'); await visible('#' + id); await wait(400); await page.click('#' + id); await wait(900); };

for (const [theme, sfx] of [['light', 'claro'], ['dark', 'escuro']]) {
  await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: theme }]);
  await page.goto(APP, { waitUntil: 'load' });
  await visible('#app'); await page.waitForFunction(() => document.querySelectorAll('#hist .row, #hist li, #hist > *').length > 2);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('home-' + sfx);

  await timer(F, true); await wait(1500);
  await shot('mamada-' + sfx);
  await timer(F, false); await wait(1200);

  // Gráfico: o dia de ontem escolhido, com o resumo no alto da tela.
  await page.evaluate(() => { const b = document.querySelectorAll('#bars .bar'); b[b.length - 2].click(); });
  await wait(500);
  await page.evaluate(() => { const h = document.querySelector('.dhead'); window.scrollTo(0, h.getBoundingClientRect().top + scrollY - 28); });
  await shot('grafico-' + sfx);
  await page.evaluate(() => window.scrollTo(0, 0));

  // A folha de crescimento só desenha a lista quando chega uma atualização com ela aberta: uma medida é regravada igual.
  await menu('mGrowth');
  await admin(db => { const { id, ...g } = growth(uid)[4]; return setDoc(doc(db, 'families', F, 'growth', id), { ...g, note: ' ' }); });
  await admin(db => { const { id, ...g } = growth(uid)[4]; return setDoc(doc(db, 'families', F, 'growth', id), g); });
  await shot('crescimento-' + sfx);
  await page.goto(APP, { waitUntil: 'load' }); await visible('#app');
  await menu('mPeople'); await shot('convite-' + sfx);
}

/* ---------- prévias de compartilhamento (1200×630) ---------- */
const b64 = (p, type) => `data:${type};base64,` + readFileSync(new URL(p, import.meta.url)).toString('base64');
const font = f => b64('../landing/fonts/' + f, 'font/woff2');
const og = {
  pt: ['As mamadas e o crescimento do bebê, no celular de todo mundo que cuida dele.', 'Gratuito e sem anúncios'],
  en: ['Feeds and growth of your baby, on the phone of everyone who cares for them.', 'Free, no ads'],
};
const shotPage = await browser.newPage();
await shotPage.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
for (const [lang, [title, tag]] of Object.entries(og)) {
  await shotPage.setContent(`<!doctype html><html><head><style>
    @font-face{font-family:B;src:url(${font('baloo-2-latin-700-normal.woff2')})}
    @font-face{font-family:N;font-weight:800;src:url(${font('nunito-latin-800-normal.woff2')})}
    body{margin:0;width:1200px;height:630px;overflow:hidden;background:#fff6f1;font-family:N;color:#2a1f2d;position:relative}
    .blob{position:absolute;border-radius:50%;filter:blur(70px)}
    .a{width:520px;height:520px;right:-60px;top:-120px;background:#e4dbff}.b{width:420px;height:420px;left:-160px;bottom:-200px;background:#ffd9cc}
    .t{position:absolute;left:72px;top:70px;width:640px}
    .brand{display:flex;align-items:center;gap:16px;font:700 40px/1 B}
    .brand img{width:64px;height:64px;border-radius:16px}
    h1{font:700 60px/1.05 B;margin:46px 0 0}
    .tag{display:inline-block;margin-top:30px;background:#e1f5f1;color:#1d7366;font-weight:800;font-size:26px;padding:10px 22px;border-radius:99px}
    .ph{position:absolute;right:86px;top:56px;width:300px;border-radius:44px;padding:10px;background:#1f1a24;transform:rotate(3deg);box-shadow:0 40px 70px -30px rgba(70,30,90,.6)}
    .ph img{width:100%;border-radius:34px;display:block}
  </style></head><body><div class="blob a"></div><div class="blob b"></div>
    <div class="t"><div class="brand"><img src="${b64('../landing/icons/icon-192.png', 'image/png')}">Baby Evolution</div>
    <h1>${title}</h1><span class="tag">${tag}</span></div>
    <div class="ph"><img src="${b64('../landing/img/home-claro.webp', 'image/webp')}"></div></body></html>`, { waitUntil: 'load' });
  await shotPage.evaluate(() => document.fonts.ready);
  await shotPage.screenshot({ path: new URL(`og-${lang}.png`, OUT).pathname, type: 'png' });
  console.log('•', `og-${lang}`);
}

/* ---------- QR code do app ---------- */
writeFileSync(new URL('qr.svg', OUT), await QRCode.toString(APP_URL, { type: 'svg', margin: 0, errorCorrectionLevel: 'M', color: { dark: '#2a1f2d', light: '#ffffff' } }));
console.log('• qr');

await browser.close();
await env.cleanup();
process.exit(0);
