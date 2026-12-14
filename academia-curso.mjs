// Academia Città — conteúdo do curso "Vinhos para Iniciantes" (texto original, portado da demo).
// Formato do conteúdo: "## " título, "> " dica, ">> " exemplo prático, "- " / "1. " listas, **negrito**.
// Para lançar uma aula nova: acrescente aqui (id, xp, questões) E no mapa de XP do firestore.rules
// (academyLessonXp). O teste academia.test.mjs confere que os dois batem.
export const COURSE_VINHOS = {
  id: 'curso-vinhos',
  title: 'Vinhos para Iniciantes',
  subtitle: 'O essencial para indicar e servir vinho com segurança',
  description:
    'Três aulas curtas para entender os tipos de vinho, as uvas mais pedidas e como apresentar uma garrafa ao cliente do jeito Città.',
  lessonIds: ['aula-tipos', 'aula-uvas', 'aula-servico'],
};

export const LESSONS_VINHOS = [
  {
    id: 'aula-tipos',
    courseId: 'curso-vinhos',
    order: 1,
    title: 'Tipos de vinho',
    summary: 'Tinto, branco, rosé, espumante e sobremesa: de onde vem a cor, o sabor e a temperatura certa.',
    minutes: 6,
    minReadSeconds: 90,
    xp: 50,
    // Vídeo indicado pela gestão (YouTube). A duração é lida do próprio player quando ele carrega.
    video: { id: 'Ac559iPwbEs', url: 'https://www.youtube.com/watch?v=Ac559iPwbEs', durationSec: 0, minWatchPct: 80 },
    content: `## A cor vem da casca
Quase toda uva tem polpa clara. O que pinta o vinho é a **casca**. Quanto mais tempo o suco fica em contato com as cascas de uvas tintas, mais cor, aroma e taninos o vinho ganha.

- **Tinto**: fermenta junto com as cascas de uvas tintas. Tem cor intensa e, muitas vezes, aquela sensação de "secar a boca" (taninos).
- **Branco**: o suco é separado das cascas logo no início. Costuma ser mais leve, fresco e com acidez marcante.
- **Rosé**: contato curto com as cascas de uvas tintas, só algumas horas. Fica com a cor rosada e o frescor de um branco.

> Taninos são substâncias da casca e da semente. Na boca, dão a sensação de adstringência, como chá preto forte.

## Espumantes
O espumante passa por uma segunda fermentação que prende o gás carbônico na bebida. Pode ser feita dentro da própria garrafa (**método tradicional**, bolhas mais finas e sabor de pão tostado) ou em grandes tanques (**método charmat**, mais frutado e leve).

O Brasil é muito reconhecido pelos seus espumantes, principalmente os da Serra Gaúcha.

- **Brut**: seco, pouco açúcar. Combina com petiscos salgados e frituras.
- **Demi-sec**: mais doce. Vai bem com sobremesas.
- **Moscatel**: doce, aromático e com baixo teor alcoólico.

## Vinhos de sobremesa e fortificados
Alguns vinhos são naturalmente doces, porque a fermentação para antes de consumir todo o açúcar da uva. Os **fortificados**, como o vinho do Porto, recebem aguardente vínica durante o processo. Ficam mais doces e mais alcoólicos, e são servidos em dose menor.

## Temperatura certa
A temperatura muda muito a experiência. Gelado demais esconde os aromas; quente demais destaca o álcool.

- Espumantes: 6 a 8 °C
- Brancos e rosés: 8 a 12 °C
- Tintos leves: 14 a 16 °C
- Tintos encorpados: 16 a 18 °C

> No verão, "temperatura ambiente" pode passar de 28 °C. Tinto encorpado também pede um balde com gelo por alguns minutos.

>> Mesa pediu porção de bolinho de bacalhau e quer "algo leve e geladinho"? Um espumante brut ou um branco fresco é uma ótima indicação. A acidez e as bolhas limpam a gordura da fritura.`,
  },
  {
    id: 'aula-uvas',
    courseId: 'curso-vinhos',
    order: 2,
    title: 'Uvas e características',
    summary: 'As uvas que mais aparecem na carta e como traduzir corpo, acidez e taninos para o cliente.',
    minutes: 7,
    minReadSeconds: 100,
    xp: 50,
    content: `## Três palavras que ajudam muito
- **Corpo**: o "peso" do vinho na boca. Leve como água de coco ou encorpado como um suco de uva integral.
- **Acidez**: o frescor que faz a boca salivar. Vinho com boa acidez parece mais vivo.
- **Taninos**: a sensação de secura na boca, típica dos tintos mais estruturados.

> O cliente não precisa saber esses termos. Use comparações simples: "mais leve", "mais encorpado", "mais fresquinho", "mais macio".

## Uvas tintas
- **Cabernet Sauvignon**: encorpado, taninos firmes, aromas de frutas escuras e, às vezes, pimentão. Pede carnes e pratos mais gordurosos.
- **Merlot**: macio e redondo, com notas de ameixa. Boa escolha para quem está começando nos tintos.
- **Malbec**: símbolo da Argentina. Cor intensa, frutado, taninos aveludados. Combina com carnes grelhadas.
- **Pinot Noir**: leve, delicado, com frutas vermelhas como cereja e morango. Vai bem com pratos leves, cogumelos e até peixes mais gordos.
- **Tannat**: a uva emblemática do Uruguai. Muito tânico e encorpado, ideal para carnes bem temperadas.

## Uvas brancas
- **Sauvignon Blanc**: muito fresco, com aromas cítricos e de ervas. Ótimo com frutos do mar, saladas e queijo de cabra.
- **Chardonnay**: versátil. Sem madeira é fresco e frutado; com passagem por barrica fica mais cremoso, com notas de baunilha e manteiga.
- **Moscato**: muito aromático, com cheiro de flores e frutas. Costuma ser doce e é a base de muitos espumantes moscatel brasileiros.

## Vinho de uma uva ou de várias
O vinho **varietal** é feito predominantemente com uma uva. O **assemblage** (ou corte) mistura duas ou mais uvas para equilibrar características, como dar corpo com Cabernet e maciez com Merlot.

>> Cliente diz: "gosto de vinho suave, mas não muito doce". Uma boa ponte é um tinto macio e frutado, como um Merlot ou um Malbec jovem. Se preferir branco, um Moscato ou espumante demi-sec.

>> Cliente vai comer carne de panela e quer "um tinto forte". Indique um Cabernet Sauvignon ou um Tannat e explique: "é mais encorpado, aguenta bem o sabor da carne".`,
  },
  {
    id: 'aula-servico',
    courseId: 'curso-vinhos',
    order: 3,
    title: 'Como apresentar um vinho ao cliente',
    summary: 'Da recomendação ao primeiro gole: a sequência do serviço de vinho no Città.',
    minutes: 8,
    minReadSeconds: 110,
    xp: 60,
    content: `## Antes de indicar, pergunte
Duas perguntas resolvem a maioria das indicações:

- "Vocês preferem tinto, branco, rosé ou espumante?"
- "O que vão comer?" ou "Preferem algo mais leve ou mais encorpado?"

Se o cliente disser uma faixa de preço, respeite. Ofereça duas opções dentro dela e uma alternativa um pouco acima, sem insistir.

> Indicar bem é ouvir mais do que falar. Use palavras simples e evite termos técnicos sem explicar.

## Apresentando a garrafa
1. Mostre a garrafa a quem fez o pedido, com o **rótulo virado para o cliente**.
2. Diga o nome do vinho, a uva e a safra: "Este é o Malbec 2022 que o senhor pediu".
3. Espere a confirmação antes de abrir.

## Abrindo com cuidado
- Corte a cápsula abaixo do gargalo e limpe a boca da garrafa.
- Gire o saca-rolhas, não a garrafa, e retire a rolha devagar.
- No espumante, segure a rolha e gire a **garrafa** inclinada a cerca de 45°. O certo é um suspiro, não um estouro.

> Nunca aponte uma garrafa de espumante para pessoas. A rolha sai com muita força.

## A prova e o serviço
1. Sirva um pouco (um dedo) para quem pediu o vinho provar.
2. Com a aprovação, sirva os convidados e por último quem pediu.
3. Encha a taça só até a parte mais larga, cerca de um terço. Assim sobra espaço para os aromas.
4. Segure a taça pela haste e a garrafa pelo corpo, sem encostar o gargalo na taça.
5. Deixe a garrafa à mesa ou no balde, conforme a temperatura indicada.

## Se o cliente reclamar do vinho
Cheiro de mofo ou de papelão molhado pode indicar vinho com defeito de rolha. Agradeça, recolha a garrafa sem discutir e chame o responsável do turno para trocar.

>> Na prática: "Boa noite! Para acompanhar a tábua de frios, indico este Pinot Noir. É leve, com frutas vermelhas e não pesa. Posso abrir?" Curto, simples e com um motivo claro.`,
  },
];

