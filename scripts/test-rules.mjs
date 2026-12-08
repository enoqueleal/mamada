// Gera as regras usadas nos testes a partir de firestore.rules.template,
// com e-mails fictícios no lugar de __ALLOWED_EMAILS__ (o deploy.sh faz o mesmo com os e-mails reais).
import { readFileSync, writeFileSync } from 'node:fs';

export const TEST_EMAILS = ['liberada@exemplo.com', 'liberado@exemplo.com'];
export const RULES_FILE = new URL('../tests/rules/firestore.test.rules', import.meta.url);

const template = readFileSync(new URL('../firestore.rules.template', import.meta.url), 'utf8');
if (!template.includes('__ALLOWED_EMAILS__')) throw new Error('firestore.rules.template sem __ALLOWED_EMAILS__');
writeFileSync(RULES_FILE, template.replace('__ALLOWED_EMAILS__', TEST_EMAILS.map(e => `'${e}'`).join(', ')));
