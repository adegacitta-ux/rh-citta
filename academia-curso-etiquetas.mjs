// Academia Città — conteúdo do curso "Etiquetas na geladeira".
// Mesmo formato de academia-curso.mjs, mais "| Campo: valor" (linhas seguidas viram uma etiqueta desenhada).
// Base: RDC 216/2004 da Anvisa (4.8.6 e 4.8.18) e, em São Paulo, Portaria CVS 5/2013 (vale até 31/01/2027) e Portaria
// CVS 3/2026 (a partir de 01/02/2027, adiada pela CVS 9/2026), arts. 37 a 46, 52, 53 e 66. A casa fica em Limeira/SP.
// Onde as normas divergem, a aula usa a mais rígida, então serve antes e depois de fevereiro.
// A norma não diz como contar os dias: aqui o dia do preparo é o dia 1 (o jeito mais seguro).
// Conteúdo INICIAL: entra no Firestore como RASCUNHO quando o RH abre a Academia; o RH revisa e publica.
export const COURSE_ETIQUETAS = {
  id: 'curso-etiquetas',
  title: 'Etiquetas na geladeira',
  subtitle: 'O que escrever, até quando usar e quando descartar',
  emoji: '🏷️',
};

export const LESSONS_ETIQUETAS = [
  {
    id: 'et-etiqueta',
    order: 1,
    title: 'A etiqueta certa',
    summary: 'O que precisa de etiqueta e o que escrever em cada caso, com exemplos preenchidos.',
    minutes: 5,
    xp: 50,
    content: `## Por que etiquetar
Olhando um pote, ninguém sabe se ele é de ontem ou da semana passada. A etiqueta responde isso na hora, protege o cliente e é **exigida pela vigilância sanitária**. Alimento com a validade vencida, rasurada ou sem validade **não pode ser usado nem ficar guardado**.

## O que leva etiqueta
- O que foi **aberto** e não acabou.
- O que **saiu da embalagem original** e foi para pote, saco ou bandeja.
- O que foi **preparado ou adiantado na casa**: molho, costela desfiada, queijo cortado, rúcula lavada.
- O que está **descongelando**.

Produto fechado, na embalagem original, já tem o rótulo do fabricante. Não cubra a validade dele.

## Os três dados que nunca faltam
1. **O que é**: "molho de tomate", e não só "molho".
2. **A data** em que foi aberto, preparado ou começou a descongelar.
3. **Usar até**: a data de validade, já calculada.

> Escreva dia, mês e ano, com letra legível e caneta que não borra. "Terça" não serve: terça de qual semana?

## Preparado na casa
| Produto: Costela desfiada (cozida)
| Preparado em: 10/01/2027
| Usar até: 12/01/2027

## Aberto, na embalagem original
Vale o prazo que o fabricante dá para **depois de aberto**. Neste exemplo, o rótulo diz "após aberto, consumir em 5 dias".
| Produto: Requeijão
| Aberto em: 10/01/2027
| Usar até: 14/01/2027

## Saiu da embalagem original
Aqui entram mais três dados: **marca**, **fornecedor ou fabricante** e **como guardar**. Sem a embalagem, essa informação se perde.
| Produto e marca: Provolone cortado, Marca Exemplo
| Fabricante: Laticínio Exemplo
| Guardar: na geladeira, até 4 °C
| Passado para o pote em: 10/01/2027
| Usar até: 12/01/2027

## Descongelando
A data é a do **início** do descongelamento.
| Produto: Linguiça cuiabana crua
| Descongelando desde: 10/01/2027
| Usar até: 11/01/2027

## Onde colar
- No **pote**, e não só na tampa: tampa troca de lugar.
- Virada para a frente, para ler sem tirar nada da geladeira.
- Pote esvaziou? **Tire a etiqueta velha** antes de lavar. Nunca cole uma nova por cima.

>> Você abriu a peça de provolone para a tábua de frios, cortou metade e guardou num pote. A etiqueta vai no pote na mesma hora, com marca, fabricante, como guardar, a data de hoje e até quando usar. O que ficou na embalagem original também ganha a data em que foi aberto e o novo "usar até".`,
  },
  {
    id: 'et-prazos',
    order: 2,
    title: 'Até quando usar',
    summary: 'Os prazos da geladeira e do freezer, como contar os dias e a conferência de todo turno.',
    minutes: 6,
    xp: 50,
    content: `## Quem manda no prazo
1. **Produto de fábrica**: o que o fabricante diz no rótulo, inclusive o "após aberto".
2. **Preparado na casa, ou rótulo que não informa**: a tabela abaixo.

Se a casa definir um prazo **menor**, vale o da casa. Maior, nunca.

## Tabela da geladeira
Com a geladeira a **4 °C ou menos**:
- **2 dias**: linguiça crua, carne moída crua, carne crua temperada e o que leva maionese.
- **3 dias**: comida cozida (molho, costela desfiada), carne crua sem tempero, queijo e salame fatiados, preparo com leite ou queijo.
- **3 dias**: tomate, rúcula, frutas e legumes já higienizados, cortados ou descascados. Estes podem ficar a até 5 °C.

Peixe e camarão são mais delicados: pedem **2 °C**. Crus duram 3 dias; cozidos, só **1 dia**.

> Misturou ingredientes? Vale a data de quem vence **primeiro**. Costela até dia 12 com requeijão até dia 14: a mistura vai até dia 12.

## Como contar os dias
O dia em que você preparou ou abriu é o **dia 1**. Assim ninguém passa do prazo.
- Molho feito no dia **10**, prazo de 3 dias: 10, 11 e 12. Usar até o dia **12**.
- Linguiça crua aberta no dia **10**, sem prazo no rótulo, 2 dias: 10 e 11. Usar até o dia **11**.

## No freezer
- Mais frio que **-18 °C**: até **90 dias**.
- Entre **-11 °C e -18 °C**: até **30 dias**.

Congelar **não zera** o prazo de um alimento que já estava vencendo. Congele logo depois de preparar e esfriar, com a data do preparo na etiqueta.

## Data não se troca
Não se pode **revalidar**, ou seja, trocar a etiqueta para ganhar mais dias. Esquentar de novo, cheirar ou provar também não renova o prazo. Venceu, vai para o descarte.

- Validade vencida, rasurada ou sem etiqueta: **separe, não use e avise o responsável do turno**.
- Descongelou? Não volta para o freezer.

## Lugar certo na geladeira
- **Em cima**: o que está pronto para comer.
- **No meio**: o que já foi adiantado e ainda vai ser preparado.
- **Embaixo**: o que está cru.
- **Na frente**: o que vence primeiro, com a etiqueta à vista.

## Conferência do turno
1. Leia todas as etiquetas e separe o que venceu.
2. Puxe para a frente o que vence hoje e avise a cozinha.
3. Procure pote sem etiqueta ou com data que não dá para ler.
4. Olhe a temperatura da geladeira e anote.

>> Hoje é dia 12. Na geladeira há molho "usar até 12", rúcula "usar até 11" e um pote sem etiqueta. O molho vai para a frente e é usado hoje. A rúcula e o pote sem etiqueta são separados, e você avisa o responsável.`,
  },
];

