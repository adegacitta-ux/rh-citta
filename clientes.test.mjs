import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { agendaGuests, contactFromText, findCustomer, askedBeforeNotice, attendanceOf, canMarkAttendance, customerKey, buildCustomers, searchCustomers, phoneForName, parseBirthday, formatBirthday, validateCustomer, SITE_CUSTOMERS_SINCE, daysToBirthday, upcomingBirthdays, birthdayKeys, birthdayNotice, birthdayMessage, followUps, followUpDates, followUpNotice, followUpMessage, REVIEW_URL } from "./clientes.mjs";

const TODAY = "2026-12-28";
const NEW = new Date("2026-12-24T12:00:00-03:00"), OLD = new Date("2026-12-20T12:00:00-03:00");
const site = (extra = {}) => ({ source: "site", name: "Ana Lima", phone: "19999991234", date: "2026-12-26", people: 4, status: "confirmed", createdAt: NEW, ...extra });

test("telefone com ou sem 55 e com máscara é a mesma pessoa", () => {
  assert.equal(customerKey("+55 (19) 99999-1234"), "19999991234");
  assert.equal(customerKey("(19) 3333-1234"), "1933331234");
  assert.equal(customerKey("9999"), "");
  assert.equal(customerKey(null), "");
});

test("junta as reservas do mesmo WhatsApp e conta só confirmadas que já passaram", () => {
  const [ana, ...rest] = buildCustomers([
    site(), site({ date: "2026-12-30", status: "pending" }), site({ date: "2026-12-27", status: "cancelled" }),
    { source: "rh_manual", name: "Ana", phone: "(19) 99999-1234", date: "2026-12-10", status: "confirmed", createdAt: OLD }
  ], [], TODAY);
  assert.equal(rest.length, 0);
  assert.equal(ana.name, "Ana Lima");
  assert.equal(ana.visits, 2);
  assert.equal(ana.lastDate, "2026-12-26");
  assert.equal(ana.nextDate, "2026-12-30");
  assert.equal(ana.history.length, 4);
});

test("pedido do site com o aviso antigo não entra; manual, sem telefone e agenda seguem a regra", () => {
  assert.equal(buildCustomers([site({ createdAt: OLD })], [], TODAY).length, 0);
  assert.equal(buildCustomers([site({ createdAt: null })], [], TODAY).length, 0);
  assert.equal(buildCustomers([site({ createdAt: new Date(SITE_CUSTOMERS_SINCE) })], [], TODAY).length, 1);
  assert.equal(buildCustomers([{ ...site({ createdAt: OLD }), source: "rh_manual" }], [], TODAY).length, 1);
  assert.equal(buildCustomers([{ ...site(), source: "rh_manual", phone: "" }], [], TODAY).length, 0);
  assert.equal(buildCustomers([{ ...site(), source: undefined }], [], TODAY).length, 0);
});

test("o que a gestão digitou vale sobre a reserva e continua sem reservas recentes", () => {
  const profile = { id: "19999991234", name: "Ana L.", birthday: "03-05", notes: "Prefere área externa" };
  const [withBooking] = buildCustomers([site()], [profile], TODAY);
  assert.deepEqual([withBooking.name, withBooking.birthday, withBooking.notes, withBooking.visits], ["Ana L.", "03-05", "Prefere área externa", 1]);
  assert.equal(buildCustomers([], [profile], TODAY)[0].visits, 0);
});

test("cliente excluído some e só volta com reserva nova", () => {
  const removed = { id: "19999991234", removedAt: new Date("2026-12-25T00:00:00-03:00") };
  assert.equal(buildCustomers([site()], [removed], TODAY).length, 0);
  const back = buildCustomers([site(), site({ createdAt: new Date("2026-12-26T10:00:00-03:00"), date: "2026-12-27" })], [removed], TODAY);
  assert.equal(back[0].history.length, 1);
});

test("busca por nome sem acento ou por parte do telefone", () => {
  const list = buildCustomers([site({ name: "José Prado" }), site({ name: "Bia", phone: "19988887777" })], [], TODAY);
  assert.deepEqual(searchCustomers(list, "jose").map(c => c.name), ["José Prado"]);
  assert.deepEqual(searchCustomers(list, "8888-77").map(c => c.name), ["Bia"]);
  assert.equal(searchCustomers(list, "").length, 2);
  assert.equal(searchCustomers(list, "zé").length, 0);
});