const q = (id, lessonId, text, options, correct, hint) => ({
  id,
  lessonId,
  text,
  options: options.map((t, i) => ({ id: 'abcd'[i], text: t })),
  correctOptionId: correct,
  hint,
  active: true,
});

export const QUESTIONS_VINHOS = [
  // Aula 1 — Tipos de vinho
  q('q-t1', 'aula-tipos', 'O que dá a cor ao vinho tinto?', ['A polpa da uva', 'O contato do suco com as cascas', 'O barril de carvalho', 'Um corante natural adicionado'], 'b', 'Reveja "A cor vem da casca".'),
  q('q-t2', 'aula-tipos', 'Como é feito o vinho rosé, na forma mais comum?', ['Misturando vinho tinto com água', 'Com contato curto do suco com cascas de uvas tintas', 'Apenas com uvas brancas', 'Envelhecendo o vinho branco'], 'b', 'Reveja como o rosé ganha a cor.'),
  q('q-t3', 'aula-tipos', 'Qual a temperatura indicada para servir espumantes?', ['2 a 4 °C', '6 a 8 °C', '14 a 16 °C', '18 a 20 °C'], 'b', 'Reveja a tabela de temperaturas.'),
  q('q-t4', 'aula-tipos', 'Os taninos causam qual sensação na boca?', ['Doçura', 'Formigamento das bolhas', 'Secura ou adstringência', 'Ardência do álcool'], 'c', 'Reveja o que são taninos.'),
  q('q-t5', 'aula-tipos', 'Um espumante "brut" é:', ['Doce', 'Seco, com pouco açúcar', 'Sem álcool', 'Sempre rosé'], 'b', 'Reveja os estilos de espumante.'),
  q('q-t6', 'aula-tipos', 'Qual destes é um vinho fortificado?', ['Vinho do Porto', 'Sauvignon Blanc', 'Espumante brut', 'Rosé'], 'a', 'Reveja "Vinhos de sobremesa e fortificados".'),
  q('q-t7', 'aula-tipos', 'Na temperatura certa, um tinto encorpado deve ser servido entre:', ['6 e 8 °C', '8 e 12 °C', '16 e 18 °C', '24 e 28 °C'], 'c', 'Reveja a tabela de temperaturas.'),
  q('q-t8', 'aula-tipos', 'Qual é a característica do método tradicional de espumante?', ['Segunda fermentação dentro da garrafa', 'Gás adicionado por máquina', 'Fermentação em barril aberto', 'Não tem segunda fermentação'], 'a', 'Reveja a seção sobre espumantes.'),
  q('q-t9', 'aula-tipos', 'Para uma porção de frituras, qual indicação ajuda a "limpar" a gordura?', ['Vinho do Porto', 'Espumante brut ou branco fresco', 'Tinto bem encorpado e quente', 'Nenhum vinho combina com fritura'], 'b', 'Reveja o exemplo prático da aula.'),
  q('q-t10', 'aula-tipos', 'O que acontece quando o vinho é servido gelado demais?', ['Os aromas ficam escondidos', 'O álcool fica mais forte', 'O vinho fica mais doce', 'Nada muda'], 'a', 'Reveja "Temperatura certa".'),

  // Aula 2 — Uvas e características
  q('q-u1', 'aula-uvas', 'Qual uva é símbolo da Argentina?', ['Tannat', 'Malbec', 'Pinot Noir', 'Chardonnay'], 'b', 'Reveja as uvas tintas.'),
  q('q-u2', 'aula-uvas', 'Qual uva é a mais emblemática do Uruguai?', ['Merlot', 'Moscato', 'Tannat', 'Sauvignon Blanc'], 'c', 'Reveja as uvas tintas.'),
  q('q-u3', 'aula-uvas', 'Um tinto leve, delicado e com frutas vermelhas, que pode acompanhar até peixes mais gordos:', ['Cabernet Sauvignon', 'Tannat', 'Pinot Noir', 'Malbec'], 'c', 'Reveja as características da Pinot Noir.'),
  q('q-u4', 'aula-uvas', 'Qual branca é conhecida por aromas cítricos e de ervas?', ['Sauvignon Blanc', 'Chardonnay com barrica', 'Moscato', 'Merlot'], 'a', 'Reveja as uvas brancas.'),
  q('q-u5', 'aula-uvas', 'Notas de baunilha e manteiga em um Chardonnay geralmente indicam:', ['Defeito do vinho', 'Passagem por barrica de madeira', 'Excesso de açúcar', 'Vinho muito novo'], 'b', 'Reveja a Chardonnay.'),
  q('q-u6', 'aula-uvas', 'O que significa "corpo" de um vinho?', ['A cor do vinho', 'O peso ou a densidade na boca', 'O tamanho da garrafa', 'O tempo de guarda'], 'b', 'Reveja "Três palavras que ajudam muito".'),
  q('q-u7', 'aula-uvas', 'Um vinho "assemblage" (corte) é:', ['Feito com uma única uva', 'Feito com a mistura de duas ou mais uvas', 'Sempre espumante', 'Sem álcool'], 'b', 'Reveja "Vinho de uma uva ou de várias".'),
  q('q-u8', 'aula-uvas', 'Cliente quer "um tinto forte" para carne de panela. Qual indicação faz sentido?', ['Moscato', 'Pinot Noir leve', 'Cabernet Sauvignon ou Tannat', 'Espumante demi-sec'], 'c', 'Reveja os exemplos práticos.'),
  q('q-u9', 'aula-uvas', 'Qual uva tinta é macia e boa para quem está começando nos tintos?', ['Tannat', 'Merlot', 'Cabernet Sauvignon', 'Nenhuma delas'], 'b', 'Reveja a Merlot.'),
  q('q-u10', 'aula-uvas', 'A acidez no vinho é percebida como:', ['Frescor que faz a boca salivar', 'Sensação de secura', 'Calor do álcool', 'Doçura'], 'a', 'Reveja o que é acidez.'),

  // Aula 3 — Como apresentar um vinho
  q('q-s1', 'aula-servico', 'Ao apresentar a garrafa, como deve ficar o rótulo?', ['Virado para o garçom', 'Virado para o cliente', 'Coberto com o guardanapo', 'Tanto faz'], 'b', 'Reveja "Apresentando a garrafa".'),
  q('q-s2', 'aula-servico', 'Quem prova o vinho primeiro?', ['O convidado mais velho', 'Quem fez o pedido do vinho', 'O garçom', 'Todos ao mesmo tempo'], 'b', 'Reveja "A prova e o serviço".'),
  q('q-s3', 'aula-servico', 'Até onde se enche a taça de vinho?', ['Até a borda', 'Até a parte mais larga, cerca de um terço', 'Só um dedo para todos', 'Até a metade da haste'], 'b', 'Reveja "A prova e o serviço".'),
  q('q-s4', 'aula-servico', 'Como abrir um espumante corretamente?', ['Sacudir e deixar estourar', 'Girar a garrafa segurando a rolha, inclinada a 45°', 'Usar o saca-rolhas comum', 'Abrir apontando para cima, na mesa'], 'b', 'Reveja "Abrindo com cuidado".'),
  q('q-s5', 'aula-servico', 'Depois da prova aprovada, em que ordem servir?', ['Quem pediu primeiro', 'Os convidados e, por último, quem pediu', 'Só quem pediu', 'Do lado direito para o esquerdo, sempre começando pelo garçom'], 'b', 'Reveja a ordem do serviço.'),
  q('q-s6', 'aula-servico', 'Quais perguntas ajudam a indicar um vinho?', ['Idade e profissão do cliente', 'Tipo de vinho preferido e o que vão comer', 'Quanto o cliente ganha', 'Nenhuma: indique o mais caro'], 'b', 'Reveja "Antes de indicar, pergunte".'),
  q('q-s7', 'aula-servico', 'O cliente diz que o vinho tem cheiro de mofo. O que fazer?', ['Discutir e explicar que o vinho é assim', 'Agradecer, recolher e chamar o responsável para trocar', 'Servir mais gelado', 'Ignorar a reclamação'], 'b', 'Reveja "Se o cliente reclamar do vinho".'),
  q('q-s8', 'aula-servico', 'Ao servir, como segurar a taça?', ['Pelo bojo, com a mão inteira', 'Pela haste', 'Pela borda', 'Tanto faz'], 'b', 'Reveja "A prova e o serviço".'),
  q('q-s9', 'aula-servico', 'O que dizer ao apresentar a garrafa?', ['Só o preço', 'Nome do vinho, uva e safra', 'A história completa da vinícola', 'Nada, apenas abrir'], 'b', 'Reveja "Apresentando a garrafa".'),
  q('q-s10', 'aula-servico', 'O cliente informou uma faixa de preço. A melhor atitude é:', ['Indicar o vinho mais caro da casa', 'Oferecer opções dentro da faixa e uma alternativa um pouco acima, sem insistir', 'Pedir que ele escolha sozinho', 'Ignorar o valor informado'], 'b', 'Reveja como fazer a indicação.'),
];
