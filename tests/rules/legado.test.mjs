import { test } from 'node:test';
import { doc, getDoc, getDocs, collection, setDoc, deleteDoc } from 'firebase/firestore';
import { useEnv, as, anon, seed, P, feed, assertSucceeds, assertFails } from './helpers.mjs';

useEnv();
const { ana, liberada } = P;
const antiga = () => { const { byUid, ...f } = feed('x'); return f; };

test('conta da lista lê a coleção antiga', async () => {
  await seed({ 'feeds/a': antiga(), 'state/now': antiga() });
  await assertSucceeds(getDocs(collection(as(liberada), 'feeds')));
  await assertSucceeds(getDoc(doc(as(liberada), 'state/now')));
  await assertSucceeds(getDoc(doc(as(liberada, { email: 'Liberada@Exemplo.com' }), 'feeds/a')));
});

test('conta fora da lista, e-mail não verificado ou sem login não leem', async () => {
  await seed({ 'feeds/a': antiga() });
  await assertFails(getDocs(collection(as(ana), 'feeds')));
  await assertFails(getDoc(doc(as(liberada, { verified: false }), 'feeds/a')));
  await assertFails(getDoc(doc(anon(), 'feeds/a')));
});

test('ninguém grava nem apaga na coleção antiga', async () => {
  await seed({ 'feeds/a': antiga() });
  await assertFails(setDoc(doc(as(liberada), 'feeds/b'), antiga()));
  await assertFails(deleteDoc(doc(as(liberada), 'feeds/a')));
  await assertFails(setDoc(doc(as(liberada), 'state/now'), antiga()));
});

test('outras coleções na raiz são negadas', async () => {
  await assertFails(setDoc(doc(as(liberada), 'outra/a'), { x: 1 }));
  await assertFails(getDoc(doc(as(liberada), 'outra/a')));
});
