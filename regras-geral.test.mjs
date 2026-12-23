import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// A regra geral do fim do firestore.rules libera tudo ao RH, menos as coleções da lista de exceções.
// Uma coleção que proíbe gravar ("if false") na regra própria e não está na lista fica aberta por engano
// (foi o que aconteceu com `admins` até 22/12/2026).
const rules = readFileSync(new URL("./firestore.rules", import.meta.url), "utf8");
const blocked = new Set([...rules.matchAll(/collectionId != '([A-Za-z_]+)'/g)].map(m => m[1]));

// app_settings fica na regra geral porque tem documentos sem regra própria (checklist, agenda_freelancers).
const KNOWN = new Set(["app_settings"]);

test("coleção que proíbe gravar na regra própria está fora da regra geral", () => {
  const open = new Set();
  for (const [, name, body] of rules.matchAll(/^    match \/([A-Za-z_]+)\/[^\n]*\{\n([\s\S]*?)^    \}/gm)) {
    const denies = [...body.matchAll(/allow ([a-z, ]+): if false;/g)]
      .some(m => /create|update|delete|write/.test(m[1]));
    if (denies && !blocked.has(name) && !KNOWN.has(name)) open.add(name);
  }
  assert.deepEqual([...open], []);
});

test("administradores estão fora da regra geral", () => assert.ok(blocked.has("admins")));
