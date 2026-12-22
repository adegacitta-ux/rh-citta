import test from "node:test";
import assert from "node:assert/strict";
import { publishedCourses, stalledLesson, academiaNotice, enviarLembretesAcademia } from "./functions/academia-lembrete.mjs";
import { catalogView, mergeProgress, nextLesson } from "./academia.mjs";

const DAY = 24 * 3600 * 1000, NOW = Date.UTC(2026, 11, 29, 18);
const old = NOW - 8 * DAY;
const COURSES = [
  { id: "vinho", title: "Vinhos", status: "published", order: 1 },
  { id: "boas", title: "Boas práticas", status: "published", order: 2 },
  { id: "rasc", title: "Rascunho", status: "draft", order: 0 },
];
const LESSONS = [
  { id: "v2", courseId: "vinho", order: 2, title: "Uvas", minutes: 8, xp: 50, active: true },
  { id: "v1", courseId: "vinho", order: 1, title: "O que é vinho", minutes: 5, xp: 30, active: true, video: { id: "abcdefghijk" } },
  { id: "v0", courseId: "vinho", order: 0, title: "Escondida", xp: 10, active: false },
  { id: "b1", courseId: "boas", order: 1, title: "Higiene", minutes: 5, xp: 50, active: true },
  { id: "r1", courseId: "rasc", order: 1, title: "Rascunho", xp: 10, active: true },
];
const courses = publishedCourses([...COURSES], LESSONS);
const W = { welcomeDoneAt: 1 };
const fail = (t) => ({ startedAt: t - 1000, submittedAt: t, passed: false });

test("lembrete da Academia: só curso publicado e aula visível, em ordem", () => {
  assert.deepEqual(courses.map((c) => [c.id, c.lessons.map((l) => l.id)]), [["vinho", ["v1", "v2"]], ["boas", ["b1"]]]);
});

test("lembrete da Academia: quem recebe e quem não recebe", () => {
  const id = (p, r) => stalledLesson(courses, p, r, NOW)?.lesson.id ?? null;
  assert.equal(id({ ...W, lessons: { v1: { openedAt: old } } }), "v1");
  assert.equal(id({ ...W, lessons: { v1: { openedAt: old } } }, { lessons: { v1: { passedAt: old } } }), "v2", "aprovação vem do servidor");
  assert.equal(id({ ...W, lessons: { v1: { openedAt: NOW - 7 * DAY } } }), "v1", "7 dias exatos");
  assert.equal(id({ ...W, lessons: { v1: { openedAt: NOW - 7 * DAY + 1 } } }), null, "mexeu nesta semana");
  assert.equal(id({ ...W, lessons: { v1: { openedAt: old } } }, { lessons: { v1: { attempts: [fail(NOW - DAY)] } } }), null, "fez prova ontem");
  assert.equal(id({ ...W, lessons: {} }), null, "nunca começou");
  assert.equal(id({ lessons: { v1: { openedAt: old } } }), null, "sem boas-vindas");
  assert.equal(id(undefined, undefined), null);
  assert.equal(id({ ...W, lessons: { v1: { passedAt: old }, v2: { passedAt: old } } }), null, "terminou e não começou outro");
  assert.equal(id({ ...W, lessons: { r1: { openedAt: old } } }), null, "curso em rascunho não conta");
  // Parado num curso, mas estudando outro nesta semana: não incomoda.
  assert.equal(id({ ...W, lessons: { v1: { openedAt: old }, b1: { openedAt: NOW - DAY } } }), null);
});

test("lembrete da Academia: indica a mesma aula do cartão do Ponto", () => {
  const view = catalogView({ courses: COURSES, lessons: LESSONS });
  const cases = [
    [{ ...W, lessons: { v1: { openedAt: old } } }, {}],
    [{ ...W, lessons: { v1: { videoDoneAt: old } } }, {}],
    [{ ...W, lessons: { v1: { videoDoneAt: old } } }, { lessons: { v1: { passedAt: old + 5, attempts: [{ ...fail(old + 5), passed: true }] } } }],
    [{ ...W, lessons: { v1: { openedAt: old }, b1: { openedAt: old + 9 } } }, {}],
    [{ ...W, lessons: { v1: { openedAt: old } } }, { lessons: { v1: { attempts: [fail(old), fail(old + 5000), fail(old + 9000)] } } }],
  ];
  for (const [p, r] of cases) {
    const card = nextLesson(view, mergeProgress(p, r), NOW), push = stalledLesson(courses, p, r, NOW);
    assert.deepEqual([push.lesson.id, push.index, push.total, push.quizOnly], [card.lesson.id, card.index, card.total, card.quizOnly]);
  }
});

