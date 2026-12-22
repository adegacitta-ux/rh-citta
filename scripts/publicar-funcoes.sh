#!/usr/bin/env bash
# Publica as funções do RH Città (reserva do site -> agenda do Google; lotação da agenda a cada 15 min; escala -> agenda de freelancers; XP e escala -> aviso no celular).
# Rode no Cloud Shell (https://shell.cloud.google.com), logado com a conta dona do projeto:
#   git clone https://github.com/adegacitta-ux/rh-citta.git && cd rh-citta && bash scripts/publicar-funcoes.sh
set -euo pipefail
PROJ=rh-citta
gcloud config set project "$PROJ" >/dev/null

echo "1/4 Ligando as APIs necessárias (Google Agenda e avisos no celular)..."
gcloud services enable calendar-json.googleapis.com cloudfunctions.googleapis.com run.googleapis.com \
  eventarc.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com pubsub.googleapis.com \
  fcm.googleapis.com fcmregistrations.googleapis.com cloudscheduler.googleapis.com secretmanager.googleapis.com
# E-mail de nova reserva: sem os segredos a publicação pararia, então começam como "desligado".
# Para ligar: bash scripts/ligar-email-reserva.sh
for S in RESERVA_EMAIL_PARA RESERVA_EMAIL_SENHA; do
  if ! gcloud secrets versions describe latest --secret="$S" >/dev/null 2>&1; then
    gcloud secrets describe "$S" >/dev/null 2>&1 || gcloud secrets create "$S" --replication-policy=automatic --quiet
    printf %s desligado | gcloud secrets versions add "$S" --data-file=- --quiet
  fi
done

echo "2/4 Descobrindo a região do banco Firestore..."
LOC=$(gcloud firestore databases describe --database='(default)' --format='value(locationId)')
case "$LOC" in
  nam5) REG=us-central1 ;;
  eur3) REG=europe-west1 ;;
  *) REG="$LOC" ;;
esac
echo "   banco em $LOC -> funções em $REG"
echo "RESERVAS_REGIAO=$REG" > functions/.env

echo "3/4 Instalando e publicando (leva uns 3 a 5 minutos)..."
(cd functions && npm install --omit=dev --no-audit --no-fund)
FB="npx -y firebase-tools@latest"
$FB projects:list >/dev/null 2>&1 || $FB login --no-localhost
# --force aceita a limpeza automática das imagens antigas (evita custo de armazenamento).
$FB deploy --only functions --project "$PROJ" --force

NUM=$(gcloud projects describe "$PROJ" --format='value(projectNumber)')
echo
echo "4/4 Pronto. Agora compartilhe a agenda adegacitta@gmail.com com este e-mail,"
echo "    com a permissão \"Fazer alterações nos eventos\":"
echo
echo "    ${NUM}-compute@developer.gserviceaccount.com"
echo
