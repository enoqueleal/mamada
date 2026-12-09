import { test } from 'node:test';
import { doc, getDoc, getDocs, collection, setDoc, deleteDoc } from 'firebase/firestore';
import { useEnv, as, anon, seed, P, feed, assertFails } from './helpers.mjs';

useEnv();
const { ana } = P;
const antiga = () => { const { byUid, ...f } = feed('x'); return f; };

// As coleções da versão anterior (feeds e state/now na raiz) ficaram sem regra: ninguém lê nem grava.
test('ninguém lê a coleção antiga, nem quem importou', async () => {
  await seed({ 'feeds/a': antiga(), 'state/now': antiga() });
  await assertFails(getDocs(collection(as(ana), 'feeds')));
  await assertFails(getDoc(doc(as(ana), 'feeds/a')));
  await assertFails(getDoc(doc(as(ana), 'state/now')));
  await assertFails(getDoc(doc(anon(), 'feeds/a')));
});

test('ninguém grava nem apaga na coleção antiga', async () => {
  await seed({ 'feeds/a': antiga() });
  await assertFails(setDoc(doc(as(ana), 'feeds/b'), antiga()));
  await assertFails(deleteDoc(doc(as(ana), 'feeds/a')));
  await assertFails(setDoc(doc(as(ana), 'state/now'), antiga()));
});

test('outras coleções na raiz são negadas', async () => {
  await assertFails(setDoc(doc(as(ana), 'outra/a'), { x: 1 }));
  await assertFails(getDoc(doc(as(ana), 'outra/a')));
});