test("lembrete da Academia: texto", () => {
  const n = academiaNotice(stalledLesson(courses, { ...W, lessons: { v1: { passedAt: old } } }, {}, NOW));
  assert.equal(n.title, "🎓 Que tal 8 min de aula hoje?");
  assert.equal(n.body, "Uvas · aula 2 de 2 · vale 50 XP. Toque para continuar.");
  const q = academiaNotice(stalledLesson(courses, { ...W, lessons: { v1: { videoDoneAt: old } } }, {}, NOW));
  assert.equal(q.title, "🎓 Falta só a avaliação da sua aula");
  assert.equal(academiaNotice(null), null);
  Object.values(n).forEach((v) => assert.equal(typeof v, "string")); // o Firebase só aceita texto em data
});

function fakeEnv(data, { failRead } = {}) {
  const sent = [], updates = [];
  const rows = (name, keep = () => true) => ({ get: async () => ({ docs: Object.entries(data[name] || {}).filter(([, v]) => keep(v)).map(([id, v]) => ({ id, data: () => v })) }) });
  const db = {
    collection: (name) => ({ ...rows(name), where: (f, op, v) => rows(name, (d) => d[f] === v) }),
    doc: (path) => {
      const [name, id] = path.split("/");
      return { get: async () => {
        if (failRead === id) throw new Error("sem leitura");
        const v = data[name]?.[id];
        return { exists: !!v, data: () => v, ref: { update: async (u) => updates.push([id, u]) } };
      } };
    },
  };
  const messaging = { sendEachForMulticast: async (m) => {
    sent.push(m);
    const responses = m.tokens.map((t) => (t === "morto" ? { success: false, error: { code: "messaging/registration-token-not-registered" } } : { success: true }));
    return { responses, successCount: responses.filter((r) => r.success).length, failureCount: responses.filter((r) => !r.success).length };
  } };
  return { db, messaging, sent, updates };
}
const byId = (list) => Object.fromEntries(list.map(({ id, ...d }) => [id, d]));
const stalled = { ...W, lessons: { v1: { openedAt: old } } };
const base = () => ({
  academy_courses: byId(COURSES), academy_lessons: byId(LESSONS),
  employees: { ana: { status: "active" }, bia: { status: "active" }, caio: { status: "inactive" }, duda: { status: "active" } },
  academy_progress: { ana: stalled, bia: stalled, caio: stalled, duda: { ...W, lessons: { v1: { openedAt: NOW - DAY } } } },
  push_tokens: { ana: { tokens: ["a1", "morto"] }, caio: { tokens: ["c1"] }, duda: { tokens: ["d1"] } },
});

test("lembrete da Academia: envia só a ativo, parado e com avisos ligados", async () => {
  const env = fakeEnv(base());
  const total = await enviarLembretesAcademia({ ...env, now: NOW, arrayRemove: (...t) => t });
  assert.deepEqual(total, { stalled: 2, withoutPush: 1, sent: 1, failed: 1, removed: 1 });
  assert.deepEqual(env.sent.map((m) => m.tokens), [["a1", "morto"]]);
  assert.deepEqual(env.updates, [["ana", { tokens: ["morto"] }]]);
});

test("lembrete da Academia: sem curso publicado nada é enviado; erro com uma pessoa não impede as outras", async () => {
  const none = fakeEnv({ ...base(), academy_courses: { rasc: { status: "draft" } } });
  assert.equal((await enviarLembretesAcademia({ ...none, now: NOW, arrayRemove: (...t) => t })).stalled, 0);
  assert.equal(none.sent.length, 0);
  const data = base(); data.push_tokens.bia = { tokens: ["b1"] };
  const env = fakeEnv(data, { failRead: "ana" }), errors = [];
  const total = await enviarLembretesAcademia({ ...env, now: NOW, arrayRemove: (...t) => t, onError: (id) => errors.push(id) });
  assert.equal(total.sent, 1);
  assert.deepEqual(errors, ["ana"]);
});
