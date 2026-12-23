// Academia Città — conteúdo do curso "Boas práticas na cozinha e no salão".
// Mesmo formato de academia-curso.mjs: "## " título, "> " dica, ">> " exemplo prático, "- " / "1. " listas, **negrito**.
// Base da parte de cozinha: RDC 216/2004 da Anvisa e as portarias CVS 5/2013 e CVS 3/2026 de São Paulo (a mais rígida).
// Mudou número na aula 2? Ver também BOAS_PRATICAS_FIXES em academia.mjs, que corrige a aula já gravada.
// Conteúdo INICIAL: entra no Firestore como RASCUNHO quando o RH abre a Academia; o RH revisa e publica.
export const COURSE_BOAS_PRATICAS = {
  id: 'curso-boas-praticas',
  title: 'Boas práticas na cozinha e no salão',
  subtitle: 'Higiene, alimento seguro e um atendimento do jeito Città',
  emoji: '🧼',
  lessonIds: ['bp-higiene', 'bp-alimento-seguro', 'bp-atendimento', 'bp-salao'],
};

export const LESSONS_BOAS_PRATICAS = [
  {
    id: 'bp-higiene',
    order: 1,
    title: 'Higiene pessoal e do ambiente',
    summary: 'Mãos, uniforme, saúde e limpeza: o básico que protege o cliente e a equipe.',
    minutes: 5,
    xp: 50,
    content: `## Por que isso importa
Quase toda contaminação de alimento começa nas **mãos**, em uma **superfície suja** ou em alguém **trabalhando doente**. Ninguém vê bactéria a olho nu: por isso a regra vale sempre, mesmo quando "parece limpo".

## Mãos
Lave as mãos com água e sabonete, esfregando palma, dorso, entre os dedos, unhas e punhos, por **40 a 60 segundos**. Seque com papel toalha (nada de pano ou avental).

Lave sempre:
- Ao chegar e antes de começar o turno.
- Depois de ir ao banheiro, tossir, espirrar ou assoar o nariz.
- Depois de mexer no lixo, no celular, em dinheiro ou em produto cru (carne, ovo, verdura sem higienizar).
- Ao trocar de tarefa, por exemplo, sair da limpeza e ir para o preparo.

> Luva não substitui a lavagem. Luva suja contamina igual à mão suja: troque a luva sempre que trocar de tarefa.

## Uniforme e aparência
- Uniforme limpo, usado só no trabalho. Troque na casa, não venha com ele da rua.
- Cabelo preso e coberto (touca ou rede) na cozinha.
- Unhas curtas e sem esmalte na cozinha. Barba feita ou protegida.
- Sem anel, aliança, pulseira, relógio, brinco grande ou piercing aparente durante o preparo.
- Nada de comer, fumar, mascar chiclete ou mexer no celular na área de preparo.

## Saúde
Está com diarreia, vômito, febre, ferida infeccionada nas mãos ou gripe forte? **Avise o responsável do turno antes de começar.** Você pode ser remanejado para outra função. Isso não é falta de vontade, é proteger o cliente e os colegas.

> Corte pequeno na mão: limpe, cubra com curativo e use luva por cima.

## Ambiente limpo
- Bancadas, tábuas e utensílios: lavar com água e detergente, enxaguar e depois desinfetar (por exemplo, álcool 70% ou a solução clorada que a casa usa).
- Limpe enquanto trabalha: sujou, limpou. No fim do turno, limpeza geral.
- Lixo com tampa e pedal, retirado sempre que encher e no fim da noite.
- Pano de limpeza não vai para o ombro nem para a mesa do cliente.

>> Na prática: você acabou de recolher o lixo do bar e vai montar uma tábua de frios. Primeiro lava as mãos, coloca luva nova e só então mexe nos frios.`,
  },
  {
    id: 'bp-alimento-seguro',
    order: 2,
    title: 'Alimento seguro: temperatura e validade',
    summary: 'Cru e pronto separados, temperaturas que importam, etiqueta e primeiro que vence, primeiro que sai.',
    minutes: 6,
    xp: 50,
    content: `## Cru e pronto não se misturam
Alimento cru (carne, frango, ovo, verdura sem higienizar) pode ter bactérias que o cozimento mata. O perigo é passar essas bactérias para o que **já está pronto** e não vai mais ao fogo. Isso se chama **contaminação cruzada**.

- Use tábuas e facas diferentes para cru e pronto, ou lave e desinfete entre um e outro.
- Na geladeira: prontos em cima, crus embaixo, tudo tampado.
- Frutas e verduras que vão cruas ao prato: lavar e higienizar com a solução da casa, seguindo o tempo indicado.

## Temperatura certa
Bactéria cresce rápido entre **5 °C e 60 °C**. Por isso:
- **Frio**: geladeira a **4 °C** ou menos; congelado a **-18 °C** ou menos.
- **Quente**: prato pronto mantido acima de **60 °C**, por no máximo **6 horas**.
- **Cozinhar**: o centro do alimento precisa chegar a **75 °C**.
- **Esfriar**: de 60 °C até 10 °C em **até 2 horas**, depois para a geladeira. Não deixe panela esfriando na bancada a tarde toda.

> Descongele na geladeira (ou no micro-ondas, se for cozinhar logo em seguida). Nunca em cima da pia. Descongelou, não volta para o freezer.

## Etiqueta e validade
Todo alimento aberto, porcionado ou preparado na casa ganha **etiqueta** com:
- Nome do produto.
- Data em que foi aberto ou preparado.
- Data de validade.

Sem etiqueta, não dá para saber se ainda está bom: **na dúvida, não use** e avise o responsável.

> Prato preparado e guardado na geladeira (4 °C ou menos) dura no máximo **3 dias**; peixe e camarão, **1 dia**. Se a casa definir prazo menor, vale o da casa. Produto industrializado aberto segue o que o fabricante diz no rótulo ("após aberto, consumir em…").

## Primeiro que vence, primeiro que sai
Ao guardar mercadoria nova, coloque **atrás** (ou embaixo) do que já estava. Assim o que vence antes é usado antes. Isso evita desperdício e produto vencido escondido no fundo.

- Produto vencido, estufado, amassado, com cheiro ou cor estranha: separe, identifique "não usar" e avise.
- Ao receber mercadoria, confira validade, embalagem e temperatura dos refrigerados antes de guardar.

>> Na prática: sobrou molho do almoço. Esfrie rápido (pote raso, fora do fogo), tampe, etiquete com nome, data de hoje e validade, e guarde na prateleira de prontos da geladeira.`,
  },
  {
    id: 'bp-atendimento',
    order: 3,
    title: 'Atendimento à mesa',
    summary: 'Receber, anotar, servir e resolver problemas com calma e simpatia.',
    minutes: 5,
    xp: 50,
    content: `## Os primeiros minutos
A primeira impressão acontece antes do cardápio. Quando o cliente chegar:
- Cumprimente com contato visual e sorriso, mesmo se estiver ocupado: "Boa noite, já venho atender vocês!"
- Leve até a mesa e entregue o cardápio.
- Volte em poucos minutos para oferecer bebida. Mesa esperando muito tempo sem ninguém olhar é a reclamação mais comum.

## Anotando o pedido
- Anote tudo e repita o pedido no final, principalmente ponto da carne, trocas e "sem cebola".
- Pergunte se alguém tem **alergia ou restrição**. Se tiver, avise a cozinha com clareza.
- Não sabe se o prato tem certo ingrediente? **Não chute.** Diga "vou confirmar com a cozinha" e confirme.

> Alergia é coisa séria. Um "acho que não tem" pode mandar alguém para o hospital.

## Servindo
- Sirva primeiro as bebidas, depois a comida, na ordem certa dos pratos.
- Pegue pratos pela borda e copos e taças pela base ou haste, nunca pela boca.
- Anuncie o prato ao colocar na mesa ("a tábua de frios") e, ao final, pergunte se precisam de mais alguma coisa.
- Passe pela mesa de tempos em tempos: recolha o que acabou, ofereça outra bebida, sem interromper conversas.

## Bebida alcoólica
É **proibido** servir bebida alcoólica para menores de 18 anos. Na dúvida, peça um documento com educação. Cliente visivelmente embriagado: chame o responsável do turno, que decide como seguir.

## Quando algo dá errado
Atraso, prato errado, reclamação: o jeito de resolver vale mais que o problema.
1. Escute sem interromper.
2. Peça desculpas e agradeça por avisar.
3. Resolva o que estiver ao seu alcance ou chame o responsável do turno.
4. Volte à mesa depois para conferir se ficou tudo bem.

Nunca discuta com o cliente nem culpe a cozinha ou um colega na frente dele.

## A conta
Leve a conta quando pedirem, confira os itens com o cliente se ele quiser e agradeça. Na saída, uma despedida simples ("Obrigado, voltem sempre!") fecha bem a noite.

>> Na prática: o cliente diz que o prato chegou frio. "Poxa, desculpe! Vou levar e trazer quentinho agora." Leva, avisa a cozinha e volta para conferir.`,
  },
  {
    id: 'bp-salao',
    order: 4,
    title: 'Organização do salão',
    summary: 'Abrir, manter e fechar o salão em ordem: mesas, estação de serviço, banheiros e segurança.',
    minutes: 5,
    xp: 50,
    content: `## Antes de abrir
O salão precisa estar pronto **antes** do primeiro cliente chegar:
- Mesas e cadeiras limpas, alinhadas e firmes (sem mesa mancando).
- Cardápios limpos e sem folhas soltas.
- Talheres, taças e copos conferidos contra a luz: sem mancha, marca de batom ou lasca. Taça lascada vai para fora, não para a mesa.
- Estação de serviço abastecida: guardanapos, talheres, saca-rolhas, comandas, canetas, bandejas, pano limpo.
- Banheiros limpos, com papel, sabonete e lixeira vazia.
- Luz, som e temperatura do ambiente ajustados.

## Durante o serviço
- Cliente saiu, mesa limpa e remontada rápido. Mesa suja parada passa impressão de descuido.
- Recolha louça sem fazer barulho e sem empilhar demais na frente do cliente.
- Fique atento ao salão inteiro, não só às suas mesas: alguém levantou a mão, vá ou avise o colega.
- Confira o banheiro de tempos em tempos durante a noite.

> Bandeja: peso maior no centro, perto do corpo. Melhor duas viagens que uma bandeja no chão.

## Segurança
- Corredores e saídas sempre livres, sem caixa, cadeira ou balde no caminho.
- Caiu líquido no chão: seque na hora e, se precisar, sinalize.
- Vidro quebrado: recolha com pá e vassoura, nunca com a mão, e descarte embrulhado para ninguém se cortar no lixo.
- Fio solto, tomada com problema ou cadeira quebrada: tire de uso e avise o responsável.

## Fechamento
- Mesas limpas, cadeiras organizadas (ou viradas para a limpeza do chão).
- Estação de serviço reposta para o dia seguinte.
- Lixo retirado, banheiros conferidos.
- Siga o **checklist de fechamento** do app: ele ajuda a não esquecer nada e conta pontos.

>> Na prática: ao montar uma mesa, confira a taça contra a luz. Mancha? Volta para lavar. Lasca? Separa e avisa. O cliente nunca deve ser o primeiro a notar.`,
  },
];

