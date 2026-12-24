// Academia Città — regras puras (node --test).
import test from "node:test";
import assert from "node:assert/strict";
import {
  ACADEMY_RULES, LIMITS, catalogView, findLesson, seedCatalog, attemptStatus, selectQuestions, newAttempt,
  attemptStillValid, gradeAttempt, submittedRecord, lessonStates, courseSummary, badgeList, earnedBadges, academyXpEvent,
  progressAfterSubmit, progressAfterVideo, mergeWatched, watchedPct, renderLessonContent, adminRows, seededRng, youtubeId,
  cleanCourse, cleanLesson
} from "./academia.mjs";

const H = 3600 * 1000;
const T0 = Date.UTC(2026, 11, 14, 15);
const fail = (t) => ({ startedAt: t, submittedAt: t + 60000, questionIds: [], answers: {}, scorePct: 40, passed: false });
const pass = (t, pct = 80) => ({ startedAt: t, submittedAt: t + 60000, questionIds: [], answers: {}, scorePct: pct, passed: true });
const SEED = seedCatalog();
const COURSE = catalogView(SEED)[0];
const L1 = COURSE.lessons[0], L2 = COURSE.lessons[1], L3 = COURSE.lessons[2];
const answerAll = (lesson, a, right = a.questionIds.length) => {
  const byId = Object.fromEntries(lesson.questions.map((q) => [q.id, q]));
  a.questionIds.forEach((id, i) => { const q = byId[id]; a.answers[id] = i < right ? q.correct : (q.correct + 1) % 4; });
  return a;
};
const q = (i, extra = {}) => ({ id: "q" + i, text: "Pergunta " + i, options: ["A", "B", "C", "D"], correct: 1, hint: "", ...extra });

test("conteúdo inicial: curso Vinhos publicado, 3 aulas com os mesmos ids, 10 a 12 perguntas, dinheiro desligado", () => {
  assert.equal(SEED.courses.length, 1);
  assert.equal(COURSE.status, "published");
  assert.deepEqual(COURSE.lessons.map((l) => l.id), ["aula-tipos", "aula-uvas", "aula-servico"]);
  assert.deepEqual(COURSE.lessons.map((l) => l.xp), [50, 50, 60]);
  for (const l of COURSE.lessons) {
    assert.deepEqual([l.questions.length >= 10, l.questions.length <= 12], [true, true]);
    for (const qq of l.questions) { assert.equal(qq.options.length, 4); assert.ok(qq.correct >= 0 && qq.correct <= 3); }
    assert.equal(cleanLesson(l).errors.length, 0, "aula inicial passa na validação do RH");
  }
  assert.equal(L1.video.id, "Ac559iPwbEs");
});

test("catálogo: equipe vê só curso publicado e aula ativa; RH vê tudo; ordem respeitada", () => {
  const cat = {
    courses: [{ id: "b", title: "B", status: "published", order: 2 }, { id: "a", title: "A", status: "published", order: 1 }, { id: "r", title: "R", status: "draft", order: 0 }],
    lessons: [{ id: "a2", courseId: "a", order: 2 }, { id: "a1", courseId: "a", order: 1 }, { id: "a3", courseId: "a", order: 3, active: false }, { id: "r1", courseId: "r", order: 1 }],
  };
  const team = catalogView(cat);
  assert.deepEqual(team.map((c) => c.id), ["a", "b"]);
  assert.deepEqual(team[0].lessons.map((l) => l.id), ["a1", "a2"]);
  const admin = catalogView(cat, { admin: true });
  assert.deepEqual(admin.map((c) => c.id), ["r", "a", "b"]);
  assert.equal(admin[1].lessons.length, 3);
  assert.equal(findLesson(cat, "a3").id, "a3");
});

test("link do YouTube: watch, youtu.be, shorts e id puro; outro site não", () => {
  assert.equal(youtubeId("https://www.youtube.com/watch?v=Ac559iPwbEs&t=10"), "Ac559iPwbEs");
  assert.equal(youtubeId("https://youtu.be/Ac559iPwbEs"), "Ac559iPwbEs");
  assert.equal(youtubeId("youtube.com/shorts/Ac559iPwbEs"), "Ac559iPwbEs");
  assert.equal(youtubeId("Ac559iPwbEs"), "Ac559iPwbEs");
  assert.equal(youtubeId("https://vimeo.com/123"), null);
});

