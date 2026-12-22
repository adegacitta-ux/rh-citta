# Meu Checklist + XP + capivara: Fase 1 (MVP)

> "Aqui, ninguém precisa saber tudo. Mas todo mundo pode aprender alguma coisa nova e evoluir."

Visão completa e limites: `docs/GAMIFICACAO-CHECKLIST-ACADEMIA.md`. Regras permanentes: `CLAUDE.md`.

## O que entra nesta fase

- **Meu Checklist** (aba nova do colaborador): tarefas do turno conforme a função da pessoa, com toque para marcar, progresso e "+N XP".
- **Itens faltantes da cozinha**: anotados dentro da tarefa "Registrar itens faltantes". O RH marca "Ciente" ou "Providenciado". Não é controle de estoque.
- **XP ativo** e visível para o colaborador, creditado uma única vez por tarefa.
- **Capivara evolutiva** em 4 níveis, com comemoração única "Sua capivara evoluiu!".
- **Meu Desenvolvimento** (no botão Mais): capivara, nível, barra, medalhas e histórico de XP.
- **Academia Città** (no botão Mais): curso "Vinhos para Iniciantes" no ar (14/12). Veja `docs/ACADEMIA.md`.
- **Painel do RH › Checklists**: Hoje, Faltantes, Tarefas, XP e níveis, Histórico e Academia (em breve).

Tarefas **diárias** e **contínuas** estão preparadas no código (`type`, `dailyItemId`, `enabledTypes`), mas desligadas: `ENABLED_TYPES = ["shift"]`.

## Navegação do colaborador

Barra de baixo com 5 botões: **Ponto · Checklist · Ganhos · Agenda · Mais**.
O **Mais** abre: Meu Desenvolvimento, Academia Città, Meta e Mensagem (escolha do Ronan, 11/12).
As três áreas (Checklist, Desenvolvimento e Academia) são telas separadas.

## Coleções no Firestore

| Coleção | Id | Quem escreve | Conteúdo |
|---|---|---|---|
| `checklist_templates` | livre (`inicial-01…12` nas iniciais) | RH | title, description, type, moment, roles[], order, xpPoints (0–50), collectsMissing, required, active, archived, history[] |
| `checklist_items` | `t_{template}_{emp}_{s\|e}{turno}` | colaborador cria e conclui; RH corrige | cópia do modelo (snapshot) + workDay, turnSource, turnId, status, doneAt, doneBy, xpAwarded, corrections[] |
| `gamificationEvents` | `{emp}_{eventType}_{sourceType}_{sourceId}` | colaborador (task_completed) / RH (task_adjustment) | employeeId, eventType, sourceType, sourceId, points, reason, createdAt, createdBy, validatedBy, idempotencyKey, status |
| `gamificationProfiles` | `{emp}` | junto com cada evento | totalXp, lastEventId |
| `gamificationLevelUps` | `{emp}_{nível}` | colaborador, uma vez | level, totalXp (marca que a comemoração já foi mostrada) |
| `missing_items` | automático | cozinha cria; RH muda o status | name, workDay, turno, quem registrou, status (open/aware/provided), log[] |

O XP é guardado no servidor. Trocar de celular ou reinstalar o app não perde nada.

## Como as tarefas do turno são geradas

1. Quando o colaborador abre o Checklist, o app procura o turno de agora:
   - se o ponto está aberto, usa a escala daquela noite (ou o próprio ponto);
   - senão, usa a escala de hoje cuja janela (início −3 h até fim +2 h) inclui agora, depois a próxima e depois a última;
   - escalas canceladas ou recusadas são ignoradas.
2. Pega os modelos ativos da função da pessoa (`employees.roles`, ou modelos marcados "todos").
3. Cria cada tarefa com id fixo. Se já existe, nada muda, então não há duplicidade.
4. A noite segue `workDayKeyAt` (antes das 6h conta como a noite anterior).

Mudar ou desativar um modelo vale **só para as próximas tarefas**. As já criadas guardam texto e XP originais.

## Cadastro de tarefas (RH)

Painel › Checklists › Tarefas: criar, editar, escolher uma ou mais funções (ou todas), mudar o XP, reordenar (↑/↓), ativar/desativar, duplicar e arquivar.
Modelo que já gerou tarefas é **arquivado**, nunca apagado. Na primeira abertura, as 12 tarefas iniciais (3 por função) são criadas uma única vez.

## XP, níveis e capivara

