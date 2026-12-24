import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeConfig, parseTimesText, weekdayOf, addDays, dateProblem, validateReservation, remainingSeats,
  publicFaq, formatPhoneBR, whatsappLink, autoReplyText, formatDateBR, DEFAULT_CONFIG, PUBLIC_RESERVATION_URL
} from "./reservas-publico.mjs";

const cfg = normalizeConfig({ open: true, maxPeoplePerNight: 20, maxPeoplePerReservation: 8, times: ["20:00", "19:00", "xx"], closedWeekdays: [1], daysAhead: 30,
  faq: [{ q: "Horário?", a: "18h à 0h" }, { q: "Ganha algo?", a: "" }] });
const TODAY = "2026-12-13"; // domingo
const form = (extra = {}) => ({ name: " Maria  Silva ", phone: "(19) 98888-7777", date: "2026-12-19", time: "20:00", people: 4, note: "", privacy: true, ...extra });

test("config: padrões começam fechados e com as 3 dúvidas do Ronan", () => {
  const c = normalizeConfig(null);
  assert.equal(c.open, false);
  assert.equal(c.maxPeoplePerNight, 0);
  assert.equal(c.faq.length, 3);
  assert.ok(c.faq.every(item => item.a === ""));
  assert.deepEqual(c.times, DEFAULT_CONFIG.times);
});

test("config: limpa horários inválidos e ordena", () => {
  assert.deepEqual(cfg.times, ["19:00", "20:00"]);
  assert.equal(normalizeConfig({ maxPeoplePerNight: -5 }).maxPeoplePerNight, 0);
  assert.equal(normalizeConfig({ maxPeoplePerNight: 2.5 }).maxPeoplePerNight, 0);
});

test("parseTimesText aceita 19h, 19h30, 19:00 e separadores variados", () => {
  assert.deepEqual(parseTimesText("19h, 19h30; 20:00 21 25:00 abc"), ["19:00", "19:30", "20:00", "21:00"]);
});

test("datas: dia da semana (domingo = 0) e soma de dias", () => {
  assert.equal(weekdayOf("2026-12-13"), 0);
  assert.equal(weekdayOf("2026-12-14"), 1);
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
});

test("dateProblem: passado, longe demais e dia fechado", () => {
  assert.equal(dateProblem(cfg, "2026-12-19", TODAY), "");
  assert.equal(dateProblem(cfg, TODAY, TODAY), "");
  assert.match(dateProblem(cfg, "2026-12-12", TODAY), /a partir de hoje/);
  assert.match(dateProblem(cfg, "2027-02-01", TODAY), /30 dias/);
  assert.match(dateProblem(cfg, "2026-12-14", TODAY), /Não abrimos/);
});

test("validateReservation: aceita e limpa os dados", () => {
  const r = validateReservation(form(), cfg, TODAY, 0);
  assert.equal(r.ok, true, r.errors.join());
  assert.equal(r.data.name, "Maria Silva");
  assert.equal(r.data.phone, "19988887777");
  const accessible = validateReservation(form({ accessibilityNeeded: true, accessibilityNotes: "Cadeira de rodas" }), cfg, TODAY, 0);
  assert.equal(accessible.data.accessibilityNeeded, true);
  assert.equal(accessible.data.accessibilityNotes, "Cadeira de rodas");
  const notNeeded = validateReservation(form({ accessibilityNeeded: false, accessibilityNotes: "Ignorar" }), cfg, TODAY, 0);
  assert.equal(notNeeded.data.accessibilityNeeded, false);
  assert.equal(notNeeded.data.accessibilityNotes, "");
});

test("validateReservation: aceita pedido mesmo acima da capacidade, mas mantém limite por pedido", () => {
  assert.equal(validateReservation(form(), cfg, TODAY, 18).ok, true);
  assert.equal(validateReservation(form(), cfg, TODAY, 20).ok, true);
  assert.match(validateReservation(form({ people: 9 }), cfg, TODAY, 0).errors[0], /mais de 8/);
  assert.match(validateReservation(form({ phone: "1234" }), cfg, TODAY, 0).errors[0], /DDD/);
  assert.match(validateReservation(form({ privacy: false }), cfg, TODAY, 0).errors[0], /Autorize/);
  assert.match(validateReservation(form(), { ...cfg, open: false }, TODAY, 0).errors[0], /fechadas/);
  assert.equal(remainingSeats(cfg, 25), 0);
});

