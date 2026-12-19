import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BACKUP_COLLECTIONS, BACKUP_SKIPPED } from "./backup.mjs";

const rules = readFileSync(new URL("./firestore.rules", import.meta.url), "utf8");
// Coleções de primeiro nível citadas nas regras (ignora o curinga /{collectionId}/...).
const ruleCollections = [...new Set([...rules.matchAll(/match \/([A-Za-z_]+)\//g)].map(m => m[1]))]
  .filter(name => name !== "databases");

test("backup inclui todas as coleções da Academia", () => {
  for (const name of ["academy_courses", "academy_lessons", "academy_keys", "academy_progress", "academy_results"]) {
    assert.ok(BACKUP_COLLECTIONS.includes(name), name + " fora do backup");
  }
});

test("toda coleção das regras está no backup ou tem motivo escrito para ficar fora", () => {
  const missing = ruleCollections.filter(name => !BACKUP_COLLECTIONS.includes(name) && !(name in BACKUP_SKIPPED));
  assert.deepEqual(missing, []);
});

test("lista do backup sem repetidos e sem coleção ao mesmo tempo incluída e pulada", () => {
  assert.equal(new Set(BACKUP_COLLECTIONS).size, BACKUP_COLLECTIONS.length);
  assert.deepEqual(BACKUP_COLLECTIONS.filter(name => name in BACKUP_SKIPPED), []);
});

test("coleções do backup que o RH lê pelo curinga não estão bloqueadas nele", () => {
  const blocked = [...rules.matchAll(/collectionId != '([A-Za-z_]+)'/g)].map(m => m[1]);
  const explicit = new Set(ruleCollections);
  const unreachable = BACKUP_COLLECTIONS.filter(name => !explicit.has(name) && blocked.includes(name));
  assert.deepEqual(unreachable, []);
});