- Ao concluir, uma única transação muda a tarefa para feita, cria o evento com os pontos gravados na tarefa e soma o saldo. As regras conferem as três coisas juntas.
- Concluir de novo não gera XP. Eventos não podem ser editados nem apagados.
- Não há desconto automático. O RH corrige com justificativa (XP e níveis › pessoa › Corrigir XP), e a correção vira um novo evento.
- **Correção de tarefa** (Hoje › pessoa):
  - **Reabrir** volta a tarefa para pendente, com motivo. O XP já ganho fica, e refazer não soma de novo.
  - **Não foi feita** cancela a tarefa, devolve o XP que ela deu e desconta os pontos dela, tudo na mesma transação (ver "Marcou e não fez").
  - Cada correção fica em `corrections[]` (quem, quando, motivo), e o colaborador vê o motivo.
- Níveis (desde 13/12/2026, com XP de horas): Filhote 0–199 · Aprendiz 200–749 · Parceiro 750–2.499 · Lenda do Boteco 2.500–7.999 · Ícone do Città 8.000+ (~1 ano vindo 4 noites por semana, ~38 XP por noite).
- A capivara é um desenho original em SVG, a mesma personagem em todos os níveis. Ela ganha broto, avental, cachecol com broche e coroa.
- A comemoração aparece uma vez por nível (registro em `gamificationLevelUps`) e respeita "reduzir movimento".
- XP não é dinheiro: não mexe em diárias, taxa, bônus, ponto nem elegibilidade. Um teste garante que o código do checklist não toca coleções financeiras.
- Não há ranking: o colaborador lê só o próprio saldo, e o RH vê todos.

## Segurança (firestore.rules)

- O colaborador só lê e cria as próprias tarefas. A tarefa precisa copiar exatamente um modelo ativo da função dele, para uma escala ou ponto dele.
- O horário de conclusão é o do servidor.
- O RH não muda dono, modelo nem XP gravado numa tarefa. Toda correção exige motivo e um registro novo em `corrections`.
- Ninguém apaga tarefas, eventos, saldos ou itens faltantes.
- Essas coleções ficaram fora do catch-all do RH, com regra própria.

## Aprovação do RH antes do XP (12/12/2026)

Pedido do Ronan: "Tem como eu avaliar antes de já liberar os pontos?"

- O colaborador toca na tarefa: ela vai para **"aguardando aprovação"** (`awaiting_review`) com o horário do servidor. **Não ganha XP** nessa hora; a tela mostra "⏳ Feita às HH:MM · aguardando aprovação (+N XP)".
- O RH vê no topo de **Checklists › Hoje** o bloco **"Para aprovar"** (todas as datas), por pessoa, com **"Aprovar todas"** ou ✓ / ✕ em cada tarefa. O **Hoje** do painel mostra "N tarefas do checklist para aprovar" e leva direto para lá.
- **Aprovar** (`confirmed`): numa transação, a tarefa grava `approvedAt/approvedBy/xpAwarded`, o evento `task_completed` (id fixo `{emp}_task_completed_checklist_{tarefa}`, `createdBy = validatedBy = RH`) e o saldo. "Aprovar todas" faz uma transação por tarefa (o saldo aceita um evento por vez).
- **Não aprovar** (✕): pede o motivo e a escolha entre descontar ou não (ver "Marcou e não fez"); a tarefa vira `cancelled` com `corrections[]`. O colaborador vê "✖ Não aprovada: motivo" e não pode remarcar. Sem XP a tirar (se a tarefa tinha XP de antes de ser reaberta, sai com ajuste auditável).
- Tarefa reaberta que já tinha XP: ao aprovar de novo, não soma.
- Regras: o colaborador **não cria mais evento de XP**; só passa `pending → awaiting_review`. Só o RH cria `task_completed`, conferido contra a tarefa (`awaiting_review` → `confirmed`, pontos = `xpPoints`, saldo somado no mesmo lote). O RH não consegue pular a aprovação marcando `done` sem XP.
- Tarefas antigas (`done`, XP já dado) continuam como estão, com Reabrir / Não foi feita.
- "Contestar" ficou de fora: com a aprovação antes, ninguém perde ponto depois, e o motivo aparece na tarefa.

## Testes executados (11/12/2026)

