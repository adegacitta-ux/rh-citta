# Reservas do RH e do site → agenda do Google

Cada reserva feita em `reservar.html` e cada reserva cadastrada manualmente na tela **Reservas** do RH viram um evento na agenda **adegacitta@gmail.com**
("Reserva 20:00 - Maria - 4 pessoas", 2 horas, com WhatsApp e observação na descrição).
Se o RH editar uma reserva manual, o evento é atualizado. Se cancelar, o evento some da agenda. Reservas cadastradas no RH ficam identificadas como `source: "rh_manual"` e exibem o estado da sincronização.

Quem faz isso é uma Cloud Function (`functions/`), por isso precisa do plano **Blaze**.
Custo esperado: zero ou centavos. Cada reserva usa uma execução curta, e a cota grátis
do Google é de milhões por mês. As imagens antigas da função são apagadas sozinhas.

## Ligar (uma vez só, uns 10 minutos)

1. Abra o **Cloud Shell**: https://shell.cloud.google.com (entre com a conta dona do projeto rh-citta).
2. Cole e dê Enter:

   ```
   git clone https://github.com/adegacitta-ux/rh-citta.git && cd rh-citta && bash scripts/publicar-funcoes.sh
   ```

   Se pedir login do Firebase, abra o link, entre com a mesma conta, copie o código e cole de volta.
   No fim o script mostra um e-mail que termina em `-compute@developer.gserviceaccount.com`.
3. No **Google Agenda** (computador), entre como adegacitta@gmail.com:
   Configurações › a agenda adegacitta@gmail.com › **Compartilhar com pessoas específicas** ›
   Adicionar pessoas › cole o e-mail do passo 2 › permissão **Fazer alterações nos eventos** › Enviar.
4. Teste: faça uma reserva na página. Em poucos segundos ela aparece na agenda e, no RH,
   a linha da reserva mostra **📅 Na agenda**.

Se o passo 2 der erro de permissão na primeira vez, espere 2 minutos e rode de novo (o Google
demora um pouco para liberar as APIs recém-ligadas).

## Como funciona

- `reservaNaAgenda`: quando nasce um documento em `reservations` com `source: "site"` ou `source: "rh_manual"`, cria o evento
  com id fixo (`rc` + id da reserva em hexadecimal), então nunca duplica. Grava na reserva
  `googleEventId`, `googleCalendarId` e `calendarSyncedAt` (ou `calendarError` se a agenda recusar).
- `reservaCanceladaNaAgenda`: quando uma reserva do site ou do RH muda para `cancelled`, apaga o evento. Para reservas manuais, alterações de data, horário, nome, telefone, quantidade ou observação atualizam o mesmo evento; o botão **Tentar sincronizar** solicita nova tentativa.
- O botão **Importar** da tela Reservas ignora esses eventos (eles já estão no RH),
  para a mesma reserva não aparecer duas vezes.
- `lotacaoDaAgenda` (a cada 15 min, Cloud Scheduler): lê a agenda de hoje até a antecedência
  configurada, soma as pessoas das reservas digitadas à mão (mesma leitura da tela Reservas:
  "N pessoas" na descrição ou no título; sem quantidade = 0) e grava
  `reservation_calendar_counts/{data}` `{date, people, reservations, updatedAt}`. Eventos criados
  pelo site ficam de fora (já estão em `reservation_counts`).
- A regra de `reservations` só aceita pedido novo se **site + agenda** couber na lotação da noite.
  Uma reserva digitada na agenda leva até 15 min para contar.
- Precisa publicar as regras do Firestore e as funções (o script liga a API do Cloud Scheduler;
  até 3 tarefas por mês são grátis, usamos 1).

## Publicar de novo depois de mudar `functions/`

Mesmo comando do passo 2 (no Cloud Shell, dentro da pasta `rh-citta`, rode `git pull` antes).


## Acessibilidade nas reservas
A página pública e o cadastro manual do RH permitem informar se a equipe precisa preparar algum recurso de acessibilidade. Quando necessário, a observação curta (até 200 caracteres) é salva em `accessibilityNeeded` e `accessibilityNotes`, aparece destacada na lista de reservas e é incluída na descrição do evento do Google Calendar. O campo registra somente a adaptação operacional necessária (por exemplo, espaço para cadeira de rodas), sem solicitar diagnóstico ou informação médica.


## Reservas do dia para a equipe

- Na tela **Reservas** da Gestão, cada reserva ativa tem o controle **Definir mesa**. A mesa é opcional e pode ser preenchida ou alterada depois.
- O número/identificação da mesa é incluído na descrição do mesmo evento do Google Calendar; não cria um evento novo.
- O RH mantém uma projeção diária mínima em `staff_reservations/{AAAA-MM-DD}` com somente nome, quantidade de pessoas e mesa. A Cloud Function `reservasEquipeAtualizadas` atualiza essa projeção quando uma reserva é criada, editada, cancelada ou excluída.
- No painel do colaborador, o botão **Reservas do dia** abre a lista atualizada em tempo real. Colaboradores só leem a projeção do dia e não podem alterar mesas.
- A projeção não contém telefone, observações, acessibilidade nem dados financeiros. As regras do Firestore permitem leitura apenas a colaboradores ativos; a gravação é feita pelo Admin SDK da Cloud Function.
- Depois de publicar a versão, publique também `firestore.rules` e as funções pelo procedimento desta página. Sem a publicação da função e das regras, o botão não receberá os dados.
