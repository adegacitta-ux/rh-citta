# Academia Città (fase 2, primeira versão)

- **Onde**: colaborador › Mais › Academia Città. RH › menu lateral › Academia (tela própria, abaixo de Checklists): cursos, aulas, vídeo, perguntas, prévia ("ver como a equipe vê") e quem já fez.
- **Conteúdo no Firestore**: `academy_courses/{id}` (nome, frase, ícone, situação Rascunho/Publicado/Arquivado, ordem) e `academy_lessons/{id}` (curso, ordem, título, resumo, minutos, XP 1–100, vídeo do YouTube, texto, perguntas com 4 alternativas + certa + dica, visível ou escondida). Só o RH grava; a equipe lê só curso publicado e aula visível; ninguém apaga (arquivar/esconder).
- **Curso inicial**: "Vinhos para Iniciantes" (`academia-curso.mjs`) é importado sozinho na primeira vez que o RH abre a Academia no menu lateral, com os mesmos ids de aula (progresso e XP de quem já fez continuam valendo).
- **Curso "Boas práticas na cozinha e no salão"** (`academia-curso-boas-praticas.mjs`, dez/2026): 4 aulas sem vídeo, 10 perguntas cada, 50 XP por aula. Entra uma vez como **Rascunho** quando o RH abre a Academia (só se o id `curso-boas-praticas` ainda não existe); o RH revisa e publica pela tela.
- **Curso "Atendimento e vendas"** (`academia-curso-atendimento-vendas.mjs`, 23/12/2026): 4 aulas, 10 perguntas cada, 50 XP por aula, conteúdo geral de bar, restaurante e wine bar. Também entra uma vez como **Rascunho**. A prova fica mais difícil de aula em aula. As perguntas mais difíceis do mapa de fases estão em `functions/chefao-perguntas-vendas.mjs` e só passam a valer quando `chefao-perguntas.mjs` importar esse arquivo.
- **Correção de texto em curso pronto**: ao abrir a Academia, o RH recebe o texto novo só nas aulas de curso ainda Rascunho que ninguém editou (`staleDraftLessons`). Aula editada ou curso publicado não muda sozinho. Exemplos dos cursos usam o cardápio e a programação do Città.
- **Curso "Etiquetas na geladeira"** (`academia-curso-etiquetas.mjs`, 23/12/2026): 2 aulas, 10 perguntas cada, 50 XP por aula. Curso separado, e não aula nova em Boas práticas, para não tirar a conquista de quem já concluiu. Entra uma vez como **Rascunho**. Base: RDC 216/2004 e, em SP, Portaria CVS 5/2013 (até 31/01/2027) e CVS 3/2026 (a partir de 01/02/2027, adiada pela CVS 9/2026); onde divergem, a aula usa a mais rígida. A norma não diz como contar os dias: o curso conta o dia do preparo como dia 1.
- **Correção da aula 2 de Boas práticas**: ao abrir a Academia no RH, `fixBoasPraticas` troca na aula já gravada só três trechos antigos (geladeira 5 → 4 °C, cozimento 70 → 75 °C, preparados 5 → 3 dias). Trecho que o RH editou fica como está; perguntas, XP e progresso não mudam.
- **Etiqueta desenhada no texto da aula**: linhas seguidas `| Campo: valor` viram uma etiqueta.
- **Importar curso por arquivo** (24/12/2026): RH › Academia › "Importar curso". Para conteúdo que não pode ficar neste repositório, que é público, como receitas e medidas da casa. O arquivo `.json` (`{tipo:"rh-citta-curso", versao:1, course, lessons}`, perguntas com `correct`) vai do aparelho do RH direto para o Firestore, com as mesmas regras de sempre; o gabarito vai para `academy_keys`. Entra sempre como **Rascunho**. Importar de novo troca o rascunho (com confirmação); curso publicado ou arquivado não é tocado. Aula que saiu do arquivo continua no rascunho: esconder pela tela. **Não commitar esses arquivos aqui.**
- **Regras** (`academia.mjs`, testes em `academia.test.mjs`): aulas abrem em ordem; vídeo libera a avaliação com 80% assistido (segundos realmente tocados; sem player, "Abrir no YouTube" + "Já assisti"); 5 perguntas sorteadas de 10; passa com 80%; 3 tentativas e pausa de 24 h; só dicas de revisão, sem gabarito.
- **XP**: aula aprovada = evento `academy_lesson` (id `{emp}_academy_lesson_training_{aula}`), uma vez por aula, no mesmo saldo da capivara. Os pontos são o XP da aula no Firestore (a regra confere com `academy_lessons/{aula}.xp` e exige aula visível). Mudar o XP depois não altera o que já foi ganho.
- **Dinheiro**: desligado. A Academia vale só XP e conquistas (medalhas calculadas no aparelho). Ligar recompensa em dinheiro é outra entrega, sem retroativo.
- **Dados**: `academy_progress/{employeeId}` (um documento por pessoa: vídeo assistido e tentativas; guarda as últimas 20 por aula). Só a pessoa grava; RH só lê; ninguém apaga.
- **Limite conhecido**: a correção é feita no aparelho (a alternativa certa vem junto com a aula). Quem mexer no código consegue no máximo o XP das aulas visíveis, uma vez cada. Antes de ligar dinheiro, a correção precisa ir para o servidor.
- **Nova aula/curso**: pela tela do RH, sem código. Mínimo 5 perguntas por aula (sorteamos 5).
- **Teste das regras**: `node tests/academia-rules.emulator.mjs firestore.rules` (emulador do Firestore na porta 8080).