test("validação do curso", () => {
  assert.deepEqual(cleanCourse({ title: "  Chopp  perfeito ", status: "published" }).course.title, "Chopp perfeito");
  assert.equal(cleanCourse({ title: "x" }).errors.length, 1);
  assert.equal(cleanCourse({ title: "Chopp", status: "qualquer" }).course.status, "draft");
});

test("validação da aula: XP 1–100, 5+ perguntas completas, vídeo do YouTube", () => {
  const base = { title: "Tirar chopp", xp: 30, content: "Texto", questions: [1, 2, 3, 4, 5].map((i) => q(i)) };
  let r = cleanLesson(base);
  assert.deepEqual(r.errors, []);
  assert.equal(r.lesson.video, null);
  r = cleanLesson({ ...base, videoUrl: "https://youtu.be/Ac559iPwbEs", minWatchPct: 70 });
  assert.deepEqual(r.lesson.video, { id: "Ac559iPwbEs", url: "https://youtu.be/Ac559iPwbEs", minWatchPct: 70 });
  assert.ok(cleanLesson({ ...base, videoUrl: "https://vimeo.com/1" }).errors.some((e) => e.includes("YouTube")));
  assert.ok(cleanLesson({ ...base, xp: 0 }).errors.some((e) => e.includes("XP")));
  assert.ok(cleanLesson({ ...base, xp: 101 }).errors.some((e) => e.includes("XP")));
  assert.ok(cleanLesson({ ...base, questions: base.questions.slice(0, 4) }).errors.some((e) => e.includes("5 perguntas")));
  assert.ok(cleanLesson({ ...base, questions: [...base.questions.slice(0, 4), q(5, { correct: -1 })] }).errors.some((e) => e.includes("alternativa certa")));
  assert.ok(cleanLesson({ ...base, questions: [...base.questions.slice(0, 4), q(5, { options: ["a", "", "c", "d"] })] }).errors.some((e) => e.includes("4 alternativas")));
  assert.ok(cleanLesson({ ...base, content: "" }).errors.some((e) => e.includes("texto ou um vídeo")));
  // pergunta totalmente vazia (o RH clicou + e não preencheu) é ignorada
  assert.equal(cleanLesson({ ...base, questions: [...base.questions, { id: "vazia", text: "", options: ["", "", "", ""], correct: -1 }] }).lesson.questions.length, 5);
});

test("tentativas: 3 reprovações = pausa de 24 h; depois da pausa volta com 3", () => {
  let s = attemptStatus([fail(T0), fail(T0 + H)], T0 + 2 * H);
  assert.equal(s.attemptsLeft, 1); assert.equal(s.lockedUntil, null);
  const three = [fail(T0), fail(T0 + H), fail(T0 + 2 * H)];
  s = attemptStatus(three, T0 + 3 * H);
  assert.equal(s.attemptsLeft, 0); assert.equal(s.lockedUntil, T0 + 2 * H + 60000 + 24 * H);
  s = attemptStatus(three, T0 + 27 * H);
  assert.equal(s.attemptsLeft, 3);
  s = attemptStatus([...three, pass(T0 + 30 * H)], T0 + 31 * H);
  assert.equal(s.passed, true);
});

test("sorteio: 5 perguntas da aula, sem repetir as da última tentativa", () => {
  const rng = seededRng(7);
  const first = selectQuestions(L2, [], rng);
  assert.equal(first.length, ACADEMY_RULES.questionsPerAttempt);
  const second = selectQuestions(L2, [{ startedAt: 1, questionIds: first }], rng);
  assert.equal(second.filter((id) => first.includes(id)).length, 0);
});

