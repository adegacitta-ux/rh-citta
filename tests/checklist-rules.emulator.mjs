// Teste das regras do Firestore do Meu Checklist + XP + capivara + itens faltantes.
// Roda no emulador (fora do `node --test`):
//   node tests/checklist-rules.emulator.mjs firestore.rules   (emulador do Firestore na porta 8080)
// Veja docs/CHECKLIST-MVP.md → "Testes".
import { initializeTestEnvironment, assertSucceeds, assertFails } from "@firebase/rules-unit-testing";
import { doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, collection, query, where, serverTimestamp, Timestamp, writeBatch, runTransaction } from "firebase/firestore";
import { readFileSync } from "node:fs";

const env = await initializeTestEnvironment({
  projectId: "demo-rh-checklist",
  firestore: { rules: readFileSync(process.argv[2], "utf8"), host: "127.0.0.1", port: 8080 },
});
const tpl = (extra = {}) => ({ title: "Repor vinhos", description: "", type: "shift", moment: "inicio", roles: ["bar"], order: 10, xpPoints: 10, collectsMissing: false, required: true, active: true, archived: false, ...extra });
const TPLS = {
  T1: tpl(),
  T2: tpl({ title: "Repor cervejas", xpPoints: 0 }),
  T3: tpl({ title: "Conferir fritadeira", roles: ["fritadeira"] }),
  T4: tpl({ title: "Desativada", active: false }),
  T5: tpl({ title: "Para todos", roles: ["todos"], xpPoints: 20 }),
  T6: tpl({ title: "Diária futura", type: "daily", moment: "", roles: ["todos"] }),
  T7: tpl({ title: "Arquivada", active: true, archived: true }),
};
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, "admins/admin"), { active: true });
  await setDoc(doc(db, "employees/emp1"), { uid: "emp1", status: "active", roles: ["bar", "garcom"], email: "a@x.com" });
  await setDoc(doc(db, "employees/emp2"), { uid: "emp2", status: "active", roles: ["cozinha"], email: "b@x.com" });
  await setDoc(doc(db, "employees/emp3"), { uid: "emp3", status: "inactive", roles: ["bar"], email: "c@x.com" });
  for (const [id, t] of Object.entries(TPLS)) await setDoc(doc(db, "checklist_templates/" + id), t);
  await setDoc(doc(db, "shifts/S1"), { uid: "emp1", date: "2026-12-11", start: "18:00", end: "02:00", status: "scheduled" });
  await setDoc(doc(db, "shifts/S2"), { uid: "emp2", date: "2026-12-11", start: "18:00", end: "02:00", status: "scheduled" });
  await setDoc(doc(db, "shifts/S3"), { uid: "emp1", date: "2026-12-12", start: "18:00", end: "02:00", status: "scheduled" });
  await setDoc(doc(db, "time_entries/E1"), { employeeId: "emp1", exitAt: null });
  await setDoc(doc(db, "time_entries/E2"), { employeeId: "emp2", exitAt: null });
  await setDoc(doc(db, "checklist_items/t_T1_emp2_sS2"), { templateId: "T1", employeeId: "emp2", type: "shift", status: "pending", title: "x", workDay: "2026-12-11", xpPoints: 10 });
  await setDoc(doc(db, "missing_items/M2"), { employeeId: "emp2", name: "Queijo", status: "open", workDay: "2026-12-11" });
  await setDoc(doc(db, "service_nights/2026-12-10"), { collectedAmount: 900 });
});
const admin = env.authenticatedContext("admin").firestore();
const emp = env.authenticatedContext("emp1", { email: "a@x.com", email_verified: true }).firestore();
const emp2 = env.authenticatedContext("emp2", { email: "b@x.com", email_verified: true }).firestore();
const inactive = env.authenticatedContext("emp3", { email: "c@x.com", email_verified: true }).firestore();
const anon = env.unauthenticatedContext().firestore();

const results = [];
async function check(name, p) { try { await p; results.push(["OK ", name]); } catch (e) { results.push(["FAIL", name + " → " + e.message]); } }

const gen = (templateId, extra = {}) => {
  const t = TPLS[templateId];
  return { templateId, employeeId: "emp1", type: t.type, title: t.title, description: t.description, moment: t.moment, roles: t.roles, order: t.order, xpPoints: t.xpPoints, collectsMissing: t.collectsMissing, required: t.required, workDay: "2026-12-11", turnSource: "shift", turnId: "S1", status: "pending", createdAt: serverTimestamp(), createdBy: "emp1", updatedAt: serverTimestamp(), ...extra };
};
// Colaborador marca: pending → awaiting_review (sem XP).
const donePatch = (extra = {}) => ({ status: "awaiting_review", doneAt: serverTimestamp(), doneBy: "emp1", deviceDoneAt: Timestamp.now(), updatedAt: serverTimestamp(), ...extra });
const evFor = (itemId, pts, extra = {}) => ({ employeeId: "emp1", eventType: "task_completed", sourceType: "checklist", sourceId: itemId, points: pts, reason: "Tarefa", createdAt: serverTimestamp(), createdBy: "admin", validatedBy: "admin", idempotencyKey: "emp1_task_completed_checklist_" + itemId, status: "active", ...extra });
// Aprovação como o app faz: transação com tarefa (confirmed) + evento + saldo.
async function approve(db, itemId, { pts, prev = 0, evExtra = {}, profExtra = {}, itemExtra = {}, skipEvent = false, skipProfile = false, by = "admin" } = {}) {
  await runTransaction(db, async (tx) => {
    const evId = "emp1_task_completed_checklist_" + itemId;
    tx.update(doc(db, "checklist_items/" + itemId), { status: "confirmed", approvedAt: serverTimestamp(), approvedBy: by, xpAwarded: pts, updatedAt: serverTimestamp(), ...itemExtra });
    if (!skipEvent) tx.set(doc(db, "gamificationEvents/" + evId), evFor(itemId, pts, { createdBy: by, validatedBy: by, ...evExtra }));
    if (!skipProfile) tx.set(doc(db, "gamificationProfiles/emp1"), { employeeId: "emp1", totalXp: prev + pts, lastEventId: evId, updatedAt: serverTimestamp(), ...profExtra });
  });
}
// Caminho antigo (antes de 12/12): colaborador concluía e ganhava XP sozinho. Agora tem que falhar.
async function oldSelfComplete(db, itemId, pts, prev = 0) {
  await runTransaction(db, async (tx) => {
    const evId = "emp1_task_completed_checklist_" + itemId;
    tx.update(doc(db, "checklist_items/" + itemId), { status: "done", doneAt: serverTimestamp(), doneBy: "emp1", deviceDoneAt: Timestamp.now(), xpAwarded: pts, updatedAt: serverTimestamp() });
    tx.set(doc(db, "gamificationEvents/" + evId), evFor(itemId, pts, { createdBy: "emp1", validatedBy: null }));
    tx.set(doc(db, "gamificationProfiles/emp1"), { employeeId: "emp1", totalXp: prev + pts, lastEventId: evId, updatedAt: serverTimestamp() });
  });
}

