import test from "node:test";
import assert from "node:assert/strict";
import { lastSyncMillis, lastSyncText, syncMillis, syncProblemText, syncAnswered } from "./agenda-sync.mjs";

const at = iso => ({ toMillis: () => Date.parse(iso) });

test("mostra data e hora de São Paulo, também na virada do dia", () => {
  assert.equal(lastSyncText(Date.parse("2026-12-22T15:25:00Z")), "Última sincronização: 22/12/2026 às 12:25");
  assert.equal(lastSyncText(Date.parse("2026-12-23T01:05:00Z")), "Última sincronização: 22/12/2026 às 22:05");
});
test("sem registro, avisa em vez de inventar data", () => {
  assert.equal(lastSyncText(lastSyncMillis(null, [])), "Nenhuma sincronização registrada ainda.");
  assert.equal(syncMillis("não é data"), null);
});
test("o registro vale mais que os dias; sem ele, usa o dia mais recente", () => {
  const days = [{ updatedAt: at("2026-12-20T10:00:00Z") }, { updatedAt: at("2026-12-21T10:00:00Z") }, {}];
  assert.equal(lastSyncMillis(null, days), Date.parse("2026-12-21T10:00:00Z"));
  assert.equal(lastSyncMillis({ lastSyncAt: at("2026-12-22T10:00:00Z") }, days), Date.parse("2026-12-22T10:00:00Z"));
});

test("pedido só termina com resposta posterior a ele, boa ou ruim", () => {
  const asked = Date.parse("2026-12-22T15:00:00Z");
  assert.equal(syncAnswered({ lastSyncAt: at("2026-12-22T14:59:00Z") }, asked), false);
  assert.equal(syncAnswered({ lastSyncAt: at("2026-12-22T15:00:05Z") }, asked), true);
  assert.equal(syncAnswered({ lastErrorAt: at("2026-12-22T15:00:05Z") }, asked), true);
  assert.equal(syncProblemText({}), "");
  assert.match(syncProblemText({ lastError: "sem_acesso" }), /compartilhamento/);
});
