// Gera as regras usadas nos testes a partir de firestore.rules.template (cópia direta, como faz o deploy.sh).
import { readFileSync, writeFileSync } from 'node:fs';

export const RULES_FILE = new URL('../tests/rules/firestore.test.rules', import.meta.url);

writeFileSync(RULES_FILE, readFileSync(new URL('../firestore.rules.template', import.meta.url), 'utf8'));