// 1. Modelos
await check("colaborador lista modelos ativos", assertSucceeds(getDocs(query(collection(emp, "checklist_templates"), where("active", "==", true)))));
await check("colaborador NÃO lista modelos sem filtrar ativos", assertFails(getDocs(collection(emp, "checklist_templates"))));
await check("colaborador NÃO cria modelo", assertFails(setDoc(doc(emp, "checklist_templates/X"), tpl())));
await check("colaborador NÃO edita modelo (nem o XP)", assertFails(updateDoc(doc(emp, "checklist_templates/T1"), { xpPoints: 50 })));
await check("inativo NÃO lê modelos", assertFails(getDocs(query(collection(inactive, "checklist_templates"), where("active", "==", true)))));
await check("sem login NÃO lê modelos", assertFails(getDocs(query(collection(anon, "checklist_templates"), where("active", "==", true)))));
await check("admin cria modelo", assertSucceeds(setDoc(doc(admin, "checklist_templates/N1"), tpl())));
await check("admin NÃO cria modelo com XP acima de 50", assertFails(setDoc(doc(admin, "checklist_templates/N2"), tpl({ xpPoints: 999 }))));
await check("admin NÃO cria modelo sem ordem", assertFails(setDoc(doc(admin, "checklist_templates/N3"), tpl({ order: "a" }))));
await check("admin edita, reordena e muda XP", assertSucceeds(updateDoc(doc(admin, "checklist_templates/N1"), { title: "Novo nome", order: 5, xpPoints: 15 })));
await check("admin arquiva modelo", assertSucceeds(updateDoc(doc(admin, "checklist_templates/N1"), { active: false, archived: true })));

// 2. Geração por turno
await check("gera tarefa do próprio turno (escala)", assertSucceeds(setDoc(doc(emp, "checklist_items/t_T1_emp1_sS1"), gen("T1"))));
await check("gerar de novo o mesmo id é negado (sem duplicar)", assertFails(setDoc(doc(emp, "checklist_items/t_T1_emp1_sS1"), gen("T1"))));
await check("gera tarefa sem XP", assertSucceeds(setDoc(doc(emp, "checklist_items/t_T2_emp1_sS1"), gen("T2"))));
await check("gera tarefa 'para todos'", assertSucceeds(setDoc(doc(emp, "checklist_items/t_T5_emp1_sS1"), gen("T5"))));
await check("gera tarefa pelo turno do ponto", assertSucceeds(setDoc(doc(emp, "checklist_items/t_T1_emp1_eE1"), gen("T1", { turnSource: "entry", turnId: "E1" }))));
await check("NÃO gera com id fora do padrão", assertFails(setDoc(doc(emp, "checklist_items/qualquer"), gen("T1"))));
await check("NÃO gera para outro colaborador", assertFails(setDoc(doc(emp, "checklist_items/t_T1_emp2_sS2"), gen("T1", { employeeId: "emp2", turnId: "S2" }))));
await check("NÃO gera com escala de outra pessoa", assertFails(setDoc(doc(emp, "checklist_items/t_T1_emp1_sS2"), gen("T1", { turnId: "S2" }))));
await check("NÃO gera com ponto de outra pessoa", assertFails(setDoc(doc(emp, "checklist_items/t_T1_emp1_eE2"), gen("T1", { turnSource: "entry", turnId: "E2" }))));
await check("NÃO gera com escala de outro dia", assertFails(setDoc(doc(emp, "checklist_items/t_T1_emp1_sS3"), gen("T1", { turnId: "S3" }))));
await check("NÃO gera tarefa de outra função", assertFails(setDoc(doc(emp, "checklist_items/t_T3_emp1_sS1"), gen("T3"))));
await check("NÃO gera de modelo desativado", assertFails(setDoc(doc(emp, "checklist_items/t_T4_emp1_sS1"), gen("T4"))));
await check("NÃO gera de modelo arquivado", assertFails(setDoc(doc(emp, "checklist_items/t_T7_emp1_sS1"), gen("T7"))));
await check("NÃO gera tarefa diária (fora do MVP)", assertFails(setDoc(doc(emp, "checklist_items/t_T6_emp1_sS1"), gen("T6"))));
await check("NÃO gera com XP maior que o do modelo", assertFails(setDoc(doc(emp, "checklist_items/t_T5_emp1_eE1"), gen("T5", { turnSource: "entry", turnId: "E1", xpPoints: 50 }))));
await check("NÃO gera com texto diferente do modelo", assertFails(setDoc(doc(emp, "checklist_items/t_T5_emp1_eE1"), gen("T5", { turnSource: "entry", turnId: "E1", title: "Outro" }))));
await check("NÃO gera já concluída", assertFails(setDoc(doc(emp, "checklist_items/t_T5_emp1_eE1"), gen("T5", { turnSource: "entry", turnId: "E1", status: "done" }))));
await check("inativo NÃO gera", assertFails(setDoc(doc(inactive, "checklist_items/t_T1_emp3_sS1"), gen("T1", { employeeId: "emp3", createdBy: "emp3" }))));

// 3. Leitura
await check("colaborador lê as próprias tarefas do turno", assertSucceeds(getDocs(query(collection(emp, "checklist_items"), where("employeeId", "==", "emp1"), where("workDay", "==", "2026-12-11")))));
await check("colaborador lê o histórico (in)", assertSucceeds(getDocs(query(collection(emp, "checklist_items"), where("employeeId", "==", "emp1"), where("workDay", "in", ["2026-12-10", "2026-12-11"])))));
await check("colaborador NÃO lê checklist de outra pessoa", assertFails(getDocs(query(collection(emp, "checklist_items"), where("employeeId", "==", "emp2")))));
await check("colaborador NÃO lê tarefa de outra pessoa (documento)", assertFails(getDoc(doc(emp, "checklist_items/t_T1_emp2_sS2"))));

