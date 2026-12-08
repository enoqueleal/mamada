import { test } from 'node:test';
import { doc, getDoc, getDocs, collection, query, where, setDoc, updateDoc, deleteDoc, writeBatch, runTransaction } from 'firebase/firestore';
import { useEnv, as, anon, seed, P, DAY, user, member, invite, assertSucceeds, assertFails } from './helpers.mjs';

useEnv();
const { ana, pedro, lucia, rosa, bia } = P;

// Aceite como o app faz: lê o convite e grava membro, convite e usuário numa transação.
function accept(p, code, o = {}) {
  const db = as(p);
  return runTransaction(db, async t => {
    const inv = (await t.get(doc(db, `invites/${code}`))).data();
    const f = o.familyId ?? inv.familyId;
    t.set(doc(db, `families/${f}/members/${p.uid}`), o.member ?? member(p, 'member', code));
    if (o.consume !== false) t.update(doc(db, `invites/${code}`), { usedBy: p.uid, usedAt: Date.now() });
    if (o.user !== false) t.update(doc(db, `users/${p.uid}`), { familyId: f });
  });
}

test('a dona cria um convite', async () => {
  await assertSucceeds(setDoc(doc(as(ana), 'invites/c1'), invite('helena', ana)));
});

test('membro não cria convite', async () => {
  await assertFails(setDoc(doc(as(pedro), 'invites/c1'), invite('helena', pedro)));
});

test('convite para o diário de outra pessoa é negado', async () => {
  await assertFails(setDoc(doc(as(ana), 'invites/c1'), invite('lucas', ana)));
});

test('formato e validade do convite na criação', async () => {
  const db = as(ana);
  await assertFails(setDoc(doc(db, 'invites/a'), invite('helena', ana, { expiresAt: Date.now() + 8 * DAY })));
  await assertFails(setDoc(doc(db, 'invites/b'), invite('helena', ana, { expiresAt: Date.now() - 1000 })));
  await assertFails(setDoc(doc(db, 'invites/c'), invite('helena', ana, { usedBy: 'rosa' })));
  await assertFails(setDoc(doc(db, 'invites/d'), invite('helena', ana, { createdBy: 'pedro' })));
  await assertFails(setDoc(doc(db, 'invites/e'), invite('helena', ana, { extra: 1 })));
  await assertFails(setDoc(doc(db, 'invites/f'), invite('helena', ana, { babyName: '' })));
});

test('quem tem o código lê o convite; sem login não', async () => {
  await seed({ 'invites/c1': invite('helena', ana) });
  await assertSucceeds(getDoc(doc(as(rosa), 'invites/c1')));
  await assertFails(getDoc(doc(anon(), 'invites/c1')));
});

test('listar convites: só os próprios', async () => {
  await seed({ 'invites/c1': invite('helena', ana) });
  await assertSucceeds(getDocs(query(collection(as(ana), 'invites'), where('createdBy', '==', 'ana'))));
  await assertFails(getDocs(query(collection(as(pedro), 'invites'), where('familyId', '==', 'helena'))));
  await assertFails(getDocs(collection(as(rosa), 'invites')));
});

test('aceitar um convite válido', async () => {
  await seed({ 'invites/c1': invite('helena', ana) });
  await assertSucceeds(accept(rosa, 'c1'));
  await assertSucceeds(getDoc(doc(as(rosa), 'families/helena')));
});

test('convite usado não serve de novo', async () => {
  await seed({ 'invites/c1': invite('helena', ana) });
  await assertSucceeds(accept(rosa, 'c1'));
  await assertFails(accept(bia, 'c1'));
});

test('convite expirado é negado', async () => {
  await seed({ 'invites/c1': invite('helena', ana, { expiresAt: Date.now() - 1000 }) });
  await assertFails(accept(rosa, 'c1'));
});

test('virar membro com convite de outro diário é negado', async () => {
  await seed({ 'invites/c1': invite('lucas', lucia) });
  await assertFails(accept(rosa, 'c1', { familyId: 'helena' }));
});

test('virar membro sem consumir o convite é negado', async () => {
  await seed({ 'invites/c1': invite('helena', ana) });
  await assertFails(accept(rosa, 'c1', { consume: false }));
});

test('aceitar sem apontar o próprio usuário é negado', async () => {
  await seed({ 'invites/c1': invite('helena', ana) });
  await assertFails(accept(rosa, 'c1', { user: false }));
});

test('aceitar com papel de dona é negado', async () => {
  await seed({ 'invites/c1': invite('helena', ana) });
  await assertFails(accept(rosa, 'c1', { member: member(rosa, 'owner', 'c1') }));
});

test('marcar o convite sem virar membro é negado', async () => {
  await seed({ 'invites/c1': invite('helena', ana) });
  await assertFails(updateDoc(doc(as(rosa), 'invites/c1'), { usedBy: 'rosa', usedAt: Date.now() }));
});

test('consumir o convite em nome de outra pessoa é negado', async () => {
  await seed({ 'invites/c1': invite('helena', ana) });
  const db = as(rosa);
  await assertFails(runTransaction(db, async t => {
    t.set(doc(db, 'families/helena/members/rosa'), member(rosa, 'member', 'c1'));
    t.update(doc(db, 'invites/c1'), { usedBy: 'bia', usedAt: Date.now() });
    t.update(doc(db, 'users/rosa'), { familyId: 'helena' });
  }));
});

test('quem já participa de um diário não aceita convite de outro', async () => {
  await seed({ 'invites/c1': invite('lucas', lucia) });
  await assertFails(accept(pedro, 'c1'));
  await assertFails(accept(ana, 'c1'));
});

test('quem saiu do diário pode aceitar convite de outro', async () => {
  await seed({ 'invites/c1': invite('lucas', lucia), 'users/pedro': user(pedro) });
  const db = as(pedro);
  await assertSucceeds(deleteDoc(doc(db, 'families/helena/members/pedro')));
  await assertSucceeds(accept(pedro, 'c1'));
});

test('cancelar convite: só quem criou', async () => {
  await seed({ 'invites/c1': invite('helena', ana) });
  await assertFails(deleteDoc(doc(as(pedro), 'invites/c1')));
  await assertSucceeds(deleteDoc(doc(as(ana), 'invites/c1')));
});

test('limpeza de convites vencidos pela dona', async () => {
  await seed({ 'invites/v1': invite('helena', ana, { expiresAt: Date.now() - 2 * DAY }) });
  const db = as(ana);
  const vencidos = await getDocs(query(collection(db, 'invites'), where('createdBy', '==', 'ana')));
  const b = writeBatch(db);
  vencidos.docs.forEach(d => b.delete(d.ref));
  await assertSucceeds(b.commit());
});
