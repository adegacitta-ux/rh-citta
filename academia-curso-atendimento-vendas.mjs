// Academia Città — conteúdo do curso "Atendimento e vendas".
// Mesmo formato de academia-curso.mjs: "## " título, "> " dica, ">> " exemplo prático, "- " / "1. " listas, **negrito**.
// Vale para bar, restaurante e wine bar em geral. Não repete a aula "Atendimento à mesa" (receber, anotar, servir,
// resolver problema) nem "Servindo e indicando vinhos": aqui o assunto é conhecer o cliente, sugerir, ritmo e conta.
// A dificuldade sobe de aula em aula: na 1 e na 2, perguntas diretas; na 3 e na 4, situações com alternativas parecidas.
// Conteúdo INICIAL: entra no Firestore como RASCUNHO quando o RH abre a Academia; o RH revisa e publica.
export const COURSE_ATENDIMENTO_VENDAS = {
  id: 'curso-atendimento-vendas',
  title: 'Atendimento e vendas',
  subtitle: 'Entender o cliente, sugerir bem e fazer ele querer voltar',
  emoji: '🤝',
};

export const LESSONS_ATENDIMENTO_VENDAS = [
  {
    id: 'av-conhecer',
    order: 1,
    title: 'Conhecer o cardápio e o cliente',
    summary: 'Vender bem começa por saber o que a casa tem e descobrir o que a pessoa quer.',
    minutes: 5,
    xp: 50,
    content: `## Vender é ajudar a escolher
O cliente já saiu de casa para comer e beber. Seu trabalho não é convencer, é **ajudar a escolher bem**. Quem acerta a escolha gasta com gosto, elogia e volta.

## Conheça o que você vende
Para cada item do cardápio, saiba responder:
- **O que é**, em uma frase simples.
- **O que leva**, principalmente o que costuma dar alergia (leite, ovo, trigo, amendoim, castanhas, soja, peixe, camarão).
- **Tamanho**: serve quantas pessoas?
- **Tempo**: sai rápido ou demora?
- **Combina com o quê?**

> Comece pelos 5 itens que mais saem e pelos 5 que você menos conhece. Um pouco por dia, em duas semanas você domina o cardápio.

## Antes do turno, três perguntas
1. O que **acabou** ou está perto de acabar?
2. O que tem de **novidade** ou sugestão do dia?
3. Tem reserva, grupo grande ou aniversário?

Oferecer um prato e voltar dizendo "acabou" frustra o cliente. Saber antes evita isso.

## Leia a mesa
Cada mesa veio por um motivo, e o jeito de atender muda:
- **Casal conversando baixo**: discrição, presença leve.
- **Turma animada**: agilidade, porções para dividir, atenção aos copos.
- **Família com crianças**: algo que saia rápido para os pequenos.
- **Pessoa sozinha**: simpatia sem invadir, nada de pena ou pressa.
- **Reunião de trabalho**: serviço objetivo, sem interromper.

> São pistas, não certezas. Nunca julgue pela roupa, idade ou aparência quanto a pessoa vai gastar. Atenda todo mundo com o mesmo capricho.

## Pergunte e escute
**Pergunta aberta** faz a pessoa contar o que quer. **Pergunta fechada** só traz "sim" ou "não".
- Aberta: "O que vocês estão com vontade de comer hoje?"
- Fechada: "Já escolheram?"

Comece com uma aberta e use a fechada para confirmar: "Então algo leve, para dividir em dois, certo?"

>> A mesa diz: "É nossa primeira vez aqui". Em vez de entregar o cardápio e sair, você responde: "Que bom que vieram! Estão com mais fome ou querem petiscar?" Em uma pergunta, já sabe por onde começar.`,
  },
  {
    id: 'av-sugerir',
    order: 2,
    title: 'Sugerir sem empurrar',
    summary: 'Como descrever, oferecer na hora certa e aceitar o "não" com simpatia.',
    minutes: 6,
    xp: 50,
    content: `## Seja específico
"Mais alguma coisa?" quase sempre recebe um "não, obrigado". Uma sugestão com nome e motivo ajuda de verdade.
- Fraco: "Querem uma entrada?"
- Bom: "Enquanto o prato fica pronto, a tábua de frios sai rápido e dá para dividir."

A fórmula é simples: **nome + como é + por que serve para esta mesa**.

## Descreva para dar vontade
Fale de sabor, textura e preparo, em uma ou duas características:
- "Crocante por fora e cremoso por dentro."
- "Gratinado, com o queijo derretido por cima."
- "Refrescante e sem álcool." (a soda italiana)

> Descreva só o que é verdade. Dizer que é "feito na casa" ou "fresco de hoje" sem ser é enganar o cliente. E não use "é tudo bom": isso não ajuda ninguém a escolher.

## Poucas opções
Ofereça **duas ou três**, com a diferença clara: "A meia porção de croquete é para beliscar, e a linguiça cuiabana, com queijo coalho e pão, mata mais a fome." Muita opção confunde e a pessoa adia a decisão.

## Completar e melhorar o pedido
- **Completar**: juntar algo que combina. Batata frita com o panino, água junto com o vinho, tábua de frios com a garrafa.
- **Melhorar**: oferecer uma versão maior ou mais especial. A garrafa no lugar de várias taças, a porção inteira para uma mesa de seis.

Só vale se for **bom para o cliente**. Se a mesa tem duas pessoas, a meia porção é a sugestão certa. E se a versão especial custar mais, **diga o preço** ou mostre no cardápio.

## O momento certo
- **Na chegada**: bebida e algo rápido para petiscar.
- **No pedido**: acompanhamento e bebida que combinam com o prato.
- **Com o copo perto do fim**: outra rodada, antes de esvaziar.
- **Depois de recolher os pratos**: algo doce, como o folhado de queijo coalho com goiabada, ou uma taça de vinho do Porto.

> Água e opção sem álcool também são sugestão. Quem está dirigindo, grávida ou não bebe merece uma indicação tão boa quanto a dos outros, sem ninguém perguntar o porquê.

## Aceite o "não"
Ofereça **uma vez** em cada momento. Recusou? Sorria, "perfeito, fico à disposição", e siga. Insistir vira pressão, e pressão faz a pessoa pedir a conta.

>> Dois amigos pediram cerveja. "Para acompanhar, tem a linguiça cuiabana com queijo coalho, que vem com pão, e o bolinho de bacalhau, que é mais leve de beliscar. Os dois dão para dividir." Eles escolhem um, e ninguém se sentiu empurrado.`,
  },
  {
    id: 'av-ritmo',
    order: 3,
    title: 'Ritmo do salão e casa cheia',
    summary: 'Prioridade, espera, trabalho em equipe e clientes que pedem mais jeito.',
    minutes: 6,
    xp: 50,
    content: `## O tempo do cliente
A espera parece maior quando ninguém explica nada. **Avisar** é metade da solução.
- Prato demorado: avise **na hora do pedido**, não depois. "Esse leva uns 30 minutos. Querem algo para ir beliscando?"
- Atrasou? Vá à mesa **antes** de reclamarem, com uma previsão que você **confirmou com a cozinha**.
- Não sabe o tempo? Não invente. Prometer 5 minutos e levar 20 é pior que dizer 20.

## O que fazer primeiro
Com tudo acontecendo junto, siga esta ordem:
1. **Segurança**: vidro no chão, alguém passando mal, reação alérgica.
2. **Comida ou bebida pronta**: está esfriando ou esquentando no balcão.
3. **Mesa que acabou de chegar**: um "já venho atender vocês" leva 5 segundos.
4. **Conta pedida**: quem quer ir embora tem pressa.
5. **Pedidos novos e reposição**.
6. **Arrumação**.

> É um guia, não uma lei. Use o caminho a seu favor: nunca vá nem volte de mãos vazias. Levou bebida, volta com copo sujo.

## Peça ajuda cedo
- Sobrecarregou? Fale com o responsável ou um colega **antes** de perder o controle.
- Peça com clareza: "Leva a água da mesa 4, por favor?" funciona melhor que "me ajuda aí".
- Pegou um pedido em mesa de outro colega? **Avise** quem atende lá, para não lançar duas vezes nem esquecer.

## Casa lotada, gente na porta
- Cumprimente, anote o nome e o número de pessoas e dê uma previsão **honesta**.
- Siga a ordem de chegada e as reservas. Passar conhecido na frente queima a casa.
- Não apresse quem está sentado. Dá para agilizar oferecendo algo doce para fechar e deixando claro que a conta sai quando quiserem.

## Clientes que pedem mais jeito
- **Indeciso**: faça uma pergunta e reduza para duas opções.
- **Com pressa**: diga logo o que sai rápido, confirme com a cozinha e já pergunte se quer adiantar a conta.
- **Que sabe muito**: escute, reconheça e não dispute. Não sabe responder? Confirme com quem sabe.
- **Grosseiro**: voz baixa, frases curtas, foco no pedido. Se houver ofensa, ameaça ou assédio, **afaste-se e chame o responsável**. Você não precisa aguentar.
- **Pessoa com deficiência**: fale direto com ela, não com o acompanhante. Pergunte **se** quer ajuda e **como**, antes de tocar na pessoa ou na cadeira de rodas.

>> Sexta, 21h. Saíram dois pratos, uma mesa acabou de sentar e outra pediu a conta. Você leva os pratos, no caminho diz "boa noite, já venho" para quem chegou e, na volta, passa no caixa e pede a conta. Uma volta, três mesas atendidas.`,
  },
  {
    id: 'av-conta',
    order: 4,
    title: 'Conta certa e cliente que volta',
    summary: 'Cobrar com clareza, conhecer os direitos do cliente e fechar a noite deixando vontade de voltar.',
    minutes: 6,
    xp: 50,
    content: `## A última impressão
A noite pode ter sido ótima, mas é da conta demorada ou errada que o cliente lembra. Fechar bem também é atender.

## Antes de entregar
- Confira **mesa, itens e quantidades**. Item cancelado saiu? A rodada que outro colega serviu entrou?
- Leve logo, em mãos, sem fazer cara de pressa.
- Vai dividir? Pergunte **como** antes de fechar: por igual ou cada um paga o seu.
- Na maquininha, diga o **valor em voz clara** e deixe o cliente conferir antes da senha ou da aproximação. A senha é só dele: olhe para o lado.

> Achou um erro a **favor da casa**? Corrija na hora, mesmo que ninguém tenha notado. Confiança vale mais que uma cerveja cobrada a mais.

## Cobrar com clareza
O cliente tem direito de saber o preço **antes** de consumir. Em bares e restaurantes:
- A **taxa de serviço** (os 10%) é **opcional**. Pode vir sugerida na conta, mas quem não quiser pagar não paga, sem precisar explicar.
- O **couvert artístico** só pode ser cobrado se o cliente foi **avisado antes**, com o valor à vista.
- **Consumação mínima** obrigatória é prática abusiva.
- O **couvert** de mesa (pães, patês) só é cobrado se a pessoa quis, sabendo que é pago.
- **Preço diferente** no Pix, dinheiro ou cartão pode existir, mas tem que estar **informado em lugar visível**.
- **Perdeu a comanda?** Não se cobra multa: a casa verifica o que foi consumido. Chame o responsável.

> Dúvida ou discussão sobre valor: não decida sozinho nem discuta. Chame o responsável do turno.

## Pediu para tirar os 10%
Responda "claro, já ajusto", com a mesma simpatia. Nada de cara feia, indireta ou "é o que a gente ganha". Se algo deu errado no atendimento, pergunte com interesse: a resposta ajuda a equipe a melhorar.

## Fazer voltar
- Pergunte algo **específico**: "O que acharam da linguiça cuiabana?" rende mais que "tudo certo?".
- Convide com um motivo real: "Sexta e sábado tem música ao vivo, apareçam!" Só diga o que você **sabe** que vai acontecer.
- Lembre do cliente que volta: o nome, a mesa preferida, a bebida de sempre. Lembre também do que ele **não** pode comer.
- Use essas lembranças com **discrição**. Nunca comente com quem ele veio, quanto gastou ou o que bebeu da outra vez.

## Elogio e avaliação
- Gostou muito? "Se puder deixar sua opinião no Google, ajuda bastante a casa." Uma vez, sem insistir.
- **Não** ofereça desconto ou brinde em troca de nota boa, nem peça "cinco estrelas".
- Saiu chateado? Avise o responsável **antes** de a pessoa ir embora. Resolver na hora vale mais que responder comentário depois.

>> O cliente confere e diz: "Aqui tem uma porção que não pedimos". Você responde: "Obrigado por avisar, vou verificar agora". Confere a comanda, corrige, traz a conta nova e agradece. Sem defesa e sem procurar culpado na frente dele.`,
  },
];

