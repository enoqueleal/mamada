import { test, before, after, beforeEach } from 'node:test';
import { doc, getDoc, setDoc, deleteDoc, collection, getDocs } from 'firebase/firestore';
import { setup, as, feed, assertSucceeds, assertFails } from './helpers.mjs';

let env;
before(async () => { env = await setup(); });
after(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

test('conta liberada lê e grava mamadas e o cronômetro', async () => {
  const db = as(env, 'liberada@exemplo.com');
  await assertSucceeds(setDoc(doc(db, 'feeds/a'), feed()));
  await assertSucceeds(getDoc(doc(db, 'feeds/a')));
  await assertSucceeds(getDocs(collection(db, 'feeds')));
  await assertSucceeds(deleteDoc(doc(db, 'feeds/a')));
  await assertSucceeds(setDoc(doc(db, 'state/now'), feed({ end: null })));
  await assertSucceeds(deleteDoc(doc(db, 'state/now')));
});

test('e-mail com maiúsculas no token é aceito', async () => {
  const db = as(env, 'Liberada@Exemplo.com');
  await assertSucceeds(setDoc(doc(db, 'feeds/a'), feed()));
});

test('conta fora da lista é negada', async () => {
  const db = as(env, 'outra@exemplo.com');
  await assertFails(getDoc(doc(db, 'feeds/a')));
  await assertFails(getDocs(collection(db, 'feeds')));
  await assertFails(setDoc(doc(db, 'feeds/a'), feed()));
  await assertFails(setDoc(doc(db, 'state/now'), feed()));
});

test('e-mail não verificado é negado', async () => {
  const db = as(env, 'liberada@exemplo.com', { verified: false });
  await assertFails(getDoc(doc(db, 'feeds/a')));
});

test('sem login é negado', async () => {
  const db = env.unauthenticatedContext().firestore();
  await assertFails(getDoc(doc(db, 'feeds/a')));
  await assertFails(setDoc(doc(db, 'feeds/a'), feed()));
});

test('outras coleções são negadas', async () => {
  const db = as(env, 'liberada@exemplo.com');
  await assertFails(setDoc(doc(db, 'outra/a'), { x: 1 }));
  await assertFails(setDoc(doc(db, 'state/outro'), feed()));
});