test("correção: 4 de 5 passa, 3 de 5 não; dica sem revelar a resposta; resposta 0 (alternativa A) conta", () => {
  const a = answerAll(L1, newAttempt(L1, [], T0, seededRng(1)), 4);
  assert.deepEqual([gradeAttempt(L1, a).correct, gradeAttempt(L1, a).passed], [4, true]);
  const b = answerAll(L1, newAttempt(L1, [], T0, seededRng(2)), 3);
  const g2 = gradeAttempt(L1, b);
  assert.equal(g2.passed, false);
  assert.ok(g2.reviewHints.length >= 1);
  assert.ok(!("optionOrder" in submittedRecord(b, g2, T0)));
  const lesson = { id: "x", questions: [1, 2, 3, 4, 5].map((i) => q(i, { correct: 0 })) };
  const c = { questionIds: ["q1", "q2", "q3", "q4", "q5"], answers: { q1: 0, q2: 0, q3: 0, q4: 0, q5: "" } };
  assert.equal(gradeAttempt(lesson, c).correct, 4, "resposta vazia não vale como A");
});

test("avaliação guardada no celular deixa de valer se o RH trocou as perguntas", () => {
  const a = newAttempt(L1, [], T0, seededRng(3));
  assert.equal(attemptStillValid(a, L1), true);
  assert.equal(attemptStillValid(a, { ...L1, questions: L1.questions.filter((x) => x.id !== a.questionIds[0]) }), false);
  assert.equal(attemptStillValid(a, L2), false);
});

test("aulas abrem em ordem; vídeo obrigatório só na aula com vídeo", () => {
  let rows = lessonStates(COURSE, { lessons: {} }, T0);
  assert.deepEqual(rows.map((r) => r.state), ["open", "locked", "locked"]);
  assert.equal(rows[0].videoDone, false); assert.equal(rows[1].videoDone, true);
  let p = progressAfterVideo({}, "e1", "aula-tipos", "player", T0);
  p = progressAfterSubmit(p, "e1", L1, pass(T0, 100));
  rows = lessonStates(COURSE, p, T0);
  assert.deepEqual(rows.map((r) => r.state), ["passed", "open", "locked"]);
  assert.equal(courseSummary(COURSE, p, T0).xp, 50);
  assert.equal(courseSummary(COURSE, p, T0).totalXp, 160);
});

test("XP já ganho não muda se o RH alterar o XP da aula depois", () => {
  const p = progressAfterSubmit({}, "e1", L1, pass(T0));
  const course2 = { ...COURSE, lessons: [{ ...L1, xp: 90 }, L2, L3] };
  assert.equal(courseSummary(course2, p).xp, 50);
});

test("progresso guarda só as últimas 20 tentativas e não perde a aprovação", () => {
  let p = progressAfterSubmit({}, "e1", L2, pass(T0));
  const passedAt = p.lessons["aula-uvas"].passedAt;
  for (let i = 0; i < 30; i++) p = progressAfterSubmit(p, "e1", L2, fail(T0 + i));
  assert.equal(p.lessons["aula-uvas"].attempts.length, 20);
  assert.equal(p.lessons["aula-uvas"].passedAt, passedAt);
});

test("conquistas: primeira aula, de primeira, nota 100 e uma por curso", () => {
  const courses = [COURSE];
  assert.deepEqual(badgeList(courses).map((b) => b.id), ["primeira-aula", "de-primeira", "nota-100", "curso:curso-vinhos"]);
  let p = progressAfterSubmit({}, "e", L1, fail(T0));
  assert.equal(earnedBadges(courses, p).size, 0);
  p = progressAfterSubmit(p, "e", L1, pass(T0 + H));
  assert.deepEqual([...earnedBadges(courses, p)], ["primeira-aula"]);
  p = progressAfterSubmit(p, "e", L2, pass(T0 + 2 * H, 100));
  p = progressAfterSubmit(p, "e", L3, pass(T0 + 3 * H));
  assert.deepEqual([...earnedBadges(courses, p)].sort(), ["curso:curso-vinhos", "de-primeira", "nota-100", "primeira-aula"]);
});

test("evento de XP: id fixo por aula, pontos da aula (1–100), sem validação do RH", () => {
  const ev = academyXpEvent({ employeeId: "emp1", lesson: L3, actorUid: "u1" });
  assert.equal(ev.id, "emp1_academy_lesson_training_aula-servico");
  assert.equal(ev.data.points, 60);
  assert.equal(ev.data.validatedBy, null);
  assert.equal(academyXpEvent({ employeeId: "emp1", lesson: { ...L3, xp: 500 } }), null);
  assert.equal(academyXpEvent({ employeeId: "emp1", lesson: null }), null);
  assert.equal(LIMITS.xpMax, 100);
});

