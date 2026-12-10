#!/usr/bin/env bash
# Deploy do Baby Evolution (Firebase Hosting + regras do Firestore).
# Uso: ./deploy.sh
set -euo pipefail
cd "$(dirname "$0")"

# Configuração: variáveis de ambiente (GitHub Actions) ou config.env (uso local); o ambiente tem prioridade.
FIREBASE_PROJECT="${FIREBASE_PROJECT:-}"
APP_DOMAIN_SET="${APP_DOMAIN+x}"; APP_DOMAIN="${APP_DOMAIN:-}"
LANDING_SITE_SET="${LANDING_SITE+x}"; LANDING_SITE="${LANDING_SITE:-}"
LANDING_GA_ID_SET="${LANDING_GA_ID+x}"; LANDING_GA_ID="${LANDING_GA_ID:-}"
LANDING_DOMAIN_SET="${LANDING_DOMAIN+x}"; LANDING_DOMAIN="${LANDING_DOMAIN:-}"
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
    if [[ "$k" == LANDING_SITE && -z "$LANDING_SITE_SET" ]]; then LANDING_SITE="$v"; fi
    if [[ "$k" == LANDING_GA_ID && -z "$LANDING_GA_ID_SET" ]]; then LANDING_GA_ID="$v"; fi
    if [[ "$k" == LANDING_DOMAIN && -z "$LANDING_DOMAIN_SET" ]]; then LANDING_DOMAIN="$v"; fi
  done < config.env
fi
: "${FIREBASE_PROJECT:?Defina FIREBASE_PROJECT}"
if [[ -n "$LANDING_SITE" && ! "$LANDING_SITE" =~ ^[a-z0-9-]+$ ]]; then
  echo "LANDING_SITE inválido: $LANDING_SITE (ex.: babyevolution)"; exit 1
fi
if [[ -n "$LANDING_GA_ID" && ! "$LANDING_GA_ID" =~ ^G-[A-Z0-9]+$ ]]; then
  echo "LANDING_GA_ID inválido: $LANDING_GA_ID (ex.: G-ABC123XYZ)"; exit 1
fi
if [[ -n "$APP_DOMAIN" && ! "$APP_DOMAIN" =~ ^[A-Za-z0-9.-]+$ ]]; then
  echo "APP_DOMAIN inválido: $APP_DOMAIN (ex.: web.babyevolution.app)"; exit 1
fi
if [[ -n "$LANDING_DOMAIN" && ! "$LANDING_DOMAIN" =~ ^[A-Za-z0-9.-]+$ ]]; then
  echo "LANDING_DOMAIN inválido: $LANDING_DOMAIN (ex.: babyevolution.app)"; exit 1
fi

# Firebase CLI: usa o instalado ou roda via npx (versão principal fixa).
FIREBASE_TOOLS_VERSION="${FIREBASE_TOOLS_VERSION:-15}"
if command -v firebase >/dev/null; then FB=(firebase)
elif command -v npx >/dev/null; then FB=(npx --yes "firebase-tools@$FIREBASE_TOOLS_VERSION")
else echo "Instale o Node.js (https://nodejs.org) ou o Firebase CLI: npm i -g firebase-tools"; exit 1; fi

cp firestore.rules.template firestore.rules
# Alvos de Hosting: "app" (web/) no site padrão do projeto e, com LANDING_SITE, "landing" (landing/) no site da landing.
P="$FIREBASE_PROJECT"
if [[ -n "$LANDING_SITE" ]]; then
  TARGETS="\"app\": [\"$P\"], \"landing\": [\"$LANDING_SITE\"]"
  ONLY="hosting:app,hosting:landing,firestore:rules"
  # ID do Google Analytics da landing (opcional): vazio, a landing não carrega nada do Google.
  printf 'window.BE_GA_ID="%s";\n' "$LANDING_GA_ID" > landing/config.js
else
  TARGETS="\"app\": [\"$P\"]"
  ONLY="hosting:app,firestore:rules"
fi
printf '{ "projects": { "default": "%s" },\n  "targets": { "%s": { "hosting": { %s } } } }\n' "$P" "$P" "$TARGETS" > .firebaserc

# web/site.json, lido pelo app ao abrir (opcionais):
# - domain: domínio próprio do app; quem abre o …web.app é levado para ele;
# - landing: endereço da landing page, o link de "Indicar a outra família".
if [[ -n "$APP_DOMAIN" ]]; then DOMAIN_JSON="\"$APP_DOMAIN\""; APP_URL="https://$APP_DOMAIN"
else DOMAIN_JSON=null; APP_URL="https://$FIREBASE_PROJECT.web.app"; fi
if [[ -n "$LANDING_DOMAIN" ]]; then LANDING_JSON="\"https://$LANDING_DOMAIN\""; else LANDING_JSON=null; fi
printf '{"domain":%s,"landing":%s}\n' "$DOMAIN_JSON" "$LANDING_JSON" > web/site.json

echo "• Publicando no projeto ${FIREBASE_PROJECT}…"
"${FB[@]}" deploy --project "$FIREBASE_PROJECT" --only "$ONLY"

echo
echo "Pronto!"
echo "  App: $APP_URL"
if [[ -n "$LANDING_SITE" ]]; then echo "  Landing: https://$LANDING_SITE.web.app"; fi
cat <<EOF

Abra no celular, toque em "Entrar com Google" e adicione à tela de início.
EOF
