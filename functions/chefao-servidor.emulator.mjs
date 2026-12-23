// Testa a batalha do chefão contra o emulador do Firestore (porta 8080):
//   FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 node functions/chefao-servidor.emulator.mjs
import { initializeApp } from "firebase-admin/app";
import { getFirestore, FieldValue } from "firebase-admin/firestore";
import { batalhaChefao } from "./chefao-servidor.mjs";
import { bossWeek } from "./chefao-regras.mjs";

initializeApp({ projectId: "demo-rh-chefao-fn" });
const db = getFirestore();
let ok = 0, fail = 0;
const check = (name, cond, extra = "") => { if (cond) { ok++; console.log("OK ", name); } else { fail++; console.log("FALHOU", name, extra); } };
const expectErr = async (name, p, code, reason) => { try { await p; check(name + " (devia falhar)", false); } catch (e) { check(name, e.code === code && (!reason || e.details?.reason === reason), `${e.code} ${e.message}`); } };
const expectErrNone = async (name, p) => { try { await p; check(name, true); } catch (e) { check(name, false, e.message); } };
for (const c of await db.listCollections()) { const s = await c.get(); await Promise.all(s.docs.map((d) => d.ref.delete())); }

const now = Date.parse("2026-12-22T15:00:00-03:00"), DAY = 24 * 3600 * 1000, week = bossWeek(now);
const Q = (l) => [1, 2, 3, 4, 5, 6].map((i) => ({ id: `${l}q${i}`, text: `P ${l} ${i}`, options: ["a", "b", "c", "d"], hint: `Reveja ${l}` }));
await db.doc("academy_courses/c1").set({ status: "published", title: "Curso" });
await db.doc("academy_courses/c2").set({ status: "draft", title: "Rascunho" });
for (const [l, c] of [["l1", "c1"], ["l2", "c1"], ["l3", "c2"]]) {
  await db.doc(`academy_lessons/${l}`).set({ courseId: c, order: Number(l[1]), title: l, xp: 50, active: true, questions: Q(l) });
  await db.doc(`academy_keys/${l}`).set({ answers: Object.fromEntries(Q(l).map((q) => [q.id, 2])) });
}
for (const id of ["ana", "bia", "caio", "novo"]) await db.doc(`employees/${id}`).set({ status: "active", fullName: id });
await db.doc("employees/saiu").set({ status: "inactive" });
await db.doc("employee_auth_links/uid-bia").set({ employeeId: "bia" });
for (const id of ["ana", "bia", "caio"]) await db.doc(`academy_results/${id}`).set({ employeeId: id, lessons: { l1: { passedAt: 1 }, l3: { passedAt: 1 } } });
// "passou" só no próprio celular, sem o evento de XP: não vale
await db.doc("academy_progress/novo").set({ employeeId: "novo", lessons: { l1: { passedAt: 5 } } });

const go = (uid, at = now) => batalhaChefao(db, FieldValue, { uid, now: at, data: { action: "iniciar" } });
const hit = (uid, index, right, at = now) => batalhaChefao(db, FieldValue, { uid, now: at, data: { action: "responder", index, answer: right ? 2 : 0 } });
const boss = async (w = week) => (await db.doc(`academy_boss/${w}`).get()).data();

await expectErr("sem login", go(null), "unauthenticated");
await expectErr("inativo", go("saiu"), "permission-denied");
await expectErr("sem aula aprovada (nem com passedAt inventado)", go("novo"), "failed-precondition", "aula");
await expectErr("ação inventada", batalhaChefao(db, FieldValue, { uid: "ana", now, data: { action: "x" } }), "invalid-argument");
await db.doc("time_entries/t1").set({ employeeId: "ana", exitAt: null }); await db.doc("time_entry_locks/ana").set({ employeeId: "ana", openEntryId: "t1" });
await expectErr("ponto aberto", go("ana"), "failed-precondition", "ponto");
await db.doc("time_entries/t1").set({ employeeId: "ana", exitAt: new Date() });
await expectErr("responder sem batalha", hit("ana", 0, true), "failed-precondition", "acabou");