test("vídeo: segundos repetidos ou pulados não contam duas vezes", () => {
  const w = mergeWatched(mergeWatched([], [0, 1, 2, 2, 3], 10), [3, 4, 50], 10);
  assert.deepEqual(w, [0, 1, 2, 3, 4]);
  assert.equal(watchedPct(w, 10), 50);
});

test("conteúdo é escapado (sem HTML vindo do texto do RH)", () => {
  const html = renderLessonContent("## Título <b>\n- **forte** <script>\n> dica\n>> exemplo\n<img src=x onerror=alert(1)>");
  assert.ok(!html.includes("<script>") && !html.includes("<img"));
  assert.ok(html.includes("<strong>forte</strong>"));
});

test("painel do RH: só ativos, quem fez mais primeiro, por curso", () => {
  const emps = [{ id: "a", fullName: "Ana", status: "active" }, { id: "b", fullName: "Bruno", status: "active" }, { id: "c", fullName: "Caio", status: "inactive" }];
  const docs = [{ id: "b", employeeId: "b", lessons: { "aula-tipos": { passedAt: T0, xp: 50, attempts: [pass(T0)] }, "outra-aula": { attempts: [fail(T0)] } } }];
  const rows = adminRows(COURSE, emps, docs, T0);
  assert.deepEqual(rows.map((r) => r.id), ["b", "a"]);
  assert.equal(rows[0].summary.done, 1); assert.equal(rows[0].tries, 1); assert.equal(rows[1].started, false);
});

test("equipe na academia: aula atual e o que falta, sem filtro por curso", async () => {
  const m = await import("./academia.mjs");
  const C = { id: "c1", title: "Vinhos", status: "published", lessons: [
    { id: "a1", title: "Tipos", xp: 50, video: { id: "v1" } }, { id: "a2", title: "Uvas", xp: 50, video: { id: "v2" } }] };
  const C2 = { id: "c2", title: "Drinks", status: "published", lessons: [{ id: "b1", title: "Caipis", xp: 50, video: null }] };
  const emps = [{ id: "ana", fullName: "Ana", status: "active" }, { id: "bia", fullName: "Bia", status: "active" }, { id: "caio", fullName: "Caio", status: "active" }, { id: "old", fullName: "Old", status: "inactive" }];
  const docs = [
    { employeeId: "ana", lessons: { a1: { videoDoneAt: 1, passedAt: 2 }, a2: { openedAt: 3, watchPct: 40 } } },
    { employeeId: "bia", lessons: { a1: { openedAt: 10 }, b1: { attempts: [{ submittedAt: 20, scorePct: 40, passed: false }] } } },
  ];
  const t = m.teamProgress([C, C2], emps, docs, 100);
  assert.deepEqual(t.people.map((p) => p.name), ["Bia", "Ana"], "mais recente primeiro");
  const ana = t.people.find((p) => p.id === "ana").courses[0];
  assert.equal(ana.index, 2); assert.equal(ana.label, "Assistindo o vídeo (40%)");
  const bia = t.people.find((p) => p.id === "bia");
  assert.equal(bia.courses.length, 2, "os dois cursos aparecem juntos");
  assert.equal(bia.courses.find((r) => r.course.id === "c1").label, "Abriu a aula");
  assert.equal(bia.courses.find((r) => r.course.id === "c2").label, "Fazendo a prova (1 tentativa)");
  assert.deepEqual(t.notStarted.map((x) => x.name), ["Caio"]);
  const done = m.teamProgress([C], [emps[0]], [{ employeeId: "ana", lessons: { a1: { passedAt: 1 }, a2: { passedAt: 5 } } }], 100);
  assert.equal(done.people[0].courses[0].label, "✓ Curso concluído");
});

