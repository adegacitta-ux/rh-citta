// E-mail à gestão quando chega um pedido de reserva pelo site (testado em reserva-email.test.mjs).
// Reserva do aviso no celular (novaReservaNoCelular). Destinatários e senha de app ficam só no
// Secret Manager: nunca neste repositório, que é público.
export const EMAIL_DESLIGADO = "desligado";
const RH_URL = "https://rh.cittaboteco.com.br/";
const MAX_IDADE_MS = 60 * 60 * 1000;

// "a@x.com, b@y.com" -> ["a@x.com", "b@y.com"]. Vazio quando desligado ou inválido.
export function destinatarios(value) {
  return [...new Set(String(value || "").split(/[,;\s]+/).map((e) => e.trim().toLowerCase()))]
    .filter((e) => /^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/.test(e)).slice(0, 5);
}
// O Google mostra a senha de app em grupos de 4 letras; os espaços não fazem parte dela.
export function senhaDeApp(value) {
  const s = String(value || "").replace(/\s+/g, "");
  return s === EMAIL_DESLIGADO ? "" : s;
}

const linha = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// Só nome, pessoas, data e horário: telefone e observações ficam no RH.
export function reservaEmail(reservation) {
  if (!reservation || reservation.source !== "site" || reservation.status !== "pending") return null;
  const name = linha(reservation.name, 60) || "Cliente";
  const n = Number(reservation.people) || 0;
  const people = n + (n === 1 ? " pessoa" : " pessoas");
  const p = String(reservation.date || "").split("-");
  const date = p.length === 3 ? p[2] + "/" + p[1] + "/" + p[0] : "data a confirmar";
  const time = linha(reservation.time, 5);
  return {
    subject: "Nova reserva: " + name + ", " + people + ", " + date,
    text: [
      "Chegou um pedido de reserva pelo site.", "",
      "Nome: " + name, "Pessoas: " + n, "Data: " + date + (time ? " às " + time : ""), "",
      "Abra o RH para ver o WhatsApp e confirmar com o cliente:", RH_URL, "",
      "O pedido só vale depois da confirmação da equipe.",
    ].join("\n"),
  };
}

// Devolve o que aconteceu. Lança só em falha passageira, para o Firebase tentar de novo;
// senha recusada (EAUTH) ou pedido com mais de 1 h não adianta repetir.
export async function enviarReservaEmail({ reservation, from, to, password, createdAt, now, criarTransporte }) {
  const mail = reservaEmail(reservation);
  if (!mail) return { status: "ignorada" };
  const list = destinatarios(to), pass = senhaDeApp(password);
  if (!list.length || !pass) return { status: "desligado" };
  if (Number.isFinite(createdAt) && now - createdAt > MAX_IDADE_MS) return { status: "vencida" };
  try {
    const transporte = await criarTransporte({
      host: "smtp.gmail.com", port: 465, secure: true, auth: { user: from, pass },
      connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
    });
    await transporte.sendMail({ from: { name: "RH Città", address: from }, to: list, ...mail });
    return { status: "enviado", count: list.length };
  } catch (error) {
    if (error?.code === "EAUTH") return { status: "senha-recusada" };
    throw error;
  }
}
