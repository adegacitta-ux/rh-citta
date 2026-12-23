// Perguntas mais difíceis do mapa de fases (pedido do Ronan, 23/12/2026): fases do meio com alternativas
// parecidas, fases finais com situações de bar, restaurante e wine bar. Tudo sai do conteúdo das aulas.
// Ficam só no servidor (a pasta functions/ não vai para o site). A PRIMEIRA alternativa é a certa; o app embaralha.
// Aula sem perguntas aqui (curso novo do RH) usa as perguntas da própria aula.
import { HARD_VENDAS } from "./chefao-perguntas-vendas.mjs";
const q = (id, text, options, hint) => ({ id, text, options, correct: 0, hint });

export const HARD_QUESTIONS = {
  ...HARD_VENDAS,
  // Boas práticas, fase 2
  "bp-alimento-seguro": [
    q("cf-a1", "Qual destas temperaturas de geladeira está certa?", ["4 °C", "7 °C", "9 °C", "12 °C"], 'Reveja "Temperatura certa".'),
    q("cf-a2", "A linguiça está na chapa. Que temperatura o centro dela precisa atingir?", ["70 °C", "60 °C", "50 °C", "45 °C"], 'Reveja "Temperatura certa".'),
    q("cf-a3", "O caldo saiu do fogo e vai para a geladeira. Em quanto tempo ele precisa ir de 60 °C a 10 °C?", ["Até 2 horas", "Até 4 horas", "Até 6 horas", "Não há limite, se estiver tampado"], 'Reveja "Temperatura certa".'),
    q("cf-a4", "Qual arrumação da geladeira está certa?", ["Queijo já cortado em cima, linguiça crua embaixo", "Linguiça crua em cima, queijo já cortado embaixo", "Os dois lado a lado, sem tampa", "Linguiça crua em cima, desde que tampada"], 'Reveja "Cru e pronto não se misturam".'),
    q("cf-a5", "Você cortou linguiça crua e agora vai cortar queijo para servir. O que fazer com a faca?", ["Lavar e desinfetar, ou pegar outra", "Passar um pano limpo e seco", "Enxaguar em água corrente", "Virar a lâmina e usar o outro lado"], 'Reveja "Cru e pronto não se misturam".'),
    q("cf-a6", "Molho feito na casa na segunda e guardado a 4 °C, sem outro prazo definido. Até quando ele pode ser usado?", ["5 dias, no máximo", "7 dias, no máximo", "10 dias, se cheirar bem", "Até acabar, se tiver tampa"], 'Reveja "Etiqueta e validade".'),
    q("cf-a7", "Um molho industrializado foi aberto hoje. Qual prazo vale?", ["O que o rótulo indica depois de aberto", "A validade impressa para a embalagem fechada", "Sempre 5 dias", "Sempre 30 dias, por ser industrializado"], 'Reveja "Etiqueta e validade".'),
    q("cf-a8", "Chegou queijo novo e ainda há queijo antigo na prateleira. Qual atitude evita desperdício?", ["Pôr o novo atrás e usar primeiro o que vence antes", "Pôr o novo na frente, porque está mais fresco", "Misturar os dois para gastar por igual", "Usar o novo e congelar o antigo"], 'Reveja "Primeiro que vence, primeiro que sai".'),
  ],
  // Boas práticas, fase 3
  "bp-atendimento": [
    q("cf-t1", "Casa cheia. Um casal se senta e você está levando três pratos para outra mesa. O que fazer?", ["Cumprimentar de passagem e dizer que já volta", "Passar reto para não esfriar os pratos e pedir desculpas depois", "Parar, anotar as bebidas e só então levar os pratos", "Esperar que eles chamem, para não apressar"], 'Reveja "Os primeiros minutos".'),
    q("cf-t2", "Uma cliente com alergia a leite pergunta sobre o recheio de um pastel. Você acha que não leva leite. O que dizer?", ["Vou confirmar com a cozinha e já volto", "Não leva, pode pedir tranquila", "Acho que não leva, mas coma só um para testar", "É melhor não comer nada aqui, por garantia"], 'Reveja "Anotando o pedido".'),
    q("cf-t3", "Mesa de seis, dois pontos de carne diferentes e um prato sem cebola. Como evitar erro?", ["Anotar tudo e repetir o pedido antes de sair", "Anotar só as trocas, que são o mais importante", "Decorar e confirmar quando o prato chegar", "Pedir para a cozinha perguntar se tiver dúvida"], 'Reveja "Anotando o pedido".'),
    q("cf-t4", "Num grupo de aniversário, um rapaz que parece menor pede um drink. O pai diz que autoriza. O que fazer?", ["Pedir o documento e não servir se for menor", "Servir, porque o responsável autorizou", "Servir uma dose menor", "Servir para o pai e deixar que ele decida"], 'Reveja "Bebida alcoólica".'),
    q("cf-t5", "O cliente está falando alto, tropeçou na cadeira e pede outra garrafa. Qual é o seu passo?", ["Chamar o responsável do turno", "Dizer que o vinho acabou", "Servir devagar, junto com água", "Recusar e levar a conta"], 'Reveja "Bebida alcoólica".'),
    q("cf-t6", "O cliente reclama que o prato demorou 50 minutos. A cozinha atrasou mesmo. Como responder?", ["Pedir desculpas, agradecer o aviso e ver o pedido agora", "Explicar que a cozinha se atrasou hoje", "Dizer que a casa está cheia e pedir paciência", "Oferecer a sobremesa por conta própria"], 'Reveja "Quando algo dá errado".'),
    q("cf-t7", "O prato frio voltou quente e o cliente já está comendo. O que ainda falta?", ["Passar na mesa para conferir se ficou bom", "Nada, o problema foi resolvido", "Evitar a mesa para não lembrar do erro", "Perguntar se ele vai querer a conta"], 'Reveja "Quando algo dá errado".'),
    q("cf-t8", "Mesa animada, copos vazios e todos conversando. Qual é a melhor forma de agir?", ["Recolher os copos com discrição e oferecer bebida numa pausa", "Interromper com educação para não perder a venda", "Deixar os copos até a conversa terminar", "Trazer outra rodada igual, sem perguntar"], 'Reveja "Servindo".'),
  ],
  // Boas práticas, fase 4
  "bp-salao": [
    q("cf-s1", "Faltam 5 minutos para abrir. Há uma mesa mancando, taças com mancha e guardanapos para repor. Já tem cliente na porta. O que não pode acontecer?", ["Alguém se sentar na mesa que balança", "Os guardanapos serem repostos depois da primeira mesa", "Você pedir ajuda a um colega", "As taças voltarem para lavar"], 'Reveja "Antes de abrir".'),
    q("cf-s2", "Ao polir as taças, uma tem uma lasca pequena na base, longe da boca. O que fazer?", ["Separar e avisar", "Usar, porque a boca está inteira", "Usar só para água", "Guardar no fundo para uma emergência"], 'Reveja "Antes de abrir".'),
    q("cf-s3", "Um copo quebrou perto de uma mesa com crianças. Qual é a sequência certa?", ["Afastar as pessoas, recolher com pá e vassoura e embrulhar", "Recolher os cacos grandes com a mão e varrer o resto", "Cobrir com um pano e limpar quando a mesa sair", "Varrer e jogar direto no lixo comum"], 'Reveja "Segurança".'),
    q("cf-s4", "Um cliente levanta a mão numa mesa que não é sua, e o colega que atende lá está de costas. O que fazer?", ["Ir até lá ou avisar quem atende a mesa", "Esperar, porque cada um cuida das suas mesas", "Fazer sinal para o cliente aguardar", "Avisar o responsável no fim da noite"], 'Reveja "Durante o serviço".'),
    q("cf-s5", "Chegou entrega de bebidas no pico do movimento e o depósito está trancado. Onde deixar as caixas?", ["Fora da passagem, sem bloquear corredor nem saída", "No corredor, encostadas na parede", "Em frente à saída de emergência, que quase não se usa", "Ao lado da porta do banheiro, por pouco tempo"], 'Reveja "Segurança".'),
    q("cf-s6", "Você precisa levar 4 pratos e 6 taças para a mesma mesa. Como fazer?", ["Em duas viagens, com o peso no centro da bandeja", "Em uma viagem, com as taças nas pontas para equilibrar", "Em uma viagem, com a bandeja longe do corpo", "Em uma viagem, com os pratos empilhados"], 'Reveja a dica sobre bandeja.'),
    q("cf-s7", "A tomada perto do balcão deu faísca, mas voltou a funcionar. O que fazer?", ["Tirar de uso e avisar o responsável", "Continuar usando e avisar no fechamento", "Usar só para aparelhos pequenos", "Cobrir com fita e seguir o serviço"], 'Reveja "Segurança".'),
    q("cf-s8", "Última mesa saiu e a equipe está cansada. O que garante que amanhã abra bem?", ["Repor a estação e seguir o checklist de fechamento", "Limpar só as mesas usadas e deixar a estação para amanhã", "Combinar de chegar mais cedo no dia seguinte", "Apagar tudo e avisar o que faltou pelo WhatsApp"], 'Reveja "Fechamento".'),
  ],
  // Vinhos, fase 2
  "aula-uvas": [
    q("cf-u1", "O cliente diz que o tinto “seca a boca”. O que ele está sentindo?", ["Taninos", "Acidez", "Corpo", "Açúcar"], 'Reveja "Três palavras que ajudam muito".'),
    q("cf-u2", "E quando o vinho “faz a boca salivar”?", ["Acidez", "Taninos", "Corpo", "Madeira"], 'Reveja "Três palavras que ajudam muito".'),
    q("cf-u3", "Qual destas uvas costuma dar o tinto mais leve?", ["Pinot Noir", "Malbec", "Cabernet Sauvignon", "Tannat"], 'Reveja "Uvas tintas".'),
    q("cf-u4", "Qual dupla costuma ser a mais encorpada e tânica?", ["Tannat e Cabernet Sauvignon", "Merlot e Pinot Noir", "Malbec e Merlot", "Pinot Noir e Malbec"], 'Reveja "Uvas tintas".'),
    q("cf-u5", "Para uma salada com queijo de cabra, qual branco combina melhor?", ["Sauvignon Blanc", "Chardonnay com barrica", "Moscato doce", "Qualquer um, desde que gelado"], 'Reveja "Uvas brancas".'),
    q("cf-u6", "O cliente quer um branco cremoso, com toque de baunilha. O que indicar?", ["Chardonnay com passagem por barrica", "Chardonnay sem madeira", "Sauvignon Blanc", "Moscato"], 'Reveja "Uvas brancas".'),
    q("cf-u7", "Um rótulo mistura Cabernet Sauvignon e Merlot. Como explicar ao cliente?", ["É um corte: a Cabernet dá corpo e a Merlot, maciez", "É um varietal: duas uvas da mesma variedade", "É um corte: a Merlot dá corpo e a Cabernet, doçura", "É um vinho mais simples, feito com sobras"], 'Reveja "Vinho de uma uva ou de várias".'),
    q("cf-u8", "Um colega afirma: “Malbec é sempre macio”. Qual é a forma mais correta de dizer?", ["Costuma ser macio, mas muda com a região e o preparo", "É sempre macio, se for da Argentina", "Nunca é macio, porque é encorpado", "Só é macio quando passa por barrica"], 'Reveja a dica em "Uvas tintas".'),
  ],
  // Vinhos, fase 3
  "aula-servico": [
    q("cf-v1", "No wine bar, uma mesa pede “um vinho bom” para uma tábua de frios. Qual é a primeira atitude?", ["Perguntar o estilo que preferem, leve ou encorpado", "Indicar o mais vendido da casa", "Sugerir o mais caro, que agrada a todos", "Trazer a carta e voltar depois"], 'Reveja "Antes de indicar, pergunte".'),
    q("cf-v2", "O cliente quer gastar até R$ 100. Como montar a indicação?", ["Duas opções até R$ 100 e uma um pouco acima, sem insistir", "Uma opção de R$ 100 e duas de R$ 180", "Só a mais barata, para não constranger", "Três acima, explicando que valem a pena"], 'Reveja "Antes de indicar, pergunte".'),
    q("cf-v3", "Você mostrou a garrafa e o cliente ficou olhando o rótulo em silêncio. O que fazer?", ["Dizer o vinho, a uva e a safra e esperar a confirmação", "Abrir, porque quem cala consente", "Levar de volta e trazer outra", "Abrir e servir um dedo para ele provar"], 'Reveja "Apresentando a garrafa".'),
    q("cf-v4", "Hora de abrir o espumante no meio do salão cheio. Qual é o jeito certo?", ["Inclinar, segurar a rolha e girar a garrafa", "Manter em pé, segurar a garrafa e girar a rolha", "Inclinar e soltar a rolha para dar o estouro", "Agitar de leve e puxar a rolha com o guardanapo"], 'Reveja "Abrindo com cuidado".'),
    q("cf-v5", "O cliente diz: “Está com cheiro de papelão molhado”. O que fazer?", ["Agradecer e chamar o responsável para conferir", "Trocar na hora, sem avisar ninguém", "Explicar que o cheiro some depois de um tempo", "Provar na frente dele para tirar a dúvida"], 'Reveja "Se o cliente reclamar do vinho".'),
    q("cf-v6", "O vinho está perfeito, mas o cliente achou muito seco e quer trocar. O que fazer?", ["Explicar com educação que não há troca e ajudar no próximo", "Trocar, porque o cliente sempre tem razão", "Trocar e cobrar metade da segunda garrafa", "Dizer que ele escolheu e encerrar o assunto"], 'Reveja "Se o cliente reclamar do vinho".'),
    q("cf-v7", "Quatro pessoas dividem uma garrafa e uma delas pede a taça “bem cheia”. Qual é o serviço padrão?", ["Cerca de um terço da taça, até a parte mais larga", "Dois terços, para não precisar voltar", "Até dois dedos da borda", "Só um dedo, para todos provarem"], 'Reveja "O serviço".'),
    q("cf-v8", "O vinho tem cor amarronzada, pouca fruta e cheiro de maçã passada. O que isso sugere?", ["Vinho oxidado", "Defeito de rolha", "Vinho avinagrado", "Passagem por barrica"], 'Reveja "Se o cliente reclamar do vinho".'),
  ],
};

/** Quantas das 5 perguntas da fase vêm daqui: nenhuma na 1, três na 2 e todas da 3 em diante. */
export const hardCount = (phaseNumber) => (phaseNumber <= 1 ? 0 : phaseNumber === 2 ? 3 : 5);
