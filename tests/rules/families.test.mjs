import { test } from 'node:test';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch, runTransaction } from 'firebase/firestore';
import { useEnv, as, anon, P, user, family, member, assertSucceeds, assertFails } from './helpers.mjs';

useEnv();
const { ana, pedro, lucia, rosa } = P;

// Criação do diário como o app faz: diário, membro dona e users/{uid} numa transação.
function createDiary(p, id, o = {}) {
  const db = as(p);
  return runTransaction(db, async t => {
    t.set(doc(db, `families/${id}`), family(p, o.family));
    t.set(doc(db, `families/${id}/members/${p.uid}`), o.member ?? member(p, 'owner'));
    if (o.user !== false) t.set(doc(db, `users/${p.uid}`), user(p, id));
  });
}

test('criar o diário', async () => {
  await assertSucceeds(createDiary(rosa, 'novo'));
});

test('criar o diário sem apontar o próprio usuário é negado', async () => {
  await assertFails(createDiary(rosa, 'novo', { user: false }));
});

test('criar o diário sem o membro dona é negado', async () => {
  const db = as(rosa);
  const b = writeBatch(db);
  b.set(doc(db, 'families/novo'), family(rosa));
  b.set(doc(db, 'users/rosa'), user(rosa, 'novo'));
  await assertFails(b.commit());
});

test('criar diário em nome de outra pessoa é negado', async () => {
  await assertFails(createDiary(rosa, 'novo', { family: { ownerUid: 'ana' } }));
});

test('um diário por conta: segundo diário mudando o familyId', async () => {
  await assertFails(createDiary(pedro, 'segundo'));
  await assertFails(createDiary(ana, 'segundo'));
});

test('um diário por conta: segundo diário sem mexer no usuário', async () => {
  await assertFails(createDiary(ana, 'segundo', { user: false }));
});

test('formato do diário', async () => {
  await assertFails(createDiary(rosa, 'a', { family: { extra: 1 } }));
  await assertFails(createDiary(rosa, 'b', { family: { babyName: '' } }));
  await assertFails(createDiary(rosa, 'c', { family: { babyName: 'x'.repeat(41) } }));
  await assertFails(createDiary(rosa, 'd', { family: { babyBirthDate: '01/10/2026' } }));
  await assertFails(createDiary(rosa, 'e', { family: { babySex: 'X' } }));
  await assertFails(createDiary(rosa, 'f', { family: { createdAt: '2026' } }));
  await assertSucceeds(createDiary(rosa, 'g', { family: { babySex: null } }));
});

test('ler o diário: só quem é membro', async () => {
  await assertSucceeds(getDoc(doc(as(ana), 'families/helena')));
  await assertSucceeds(getDoc(doc(as(pedro), 'families/helena')));
  await assertFails(getDoc(doc(as(lucia), 'families/helena')));
  await assertFails(getDoc(doc(as(rosa), 'families/helena')));
  await assertFails(getDoc(doc(anon(), 'families/helena')));
});

test('editar os dados do bebê: só a dona, sem mudar dona nem criação', async () => {
  await assertSucceeds(updateDoc(doc(as(ana), 'families/helena'), { babyName: 'Helena Maria' }));
  await assertFails(updateDoc(doc(as(pedro), 'families/helena'), { babyName: 'Outra' }));
  await assertFails(updateDoc(doc(as(ana), 'families/helena'), { ownerUid: 'pedro' }));
  await assertFails(updateDoc(doc(as(ana), 'families/helena'), { createdAt: 2 }));
  await assertFails(updateDoc(doc(as(ana), 'families/helena'), { babyBirthDate: 'ontem' }));
});

test('excluir o diário: só a dona; última escrita com diário, membro dela e usuário', async () => {
  await assertFails(deleteDoc(doc(as(pedro), 'families/helena')));
  const db = as(ana);
  // os outros membros e os registros saem antes
  await assertSucceeds(deleteDoc(doc(db, 'families/helena/members/pedro')));
  await assertSucceeds(deleteDoc(doc(db, 'families/helena/feeds/f1')));
  await assertSucceeds(deleteDoc(doc(db, 'families/helena/state/now')));
  const b = writeBatch(db);
  b.delete(doc(db, 'families/helena'));
  b.delete(doc(db, 'families/helena/members/ana'));
  b.update(doc(db, 'users/ana'), { familyId: null });
  await assertSucceeds(b.commit());
  // depois de excluir, a dona pode criar um diário novo
  await assertSucceeds(createDiary(ana, 'novo'));
});
