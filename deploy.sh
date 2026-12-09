#!/usr/bin/env bash
# Deploy do Diário de Mamadas V2 (Firebase Hosting + regras do Firestore).
# Uso: ./deploy.sh
set -euo pipefail
cd "$(dirname "$0")"

# Configuração: variável de ambiente (GitHub Actions) ou config.env (uso local).
FIREBASE_PROJECT="${FIREBASE_PROJECT:-}"
if [[ -z "$FIREBASE_PROJECT" ]]; then
  if [[ ! -f config.env ]]; then
    cp config.example.env config.env
    echo "Criei config.env. Preencha FIREBASE_PROJECT e rode de novo."
    exit 1
  fi
  # Lê config.env (KEY=valor), aceitando espaços e aspas.
  while IFS='=' read -r k v || [[ -n "$k" ]]; do
    k="$(echo "$k" | tr -d '[:space:]')"; v="${v%$'\r'}"; v="${v//\"/}"; v="${v//\'/}"
    [[ "$k" == FIREBASE_PROJECT ]] && FIREBASE_PROJECT="$(echo "$v" | tr -d '[:space:]')"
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

echo "• Publicando no projeto $FIREBASE_PROJECT…"
"${FB[@]}" deploy --project "$FIREBASE_PROJECT" --only hosting,firestore:rules

cat <<EOF

Pronto!
  App: https://$FIREBASE_PROJECT.web.app

Abra no celular, toque em "Entrar com Google" e adicione à tela de início.
EOF