// 4. Marcar como feita (sem XP) + aprovação do RH (com XP)
await check("colaborador NÃO ganha XP sozinho (caminho antigo)", assertFails(oldSelfComplete(emp, "t_T1_emp1_sS1", 10)));
await check("colaborador NÃO marca direto como 'done'", assertFails(updateDoc(doc(emp, "checklist_items/t_T1_emp1_sS1"), donePatch({ status: "done" }))));
await check("colaborador NÃO marca como aprovada", assertFails(updateDoc(doc(emp, "checklist_items/t_T1_emp1_sS1"), donePatch({ status: "confirmed" }))));
await check("colaborador NÃO grava XP na tarefa ao marcar", assertFails(updateDoc(doc(emp, "checklist_items/t_T1_emp1_sS1"), donePatch({ xpAwarded: 10 }))));
await check("colaborador NÃO cria evento de XP", assertFails(setDoc(doc(emp, "gamificationEvents/emp1_task_completed_checklist_t_T1_emp1_sS1"), evFor("t_T1_emp1_sS1", 10, { createdBy: "emp1", validatedBy: null }))));
await check("NÃO usa horário falso ao marcar", assertFails(updateDoc(doc(emp, "checklist_items/t_T1_emp1_sS1"), donePatch({ doneAt: Timestamp.fromDate(new Date("2026-12-01")) }))));
await check("RH NÃO aprova tarefa que ainda não foi marcada", assertFails(approve(admin, "t_T1_emp1_sS1", { pts: 10 })));
await check("colaborador marca tarefa: fica aguardando aprovação", assertSucceeds(updateDoc(doc(emp, "checklist_items/t_T1_emp1_sS1"), donePatch())));
await check("marcar de novo é negado", assertFails(updateDoc(doc(emp, "checklist_items/t_T1_emp1_sS1"), donePatch())));
await check("colaborador NÃO aprova a própria tarefa", assertFails(approve(emp, "t_T1_emp1_sS1", { pts: 10, by: "emp1" })));
await check("RH NÃO aprova sem criar o evento de XP", assertFails(approve(admin, "t_T1_emp1_sS1", { pts: 10, skipEvent: true, skipProfile: true })));
await check("RH NÃO aprova dando XP a mais", assertFails(approve(admin, "t_T1_emp1_sS1", { pts: 50 })));
await check("RH NÃO cria evento maior que o XP da tarefa", assertFails(approve(admin, "t_T1_emp1_sS1", { pts: 10, evExtra: { points: 50 }, profExtra: { totalXp: 50 } })));
await check("RH NÃO soma saldo diferente do evento", assertFails(approve(admin, "t_T1_emp1_sS1", { pts: 10, profExtra: { totalXp: 999 } })));
await check("RH NÃO aprova sem atualizar o saldo", assertFails(approve(admin, "t_T1_emp1_sS1", { pts: 10, skipProfile: true })));
await check("RH NÃO passa 'aguardando' para 'done' sem XP", assertFails(updateDoc(doc(admin, "checklist_items/t_T1_emp1_sS1"), { status: "done", correctedBy: "admin", correctionReason: "pular aprovação", corrections: [{ action: "x" }], updatedAt: serverTimestamp() })));
await check("RH aprova: tarefa confirmada + 10 XP (transação)", assertSucceeds(approve(admin, "t_T1_emp1_sS1", { pts: 10, prev: 0 })));
await check("aprovar de novo NÃO duplica XP", assertFails(approve(admin, "t_T1_emp1_sS1", { pts: 10, prev: 10 })));
await check("NÃO reescreve o evento de XP", assertFails(setDoc(doc(admin, "gamificationEvents/emp1_task_completed_checklist_t_T1_emp1_sS1"), evFor("t_T1_emp1_sS1", 10))));
await check("RH NÃO cria evento solto para tarefa não marcada", assertFails(setDoc(doc(admin, "gamificationEvents/emp1_task_completed_checklist_t_T1_emp1_eE1"), evFor("t_T1_emp1_eE1", 10))));
await check("NÃO reabre tarefa aprovada (colaborador)", assertFails(updateDoc(doc(emp, "checklist_items/t_T1_emp1_sS1"), { status: "pending" })));
await check("marca tarefa sem XP", assertSucceeds(updateDoc(doc(emp, "checklist_items/t_T2_emp1_sS1"), donePatch())));
await check("RH aprova tarefa sem XP (sem evento)", assertSucceeds(updateDoc(doc(admin, "checklist_items/t_T2_emp1_sS1"), { status: "confirmed", approvedAt: serverTimestamp(), approvedBy: "admin", xpAwarded: 0, updatedAt: serverTimestamp() })));
await check("marca segunda tarefa", assertSucceeds(updateDoc(doc(emp, "checklist_items/t_T5_emp1_sS1"), donePatch())));
await check("RH aprova segunda: saldo 10 + 20 = 30", assertSucceeds(approve(admin, "t_T5_emp1_sS1", { pts: 20, prev: 10 })));
await check("RH lista o que está para aprovar", assertSucceeds(getDocs(query(collection(admin, "checklist_items"), where("status", "==", "awaiting_review")))));
await check("colaborador NÃO lista a fila de todos", assertFails(getDocs(query(collection(emp, "checklist_items"), where("status", "==", "awaiting_review")))));
await check("NÃO marca tarefa de outro", assertFails(updateDoc(doc(emp, "checklist_items/t_T1_emp2_sS2"), donePatch())));
await check("NÃO apaga tarefa", assertFails(deleteDoc(doc(emp, "checklist_items/t_T2_emp1_sS1"))));
await check("colaborador NÃO edita o saldo direto", assertFails(setDoc(doc(emp, "gamificationProfiles/emp1"), { employeeId: "emp1", totalXp: 9999, lastEventId: "x", updatedAt: serverTimestamp() })));
await check("colaborador NÃO apaga evento", assertFails(deleteDoc(doc(emp, "gamificationEvents/emp1_task_completed_checklist_t_T1_emp1_sS1"))));
await check("colaborador lê o próprio saldo", assertSucceeds(getDoc(doc(emp, "gamificationProfiles/emp1"))));
await check("colaborador lê o próprio histórico de XP", assertSucceeds(getDocs(query(collection(emp, "gamificationEvents"), where("employeeId", "==", "emp1")))));
await check("colaborador NÃO lê saldo de outra pessoa", assertFails(getDoc(doc(emp2, "gamificationProfiles/emp1"))));
await check("colaborador NÃO lê XP de outra pessoa", assertFails(getDocs(query(collection(emp2, "gamificationEvents"), where("employeeId", "==", "emp1")))));
await check("colaborador NÃO lista saldos (ranking)", assertFails(getDocs(collection(emp, "gamificationProfiles"))));