## Quem vê a Academia (14/12/2026)
- Liberada para **todos**, sem depender de tempo de casa (Ronan, 14/12; antes era só para 6+ meses).
- Antes, a pessoa conclui **Mais › Boas-vindas** (botão "Concluir boas-vindas"). A data fica em `academy_progress/{id}.welcomeDoneAt` (ms); as regras não deixam trocar nem apagar depois. É só ordem de passos: não vale XP nem dinheiro e nunca trava o Ponto.
- Quem ainda não concluiu vê na Academia "Primeiro, as boas-vindas" e, no Ponto, o aviso "👋 Novo por aqui?" (some ao concluir ou no ✕).

## Correção no servidor e R$ por aula (dez/2026)

- A prova é corrigida pela função `academiaCorrigir` (`functions/academia-servidor.mjs`), não mais no celular. O gabarito fica em `academy_keys/{aula}` (só o RH lê); as aulas públicas não têm mais `correct`.
- Ao abrir a Academia no painel do RH pela primeira vez depois do deploy, o app move o gabarito das aulas para `academy_keys` (uma vez).
- Resultado oficial: `academy_results/{pessoa}` (só a função grava; a pessoa lê o próprio). O app junta com `academy_progress` (vídeo, boas-vindas, aprovações antigas).
- XP da aula agora é criado só pela função (evento `academy_lesson`, mesmo saldo do checklist).
- Recompensa: `app_settings/academia` {moneyOn, perLesson ≤ R$10}, ligada/desligada no card "Recompensa" do RH. Aula aprovada com a recompensa ligada gera `pay_adjustments/academia_{pessoa}_{aula}` (kind `academy`), uma vez por aula, na noite de trabalho (antes das 6h = noite anterior); se o dia já foi pago, vai para o dia seguinte. Aparece nos Ganhos e soma no Pagar.
- Sem retroativo: aulas aprovadas antes (só em `academy_progress`) não geram R$.
- Publicação: regras do Firestore + `bash scripts/publicar-funcoes.sh` no Cloud Shell.

## Boas-vindas editáveis (dez/2026)
- RH edita em Academia › Boas-vindas › "Editar boas-vindas" (título, abertura, partes, primeiros passos, texto do botão). Prévia "Ver como a equipe vê".
- Fica em `app_settings/boasvindas` (todos leem; só o RH grava). Sem documento, vale o texto padrão de `boas-vindas.mjs`. "Voltar ao texto padrão" regrava o padrão.
- Mudar o texto não pede para ninguém concluir de novo.

## Cartão "Continuar aula" no Ponto (22/12/2026)
- Abaixo do ponto, convida para a próxima aula liberada ("Que tal 5 min de aula?") e abre direto nela. Os minutos, o XP e o R$ são os da aula, cadastrados pelo RH.
- Escolha (`nextLesson` em `academia.mjs`): curso em que a pessoa mexeu por último; se nenhum começou, o primeiro da ordem. Vídeo já assistido vira "Falta só a avaliação".
- Não aparece: antes de concluir as boas-vindas (vale o aviso "Novo por aqui?"), com tudo concluído, com a aula em pausa de 24 h ou se a leitura falhar. O ✕ esconde até o dia seguinte, naquele celular (localStorage).
- Só curso Publicado entra. Sem coleção nem regra nova; a leitura é a mesma da tela Academia, feita ao abrir o app e reaproveitada por 30 min.
- Lembrete semanal no celular para quem parou no meio: `docs/AVISOS-XP.md`.

