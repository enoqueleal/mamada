import { test } from 'node:test';
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { useEnv, as, P, user, member, assertSucceeds, assertFails } from './helpers.mjs';

useEnv();
const { ana, pedro, lucia, rosa } = P;

test('membros leem a lista de pessoas; quem é de fora não', async () => {
  await assertSucceeds(getDocs(collection(as(pedro), 'families/helena/members')));
  await assertFails(getDocs(collection(as(lucia), 'families/helena/members')));
  await assertFails(getDoc(doc(as(rosa), 'families/helena/members/ana')));
});

test('virar membro sem convite é negado', async () => {
  const db = as(rosa);
  const b = writeBatch(db);
  b.set(doc(db, 'families/helena/members/rosa'), member(rosa));
  b.update(doc(db, 'users/rosa'), { familyId: 'helena' });
  await assertFails(b.commit());
});

test('virar dona de um diário existente é negado', async () => {
  const db = as(rosa);
  const b = writeBatch(db);
  b.set(doc(db, 'families/helena/members/rosa'), member(rosa, 'owner'));
  b.update(doc(db, 'users/rosa'), { familyId: 'helena' });
  await assertFails(b.commit());
});

test('criar o membro de outra pessoa é negado', async () => {
  await assertFails(setDoc(doc(as(ana), 'families/helena/members/rosa'), member(rosa)));
});

test('e-mail diferente do login é negado', async () => {
  const db = as(rosa);
  const b = writeBatch(db);
  b.set(doc(db, 'families/novo'), { babyName: 'Bebê', babyBirthDate: '2026-11-01', babySex: null, ownerUid: 'rosa', createdAt: 1 });
  b.set(doc(db, 'families/novo/members/rosa'), { ...member(rosa, 'owner'), email: 'outra@exemplo.com' });
  b.set(doc(db, 'users/rosa'), user(rosa, 'novo'));
  await assertFails(b.commit());
});

test('cada um muda só o próprio nome', async () => {
  await assertSucceeds(updateDoc(doc(as(pedro), 'families/helena/members/pedro'), { name: 'Papai' }));
  await assertFails(updateDoc(doc(as(pedro), 'families/helena/members/pedro'), { role: 'owner' }));
  await assertFails(updateDoc(doc(as(pedro), 'families/helena/members/pedro'), { name: '' }));
  await assertFails(updateDoc(doc(as(pedro), 'families/helena/members/ana'), { name: 'Outra' }));
  await assertFails(updateDoc(doc(as(ana), 'families/helena/members/pedro'), { name: 'Outro' }));
});

test('trocar o nome: usuário e membro numa só escrita', async () => {
  const db = as(pedro);
  const b = writeBatch(db);
  b.update(doc(db, 'users/pedro'), { name: 'Papai' });
  b.update(doc(db, 'families/helena/members/pedro'), { name: 'Papai' });
  await assertSucceeds(b.commit());
});

test('a dona remove um membro', async () => {
  await assertSucceeds(deleteDoc(doc(as(ana), 'families/helena/members/pedro')));
});

test('membro não remove outro membro', async () => {
  await assertFails(deleteDoc(doc(as(pedro), 'families/helena/members/ana')));
});

test('quem é de fora não remove ninguém', async () => {
  await assertFails(deleteDoc(doc(as(lucia), 'families/helena/members/pedro')));
});

test('membro sai do diário', async () => {
  await assertSucceeds(deleteDoc(doc(as(pedro), 'families/helena/members/pedro')));
});

test('a dona não sai sem excluir o diário', async () => {
  await assertFails(deleteDoc(doc(as(ana), 'families/helena/members/ana')));
});

test('removido perde o acesso na hora', async () => {
  await assertSucceeds(deleteDoc(doc(as(ana), 'families/helena/members/pedro')));
  await assertFails(getDoc(doc(as(pedro), 'families/helena')));
  await assertFails(getDocs(collection(as(pedro), 'families/helena/feeds')));
});
