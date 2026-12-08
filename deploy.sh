#!/usr/bin/env bash
# Deploy do Diário de Mamadas V2 (Firebase Hosting + regras do Firestore).
# Uso: ./deploy.sh
set -euo pipefail
cd "$(dirname "$0")"

# Configuração: variáveis de ambiente (GitHub Actions) ou config.env (uso local).
FIREBASE_PROJECT="${FIREBASE_PROJECT:-}"; ALLOWED_EMAILS="${ALLOWED_EMAILS:-}"
if [[ -z "$FIREBASE_PROJECT" || -z "$ALLOWED_EMAILS" ]]; then
  if [[ ! -f config.env ]]; then
    cp config.example.env config.env
    echo "Criei config.env. Preencha FIREBASE_PROJECT e ALLOWED_EMAILS e rode de novo."
    exit 1
  fi
  # Lê config.env (KEY=valor), aceitando espaços e aspas.
  while IFS='=' read -r k v || [[ -n "$k" ]]; do
    k="$(echo "$k" | tr -d '[:space:]')"; v="${v%$'\r'}"; v="${v//\"/}"; v="${v//\'/}"
    case "$k" in
      FIREBASE_PROJECT) [[ -n "$FIREBASE_PROJECT" ]] || FIREBASE_PROJECT="$(echo "$v" | tr -d '[:space:]')" ;;
      ALLOWED_EMAILS)   [[ -n "$ALLOWED_EMAILS" ]]   || ALLOWED_EMAILS="$v" ;;
    esac
  done < config.env
fi
: "${FIREBASE_PROJECT:?Defina FIREBASE_PROJECT}"
: "${ALLOWED_EMAILS:?Defina ALLOWED_EMAILS}"

# Firebase CLI: usa o instalado ou roda via npx (versão principal fixa).
FIREBASE_TOOLS_VERSION="${FIREBASE_TOOLS_VERSION:-15}"
if command -v firebase >/dev/null; then FB=(firebase)
elif command -v npx >/dev/null; then FB=(npx --yes "firebase-tools@$FIREBASE_TOOLS_VERSION")
else echo "Instale o Node.js (https://nodejs.org) ou o Firebase CLI: npm i -g firebase-tools"; exit 1; fi

# Monta a lista de e-mails para as regras: 'a@x.com', 'b@y.com'
EMAILS=""
IFS=',' read -ra LIST <<< "$ALLOWED_EMAILS"
for e in "${LIST[@]}"; do
  e="$(echo "$e" | tr -d '[:space:]' | tr '[:upper:]' '[:lower:]')"
  [[ -z "$e" ]] && continue
  [[ "$e" =~ ^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$ ]] || { echo "E-mail inválido: $e"; exit 1; }
  EMAILS+="${EMAILS:+, }'$e'"
done
[[ -n "$EMAILS" ]] || { echo "ALLOWED_EMAILS está vazio."; exit 1; }

sed "s/__ALLOWED_EMAILS__/$EMAILS/" firestore.rules.template > firestore.rules
printf '{ "projects": { "default": "%s" } }\n' "$FIREBASE_PROJECT" > .firebaserc

echo "• Leitura da versão anterior liberada para: $EMAILS"
echo "• Publicando no projeto $FIREBASE_PROJECT…"
"${FB[@]}" deploy --project "$FIREBASE_PROJECT" --only hosting,firestore:rules

cat <<EOF

Pronto!
  App: https://$FIREBASE_PROJECT.web.app

Abra no celular, toque em "Entrar com Google" e adicione à tela de início.
EOF