let r = await go("ana");
check("vida = 3 pessoas x 60", r.boss.maxHp === 180 && r.boss.hp === 180, JSON.stringify(r.boss));
check("5 perguntas só da aula aprovada e publicada", r.battle.questions.length === 5 && r.battle.questions.every((q) => q.id.startsWith("l1")));
check("resposta certa e dica não vão para o celular", !/correct|hint/.test(JSON.stringify(r)));
const first = JSON.stringify(r.battle.questions);
r = await go("ana");
check("reabrir continua a mesma batalha", r.resumed === true && JSON.stringify(r.battle.questions) === first);
r = await hit("ana", 0, true);
check("acerto tira 10 da vida da equipe", r.turn.damage === 10 && r.boss.hp === 170 && r.boss.fighters === 1);
r = await hit("ana", 0, true);
check("mesma resposta de novo não bate duas vezes", r.boss.hp === 170 && r.battle.index === 1);
await expectErr("pular pergunta", hit("ana", 3, true), "failed-precondition");
await expectErr("alternativa inválida", batalhaChefao(db, FieldValue, { uid: "ana", now, data: { action: "responder", index: 1, answer: 9 } }), "invalid-argument");
r = await hit("ana", 1, false);
check("erro: perde energia, vem a dica, sem a resposta certa", r.battle.energy === 2 && r.turn.hint === "Reveja l1" && !("correct" in r.turn) && r.boss.hp === 170);
for (const i of [2, 3, 4]) r = await hit("ana", i, true);
check("três seguidos = crítico e fim do turno", r.turn.crit && r.turn.damage === 20 && r.battle.over && r.battle.damage === 50 && r.boss.hp === 130);
await expectErr("segunda batalha no mesmo dia", go("ana"), "resource-exhausted", "hoje");

// Bia (login vinculado) e Caio batem ao mesmo tempo: nenhum golpe se perde.
await Promise.all([go("uid-bia"), go("caio")]);
for (let i = 0; i < 5; i++) await Promise.all([hit("uid-bia", i, true), hit("caio", i, i < 4)]);
let b = await boss();
check("golpes simultâneos somam certo (60 + 50)", b.hp === 20 && b.fighters === 3, JSON.stringify(b));
r = await go("ana", now + DAY); r = await hit("ana", 0, true, now + DAY); r = await hit("ana", 1, true, now + DAY);
check("no dia seguinte derrota o chefão", r.turn.final && r.boss.defeated && r.boss.hp === 0 && r.battle.over);
await expectErr("chefão derrotado", go("caio", now + DAY), "failed-precondition", "derrotado");

// Semanas seguintes: vencido abre chefão novo no nível 1; o que fugiu volta mais forte.
r = await go("ana", now + 7 * DAY);
check("semana nova, nível 1", r.boss.level === 1 && r.boss.maxHp === 180);
r = await go("ana", now + 14 * DAY);
check("fugiu: volta no nível 2 com mais vida", r.boss.level === 2 && r.boss.maxHp === 230, JSON.stringify(r.boss));
await expectErr("resposta de batalha da semana passada", hit("ana", 0, true, now + 21 * DAY), "failed-precondition", "acabou");

