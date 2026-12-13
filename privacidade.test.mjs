import test from "node:test";
import assert from "node:assert/strict";
import { PRIVACY_VERSION, consentDocId, consentCacheKey, consentsByUid, employeeConsent, PRIVACY_SUMMARY } from "./privacidade.mjs";

test("versão é uma data AAAA-MM-DD (regra do Firestore exige esse formato)", () => {
  assert.match(PRIVACY_VERSION, /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/);
});

test("id do aceite = uid_versão", () => {
  assert.equal(consentDocId("abc", "2026-12-13"), "abc_2026-12-13");
  assert.equal(consentDocId("abc"), "abc_" + PRIVACY_VERSION);
});

test("chave local muda com a versão", () => {
  assert.notEqual(consentCacheKey("u", "2026-12-13"), consentCacheKey("u", "2027-01-01"));
});

test("consentsByUid guarda o aceite mais recente por conta", () => {
  const d1 = new Date("2026-12-13T10:00:00Z"), d2 = new Date("2026-12-14T10:00:00Z");
  const map = consentsByUid([
    { uid: "a", version: "v1", acceptedAt: { toDate: () => d1 } },
    { uid: "a", version: "v2", acceptedAt: d2 },
    { uid: "b", version: "v1", acceptedAt: null },
    { version: "x" },
  ]);
  assert.equal(map.size, 2);
  assert.equal(map.get("a").at.getTime(), d2.getTime());
  assert.equal(map.get("b").at, null);
});

test("employeeConsent acha pelo linkedUid, uid ou id do cadastro", () => {
  const map = new Map([["g1", { at: null }], ["self", { at: null }]]);
  assert.ok(employeeConsent({ id: "emp", linkedUid: "g1" }, map));
  assert.ok(employeeConsent({ id: "self", uid: "self" }, map));
  assert.equal(employeeConsent({ id: "outro" }, map), null);
});

test("resumo cita a localização do ponto", () => {
  assert.ok(PRIVACY_SUMMARY.some((i) => /localização/.test(i.text)));
});
