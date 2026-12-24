# Reservas do RH e do site → agenda do Google

Cada reserva feita em `reservar.html` e cada reserva cadastrada manualmente na tela **Reservas** do RH são sincronizadas automaticamente na descrição do evento diário **RESERVAS** da agenda **adegacitta@gmail.com**. A integração não cria eventos individuais: procura o evento RESERVAS da data e altera somente a linha correspondente à reserva.
Ao editar, substitui a linha; ao cancelar/excluir, remove somente aquela linha. Se o evento diário não existir, a função cria **um** evento RESERVAS de dia inteiro naquela data (desde 20/12/2026, pedido do Ronan) e escreve a linha nele.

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

## E-mail de nova reserva (opcional)

Cada pedido do site também pode mandar um e-mail à gestão (função `novaReservaPorEmail`), como reserva do aviso no
celular. Vai com nome, número de pessoas, data, horário (se houver) e o link do RH, sem telefone nem observações. Reservas lançadas pelo
RH ou na agenda não mandam e-mail. O envio sai de adegacitta@gmail.com pelo próprio Gmail, sem serviço pago.

Os endereços e a senha ficam só no Secret Manager (`RESERVA_EMAIL_PARA`, `RESERVA_EMAIL_SENHA`). **Nunca** no repositório,
que é público. Sem configurar, valem "desligado" e nada é enviado.

1. Como adegacitta@gmail.com, crie uma senha de app em https://myaccount.google.com/apppasswords
   (exige verificação em duas etapas). Ela dá acesso ao e-mail da conta: não mande por mensagem.
2. No Cloud Shell: `cd ~/rh-citta && git pull && bash scripts/ligar-email-reserva.sh`. O script pergunta o e-mail e a senha
   e publica as funções. Para trocar destinatário ou senha, rode de novo.
3. Para desligar, revogue a senha de app na mesma página do Google.

Falha passageira é tentada de novo por até 1 hora. Trocar a senha da conta Google revoga a senha de app: aí o registro da
função mostra "o Google recusou a senha de app" e é preciso repetir os passos.

## Como funciona

- `reservaNaAgenda`: ao criar uma reserva no site ou no RH, procura o evento diário com título exato `RESERVAS` e acrescenta uma linha à descrição. Não usa POST e nunca cria um evento.
- `reservaCanceladaNaAgenda`: ao editar, substitui a linha daquela reserva; ao cancelar, remove somente essa linha. A sincronização é disparada automaticamente pelo Firestore; **Tentar sincronizar** solicita nova tentativa quando houver erro.
- O identificador da reserva e a linha sincronizada ficam em `extendedProperties.private.rhCittaReservationLines` no próprio evento, para permitir editar/remover sem afetar as outras reservas.
- O botão **Importar** da tela Reservas lê do evento RESERVAS **só o que a equipe digitou**: as linhas
  escritas pelo RH (listadas em `rhCittaReservationLines`) são descontadas, porque essas reservas já existem
  no Firestore. Se o evento só tiver linhas do RH, a importação marca `onlyRhLines: true` e ele não aparece
  nem conta. Assim a mesma reserva não aparece duas vezes (tela Reservas, visão mensal, Reservas do dia da equipe).
- `lotacaoDaAgenda` (a cada 15 min, Cloud Scheduler): lê a agenda de hoje até a antecedência
  configurada, soma as pessoas das reservas digitadas à mão (mesma leitura da tela Reservas:
  "Total RH: N pessoas" se houver, senão a soma de "N pessoas" da descrição ou do título; sem quantidade = 0;
  linhas escritas pelo RH são descontadas; as reservas manuais do RH entram lidas do Firestore, porque
  não estão em `reservation_counts`) e grava
  `reservation_calendar_counts/{data}` `{date, people, reservations, updatedAt}`. Eventos criados
  pelo site ficam de fora (já estão em `reservation_counts`).