## Armadura da capivara (23/12/2026)
- Cada conquista na Academia veste uma peça na capivara: **Capa de Guardanapo** (aula Atendimento à mesa), **Escudo de Tampa** (curso Boas práticas), **Espada Saca-Rolhas** (curso Vinhos). As três juntas viram a **Capivara Lendária**, dourada, com elmo e peitoral.
- Regra em `capivara-pecas.mjs`, desenho em `capivara.mjs`. Aparece no Checklist, em Meu Desenvolvimento, no cartão "Armadura" da Academia e na tela de aula aprovada.
- Só enfeite: não vale XP nem dinheiro. Nada é gravado e não há regra nova; a peça sai das aulas já aprovadas, então quem já concluiu ganha na hora e o desconto de XP não tira peça.
- Aula nova no curso, ou curso arquivado, não tira a peça. Curso novo não muda a Lendária; se quiser peça nova, ela entra em `PIECES`.
- As peças se somam ao nível: a capa troca o lenço e a capa do nível, e a Lendária troca também avental, folhinha e coroa.
- **Elmo de Escorredor** (prateado): 4 semanas seguidas de ofensiva (abaixo). Não faz parte da Lendária, que continua sendo capa + escudo + espada. O elmo ainda não aparece no desenho da batalha.

## Chefão da semana e mapa de fases (23/12/2026)
Jogo da Academia pedido pelo Ronan: a capivara luta em turnos, e a resposta certa é o ataque. As batalhas **não dão, não tiram e não gastam XP nem R$**, e perder não trava aula nenhuma.
- **Arquivos**: regras puras em `chefao-regras.mjs` (cópia igual em `functions/`), batalha em `functions/chefao-servidor.mjs` (função `chefaoBatalha`), tela em `chefao.js`, mapa em `chefao-mapa.js`, pixel art própria em `chefao-arte.mjs`. Testes: `chefao.test.mjs`, `functions/chefao-servidor.emulator.mjs`, `tests/chefao-rules.emulator.mjs`.
- **Batalha**: 5 perguntas, 3 de energia. Acerto tira 10; o 3º seguido é crítico (20). Erro custa 1 de energia e mostra só a dica. O Escudo de Tampa segura o primeiro golpe.
- **Perguntas só de aulas em que a pessoa já passou**: aqui se sabe na hora se acertou, e isso não pode revelar o gabarito de prova que ainda vale XP e R$. As respostas ficam em `academy_battles`, que ninguém lê pelo app.
- **Chefão da semana**: a vida é da equipe toda (`academy_boss/{segunda-feira}`): 60 por pessoa que já passou em alguma aula, mínimo 120. Chega segunda às 6h e vai embora na noite de domingo. Fugiu? Volta com +25% de vida. Uma batalha por dia, com o ponto fechado. Aberto a todos, sem trava de força. O documento da semana nasce na primeira batalha.
- **Mapa**: cada curso publicado é um mundo e cada aula é uma fase. Aula aprovada abre a batalha dela contra um capanga (vida 40), sem limite de tentativas. Fases conquistadas em `academy_phases/{pessoa}`.
- **Força = XP total**: soma +2 por golpe a cada nível da capivara. Fase 1 é livre, fase 2 pede 100, fase 3 pede 200, até 500. Fase em que a pessoa já entrou não tranca de novo se ela perder XP.
- **Dificuldade**: fase 1 usa a prova da aula; a 2, duas da aula e três de `functions/chefao-perguntas.mjs`; da 3 em diante, só as difíceis. Curso novo sem perguntas ali usa as da própria aula.
- **Treino e XP turbinado** (Ronan, 23/12): 3 perguntas contra um monstrinho, 2 acertos vencem. Por 48 h, tarefas do checklist e aulas valem **+20%** de XP. Treinar de novo reinicia o prazo, sem somar outro bônus. Vale a hora em que a tarefa foi feita, não a da aprovação. Descontos, ajustes, reconhecimento, horas e pontualidade ficam de fora. A função `xpTurbinado` (`functions/xp-turbinado.mjs`) grava um evento `training_bonus` por evento de XP e soma o bônus em `xpAwarded` da tarefa, então a correção do RH devolve tudo. Valores em `BOOST` (regras). XP não influencia pagamento, meta nem bônus.
- **Cozinha explorável** (Ronan jogou a prévia e aprovou, 23/12): entrada pelo cartão do treino ("Entrar na cozinha"). A capivara anda por setas, toque ou teclado, fala com a cozinheira, lê oito dicas nos móveis e encosta na Baratinha para começar **o mesmo treino** de cima; não há regra, coleção nem função nova. "Treinar direto" segue como atalho. Arquivos: `cozinha.js` (sala, caminhos, toque) e `cozinha-arte.mjs` (desenhos). As descobertas valem só para a visita; o aparelho lembra apenas se a pessoa já falou com a cozinheira. As dicas repetem o que as aulas dizem: mudou a aula, conferir `THINGS`. É uma sala só, de propósito.
- **Crescer sem parar**: curso publicado vira mundo novo sozinho; perguntas difíceis do curso entram em `chefao-perguntas.mjs`. Níveis da capivara: `LEVELS` (`xp.mjs`), `FORCE_LEVELS` e as regras do Firestore, juntos.
- **Chefão novo**: entrada em `BOSSES` (regras, nas duas cópias) e desenho em `BOSS_ART`. Hoje: Barata Gigante, Rato do Estoque e Rolha Maldita, nessa ordem; derrotado, a semana seguinte traz o próximo. Chefão novo também precisa de dica em `pragario.mjs`.
- **Publicação, nesta ordem**: 1) funções (`bash scripts/publicar-funcoes.sh`); 2) regras do Firestore; 3) merge (publica o site). Sem as regras, o cartão e o mapa simplesmente não aparecem. Voltar atrás: reverter o merge; as coleções novas não afetam mais nada.

