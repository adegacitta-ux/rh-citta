#!/usr/bin/env bash
# Liga (ou troca) o e-mail de nova reserva do site. Rode no Cloud Shell, logado como adegacitta@gmail.com:
#   bash scripts/ligar-email-reserva.sh
# Antes, crie a senha de app em https://myaccount.google.com/apppasswords (docs/RESERVAS-AGENDA.md).
# Os endereços e a senha vão só para o Secret Manager do projeto; nada fica no código.
set -euo pipefail
PROJ=rh-citta
cd "$(dirname "$0")/.."

read -rp "E-mail que recebe os avisos (mais de um: separe por vírgula): " PARA
read -rsp "Senha de app do Google (16 letras; não aparece na tela): " SENHA; echo
SENHA=$(printf %s "$SENHA" | tr -cd a-zA-Z)
[[ "$PARA" == *@*.* ]] || { echo "E-mail inválido. Nada mudou."; exit 1; }
[[ ${#SENHA} -eq 16 ]] || { echo "A senha de app tem 16 letras, recebi ${#SENHA}. Nada mudou."; exit 1; }

gcloud services enable secretmanager.googleapis.com --project "$PROJ"
guardar() { # nome, valor: cria o segredo se faltar e grava a versão nova
  gcloud secrets describe "$1" --project "$PROJ" >/dev/null 2>&1 ||
    gcloud secrets create "$1" --replication-policy=automatic --project "$PROJ" --quiet
  printf %s "$2" | gcloud secrets versions add "$1" --data-file=- --project "$PROJ" --quiet
}
guardar RESERVA_EMAIL_PARA "$PARA"
guardar RESERVA_EMAIL_SENHA "$SENHA"
unset SENHA

# A função só passa a usar os valores novos depois de publicada.
bash scripts/publicar-funcoes.sh