- Noite lotada (decisão do Ronan, 20/12/2026): o pedido do site é **aceito mesmo acima da lotação**
  (site + agenda). O formulário avisa ao escolher a data e a tela de pedido enviado repete o aviso:
  a equipe do boteco verifica a disponibilidade e confirma pelo WhatsApp. As regras não conferem mais a lotação.
  Uma reserva digitada na agenda leva até 15 min para contar no aviso.
- Precisa publicar as regras do Firestore e as funções (o script liga a API do Cloud Scheduler;
  até 3 tarefas por mês são grátis, usamos 1).

## Publicar de novo depois de mudar `functions/`

Mesmo comando do passo 2 (no Cloud Shell, dentro da pasta `rh-citta`, rode `git pull` antes).


## Acessibilidade nas reservas
A página pública e o cadastro manual do RH permitem informar se a equipe precisa preparar algum recurso de acessibilidade. Quando necessário, a observação curta (até 200 caracteres) é salva em `accessibilityNeeded` e `accessibilityNotes`, aparece destacada na lista de reservas e é incluída na descrição do evento do Google Calendar. O campo registra somente a adaptação operacional necessária (por exemplo, espaço para cadeira de rodas), sem solicitar diagnóstico ou informação médica.


## Reservas do dia para a equipe

- Na tela **Reservas** da Gestão, cada reserva ativa tem o controle **Definir mesa**. A mesa é opcional e pode ser preenchida ou alterada depois.
- A mesa é incluída na descrição do mesmo evento do Google Calendar; a integração atualiza o evento diário existente e não cria um compromisso novo.
- A Cloud Function `reservasEquipeAtualizadas` mantém `staff_reservations/{AAAA-MM-DD}` com somente nome, quantidade de pessoas e mesa. Reservas do site só aparecem depois de confirmadas; reservas canceladas/liberadas não aparecem.
- No painel do colaborador, o botão **Reservas do dia** abre a lista atualizada em tempo real. Colaboradores ativos só leem a projeção e não podem alterar mesas.
- A projeção não contém telefone, observações, acessibilidade nem dados financeiros. As regras do Firestore permitem somente leitura do documento diário para colaboradores ativos; a gravação é feita pelo Admin SDK da Cloud Function.
- Após publicar a versão, publique também `firestore.rules` e as Cloud Functions pelo procedimento desta página. Para preencher as reservas já existentes, edite/salve uma reserva do dia uma vez após a publicação da função.


## Quem escreve no evento RESERVAS

- **Equipe:** digita reservas à mão na descrição (uma linha por grupo, "Nome - N pessoas (obs)").
- **Cloud Function:** escreve, edita e remove a linha de cada reserva do site e de cada reserva manual do RH.
- **Navegador (tela Reservas):** só altera a parte digitada pela equipe (✎ de um grupo, quantidade de um evento
  importado). Antes de gravar, relê o evento, mantém as linhas do RH e usa `If-Match` (ETag): se o evento mudou
  no meio, a agenda recusa e o RH pede para importar de novo. Em reservas do site e manuais, o ✎ altera só o
  Firestore; a função reescreve a linha.
- A lógica de separação fica em `reservas-parse.mjs` (`manualDescription`, `manualPeople`, `onlyRhLines`,
  `mergeManualDescription`). **`functions/reservas-parse.mjs` é uma cópia idêntica**: o deploy envia só a pasta
  `functions/`, então a função não pode importar arquivos de fora dela. Um teste falha se as cópias diferirem.

- **Linha do RH mudada à mão no Google** (23/12/2026: três reservas do site apareceram em dobro): se o texto exato não está mais no
  evento, a linha com a mesma quantidade e o mesmo telefone (ou o mesmo nome, quando falta um dos telefones) ainda é da reserva do RH.
  Não conta de novo e, ao editar ou cancelar no RH, é ela que é trocada ou removida. Quantidade diferente continua aparecendo como outra
  reserva, para a gestão perceber a divergência. Telefone depois de "N pessoas" é observação do grupo, e a lista da equipe nunca mostra telefone.
- O importar automático também regrava quando o evento é o mesmo, mas a leitura do RH mudou (corrige cópias antigas em até 15 min).