### Capivara Città, "O primeiro dia" (24/12/2026)
Jogo educativo no boteco, pedido pelo Ronan: a capivara vive o primeiro dia de trabalho. É a primeira etapa de juntar os jogos em um só; na segunda, o boteco vira o mapa e as aulas viram missões.
- **Arquivos**: `primeiro-dia.js` (jogo, em tela cheia num `<dialog>` com shadow root, para o CSS e os ids não se misturarem com os do app), `primeiro-dia-dados.mjs` (mapa, missão, perguntas e falas com dados; testado em `primeiro-dia.test.mjs`) e `primeiro-dia-arte.mjs` (desenhos). O cartão e a ligação com o app ficam em `academia.js` (`dayCard`, `openDay`).
- **Aberto a todos**, até antes das boas-vindas e da primeira aula. O nome vem do cadastro de quem entrou.
- **Pontos do jogo não são XP** e não contam como aula. O progresso fica só no aparelho (`rhCittaPrimeiroDia:{pessoa}`); trocou de celular, recomeça.
- **Passagem da adega** (porta ao lado do neon, no salão): no boteco a capivara usa o avental; na passagem ela veste as peças que a pessoa já conquistou, enfrenta o **mesmo** Chefão da semana do cartão (mesmas regras: uma aula aprovada, uma batalha por dia, ponto fechado) e volta de avental. Quem cuida da adega explica qual aula ou curso libera cada peça e leva ao curso. Nada se compra: peça só sai de aula (o elmo, da ofensiva).
- **Treino na cozinha do boteco** (o "farmar"): depois de lavar as mãos pela primeira vez, a Baratinha passeia pela cozinha. Encostou, o jogo pergunta se a pessoa quer treinar e abre **o mesmo treino** (`treino: true` no servidor): 3 perguntas, +20% de XP em tarefas e aulas por 48 h, só para quem já passou em uma aula. A cozinheira explica e diz quantas horas restam. O cartão do treino segue na Academia como atalho.
- **Elmo de Escorredor** agora aparece também na batalha (`elmo` em `mountBattle`). É só desenho e vem do app, porque a ofensiva não é calculada no servidor.
- **Dados reais nas falas**: o Ronan comenta quanto falta para a meta coletiva (`goal_public`, que as regras só mostram a quem tem acesso) e o colega do bar comenta o XP do checklist da própria pessoa nos últimos 7 dias. Sem o dado, a fala não aparece. Uma leitura a cada 30 minutos, no máximo.
- **Escala no celular da capivara é de faz de conta**: não lê nem grava a escala.
- **Personagens reais**: Kátia e Ronan, a pedido dele. Fotos são só referência e não entram no repositório, que é público, assim como receitas e medidas da casa.
- **Regras e funções**: nada novo a publicar. Voltar atrás: reverter o merge.

