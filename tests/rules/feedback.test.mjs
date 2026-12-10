import { test } from 'node:test';
import { doc, collection, getDoc, getDocs, setDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { useEnv, as, anon, seed, P, assertSucceeds, assertFails } from './helpers.mjs';

useEnv();
const { ana, pedro } = P;
const fb = (db, id = 'o1') => doc(db, 'feedback/' + id);
// Opinião válida no formato do app (pela pesquisa, por padrão).
const op = (p, o = {}) => ({
  uid: p.uid, source: 'survey', score: 4, category: null, message: '', email: null,
  appVersion: 'mamadas-v2-16', installed: true, createdAt: serverTimestamp(), ...o,
});

test('envio pela pesquisa e pelo menu', async () => {
  const db = as(ana);
  await assertSucceeds(setDoc(fb(db, 'a'), op(ana)));
  await assertSucceeds(setDoc(fb(db, 'b'), op(ana, { score: 1, message: 'o gráfico confunde' })));
  await assertSucceeds(setDoc(fb(db, 'c'), op(ana, { source: 'menu', score: null, category: 'problem', message: 'o cronômetro parou' })));
  await assertSucceeds(setDoc(fb(db, 'd'), op(ana, { source: 'menu', score: 5, category: 'praise', message: 'ótimo', email: ana.email })));
  await assertSucceeds(setDoc(fb(db, 'e'), op(ana, { message: 'x'.repeat(1000), installed: false })));
});

test('em nome de outra pessoa ou com e-mail de outra conta é negado', async () => {
  const db = as(ana);
  await assertFails(setDoc(fb(db), op(pedro)));
  await assertFails(setDoc(fb(db), op(ana, { email: pedro.email })));
  await assertFails(setDoc(fb(db), op(ana, { email: '' })));
});

test('formato e faixas inválidos são negados', async () => {
  const db = as(ana);
  for (const o of [
    { source: 'email' }, { score: 0 }, { score: 6 }, { score: 4.5 }, { score: '4' },
    { score: null },                                             // pesquisa sem nota
    { category: 'idea' },                                        // pesquisa com tipo
    { source: 'menu', category: null, message: 'oi' },           // menu sem tipo
    { source: 'menu', category: 'bug', message: 'oi' },
    { source: 'menu', category: 'idea', message: '' },           // menu sem mensagem
    { message: 'x'.repeat(1001) }, { message: null },
    { appVersion: 'x'.repeat(31) }, { appVersion: 16 },
    { installed: 'true' }, { createdAt: 1765180800000 },
    { familyId: 'helena' }, { extra: 1 },
  ]) await assertFails(setDoc(fb(db), op(ana, o)));
  const { email, ...semEmail } = op(ana);
  await assertFails(setDoc(fb(db), semEmail));
});

test('sem login é negado', async () => {
  await assertFails(setDoc(fb(anon()), op(ana)));
});

test('ninguém lê, altera ou apaga, nem quem enviou', async () => {
  await seed({ 'feedback/o1': { ...op(ana), createdAt: 1 } });
  for (const db of [as(ana), as(pedro), anon()]) {
    await assertFails(getDoc(fb(db)));
    await assertFails(getDocs(collection(db, 'feedback')));
    await assertFails(updateDoc(fb(db), { score: 5 }));
    await assertFails(deleteDoc(fb(db)));
  }
});
