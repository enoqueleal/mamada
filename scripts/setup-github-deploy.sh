#!/usr/bin/env bash
# Configuração única: permite que o GitHub Actions publique no seu projeto Firebase
# sem nenhuma chave guardada (Workload Identity Federation).
#
# Rode no Google Cloud Shell (https://shell.cloud.google.com, já tem o gcloud) ou
# em qualquer máquina com o gcloud logado numa conta dona do projeto:
#
#   ./scripts/setup-github-deploy.sh ID-DO-PROJETO usuario-github/nome-do-repo
#
# Só o repositório informado, e só a partir da branch main, consegue usar o acesso.
set -euo pipefail

PROJECT="${1:-}"; REPO="${2:-}"; BRANCH="${BRANCH:-main}"
if [[ -z "$PROJECT" || ! "$REPO" =~ ^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$ ]]; then
  echo "Uso: $0 ID-DO-PROJETO usuario-github/nome-do-repo"; exit 1
fi
command -v gcloud >/dev/null || { echo "Precisa do gcloud (use o Cloud Shell)."; exit 1; }

SA_NAME="github-deploy"
SA="$SA_NAME@$PROJECT.iam.gserviceaccount.com"
POOL="github"
PROVIDER="github"
NUM="$(gcloud projects describe "$PROJECT" --format='value(projectNumber)')"

echo "• Ativando APIs…"
gcloud services enable --project "$PROJECT" \
  iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com \
  cloudresourcemanager.googleapis.com serviceusage.googleapis.com \
  firebase.googleapis.com firebasehosting.googleapis.com firebaserules.googleapis.com firestore.googleapis.com

echo "• Conta de serviço $SA…"
gcloud iam service-accounts describe "$SA" --project "$PROJECT" >/dev/null 2>&1 \
  || gcloud iam service-accounts create "$SA_NAME" --project "$PROJECT" \
       --display-name "GitHub Actions - deploy do Diário de Mamadas"

echo "• Permissões mínimas para publicar o site e as regras…"
for role in roles/firebasehosting.admin roles/firebaserules.admin roles/datastore.viewer \
            roles/serviceusage.serviceUsageConsumer roles/serviceusage.apiKeysViewer; do
  gcloud projects add-iam-policy-binding "$PROJECT" --member "serviceAccount:$SA" \
    --role "$role" --condition=None --quiet >/dev/null
done

echo "• Pool e provedor de identidade do GitHub…"
gcloud iam workload-identity-pools describe "$POOL" --project "$PROJECT" --location global >/dev/null 2>&1 \
  || gcloud iam workload-identity-pools create "$POOL" --project "$PROJECT" --location global \
       --display-name "GitHub Actions"

CONDITION="assertion.repository == '$REPO' && assertion.ref == 'refs/heads/$BRANCH'"
if gcloud iam workload-identity-pools providers describe "$PROVIDER" --project "$PROJECT" \
     --location global --workload-identity-pool "$POOL" >/dev/null 2>&1; then
  gcloud iam workload-identity-pools providers update-oidc "$PROVIDER" --project "$PROJECT" \
    --location global --workload-identity-pool "$POOL" --attribute-condition "$CONDITION" >/dev/null
else
  gcloud iam workload-identity-pools providers create-oidc "$PROVIDER" --project "$PROJECT" \
    --location global --workload-identity-pool "$POOL" \
    --display-name "GitHub" \
    --issuer-uri "https://token.actions.githubusercontent.com" \
    --attribute-mapping "google.subject=assertion.sub,attribute.repository=assertion.repository,attribute.ref=assertion.ref" \
    --attribute-condition "$CONDITION"
fi

echo "• Liberando o repositório $REPO para usar a conta de serviço…"
gcloud iam service-accounts add-iam-policy-binding "$SA" --project "$PROJECT" \
  --role roles/iam.workloadIdentityUser \
  --member "principalSet://iam.googleapis.com/projects/$NUM/locations/global/workloadIdentityPools/$POOL/attribute.repository/$REPO" \
  >/dev/null

WIF_PROVIDER="projects/$NUM/locations/global/workloadIdentityPools/$POOL/providers/$PROVIDER"
cat <<EOF

Pronto! Agora, no GitHub, em $REPO → Settings → Secrets and variables → Actions:

  Aba "Variables":
    FIREBASE_PROJECT     = $PROJECT
    WIF_PROVIDER         = $WIF_PROVIDER
    WIF_SERVICE_ACCOUNT  = $SA

  Aba "Secrets":
    ALLOWED_EMAILS       = voce@gmail.com,esposa@gmail.com

Ou, com o GitHub CLI (gh) logado:
  gh variable set FIREBASE_PROJECT    -R $REPO -b "$PROJECT"
  gh variable set WIF_PROVIDER        -R $REPO -b "$WIF_PROVIDER"
  gh variable set WIF_SERVICE_ACCOUNT -R $REPO -b "$SA"
  gh secret   set ALLOWED_EMAILS      -R $REPO -b "voce@gmail.com,esposa@gmail.com"

Obs.: pode levar alguns minutos até as permissões valerem na primeira execução.
EOF