// Mapa de fases: a aula aprovada abre a batalha dela.
const phase = (uid, lessonId, at = now) => batalhaChefao(db, FieldValue, { uid, now: at, data: { action: "iniciar", lessonId } });
const phit = (uid, index, right) => batalhaChefao(db, FieldValue, { uid, now, data: { action: "responder", fase: true, index, answer: right ? 2 : 0 } });
const cleared = async (id) => ((await db.doc(`academy_phases/${id}`).get()).data() || {}).cleared || {};
await db.doc("academy_results/bia").set({ employeeId: "bia", lessons: { l1: { passedAt: 1 }, l2: { passedAt: 1 } } });
await expectErr("fase de aula não concluída", phase("ana", "l2"), "failed-precondition", "aula");
await expectErr("fase inventada", phase("ana", "../x"), "invalid-argument");
await expectErr("sem força para a fase 2", phase("uid-bia", "l2"), "failed-precondition", "forca");
check("tentativa sem força não libera nada", !(await db.doc("academy_phases/bia").get()).exists);
await db.doc("gamificationProfiles/bia").set({ employeeId: "bia", totalXp: 120 });
const bossBefore = JSON.stringify(await boss());
r = await phase("uid-bia", "l2");
check("fase só com perguntas da aula dela", r.battle.questions.every((q) => q.id.startsWith("l2")) && r.boss.phase === "l2" && r.boss.maxHp === 40 && !/correct|hint/.test(JSON.stringify(r)));
for (const i of [0, 1, 2]) r = await phit("uid-bia", i, false);
check("perdeu: fase não conquistada", r.battle.over && !(await cleared("bia")).l2);
r = await phase("uid-bia", "l2");
check("pode tentar de novo no mesmo dia", r.resumed === false && r.battle.index === 0);
for (const i of [0, 1, 2]) r = await phit("uid-bia", i, true);
check("três seguidos vencem e conquistam a fase", r.turn.final && r.boss.defeated && r.battle.damage === 40 && (await cleared("bia")).l2 === now);
await phase("uid-bia", "l1"); for (const i of [0, 1, 2]) await phit("uid-bia", i, true);
await db.doc("gamificationProfiles/bia").set({ employeeId: "bia", totalXp: 10 });
await expectErrNone("fase já liberada não tranca se perder XP", phase("uid-bia", "l2"));
await db.doc("gamificationProfiles/bia").set({ employeeId: "bia", totalXp: 800 });
await phase("uid-bia", "l1"); r = await phit("uid-bia", 0, true);
check("nível 3 bate 14 e o XP não é gasto", r.turn.damage === 14 && (await db.doc("gamificationProfiles/bia").get()).data().totalXp === 800);
// Dificuldade: a fase 1 usa a prova da aula; a 2 mistura; da 3 em diante, só as difíceis.
for (const [i, id] of ["bp-higiene", "bp-alimento-seguro", "bp-atendimento"].entries()) {
  await db.doc(`academy_lessons/${id}`).set({ courseId: "c3", order: i + 1, title: id, xp: 50, active: true, questions: Q(id) });
  await db.doc(`academy_keys/${id}`).set({ answers: Object.fromEntries(Q(id).map((q) => [q.id, 2])) });
}
await db.doc("academy_courses/c3").set({ status: "published", title: "Boas práticas" });
await db.doc("academy_results/caio").set({ employeeId: "caio", lessons: Object.fromEntries(["l1", "bp-higiene", "bp-alimento-seguro", "bp-atendimento"].map((id) => [id, { passedAt: 1 }])) });
await db.doc("gamificationProfiles/caio").set({ employeeId: "caio", totalXp: 500 });
const hardOf = async (id) => (await phase("caio", id)).battle.questions.map((q) => q.id.startsWith("cf-"));
check("fase 1: perguntas da aula", (await hardOf("bp-higiene")).every((x) => !x));
check("fase 2: duas da aula e depois três difíceis", (await hardOf("bp-alimento-seguro")).join() === "false,false,true,true,true");
check("fase 3: só difíceis", (await hardOf("bp-atendimento")).every(Boolean));
const both = await cleared("bia"); check("fases se somam", both.l1 && both.l2);
check("fase não mexe na vida do chefão da equipe", JSON.stringify(await boss()) === bossBefore);

const touched = (await db.listCollections()).map((c) => c.id);
check("não cria XP nem dinheiro", !touched.some((c) => /gamificationEvents|pay_|daily/.test(c)), touched.join());
console.log(`\n${ok} ok, ${fail} falhas`);
process.exit(fail ? 1 : 0);