Depois de publicar esta versão: rode `scripts/publicar-funcoes.sh` (funções) e, na tela Reservas, use
**Importar mês** nos meses com reservas para limpar as cópias antigas já importadas.

## Importar automático e Remover

- A cada 15 minutos, `lotacaoDaAgenda` também faz o **Importar**: para cada evento com "reserva" que não foi
  criado pelo RH, grava `reservations/{id do evento}` com só a parte digitada pela equipe. Só grava quando o
  evento mudou (`sourceUpdatedAt`), mantém quantidade corrigida (`peopleOverride`), mesas e chegada.
  Evento apagado na agenda: a cópia importada vira `cancelled`. Reservas do site e manuais nunca são tocadas.
  O botão **Importar** continua existindo para atualizar na hora.
- Na lista do dia, cada nome digitado na agenda é um cartão igual aos das outras reservas (23/12/2026), com o selo **Digitada na agenda**,
  e conta como uma reserva no número do dia. O evento só aparece, como **Conferir o evento**, se o total for diferente da soma dos nomes
  ou se houver texto sem quantidade.
- Reserva digitada na agenda: cada nome tem **Remover**, que apaga só aquela linha do evento RESERVAS no Google
  (relê o evento, mantém as linhas do RH, `If-Match`). Linha com vários grupos juntos é recusada: apagar no Google.
  Sem nomes reconhecidos, o botão é **Ocultar no RH** (o Google não muda); se o evento mudar depois, ele volta.

## Sem horário marcado (20/12/2026, refaz o PR 147)

- A página pública pede só a **data**. O cliente vê "vocês podem chegar **entre 17h e 20h**" (texto fixo em
  `ARRIVAL_WINDOW`, `reservas-publico.mjs`). Pedidos novos são gravados **sem** o campo `time`.
- Pedidos antigos que têm `time` continuam iguais: horário na lista, na confirmação, no lembrete e na linha da agenda.
- Regras: `time` deixou de ser obrigatório no `create` público; se vier, ainda precisa ser texto e estar em
  `reservation_public/config.times`. Nenhuma outra conferência mudou. A lista `times` fica guardada só para isso
  (o campo saiu da tela de configuração).
- Função: `isSiteReservation` aceita pedido sem `time`, então ele continua indo para a linha do evento RESERVAS
  (sem horário na linha). Sem publicar a função nova, pedido sem horário **não** vai para a agenda.
- Gestão: pedido a confirmar tem **Recusar pedido** e **Sugerir outra data**; reserva confirmada tem
  **Cancelar reserva**. Recusar e cancelar gravam `status: "cancelled"` (mesmo status de sempre, que a agenda,
  a lotação, a equipe e a visão mensal já tratam) mais `rejectedAt` ou `cancelledAt`, devolvem os lugares e
  mostram um aviso com o botão para mandar a mensagem pronta pelo WhatsApp (envio manual pela equipe).
- Ordem de publicação: **1)** regras do Firestore, **2)** funções (`scripts/publicar-funcoes.sh`), **3)** só então
  integrar na main (o Hosting publica sozinho). Regras e função novas aceitam pedidos com e sem horário, então
  publicá-las antes não muda nada para o site atual.

## Pedido para o próprio dia só até as 20h (24/12/2026)

- A partir das 20h (horário de São Paulo) o site não aceita pedido para o mesmo dia; as outras datas continuam abertas.
  À meia-noite o novo dia abre normalmente. Vale só para a página pública: a gestão continua lançando reserva manual a qualquer hora.
- O horário está em dois lugares que precisam ser iguais: `SAME_DAY_CUTOFF_HOUR` (`reservas-publico.mjs`, o aviso na página) e
  `reservationDateOk` (`firestore.rules`, a trava de verdade, que usa o relógio do servidor). As regras são publicadas à parte.

## Pedido a confirmar já aparece na agenda (20/12/2026)