test("andamento do vídeo: grava ao abrir e a cada 10%, nunca desce", async () => {
  const m = await import("./academia.mjs");
  assert.equal(m.shouldSaveWatch(undefined, 0), true);
  assert.equal(m.shouldSaveWatch({ openedAt: 1, watchPct: 12 }, 19), false);
  assert.equal(m.shouldSaveWatch({ openedAt: 1, watchPct: 12 }, 21), true);
  assert.equal(m.shouldSaveWatch({ openedAt: 1, videoDoneAt: 2 }, 90), false);
  const p1 = m.progressAfterWatch({ welcomeDoneAt: 5, lessons: { x: { attempts: [] } } }, "e", "a1", 0, 1000);
  assert.equal(p1.lessons.a1.openedAt, 1000); assert.equal(p1.welcomeDoneAt, 5); assert.ok(p1.lessons.x);
  const p2 = m.progressAfterWatch(p1, "e", "a1", 35, 2000);
  assert.equal(p2.lessons.a1.openedAt, 1000); assert.equal(p2.lessons.a1.watchPct, 35);
  assert.equal(m.progressAfterWatch(p2, "e", "a1", 10, 3000).lessons.a1.watchPct, 35);
});

test("cursos prontos: entram como rascunho e cada aula passa na validação do RH", async () => {
  const { extraSeedCourses, cleanLesson, cleanCourse } = await import("./academia.mjs");
  const extras = extraSeedCourses();
  assert.deepEqual(extras.map((x) => x.course.id), ["curso-boas-praticas", "curso-atendimento-vendas", "curso-etiquetas"]);
  // nenhum id repete, nem os do curso inicial
  const ids = new Set(seedCatalog().lessons.flatMap((l) => [l.id, ...l.questions.map((q) => q.id)]));
  const unique = (id) => { assert.ok(!ids.has(id), id); ids.add(id); };
  for (const { course, lessons } of extras) {
    assert.equal(course.status, "draft");
    assert.equal(cleanCourse(course).errors.length, 0);
    assert.equal(lessons.length, course.id === "curso-etiquetas" ? 2 : 4);
    for (const l of lessons) {
      unique(l.id);
      const r = cleanLesson(l);
      assert.deepEqual(r.errors, [], l.id);
      assert.deepEqual(r.lesson.questions, l.questions, l.id + ": nada pode ser cortado pelos limites");
      assert.equal(l.questions.length, 10, l.id);
      for (const q of l.questions) { unique(q.id); assert.equal(new Set(q.options).size, 4, q.id); assert.ok(q.correct >= 0 && q.correct < 4, q.id); }
    }
  }
});