test("completa o telefone só quando o nome é de um único cliente", () => {
  const list = buildCustomers([site({ name: "José Prado" }), site({ name: "Bia", phone: "19988887777" }), site({ name: "Bia", phone: "19977776666" })], [], TODAY);
  assert.equal(phoneForName(list, "jose  prado"), "19999991234");
  assert.equal(phoneForName(list, "Bia"), "");
  assert.equal(phoneForName(list, ""), "");
});

test("aniversário é dia/mês", () => {
  assert.equal(parseBirthday("5/3"), "03-05");
  assert.equal(parseBirthday("29/02"), "02-29");
  assert.equal(parseBirthday(""), "");
  for (const bad of ["31/02", "10/13", "05/03/1990", "maio"]) assert.equal(parseBirthday(bad), null, bad);
  assert.equal(formatBirthday("03-05"), "05/03");
  assert.equal(formatBirthday(""), "");
  assert.ok(validateCustomer({ name: "A" }).error);
  assert.ok(validateCustomer({ name: "Ana", birthday: "99/99" }).error);
  assert.deepEqual(validateCustomer({ name: " Ana  Lima ", birthday: "5/3", notes: " x " }).data, { name: "Ana Lima", birthday: "03-05", notes: "x" });
});

test("o formulário do site avisa sobre o cadastro de clientes", () => {
  const html = readFileSync(new URL("./reservar.html", import.meta.url), "utf8");
  assert.match(html, /cadastro de clientes/);
  assert.doesNotMatch(html, /só para esta reserva/);
});

test("veio conta como visita, não veio conta como falta e sem marcação continua contando", () => {
  const [ana] = buildCustomers([
    site({ date: "2026-12-24", attendance: "came" }), site({ date: "2026-12-26", attendance: "no_show" }), site({ date: "2026-12-25" })
  ], [], TODAY);
  assert.deepEqual([ana.visits, ana.missed, ana.lastDate], [2, 1, "2026-12-25"]);
});

test("reserva de hoje: só conta depois de marcada e deixa de ser a próxima", () => {
  const today = extra => buildCustomers([site({ date: TODAY, ...extra })], [], TODAY)[0];
  assert.deepEqual([today().visits, today().missed, today().nextDate], [0, 0, TODAY]);
  assert.deepEqual([today({ attendance: "came" }).visits, today({ attendance: "came" }).nextDate], [1, ""]);
  assert.deepEqual([today({ attendance: "no_show" }).missed, today({ attendance: "no_show" }).nextDate], [1, ""]);
});

test("marcação só em reserva confirmada do site ou manual, no dia ou depois", () => {
  assert.equal(canMarkAttendance(site({ date: TODAY }), TODAY), true);
  assert.equal(canMarkAttendance(site({ source: "rh_manual" }), TODAY), true);
  assert.equal(canMarkAttendance(site({ date: "2026-12-29" }), TODAY), false);
  assert.equal(canMarkAttendance(site({ status: "pending" }), TODAY), false);
  assert.equal(canMarkAttendance(site({ status: "cancelled" }), TODAY), false);
  assert.equal(canMarkAttendance(site({ source: undefined }), TODAY), false);
  // Marcação esquecida em reserva cancelada depois não vira falta nem visita.
  const [ana] = buildCustomers([site({ status: "cancelled", attendance: "no_show" })], [], TODAY);
  assert.deepEqual([ana.visits, ana.missed], [0, 0]);
  assert.equal(attendanceOf({ status: "arrived" }), "came");
  assert.equal(attendanceOf({ status: "arrived", attendance: "no_show" }), "no_show");
});

test("linha da agenda: separa nome e telefone", () => {
  assert.deepEqual(contactFromText("Paula Lima +55 19 99999-1234"), { name: "Paula Lima", phone: "19999991234" });
  assert.deepEqual(contactFromText("Bombom"), { name: "Bombom", phone: "" });
  assert.deepEqual(contactFromText("Bia", "(19) 98888-7777"), { name: "Bia", phone: "19988887777" });
});

test("acha o cliente da reserva pelo WhatsApp e, sem ele, só por nome único", () => {
  const list = buildCustomers([site(), site({ name: "Bia", phone: "19988887777" }), site({ name: "Bia", phone: "19977776666" })], [], TODAY);
  assert.equal(findCustomer(list, { name: "Outro", phone: "+55 19 99999-1234" }).customer.name, "Ana Lima");
  assert.equal(findCustomer(list, { name: "Ana Lima", phone: "19911110000" }).customer, null);
  const byName = findCustomer(list, { name: "ana lima", phone: "" });
  assert.deepEqual([byName.customer.key, byName.byName], ["19999991234", true]);
  assert.equal(findCustomer(list, { name: "Bia", phone: "" }).customer, null);
});