// 5. Evolução da capivara (registro único)
await check("NÃO registra nível 2 com 30 XP", assertFails(setDoc(doc(emp, "gamificationLevelUps/emp1_2"), { employeeId: "emp1", level: 2, totalXp: 30, createdAt: serverTimestamp() })));
const seedXp = (total) => env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), "gamificationProfiles/emp1"), { employeeId: "emp1", totalXp: total, lastEventId: "seed", updatedAt: Timestamp.now() }); });
const levelUp = (db, level, totalXp, id = "emp1_" + level) => setDoc(doc(db, "gamificationLevelUps/" + id), { employeeId: "emp1", level, totalXp, createdAt: serverTimestamp() });
await seedXp(199);
await check("NÃO registra nível 2 com 199 XP (mínimo agora é 200)", assertFails(levelUp(emp, 2, 199)));
await seedXp(210);
await check("registra nível 2 com 210 XP", assertSucceeds(levelUp(emp, 2, 210)));
await check("NÃO registra o mesmo nível duas vezes", assertFails(levelUp(emp, 2, 210)));
await check("NÃO registra nível 3 sem XP", assertFails(levelUp(emp, 3, 210)));
await check("NÃO registra nível de outra pessoa", assertFails(levelUp(emp2, 2, 210, "emp1_2b")));
await check("NÃO registra nível 5 com saldo diferente do perfil", assertFails(levelUp(emp, 5, 8000)));
await seedXp(7999);
await check("NÃO registra nível 5 (Ícone) com 7.999 XP", assertFails(levelUp(emp, 5, 7999)));
await check("registra nível 4 (Lenda) com 7.999 XP", assertSucceeds(levelUp(emp, 4, 7999)));
await seedXp(8000);
await check("registra nível 5 (Ícone) com 8.000 XP", assertSucceeds(levelUp(emp, 5, 8000)));
await check("NÃO registra nível 6 (não existe)", assertFails(levelUp(emp, 6, 8000)));
await seedXp(120);

// 6. Correção do RH (auditoria)
const adj = (pts, reason, id = "emp1_task_adjustment_admin_n1") => ({ employeeId: "emp1", eventType: "task_adjustment", sourceType: "admin", sourceId: id.split("_").pop(), points: pts, reason, createdAt: serverTimestamp(), createdBy: "admin", validatedBy: "admin", idempotencyKey: id, status: "active" });
const adminAdjust = (pts, reason, total, id) => { const b = writeBatch(admin); b.set(doc(admin, "gamificationEvents/" + id), adj(pts, reason, id)); b.set(doc(admin, "gamificationProfiles/emp1"), { employeeId: "emp1", totalXp: total, lastEventId: id, updatedAt: serverTimestamp() }); return b.commit(); };
await check("RH NÃO corrige XP sem justificativa", assertFails(adminAdjust(-20, "", 100, "emp1_task_adjustment_admin_n0")));
await check("RH corrige XP com justificativa (evento + saldo)", assertSucceeds(adminAdjust(-20, "Marcou sem fazer", 100, "emp1_task_adjustment_admin_n1")));
await check("RH NÃO edita evento existente", assertFails(updateDoc(doc(admin, "gamificationEvents/emp1_task_adjustment_admin_n1"), { points: 5 })));
await check("RH NÃO apaga evento", assertFails(deleteDoc(doc(admin, "gamificationEvents/emp1_task_adjustment_admin_n1"))));
await check("RH NÃO grava saldo solto", assertFails(setDoc(doc(admin, "gamificationProfiles/emp1"), { employeeId: "emp1", totalXp: 5000, lastEventId: "emp1_task_adjustment_admin_n1", updatedAt: serverTimestamp() })));
await check("RH lista saldos de todos", assertSucceeds(getDocs(collection(admin, "gamificationProfiles"))));
await check("RH lista eventos de XP", assertSucceeds(getDocs(collection(admin, "gamificationEvents"))));
await check("RH NÃO muda o XP gravado numa tarefa", assertFails(updateDoc(doc(admin, "checklist_items/t_T1_emp1_sS1"), { xpPoints: 50 })));
const fix = (status, reason, n = 1) => ({ status, correctedBy: "admin", correctionReason: reason, corrections: Array.from({ length: n }, () => ({ action: status, reason, by: "admin", at: Timestamp.now() })), updatedAt: serverTimestamp() });
await check("RH NÃO cancela sem motivo registrado", assertFails(updateDoc(doc(admin, "checklist_items/t_T1_emp2_sS2"), { status: "cancelled" })));
await check("RH NÃO corrige sem guardar no histórico", assertFails(updateDoc(doc(admin, "checklist_items/t_T1_emp2_sS2"), { ...fix("cancelled", "Turno cancelado"), corrections: [] })));
await check("RH cancela tarefa com motivo", assertSucceeds(updateDoc(doc(admin, "checklist_items/t_T1_emp2_sS2"), fix("cancelled", "Turno cancelado"))));
await check("RH NÃO apaga o histórico de correções", assertFails(updateDoc(doc(admin, "checklist_items/t_T1_emp2_sS2"), fix("pending", "Voltar sem histórico", 1))));
// Reabrir: volta para pendente, XP já ganho fica; refazer + aprovar NÃO soma de novo.
await check("RH reabre tarefa aprovada com motivo", assertSucceeds(updateDoc(doc(admin, "checklist_items/t_T5_emp1_sS1"), fix("pending", "Faltou repor o gelo"))));
await check("colaborador refaz tarefa reaberta (vai para aprovação)", assertSucceeds(updateDoc(doc(emp, "checklist_items/t_T5_emp1_sS1"), donePatch())));
await check("aprovar tarefa reaberta NÃO cria XP de novo", assertFails(approve(admin, "t_T5_emp1_sS1", { pts: 20, prev: 100 })));
await check("aprovar tarefa reaberta NÃO muda o XP gravado", assertFails(updateDoc(doc(admin, "checklist_items/t_T5_emp1_sS1"), { status: "confirmed", approvedAt: serverTimestamp(), approvedBy: "admin", xpAwarded: 50, updatedAt: serverTimestamp() })));
await check("RH aprova tarefa reaberta (sem XP novo)", assertSucceeds(updateDoc(doc(admin, "checklist_items/t_T5_emp1_sS1"), { status: "confirmed", approvedAt: serverTimestamp(), approvedBy: "admin", updatedAt: serverTimestamp() })));
await check("colaborador NÃO mexe no motivo do RH", assertFails(updateDoc(doc(emp, "checklist_items/t_T5_emp1_sS1"), { correctionReason: "ok" })));
// Não aprovar: tarefa marcada vai para "cancelled" com motivo, sem XP.
await check("colaborador marca tarefa do ponto", assertSucceeds(updateDoc(doc(emp, "checklist_items/t_T1_emp1_eE1"), donePatch())));
await check("RH NÃO recusa sem motivo", assertFails(updateDoc(doc(admin, "checklist_items/t_T1_emp1_eE1"), { status: "cancelled" })));
await check("RH recusa com motivo (sem XP)", assertSucceeds(updateDoc(doc(admin, "checklist_items/t_T1_emp1_eE1"), fix("cancelled", "Não estava feito"))));
await check("colaborador NÃO remarca tarefa recusada", assertFails(updateDoc(doc(emp, "checklist_items/t_T1_emp1_eE1"), donePatch())));
// "Não foi feita": cancela e tira o XP com ajuste auditável, tudo junto.
await check("RH marca 'não foi feita' e tira o XP (transação)", assertSucceeds((async () => { const b = writeBatch(admin); b.update(doc(admin, "checklist_items/t_T1_emp1_sS1"), fix("cancelled", "Não repôs os vinhos")); b.set(doc(admin, "gamificationEvents/emp1_task_adjustment_admin_n2"), adj(-10, "Tarefa não feita: Repor vinhos", "emp1_task_adjustment_admin_n2")); b.set(doc(admin, "gamificationProfiles/emp1"), { employeeId: "emp1", totalXp: 90, lastEventId: "emp1_task_adjustment_admin_n2", updatedAt: serverTimestamp() }); await b.commit(); })()));
// Marcou e não fez, pego na aprovação: recusa e desconta os pontos na mesma transação.
const falseMark = (id, points, total, n) => { const b = writeBatch(admin); const ev = "emp1_task_adjustment_admin_" + n; b.update(doc(admin, "checklist_items/" + id), fix("cancelled", "Não estava feito")); b.set(doc(admin, "gamificationEvents/" + ev), adj(points, "Tarefa não feita: Repor vinhos", ev)); b.set(doc(admin, "gamificationProfiles/emp1"), { employeeId: "emp1", totalXp: total, lastEventId: ev, updatedAt: serverTimestamp() }); return b.commit(); };
await env.withSecurityRulesDisabled(async (ctx) => { for (const id of ["F1", "F2"]) await setDoc(doc(ctx.firestore(), "checklist_items/" + id), { templateId: "T1", employeeId: "emp1", type: "shift", status: "awaiting_review", title: "Repor vinhos", workDay: "2026-12-11", xpPoints: 10 }); });
await check("RH recusa tarefa marcada e não feita e desconta os pontos", assertSucceeds(falseMark("F1", -10, 80, "n3")));
await check("desconto NÃO deixa o saldo negativo", assertFails(falseMark("F2", -90, -10, "n4")));
await seedXp(4);
await check("com saldo menor que o desconto, zera", assertSucceeds(falseMark("F2", -4, 0, "n5")));
await check("RH NÃO apaga histórico de tarefas", assertFails(deleteDoc(doc(admin, "checklist_items/t_T2_emp1_sS1"))));

