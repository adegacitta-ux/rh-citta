# Agenda "RH Città — Freelancers"

Cópia automática, só de ida, do RH para o Google (`functions/escala-agenda.mjs`):

- **Escalas e indisponibilidades:** um evento de dia inteiro por data ("Equipe Città • N escalado(s) • N indisponível(is)").
  N escalado(s) não conta quem recusou; a pessoa continua na lista do dia, como RECUSADO.
  Mudou no RH, o dia é refeito em segundos. Dia vazio perde o evento. Só de ontem em diante.
- **Dia sem expediente** (marcado em Reservas, `closedDates`): o evento do dia vira "🚫 Sem expediente (motivo)", mesmo sem
  ninguém na escala. Quem ainda estiver escalado continua na lista. "Voltar a abrir" traz o formato normal. Só RH › Google:
  digitar isso na agenda não fecha o dia. Função `diaFechadoNaAgenda`.
- **Aniversários:** um evento por colaborador ativo, todo ano, com dia e mês, sem idade nem ano. Usa `birthday` ou, sem ele,
  `birthDate`. Ficha alterada, inativada ou sem data: a agenda acompanha em até uma hora.
- **Conferência de hora em hora** corrige o que tiver ficado diferente. O RH é a fonte: texto editado à mão no evento do dia
  é refeito.
- **Digitado no Google** ("Escala • Nome" com horário, "Indisponível • Nome" de dia inteiro) entra no RH uma vez, em até uma
  hora. O evento fica marcado (`rhImportedId`), então apagar no RH não faz voltar.

`app_settings/agenda_freelancers` guarda `lastSyncAt` (última que deu certo, mostrada na Escala), `lastError`
(`sem_acesso` ou `falha`), `auto` (o servidor já copiou ao menos uma vez) e `requestedAt` (botão "Sincronizar agora").
Enquanto `auto` não existe, a tela mantém a sincronização antiga pelo navegador. As duas usam o mesmo evento por data
(`rhDailyAgendaDate`, id `rhagenda` + data), então podem conviver.

## Ligar (uma vez)
1. Google Agenda, com a conta dona da agenda › agenda RH Città — Freelancers › Configurações e compartilhamento ›
   Compartilhar com pessoas específicas: adicionar `530429354017-compute@developer.gserviceaccount.com` com
   **Fazer alterações nos eventos** (a mesma conta das reservas, ver RESERVAS-AGENDA.md).
2. Publicar as funções: `bash scripts/publicar-funcoes.sh` no Cloud Shell.
3. A primeira conferência roda em até uma hora; qualquer mudança de escala também inicia a cópia.
