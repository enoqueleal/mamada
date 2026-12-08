// Ambiente de teste das regras: conecta ao emulador do Firestore (subido por `npm run test:rules`).
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';

export { assertSucceeds, assertFails } from '@firebase/rules-unit-testing';

export async function setup() {
  return initializeTestEnvironment({
    projectId: 'demo-mamadas',
    firestore: { rules: readFileSync(new URL('./firestore.test.rules', import.meta.url), 'utf8') },
  });
}

// Contexto de uma conta Google: e-mail verificado, a menos que se diga o contrário.
export const as = (env, email, { verified = true, uid = email } = {}) =>
  env.authenticatedContext(uid, { email, email_verified: verified }).firestore();

// Mamada válida no formato do app (feedData em web/js/util.js).
export const feed = (o = {}) => ({
  start: 1765180800000, end: 1765181700000, side: 'E', ml: null, note: '', by: 'Ana', switched: false, last: null, ...o,
});