test("publicFaq esconde pergunta sem resposta", () => {
  assert.deepEqual(publicFaq(cfg).map(item => item.q), ["Horário?"]);
});

test("telefone e WhatsApp", () => {
  assert.equal(formatPhoneBR("19988887777"), "(19) 98888-7777");
  assert.equal(formatPhoneBR("1933334444"), "(19) 3333-4444");
  assert.equal(whatsappLink("19988887777"), "https://wa.me/5519988887777");
  assert.equal(whatsappLink("5519988887777"), "https://wa.me/5519988887777");
});

test("texto da resposta automática traz reserva, delivery e endereço", () => {
  const text = autoReplyText();
  assert.ok(text.includes(PUBLIC_RESERVATION_URL));
  assert.ok(text.includes("saipos.com"));
  assert.ok(text.includes("maps.app.goo.gl/cRDLGqDh521WbKmFA"));
  assert.equal(formatDateBR("2026-12-19"), "Sáb, 19/12/2026");
});

import { confirmationMessage, confirmationLink, holdAnswer } from "./reservas-publico.mjs";
test("mensagem de confirmação pelo WhatsApp", () => {
  const r = { name: "Maria Silva", phone: "19988887777", date: "2026-12-19", time: "20:00", people: 4 };
  const msg = confirmationMessage(r, "Seguramos a mesa até 20h.");
  assert.match(msg, /^Olá, Maria!/);
  assert.match(msg, /confirmada\*: Sáb, 19\/12\/2026 às 20:00, 4 pessoas\./);
  assert.match(msg, /Seguramos a mesa até 20h\./);
  assert.ok(confirmationLink(r).startsWith("https://wa.me/5519988887777?text=Ol%C3%A1"));
  assert.equal(holdAnswer({ faq: [{ q: "Até que horas a mesa fica reservada?", a: "Até 20h" }] }), "Até 20h");
  assert.equal(holdAnswer({ faq: [{ q: "Até que horas a mesa fica reservada?", a: "" }] }), "");
});

import { reminderMessage, reminderLink, phoneInText } from "./reservas-publico.mjs";
test("lembrete do dia: texto com hoje, horário e pessoas", () => {
  const msg = reminderMessage({ name: "Ana Souza", time: "20:00", people: 4 }, "Seguramos a mesa até 20h.");
  assert.match(msg, /Olá, Ana!/);
  assert.match(msg, /te esperamos \*hoje às 20:00\* \(4 pessoas\)\./);
  assert.match(msg, /Seguramos a mesa até 20h\./);
  assert.match(reminderMessage({ name: "CAROL - 16" }), /Olá, Carol!/);
  assert.match(reminderMessage({ name: "Bia", people: 1 }), /\*hoje, entre 17h e 20h\* \(1 pessoa\)\./);
  assert.match(reminderMessage({ name: "" }), /^Olá! .*\n.*\*hoje, entre 17h e 20h\*\.$/m);
});
test("lembrete do dia: link com e sem telefone", () => {
  const withPhone = reminderLink({ name: "Ana", phone: "(19) 99847-9340", time: "19:00", people: 2 });
  assert.ok(withPhone.startsWith("https://wa.me/5519998479340?text="));
  assert.match(decodeURIComponent(withPhone), /hoje às 19:00/);
  assert.ok(reminderLink({ name: "Carol", people: 16 }).startsWith("https://wa.me/?text="));
});
test("telefone escrito na agenda", () => {
  assert.equal(phoneInText("Ana (19) 99847-9340 - 4 pessoas"), "19998479340");
  assert.equal(phoneInText("tel +55 19 3451-1234"), "1934511234");
  assert.equal(phoneInText("CAROL - 16 PESSOAS (PARTE SUPERIOR)"), "");
  assert.equal(phoneInText(""), "");
});