test("Atendimento e vendas: as dicas apontam para partes que existem e as perguntas do mapa seguem o formato", async () => {
  const { extraSeedCourses, cleanLesson } = await import("./academia.mjs");
  const { HARD_VENDAS } = await import("./functions/chefao-perguntas-vendas.mjs");
  const lessons = extraSeedCourses().find((x) => x.course.id === "curso-atendimento-vendas").lessons;
  const plain = (s) => s.replaceAll('"', "");
  const hintOk = (l, q) => { for (const [, part] of q.hint.matchAll(/"([^"]+)"/g)) assert.ok(plain(l.content).includes("## " + part), `${q.id}: ${part}`); };
  for (const l of lessons) l.questions.forEach((q) => hintOk(l, q));
  assert.deepEqual(Object.keys(HARD_VENDAS), lessons.slice(1).map((l) => l.id));
  const ids = new Set();
  for (const [id, questions] of Object.entries(HARD_VENDAS)) {
    const l = lessons.find((x) => x.id === id);
    assert.equal(questions.length, 8, id);
    assert.deepEqual(cleanLesson({ ...l, questions }).errors, [], id);
    assert.deepEqual(cleanLesson({ ...l, questions }).lesson.questions, questions, id);
    for (const q of questions) { assert.ok(!ids.has(q.id), q.id); ids.add(q.id); assert.equal(q.correct, 0); assert.equal(new Set(q.options).size, 4, q.id); hintOk(l, q); }
  }
});

test("texto corrigido só entra em rascunho que o RH não editou", async () => {
  const { extraSeedCourses, staleDraftLessons } = await import("./academia.mjs");
  const [, { course, lessons }] = extraSeedCourses();
  const at = { toMillis: () => 5 }, later = { toMillis: () => 9 };
  const cat = (status, updatedAt, content = "velho") => ({ courses: [{ ...course, status }], lessons: lessons.map((l, i) => ({ ...l, content: i ? l.content : content, createdAt: at, updatedAt })) });
  const ids = (c) => staleDraftLessons(c).map((l) => l.id);
  assert.deepEqual(ids(cat("draft", at)), ["av-conhecer"]);
  assert.deepEqual(ids(cat("draft", later)), [], "editada pelo RH");
  assert.deepEqual(ids(cat("published", at)), [], "publicado");
  assert.deepEqual(ids(cat("draft", at, lessons[0].content)), [], "já igual");
  assert.deepEqual(ids({ courses: [], lessons: [] }), []);
});

test("Etiquetas: dicas apontam para partes que existem e a etiqueta vira quadro seguro", async () => {
  const { extraSeedCourses, renderLessonContent } = await import("./academia.mjs");
  const plain = (s) => s.replaceAll('"', "");
  for (const l of extraSeedCourses().find((x) => x.course.id === "curso-etiquetas").lessons) {
    for (const q of l.questions) for (const [, part] of q.hint.matchAll(/"([^"]+)"/g)) assert.ok(plain(l.content).includes("## " + part), `${q.id}: ${part}`);
    assert.doesNotMatch(renderLessonContent(l.content), /<p>\|/, l.id);
  }
  const html = renderLessonContent("- a\n| Produto: <b>x</b>\n| Usar até: 12/01\nfim\n| A: 1");
  assert.equal(html, '<ul><li>a</li></ul>\n<dl class="ac-label"><div><dt>Produto</dt><dd>&lt;b&gt;x&lt;/b&gt;</dd></div><div><dt>Usar até</dt><dd>12/01</dd></div></dl>\n<p>fim</p>\n<dl class="ac-label"><div><dt>A</dt><dd>1</dd></div></dl>');
});

test("aula 2 de Boas práticas: corrige só os números antigos e respeita o que o RH editou", async () => {
  const { extraSeedCourses, fixedBoasPraticas } = await import("./academia.mjs");
  const id = "bp-alimento-seguro";
  const now = extraSeedCourses()[0].lessons.find((l) => l.id === id);
  assert.equal(fixedBoasPraticas(now), null, "o texto novo já sai certo");
  assert.match(now.content, /75 °C/); assert.match(now.content, /3 dias/);
  const old = "Do RH.\n- **Cozinhar**: o centro do alimento precisa chegar a **70 °C**.\n> dura no máximo **5 dias**, se a casa não definir prazo menor. Fim";
  const fixed = fixedBoasPraticas({ id, content: old });
  assert.match(fixed, /^Do RH\.\n.*75 °C/); assert.match(fixed, /\*\*3 dias\*\*.*Fim$/);
  assert.equal(fixedBoasPraticas({ id, content: fixed }), null, "não repete");
  assert.equal(fixedBoasPraticas({ id, content: "Na casa, 4 dias." }), null);
  assert.equal(fixedBoasPraticas({ id: "outra", content: old }), null);
});

test("cartão do Ponto: escolhe a próxima aula liberada", async () => {
  const { nextLesson } = await import("./academia.mjs");
  const A = { id: "a", lessons: [{ id: "a1", xp: 10 }, { id: "a2", xp: 10, video: { id: "x" } }] };
  const B = { id: "b", lessons: [{ id: "b1", xp: 10 }, { id: "b2", xp: 10 }] };
  const W = { welcomeDoneAt: 1 };
  assert.equal(nextLesson([A, B], { lessons: {} }, T0), null, "sem boas-vindas não sugere");
  assert.equal(nextLesson([], W, T0), null, "sem curso publicado");
  const novo = nextLesson([A, B], W, T0);
  assert.equal(novo.lesson.id, "a1"); assert.equal(novo.started, false); assert.equal(novo.index, 1); assert.equal(novo.total, 2);
  // continua o curso mexido por último, não o primeiro da ordem
  const meio = nextLesson([A, B], { ...W, lessons: { a1: { openedAt: 10 }, b1: { passedAt: 20 } } }, T0);
  assert.equal(meio.lesson.id, "b2"); assert.equal(meio.started, true);
  // vídeo assistido: falta só a avaliação
  const prova = nextLesson([A], { ...W, lessons: { a1: { passedAt: 5 }, a2: { videoDoneAt: 9 } } }, T0);
  assert.equal(prova.lesson.id, "a2"); assert.equal(prova.quizOnly, true);
  assert.equal(nextLesson([A], { ...W, lessons: { a1: { passedAt: 5 }, a2: { passedAt: 9 } } }, T0), null, "tudo concluído");
  // em pausa: não insiste na mesma aula; sugere outro curso se houver
  const pausa = { ...W, lessons: { a1: { attempts: [fail(T0), fail(T0 + 1), fail(T0 + 2)] } } };
  assert.equal(nextLesson([A], pausa, T0 + H), null);
  assert.equal(nextLesson([A, B], pausa, T0 + H).lesson.id, "b1");
});

// Exemplos inventados de propósito: receita da casa não entra neste repositório.
function courseFile(over = {}) {
  const question = (n) => ({ id: `x-${n}`, text: `Pergunta ${n}?`, options: ["a", "b", "c", "d"], correct: 0, hint: "" });
  return { tipo: "rh-citta-curso", versao: 1, course: { id: "curso-exemplo", title: "Curso de exemplo", subtitle: "", emoji: "🍽️", status: "published" },
    lessons: [{ id: "ex-um", title: "Aula um", summary: "", minutes: 5, xp: 50, content: "Texto", questions: [1, 2, 3, 4, 5].map(question) }], ...over };
}
test("importar curso por arquivo: entra sempre como rascunho, com o gabarito para separar", async () => {
  const { parseCourseFile, splitAnswerKey } = await import("./academia.mjs");
  const r = parseCourseFile("\uFEFF" + JSON.stringify(courseFile()), 7);
  assert.deepEqual(r.errors, []);
  assert.equal(r.course.status, "draft");
  assert.equal(r.course.order, 7);
  assert.equal(r.lessons[0].courseId, "curso-exemplo");
  assert.equal(r.lessons[0].video, null);
  const { lesson, key } = splitAnswerKey(r.lessons[0]);
  assert.ok(!JSON.stringify(lesson).includes("correct"));
  assert.equal(Object.keys(key.answers).length, 5);
});
test("importar curso por arquivo: recusa arquivo errado, id inválido, aula repetida e aula incompleta", async () => {
  const { parseCourseFile } = await import("./academia.mjs");
  const errs = (x) => parseCourseFile(typeof x === "string" ? x : JSON.stringify(x)).errors;
  assert.match(errs("oi")[0], /não é um curso/);
  assert.match(errs({ backup: true })[0], /não é um curso/);
  assert.match(errs("null")[0], /não é um curso/);
  const base = courseFile();
  assert.match(errs({ ...base, course: { ...base.course, id: "../admins/x" } })[0], /identificação/);
  assert.match(errs({ ...base, lessons: [] })[0], /1 a 30/);
  assert.match(errs({ ...base, lessons: [base.lessons[0], base.lessons[0]] })[0], /Aula 2/);
  assert.match(errs({ ...base, lessons: [{ ...base.lessons[0], questions: [] }] })[0], /Aula 1: .*5 perguntas/);
  const twin = base.lessons[0].questions.map((q) => ({ ...q, id: "igual" }));
  assert.match(errs({ ...base, lessons: [{ ...base.lessons[0], questions: twin }] })[0], /mesma identificação/);
});
test("importar curso por arquivo: troca só rascunho e não toca em publicado nem em aula de outro curso", async () => {
  const { parseCourseFile, courseFileAction } = await import("./academia.mjs");
  const parsed = parseCourseFile(JSON.stringify(courseFile()));
  const cat = (status, courseId = "curso-exemplo") => ({ courses: [{ id: "curso-exemplo", status }], lessons: [{ id: "ex-um", courseId }] });
  assert.equal(courseFileAction({ courses: [], lessons: [] }, parsed).action, "create");
  assert.equal(courseFileAction(cat("draft"), parsed).action, "replace");
  assert.equal(courseFileAction(cat("published"), parsed).action, "blocked");
  assert.equal(courseFileAction(cat("archived"), parsed).action, "blocked");
  assert.equal(courseFileAction(cat("draft", "outro"), parsed).action, "blocked");
});
