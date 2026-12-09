// Ambiente de teste das regras: conecta ao emulador do Firestore (subido por `npm run test:rules`).
import { readFileSync } from 'node:fs';
import { before, after, beforeEach } from 'node:test';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, setLogLevel } from 'firebase/firestore';

setLogLevel('silent');   // as negações esperadas não poluem a saída

export { assertSucceeds, assertFails } from '@firebase/rules-unit-testing';

export const DAY = 24 * 60 * 60 * 1000;

// Pessoas dos testes. Ana é dona do diário de Helena; Pedro é membro; Lucia é dona do diário de Lucas;
// Rosa e Bia ainda não participam de nenhum diário.
export const P = {
  ana: { uid: 'ana', email: 'ana@exemplo.com', name: 'Ana' },
  pedro: { uid: 'pedro', email: 'pedro@exemplo.com', name: 'Pedro' },
  lucia: { uid: 'lucia', email: 'lucia@exemplo.com', name: 'Lucia' },
  rosa: { uid: 'rosa', email: 'rosa@exemplo.com', name: 'Rosa' },
  bia: { uid: 'bia', email: 'bia@exemplo.com', name: 'Bia' },
  nova: { uid: 'nova', email: 'nova@exemplo.com', name: 'Nova' },
};

let env;
// Liga o ambiente ao arquivo de teste: emulador limpo antes de cada teste e com o cenário padrão.
export function useEnv({ seed = true } = {}) {
  before(async () => {
    env = await initializeTestEnvironment({
      projectId: 'demo-mamadas',
      firestore: { rules: readFileSync(new URL('./firestore.test.rules', import.meta.url), 'utf8') },
    });
  });
  after(async () => { await env.cleanup(); });
  beforeEach(async () => {
    await env.clearFirestore();
    if (seed) await seedDefault();
  });
  return () => env;
}

// Firestore de uma pessoa (e-mail verificado, como no login com Google).
export const as = (p, { verified = true, email = p.email } = {}) =>
  env.authenticatedContext(p.uid, { email, email_verified: verified }).firestore();
export const anon = () => env.unauthenticatedContext().firestore();

// Grava sem passar pelas regras (prepara o cenário do teste).
export async function seed(docs) {
  await env.withSecurityRulesDisabled(async ctx => {
    const db = ctx.firestore();
    for (const [path, data] of Object.entries(docs)) await setDoc(doc(db, path), data);
  });
}

export const user = (p, familyId = null) => ({ name: p.name, familyId, createdAt: 1 });
export const family = (owner, o = {}) =>
  ({ babyName: 'Helena', babyBirthDate: '2026-10-01', babySex: 'F', ownerUid: owner.uid, createdAt: 1, ...o });
export const member = (p, role = 'member', inviteId = null) =>
  ({ name: p.name, email: p.email, role, joinedAt: 1, inviteId });
export const invite = (familyId, owner, o = {}) => ({
  familyId, babyName: 'Helena', createdBy: owner.uid, createdByName: owner.name,
  createdAt: Date.now(), expiresAt: Date.now() + 7 * DAY - 60000, usedBy: null, usedAt: null, ...o,
});
// Mamada válida no formato do app.
export const feed = (byUid, o = {}) => ({
  start: 1765180800000, end: 1765181700000, side: 'E', ml: null, note: '', by: 'Ana', byUid,
  switched: false, last: null, burped: null, milk: null, ...o,
});

// Medida de crescimento válida no formato do app.
export const growth = (byUid, o = {}) => ({
  date: '2026-12-05', weightG: 4880, lengthCm: 55.5, headCm: 38, note: '', by: 'Ana', byUid, createdAt: 1, ...o,
});

// Cenário padrão: diário de Helena (Ana dona, Pedro membro) e diário de Lucas (Lucia dona).
export async function seedDefault() {
  const { ana, pedro, lucia, rosa, bia } = P;
  await seed({
    'users/ana': user(ana, 'helena'),
    'users/pedro': user(pedro, 'helena'),
    'users/lucia': user(lucia, 'lucas'),
    'users/rosa': user(rosa),
    'users/bia': user(bia),
    'families/helena': family(ana),
    'families/helena/members/ana': member(ana, 'owner'),
    'families/helena/members/pedro': member(pedro, 'member', 'conv-pedro'),
    'families/helena/feeds/f1': feed('ana'),
    'families/helena/state/now': feed('ana', { end: null }),
    'families/lucas': family(lucia, { babyName: 'Lucas', babySex: 'M' }),
    'families/lucas/members/lucia': member(lucia, 'owner'),
    'families/lucas/feeds/g1': feed('lucia', { by: 'Lucia' }),
  });
}
