# Avisos de XP no celular

Quando o colaborador ganha XP (tarefa aprovada, reconhecimento, horas trabalhadas, pontualidade),
chega um aviso no celular: "✅ +10 XP: tarefa aprovada · Repor vinhos · Seu total: 230 XP".
Vários XP seguidos viram um aviso só (mesma etiqueta). Correções do RH não avisam.

- O colaborador liga em **Mais › Meu Desenvolvimento › 🔔 Avisos de XP › Ativar avisos** (um toque, uma vez por celular).
- **iPhone:** só funciona com o app instalado na tela inicial (Safari › Compartilhar › Adicionar à Tela de Início), iOS 16.4 ou mais novo.
- Custo: uma execução curta de função por XP + Firebase Cloud Messaging (grátis). Fica dentro da cota grátis.

## Como funciona
- `push.js`: pede permissão, pega o token do aparelho (Firebase Cloud Messaging, chave `VAPID_KEY`) e grava em
  `push_tokens/{colaborador}` `{employeeId, tokens[≤5], updatedAt}`. Regras: só a própria pessoa lê/grava; o RH não.
- `functions/index.js` › `xpNoCelular`: quando nasce um `gamificationEvents`, monta o texto (`functions/xp-aviso.mjs`)
  e manda para os tokens da pessoa; aparelho que não existe mais sai da lista.
- `sw.js`: recebe o push e mostra o aviso; tocar no aviso abre o app.

## Ligar (uma vez)
1. Firebase Console › Configurações do projeto › Cloud Messaging › Certificados push da Web › **Gerar par de chaves**.
   A chave pública vai em `VAPID_KEY` (push.js). Sem ela o cartão de avisos não aparece.
2. Publicar `firestore.rules`.
3. Publicar as funções (Cloud Shell, mesmo comando de `docs/RESERVAS-AGENDA.md`):
   `cd rh-citta && git pull && bash scripts/publicar-funcoes.sh` (ou o `git clone ...` se for a primeira vez).