// A primeira alternativa é a certa: a prova embaralha as alternativas a cada tentativa.
const q = (id, lessonId, text, options, hint) => ({ id, lessonId, text, options, correct: 0, hint });
export const QUESTIONS_ATENDIMENTO_VENDAS = [
  // Aula 1 — Conhecer o cardápio e o cliente (diretas)
  q('av-c1', 'av-conhecer', 'Qual é o papel de quem atende na hora da escolha?', ['Ajudar o cliente a escolher bem', 'Convencer o cliente a gastar mais', 'Esperar o cliente decidir sozinho', 'Indicar sempre o prato mais caro'], 'Reveja "Vender é ajudar a escolher".'),
  q('av-c2', 'av-conhecer', 'O que é importante saber sobre cada item do cardápio?', ['O que leva, o tamanho e o tempo de preparo', 'O nome, o preço e a posição no cardápio', 'Só o que você gosta de comer', 'Quem criou a receita'], 'Reveja "Conheça o que você vende".'),
  q('av-c3', 'av-conhecer', 'O que vale perguntar à cozinha antes do turno?', ['O que acabou e quais são as sugestões do dia', 'Qual prato a cozinha prefere fazer', 'Se dá para tirar pratos do cardápio', 'Nada, você descobre quando um cliente pedir o prato'], 'Reveja "Antes do turno, três perguntas".'),
  q('av-c4', 'av-conhecer', 'Qual destas é uma pergunta aberta?', ['"O que vocês estão com vontade de comer?"', '"Já escolheram?"', '"Vão querer vinho?"', '"É para dividir?"'], 'Reveja "Pergunte e escute".'),
  q('av-c5', 'av-conhecer', 'Para que serve a pergunta fechada?', ['Para confirmar o que você entendeu', 'Para descobrir do que a pessoa gosta', 'Para encerrar a conversa', 'Para oferecer mais opções'], 'Reveja "Pergunte e escute".'),
  q('av-c6', 'av-conhecer', 'Uma família chegou com crianças com fome. O que ajuda mais?', ['Indicar algo que saia rápido para elas', 'Esperar os adultos escolherem tudo', 'Sugerir o prato mais demorado e especial', 'Oferecer só bebida por enquanto'], 'Reveja "Leia a mesa".'),
  q('av-c7', 'av-conhecer', 'Como atender um casal que conversa baixinho?', ['Com discrição e presença leve', 'Puxando assunto para animar', 'Só indo à mesa se chamarem', 'Com piadas para quebrar o gelo'], 'Reveja "Leia a mesa".'),
  q('av-c8', 'av-conhecer', 'Entrou uma pessoa de chinelo e roupa simples. Como atender?', ['Com o mesmo capricho de qualquer cliente', 'Indicando logo os itens mais baratos', 'Avisando com jeito que a casa é mais cara', 'Deixando por último'], 'Reveja a dica em "Leia a mesa".'),
  q('av-c9', 'av-conhecer', 'O cliente diz que é a primeira vez dele na casa. Qual a melhor resposta?', ['Dar as boas-vindas e perguntar se quer petiscar ou jantar', 'Entregar o cardápio e voltar em 15 minutos, para não apressar', 'Contar a história da casa inteira', 'Trazer o prato mais pedido sem perguntar'], 'Reveja o exemplo no fim da aula.'),
  q('av-c10', 'av-conhecer', 'Por que saber antes o que acabou na cozinha?', ['Para não oferecer algo e depois ter que voltar atrás', 'Para contar ao cliente que a casa vende muito bem', 'Para poder fechar mais cedo', 'Para aumentar o preço do que sobrou'], 'Reveja "Antes do turno, três perguntas".'),

  // Aula 2 — Sugerir sem empurrar (diretas, com alternativas mais próximas)
  q('av-s1', 'av-sugerir', 'Qual destas é a melhor sugestão de entrada?', ['"A tábua de frios sai rápido e dá para dividir"', '"Vão querer alguma entrada hoje?"', '"Temos várias entradas, estão na primeira página"', '"Todas as nossas entradas são ótimas"'], 'Reveja "Seja específico".'),
  q('av-s2', 'av-sugerir', 'O que uma boa sugestão precisa ter?', ['Nome, como é e por que serve para a mesa', 'Nome, preço e desconto', 'Uma lista completa do que a casa tem', 'A sua opinião pessoal sobre o prato'], 'Reveja "Seja específico".'),
  q('av-s3', 'av-sugerir', 'Quantas opções oferecer de cada vez?', ['Duas ou três, explicando a diferença', 'Uma só, para não confundir', 'Cinco ou seis, para ter variedade', 'Todas, para o cliente não reclamar'], 'Reveja "Poucas opções".'),
  q('av-s4', 'av-sugerir', 'O cliente pergunta como é a coxinha com Catupiry. Qual resposta ajuda mais?', ['"Crocante por fora e bem cremosa por dentro"', '"É muito boa, sai bastante"', '"É tudo bom aqui, pode confiar"', '"É uma coxinha normal, de boteco, com Catupiry"'], 'Reveja "Descreva para dar vontade".'),
  q('av-s5', 'av-sugerir', 'O pão vem pronto de um fornecedor. O cliente pergunta se é feito na casa. O que dizer?', ['A verdade: não é, mas combina bem com a linguiça', 'Que é feito na casa, para valorizar', 'Que a receita é segredo', 'Que é quase igual a um pão feito na casa, então dá na mesma'], 'Reveja a dica em "Descreva para dar vontade".'),
  q('av-s6', 'av-sugerir', 'Duas pessoas querem só beliscar um croquete. O que indicar?', ['A meia porção, com 6 unidades', 'A inteira, porque o preço por unidade compensa', 'Duas meias diferentes, para provar mais', 'A inteira, e embalar o que sobrar'], 'Reveja "Completar e melhorar o pedido".'),
  q('av-s7', 'av-sugerir', 'Qual é o melhor momento para oferecer outra bebida?', ['Com o copo perto do fim', 'Assim que servir a primeira', 'Quando o copo estiver vazio há algum tempo', 'Junto com a conta'], 'Reveja "O momento certo".'),
  q('av-s8', 'av-sugerir', 'Na mesa, uma pessoa diz que não vai beber álcool. O que fazer?', ['Indicar uma boa opção sem álcool', 'Perguntar o motivo com simpatia', 'Oferecer um drink mais fraquinho', 'Trazer água e seguir com os outros'], 'Reveja a dica em "O momento certo".'),
  q('av-s9', 'av-sugerir', 'Você ofereceu o folhado com goiabada e o cliente disse que não. E agora?', ['Aceitar com simpatia e ficar à disposição', 'Oferecer um vinho do Porto no lugar', 'Perguntar se não querem nem dividir um entre todos', 'Trazer o cardápio aberto na página mesmo assim'], 'Reveja "Aceite o não".'),
  q('av-s10', 'av-sugerir', 'Você sugeriu uma versão especial que custa mais. O que não pode faltar?', ['Informar o preço ou mostrar no cardápio', 'Explicar que quase todos preferem essa', 'Dizer que é por pouco tempo', 'Avisar o valor só se perguntarem'], 'Reveja "Completar e melhorar o pedido".'),

  // Aula 3 — Ritmo do salão e casa cheia (situações)
  q('av-r1', 'av-ritmo', 'O prato escolhido leva 35 minutos. Quando avisar?', ['Na hora do pedido, sugerindo algo para beliscar', 'Quando o cliente perguntar pela demora', 'Depois de uns 20 minutos, para não assustar antes', 'Só se a cozinha atrasar além dos 35'], 'Reveja "O tempo do cliente".'),
  q('av-r2', 'av-ritmo', 'O pedido atrasou e a mesa ainda não reclamou. O que fazer?', ['Confirmar o tempo com a cozinha e avisar a mesa', 'Esperar, porque talvez nem tenham notado', 'Dizer que sai em 5 minutos, para acalmar a mesa', 'Passar longe da mesa até o prato sair'], 'Reveja "O tempo do cliente".'),
  q('av-r3', 'av-ritmo', 'Há um prato pronto no balcão, uma mesa pedindo a conta e um copo quebrado na passagem. O que vem primeiro?', ['O copo quebrado', 'O prato pronto', 'A conta', 'O que estiver mais perto'], 'Reveja "O que fazer primeiro".'),
  q('av-r4', 'av-ritmo', 'Você serviu a mesa do fundo e vai voltar ao balcão. Qual é o melhor caminho?', ['Voltar recolhendo copos e pratos vazios', 'Voltar direto, para ganhar tempo', 'Esperar na mesa até pedirem algo', 'Voltar e depois sair só para recolher'], 'Reveja a dica em "O que fazer primeiro".'),
  q('av-r5', 'av-ritmo', 'Você tem seis mesas e percebe que vai atrasar. Qual atitude é a melhor?', ['Pedir já a um colega uma tarefa específica', 'Acelerar o passo e pedir ajuda se alguém reclamar', 'Avisar as mesas de que falta gente hoje', 'Parar de atender as mesas novas'], 'Reveja "Peça ajuda cedo".'),
  q('av-r6', 'av-ritmo', 'Você anotou uma cerveja na mesa de outro colega. O que fazer depois?', ['Avisar o colega que você pegou o pedido', 'Servir e seguir, porque o pedido já foi lançado', 'Pedir para o cliente repetir ao colega', 'Deixar para ele lançar quando perceber'], 'Reveja "Peça ajuda cedo".'),
  q('av-r7', 'av-ritmo', 'Casa lotada. Um amigo seu chega e há três grupos esperando. O que fazer?', ['Colocar o nome dele no fim da lista', 'Passar na frente se for mesa pequena', 'Pedir aos grupos que deixem ele entrar', 'Sentar ele junto de outra mesa sem avisar'], 'Reveja "Casa lotada, gente na porta".'),
  q('av-r8', 'av-ritmo', 'O cliente avisa que tem só 40 minutos. Qual é o melhor atendimento?', ['Dizer o que sai rápido e confirmar com a cozinha', 'Garantir que qualquer prato sai a tempo', 'Sugerir que volte com mais calma outro dia', 'Pedir à cozinha para passar na frente de todos'], 'Reveja "Clientes que pedem mais jeito".'),
  q('av-r9', 'av-ritmo', 'Uma cliente em cadeira de rodas chega com um amigo. Como receber?', ['Falar com ela e perguntar se quer ajuda', 'Perguntar ao amigo onde ela prefere ficar', 'Empurrar a cadeira até a melhor mesa', 'Indicar a mesa da porta sem perguntar'], 'Reveja "Clientes que pedem mais jeito".'),
  q('av-r10', 'av-ritmo', 'Um cliente faz comentários sobre o corpo de uma colega. O que ela deve fazer?', ['Afastar-se e chamar o responsável', 'Levar na brincadeira para não perder a mesa', 'Continuar atendendo e contar no fim do turno', 'Responder no mesmo tom'], 'Reveja "Clientes que pedem mais jeito".'),

  // Aula 4 — Conta certa e cliente que volta (situações, alternativas parecidas)
  q('av-f1', 'av-conta', 'Você notou que cobrou uma cerveja a mais, e o cliente não percebeu. O que fazer?', ['Corrigir a conta antes de ele pagar', 'Corrigir só se ele reclamar', 'Deixar e compensar com uma água', 'Avisar o caixa depois que ele sair'], 'Reveja a dica em "Antes de entregar".'),
  q('av-f2', 'av-conta', 'O cliente pede para tirar os 10%. Qual é a resposta certa?', ['"Claro, já ajusto para o senhor"', '"Posso tirar, mas aconteceu algo grave?"', '"Só o responsável pode autorizar isso"', '"Dá para baixar para 5%, pode ser?"'], 'Reveja "Pediu para tirar os 10%".'),
  q('av-f3', 'av-conta', 'Quando o couvert artístico pode ser cobrado?', ['Se o cliente foi avisado antes, com o valor à vista', 'Sempre que houver música ao vivo durante a refeição', 'Se o cliente ficou até o fim do show', 'Se o valor aparecer separado na conta'], 'Reveja "Cobrar com clareza".'),
  q('av-f4', 'av-conta', 'O cliente perdeu a comanda. Qual é o caminho?', ['Chamar o responsável para verificar o consumo', 'Cobrar a multa escrita na comanda', 'Cobrar a média de consumo da casa', 'Cobrar só o que ele disser que consumiu, sem conferir'], 'Reveja "Cobrar com clareza".'),
  q('av-f5', 'av-conta', 'Mesa de oito pede para dividir a conta. O que fazer primeiro?', ['Perguntar se é por igual ou cada um o seu', 'Dividir por oito e levar pronto', 'Pedir que um pague e os outros acertem com ele', 'Levar a conta e deixar que façam as contas'], 'Reveja "Antes de entregar".'),
  q('av-f6', 'av-conta', 'A casa dá desconto no Pix. O que precisa acontecer?', ['A diferença de preço estar em lugar visível', 'O garçom contar só a quem perguntar', 'O cliente ser avisado depois de pagar no cartão', 'O desconto valer só para cliente antigo'], 'Reveja "Cobrar com clareza".'),
  q('av-f7', 'av-conta', 'Um cliente voltou com outra companhia. Na semana passada, ele veio com alguém diferente. O que dizer?', ['"Que bom ver o senhor de novo!"', '"Hoje veio com outra companhia!"', '"A mesma mesa da semana passada, com vocês dois?"', '"Vai repetir as três garrafas da outra vez?"'], 'Reveja "Fazer voltar".'),
  q('av-f8', 'av-conta', 'O cliente adorou a noite. Como pedir uma avaliação?', ['"Se puder, deixe sua opinião no Google"', '"Com cinco estrelas, a próxima taça é por nossa conta"', '"Deixa cinco estrelas para a gente no Google?"', '"Posso escrever a avaliação no seu celular?"'], 'Reveja "Elogio e avaliação".'),
  q('av-f9', 'av-conta', 'O cliente está saindo de cara fechada e disse que "deixa para lá". O que fazer?', ['Avisar o responsável antes que ele vá embora', 'Respeitar e não tocar mais no assunto', 'Pedir desculpas pelas redes sociais depois', 'Dar um desconto por conta própria'], 'Reveja "Elogio e avaliação".'),
  q('av-f10', 'av-conta', 'Qual pergunta traz a resposta mais útil no fim da noite?', ['"O que acharam da linguiça cuiabana?"', '"Tudo certo por aqui?"', '"Gostaram de tudo, né?"', '"Posso trazer a conta?"'], 'Reveja "Fazer voltar".'),
];