### Dupla contra o chefão (23/12/2026)
- **Convite**: na Academia, "Convidar um colega". Vale 24 h; recusar não tem consequência; o mesmo colega pode ser chamado uma vez por dia. Um convite ou dupla por pessoa. A lista mostra só nome curto ("Ana S.") de quem já usa a Academia, e quem está ocupado.
- **Prazo**: 48 h depois do aceite, sem passar de segunda às 6h, quando o chefão vai embora. Cada um faz a sua batalha normal (uma por dia, com pelo menos um acerto).
- **Golpe em dupla**: quando o segundo termina, o dano das duas batalhas bate de novo no chefão. Passou do prazo, só o golpe em dupla se perde. Uma dupla completa por semana.
- **Somar forças**: com a dupla no prazo, uma fase em que faltam até 100 XP abre com a força dos dois. O XP do colega nunca aparece. Fase aberta não tranca de novo.
- **Avisos no celular**: convite, aceite, "agora é você" e golpe em dupla, só para quem ativou avisos. Nada de lembrete automático; o prazo aparece na tela.
- **Dados**: campo `duo` em `academy_phases/{pessoa}` dos dois, gravado só pela função na mesma transação (`functions/chefao-dupla.mjs`). Sem coleção nem regra nova. Não mexe em XP, dinheiro ou ponto. Valores em `DUO` (regras).
- **Publicação**: só a função `chefaoBatalha`, antes do merge. Voltar atrás: reverter o merge.

### Banner do jogo no Ponto (23/12/2026)
- Anuncia o jogo uma vez para cada pessoa, abaixo do ponto, com botão que abre a Academia. Enquanto está aberto, o cartão "Continuar aula" espera.
- Conta como visto depois de 1 segundo na tela, ou ao tocar em ✕ ou no botão. Quem já mexeu no jogo não vê. Sem boas-vindas concluídas, espera.
- "Visto" fica no celular (localStorage). Quem trocar de aparelho sem nunca ter jogado pode ver mais uma vez. Sem coleção nem regra nova.

### Pragário, o álbum das pragas (23/12/2026)
- Álbum na Academia com 9 pragas: 3 chefões, 5 capangas e a Baratinha do treino. A que falta aparece como sombra, com o que fazer para derrotar; a derrotada mostra o desenho e uma dica curta tirada das aulas.
- Capanga entra ao vencer a fase daquela cor, em qualquer curso; Baratinha, ao vencer um treino; chefão, quando a pessoa acertou ao menos um golpe na semana e a equipe derrotou ele.
- Lista e dicas em `pragario.mjs`. O único dado novo é `helped` ({semana: chefão}) em `academy_phases/{pessoa}`, gravado pela função no primeiro acerto de cada batalha. O resto sai do que já existia. Sem regra nova, sem XP nem dinheiro.
- Quem lutou antes desta versão entra na conta a partir da próxima batalha.
- **Publicação**: função `chefaoBatalha` antes do merge.

## Capivara na aula e ofensiva (23/12/2026)
- **Capivara**: entra pelo canto na metade da aula (texto ou vídeo, uma vez por abertura) e na prova quando faltam 2 perguntas; sai sozinha em 7 s ou com um toque. No resultado ela comemora ou anima. Na prova ela **não diz se a resposta está certa**: a correção é só no fim, para não revelar o gabarito que vale XP e R$.
- **Ofensiva** (`ofensiva.mjs`): semanas seguidas, de segunda 6h a domingo, com uma aula aprovada ou um treino vencido. Não vale XP nem R$. É calculada na hora, com o que o servidor gravou: `passedAt` das aulas e `academy_phases/{pessoa}.trained` (`{segunda-feira: hora}`, gravado pela função `chefaoBatalha`). Treinos anteriores a esse campo são lidos de `boosts`.
- **Casa fechada**: semana com 3 dias ou mais marcados como sem expediente em Reservas não quebra a sequência; se a pessoa estudar nela, conta. Se a leitura dos dias falhar, a ofensiva não aparece.
- **Publicação**: função `chefaoBatalha` primeiro, depois o merge. Sem regra nova. Voltar atrás: reverter o merge.