// A primeira alternativa é a certa; o app embaralha na hora da prova.
const q = (id, lessonId, text, options, hint) => ({ id, lessonId, text, options, correct: 0, hint });
export const QUESTIONS_ETIQUETAS = [
  // Aula 1 — A etiqueta certa
  q('et-e1', 'et-etiqueta', 'Quais dados nunca podem faltar na etiqueta de um molho feito na casa?', ['O que é, data do preparo e usar até', 'O que é, quem fez e quantidade', 'Data do preparo, preço e quantidade', 'Só a data do preparo'], 'Reveja "Os três dados que nunca faltam".'),
  q('et-e2', 'et-etiqueta', 'Qual destes itens precisa de uma etiqueta feita por você?', ['Um pote de tomate picado hoje', 'Um queijo fechado, no rótulo de fábrica', 'Uma garrafa de vinho fechada', 'Um pacote de farinha ainda lacrado'], 'Reveja "O que leva etiqueta".'),
  q('et-e3', 'et-etiqueta', 'Qual etiqueta está certa?', ['Costela desfiada, preparada em 10/01/2027, usar até 12/01/2027', 'Costela, feita na terça, usar até quinta', 'Costela desfiada, usar logo', 'Costela desfiada, preparada em 10/01/2027'], 'Reveja "Os três dados que nunca faltam".'),
  q('et-e4', 'et-etiqueta', 'Você passou o provolone da embalagem original para um pote. O que a etiqueta ganha a mais?', ['Marca, fabricante e como guardar', 'Preço e peso', 'Nome de quem cortou e horário', 'Nada, bastam o nome e a data'], 'Reveja "Saiu da embalagem original".'),
  q('et-e5', 'et-etiqueta', 'Você abriu um requeijão e ele fica na própria embalagem. O que anotar?', ['A data em que abriu e o novo "usar até"', 'Nada, porque a validade já vem impressa', 'Só a data em que abriu', 'Só o seu nome'], 'Reveja "Aberto, na embalagem original".'),
  q('et-e6', 'et-etiqueta', 'A linguiça está descongelando na geladeira. Qual data vai na etiqueta, além do "usar até"?', ['A do início do descongelamento', 'A da compra', 'A do dia em que terminar de descongelar', 'Nenhuma, porque ela vai logo para a chapa'], 'Reveja "Descongelando".'),
  q('et-e7', 'et-etiqueta', 'Qual é o melhor lugar para colar a etiqueta?', ['No pote, virada para a frente', 'Só na tampa', 'No fundo do pote', 'Na porta da geladeira'], 'Reveja "Onde colar".'),
  q('et-e8', 'et-etiqueta', 'O pote do molho esvaziou e vai ser usado de novo. O que fazer com a etiqueta?', ['Tirar a velha antes de lavar', 'Colar a nova por cima da velha', 'Riscar a data e escrever outra', 'Deixar, se o produto for o mesmo'], 'Reveja "Onde colar".'),
  q('et-e9', 'et-etiqueta', 'A data da etiqueta borrou e não dá para ler. O que isso significa?', ['O alimento não pode ser usado', 'Pode usar, se o cheiro estiver bom', 'Pode usar, se for só naquele dia', 'Basta escrever a data de hoje'], 'Reveja "Por que etiquetar".'),
  q('et-e10', 'et-etiqueta', 'Por que escrever "terça" na etiqueta não serve?', ['Porque não dá para saber de qual semana', 'Porque ocupa muito espaço', 'Porque só o fabricante pode pôr data', 'Porque o certo é escrever só o mês'], 'Reveja a dica em "Os três dados que nunca faltam".'),

  // Aula 2 — Até quando usar (situações, com conta de dias)
  q('et-p1', 'et-prazos', 'Você cozinhou a costela desfiada no dia 10 e guardou a 4 °C. O que vai em "usar até"?', ['Dia 12', 'Dia 13', 'Dia 15', 'Dia 17'], 'Reveja "Como contar os dias".'),
  q('et-p2', 'et-prazos', 'A linguiça crua foi aberta no dia 10, e o rótulo não dá prazo depois de aberta. Até quando usar?', ['Dia 11', 'Dia 12', 'Dia 13', 'Dia 15'], 'Reveja "Tabela da geladeira" e "Como contar os dias".'),
  q('et-p3', 'et-prazos', 'O rótulo diz "após aberto, consumir em 5 dias". Qual prazo vale depois de abrir?', ['Os 5 dias do rótulo', 'Os 3 dias da tabela', 'A validade impressa da embalagem fechada', 'O que o cheiro indicar'], 'Reveja "Quem manda no prazo".'),
  q('et-p4', 'et-prazos', 'No dia 11, você juntou costela "usar até 12" com molho "usar até 13". O que vai na etiqueta da mistura?', ['Usar até 12', 'Usar até 13', 'Usar até 14, contando 3 dias da mistura', 'Usar até 15, somando os prazos'], 'Reveja a dica em "Tabela da geladeira".'),
  q('et-p5', 'et-prazos', 'O molho vence hoje e sobrou meio pote. Um colega quer trocar a etiqueta para amanhã. O que fazer?', ['Não trocar: usar hoje ou descartar', 'Trocar, se ferver o molho antes', 'Trocar, se o cheiro estiver bom', 'Trocar só uma vez e anotar o motivo'], 'Reveja "Data não se troca".'),
  q('et-p6', 'et-prazos', 'O provolone cortado vence hoje. Congelar agora resolve?', ['Não, congelar não zera o prazo', 'Sim, ganha mais 90 dias', 'Sim, ganha mais 30 dias', 'Sim, se trocar a etiqueta'], 'Reveja "No freezer".'),
  q('et-p7', 'et-prazos', 'O freezer está marcando -15 °C. Por quanto tempo, no máximo, vale o que foi preparado na casa?', ['30 dias', '60 dias', '90 dias', '120 dias'], 'Reveja "No freezer".'),
  q('et-p8', 'et-prazos', 'Qual arrumação da geladeira está certa?', ['Queijo cortado em cima, linguiça crua embaixo', 'Linguiça crua em cima, queijo cortado embaixo', 'Os dois juntos, se estiverem etiquetados', 'O que vence primeiro no fundo'], 'Reveja "Lugar certo na geladeira".'),
  q('et-p9', 'et-prazos', 'Hoje é dia 12. Qual destes potes você separa e avisa o responsável?', ['Rúcula, usar até 11', 'Molho, usar até 12', 'Costela desfiada, usar até 13', 'Provolone cortado, usar até 14'], 'Reveja "Conferência do turno".'),
  q('et-p10', 'et-prazos', 'No começo do turno você acha um pote sem etiqueta. Um colega diz que é de ontem. O que fazer?', ['Separar, não usar e avisar o responsável', 'Etiquetar com a data de ontem', 'Etiquetar com a data de hoje', 'Usar primeiro, antes que estrague'], 'Reveja "Data não se troca".'),
];
