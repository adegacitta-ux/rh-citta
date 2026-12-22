// Lembrete semanal da Academia: quem começou um curso publicado e está há 7 dias sem mexer nele
// (testado em academia-lembrete.test.mjs). Só avisa: não muda progresso, XP nem R$.
import { attemptStatus } from "./academia-prova.mjs";
import { DEAD_TOKEN_CODES } from "./xp-aviso.mjs";

export const IDLE_DAYS = 7;
const DAY = 24 * 3600 * 1000;
const byOrder = (a, b) => (a.order || 0) - (b.order || 0);
const cut = (s, n) => { const t = String(s || "").trim(); return t.length > n ? t.slice(0, n - 1) + "…" : t; };

// Cursos publicados com as aulas visíveis, em ordem (mesmo critério da tela da equipe).
export function publishedCourses(courses, lessons) {
  return courses.filter((c) => c.status === "published")
    .sort((a, b) => byOrder(a, b) || String(a.title).localeCompare(String(b.title), "pt-BR"))
    .map((c) => ({ ...c, lessons: lessons.filter((l) => l.courseId === c.id && l.active === true).sort(byOrder) }))
    .filter((c) => c.lessons.length);
}

// Mesma escolha do cartão "Continuar aula" (nextLesson em academia.mjs; o teste compara as duas),
// mas só devolve a aula se a pessoa já começou o curso e está parada há IDLE_DAYS.
// progress = academy_progress (celular); results = academy_results (servidor).
export function stalledLesson(courses, progress = {}, results = {}, now = Date.now()) {
  if (!(Number(progress?.welcomeDoneAt) > 0)) return null;
  const mine = (id) => {
    const a = progress?.lessons?.[id] || {}, b = results?.lessons?.[id] || {};
    const attempts = [...(a.attempts || []), ...(b.attempts || [])];
    const passedAt = b.passedAt || a.passedAt || 0;
    const last = Math.max(0, ...[a.openedAt, a.videoDoneAt, passedAt, ...attempts.map((t) => t.submittedAt)].map((v) => Number(v) || 0));
    return { status: attemptStatus(attempts, now), passedAt, videoDone: !!a.videoDoneAt, last };
  };
  let best = null;
  for (const course of courses) {
    const rows = course.lessons.map((lesson) => ({ lesson, ...mine(lesson.id) }));
    const idx = rows.findIndex((r) => !r.passedAt && !r.status.passed);
    if (idx < 0 || rows[idx].status.lockedUntil) continue; // concluído ou em pausa de 24 h
    const last = Math.max(...rows.map((r) => r.last));
    if (!last || (best && last <= best.last)) continue;
    const { lesson, videoDone } = rows[idx];
    best = { course, lesson, index: idx + 1, total: rows.length, last, quizOnly: !!lesson.video?.id && videoDone };
  }
  return best && now - best.last >= IDLE_DAYS * DAY ? best : null;
}

export function academiaNotice(n) {
  if (!n) return null;
  return {
    title: n.quizOnly ? "🎓 Falta só a avaliação da sua aula" : "🎓 Que tal " + (n.lesson.minutes || 5) + " min de aula hoje?",
    body: cut(n.lesson.title, 60) + " · aula " + n.index + " de " + n.total + " · vale " + n.lesson.xp + " XP. Toque para continuar.",
    tag: "rh-citta-academia",
    url: "./",
  };
}

// Lê a Academia uma vez e envia. Falha com uma pessoa não impede o aviso das outras.
export async function enviarLembretesAcademia({ db, messaging, now = Date.now(), arrayRemove, onError = () => {} }) {
  const total = { stalled: 0, withoutPush: 0, sent: 0, failed: 0, removed: 0 };
  const read = async (ref) => (await ref.get()).docs.map((d) => ({ ...d.data(), id: d.id }));
  const [allCourses, lessons] = await Promise.all([
    read(db.collection("academy_courses").where("status", "==", "published")), read(db.collection("academy_lessons")),
  ]);
  const courses = publishedCourses(allCourses, lessons);
  if (!courses.length) return total;
  const [employees, progress, results] = await Promise.all([
    read(db.collection("employees").where("status", "==", "active")), read(db.collection("academy_progress")), read(db.collection("academy_results")),
  ]);
  const progressBy = new Map(progress.map((p) => [p.id, p])), resultsBy = new Map(results.map((r) => [r.id, r]));
  for (const { id } of employees) {
    try {
      const notice = academiaNotice(stalledLesson(courses, progressBy.get(id), resultsBy.get(id), now));
      if (!notice) continue;
      total.stalled++;
      const tokSnap = await db.doc("push_tokens/" + id).get();
      const tokens = tokSnap.exists ? (tokSnap.data().tokens || []).filter((t) => typeof t === "string" && t) : [];
      if (!tokens.length) { total.withoutPush++; continue; }
      // TTL de 6 h: celular desligado à tarde não recebe convite de aula de madrugada.
      const res = await messaging.sendEachForMulticast({ tokens, data: notice, webpush: { headers: { Urgency: "normal", TTL: "21600" } } });
      total.sent += res.successCount;
      total.failed += res.failureCount;
      const dead = tokens.filter((t, i) => !res.responses[i].success && DEAD_TOKEN_CODES.includes(res.responses[i].error?.code));
      if (dead.length) {
        await tokSnap.ref.update({ tokens: arrayRemove(...dead) }).catch(() => {});
        total.removed += dead.length;
      }
    } catch (error) { total.failed++; onError(id, error); }
  }
  return total;
}