- `node --test`: **104/104** ok.
- 12/12 (aprovação): `node --test` **150/150**; emulador do checklist **111/111**; bônus 14/14, visibilidade da meta 25/25, gorjeta/desconto 24/24.
- Emulador do Firestore, `tests/checklist-rules.emulator.mjs`: **92/92** ok (11/12). Cobre modelos, geração, leitura, conclusão com XP, duplicidade, níveis, correções do RH (reabrir/não foi feita), faltantes e regressões.
  ```
  npm i -D firebase-tools @firebase/rules-unit-testing firebase --legacy-peer-deps
  npx firebase emulators:exec --only firestore --project demo-rh-checklist "node tests/checklist-rules.emulator.mjs firestore.rules"
  ```
- Scripts antigos com as regras novas: gamificação 28/28, trava do ponto 22/22, Nossa Conquista 35/35, feriados 6/6.
- Telas (Playwright com Firebase simulado): 360, 390 e 430 px, sem rolagem lateral (0 px). A comemoração não se repete ao recarregar. Os prints são evidência do PR e não fazem parte do código.

## Limitações conhecidas

- **Sem backend** (plano gratuito, sem Cloud Functions): a integridade do XP depende das regras. A pessoa ainda pode marcar sem fazer, e o RH corrige com "Não foi feita".
- **Offline**: marcar tarefa precisa de internet (como o ponto). Uma fila offline fica para o futuro.
- Tarefas diárias e contínuas, Academia, cursos, certificados, trilhas e ranking: fora desta fase.
- O teste em celular foi feito com Firebase simulado. Falta o teste real com a equipe.

## Publicar depois do merge (Ronan)

1. Firebase Console › Firestore › **Regras**: colar o `firestore.rules` do repositório e publicar.
2. **Índices**: nenhum novo.
3. Abrir o app e apertar Ctrl+Shift+R (no celular, fechar e abrir).
4. Na 1ª vez que o RH abrir Checklists, as 12 tarefas iniciais são criadas. Conferir as funções de cada pessoa em Equipe › Editar.

## XP de pontualidade (12/12)
- +1 XP automático quando o colaborador bate a **entrada** pelo celular de **terça a sábado entre 12h e 19h10** (Brasília, UTC-3; turno às 19h com 10 min de tolerância, igual ao selo "Pontualidade" da Meta). Aviso dourado no Ponto: "⏰ Parabéns por ser pontual! … Você ganhou +1 XP."
- Evento `gamificationEvents/{emp}_punctuality_punctuality_{AAAA-MM-DD}` (eventType/sourceType `punctuality`, `timeEntryId`, `validatedBy: null`) + saldo no mesmo lote. Um por noite.
- **Sem aprovação do RH**: as regras conferem o horário do servidor gravado na entrada (`entryAt`), o dono, `source == 'employee'`, dia da semana e a data do id. Entradas lançadas pelo RH não dão XP sozinhas (RH pode usar "Corrigir XP").
- Se a 1ª tentativa falhar (internet), tenta de novo ao abrir o Ponto com a entrada aberta; `localStorage rhCittaPontual:{id}` evita leituras repetidas.
- Horário fixo 19h (não usa o horário da escala). Constantes em `PUNCTUALITY` (xp.mjs) e na função `employeeCreatesPunctualityEvent` das regras: mudar nos dois.
- Testes: `node --test` 152/152; emulador do checklist 130/130 (19 novos de pontualidade).

## Enviar XP de reconhecimento (12/12)
- RH › Checklists › XP e níveis › "🎁 Enviar XP": pessoa, +5/+10/+20 XP ou digita outro valor (1 a 50), motivo (atalhos ou texto, 5–120 letras). Um toque envia.
- Evento `gamificationEvents/{emp}_recognition_admin_{nonce}` (eventType `recognition`, sourceType `admin`, 1 a 50 XP, createdBy = validatedBy = RH) + saldo no mesmo lote. Regra `adminCreatesRecognitionEvent`.
- O colaborador vê um aviso "🎁 Você recebeu +N XP!" com o motivo ao abrir o app (uma vez por envio neste aparelho, só dos últimos 14 dias; `localStorage rhCittaRecognitionSeen:{emp}`). No histórico aparece "🎁 Reconhecimento: motivo".
- Para tirar XP continua o "Corrigir XP" (com justificativa).
- Testes: `node --test` 154/154; emulador do checklist 143/143 (13 novos).

