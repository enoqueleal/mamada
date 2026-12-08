import { test } from 'node:test';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, writeBatch } from 'firebase/firestore';
import { useEnv, as, anon, seed, P, user, member, assertSucceeds, assertFails } from './helpers.mjs';

useEnv();
const { ana, pedro, rosa } = P;

test('cada um lê e grava só o próprio perfil', async () => {
  await assertSucceeds(getDoc(doc(as(pedro), 'users/pedro')));
  await assertFails(getDoc(doc(as(pedro), 'users/ana')));
  await assertFails(setDoc(doc(as(pedro), 'users/ana'), user(ana, 'helena')));
  await assertFails(getDoc(doc(anon(), 'users/ana')));
});

test('criar perfil sem diário', async () => {
  await assertSucceeds(setDoc(doc(as(P.liberada), 'users/liberada'), user(P.liberada)));
});

test('criar perfil apontando para um diário em que não é membro é negado', async () => {
  await assertFails(setDoc(doc(as(P.liberada), 'users/liberada'), user(P.liberada, 'helena')));
});

test('formato do perfil', async () => {
  const db = as(rosa);
  await assertSucceeds(updateDoc(doc(db, 'users/rosa'), { name: 'Rosa Maria' }));
  await assertFails(updateDoc(doc(db, 'users/rosa'), { name: '' }));
  await assertFails(updateDoc(doc(db, 'users/rosa'), { name: 'x'.repeat(41) }));
  await assertFails(updateDoc(doc(db, 'users/rosa'), { extra: 1 }));
  await assertFails(updateDoc(doc(db, 'users/rosa'), { createdAt: 2 }));
});

test('apontar para um diário só sendo membro ao fim da escrita', async () => {
  await assertFails(updateDoc(doc(as(rosa), 'users/rosa'), { familyId: 'helena' }));
});

test('membro não troca de diário enquanto o membro antigo existir', async () => {
  await assertFails(updateDoc(doc(as(pedro), 'users/pedro'), { familyId: null }));
  await assertFails(updateDoc(doc(as(pedro), 'users/pedro'), { familyId: 'lucas' }));
});

test('sair do diário: apaga o membro e zera o familyId numa só escrita', async () => {
  const db = as(pedro);
  const b = writeBatch(db);
  b.delete(doc(db, 'families/helena/members/pedro'));
  b.update(doc(db, 'users/pedro'), { familyId: null });
  await assertSucceeds(b.commit());
});

test('removido pela dona: zera o familyId depois', async () => {
  await seed({ 'users/rosa': user(rosa, 'helena') });   // membro já apagado
  await assertSucceeds(updateDoc(doc(as(rosa), 'users/rosa'), { familyId: null }));
});

test('apagar o perfil enquanto é membro é negado', async () => {
  await assertFails(deleteDoc(doc(as(pedro), 'users/pedro')));
  await assertSucceeds(deleteDoc(doc(as(rosa), 'users/rosa')));
});

test('quem já é membro não aponta para um segundo diário mesmo virando membro dele', async () => {
  await seed({ 'families/lucas/members/pedro': member(pedro) });   // cenário impossível, montado à força
  await assertFails(updateDoc(doc(as(pedro), 'users/pedro'), { familyId: 'lucas' }));
});
