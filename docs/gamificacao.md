# Gamificação — fase 1

Camada de engajamento na aba **Meta** do app do colaborador. **Não altera** nenhum cálculo de
pagamento, bônus, elegibilidade, horas ou presença. Toda a lógica nova está em `gamification.mjs`
(funções puras, testes em `gamification.test.mjs`).

## O que existe agora

| Peça | Onde | Dados |
|---|---|---|
| Card "Nossa meta" (%, barra, mensagem por faixa, status) | `loadEmployeeGoalSummary` (app.js) | `goal_public/{mês}.percent` (já existia, sem valores em R$) |
| Card "Seu bônus está em construção" (etapas) | `renderEmployeeBonusCard` | `goal_public` do mês atual e anterior + `goal_bonus_payments/{mês}_{employeeId}` (só o próprio) + horas do próprio ponto |
| Dica do dia por função + "Outra dica" | `loadEmployeeTip` / `pickTip` | `gamificationTips` (só ativas) + `employees.roles` |
| Painel "Dicas do dia" (criar, editar, ativar/desativar) | Admin › Metas coletivas | `gamificationTips` |
| Funções do colaborador | Admin › Equipe › Editar (e "Promover para equipe" copia as áreas do cadastro) | `employees.roles` (`garcom`, `bar`, `cozinha`, `fritadeira`) |

### Etapas do bônus (mapeadas ao processo real)

| Etapa | Quando aparece |
|---|---|
| Meta em andamento | mês atual abaixo de 100% |
| Meta alcançada (aguardando fechamento) | mês atual ≥ 100%, mês ainda aberto |
| Em conferência | mês anterior ≥ 100%, a pessoa trabalhou nele e o bônus ainda não foi marcado como pago |
| Aprovado | bônus marcado como pago na tela Pagar (`goal_bonus_payments.status == "paid"`) |

O sistema não tem um passo separado de "aprovação" antes do pagamento: o RH confere e marca
como pago na tela Pagar. Por isso "Aprovado" = pago. Se um dia existir um status de aprovação
separado, basta mapear em `bonusStage`.

### Dica do dia

- `tipsForRoles`: só dicas `active == true` cuja `targetRoles` tem uma função da pessoa ou `"todos"`.
  Sem função cadastrada → só as gerais. Nenhuma dica → o card não aparece.
- `pickTip`: determinístico, sem IA. Índice = dia (virada às 06h, igual ao ponto) + hash do
  employeeId + toques em "Outra dica". Muda todo dia e percorre a lista sem repetir.
- 22 dicas iniciais (`STARTER_TIPS`) são gravadas uma única vez quando o admin abre Metas e a
  coleção está vazia (ids `inicial-01…`).

### `gamificationTips/{id}`
`title, description, emoji, category, targetRoles[], active, createdAt, updatedAt, createdBy, updatedBy`

## Regras do Firestore (novas)

- `gamificationTips`: colaborador ativo lê só dicas ativas (consulta com `where("active","==",true)`);
  só admin cria/edita/desativa.
- `goal_bonus_payments`: colaborador ativo faz `get` apenas do id `{AAAA-MM}_{seu employeeId}`
  (inclusive inexistente, para saber que ainda não foi pago). Não lista, não grava.
- Nada mudou em `goals`, `goal_public`, `service_nights`, `daily_payments`, `employees`.
- Teste no emulador: 28/28 (script em `/mnt/project-files/gamificacao/teste-emulador-gamificacao.mjs`).

## Preparado para o futuro (NÃO implementado)

XP, níveis, ranking e premiação **não existem** nesta fase. A base comporta:

- `gamificationProfiles/{employeeId}`: `totalXp, currentLevel, updatedAt` — resumo derivado.
- `gamificationEvents/{employeeId}_{eventType}_{sourceId}`: `employeeId, eventType, sourceId,
  xpAmount, description, createdAt` — histórico auditável. O id determinístico evita pontuar
  duas vezes o mesmo evento (ex.: `emp1_tip_done_inicial-03_2026-12-11`).
- Regras sugeridas quando chegar a hora: colaborador cria só o próprio evento com `create`
  (nunca `update`/`delete`), `xpAmount` fixo pelo tipo validado na regra, perfil recalculado só
  pelo admin (ou Cloud Function, se um dia sair do plano grátis).
- XP fica 100% separado de `daily_payments`, `goal_bonus_payments` e do cálculo do bônus.
- Hoje essas coleções caem na regra "só admin" (catch-all), então nada vaza nem pode ser gravado
  pelo colaborador antes de ganharem regra própria.

## Diferenças entre o briefing e o sistema real (decisão: preservar o sistema)

- O briefing descreve o bônus como 50% igual + 50% proporcional às horas, e um bônus de
  presença. O sistema calcula `valor fixo por pessoa + adicional por hora trabalhada`
  (`buildGoalBonus` em payroll.mjs) e não tem bônus de presença. Nada foi alterado.
- O briefing cita Google Calendar/reservas: não foram tocados.
- Funções: o cadastro do colaborador não tinha função. Foi adicionado `employees.roles`
  (só o admin grava; o colaborador não consegue alterar).

## Fase 1.1 — recompensa animada (visual)

