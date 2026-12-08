# Diário de Mamadas V2 (Firebase)

Este é um PWA para registrar as mamadas do bebê. Ele usa só serviços do Google:

| Peça | O que faz |
|---|---|
| **Firebase Hosting** | Hospeda o app com HTTPS, em `https://SEU-PROJETO.web.app`. |
| **Cloud Firestore** | Guarda os dados e **sincroniza em tempo real** entre os dois celulares. Também funciona offline e envia o que ficou pendente quando a internet voltar. |
| **Firebase Authentication** | Login com Google. **Só os e-mails de vocês dois** conseguem ler ou gravar dados, por causa das regras de segurança do Firestore. |

Não existe servidor nem código de backend. O plano gratuito (Spark) é suficiente.

---

## 1. Configuração única no console (cerca de 10 minutos)

1. Acesse <https://console.firebase.google.com> e clique em **Adicionar projeto**. Pode desativar o Google Analytics.
   Anote o **ID do projeto**, por exemplo `diario-mamadas-a1b2c`.
2. **Firestore:** no menu **Build**, abra **Firestore Database** e clique em **Criar banco de dados**.
   - Local: **southamerica-east1 (São Paulo)**. Esse local não pode ser mudado depois.
   - Modo: **produção**. As regras certas são publicadas pelo deploy.
