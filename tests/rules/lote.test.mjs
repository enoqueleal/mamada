import { test } from 'node:test';
import { doc, writeBatch } from 'firebase/firestore';
import { BATCH_SIZE } from '../../web/js/util.js';
import { useEnv, as, seed, P, feed, assertSucceeds } from './helpers.mjs';

useEnv();
const { ana, pedro } = P;

test(`importar: lote cheio de ${BATCH_SIZE} mamadas novas`, async () => {
  const db = as(ana);
  const b = writeBatch(db);
  for (let i = 0; i < BATCH_SIZE; i++) b.set(doc(db, `families/helena/feeds/imp${i}`), feed('ana', { start: 1765000000000 + i }));
  await assertSucceeds(b.commit());
});

test(`importar de novo: lote cheio de ${BATCH_SIZE} atualizações (mesmos ids)`, async () => {
  const db = as(ana);
  for (let round = 0; round < 2; round++) {
    const b = writeBatch(db);
    for (let i = 0; i < BATCH_SIZE; i++) b.set(doc(db, `families/helena/feeds/imp${i}`), feed('ana', { start: 1765000000000 + i }));
    await assertSucceeds(b.commit());
  }
});

test(`excluir o diário: lote cheio de ${BATCH_SIZE} exclusões`, async () => {
  const docs = {};
  for (let i = 0; i < BATCH_SIZE; i++) docs[`families/helena/feeds/d${i}`] = feed('pedro');
  await seed(docs);
  const db = as(ana);
  const b = writeBatch(db);
  for (let i = 0; i < BATCH_SIZE; i++) b.delete(doc(db, `families/helena/feeds/d${i}`));
  await assertSucceeds(b.commit());
});

test('lote com autores diferentes (mamadas de vários membros)', async () => {
  const db = as(pedro);
  const b = writeBatch(db);
  for (let i = 0; i < BATCH_SIZE; i++) b.set(doc(db, `families/helena/feeds/m${i}`), feed(i % 2 ? 'ana' : 'pedro'));
  await assertSucceeds(b.commit());
});
