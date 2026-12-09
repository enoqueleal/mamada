import { test } from 'node:test';
import { doc, writeBatch } from 'firebase/firestore';
import { BATCH_SIZE } from '../../web/js/util.js';
import { useEnv, as, seed, P, feed, assertSucceeds } from './helpers.mjs';

useEnv();
const { ana, pedro } = P;

test(`excluir o diário: lote cheio de ${BATCH_SIZE} exclusões`, async () => {
  const docs = {};
  for (let i = 0; i < BATCH_SIZE; i++) docs[`families/helena/feeds/d${i}`] = feed('pedro');
  await seed(docs);
  const db = as(ana);
  const b = writeBatch(db);
  for (let i = 0; i < BATCH_SIZE; i++) b.delete(doc(db, `families/helena/feeds/d${i}`));
  await assertSucceeds(b.commit());
});

test(`gravar: lote cheio de ${BATCH_SIZE} mamadas de vários membros`, async () => {
  const db = as(pedro);
  const b = writeBatch(db);
  for (let i = 0; i < BATCH_SIZE; i++) b.set(doc(db, `families/helena/feeds/m${i}`), feed(i % 2 ? 'ana' : 'pedro'));
  await assertSucceeds(b.commit());
});
