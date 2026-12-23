// Armadura da capivara — quem ganha cada peça (regras puras, testadas em capivara-pecas.test.mjs).
// Só enfeite: não dá XP nem dinheiro e nada é gravado; sai das aulas já aprovadas na Academia.
// Os ids das aulas originais ficam aqui de propósito: aula nova no curso, ou curso arquivado,
// não tira a peça de quem já ganhou.
const VINHOS = { courseId: "curso-vinhos", lessonIds: ["aula-tipos", "aula-uvas", "aula-servico"] };
const BOAS_PRATICAS = { courseId: "curso-boas-praticas", lessonIds: ["bp-higiene", "bp-alimento-seguro", "bp-atendimento", "bp-salao"] };

export const PIECES = [
  { id: "capa", name: "Capa de Guardanapo", how: "Passe na aula Atendimento à mesa" },
  { id: "escudo", name: "Escudo de Tampa", how: "Conclua o curso de Boas práticas" },
  { id: "espada", name: "Espada Saca-Rolhas", how: "Conclua o curso de Vinhos" },
  { id: "elmo", name: "Elmo de Escorredor", how: "Faça 4 semanas seguidas de ofensiva" },
  { id: "lendaria", name: "Capivara Lendária", how: "Junte a capa, o escudo e a espada" },
];

/** Peças das aulas (o elmo vem da ofensiva, ofensiva.mjs), a partir do progresso já juntado (mergeProgress) e dos cursos publicados. */
export function gearFor(progress = {}, courses = []) {
  const lessons = progress?.lessons || {};
  const passed = (id) => !!lessons[id]?.passedAt || (lessons[id]?.attempts || []).some((a) => a.passed);
  // Vale ter passado nas aulas originais ou em todas as que estão visíveis hoje (o RH pode esconder uma).
  const done = ({ courseId, lessonIds }) => {
    const now = (courses || []).find((c) => c.id === courseId)?.lessons || [];
    return lessonIds.every(passed) || (now.length > 0 && now.every((l) => passed(l.id)));
  };
  const espada = done(VINHOS), escudo = done(BOAS_PRATICAS), capa = passed("bp-atendimento");
  return { capa, escudo, espada, lendaria: capa && escudo && espada };
}
/** Peças que apareceram entre dois momentos (para comemorar na aula aprovada). */
export function newPieces(before = {}, after = {}) { return PIECES.filter((p) => after?.[p.id] && !before?.[p.id]); }