// 7. Itens faltantes
const miss = (extra = {}) => ({ employeeId: "emp2", employeeName: "Bia", name: "Queijo muçarela", workDay: "2026-12-11", turnSource: "shift", turnId: "S2", itemId: "t_T1_emp2_sS2", status: "open", createdAt: serverTimestamp(), createdBy: "emp2", ...extra });
await check("cozinha registra item faltante", assertSucceeds(setDoc(doc(emp2, "missing_items/M1"), miss())));
await check("NÃO registra em nome de outra pessoa", assertFails(setDoc(doc(emp, "missing_items/M3"), miss({ createdBy: "emp1" }))));
await check("NÃO registra já 'providenciado'", assertFails(setDoc(doc(emp2, "missing_items/M4"), miss({ status: "provided" }))));
await check("NÃO registra nome vazio", assertFails(setDoc(doc(emp2, "missing_items/M5"), miss({ name: "" }))));
await check("colaborador NÃO marca como providenciado", assertFails(updateDoc(doc(emp2, "missing_items/M1"), { status: "provided" })));
await check("colaborador lê os próprios faltantes", assertSucceeds(getDocs(query(collection(emp2, "missing_items"), where("employeeId", "==", "emp2")))));
// Lista de compras: toda a equipe ativa vê a mesma lista (evita pedido repetido).
await check("colaborador lê a lista de compras de todos (status em aberto)", assertSucceeds(getDocs(query(collection(emp, "missing_items"), where("status", "in", ["open", "aware"])))));
await check("colaborador lê a lista dos últimos dias (workDay in)", assertSucceeds(getDocs(query(collection(emp, "missing_items"), where("workDay", "in", ["2026-12-11", "2026-12-12"])))));
await check("inativo NÃO lê a lista de compras", assertFails(getDocs(query(collection(inactive, "missing_items"), where("status", "in", ["open", "aware"])))));
await check("sem login NÃO lê a lista de compras", assertFails(getDocs(query(collection(anon, "missing_items"), where("status", "in", ["open", "aware"])))));
const buy = (extra = {}) => ({ employeeId: "emp1", employeeName: "Ana", name: "2 kg de limão", workDay: "2026-12-12", turnSource: "compras", status: "open", createdAt: serverTimestamp(), createdBy: "emp1", ...extra });
await check("colaborador anota item na lista de compras (sem turno)", assertSucceeds(setDoc(doc(emp, "missing_items/C1"), buy())));
await check("inativo NÃO anota na lista", assertFails(setDoc(doc(inactive, "missing_items/C9"), buy({ employeeId: "emp3", createdBy: "emp3" }))));
const cancel = (by) => ({ status: "cancelled", statusAt: serverTimestamp(), statusBy: by, updatedAt: serverTimestamp() });
await check("outra pessoa NÃO tira item que não pediu", assertFails(updateDoc(doc(emp2, "missing_items/C1"), cancel("emp2"))));
await check("quem pediu NÃO marca como comprado", assertFails(updateDoc(doc(emp, "missing_items/C1"), { ...cancel("emp1"), status: "provided" })));
await check("quem pediu NÃO muda o nome ao tirar", assertFails(updateDoc(doc(emp, "missing_items/C1"), { ...cancel("emp1"), name: "Outro" })));
await check("quem pediu tira o próprio item enquanto está Novo", assertSucceeds(updateDoc(doc(emp, "missing_items/C1"), cancel("emp1"))));
await check("quem pediu NÃO reabre item removido", assertFails(updateDoc(doc(emp, "missing_items/C1"), { status: "open", statusAt: serverTimestamp(), statusBy: "emp1" })));
await setDoc(doc(emp, "missing_items/C2"), buy({ name: "Gelo" }));
await updateDoc(doc(admin, "missing_items/C2"), { status: "aware", statusAt: serverTimestamp(), statusBy: "admin" });
await check("quem pediu NÃO tira depois que o RH viu", assertFails(updateDoc(doc(emp, "missing_items/C2"), cancel("emp1"))));
await check("RH remove pedido errado (Removido)", assertSucceeds(updateDoc(doc(admin, "missing_items/C2"), { status: "cancelled", statusAt: serverTimestamp(), statusBy: "admin" })));
await check("RH desfaz (volta para Novo)", assertSucceeds(updateDoc(doc(admin, "missing_items/C2"), { status: "open", statusAt: serverTimestamp(), statusBy: "admin" })));
await check("RH NÃO usa status inventado", assertFails(updateDoc(doc(admin, "missing_items/C2"), { status: "sumiu" })));
await check("RH marca 'Ciente'", assertSucceeds(updateDoc(doc(admin, "missing_items/M1"), { status: "aware", statusAt: serverTimestamp(), statusBy: "admin" })));
await check("RH marca 'Providenciado'", assertSucceeds(updateDoc(doc(admin, "missing_items/M1"), { status: "provided", statusAt: serverTimestamp(), statusBy: "admin" })));
await check("RH NÃO muda o nome registrado", assertFails(updateDoc(doc(admin, "missing_items/M1"), { name: "Outro" })));
await check("ninguém apaga item faltante", assertFails(deleteDoc(doc(admin, "missing_items/M1"))));

