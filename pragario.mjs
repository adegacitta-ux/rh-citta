// Pragário (Ronan, 23/12/2026): álbum das pragas do jogo. Cada praga derrotada abre um desenho e uma dica.
// Nada é gravado aqui: capangas saem das fases conquistadas, a Baratinha do treino vencido, e o chefão das
// semanas em que a pessoa ajudou (academy_phases.helped, gravado pela função) e a equipe venceu.
import { BOSSES, newPhaseFoe } from "./chefao-regras.mjs?v=20261223-ofensiva1";

// As dicas repetem o que as aulas ensinam. Mudou a aula, mude aqui.
const BOSS_TIPS = {
  barata: "Barata procura comida, água e esconderijo. Feche o lixo, limpe as migalhas no fim do turno e avise se achar fresta ou ralo aberto.",
  rato: "Caixa roída ou sinal de rato? Não use o produto e avise o responsável na hora. Estoque organizado e fora do chão ajuda a perceber cedo.",
  rolha: "Cheiro de mofo ou papelão molhado pode ser defeito de rolha. Agradeça, não discuta e chame o responsável do turno para conferir.",
};
const HENCH_TIPS = [
  "Lave as mãos de 40 a 60 segundos: depois do banheiro, do lixo, do celular e ao trocar de tarefa.",
  "Cru e pronto não se misturam. Troque ou lave a tábua e a faca entre um e outro.",
  "Geladeira a 4 °C ou menos. Porta aberta à toa esquenta tudo lá dentro.",
  "O centro do alimento precisa chegar a 75 °C no cozimento.",
  "Etiqueta com o que é, a data do preparo e o usar até. Sem etiqueta, ninguém sabe se ainda serve.",
];

export const PESTS = [
  ...BOSSES.map((b) => ({ id: b.id, kind: "chefao", name: b.name, art: [b.id, 0], tip: BOSS_TIPS[b.id], how: "Chefão da semana: ajude a equipe a derrotar." })),
  ...HENCH_TIPS.map((tip, i) => ({ id: "capanga" + (i + 1), kind: "capanga", tint: i + 1, name: newPhaseFoe("x", i + 1).name, art: ["capanga", i + 1], tip, how: `Vença a fase ${i + 1} de qualquer curso.` })),
  { id: "baratinha", kind: "treino", name: "Baratinha", art: ["capanga", 1], tip: "Limpe enquanto trabalha. Sujeira pequena resolvida na hora não vira problema no fim do turno.", how: "Vença um treino da capivara." },
];

/** Semanas em que a pessoa acertou o chefão, da mais nova para a mais velha: [["2026-12-21", "barata"], ...]. */
export const helpedWeeks = (phases) => Object.entries(phases?.helped || {}).sort(([a], [b]) => (a < b ? 1 : -1));

/** Ids das pragas derrotadas. courses = [{ lessons: [{ id }] }] na ordem do mapa; beaten = chefões vencidos com a ajuda da pessoa. */
export function caught(phases, courses = [], beaten = []) {
  const got = new Set(beaten);
  for (const c of courses) c.lessons.forEach((l, i) => { if (phases?.cleared?.[l.id]) got.add("capanga" + newPhaseFoe(l.id, i + 1).tint); });
  if (phases?.boosts?.length) got.add("baratinha");
  return got;
}