test("pedido antigo do site pede confirmação antes de salvar", () => {
  assert.equal(askedBeforeNotice(site({ createdAt: OLD })), true);
  assert.equal(askedBeforeNotice(site()), false);
  assert.equal(askedBeforeNotice({ source: "rh_manual", createdAt: OLD }), false);
});

test("aniversário: conta os dias, vira o ano e trata 29/02", () => {
  assert.equal(daysToBirthday("12-28", TODAY), 0);
  assert.equal(daysToBirthday("01-02", TODAY), 5);
  assert.equal(daysToBirthday("12-27", TODAY), 364);
  assert.equal(daysToBirthday("", TODAY), null);
  assert.equal(daysToBirthday("02-29", "2027-02-28"), 0);
  assert.equal(daysToBirthday("02-29", "2028-02-28"), 1);
  assert.deepEqual(birthdayKeys("2027-02-28"), ["02-28", "02-29"]);
  assert.deepEqual(birthdayKeys("2028-02-28"), ["02-28"]);
  assert.deepEqual(birthdayKeys("2028-02-29"), ["02-29"]);
});

test("aniversariantes: hoje primeiro, até 30 dias, sem quem não tem data", () => {
  const list = [["Zeca", "12-28"], ["Bia", "01-27"], ["Caio", "01-28"], ["Duda", ""], ["Ana", "12-28"]].map(([name, birthday]) => ({ name, birthday }));
  assert.deepEqual(upcomingBirthdays(list, TODAY).map(c => [c.name, c.daysLeft]), [["Ana", 0], ["Zeca", 0], ["Bia", 30]]);
});

test("aviso da tela Hoje e mensagem pronta, sem prometer brinde", () => {
  assert.equal(birthdayNotice([]), null);
  assert.equal(birthdayNotice(["Ana Lima"]).title, "Hoje é aniversário de Ana Lima");
  assert.match(birthdayNotice(["D", "A", "C", "B"]).detail, /^A, B, C e mais 1\. /);
  assert.match(birthdayMessage("Ana Lima"), /^Oi, Ana! .*\n.*feliz aniversário/);
  assert.match(birthdayMessage(""), /^Oi! /);
  assert.doesNotMatch(birthdayMessage("Ana"), /brinde|desconto|grátis|cortesia/i);
});

test("depois da visita: só quem veio, de ontem a 7 dias, uma vez por cliente", () => {
  const now = Date.parse(TODAY + "T12:00:00-03:00");
  const visit = (id, phone, extra = {}) => ({ id, source: "rh_manual", name: id, phone, date: "2026-12-27", status: "confirmed", attendance: "came", createdAt: OLD, ...extra });
  const list = items => followUps(buildCustomers(items, [], TODAY), TODAY, now).map(i => [i.reservationId, i.asked]);
  assert.deepEqual([followUpDates(TODAY)[0], followUpDates(TODAY).at(-1), followUpDates(TODAY).length], ["2026-12-27", "2026-12-21", 7]);
  assert.deepEqual(list([
    visit("ok", "19911110001"), visit("ok-antes", "19911110001", { date: "2026-12-22" }),
    visit("hoje", "19911110002", { date: TODAY }), visit("antiga", "19911110003", { date: "2026-12-20" }),
    visit("faltou", "19911110004", { attendance: "no_show" }), visit("sem-marcar", "19911110005", { attendance: "" }),
    visit("cancelada", "19911110006", { status: "cancelled" }), visit("sem-fone", ""),
    visit("site-aviso-antigo", "19911110007", { source: "site" })
  ]), [["ok", false]]);
  // Pedido aberto agora continua na lista, para desfazer; pedido há menos de 90 dias não se repete.
  assert.deepEqual(list([visit("a", "19911110001", { feedbackAskedAt: new Date(now) }), visit("b", "19911110002")]), [["b", false], ["a", true]]);
  const old = days => visit("velha", "19911110001", { date: "2026-08-01", feedbackAskedAt: new Date(now - days * 86400000) });
  assert.deepEqual(list([visit("nova", "19911110001"), old(89)]), []);
  assert.deepEqual(list([visit("nova", "19911110001"), old(91)]), [["nova", false]]);
});