// 8. O que já existia continua igual
await check("colaborador continua sem ler service_nights", assertFails(getDoc(doc(emp, "service_nights/2026-12-10"))));
await check("RH continua lendo coleções gerais (catch-all)", assertSucceeds(getDocs(collection(admin, "service_nights"))));

// 9. Pontualidade (+1 XP automático, ter–sáb, entrada até 19h10 em Brasília, 1 por noite)
const br = (date, hhmm) => Timestamp.fromDate(new Date(date + "T" + hhmm + ":00-03:00"));
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  await setDoc(doc(db, "employees/emp4"), { uid: "emp4", status: "active", roles: ["garcom"], email: "d@x.com" });
  const te = (at, extra = {}) => ({ employeeId: "emp4", uid: "emp4", entryAt: at, exitAt: null, source: "employee", ...extra });
  await setDoc(doc(db, "time_entries/P_ok"), te(br("2026-12-15", "18:55")));      // terça 18:55
  await setDoc(doc(db, "time_entries/P_limite"), te(br("2026-12-16", "19:10")));  // quarta 19:10
  await setDoc(doc(db, "time_entries/P_atraso"), te(br("2026-12-17", "19:11")));  // quinta 19:11
  await setDoc(doc(db, "time_entries/P_domingo"), te(br("2026-12-13", "18:50"))); // domingo
  await setDoc(doc(db, "time_entries/P_segunda"), te(br("2026-12-14", "18:50"))); // segunda
  await setDoc(doc(db, "time_entries/P_cedo"), te(br("2026-12-18", "11:30")));    // sexta 11:30
  await setDoc(doc(db, "time_entries/P_rh"), te(br("2026-12-19", "18:50"), { source: "admin" })); // lançada pelo RH
  await setDoc(doc(db, "time_entries/P_outro"), te(br("2026-12-19", "18:50"), { employeeId: "emp2", uid: "emp2" }));
  await setDoc(doc(db, "time_entries/P_sab"), te(br("2026-12-19", "18:59")));     // sábado 18:59
});
const emp4 = env.authenticatedContext("emp4", { email: "d@x.com", email_verified: true }).firestore();
const pev = (day, entryId, extra = {}) => ({ employeeId: "emp4", eventType: "punctuality", sourceType: "punctuality", sourceId: day, timeEntryId: entryId, points: 1, reason: "Pontualidade", createdAt: serverTimestamp(), createdBy: "emp4", validatedBy: null, idempotencyKey: "emp4_punctuality_punctuality_" + day, status: "active", ...extra });
async function punctual(db, day, entryId, { prev = 0, evExtra = {}, id = null, total = null } = {}) {
  const evId = id || "emp4_punctuality_punctuality_" + day;
  const b = writeBatch(db);
  b.set(doc(db, "gamificationEvents/" + evId), pev(day, entryId, { idempotencyKey: evId, ...evExtra }));
  b.set(doc(db, "gamificationProfiles/emp4"), { employeeId: "emp4", totalXp: total ?? prev + 1, lastEventId: evId, updatedAt: serverTimestamp() });
  await b.commit();
}
await check("pontual: NÃO dá 2 XP", assertFails(punctual(emp4, "2026-12-15", "P_ok", { evExtra: { points: 2 }, total: 2 })));
await check("pontual: NÃO aceita data diferente da entrada", assertFails(punctual(emp4, "2026-12-16", "P_ok")));
await check("pontual: NÃO aceita 'validado pelo RH' falso", assertFails(punctual(emp4, "2026-12-15", "P_ok", { evExtra: { validatedBy: "admin" } })));
await check("pontual: NÃO cria sem somar o saldo", assertFails(setDoc(doc(emp4, "gamificationEvents/emp4_punctuality_punctuality_2026-12-15"), pev("2026-12-15", "P_ok"))));
await check("pontual: terça 18:55 ganha +1 XP", assertSucceeds(punctual(emp4, "2026-12-15", "P_ok")));
await check("pontual: mesma noite NÃO ganha de novo", assertFails(punctual(emp4, "2026-12-15", "P_ok", { prev: 1 })));
await check("pontual: quarta 19:10 (tolerância) ganha", assertSucceeds(punctual(emp4, "2026-12-16", "P_limite", { prev: 1 })));
await check("pontual: quinta 19:11 (atrasado) NÃO ganha", assertFails(punctual(emp4, "2026-12-17", "P_atraso", { prev: 2 })));
await check("pontual: domingo NÃO ganha", assertFails(punctual(emp4, "2026-12-13", "P_domingo", { prev: 2 })));
await check("pontual: segunda NÃO ganha", assertFails(punctual(emp4, "2026-12-14", "P_segunda", { prev: 2 })));
await check("pontual: antes das 12h NÃO ganha", assertFails(punctual(emp4, "2026-12-18", "P_cedo", { prev: 2 })));
await check("pontual: entrada lançada pelo RH NÃO dá XP sozinho", assertFails(punctual(emp4, "2026-12-19", "P_rh", { prev: 2 })));
await check("pontual: NÃO usa a entrada de outra pessoa", assertFails(punctual(emp4, "2026-12-19", "P_outro", { prev: 2 })));
await check("pontual: NÃO cria para outra pessoa", assertFails((async () => { const b = writeBatch(emp); b.set(doc(emp, "gamificationEvents/emp4_punctuality_punctuality_2026-12-19"), pev("2026-12-19", "P_sab", { createdBy: "emp1" })); b.set(doc(emp, "gamificationProfiles/emp4"), { employeeId: "emp4", totalXp: 3, lastEventId: "emp4_punctuality_punctuality_2026-12-19", updatedAt: serverTimestamp() }); await b.commit(); })()));
await check("pontual: NÃO aceita id fora do padrão", assertFails(punctual(emp4, "2026-12-19", "P_sab", { prev: 2, id: "emp4_punctuality_punctuality_x" })));
await check("pontual: sábado 18:59 ganha", assertSucceeds(punctual(emp4, "2026-12-19", "P_sab", { prev: 2 })));
await check("pontual: saldo final = 3", assertSucceeds((async () => { const s = await getDoc(doc(emp4, "gamificationProfiles/emp4")); if (s.data().totalXp !== 3) throw new Error("saldo " + s.data().totalXp); })()));
await check("pontual: evento é imutável", assertFails(updateDoc(doc(emp4, "gamificationEvents/emp4_punctuality_punctuality_2026-12-15"), { points: 5 })));
await check("pontual: inativo NÃO ganha", assertFails((async () => { const b = writeBatch(inactive); b.set(doc(inactive, "gamificationEvents/emp3_punctuality_punctuality_2026-12-15"), pev("2026-12-15", "P_ok", { employeeId: "emp3", createdBy: "emp3", idempotencyKey: "emp3_punctuality_punctuality_2026-12-15" })); b.set(doc(inactive, "gamificationProfiles/emp3"), { employeeId: "emp3", totalXp: 1, lastEventId: "emp3_punctuality_punctuality_2026-12-15", updatedAt: serverTimestamp() }); await b.commit(); })()));

