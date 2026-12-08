# Guia técnico

Instruções para colocar o Diário de Mamadas no ar e mantê-lo. Para saber o que o app faz, veja o [README](../README.md).

## Como funciona

O app é um PWA sem servidor próprio. Ele usa só serviços do Firebase, e o plano gratuito (Spark) é suficiente.

| Serviço | Papel |
|---|---|
| **Firebase Hosting** | Hospeda o app com HTTPS, em `https://ID-DO-PROJETO.web.app`. |
| **Cloud Firestore** | Guarda os dados e sincroniza em tempo real entre os aparelhos. Funciona offline e envia o que ficou pendente quando a internet volta. |
| **Firebase Authentication** | Login com Google. Qualquer conta entra; as regras de segurança do Firestore só deixam cada pessoa ler e gravar o diário de que participa. |
| **Google Analytics** | Estatísticas de uso do app, lidas da configuração do Firebase. |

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
#   ALLOWED_EMAILS=voce@exemplo.com,outra-pessoa@exemplo.com

npx firebase-tools login      # só na primeira vez
./deploy.sh
```

O script gera o `firestore.rules` com a lista de e-mails e publica o app e as regras juntos. O `config.env` e o `firestore.rules` gerado ficam fora do git, para a lista de e-mails não ir para o repositório.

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
   | Secret | `ALLOWED_EMAILS` | contas que podem ler os dados da versão anterior, separadas por vírgula |

4. Faça um push na `main`, ou abra **Actions → Deploy → Run workflow**.

No GitHub o `config.env` não é usado: os e-mails vêm do secret `ALLOWED_EMAILS`.

## Quem tem acesso

- **Qualquer conta Google** entra no app e cria o diário do seu bebê (um diário por conta).
- **Convites:** quem criou o diário convida pelo app (**⚙︎ → Pessoas do diário → Convidar pessoa**). O link vale por 7 dias e só pode ser usado uma vez. Ela também remove pessoas pela mesma tela.
- **`ALLOWED_EMAILS`** não dá acesso a diários. A lista só libera a leitura das coleções da versão anterior (`feeds` e `state/now` na raiz), para quem criou o diário importar os registros antigos em **⚙︎ → Importar registros da versão anterior**. A importação pode ser repetida sem duplicar e não apaga a coleção antiga.
- As regras ficam em `firestore.rules.template` e são a única barreira de segurança, já que não há servidor. Os testes em `tests/rules/` cobrem cada caso.

## Como os dados ficam guardados

```
users/{uid}                        → { name, familyId|null, createdAt }
families/{familyId}                → { babyName, babyBirthDate: AAAA-MM-DD, babySex: F|M|null, ownerUid, createdAt }
families/{familyId}/members/{uid}  → { name, email, role: owner|member, joinedAt, inviteId|null }
families/{familyId}/feeds/{id}     → { start, end, side: E|D|A|M, ml, note, by, byUid, switched, last: E|D|null }
families/{familyId}/state/now      → cronômetro em andamento (some quando a mamada é encerrada)
invites/{código}                   → { familyId, babyName, createdBy, createdByName, createdAt, expiresAt, usedBy|null, usedAt|null }
feeds/{id}, state/now              → versão anterior: só leitura, para importar
```

- Horários (`start`, `createdAt`, `expiresAt`…) são números em milissegundos.
- `by` é o nome de quem registrou, gravado no registro; `byUid`, o uid dessa pessoa.
- `side`: `E` esquerdo, `D` direito, `A` os dois lados, `M` mamadeira.
- `last`: lado em que a mamada terminou. Serve para sugerir o próximo lado depois de uma troca.
- Uma mamada encerrada pelo cronômetro usa o ID `t` + horário de início. Se os dois aparelhos encerrarem a mesma mamada, o registro não duplica.
- Para ver ou editar os dados: **Firestore Database → Dados**, no console.
- **Backup:** use **⚙︎ → Exportar CSV** no app, que exporta todos os registros. Backups automáticos do Firestore exigem o plano Blaze.
- **Limites do plano gratuito:** 50 mil leituras e 20 mil gravações por dia.

## Testes

Antes de cada deploy, o GitHub Actions roda os testes. Se algum falhar, nada é publicado.

Para rodar no computador, é preciso ter o Node.js 20 ou mais novo e o Java 11 ou mais novo (o emulador do Firestore usa Java):

```bash
npm install
npm test            # tudo
npm run test:unit   # só as funções puras do app (web/js/util.js)
npm run test:rules  # só as regras do Firestore, no emulador
```

- Os testes das regras usam `firestore.rules.template` com e-mails fictícios (`scripts/test-rules.mjs`) e rodam num projeto de demonstração local (`demo-mamadas`). Eles não acessam o Firebase de verdade.
- O aviso de que `firestore.rules` não existe pode ser ignorado: os testes carregam as próprias regras.

### Rodar o app no computador

```bash
npm run dev
```

Sobe os emuladores do Auth, do Firestore e do Hosting (projeto de demonstração `demo-mamadas`) e serve o app em <http://127.0.0.1:5005>. O login abre a tela do emulador, onde dá para criar contas fictícias. Nada vai para o Firebase de verdade. Para testar a importação, as contas fictícias `liberada@exemplo.com` e `liberado@exemplo.com` fazem o papel de `ALLOWED_EMAILS`.

## Arquivos

```
deploy.sh                       gera as regras e publica (hosting + regras); usado também pelo CI
.github/workflows/deploy.yml    deploy automático a cada push na main
scripts/setup-github-deploy.sh  configuração única do acesso sem chave GitHub → Google
config.example.env              modelo do config.env (projeto e e-mails liberados)
firestore.rules.template        regras de segurança; a lista de e-mails é preenchida no deploy
firebase.json                   configuração do Hosting e do Firestore
web/index.html                  a marcação do app
web/app.css                     os estilos
web/js/                         o código do app em módulos ES, sem build (SDK do Firebase 13.2.0 via CDN, só em firebase.js)
web/privacidade.html            página de privacidade (abre sem login)
web/sw.js                       service worker (o app abre sem internet)
web/manifest.webmanifest        manifesto do PWA
web/icons/                      ícones
package.json                    dependências e comandos dos testes (o app não usa)
tests/unit/                     testes das funções puras
tests/rules/                    testes das regras do Firestore, no emulador
scripts/test-rules.mjs          gera as regras de teste com e-mails fictícios
```

## Problemas comuns

| Sintoma | Solução |
|---|---|
| "Este endereço não está autorizado" | Em **Authentication → Configurações → Domínios autorizados**, confira se `ID-DO-PROJETO.web.app` está na lista. |
| O login no iPhone volta para a tela inicial sem entrar | Falta o passo 1.5 (URI `…web.app/__/auth/handler`). |
| "Você não faz mais parte do diário de…" | A pessoa foi removida, ou o diário foi excluído. Quem criou o diário pode mandar um convite novo. |
| O botão "Importar registros da versão anterior" não aparece | Só aparece para quem criou o diário, com o e-mail em `ALLOWED_EMAILS` e com registros na coleção antiga. |
| Actions: "Permission denied" ou "unauthorized_client" na autenticação | Confira as variáveis `WIF_*` e se o repositório e a branch são os passados ao script. Logo após a configuração, espere alguns minutos e rode de novo. |
| Actions: erro 403 no deploy | Rode o `setup-github-deploy.sh` de novo; ele reaplica as permissões. |
| Actions: falha no passo "Testes" | Rode `npm test` no computador para ver qual teste falhou. |
| "Não consegui carregar a configuração" | Falta o passo 1.4 (registrar o app Web), ou o app foi aberto fora do `web.app`. |