const q = (id, lessonId, text, options, correct, hint) => ({ id, lessonId, text, options, correct: 'abcd'.indexOf(correct), hint });

export const QUESTIONS_BOAS_PRATICAS = [
  // Aula 1 — Higiene pessoal e do ambiente
  q('bp-h1', 'bp-higiene', 'Quanto tempo deve durar uma boa lavagem de mãos?', ['5 segundos', '40 a 60 segundos', '5 minutos', 'Só molhar já basta'], 'b', 'Reveja "Mãos".'),
  q('bp-h2', 'bp-higiene', 'Como secar as mãos depois de lavar?', ['No avental', 'No pano de prato', 'Com papel toalha', 'Balançando no ar'], 'c', 'Reveja "Mãos".'),
  q('bp-h3', 'bp-higiene', 'Usar luva dispensa lavar as mãos?', ['Sim, a luva protege', 'Não: luva suja contamina igual à mão suja', 'Só se for luva nova', 'Só para quem está no salão'], 'b', 'Reveja a dica sobre luvas.'),
  q('bp-h4', 'bp-higiene', 'Quando é obrigatório lavar as mãos?', ['Só ao chegar', 'Depois do banheiro, do lixo, do celular e ao trocar de tarefa', 'Só no fim do turno', 'Só quando estiverem sujas à vista'], 'b', 'Reveja a lista "Lave sempre".'),
  q('bp-h5', 'bp-higiene', 'Pode usar aliança e relógio durante o preparo de alimentos?', ['Sim, se forem pequenos', 'Não, adornos ficam guardados', 'Só aliança', 'Só se usar luva'], 'b', 'Reveja "Uniforme e aparência".'),
  q('bp-h6', 'bp-higiene', 'Você acordou com diarreia e febre. O que fazer?', ['Trabalhar normalmente sem contar', 'Avisar o responsável do turno antes de começar', 'Usar duas luvas', 'Tomar remédio e não falar nada'], 'b', 'Reveja "Saúde".'),
  q('bp-h7', 'bp-higiene', 'Na cozinha, o cabelo deve ficar:', ['Solto, se for curto', 'Preso e coberto com touca ou rede', 'Só preso', 'Tanto faz'], 'b', 'Reveja "Uniforme e aparência".'),
  q('bp-h8', 'bp-higiene', 'Qual a ordem certa para limpar uma bancada?', ['Só passar álcool', 'Lavar com detergente, enxaguar e desinfetar', 'Passar pano seco', 'Desinfetar e depois lavar'], 'b', 'Reveja "Ambiente limpo".'),
  q('bp-h9', 'bp-higiene', 'Como deve ser a lixeira da cozinha?', ['Aberta, para facilitar', 'Com tampa e pedal', 'Qualquer caixa serve', 'Saco pendurado na bancada'], 'b', 'Reveja "Ambiente limpo".'),
  q('bp-h10', 'bp-higiene', 'Você fez um corte pequeno no dedo. O que fazer para continuar?', ['Continuar sem nada', 'Limpar, cobrir com curativo e usar luva por cima', 'Só lavar com água', 'Colocar fita adesiva'], 'b', 'Reveja a dica em "Saúde".'),

  // Aula 2 — Alimento seguro: temperatura e validade
  q('bp-a1', 'bp-alimento-seguro', 'O que é contaminação cruzada?', ['Cozinhar dois pratos juntos', 'Passar bactérias do alimento cru para o que já está pronto', 'Misturar temperos', 'Guardar comida no freezer'], 'b', 'Reveja "Cru e pronto não se misturam".'),
  q('bp-a2', 'bp-alimento-seguro', 'Na geladeira, onde ficam os alimentos prontos?', ['Embaixo dos crus', 'Em cima dos crus, tampados', 'Misturados', 'Na porta'], 'b', 'Reveja "Cru e pronto não se misturam".'),
  q('bp-a3', 'bp-alimento-seguro', 'Entre quais temperaturas as bactérias crescem mais rápido?', ['Abaixo de -18 °C', 'Entre 5 °C e 60 °C', 'Acima de 70 °C', 'Só acima de 100 °C'], 'b', 'Reveja "Temperatura certa".'),
  q('bp-a4', 'bp-alimento-seguro', 'A geladeira deve ficar:', ['Abaixo de 5 °C', 'Entre 10 °C e 15 °C', 'Em temperatura ambiente', 'Acima de 8 °C'], 'a', 'Reveja "Temperatura certa".'),
  q('bp-a5', 'bp-alimento-seguro', 'Qual o jeito certo de descongelar uma carne?', ['Em cima da pia, durante a tarde', 'Na geladeira (ou no micro-ondas, se for cozinhar em seguida)', 'Em água quente', 'No sol'], 'b', 'Reveja a dica sobre descongelar.'),
  q('bp-a6', 'bp-alimento-seguro', 'Uma carne descongelada que não foi usada pode voltar para o freezer?', ['Sim, sem problema', 'Não', 'Sim, se ficou pouco tempo fora', 'Só se for frango'], 'b', 'Reveja a dica sobre descongelar.'),
  q('bp-a7', 'bp-alimento-seguro', 'O que a etiqueta de um alimento aberto ou preparado precisa ter?', ['Só o nome', 'Nome, data de abertura ou preparo e validade', 'Só o preço', 'O nome de quem preparou'], 'b', 'Reveja "Etiqueta e validade".'),
  q('bp-a8', 'bp-alimento-seguro', 'Achou um pote sem etiqueta na geladeira. O que fazer?', ['Cheirar e usar se parecer bom', 'Não usar e avisar o responsável', 'Usar só no molho', 'Colocar a data de hoje'], 'b', 'Reveja "Etiqueta e validade".'),
  q('bp-a9', 'bp-alimento-seguro', 'Ao guardar mercadoria nova, onde ela fica?', ['Na frente do que já tinha', 'Atrás ou embaixo do que já estava', 'Em qualquer lugar livre', 'Fora da geladeira'], 'b', 'Reveja "Primeiro que vence, primeiro que sai".'),
  q('bp-a10', 'bp-alimento-seguro', 'Um prato quente mantido no balcão deve ficar:', ['Acima de 60 °C, por no máximo 6 horas', 'Em qualquer temperatura, até acabar', 'Morno, para não queimar o cliente', 'Abaixo de 30 °C'], 'a', 'Reveja "Temperatura certa".'),

  // Aula 3 — Atendimento à mesa
  q('bp-t1', 'bp-atendimento', 'O cliente chegou e você está ocupado. O que fazer?', ['Fingir que não viu', 'Cumprimentar e avisar que já vai atender', 'Pedir para ele esperar lá fora', 'Mandar outro colega sem falar nada'], 'b', 'Reveja "Os primeiros minutos".'),
  q('bp-t2', 'bp-atendimento', 'O cliente pergunta se o prato tem amendoim e você não sabe. O que dizer?', ['"Acho que não tem"', '"Vou confirmar com a cozinha" e confirmar', '"Pode comer tranquilo"', '"Não sei" e sair'], 'b', 'Reveja "Anotando o pedido".'),
  q('bp-t3', 'bp-atendimento', 'Por que repetir o pedido no final?', ['Para mostrar que tem boa memória', 'Para conferir trocas, ponto da carne e restrições', 'Não precisa repetir', 'Para ganhar tempo'], 'b', 'Reveja "Anotando o pedido".'),
  q('bp-t4', 'bp-atendimento', 'Como segurar uma taça ao servir?', ['Pela boca', 'Pela base ou haste', 'Com a mão inteira no bojo', 'Tanto faz'], 'b', 'Reveja "Servindo".'),
  q('bp-t5', 'bp-atendimento', 'Um cliente que parece ter 16 anos pede uma cerveja. O que fazer?', ['Servir, se ele estiver com adultos', 'Pedir documento com educação; menor de 18 não pode', 'Servir só uma', 'Servir sem álcool sem avisar'], 'b', 'Reveja "Bebida alcoólica".'),
  q('bp-t6', 'bp-atendimento', 'Cliente visivelmente embriagado pede mais bebida. O que fazer?', ['Servir normalmente', 'Chamar o responsável do turno', 'Discutir com ele', 'Ignorar o pedido'], 'b', 'Reveja "Bebida alcoólica".'),
  q('bp-t7', 'bp-atendimento', 'Qual o primeiro passo quando um cliente reclama?', ['Explicar que não foi culpa sua', 'Escutar sem interromper', 'Chamar a cozinha para discutir', 'Oferecer desconto na hora'], 'b', 'Reveja "Quando algo dá errado".'),
  q('bp-t8', 'bp-atendimento', 'O prato chegou errado. O que NÃO fazer?', ['Pedir desculpas', 'Culpar a cozinha na frente do cliente', 'Resolver ou chamar o responsável', 'Voltar depois para conferir'], 'b', 'Reveja "Quando algo dá errado".'),
  q('bp-t9', 'bp-atendimento', 'Depois de resolver uma reclamação, o que fazer?', ['Evitar a mesa', 'Voltar à mesa para conferir se ficou tudo bem', 'Cobrar uma taxa extra', 'Nada'], 'b', 'Reveja "Quando algo dá errado".'),
  q('bp-t10', 'bp-atendimento', 'Durante a noite, como acompanhar a mesa?', ['Só ir quando chamarem', 'Passar de tempos em tempos, recolher o que acabou e oferecer bebida', 'Ficar parado ao lado da mesa', 'Interromper a conversa a cada minuto'], 'b', 'Reveja "Servindo".'),

  // Aula 4 — Organização do salão
  q('bp-s1', 'bp-salao', 'Quando o salão deve estar pronto?', ['Quando o primeiro cliente sentar', 'Antes do primeiro cliente chegar', 'Uma hora depois de abrir', 'Só no sábado'], 'b', 'Reveja "Antes de abrir".'),
  q('bp-s2', 'bp-salao', 'Você encontrou uma taça lascada ao montar a mesa. O que fazer?', ['Usar com cuidado', 'Separar e avisar; não vai para a mesa', 'Virar a lasca para o lado de dentro', 'Dar para o cliente que pedir água'], 'b', 'Reveja "Antes de abrir".'),
  q('bp-s3', 'bp-salao', 'Como conferir se uma taça está limpa?', ['Cheirando', 'Olhando contra a luz', 'Passando o dedo', 'Não precisa conferir'], 'b', 'Reveja "Antes de abrir".'),
  q('bp-s4', 'bp-salao', 'O que não pode faltar na estação de serviço?', ['Celular carregando', 'Guardanapos, talheres, saca-rolhas, comandas e pano limpo', 'Comida da equipe', 'Nada, busca na hora'], 'b', 'Reveja "Antes de abrir".'),
  q('bp-s5', 'bp-salao', 'O cliente foi embora. E a mesa?', ['Limpa só no fim da noite', 'Limpa e remontada rápido', 'Fica para o próximo cliente limpar', 'Só tira os copos'], 'b', 'Reveja "Durante o serviço".'),
  q('bp-s6', 'bp-salao', 'Como carregar uma bandeja?', ['Peso nas pontas', 'Peso maior no centro, perto do corpo', 'Com uma mão só, bem cheia', 'Tanto faz'], 'b', 'Reveja a dica sobre bandeja.'),
  q('bp-s7', 'bp-salao', 'Caiu cerveja no chão do salão. O que fazer?', ['Esperar o fim da noite', 'Secar na hora e sinalizar se precisar', 'Jogar guardanapo em cima e deixar', 'Avisar o cliente para desviar'], 'b', 'Reveja "Segurança".'),
  q('bp-s8', 'bp-salao', 'Como recolher vidro quebrado?', ['Com a mão, rápido', 'Com pá e vassoura, e descartar embrulhado', 'Empurrar para debaixo da mesa', 'Com um guardanapo'], 'b', 'Reveja "Segurança".'),
  q('bp-s9', 'bp-salao', 'Pode deixar caixas no corredor até a hora de guardar?', ['Sim, se for rápido', 'Não: corredores e saídas sempre livres', 'Só caixas pequenas', 'Só depois das 22h'], 'b', 'Reveja "Segurança".'),
  q('bp-s10', 'bp-salao', 'O que ajuda a não esquecer nada no fechamento?', ['Confiar na memória', 'Seguir o checklist de fechamento do app', 'Perguntar ao cliente', 'Deixar para o dia seguinte'], 'b', 'Reveja "Fechamento".'),
];