- Pedido do site ainda não confirmado entra na linha com **⏳ aguardando confirmação**
  (ex.: `Ana - 2 pessoas (⏳ aguardando confirmação · WhatsApp 19988887777)`). Ao marcar como confirmada,
  a função troca a linha e o aviso some. Recusar/cancelar remove a linha.
- Se o dia ainda não tem evento RESERVAS, a função cria um (título `RESERVAS`, dia inteiro, "livre",
  ID fixo `rhcittareservas` + AAAAMMDD). Duas reservas do mesmo dia usam o mesmo evento. Se esse evento foi
  apagado na agenda, ele é restaurado na próxima reserva do dia. Um evento só com linhas do RH não conta
  na lotação nem é importado (as linhas do RH já estão no Firestore).
- Cuidado: se a equipe criar à mão outro evento RESERVAS no mesmo dia, ficam dois; a função usa o primeiro
  que a agenda devolver. Melhor escrever no evento que já existe.
- Remover uma reserva de um dia sem evento RESERVAS não faz nada (não há linha para tirar).



## Cadastro de clientes (22/12/2026)

- Menu lateral **Clientes** (Planejar) ou aba **Reservas › Clientes**, só para a gestão. A lista é montada ao abrir a aba, juntando pelo WhatsApp as reservas
  do site e as manuais dos últimos 12 meses. Não há função nem cópia: a coleção `customers/{telefone}` guarda só o que a
  gestão digita (nome, aniversário dia/mês, observações).
- Reservas manuais sem WhatsApp não entram. Grupos digitados na agenda entram quando têm telefone e foram marcados **Veio** ou **Não veio**, ou quando o telefone é posto à mão pela gestão.
- **Visita** = reserva marcada **Veio**, ou confirmada de dia passado sem marcação. **Não veio** não conta como visita e
  aparece como falta no cadastro.
- **Veio / Não veio** (lista do dia, reservas do site confirmadas e manuais do RH, no dia ou depois): grava
  `attendance` (`came` / `no_show`), `attendanceAt` e `attendanceBy` na reserva. O `status` continua `confirmed`, então agenda,
  lotação e Reservas do dia da equipe não mudam. Depois de marcar, os botões dão lugar a **✓ Cliente veio** ou **✕ Cliente não veio**, com **Desfazer**. Mudar a data da reserva manual limpa a
  marcação.
- **Grupos digitados na agenda** (23/12/2026) também têm **Veio / Não veio**, e **Pôr telefone** quando a linha não traz um número.
  Fica tudo em `guestInfo` da reserva importada, por nome do grupo: `{ attendance, attendanceAt, attendanceBy, phone, feedbackAskedAt }`.
  O evento do Google não muda e o importar automático preserva o campo. Sem telefone fica só a marcação na reserva. Mudar o nome da
  pessoa no Google perde a marcação e o telefone; mudar quantidade, ordem ou pôr o telefone na linha, não.
- O formulário do site dizia que os dados eram usados "só para esta reserva". O texto mudou, e os pedidos do site
  anteriores a `SITE_CUSTOMERS_SINCE` (`clientes.mjs`) ficam fora do cadastro. **Essa data deve ser igual ou posterior
  à publicação do texto novo.**
- **Excluir do cadastro** apaga nome, aniversário e observações e guarda só a data da exclusão, com o telefone como id.
  A pessoa volta apenas se fizer uma reserva nova. As reservas em si não são apagadas.
- Acesso: regra geral do RH em `firestore.rules` (colaborador e público não leem; testes em `tests/reservas-publico-rules.emulator.mjs`).
- Em **Reservas**, tocar no nome do cliente (site, manual do RH ou grupo da agenda) abre o cadastro dele. Sem cadastro, abre
  um novo já preenchido; o WhatsApp é obrigatório, porque é a chave. Sem WhatsApp na reserva, procura por nome igual e avisa.
  Se o grupo da agenda estava sem telefone, o WhatsApp do cadastro também fica na reserva dele; o nome continua o da linha no Google.
