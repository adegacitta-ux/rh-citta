import test from "node:test";
import assert from "node:assert/strict";
import { cleanShoppingName, shoppingKey, findOpenDuplicate, splitShopping, canRemove, shoppingText, SHOPPING_STATUS } from "./compras.mjs";

test("limpa o nome (espaços, limite de 80)", () => {
  assert.equal(cleanShoppingName("  2  kg   de limão "), "2 kg de limão");
  assert.equal(cleanShoppingName("x".repeat(100)).length, 80);
  assert.equal(cleanShoppingName(null), "");
});

test("acha repetido sem acento, maiúscula ou pontuação, só entre os em aberto", () => {
  assert.equal(shoppingKey("Limão!"), shoppingKey("limao"));
  const list = [{ id: "a", name: "Limão", status: "open" }, { id: "b", name: "Gelo", status: "provided" }, { id: "c", name: "Guardanapo", status: "aware" }];
  assert.equal(findOpenDuplicate(list, "LIMAO")?.id, "a");
  assert.equal(findOpenDuplicate(list, "guardanapo.")?.id, "c");
  assert.equal(findOpenDuplicate(list, "gelo"), null);
  assert.equal(findOpenDuplicate(list, "  "), null);
});

test("separa para comprar (antigo primeiro) e comprados (recente primeiro); removidos somem; sem repetir", () => {
  const d = (h) => new Date(Date.UTC(2026, 11, 12, h));
  const list = [
    { id: "1", name: "A", status: "open", createdAt: d(3) },
    { id: "2", name: "B", status: "aware", createdAt: d(1) },
    { id: "3", name: "C", status: "provided", createdAt: d(0), statusAt: d(5) },
    { id: "4", name: "D", status: "provided", createdAt: d(0), statusAt: { seconds: Date.UTC(2026, 11, 12, 6) / 1000 } },
    { id: "5", name: "E", status: "cancelled", createdAt: d(2) },
    { id: "1", name: "A", status: "open", createdAt: d(3) },
  ];
  const { toBuy, bought } = splitShopping(list);
  assert.deepEqual(toBuy.map((m) => m.id), ["2", "1"]);
  assert.deepEqual(bought.map((m) => m.id), ["4", "3"]);
});

test("quem pode tirar da lista", () => {
  const mine = { employeeId: "e1", status: "open" };
  assert.equal(canRemove(mine, { employeeId: "e1" }), true);
  assert.equal(canRemove(mine, { employeeId: "e2" }), false);
  assert.equal(canRemove({ ...mine, status: "aware" }, { employeeId: "e1" }), false);
  assert.equal(canRemove({ ...mine, status: "aware" }, { isAdmin: true }), true);
  assert.equal(canRemove({ ...mine, status: "provided" }, { isAdmin: true }), false);
});

test("texto para copiar", () => {
  assert.equal(shoppingText([]), "");
  assert.equal(shoppingText([{ name: " Gelo " }, { name: "Limão" }]), "🛒 Lista de compras Città\n• Gelo\n• Limão");
  assert.equal(SHOPPING_STATUS.provided, "Comprado");
});

test("registro incluído pela Gestão usa a mesma estrutura da lista compartilhada", async () => {
  const { buildAdminShoppingItem } = await import("./compras.mjs");
  assert.deepEqual(buildAdminShoppingItem({ name: "  2 kg   de limão ", workDay: "2026-12-16", uid: "admin-1" }), { employeeId: null, employeeName: "Gestão", name: "2 kg de limão", workDay: "2026-12-16", turnSource: "gestao", status: "open", createdBy: "admin-1" });
});
