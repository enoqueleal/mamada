# Guia técnico

Instruções para colocar o Baby Evolution no ar e mantê-lo. Para saber o que o app faz, veja o [README](../README.md).

## Como funciona

O app é um PWA sem servidor próprio. Ele usa só serviços do Firebase, e o plano gratuito (Spark) é suficiente.

| Serviço | Papel |
|---|---|
| **Firebase Hosting** | Hospeda o app com HTTPS, em `https://ID-DO-PROJETO.web.app` ou num domínio próprio (seção 4). |
| **Cloud Firestore** | Guarda os dados e sincroniza em tempo real entre os aparelhos. Funciona offline e envia o que ficou pendente quando a internet volta. |
| **Firebase Authentication** | Login com Google. Qualquer conta entra; as regras de segurança do Firestore só deixam cada pessoa ler e gravar o diário de que participa. |
| **Google Analytics** | Estatísticas de uso do app, lidas da configuração do Firebase, e da landing page (seção 5), com consentimento. |

## 1. Configuração única no console (cerca de 10 minutos)

1. Acesse <https://console.firebase.google.com> e clique em **Adicionar projeto**. Anote o **ID do projeto**.
2. **Firestore:** no menu **Build**, abra **Firestore Database** e clique em **Criar banco de dados**.
   - Local: **southamerica-east1 (São Paulo)**. Esse local não pode ser mudado depois.
   - Modo: **produção**. As regras certas são publicadas pelo deploy.