// Sem horário marcado (20/12/2026): o cliente escolhe só a data e chega entre 17h e 20h.
import { ARRIVAL_WINDOW, rejectionMessage, cancellationMessage, alternativeMessage, messageLink } from "./reservas-publico.mjs";
test("sem horário: pedido válido sem time e sem time nos dados", () => {
  const r = validateReservation(form({ time: undefined }), cfg, TODAY, 0);
  assert.equal(r.ok, true);
  assert.equal("time" in r.data, false);
  assert.equal(validateReservation(form({ time: "23:00" }), cfg, TODAY, 0).ok, true, "horário enviado é ignorado");
  assert.equal("time" in validateReservation(form({ time: "23:00" }), cfg, TODAY, 0).data, false);
});
test("sem horário: confirmação e lembrete falam da janela de chegada", () => {
  const r = { name: "Maria Silva", phone: "19988887777", date: "2026-12-19", people: 4 };
  assert.equal(ARRIVAL_WINDOW, "entre 17h e 20h");
  assert.match(confirmationMessage(r, "Seguramos a mesa até 20h30."), /confirmada\* para Sáb, 19\/12\/2026, com chegada \*entre 17h e 20h\*, 4 pessoas\.\nSeguramos a mesa até 20h30\./);
  assert.match(reminderMessage(r), /te esperamos \*hoje, entre 17h e 20h\* \(4 pessoas\)\./);
  assert.match(reminderMessage({ name: "" }), /\*hoje, entre 17h e 20h\*\.$/m);
});
test("pedido antigo com horário continua com o horário escolhido", () => {
  const r = { name: "Maria", phone: "19988887777", date: "2026-12-19", time: "20:00", people: 2 };
  assert.match(confirmationMessage(r), /confirmada\*: Sáb, 19\/12\/2026 às 20:00, 2 pessoas\./);
  assert.match(reminderMessage(r), /hoje às 20:00/);
  assert.match(rejectionMessage(r), /19\/12\/2026 às 20:00\./);
});
test("recusa, cancelamento e outra data: textos com quebra de linha real", () => {
  const r = { name: "  Ana  Souza ", phone: "(19) 99847-9340", date: "2026-12-19", people: 3 };
  const rej = rejectionMessage(r);
  assert.match(rej, /^Olá, Ana! Aqui é do Città/);
  assert.match(rej, /pedido de reserva para Sáb, 19\/12\/2026\.\nInfelizmente, não conseguiremos receber vocês nessa data\./);
  assert.ok(!rej.includes("\\n"), "sem \\n literal");
  const can = cancellationMessage(r);
  assert.match(can, /^Olá, Ana!/);
  assert.match(can, /Precisamos cancelar sua reserva para Sáb, 19\/12\/2026\./);
  assert.equal(can.split("\n").length, 4);
  const alt = alternativeMessage(r, " sábado, 26/12 ");
  assert.match(alt, /Podemos oferecer: sábado, 26\/12\./);
  assert.match(alt, /chegar entre 17h e 20h/);
  assert.match(rejectionMessage({ name: "", date: "2026-12-19" }), /^Olá! Aqui/);
  const link = messageLink(r.phone, rej);
  assert.ok(link.startsWith("https://wa.me/5519998479340?text=Ol%C3%A1%2C%20Ana"));
  assert.equal(decodeURIComponent(link.split("?text=")[1]), rej);
});

test("noite lotada: pedido aceito, mas cliente é avisado que a equipe do boteco confirma pelo WhatsApp", async () => {
  const { fullNightNotice, FULL_NIGHT_HINT, FULL_NIGHT_DONE } = await import("./reservas-publico.mjs");
  const cfg = normalizeConfig({ open: true, maxPeoplePerNight: 30 });
  assert.equal(fullNightNotice(cfg, 10, 4), "");
  assert.equal(fullNightNotice(cfg, 26, 4), "");
  assert.equal(fullNightNotice(cfg, 27, 4), FULL_NIGHT_DONE);
  assert.equal(fullNightNotice(cfg, 40, 2), FULL_NIGHT_DONE);
  assert.equal(fullNightNotice(normalizeConfig({ open: true, maxPeoplePerNight: 0 }), 99, 2), "");
  assert.match(FULL_NIGHT_DONE, /equipe do boteco/);
  assert.match(FULL_NIGHT_DONE, /WhatsApp/);
  assert.match(FULL_NIGHT_HINT, /ainda pode enviar/);
  // a validação não recusa por lotação
  const r = validateReservation({ name: "Ana", phone: "19999999999", date: "2026-12-22", people: 4, privacy: true }, cfg, "2026-12-20", 50);
  assert.ok(r.ok, r.errors.join(","));
});