3. **Login com Google:** no menu **Build**, abra **Authentication** e clique em **Começar**. Na aba **Método de login**, ative **Google** e escolha o e-mail de suporte.
4. **App da Web:** em **Configurações do projeto** (⚙︎), na seção **Seus apps**, clique no ícone **Web (`</>`)** e registre um app com qualquer nome. Não precisa copiar a configuração: o app lê sozinho de `/__/firebase/init.json`.
5. **Endereço de retorno do login.** Este passo é importante para o login funcionar no iPhone.
   - Abra o [Google Cloud Console → APIs e serviços → Credenciais](https://console.cloud.google.com/apis/credentials) no mesmo projeto.
   - Abra o cliente OAuth chamado **"Web client (auto created by Google Service)"**.
   - Em **URIs de redirecionamento autorizados**, adicione:
     `https://SEU-PROJETO.web.app/__/auth/handler`
   - Clique em **Salvar**.

   O app faz o login pelo próprio domínio `web.app`. Assim o Safari não bloqueia o login por considerar o domínio de outro site.

## 2. Deploy

Você precisa do [Node.js](https://nodejs.org). O script usa o Firebase CLI via `npx`, ou o CLI instalado na máquina, se houver.

```bash
cp config.example.env config.env
# edite config.env:
#   FIREBASE_PROJECT=diario-mamadas-a1b2c
#   ALLOWED_EMAILS=enoquefelipe@gmail.com,esposa@gmail.com

npx firebase-tools login      # só na primeira vez
./deploy.sh
```

O script gera o arquivo `firestore.rules` com a lista de e-mails e publica o **app** e as **regras**.
Para incluir alguém, como uma avó ou uma babá, adicione o e-mail em `config.env` e rode `./deploy.sh` de novo.

## 2b. Deploy automático com GitHub Actions (opcional)

Com isso configurado, cada `git push` na branch `main` publica o app e as regras. O workflow fica em `.github/workflows/deploy.yml`.
A autenticação é **sem chave** (Workload Identity Federation): o GitHub troca um token de curta duração por acesso ao Google, e nenhuma credencial fica guardada no repositório. Só o seu repositório, e só a partir da branch `main`, consegue publicar.

1. Faça os passos 1.1 a 1.5 da configuração no console, se ainda não fez.
2. Suba o projeto para um repositório no GitHub, com esta pasta na **raiz** do repositório.
3. Abra o [Cloud Shell](https://shell.cloud.google.com), que já tem o `gcloud`. Envie a pasta `scripts/` para lá, ou clone o repositório, e rode:
   ```bash
   ./scripts/setup-github-deploy.sh ID-DO-PROJETO seu-usuario/nome-do-repo
   ```
   O script ativa as APIs, cria a conta de serviço `github-deploy` só com as permissões necessárias para publicar, cria o provedor de identidade do GitHub e mostra os valores do próximo passo.
4. No GitHub, abra **Settings → Secrets and variables → Actions** e cadastre:

   | Tipo | Nome | Valor |
   |---|---|---|
   | Variable | `FIREBASE_PROJECT` | ID do projeto |
   | Variable | `WIF_PROVIDER` | mostrado pelo script (`projects/…/providers/github`) |
   | Variable | `WIF_SERVICE_ACCOUNT` | `github-deploy@ID-DO-PROJETO.iam.gserviceaccount.com` |
   | Secret | `ALLOWED_EMAILS` | `voce@gmail.com,esposa@gmail.com` |

5. Faça um push na `main`, ou abra **Actions → Deploy → Run workflow**.

O `config.env` não é usado no GitHub: os e-mails vêm do secret `ALLOWED_EMAILS`. Para liberar alguém novo, edite esse secret e rode o workflow de novo.

## 3. Nos celulares

1. Abra `https://SEU-PROJETO.web.app`.
2. Toque em **Entrar com Google** e escolha a conta que está na lista.
3. Adicione à tela de início:
   - **iPhone:** no Safari, toque em Compartilhar e depois em **Adicionar à Tela de Início**.
   - **Android:** no Chrome, abra o menu ⋮ e toque em **Instalar app**.

Se entrar uma conta que não está na lista, o app avisa que ela não tem acesso e oferece trocar de conta.

## Como os dados ficam guardados

```
feeds/{id}   → { start, end, side: E|D|A|M, ml, note, by, switched, last: E|D|null }   uma mamada por documento
state/now    → cronômetro em andamento (some quando a mamada é encerrada)
```

- Para ver ou editar os dados no console: **Firestore Database → Dados**.
- **Backup:** use **⚙︎ → Exportar CSV** no app. Também dá para ativar backups automáticos do Firestore, mas isso exige o plano Blaze.
- **Limites do plano gratuito:** 50 mil leituras e 20 mil gravações por dia. Uma família usa uma fração disso.

## Arquivos

```
deploy.sh                  gera as regras e publica (hosting + regras); usado também pelo CI
.github/workflows/deploy.yml   deploy automático a cada push na main
scripts/setup-github-deploy.sh configuração única do acesso sem chave GitHub → Google
config.example.env         modelo do config.env (projeto e e-mails liberados)
firestore.rules.template   regras de segurança; a lista de e-mails é preenchida no deploy
firebase.json              configuração do Hosting e do Firestore
web/index.html             o app (SDK do Firebase 13.2.0 via CDN do Google)
web/sw.js                  service worker (o app abre sem internet)
web/manifest.webmanifest   manifesto do PWA
web/icons/                 ícones
```

## Problemas comuns

| Sintoma | Solução |
|---|---|
| "Este endereço não está autorizado" | Em **Authentication → Configurações → Domínios autorizados**, confira se `SEU-PROJETO.web.app` está na lista. |
| O login no iPhone volta para a tela inicial sem entrar | Falta o passo 1.5 (URI `…web.app/__/auth/handler`). |
| "Não tem acesso a este diário" | O e-mail não está em `ALLOWED_EMAILS`. Adicione e rode `./deploy.sh`. |
| Actions: "Permission denied" ou "unauthorized_client" na autenticação | Confira as variáveis `WIF_*` e se o repositório e a branch são os que você passou para o script. Logo após a configuração, espere alguns minutos e rode de novo. |
| Actions: erro 403 no deploy | Rode o `setup-github-deploy.sh` de novo, porque ele reaplica as permissões. |
| "Não consegui carregar a configuração" | Falta o passo 1.4 (registrar o app Web), ou o app foi aberto fora do `web.app`. |
