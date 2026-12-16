// Lista de compras da equipe (lógica pura, testada em compras.test.mjs).
// Usa a mesma coleção dos "itens faltantes" da cozinha (missing_items): uma lista só.
// Não é controle de estoque: só o que alguém pediu para comprar e se o RH já comprou.

export const SHOPPING_STATUS = { open: "Novo", aware: "RH viu", provided: "Comprado", cancelled: "Removido" };
export const SHOPPING_OPEN = ["open", "aware"];
export const SHOPPING_SOURCE = "compras";
export const SHOPPING_BOUGHT_DAYS = 14;

export function cleanShoppingName(value) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, 80);
}
// Chave para achar repetidos: sem acento, minúsculas, sem pontuação.
export function shoppingKey(value) {
  return cleanShoppingName(value).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9 ]/g, "").replace(/\s+/g, " ").trim();
}
export function findOpenDuplicate(list, name) {
  const key = shoppingKey(name);
  if (!key) return null;
  return (list || []).find((m) => SHOPPING_OPEN.includes(m.status) && shoppingKey(m.name) === key) || null;
}
function ms(ts) {
  if (!ts) return 0;
  if (typeof ts.toMillis === "function") return ts.toMillis();
  if (ts instanceof Date) return ts.getTime();
  if (typeof ts.seconds === "number") return ts.seconds * 1000;
  return 0;
}
// Para comprar (mais antigo primeiro) e comprados (mais recente primeiro). Removidos somem.
export function splitShopping(list) {
  const seen = new Set();
  const all = (list || []).filter((m) => m && m.id && !seen.has(m.id) && seen.add(m.id));
  const toBuy = all.filter((m) => SHOPPING_OPEN.includes(m.status)).sort((a, b) => ms(a.createdAt) - ms(b.createdAt));
  const bought = all.filter((m) => m.status === "provided").sort((a, b) => ms(b.statusAt || b.createdAt) - ms(a.statusAt || a.createdAt));
  return { toBuy, bought };
}
// Quem pode tirar um item da lista: o RH, ou quem pediu enquanto ainda está "Novo".
export function canRemove(item, { employeeId, isAdmin = false } = {}) {
  if (!item || !SHOPPING_OPEN.includes(item.status)) return false;
  return isAdmin || (item.status === "open" && !!employeeId && item.employeeId === employeeId);
}
// Texto para copiar e levar ao mercado (WhatsApp/notas).
export function shoppingText(toBuy, title = "Lista de compras Città") {
  if (!toBuy?.length) return "";
  return "🛒 " + title + "\n" + toBuy.map((m) => "• " + cleanShoppingName(m.name)).join("\n");
}

// Registro criado diretamente pela Gestão, mantendo a mesma coleção missing_items.
export function buildAdminShoppingItem({ name, workDay, uid }) {
  return { employeeId: null, employeeName: "Gestão", name: cleanShoppingName(name), workDay, turnSource: "gestao", status: "open", createdBy: String(uid || "") };
}