- **Salvar o cadastro a partir da reserva** (Ronan, 23/12/2026): em reserva manual ou do site, o WhatsApp que faltava ou mudou e o nome
  mudado no formulário também vão para a reserva, e a função troca a mesma linha na agenda, sem criar outra. Se o WhatsApp já é de um
  cliente, a reserva é ligada a ele e recebe o nome dele. Um aviso flutuante diz se o cadastro foi salvo (novo) ou atualizado, ou se falhou.
- Pedido do site anterior ao aviso novo só entra no cadastro se a gestão salvar; a tela lembra de perguntar ao cliente antes.
  Depois de salvo, as reservas antigas dele contam no histórico, nas visitas e em **Depois da visita** (Ronan, 23/12/2026).
- Em **Nova reserva**, digitar o nome de um cliente completa o WhatsApp quando só há uma pessoa com aquele nome.
- **Aniversários**: no topo de Clientes ficam os de hoje e os dos próximos 30 dias. No dia, o botão **Dar parabéns** abre o WhatsApp
  com a mensagem pronta (`birthdayMessage`), que a gestão confere e envia; nada sai sozinho e o RH não registra se foi enviada.
  A tela **Hoje** mostra um aviso quando há aniversariante, com uma consulta que só lê os cadastros daquela data. 29/02 vale
  28/02 em ano comum. A mensagem não promete brinde nem desconto. O formulário do site não pede a data: quem preenche é a gestão.
- **Depois da visita** (pedido do Ronan, 22/12/2026): no topo de Clientes ficam os clientes marcados **Veio** de ontem até 7 dias atrás. **Pedir opinião**
  abre o WhatsApp com a mensagem pronta (`followUpMessage`): agradece, pede a opinião por ali e deixa o link que abre direto a avaliação do Città no Google (`REVIEW_URL`). Nada sai sozinho.
  O toque grava `feedbackAskedAt` e `feedbackAskedBy` na reserva; **Não enviei** apaga os dois. O mesmo cliente não aparece de novo por 90 dias.
  O RH guarda só que o pedido foi aberto; a resposta fica na conversa do WhatsApp. A tela **Hoje** avisa quantos faltam.
  Regras do Google: pedir a todos do mesmo jeito (nunca só a quem gostou), sem brinde ou desconto em troca e sem pedir nota ou texto
  (https://support.google.com/contributionpolicy/answer/7400114). Não mudar a mensagem ou o filtro contra isso.

## Dia sem expediente (22/12/2026)

Em Reservas, na visão mensal (tocar no dia) ou no topo da visão diária, **Marcar sem expediente** fecha uma data só, com motivo
opcional que o cliente vê. **Voltar a abrir** desfaz.

- Fica em `reservation_public/config`, campo `closedDates: { "AAAA-MM-DD": motivo }`. É público: não escrever nada interno no motivo.
- O formulário do site recusa a data, e as regras do Firestore também (`reservationDateOk`).
- Calendário mensal mostra "Fechado"; o dia não conta como falta de equipe nem aparece no aviso de Hoje.
- Escala avisa e pede confirmação ao escalar ou repetir a semana; no "Fixo no mês" o dia fica de fora.
- Também aparece na agenda "RH Città — Freelancers" (ver AGENDA-FREELANCERS.md) e no site cittaboteco.com.br, que
  pergunta à função pública `diasFechados` (só datas de hoje em diante e o motivo; cache de 5 min). O site não lê o banco direto
  porque não tem App Check, e o Firestore exige o token.
- O Google (Maps e busca) não é atualizado pelo RH. O dia marcado mostra um lembrete com o botão **Abrir no Google**, que abre a
  busca do Città; com a conta dona do perfil, aparece "Editar perfil". Ao tocar em **Voltar a abrir**, o lembrete pede para apagar a
  data lá. O RH não sabe se isso foi feito, por isso o lembrete continua no dia marcado.
- Nada é cancelado sozinho: reservas e escalas que já existiam aparecem no aviso do dia para a gestão resolver.
- "Dias da semana fechados" segue igual e só vale para as reservas do site.
- **Salvar página** grava com `merge` para não apagar os dias marcados.