3. **Login com Google:** no menu **Build**, abra **Authentication** e clique em **Começar**. Na aba **Método de login**, ative **Google** e escolha o e-mail de suporte.
4. **App da Web:** em **Configurações do projeto** (⚙︎), na seção **Seus apps**, clique no ícone **Web (`</>`)** e registre um app com qualquer nome. Não precisa copiar a configuração: o app lê sozinho de `/__/firebase/init.json`.
5. **Endereço de retorno do login.** Este passo é necessário para o login funcionar no iPhone.
   - Abra o [Google Cloud Console → APIs e serviços → Credenciais](https://console.cloud.google.com/apis/credentials) no mesmo projeto.
   - Abra o cliente OAuth **"Web client (auto created by Google Service)"**.
   - Em **URIs de redirecionamento autorizados**, adicione `https://ID-DO-PROJETO.web.app/__/auth/handler` e salve.

   O app faz o login pelo próprio domínio `web.app`, e assim o Safari não bloqueia o login por considerar o domínio de outro site.

## 2. Deploy pelo computador

Precisa do [Node.js](https://nodejs.org). O script usa o Firebase CLI instalado ou, se não houver, roda via `npx`.

```bash
cp config.example.env config.env
# edite config.env:
#   FIREBASE_PROJECT=id-do-projeto

npx firebase-tools login      # só na primeira vez
./deploy.sh
```

O script copia `firestore.rules.template` para `firestore.rules` e publica o app e as regras juntos. O `config.env` e o `firestore.rules` gerado ficam fora do git.

**Versão nova do app.** Quando uma mudança altera o app (`web/`), aumente a `VERSION` de `web/sw.js` (`mamadas-v2-19` → `mamadas-v2-20`) e acrescente a nota da versão no topo de `web/js/releases.js`: a data e frases curtas, do ponto de vista de quem usa ("Agora dá para…"), em `items.pt` e `items.en`. Depois de atualizar, cada aparelho mostra uma vez a folha "Novidades" com essa nota. Para ajustes pequenos, use `minor: true`: a nota entra no histórico (☰ → Novidades), mas a folha não abre sozinha. O `npm test` falha se a `VERSION` não tiver nota nos dois idiomas.

**Português e inglês.** Os textos da interface ficam em `web/js/lang/pt.js` e `web/js/lang/en.js`, com as mesmas chaves; no código, `t('chave', {valor})` (de `web/js/i18n.js`) e, no `index.html`, os atributos `data-i18n`, `data-i18n-html` e `data-i18n-attr`. Texto novo vai para os dois arquivos; o `npm test` falha se faltar uma chave ou um marcador `{…}` num deles. O idioma é escolhido na abertura (`web/js/boot.js`): a escolha em Ajustes, senão quem já usava o app fica em português, senão o `?lang=` da landing, senão o idioma do aparelho. A privacidade existe em `privacidade.html` e `privacy.html`.

**Unidades.** O Firestore guarda sempre ml, g e cm. As onças, libras e polegadas existem só na tela (`web/js/units.js`): a conversão acontece ao mostrar e ao salvar, e o valor não alterado num formulário de edição continua o guardado.

## 3. Deploy automático pelo GitHub Actions (opcional)

Com isso configurado, cada push na branch `main` publica o app e as regras. O workflow fica em `.github/workflows/deploy.yml`.

A autenticação não usa chave (Workload Identity Federation): o GitHub troca um token de curta duração por acesso ao Google, e nenhuma credencial fica guardada no repositório. Só este repositório, e só a partir da `main`, consegue publicar.

1. Faça a configuração única do console (passos 1.1 a 1.5).
2. No [Cloud Shell](https://shell.cloud.google.com), que já tem o `gcloud`, clone o repositório e rode:
   ```bash
   ./scripts/setup-github-deploy.sh ID-DO-PROJETO usuario-github/nome-do-repo
   ```
   O script ativa as APIs, cria a conta de serviço `github-deploy` só com as permissões necessárias para publicar, cria o provedor de identidade do GitHub e mostra os valores do próximo passo.
3. No GitHub, em **Settings → Secrets and variables → Actions**, cadastre:

   | Tipo | Nome | Valor |
   |---|---|---|
   | Variable | `FIREBASE_PROJECT` | ID do projeto |
   | Variable | `WIF_PROVIDER` | mostrado pelo script (`projects/…/providers/github`) |
   | Variable | `WIF_SERVICE_ACCOUNT` | `github-deploy@ID-DO-PROJETO.iam.gserviceaccount.com` |
   | Variable (opcional) | `APP_DOMAIN` | domínio próprio do app, ex.: `web.babyevolution.app` (seção 4) |
   | Variable (opcional) | `LANDING_SITE` | ID do site da landing page no Firebase Hosting, ex.: `babyevolution` (seção 5) |
   | Variable (opcional) | `LANDING_GA_ID` | ID do Google Analytics da landing, ex.: `G-ABC123XYZ` (seção 5) |
   | Variable (opcional) | `LANDING_DOMAIN` | domínio da landing, ex.: `babyevolution.app`; é o link de "Indicar a outra família" no app (seção 5) |

4. Faça um push na `main`, ou abra **Actions → Deploy → Run workflow**.

No GitHub o `config.env` não é usado. Quem configurou o deploy antes de 2026-12 pode apagar o secret `ALLOWED_EMAILS`, que não é mais lido.

## 4. Domínio próprio (opcional)

O app pode responder num domínio próprio, como `web.babyevolution.app`, em vez do `ID-DO-PROJETO.web.app`. Com `APP_DOMAIN` definido, quem abre o endereço `…web.app` (inclusive pelo ícone instalado ou por um convite antigo) é levado ao domínio, com o mesmo caminho e o convite, e vê "O Baby Evolution mudou de endereço. Entre de novo com o Google para continuar.". Antes de sair, o app espera os registros feitos sem internet serem enviados; sem internet, ele fica no endereço antigo e tenta de novo na próxima abertura. Os convites passam a sair com o domínio.

Siga a ordem: o domínio precisa estar funcionando **antes** de definir `APP_DOMAIN`, senão as pessoas seriam levadas a um endereço quebrado.

1. **DNS (exemplo com o Cloudflare).** Em **DNS → Records** do domínio, apague registros A, AAAA ou CNAME que já existam para o subdomínio (e para a raiz, se for redirecioná-la). Se houver registros CAA, eles precisam permitir `letsencrypt.org` e `pki.goog`.
2. **Firebase → Hosting → Adicionar domínio personalizado:** informe o subdomínio (ex.: `web.babyevolution.app`) e crie no DNS os registros que o Firebase mostrar: para um subdomínio, em geral um CNAME apontando para `<projeto>.web.app`; para a raiz, um A e um TXT (`hosting-site=<projeto>`). **No Cloudflare, deixe esses registros em "DNS only" (nuvem cinza)**: com o proxy (nuvem laranja), o Firebase não emite o certificado e o domínio fica em "Pendente". Espere o status "Conectado" (até 24 h).
3. **Raiz (opcional):** adicione também o domínio raiz (ex.: `babyevolution.app`) com a opção de redirecionar para o subdomínio, com os mesmos cuidados no DNS.
4. **Login:** em **Authentication → Configurações → Domínios autorizados**, adicione o subdomínio. No [Google Cloud → Credenciais](https://console.cloud.google.com/apis/credentials), no cliente **"Web client (auto created by Google Service)"**, adicione a origem `https://SUBDOMINIO` e a URI `https://SUBDOMINIO/__/auth/handler`.
5. **Teste** o subdomínio direto, no computador e nos celulares: abrir, entrar com o Google, registrar.
6. **Ligue a mudança:** defina `APP_DOMAIN` (no `config.env` ou na variável do GitHub) e publique. Para desligar, esvazie `APP_DOMAIN` e publique de novo.

O deploy grava o domínio em `web/site.json` (gerado, fora do repositório), que o app lê ao abrir.

## 5. Landing page (opcional)

A pasta `landing/` é a página de apresentação do Baby Evolution, em `babyevolution.app`: português em `/` e inglês em `/en/`. Ela é estática, sem build, e fica num **segundo site** do Firebase Hosting, no mesmo projeto. A landing é específica do Baby Evolution (o endereço `https://web.babyevolution.app` está escrito nela). Sem `LANDING_SITE`, o deploy publica só o app, e a pasta é ignorada.

1. **Site:** Firebase → **Hosting → Adicionar outro site**, com o ID `babyevolution` (se estiver ocupado, `babyevolution-app`). Defina `LANDING_SITE` com esse ID e publique. A landing aparece em `https://ID-DO-SITE.web.app`; confira lá antes de mexer no domínio.
2. **Google Analytics (opcional):** na propriedade do GA que o app já usa, crie um **fluxo de dados da Web** para `babyevolution.app` e defina `LANDING_GA_ID` com o ID dele (`G-…`). Sem ele, a landing não carrega nada do Google nem mostra a faixa de cookies. Com ele, o GA usa o Consent Mode v2: mede sem cookies até a pessoa tocar em "Aceitar" e registra os eventos `open_app`, `language_switch` e `faq_open`.

   **App e landing separados no GA.** Os dois ficam na mesma propriedade, cada um no seu fluxo, e os relatórios padrão somam os fluxos (a página principal dos dois é `/`). Para separar:
   - **Grupo de conteúdo:** o app envia tudo com `content_group=app` e a landing com `content_group=landing`. Em "Páginas e telas", troque a dimensão para **Grupo de conteúdo**, ou use **Adicionar comparação → Grupo de conteúdo**. Os eventos próprios levam o grupo desde a versão `mamadas-v2-22`, como parâmetro de cada evento. As tags do Google dos dois fluxos são contêineres do Tag Manager, que ignoram o `config` da página e mandam o `page_view` sozinhos: o grupo do `page_view` se define em cada contêiner (tag do Google → parâmetro de configuração `content_group`). Não mande `page_view` pelo código, porque ele seria contado em dobro.
   - **Nome do fluxo** (`App` e `Landing page`) ou **Nome do host** (`web.babyevolution.app` e `babyevolution.app`): servem também para os dados antigos.
   - **Dimensões personalizadas:** em Administrador → Definições personalizadas, registre as de evento `source`, `score`, `placement`, `to` e `question`, e as de usuário `app_language` e `units`. Sem o registro, os parâmetros chegam, mas não aparecem nos relatórios.
3. **Domínio raiz:** no site do app, remova `babyevolution.app` (que redirecionava para `web.`). No site da landing, adicione `babyevolution.app` **sem** redirecionamento e ajuste no Cloudflare o TXT `hosting-site=` para o ID novo (e o A, se mudar), em "DNS only". A raiz fica fora do ar até o certificado sair (minutos, às vezes horas); o app em `web.` não é afetado.
4. **`www` (opcional):** adicione `www.babyevolution.app` ao site da landing, redirecionando para `babyevolution.app`.
5. **Contato:** crie a caixa `contato@babyevolution.app` num serviço de e-mail (o Baby Evolution usa o Resend; o Email Routing do Cloudflare também serve) e adicione no Cloudflare os registros MX, SPF e DKIM que o serviço mostrar.
6. **Google:** no Branding do OAuth, a página inicial passa a ser `https://babyevolution.app`; no Search Console, envie `https://babyevolution.app/sitemap.xml`.
7. **Link de indicação:** defina `LANDING_DOMAIN=babyevolution.app`. O deploy grava `"landing":"https://babyevolution.app"` em `web/site.json`, e o botão "Indicar a outra família" do app passa a compartilhar a landing. Sem a variável, ele compartilha o endereço do app.

**Imagens da landing.** As telas do app em `landing/img/` (claro e escuro), as prévias de compartilhamento (`og-pt.png`, `og-en.png`) e o QR code saem de um script, com uma família fictícia nos emuladores. Rode de novo quando o visual do app mudar:

```bash
npm run dev               # num terminal
npm run landing:screens   # em outro; apaga os dados dos emuladores e recria as imagens (precisa do Google Chrome)
```

As imagens geradas vão para o repositório, porque o deploy não roda emuladores.

**Segurança.** O alvo `landing` do `firebase.json` envia uma `Content-Security-Policy` que só permite o próprio site e o Google Analytics. Por isso a landing não tem script nem estilo em linha: tudo fica em `landing.js` e `landing.css`.

## Quem tem acesso

- **Qualquer conta Google** entra no app e cria o diário do seu bebê (um diário por conta).
- **Convites:** quem criou o diário convida pelo app (**☰ → Pessoas do diário → Convidar pessoa**). O link vale por 7 dias e só pode ser usado uma vez. Ela também remove pessoas pela mesma tela.
- **Versão anterior:** as coleções `feeds` e `state/now` na raiz, da primeira versão, já foram importadas e ficaram sem acesso para todos. Para apagá-las de vez, use o console do Firebase (Firestore → coleção `feeds` → Excluir coleção, e o documento `state/now`).
- As regras ficam em `firestore.rules.template` e são a única barreira de segurança, já que não há servidor. Os testes em `tests/rules/` cobrem cada caso.

## Como os dados ficam guardados

```
users/{uid}                        → { name, familyId|null, createdAt }
families/{familyId}                → { babyName, babyBirthDate: AAAA-MM-DD, babySex: F|M|null, ownerUid, createdAt }
families/{familyId}/members/{uid}  → { name, email, role: owner|member, joinedAt, inviteId|null }
families/{familyId}/feeds/{id}     → { start, end, side: E|D|A|M, ml, note, by, byUid, switched, last: E|D|null, burped: true|false|null, milk: breast|formula|null }
families/{familyId}/state/now      → cronômetro em andamento (some quando a mamada é encerrada)
families/{familyId}/growth/{id}    → { date: AAAA-MM-DD, weightG|null, lengthCm|null, headCm|null, note, by, byUid, createdAt } (pelo menos uma medida)
invites/{código}                   → { familyId, babyName, createdBy, createdByName, createdAt, expiresAt, usedBy|null, usedAt|null }
feedback/{id}                      → { uid, source: survey|menu, score: 1-5|null, category: praise|problem|idea|other|null, message, email|null, appVersion, installed, createdAt }
feeds/{id}, state/now              → versão anterior: sem acesso (pode ser apagada pelo console)
```

- Horários (`start`, `createdAt`, `expiresAt`…) são números em milissegundos.
- `by` é o nome de quem registrou, gravado no registro; `byUid`, o uid dessa pessoa.
- `side`: `E` esquerdo, `D` direito, `A` os dois lados, `M` mamadeira.
- `last`: lado em que a mamada terminou. Serve para sugerir o próximo lado depois de uma troca.
- `burped`: se o bebê arrotou; `null` é sem resposta (inclusive nos registros antigos). `milk`: leite da mamadeira, só com `side: M`. Os três (`last`, `burped` e `milk`) são opcionais nas regras, para aceitar registros antigos e aparelhos com a versão anterior.
- Uma mamada encerrada pelo cronômetro usa o ID `t` + horário de início. Se os dois aparelhos encerrarem a mesma mamada, o registro não duplica.
- Para ver ou editar os dados: **Firestore Database → Dados**, no console.
- **Opiniões (`feedback`):** só de envio. Ninguém lê pelo app, nem quem enviou. Para ler, abra **Firestore Database → Dados → `feedback`** no console. Não chega aviso de opinião nova: confira de vez em quando. `source` diz de onde veio (`survey`, a pergunta depois de uma mamada; `menu`, ☰ → Enviar opinião); `email` só vem preenchido quando a pessoa marcou "Pode me responder por e-mail"; `appVersion` é a `VERSION` do `sw.js`; `createdAt` é um Timestamp do servidor. Para atender a um pedido de exclusão, filtre por `uid` e apague os documentos. Spam se apaga pelo console, selecionando os documentos.
- **Curvas da OMS:** a folha "Crescimento" desenha as medidas sobre os percentis 3, 15, 50, 85 e 97 dos WHO Child Growth Standards (2006), do nascimento aos 2 anos, e calcula o percentil de cada medida pelo método LMS (funções em `util.js`, testadas contra as colunas da própria OMS). As tabelas ficam em `web/who-growth.json` (L, M e S por dia, 0 a 730 dias, cerca de 94 KB), lido só quando a folha abre e guardado pelo service worker.
- **Atualizar as tabelas da OMS** (só se a OMS publicar uma revisão): baixe as 6 planilhas "Expanded tables" de **percentis** em [who.int/tools/child-growth-standards/standards](https://www.who.int/tools/child-growth-standards/standards) (Weight-for-age, Length/height-for-age e Head circumference-for-age, meninas e meninos), ponha numa pasta e rode `python3 scripts/who-growth.py PASTA`. Depois rode `npm test`: `tests/unit/who-reference.json` tem os valores de referência copiados das planilhas.
- **Pesquisa de satisfação:** aparece depois de salvar uma mamada, com pelo menos 7 dias e 10 mamadas desde a primeira abertura no aparelho, e volta 90 dias depois de uma resposta ou 14 dias depois de "Agora não" (para de vez depois de 3). O estado fica no aparelho (`localStorage`, `mamadas.survey.{uid}`). A taxa de resposta, no Analytics: `feedback_sent` com `source=survey` dividido por `feedback_prompt_shown`.
- **Backup:** use **☰ → Exportar CSV** no app, que exporta todos os registros. Backups automáticos do Firestore exigem o plano Blaze.
- **Limites do plano gratuito:** 50 mil leituras e 20 mil gravações por dia.

## Testes

Antes de cada deploy, o GitHub Actions roda os testes. Se algum falhar, nada é publicado.

Para rodar no computador, é preciso ter o Node.js 20 ou mais novo e o Java 11 ou mais novo (o emulador do Firestore usa Java):

```bash
npm install
npm test            # tudo
npm run test:unit   # só as funções puras do app (util.js, i18n.js, units.js)
npm run test:rules  # só as regras do Firestore, no emulador
```

- Os testes das regras usam `firestore.rules.template` com e-mails fictícios (`scripts/test-rules.mjs`) e rodam num projeto de demonstração local (`demo-mamadas`). Eles não acessam o Firebase de verdade.
- O aviso de que `firestore.rules` não existe pode ser ignorado: os testes carregam as próprias regras.

### Rodar o app no computador

```bash
npm run dev
```

Sobe os emuladores do Auth, do Firestore e do Hosting (projeto de demonstração `demo-mamadas`) e serve o app em <http://127.0.0.1:5005> e a landing em <http://127.0.0.1:5010>. O login abre a tela do emulador, onde dá para criar contas fictícias. Nada vai para o Firebase de verdade.

## Arquivos

```
deploy.sh                       gera as regras e publica (app, landing e regras); usado também pelo CI
.github/workflows/deploy.yml    deploy automático a cada push na main
scripts/setup-github-deploy.sh  configuração única do acesso sem chave GitHub → Google
config.example.env              modelo do config.env (projeto, domínios e landing)
firestore.rules.template        regras de segurança; a lista de e-mails é preenchida no deploy
firebase.json                   configuração do Hosting (alvos app e landing) e do Firestore
web/index.html                  a marcação do app
web/app.css                     os estilos
web/js/                         o código do app em módulos ES, sem build (SDK do Firebase 13.2.0 via CDN, só em firebase.js)
web/privacidade.html            página de privacidade (abre sem login)
web/who-growth.json             tabelas LMS da OMS (0 a 2 anos), geradas por scripts/who-growth.py
web/site.json                   domínio do app e da landing, gerado pelo deploy (APP_DOMAIN, LANDING_DOMAIN; fora do repositório)
web/sw.js                       service worker (o app abre sem internet)
web/manifest.webmanifest        manifesto do PWA
web/icons/                      ícones
landing/                        a landing page (index.html, en/, landing.css, landing.js, img/, fonts/)
landing/config.js               ID do Google Analytics da landing, gerado pelo deploy (fora do repositório)
package.json                    dependências e comandos dos testes (o app não usa)
tests/unit/                     testes das funções puras
tests/rules/                    testes das regras do Firestore, no emulador
scripts/test-rules.mjs          gera as regras de teste com e-mails fictícios
scripts/dev-config.mjs          prepara os emuladores (alvos do Hosting e config.js da landing)
scripts/landing-screens.mjs     gera as imagens da landing a partir dos emuladores
scripts/who-growth.py           gera web/who-growth.json a partir das planilhas da OMS (só Python, sem dependências)
```

## Problemas comuns

| Sintoma | Solução |
|---|---|
| "Este endereço não está autorizado" | Em **Authentication → Configurações → Domínios autorizados**, confira se `ID-DO-PROJETO.web.app` (e o domínio próprio, se houver) está na lista. |
| O login no iPhone volta para a tela inicial sem entrar | Falta o passo 1.5 (URI `…web.app/__/auth/handler`) ou, no domínio próprio, a URI `https://SUBDOMINIO/__/auth/handler` (seção 4, passo 4). |
| Domínio próprio preso em "Pendente" no Hosting | No Cloudflare, os registros do Firebase precisam estar em "DNS only" (nuvem cinza); confira também registros antigos e CAA (seção 4, passo 1). |
| O endereço antigo não leva ao domínio próprio | Confira `APP_DOMAIN` e se o deploy publicou `site.json` com o domínio. Sem internet, ou com registros ainda não enviados, o app fica no endereço antigo de propósito. |
| `babyevolution.app` ainda redireciona para o app | O domínio continua no site do app. Remova-o de lá e adicione ao site da landing (seção 5, passo 3). |
| Deploy falha ao publicar a landing (site não encontrado) | `LANDING_SITE` precisa ser o ID de um site que já existe no projeto (Hosting → Adicionar outro site). Corrija o ID ou esvazie a variável para publicar só o app. |
| "Você não faz mais parte do diário de…" | A pessoa foi removida, ou o diário foi excluído. Quem criou o diário pode mandar um convite novo. |
| Actions: "Permission denied" ou "unauthorized_client" na autenticação | Confira as variáveis `WIF_*` e se o repositório e a branch são os passados ao script. Logo após a configuração, espere alguns minutos e rode de novo. |
| Actions: erro 403 no deploy | Rode o `setup-github-deploy.sh` de novo; ele reaplica as permissões. |
| Actions: falha no passo "Testes" | Rode `npm test` no computador para ver qual teste falhou. |
| "Não consegui carregar a configuração" | Falta o passo 1.4 (registrar o app Web), ou o app foi aberto num endereço que não é do Firebase Hosting. |
