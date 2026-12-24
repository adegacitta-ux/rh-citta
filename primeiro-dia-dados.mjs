// "O primeiro dia" (Academia › Capivara Città): mapa, missão e perguntas. Só dados, testados em primeiro-dia.test.mjs.
// Repositório público: aqui só entra regra geral de atendimento e higiene, nunca receita ou medida da casa.
// ===== Mapa: cada tela tem 10 x 8 quadradinhos =====
export const MAPA = {
  praca: { zone: "rua", porta: ["patio", 80, 106, "cima"], rows: ["HHHHHHHHHH", "HHHHHHHHHH", "HHDDHHHHHH", "..........", ",.....,,,,", ",.....,,,,", "..........", "##########"] },
  patio: { zone: "patio", luzes: true, to: { cima: "salao", direita: "parreiral" }, sai: ["praca", 48, 58, "baixo"], rows: ["####..####", "####....j#", "#TTT.....#", "#iii......", "#iii......", "#mm..Y.ll#", "#j.......#", "####XX####"] },
  parreiral: { zone: "jardim", luzes: true, to: { esquerda: "patio" }, rows: ["##########", "#.d..d..,#", "#........#", "pp......V#", "pp.......#", "#.......x#", "#.d..d..,#", "##########"] },
  salao: { zone: "bar", to: { baixo: "patio", direita: "bar" }, rows: ["##########", "#1.EEEEEB#", "#........#", "#..GR.....", "#.........", "#sMM..mm.#", "#........#", "####..####"] },
  bar: { zone: "bar", to: { esquerda: "salao", cima: "cozinha" }, rows: ["#####..###", "#kkkk..oo#", "#cccc..zz#", ".........#", ".......A.#", "#.mm...2.#", "#3...5...#", "##########"] },
  cozinha: { zone: "cozinha", to: { baixo: "bar" }, rows: ["##########", "#ff.hh.PP#", "#........#", "#........#", "#4.tt.N..#", "#........#", "#W..L....#", "#####..###"] },
};
// Materiais da estação de serviço; a taça lascada é a pegadinha
export const COISAS = {
  1: { id: "comanda", texto: "Comanda e caneta! Dica do curso: anote tudo e repita o pedido no final." },
  2: { id: "saca", texto: "Saca-rolhas! Num boteco de vinhos, não pode faltar na estação." },
  3: { id: "bandeja", texto: "Bandeja! Dica do curso: peso maior no centro, perto do corpo." },
  4: { id: "pano", texto: "Pano limpo! Dica do curso: pano de limpeza não vai para o ombro." },
  5: { id: "lascada" },
};
export const MATERIAIS = ["comanda", "saca", "bandeja", "pano"];

// ===== Missão: um passo de cada vez =====
export const FIM = 12;
export const PASSOS = [ // [o que fazer agora, linha da lista de tarefas]
  ["Entre pelo portão, cruze o quintal e fale com a Kátia no salão.", 0], ["Lave as mãos na pia branca da cozinha, atrás do bar.", 1], ["", 2], ["Limpe a mesa suja do salão.", 3],
  ["Uma cliente chegou! Receba na porta do salão.", 4], ["Atenda a cliente na mesa.", 5], ["Confirme com a cozinheira, na cozinha.", 5], ["Volte à mesa da cliente com a resposta.", 5],
  ["Caiu bebida no chão do salão! Seque antes de servir.", 6], ["Pegue a taça no balcão do bar, à direita do salão.", 7], ["Leve a taça até a cliente.", 7], ["Fale com a Kátia e faça a avaliação.", 8], ["Primeiro dia concluído! Explore a casa à vontade.", 9],
];
export const LISTA = ["Conhecer a Kátia", "Lavar as mãos", "Juntar 4 materiais", "Limpar e montar a mesa", "Receber a cliente", "Atender e cuidar da alergia", "Secar o chão", "Servir o vinho", "Fazer a avaliação"];

// ===== Avaliação: 5 perguntas dos cursos, passa com 4 (os mesmos 80% da Academia) =====
export const AVALIA = [ // a primeira alternativa é a certa; o app embaralha
  ["Quanto dura uma boa lavagem de mãos?", ["40 a 60 segundos", "5 segundos", "Só molhar já basta"]],
  ["Como secar as mãos?", ["Com papel toalha", "No avental", "No pano de prato"]],
  ["O cliente chegou e você está ocupado. E agora?", ["Cumprimento e aviso que já vou", "Finjo que não vi", "Peço para esperar lá fora"]],
  ["Perguntam se o prato tem amendoim e você não sabe.", ["Confirmo com a cozinha", "Digo que acho que não", "Digo \"não sei\" e saio"]],
  ["Por que repetir o pedido no final?", ["Para conferir trocas e restrições", "Para ganhar tempo", "Para mostrar boa memória"]],
  ["Achou uma taça lascada. O que faz?", ["Separo e aviso", "Uso com cuidado", "Sirvo só água nela"]],
  ["Caiu cerveja no chão do salão.", ["Seco na hora e sinalizo se precisar", "Espero o fim da noite", "Jogo um guardanapo em cima"]],
  ["Como carregar a bandeja?", ["Peso no centro, perto do corpo", "Peso nas pontas", "Com uma mão só, bem cheia"]],
];

/** Progresso novo ou o que estava guardado neste aparelho, sem confiar no formato. */
export function lerDia(salvo) {
  const novo = { f: { passo: 0, pontos: 0, certas: 0, total: 0 }, safe: { room: "praca", x: 96, y: 72 }, saved: false };
  if (!salvo?.f || !MAPA[salvo.safe?.room] || !(salvo.f.passo >= 0 && salvo.f.passo <= FIM)) return novo;
  return { f: { ...novo.f, ...salvo.f }, safe: salvo.safe, saved: true };
}
/** Primeiro nome, como a pessoa gosta de ler: "MARIA SILVA" vira "Maria". */
export function primeiroNome(nome) { const n = String(nome || "").trim().split(/\s+/)[0].slice(0, 14); return n ? n[0].toUpperCase() + n.slice(1).toLowerCase() : "Capivara"; }
/** Falas com dados reais da pessoa. meta: % da meta coletiva que ela já vê no app. xp: XP do checklist em 7 dias. Dado que falta não vira fala. */
export function comentarios({ meta, xp } = {}) {
  const falta = Math.ceil((100 - meta) * 10) / 10, n = falta.toLocaleString("pt-BR");
  return {
    meta: !(meta > 0) ? "" : meta >= 100 ? "E tem notícia boa: a equipe bateu a meta do mês!" : `E olha a meta do mês: ${falta < 2 ? "falta" : "faltam"} ${n}% para a equipe chegar lá. Cada mesa bem atendida ajuda!`,
    xp: xp > 0 ? `Vi seu checklist: ${xp.toLocaleString("pt-BR")} XP nos últimos 7 dias. Mandou bem, {nome}!` : "",
  };
}