test("confirmação sem telefone abre o WhatsApp para escolher o contato", () => {
  const link = confirmationLink({ name: "Bianca Procópio", date: "2026-12-21", people: 5 });
  assert.ok(link.startsWith("https://wa.me/?text=Ol%C3%A1%2C%20Bianca"));
  assert.ok(decodeURIComponent(link).includes("*confirmada*"));
});

test("dias sem expediente: normaliza, recusa só a data marcada e mostra o motivo", async () => {
  const { normalizeClosedDates, isClosedDate, closedDateLabel } = await import("./reservas-publico.mjs");
  assert.deepEqual(normalizeClosedDates({ "2026-12-25": " Natal ", "2026-12-24": 5, lixo: "x" }), { "2026-12-24": "", "2026-12-25": "Natal" });
  for (const raw of [null, undefined, "x", ["2026-12-24"]]) assert.deepEqual(normalizeClosedDates(raw), {});
  assert.equal(normalizeClosedDates({ "2026-12-25": "x".repeat(99) })["2026-12-25"].length, 60);
  assert.deepEqual(normalizeConfig(null).closedDates, {});
  const c = normalizeConfig({ open: true, maxPeoplePerNight: 20, closedDates: { "2026-12-24": "", "2026-12-25": "Natal" } });
  assert.equal(dateProblem(c, "2026-12-25", TODAY), "Não vamos abrir em Sex, 25/12/2026 (Natal). Escolha outra data.");
  assert.equal(dateProblem(c, "2026-12-24", TODAY), "Não vamos abrir em Qui, 24/12/2026. Escolha outra data.");
  assert.equal(dateProblem(c, "2026-12-31", TODAY), ""); // outra quinta continua aberta
  assert.equal(isClosedDate(c.closedDates, "2026-12-24"), true);
  assert.equal(isClosedDate(undefined, "2026-12-24"), false);
  assert.equal(closedDateLabel(c.closedDates, "2026-12-25"), "Sem expediente (Natal)");
  assert.equal(closedDateLabel(c.closedDates, "2026-12-24"), "Sem expediente");
  assert.equal(closedDateLabel(c.closedDates, "2026-12-26"), "");
});

test("próprio dia: aceita até 19h59 e recusa a partir das 20h de São Paulo", async () => {
  const { sameDayClosed, SAME_DAY_CLOSED } = await import("./reservas-publico.mjs");
  assert.equal(sameDayClosed(new Date("2026-12-13T22:59:59Z")), false); // 19h59
  assert.equal(sameDayClosed(new Date("2026-12-13T23:00:00Z")), true); // 20h
  assert.equal(sameDayClosed(new Date("2026-12-14T02:59:59Z")), true); // 23h59
  assert.equal(sameDayClosed(new Date("2026-12-14T03:00:00Z")), false); // meia-noite: novo dia
  assert.equal(dateProblem(cfg, TODAY, TODAY, false), "");
  assert.equal(dateProblem(cfg, TODAY, TODAY, true), SAME_DAY_CLOSED);
  assert.equal(dateProblem(cfg, "2026-12-19", TODAY, true), "");
  assert.deepEqual(validateReservation(form({ date: TODAY }), cfg, TODAY, 0, true).errors, [SAME_DAY_CLOSED]);
  assert.equal(validateReservation(form(), cfg, TODAY, 0, true).ok, true);
});

test("a hora limite da página é a mesma das regras do Firestore", async () => {
  const { readFileSync } = await import("node:fs");
  const { SAME_DAY_CUTOFF_HOUR } = await import("./reservas-publico.mjs");
  const rules = readFileSync(new URL("./firestore.rules", import.meta.url), "utf8");
  assert.ok(rules.includes(".hours() < " + SAME_DAY_CUTOFF_HOUR + ")"));
});
