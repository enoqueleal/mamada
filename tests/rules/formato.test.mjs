import { test, before, after, beforeEach } from 'node:test';
import { doc, setDoc } from 'firebase/firestore';
import { setup, as, feed, assertSucceeds, assertFails } from './helpers.mjs';

let env, db;
before(async () => { env = await setup(); db = as(env, 'liberada@exemplo.com'); });
after(async () => { await env.cleanup(); });
beforeEach(async () => { await env.clearFirestore(); });

test('registro sem last (versão antiga) é aceito', async () => {
  const { last, ...antigo } = feed();
  await assertSucceeds(setDoc(doc(db, 'feeds/a'), antigo));
});

test('last aceita E, D ou null', async () => {
  await assertSucceeds(setDoc(doc(db, 'feeds/a'), feed({ side: 'A', switched: true, last: 'D' })));
  await assertFails(setDoc(doc(db, 'feeds/b'), feed({ last: 'A' })));
});

test('campo desconhecido é negado', async () => {
  await assertFails(setDoc(doc(db, 'feeds/a'), feed({ extra: 1 })));
});

test('campo obrigatório faltando é negado', async () => {
  const { by, ...semAutor } = feed();
  await assertFails(setDoc(doc(db, 'feeds/a'), semAutor));
});

test('observação acima de 300 caracteres é negada', async () => {
  await assertSucceeds(setDoc(doc(db, 'feeds/a'), feed({ note: 'x'.repeat(300) })));
  await assertFails(setDoc(doc(db, 'feeds/b'), feed({ note: 'x'.repeat(301) })));
});

test('nome acima de 40 caracteres é negado', async () => {
  await assertFails(setDoc(doc(db, 'feeds/a'), feed({ by: 'x'.repeat(41) })));
});

test('tipos errados são negados', async () => {
  await assertFails(setDoc(doc(db, 'feeds/a'), feed({ side: 'X' })));
  await assertFails(setDoc(doc(db, 'feeds/b'), feed({ start: '2026-12-08' })));
  await assertFails(setDoc(doc(db, 'feeds/c'), feed({ ml: '90' })));
  await assertFails(setDoc(doc(db, 'feeds/d'), feed({ switched: 'não' })));
});

test('cronômetro segue o mesmo formato', async () => {
  await assertFails(setDoc(doc(db, 'state/now'), feed({ extra: 1 })));
});
