#!/usr/bin/env bash
# Deploy do Baby Evolution (Firebase Hosting + regras do Firestore).
# Uso: ./deploy.sh
set -euo pipefail
cd "$(dirname "$0")"

# Configuração: variáveis de ambiente (GitHub Actions) ou config.env (uso local); o ambiente tem prioridade.
FIREBASE_PROJECT="${FIREBASE_PROJECT:-}"
APP_DOMAIN_SET="${APP_DOMAIN+x}"; APP_DOMAIN="${APP_DOMAIN:-}"
if [[ -z "$FIREBASE_PROJECT" && ! -f config.env ]]; then
  cp config.example.env config.env
  echo "Criei config.env. Preencha FIREBASE_PROJECT e rode de novo."
  exit 1
fi
if [[ -f config.env ]]; then
  # Lê config.env (KEY=valor), aceitando espaços e aspas.
  while IFS='=' read -r k v || [[ -n "$k" ]]; do
    k="$(echo "$k" | tr -d '[:space:]')"; v="${v%$'\r'}"; v="${v//\"/}"; v="${v//\'/}"; v="$(echo "$v" | tr -d '[:space:]')"
    if [[ "$k" == FIREBASE_PROJECT && -z "$FIREBASE_PROJECT" ]]; then FIREBASE_PROJECT="$v"; fi
    if [[ "$k" == APP_DOMAIN && -z "$APP_DOMAIN_SET" ]]; then APP_DOMAIN="$v"; fi
  done < config.env
fi
: "${FIREBASE_PROJECT:?Defina FIREBASE_PROJECT}"

# Firebase CLI: usa o instalado ou roda via npx (versão principal fixa).
FIREBASE_TOOLS_VERSION="${FIREBASE_TOOLS_VERSION:-15}"
if command -v firebase >/dev/null; then FB=(firebase)
elif command -v npx >/dev/null; then FB=(npx --yes "firebase-tools@$FIREBASE_TOOLS_VERSION")
else echo "Instale o Node.js (https://nodejs.org) ou o Firebase CLI: npm i -g firebase-tools"; exit 1; fi

cp firestore.rules.template firestore.rules
printf '{ "projects": { "default": "%s" } }\n' "$FIREBASE_PROJECT" > .firebaserc

# Domínio próprio do app (opcional): o app lê web/site.json e leva quem abre o …web.app para ele.
if [[ -n "$APP_DOMAIN" ]]; then
  [[ "$APP_DOMAIN" =~ ^[A-Za-z0-9.-]+$ ]] || { echo "APP_DOMAIN inválido: $APP_DOMAIN (ex.: web.babyevolution.app)"; exit 1; }
  printf '{"domain":"%s"}\n' "$APP_DOMAIN" > web/site.json; APP_URL="https://$APP_DOMAIN"
else
  printf '{"domain":null}\n' > web/site.json; APP_URL="https://$FIREBASE_PROJECT.web.app"
fi

echo "• Publicando no projeto ${FIREBASE_PROJECT}…"
"${FB[@]}" deploy --project "$FIREBASE_PROJECT" --only hosting,firestore:rules

cat <<EOF

Pronto!
  App: $APP_URL

Abra no celular, toque em "Entrar com Google" e adicione à tela de início.
EOF
