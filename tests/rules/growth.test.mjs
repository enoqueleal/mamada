import { test } from 'node:test';
import { doc, getDocs, collection, setDoc, updateDoc, deleteDoc } from 'firebase/firestore';
import { useEnv, as, anon, seed, P, growth, assertSucceeds, assertFails } from './helpers.mjs';

useEnv();
const { ana, pedro, lucia, rosa } = P;
const g = (db, id = 'g1') => doc(db, 'families/helena/growth/' + id);

test('membro lê, registra, edita e apaga medidas', async () => {
  const db = as(pedro);
  await assertSucceeds(setDoc(g(db), growth('pedro', { by: 'Pedro' })));
  await assertSucceeds(getDocs(collection(db, 'families/helena/growth')));
  await assertSucceeds(updateDoc(g(db), { weightG: 4850 }));
  await assertSucceeds(deleteDoc(g(db)));
});

test('só uma medida, com as outras nulas', async () => {
  const db = as(ana);
  await assertSucceeds(setDoc(g(db, 'p'), growth('ana', { lengthCm: null, headCm: null })));
  await assertSucceeds(setDoc(g(db, 'c'), growth('ana', { weightG: null, lengthCm: null, headCm: 38.5 })));
});

test('formato inválido é negado', async () => {
  const db = as(ana);
  for (const o of [
    { weightG: null, lengthCm: null, headCm: null },   // nenhuma medida
    { weightG: 4820000 }, { weightG: 499 }, { weightG: 4.88 },
    { lengthCm: 130 }, { lengthCm: 24 }, { headCm: 61 }, { headCm: '38' },
    { date: '05/12/2026' }, { note: 'x'.repeat(301) }, { extra: 1 },
  ]) await assertFails(setDoc(g(db), growth('ana', o)));
});

test('autor: membro na criação; mantido na edição de quem saiu', async () => {
  await assertFails(setDoc(g(as(ana), 'x'), growth('lucia')));
  await seed({ 'families/helena/growth/r1': growth('rosa', { by: 'Rosa' }) });   // Rosa registrou e saiu
  await assertSucceeds(updateDoc(g(as(ana), 'r1'), { weightG: 4900 }));
  await assertFails(updateDoc(g(as(ana), 'r1'), { byUid: 'ana' }));
});

test('pessoa de outro diário e sem login não acessam', async () => {
  await seed({ 'families/helena/growth/g1': growth('ana') });
  for (const db of [as(lucia), as(rosa), anon()]) {
    await assertFails(getDocs(collection(db, 'families/helena/growth')));
    await assertFails(setDoc(g(db, 'y'), growth('ana')));
    await assertFails(deleteDoc(g(db)));
  }
});