// 10. Reconhecimento: RH envia XP (1 a 50) com motivo; colaborador não envia
const rec = (pts, extra = {}) => ({ employeeId: "emp4", eventType: "recognition", sourceType: "admin", sourceId: "r1", points: pts, reason: "Ajudou além do combinado", createdAt: serverTimestamp(), createdBy: "admin", validatedBy: "admin", idempotencyKey: "emp4_recognition_admin_r1", status: "active", ...extra });
async function sendRec(db, pts, { prev = 3, evExtra = {}, id = "emp4_recognition_admin_r1", total = null } = {}) {
  const b = writeBatch(db);
  b.set(doc(db, "gamificationEvents/" + id), rec(pts, { idempotencyKey: id, ...evExtra }));
  b.set(doc(db, "gamificationProfiles/emp4"), { employeeId: "emp4", totalXp: total ?? prev + pts, lastEventId: id, updatedAt: serverTimestamp() });
  await b.commit();
}
await check("reconhecimento: colaborador NÃO envia XP para si", assertFails(sendRec(emp4, 10, { evExtra: { createdBy: "emp4", validatedBy: "emp4" } })));
await check("reconhecimento: RH NÃO envia 0", assertFails(sendRec(admin, 0)));
await check("reconhecimento: RH NÃO envia negativo", assertFails(sendRec(admin, -5)));
await check("reconhecimento: RH NÃO envia mais de 50", assertFails(sendRec(admin, 51)));
await check("reconhecimento: RH NÃO envia sem motivo", assertFails(sendRec(admin, 10, { evExtra: { reason: "ok" } })));
await check("reconhecimento: RH NÃO envia sem somar o saldo", assertFails(setDoc(doc(admin, "gamificationEvents/emp4_recognition_admin_r1"), rec(10))));
await check("reconhecimento: RH NÃO soma saldo errado", assertFails(sendRec(admin, 10, { total: 50 })));
await check("reconhecimento: RH NÃO envia para quem não existe", assertFails((async () => { const b = writeBatch(admin); b.set(doc(admin, "gamificationEvents/ghost_recognition_admin_r1"), rec(10, { employeeId: "ghost", idempotencyKey: "ghost_recognition_admin_r1" })); b.set(doc(admin, "gamificationProfiles/ghost"), { employeeId: "ghost", totalXp: 10, lastEventId: "ghost_recognition_admin_r1", updatedAt: serverTimestamp() }); await b.commit(); })()));
await check("reconhecimento: RH envia +10 XP", assertSucceeds(sendRec(admin, 10)));
await check("reconhecimento: mesmo id NÃO soma de novo", assertFails(sendRec(admin, 10, { prev: 13 })));
await check("reconhecimento: colaborador lê os próprios reconhecimentos", assertSucceeds(getDocs(query(collection(emp4, "gamificationEvents"), where("employeeId", "==", "emp4"), where("eventType", "==", "recognition")))));
await check("reconhecimento: outro colaborador NÃO lê", assertFails(getDocs(query(collection(emp, "gamificationEvents"), where("employeeId", "==", "emp4"), where("eventType", "==", "recognition")))));
await check("reconhecimento: saldo final = 13", assertSucceeds((async () => { const s = await getDoc(doc(emp4, "gamificationProfiles/emp4")); if (s.data().totalXp !== 13) throw new Error("saldo " + s.data().totalXp); })()));