- Card de recompensa protagonista na aba Meta: presente em SVG inline (sem imagem externa),
  flutuando com halo pulsante, moedas e brilhos. A intensidade sobe por faixa
  (`gmTierClass`: start < 50 ≤ mid < 80 ≤ close < 100 ≤ done): mais partículas, halo mais forte e
  o presente balança perto de 100%.
- Percentual com contador animado (`counterValueAt`, termina sempre no valor real de `goal_public`)
  e barra dourada com brilho percorrendo.
- 100%: a tampa abre, raios de luz e confete (CSS, ~36 peças, removidas em 3,2 s). A comemoração
  roda **uma vez por pessoa e mês** (`localStorage` `rhCittaGoalCelebrated:{employeeId}:{mês}`);
  depois o presente já aparece aberto. Tocar no presente aberto repete o confete.
- Dica de hoje: entrada animada do cartão, ícone em medalha dourada, troca com deslizar em
  "Outra dica" sem recarregar.
- Só `transform`/`opacity` nas animações. Com "reduzir movimento" no aparelho: sem animação,
  sem confete, contador direto no valor final.
- Nenhuma regra do Firestore, cálculo ou dado novo.

## Nossa Conquista — fase 1 (visual)

- Card "MISSÃO COLETIVA": título por faixa (`missionHeadline`), presente que cresce com o %
  (`giftScale`) e moedas acumulando ao lado do presente, de 0 a 8 (`coinsFor`, 1 a cada 12,5%).
- Marcos 25% Primeiro passo · 50% Equipe forte · 75% Reta final · 100% Presente (`MILESTONES`).
  Marco alcançado fica aceso; o próximo pulsa. "Próximo prêmio: X%".
- Surpresa do marco: na primeira vez que a pessoa vê um marco aceso no mês, ele "estoura",
  aparece "🎉 Marco de X% desbloqueado" e um confete curto. Guardado no aparelho
  (`rhCittaMilestones:{employeeId}:{mês}`), então não repete a cada acesso.
- Frase final com quanto falta de verdade para o próximo marco (`nextMilestoneMessage`).
- Tudo a partir de `goal_public.percent`. Nenhum dado, regra ou cálculo novo.

## Nossa Conquista — fase 2 (reconhecimento)

- **Recado dos chefes**: `team_message/current` {text ≤ 160, signature ≤ 40, updatedAt, updatedBy}.
  Admin edita em Metas coletivas (com sugestões prontas e "Tirar recado"); aparece no topo da aba
  Meta (só quem tem essa aba: 6 meses de casa ou liberado) e, desde 23/12/2026, na **tela do Ponto de toda a
  equipe ativa**. No Ponto há um ✕ que esconde só aquele recado, naquele celular
  (`rhCittaRecadoFechado:{employeeId}`); salvar de novo faz voltar. Com `academyButton: true` (caixinha no
  formulário) aparece "Começar agora", que abre as Boas-vindas de quem não concluiu ou a Academia, e os outros
  convites do Ponto (boas-vindas, jogo, aula) esperam a pessoa fechar o recado. Regra: equipe ativa lê, só admin grava.
- **Calendário da conquista**: `goal_public/{mês}.days` = quanto cada noite somou em **% da meta**
  (`dailyGoalContributions`; nunca R$). Gravado junto com o realizado automático
  (`syncGoalRealizedFromService`), ao salvar a meta e ao abrir Metas coletivas. Metas no modo
  manual não têm dias. Mostra noites que somaram, as 3 maiores (⭐), hoje (virada às 06h) e
  "Último dia da missão" no fim do mês.
- **Álbum de conquistas** (histórico de `goal_public`, que o colaborador elegível já podia listar):
  Meta alcançada (≥ 100%), Equipe superou o desafio (≥ 110%), Mês de destaque (maior % entre os
  meses batidos, só mês fechado), Evolução consistente (3 meses seguidos ≥ 80%, só meses fechados).
  Medalha nova pisca uma vez (`rhCittaAlbum:{employeeId}` no aparelho).
- Ordem na aba Meta: Recado → Missão + marcos → Calendário → (Minha participação, fase 3) → Dica →
  Bônus → Álbum.

## Nossa Conquista — fase 3 (pessoal)

- **Minha participação** (só a própria pessoa vê; aparece para todo colaborador ativo):
  turnos no mês (noites com ponto), horas do ponto (só entradas com saída), escalas cumpridas
  (escalas não canceladas até hoje com ponto na mesma noite). Sem R$, sem comparação com colegas.
- Selos com critérios fixos (`buildParticipation`, `PERSONAL_BADGES`):
  - Presença consistente: ≥ 4 escalas no mês até hoje e ponto em todas.
  - Pontualidade: ≥ 3 escalas com horário e entrada até 10 min depois do início em todas.
  - Disponível para ajudar: ≥ 4 escalas confirmadas ("Vou") no mês.
- Dados: `time_entries` e `shifts` da própria pessoa (regras já existentes). Nada novo no Firestore.
- A aba Meta tem dois botões (Ronan, 11/12): **Meta coletiva** (Missão + marcos, Calendário, Álbum) e
  **Meta individual** (Minha participação, Seu bônus, Dica do dia). O Recado dos chefes fica acima
  dos botões. A escolha fica salva na sessão (`rhCittaMetaPane`). Surpresas e comemorações só rodam
  com o painel coletivo visível. Futuro XP pessoal entra no painel individual.
