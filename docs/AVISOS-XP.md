# Avisos de XP no celular

Quando o colaborador ganha XP (tarefa aprovada, reconhecimento, horas trabalhadas, pontualidade),
chega um aviso no celular: "✅ +10 XP: tarefa aprovada · Repor vinhos · Seu total: 230 XP".
Vários XP seguidos viram um aviso só (mesma etiqueta). Correções do RH não avisam.

- O colaborador liga em **Mais › Meu Desenvolvimento › 🔔 Avisos no celular › Ativar avisos** (um toque, uma vez por celular).
- **iPhone:** só funciona com o app instalado na tela inicial (Safari › Compartilhar › Adicionar à Tela de Início), iOS 16.4 ou mais novo.
- Custo: uma execução curta de função por XP + Firebase Cloud Messaging (grátis). Fica dentro da cota grátis.

## Escala nova (escalaNoCelular)
Quando o RH cria uma escala (`shifts`) para alguém que ligou os avisos, chega "📅 Nova escala: sáb 27/12 · 18:00 às 23:00 · Salão. Toque para confirmar se vai."
As escalas da mesma pessoa criadas nos últimos 3 minutos são juntadas ("📅 6 escalas novas: 23/12, 26/12... e mais 2"), com a mesma
etiqueta `rh-citta-escala`, então montar o mês inteiro dá um aviso só. Dia que já passou ou escala cancelada não avisa.
Edição de horário e troca aprovada não avisam (só escala nova). O WhatsApp "Avisar" continua igual. Texto em `functions/escala-aviso.mjs`.

## Lembrete da véspera (lembreteEscalaVespera)
Todo dia ao meio-dia (Brasília), quem está escalado para amanhã e ainda não tocou em Vou nem Não vou recebe
"⏰ Você vem amanhã, sáb 26/12? · 18:00 às 23:00 · Salão. Toque para responder Vou ou Não vou."
O aviso abre o app, onde o cartão com o botão Vou já aparece no topo do Ponto.
- Um aviso por pessoa, uma vez só. Quem já respondeu, escala cancelada e escala fixa (já confirmada) não recebem.
- Só chega a quem ligou os avisos. O registro da função mostra quantos ficaram sem aviso (`withoutPush`).
- Escala para amanhã criada depois do meio-dia não tem lembrete; a pessoa recebe só o aviso de escala nova.
- Dia marcado como sem expediente em Reservas (`closedDates`) não gera lembrete. Na Agenda do colaborador a escala desse dia aparece com o aviso e não pede resposta.
- Não muda a escala nem a resposta. Texto e envio em `functions/escala-lembrete.mjs`; horário em `functions/index.js`.

## Lembrete semanal da Academia (lembreteAcademiaSemanal)
Toda terça às 15h (Brasília), quem começou um curso publicado e está há 7 dias ou mais sem mexer na Academia recebe
"🎓 Que tal 8 min de aula hoje? · Uvas · aula 2 de 4 · vale 50 XP. Toque para continuar."
Se o vídeo já foi visto: "🎓 Falta só a avaliação da sua aula". O aviso abre o app; a aula é a mesma do cartão "Continuar aula" do Ponto.
- Não recebem: quem nunca começou, quem mexeu em algum curso nos últimos 7 dias, quem terminou, quem está na pausa de 24 h, cadastro inativo.
- Repete toda terça enquanto a pessoa continuar parada. Só chega a quem ligou os avisos (`withoutPush` no registro conta os demais).
- Não muda progresso, XP nem R$ (o texto não fala em dinheiro). Texto e envio em `functions/academia-lembrete.mjs`; dia e horário em `functions/index.js`.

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
