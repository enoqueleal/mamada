// Configuração dos emuladores (npm run dev): alvos de Hosting do projeto de demonstração e a landing sem Google Analytics.
import { existsSync, writeFileSync } from 'node:fs';

const P = 'demo-mamadas';
writeFileSync(new URL('../.firebaserc', import.meta.url), JSON.stringify({
  projects: { default: P },
  targets: { [P]: { hosting: { app: [P], landing: [P + '-landing'] } } },
}, null, 2) + '\n');
// Mantém um config.js já existente (ex.: um ID de teste do GA); sem ele, a landing não carrega nada do Google.
const cfg = new URL('../landing/config.js', import.meta.url);
if (!existsSync(cfg)) writeFileSync(cfg, 'window.BE_GA_ID="";\n');