// 11. Horas trabalhadas (+1 XP por hora completa de ponto fechado, automático, máx. 12)
await env.withSecurityRulesDisabled(async (ctx) => {
  const db = ctx.firestore();
  const te = (inAt, outAt, extra = {}) => ({ employeeId: "emp4", uid: "emp4", entryAt: inAt, exitAt: outAt, source: "employee", ...extra });
  await setDoc(doc(db, "time_entries/H_ok"), te(br("2026-12-15", "19:00"), br("2026-12-16", "01:45")));   // 6h45 → 6
  await setDoc(doc(db, "time_entries/H_aberto"), te(br("2026-12-16", "19:00"), null));
  await setDoc(doc(db, "time_entries/H_longo"), te(br("2026-12-17", "08:00"), br("2026-12-18", "02:00"))); // 18h → 12
  await setDoc(doc(db, "time_entries/H_antigo"), te(br("2026-12-11", "19:00"), br("2026-12-12", "01:00"))); // antes de 13/12
  await setDoc(doc(db, "time_entries/H_outro"), te(br("2026-12-15", "19:00"), br("2026-12-16", "01:00"), { employeeId: "emp2", uid: "emp2" }));
  await setDoc(doc(db, "time_entries/H_rh"), te(br("2026-12-19", "19:00"), br("2026-12-20", "00:30"), { source: "admin" })); // ponto lançado/fechado pelo RH
});
const hev = (entryId, pts, extra = {}) => ({ employeeId: "emp4", eventType: "worked_hours", sourceType: "attendance", sourceId: entryId, points: pts, reason: "Horas trabalhadas", createdAt: serverTimestamp(), createdBy: "emp4", validatedBy: null, idempotencyKey: "emp4_worked_hours_attendance_" + entryId, status: "active", ...extra });
async function hours(db, entryId, pts, { prev, evExtra = {}, id = null, total = null } = {}) {
  const evId = id || "emp4_worked_hours_attendance_" + entryId;
  const b = writeBatch(db);
  b.set(doc(db, "gamificationEvents/" + evId), hev(entryId, pts, { idempotencyKey: evId, ...evExtra }));
  b.set(doc(db, "gamificationProfiles/emp4"), { employeeId: "emp4", totalXp: total ?? prev + pts, lastEventId: evId, updatedAt: serverTimestamp() });
  return b.commit();
}
await check("horas: NÃO dá 7 XP por 6h45", assertFails(hours(emp4, "H_ok", 7, { prev: 13 })));
await check("horas: NÃO dá 5 XP por 6h45 (tem que ser exato)", assertFails(hours(emp4, "H_ok", 5, { prev: 13 })));
await check("horas: NÃO cria sem somar o saldo", assertFails(setDoc(doc(emp4, "gamificationEvents/emp4_worked_hours_attendance_H_ok"), hev("H_ok", 6))));
await check("horas: NÃO aceita 'validado pelo RH' falso", assertFails(hours(emp4, "H_ok", 6, { prev: 13, evExtra: { validatedBy: "admin" } })));
await check("horas: NÃO aceita id fora do padrão", assertFails(hours(emp4, "H_ok", 6, { prev: 13, id: "emp4_worked_hours_attendance_x" })));
await check("horas: 6h45 dá +6 XP", assertSucceeds(hours(emp4, "H_ok", 6, { prev: 13 })));
await check("horas: mesmo ponto NÃO dá de novo", assertFails(hours(emp4, "H_ok", 6, { prev: 19 })));
await check("horas: ponto em aberto NÃO dá XP", assertFails(hours(emp4, "H_aberto", 1, { prev: 19 })));
await check("horas: NÃO passa de 12 XP", assertFails(hours(emp4, "H_longo", 18, { prev: 19 })));
await check("horas: 18h dá o máximo de 12 XP", assertSucceeds(hours(emp4, "H_longo", 12, { prev: 19 })));
await check("horas: ponto antes de 13/12 NÃO dá XP", assertFails(hours(emp4, "H_antigo", 6, { prev: 31 })));
await check("horas: NÃO usa o ponto de outra pessoa", assertFails(hours(emp4, "H_outro", 6, { prev: 31 })));
await check("horas: ponto fechado pelo RH também conta (5h30 → 5)", assertSucceeds(hours(emp4, "H_rh", 5, { prev: 31 })));
await check("horas: inativo NÃO ganha", assertFails((async () => { const b = writeBatch(inactive); b.set(doc(inactive, "gamificationEvents/emp3_worked_hours_attendance_H_ok"), hev("H_ok", 6, { employeeId: "emp3", createdBy: "emp3", idempotencyKey: "emp3_worked_hours_attendance_H_ok" })); b.set(doc(inactive, "gamificationProfiles/emp3"), { employeeId: "emp3", totalXp: 6, lastEventId: "emp3_worked_hours_attendance_H_ok", updatedAt: serverTimestamp() }); await b.commit(); })()));
await check("horas: RH NÃO cria XP de horas em nome do colaborador", assertFails((async () => { const b = writeBatch(admin); b.set(doc(admin, "gamificationEvents/emp4_worked_hours_attendance_H_aberto"), hev("H_aberto", 1, { createdBy: "admin" })); b.set(doc(admin, "gamificationProfiles/emp4"), { employeeId: "emp4", totalXp: 37, lastEventId: "emp4_worked_hours_attendance_H_aberto", updatedAt: serverTimestamp() }); await b.commit(); })()));
await check("horas: evento é imutável", assertFails(updateDoc(doc(emp4, "gamificationEvents/emp4_worked_hours_attendance_H_ok"), { points: 12 })));
await check("horas: saldo final = 36", assertSucceeds((async () => { const s = await getDoc(doc(emp4, "gamificationProfiles/emp4")); if (s.data().totalXp !== 36) throw new Error("saldo " + s.data().totalXp); })()));

// 12. Avisos de XP no celular (push_tokens: só a própria pessoa)
const tok = (tokens, extra = {}) => ({ employeeId: "emp4", tokens, updatedAt: serverTimestamp(), ...extra });
await check("avisos: colaborador grava o token do próprio celular", assertSucceeds(setDoc(doc(emp4, "push_tokens/emp4"), tok(["t1"]))));
await check("avisos: colaborador lê os próprios tokens", assertSucceeds(getDoc(doc(emp4, "push_tokens/emp4"))));
await check("avisos: atualiza com outro aparelho", assertSucceeds(setDoc(doc(emp4, "push_tokens/emp4"), tok(["t1", "t2"]))));
await check("avisos: NÃO passa de 5 aparelhos", assertFails(setDoc(doc(emp4, "push_tokens/emp4"), tok(["1", "2", "3", "4", "5", "6"]))));
await check("avisos: NÃO grava campo a mais", assertFails(setDoc(doc(emp4, "push_tokens/emp4"), tok(["t1"], { totalXp: 9 }))));
await check("avisos: NÃO grava token em nome de outra pessoa", assertFails(setDoc(doc(emp, "push_tokens/emp4"), tok(["x"]))));
await check("avisos: outra pessoa NÃO lê os tokens", assertFails(getDoc(doc(emp, "push_tokens/emp4"))));
await check("avisos: RH NÃO lê tokens", assertFails(getDoc(doc(admin, "push_tokens/emp4"))));
await check("avisos: RH NÃO grava tokens", assertFails(setDoc(doc(admin, "push_tokens/emp4"), tok(["x"]))));
await check("avisos: inativo NÃO grava", assertFails(setDoc(doc(inactive, "push_tokens/emp3"), { employeeId: "emp3", tokens: ["x"], updatedAt: serverTimestamp() })));
await check("avisos: colaborador apaga os próprios tokens", assertSucceeds(deleteDoc(doc(emp4, "push_tokens/emp4"))));

for (const [s, n] of results) console.log(s, n);
const ok = results.filter((r) => r[0] === "OK ").length;
console.log(ok + "/" + results.length);
await env.cleanup();
// Sem isto o processo terminava "com sucesso" mesmo com verificação falhando, e a CI não acusava.
process.exit(ok === results.length ? 0 : 1);
