import { test } from 'node:test';
import { doc, getDoc, getDocs, collection, setDoc, updateDoc, deleteDoc, collectionGroup } from 'firebase/firestore';
import { useEnv, as, P, feed, invite, assertSucceeds, assertFails } from './helpers.mjs';

useEnv();
const { ana, pedro, lucia } = P;

// Nenhuma operação de quem é do diário de Helena alcança o diário de Lucas, e vice-versa.
const cases = [
  ['ler o diário', db => getDoc(doc(db, 'families/lucas'))],
  ['editar o diário', db => updateDoc(doc(db, 'families/lucas'), { babyName: 'X' })],
  ['excluir o diário', db => deleteDoc(doc(db, 'families/lucas'))],
  ['listar membros', db => getDocs(collection(db, 'families/lucas/members'))],
  ['remover a dona', db => deleteDoc(doc(db, 'families/lucas/members/lucia'))],
  ['listar mamadas', db => getDocs(collection(db, 'families/lucas/feeds'))],
  ['ler mamada', db => getDoc(doc(db, 'families/lucas/feeds/g1'))],
  ['gravar mamada', db => setDoc(doc(db, 'families/lucas/feeds/x'), feed('lucia'))],
  ['editar mamada', db => updateDoc(doc(db, 'families/lucas/feeds/g1'), { note: 'x' })],
  ['apagar mamada', db => deleteDoc(doc(db, 'families/lucas/feeds/g1'))],
  ['iniciar cronômetro', db => setDoc(doc(db, 'families/lucas/state/now'), feed('lucia'))],
  ['criar convite', db => setDoc(doc(db, 'invites/x'), invite('lucas', ana))],
];

for (const [name, op] of cases) {
  test(`de outro diário: ${name}`, async () => {
    await assertFails(op(as(ana)));
    await assertFails(op(as(pedro)));
  });
}

test('consulta em todos os diários (collection group) é negada', async () => {
  await assertFails(getDocs(collectionGroup(as(ana), 'feeds')));
  await assertFails(getDocs(collectionGroup(as(lucia), 'members')));
});

test('a dona de Lucas segue com acesso ao próprio diário', async () => {
  await assertSucceeds(getDocs(collection(as(lucia), 'families/lucas/feeds')));
});
