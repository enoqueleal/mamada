import { test } from 'node:test';
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { useEnv, as, anon, seed, P, member, feed, assertSucceeds, assertFails } from './helpers.mjs';

useEnv();
const { ana, pedro, lucia, rosa } = P;

test('membro lê, grava e apaga mamadas e o cronômetro', async () => {
  const db = as(pedro);
  await assertSucceeds(getDocs(collection(db, 'families/helena/feeds')));
  await assertSucceeds(setDoc(doc(db, 'families/helena/feeds/n1'), feed('pedro', { by: 'Pedro' })));
  await assertSucceeds(updateDoc(doc(db, 'families/helena/feeds/n1'), { note: 'arrotou' }));
  await assertSucceeds(deleteDoc(doc(db, 'families/helena/feeds/n1')));
  await assertSucceeds(getDoc(doc(db, 'families/helena/state/now')));
  await assertSucceeds(updateDoc(doc(db, 'families/helena/state/now'), { side: 'D', switched: true }));
  await assertSucceeds(deleteDoc(doc(db, 'families/helena/state/now')));
  await assertSucceeds(setDoc(doc(db, 'families/helena/state/now'), feed('pedro', { end: null })));
});

test('pessoa de outro diário e sem login não acessam', async () => {
  for (const db of [as(lucia), as(rosa), anon()]) {
    await assertFails(getDocs(collection(db, 'families/helena/feeds')));
    await assertFails(getDoc(doc(db, 'families/helena/state/now')));
    await assertFails(setDoc(doc(db, 'families/helena/feeds/x'), feed('ana')));
    await assertFails(deleteDoc(doc(db, 'families/helena/feeds/f1')));
  }
});

test('encerrar o cronômetro de outra pessoa (byUid de quem iniciou)', async () => {
  const db = as(pedro);
  const b = writeBatch(db);
  b.set(doc(db, 'families/helena/feeds/t1765180800000'), feed('ana'));
  b.delete(doc(db, 'families/helena/state/now'));
  await assertSucceeds(b.commit());
});

test('dois aparelhos encerram a mesma mamada: o segundo é atualização, sem duplicar', async () => {
  await assertSucceeds(setDoc(doc(as(ana), 'families/helena/feeds/t1'), feed('ana')));
  await assertSucceeds(setDoc(doc(as(pedro), 'families/helena/feeds/t1'), feed('ana')));
});

test('registro atribuído a alguém de fora é negado', async () => {
  await assertFails(setDoc(doc(as(pedro), 'families/helena/feeds/n1'), feed('lucia')));
  await assertFails(setDoc(doc(as(pedro), 'families/helena/feeds/n2'), feed('ninguem')));
});

test('o autor não muda na edição', async () => {
  await assertFails(updateDoc(doc(as(pedro), 'families/helena/feeds/f1'), { byUid: 'pedro' }));
});

test('editar registro de quem saiu do diário', async () => {
  await seed({ 'families/helena/feeds/r1': feed('rosa', { by: 'Rosa' }) });   // Rosa já não é membro
  await assertSucceeds(updateDoc(doc(as(ana), 'families/helena/feeds/r1'), { start: 1765180000000 }));
});

test('formato da mamada', async () => {
  const db = as(ana);
  const p = id => doc(db, `families/helena/feeds/${id}`);
  const { byUid, ...semAutor } = feed('ana');
  const { last, ...semLast } = feed('ana');
  await assertFails(setDoc(p('a'), semAutor));
  await assertSucceeds(setDoc(p('b'), semLast));            // sem lado final (last)
  await assertFails(setDoc(p('c'), feed('ana', { extra: 1 })));
  await assertFails(setDoc(p('d'), feed('ana', { note: 'x'.repeat(301) })));
  await assertSucceeds(setDoc(p('e'), feed('ana', { note: 'x'.repeat(300) })));
  await assertFails(setDoc(p('f'), feed('ana', { by: 'x'.repeat(41) })));
  await assertFails(setDoc(p('g'), feed('ana', { side: 'X' })));
  await assertFails(setDoc(p('h'), feed('ana', { start: '2026-12-08' })));
  await assertFails(setDoc(p('i'), feed('ana', { last: 'A' })));
  await assertFails(setDoc(p('j'), feed('ana', { byUid: 1 })));
  await assertFails(setDoc(doc(db, 'families/helena/state/now'), feed('ana', { extra: 1 })));
});

test('arrotou e leite da mamadeira', async () => {
  const db = as(ana);
  const p = id => doc(db, `families/helena/feeds/${id}`);
  await assertSucceeds(setDoc(p('m1'), feed('ana', { side: 'M', end: null, ml: 90, milk: 'breast', burped: false })));
  await assertSucceeds(setDoc(p('m2'), feed('ana', { side: 'M', end: null, ml: 60, milk: 'formula', burped: true })));
  await assertSucceeds(setDoc(p('m3'), feed('ana', { side: 'M', end: null, ml: 60, milk: null })));   // mamadeira antiga, sem tipo
  await assertSucceeds(updateDoc(p('m1'), { burped: true }));                                           // responder depois de encerrar
  await assertFails(setDoc(p('x1'), feed('ana', { side: 'E', milk: 'formula' })));                       // leite em mamada no peito
  await assertFails(setDoc(p('x2'), feed('ana', { side: 'M', end: null, milk: 'misto' })));
  await assertFails(setDoc(p('x3'), feed('ana', { burped: 'sim' })));
  await assertFails(updateDoc(p('m1'), { side: 'E' }));                                                   // vira peito sem zerar o leite
  // Aparelho com a versão anterior: grava sem os campos novos.
  const { burped, milk, ...antigo } = feed('ana');
  await assertSucceeds(setDoc(p('v1'), antigo));
  await assertSucceeds(setDoc(doc(db, 'families/helena/state/now'), antigo));
  await assertSucceeds(setDoc(doc(db, 'families/helena/state/now'), feed('ana', { end: null })));
});

test('só existe o cronômetro state/now', async () => {
  await assertFails(setDoc(doc(as(ana), 'families/helena/state/outro'), feed('ana')));
});

test('registro gravado na mesma escrita que cria o membro', async () => {
  // Rosa vira dona de um diário novo e já grava uma mamada no mesmo lote (isMemberAfter).
  const db = as(rosa);
  const b = writeBatch(db);
  b.set(doc(db, 'families/novo'), { babyName: 'Bebê', babyBirthDate: '2026-11-01', babySex: null, ownerUid: 'rosa', createdAt: 1 });
  b.set(doc(db, 'families/novo/members/rosa'), member(rosa, 'owner'));
  b.update(doc(db, 'users/rosa'), { familyId: 'novo' });
  b.set(doc(db, 'families/novo/feeds/n1'), feed('rosa', { by: 'Rosa' }));
  await assertSucceeds(b.commit());
});