test("depois da visita: aviso e mensagem igual para todos, sem brinde nem nota", () => {
  assert.equal(followUpNotice([]), null);
  assert.equal(followUpNotice([{ asked: true }]), null);
  assert.match(followUpNotice([{ asked: false }]).title, /^1 cliente /);
  assert.match(followUpNotice([{ asked: false }, { asked: false }, { asked: true }]).title, /^2 clientes /);
  const text = followUpMessage("Ana Lima", "2026-12-26");
  assert.match(text, /^Oi, Ana! /);
  assert.match(text, /visita no sábado!/);
  assert.ok(text.endsWith(REVIEW_URL));
  assert.doesNotMatch(text, /brinde|desconto|grátis|cortesia|estrela|se gostou/i);
});

test("grupo da agenda: marcação e telefone por nome; entra no cadastro com telefone, se marcado ou se o telefone foi posto à mão", () => {
  const event = (description, guestInfo = {}, extra = {}) => ({ id: "g1", name: "RESERVAS", date: TODAY, status: "pending", description, guestInfo, ...extra });
  const text = "Total RH: 30 pessoas\nBombom - 10 pessoas\nPaula Lima +55 19 99999-1234 - 20 pessoas";
  assert.deepEqual(agendaGuests(event(text)).map(g => [g.guestKey, g.phone, g.people]), [["bombom#0", "", 10], ["paula lima#0", "19999991234", 20]]);
  assert.ok(agendaGuests(event(text)).every(g => canMarkAttendance(g, TODAY)));
  assert.ok(!canMarkAttendance(agendaGuests(event(text, {}, { date: "2026-12-29" }))[0], TODAY));
  assert.ok(!canMarkAttendance(agendaGuests(event(text, {}, { status: "cancelled" }))[0], TODAY));
  assert.deepEqual(agendaGuests({ source: "rh_manual", description: text }), []);
  const customers = info => buildCustomers([event(text, info)], [], TODAY).map(c => [c.name, c.key, c.visits, c.missed]);
  assert.deepEqual(customers({}), []);
  assert.deepEqual(customers({ "bombom#0": { attendance: "came" }, "paula lima#0": { attendance: "no_show" } }), [["Paula Lima", "19999991234", 0, 1]]);
  assert.deepEqual(customers({ "bombom#0": { attendance: "came", phone: "19988887777" } }), [["Bombom", "19988887777", 1, 0]]);
  assert.deepEqual(customers({ "bombom#0": { phone: "19988887777" } }), [["Bombom", "19988887777", 0, 0]]);
  // Linha mudou de lugar, de quantidade e ganhou telefone: continua a mesma pessoa. Nomes repetidos não se misturam.
  const moved = event("Paula Lima - 18 pessoas\nBOMBOM 19 98888-7777 - 12 pessoas\nBombom - 2 pessoas", { "bombom#0": { attendance: "came" } });
  assert.deepEqual(agendaGuests(moved).map(g => attendanceOf(g)), ["", "came", ""]);
});

test("grupo da agenda: excluído do cadastro só volta com reserva de outro dia; pede opinião uma vez", () => {
  const visit = (date, extra = {}) => ({ id: "g" + date, date, status: "pending", description: "Bombom - 10 pessoas", guestInfo: { "bombom#0": { attendance: "came", phone: "19988887777", ...extra } } });
  const removed = [{ id: "19988887777", removedAt: new Date("2026-12-27T15:00:00-03:00") }];
  assert.equal(buildCustomers([visit("2026-12-27")], removed, TODAY).length, 0);
  assert.equal(buildCustomers([visit(TODAY)], removed, TODAY).length, 1);
  const now = Date.parse(TODAY + "T12:00:00-03:00");
  const list = extra => followUps(buildCustomers([visit("2026-12-27", extra)], [], TODAY), TODAY, now).map(i => [i.reservationId, i.asked]);
  assert.deepEqual(list(), [["g2026-12-27|bombom#0", false]]);
  assert.deepEqual(list({ feedbackAskedAt: new Date(now) }), [["g2026-12-27|bombom#0", true]]);
});

test("pedido antigo do site conta quando a gestão já salvou o cadastro do cliente", () => {
  const old = site({ id: "r1", createdAt: OLD, date: "2026-12-27", attendance: "came" });
  const profile = { id: "19999991234", name: "Ana Lima" };
  const [ana] = buildCustomers([old], [profile], TODAY);
  assert.equal(ana.visits, 1);
  assert.deepEqual(followUps([ana], TODAY).map(item => item.name), ["Ana Lima"]);
  assert.equal(buildCustomers([old], [], TODAY).length, 0);
  assert.equal(buildCustomers([old], [{ id: "19999991234", removedAt: new Date("2026-12-26T00:00:00-03:00") }], TODAY).length, 0);
});