## Lista de compras da equipe (12/12/2026)
- Colaborador: Mais › Lista de compras (para todos os ativos, sem a trava de 6 meses). Anota o que falta; vê a mesma lista da equipe (evita pedido repetido; o app avisa "já está na lista"); tira o próprio item no ✕ enquanto está "Novo".
- RH: menu "🛒 Lista de compras" (e atalho no Hoje com a contagem; a antiga aba "Faltantes" do Checklists leva para lá). ✓ Comprado, Remover (status `cancelled`, fica no histórico), Desfazer, Copiar lista (texto para WhatsApp/notas).
- Usa a mesma coleção `missing_items` dos itens faltantes da cozinha (`turnSource: "compras"` para os pedidos da lista). Status: open (Novo), aware (RH viu/Ciente), provided (Comprado), cancelled (Removido).
- Regras: leitura para todo colaborador ativo; colaborador só cria em nome próprio e só pode passar o próprio item de open → cancelled. Ninguém apaga. Sem índice novo (consultas `status in` e `workDay in`).
- Lógica pura em compras.mjs (compras.test.mjs); tela em compras.js. Testes de regra em tests/checklist-rules.emulator.mjs.

## XP por hora trabalhada (13/12)
- +1 XP por hora completa de ponto fechado (6h45 → 6 XP), no máximo 12 por ponto. Automático, sem aprovação: o app do colaborador grava o evento `worked_hours` (fonte `attendance`, id `{emp}_worked_hours_attendance_{pontoId}`) ao registrar a saída, ou ao abrir o Ponto se o RH fechou o ponto ou a 1ª tentativa falhou (olha os pontos dos últimos 30 dias).
- As regras recalculam as horas com entrada e saída gravadas no ponto e só aceitam pontos com entrada a partir de 13/12/2026 (sem retroativo).
- Se o RH corrigir a saída depois, o XP já dado não muda; use "Ajuste" no XP se precisar.
- Aviso dourado no Ponto: "⏱️ Você ganhou +N XP pelas horas trabalhadas."

## Marcou e não fez: perde XP (22/12/2026)

Pedido do Ronan: quem marca como feita uma tarefa que não fez perde XP, em vez de só deixar de ganhar.

- **Para aprovar › ✕** abre o motivo e dois botões: **Não fez: tirar N XP** (N = pontos da tarefa) e **Só não aprovar** (sem desconto, para engano ou dúvida).
- **Não foi feita** numa tarefa já aprovada tira o XP que ela deu **mais** os pontos dela, para o resultado ser igual (−N) ao de quem foi pego na aprovação.
- **Repetição** (ideia aceita pelo Ronan em 22/12, no lugar de um redutor nos dias seguintes): 2ª vez em 30 dias desconta o **dobro**; da 3ª em diante, o **triplo**, e a gestão recebe o alerta **"Converse com …"** (Checklists › Hoje e painel Hoje) até tocar em "Já conversei" (`app_settings/checklist.talked`).
- "Vez" é a noite de trabalho: várias tarefas da mesma noite contam como uma vez. Contam só as descontadas por esta regra (`corrections[].strike`), nunca as antigas.
- **Explicação**: o evento guarda `detail` (tarefa, noite, motivo, pontos, vez). O aviso e o "Entenda o desconto" do histórico de XP mostram o que houve, a conta e o que acontece se repetir.
- **Capivara triste** por 24 horas depois de um desconto (aviso, Checklist e Meu Desenvolvimento).
- O saldo nunca fica negativo: se a pessoa tem menos XP que o desconto, zera.
- Sempre é o RH que decide, com motivo. Nada é automático, e tarefa não marcada continua só sem ganhar.
- Fica em `corrections[].xpRemoved` na tarefa e num evento `task_adjustment` ("Tarefa não feita: …"). Usa as regras que já existiam; não há regra nem função nova. Não vale para tarefas recusadas antes desta mudança.
- O colaborador vê "✖ Não aprovada: motivo · −N XP" e o desconto no histórico de XP.
- **Aviso de penalidade**: ao abrir o app, "Você foi penalizado(a): −N XP" com o motivo, uma vez por desconto neste aparelho (`localStorage rhCittaPenaltySeen:{emp}`, últimos 14 dias, só descontos a partir de 22/12/2026 16h30). Vale para todo desconto do RH, também os de "Retirar XP" e "Corrigir XP".
- **Aviso no celular** (função `xpNoCelular`): mesmo desconto, para quem ativou os avisos, sem o motivo na tela bloqueada. Precisa publicar as funções.
- Testes: `node --test` 430/430; emulador do checklist 194/194; telas no emulador em 360, 390 e 430 px.
