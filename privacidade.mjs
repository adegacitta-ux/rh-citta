// Aviso de privacidade (LGPD) e de cookies/armazenamento local.
//
// Cada pessoa que entra no app (menos o RH) confirma uma vez que leu a política. A confirmação
// fica em privacy_consents/{uid da conta Google}_{versão}: um registro por versão, que não pode
// ser editado nem apagado pelo colaborador (prova de quem aceitou, quando e qual texto).
// Quando o texto da política mudar de forma importante, troque PRIVACY_VERSION: todos
// confirmam de novo no próximo acesso.

export const PRIVACY_VERSION = "2026-12-13";
export const PRIVACY_POLICY_URL = "./privacidade.html";
export const COOKIE_NOTICE_KEY = "rhCittaCookieNoticeOk";

export function consentDocId(uid, version = PRIVACY_VERSION) {
  return String(uid || "") + "_" + String(version);
}

// Lembra no aparelho que a pessoa já aceitou (evita uma leitura no Firestore a cada abertura).
export function consentCacheKey(uid, version = PRIVACY_VERSION) {
  return "rhCittaPrivacyOk:" + String(uid || "") + ":" + String(version);
}

// Resumo mostrado na tela de aceite (a política completa fica em privacidade.html).
export const PRIVACY_SUMMARY = [
  { icon: "👤", title: "Cadastro", text: "nome, celular, e-mail da conta Google, data de nascimento e chave PIX." },
  { icon: "📍", title: "Ponto", text: "horário de entrada e saída e a localização do celular só no momento de marcar, para conferir que você está no Città." },
  { icon: "💰", title: "Pagamentos", text: "horas, valores, taxa de serviço, gorjetas e descontos, para calcular e pagar." },
  { icon: "📅", title: "Equipe", text: "escalas, checklist, pontos de XP e sugestões que você enviar." },
];

// Mapa uid da conta Google -> data do aceite (Date ou null), a partir dos documentos de privacy_consents.
export function consentsByUid(docs = []) {
  const map = new Map();
  for (const d of docs) {
    if (!d || !d.uid) continue;
    const at = d.acceptedAt && typeof d.acceptedAt.toDate === "function" ? d.acceptedAt.toDate() : (d.acceptedAt instanceof Date ? d.acceptedAt : null);
    const prev = map.get(d.uid);
    if (!prev || (at && (!prev.at || at > prev.at))) map.set(d.uid, { at, version: d.version || "" });
  }
  return map;
}

// Aceite de um cadastro da Equipe: a conta vinculada (linkedUid) ou, no cadastro feito pelo app,
// o próprio id do documento (que é o uid).
export function employeeConsent(employee = {}, map = new Map()) {
  return map.get(employee.linkedUid) || map.get(employee.uid) || map.get(employee.id) || null;
}
