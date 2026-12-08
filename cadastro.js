import { db } from "../firebase.js";
import {
  collection,
  doc,
  serverTimestamp,
  setDoc
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const form = document.getElementById("publicCandidateForm");
const button = document.getElementById("submitPublicCandidate");
const message = document.getElementById("publicFormMessage");

function todayInBrazil() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function showMessage(text, type) {
  message.textContent = text;
  message.className = `public-message ${type}`;
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (!form.reportValidity()) return;

  // Campo-isca: bots que o preencherem não conseguem enviar.
  if (document.getElementById("website").value.trim()) {
    showMessage("Não foi possível enviar o cadastro. Tente novamente.", "error");
    return;
  }

  const name = document.getElementById("candidateName").value.trim();
  const phone = document.getElementById("candidatePhone").value.trim();
  const email = document.getElementById("candidateEmail").value.trim().toLowerCase();
  const roles = [...form.querySelectorAll('input[name="candidateRole"]:checked')].map(input => input.value);\n  const role = roles.join(", ");
  const experience = document.getElementById("candidateExperience").value.trim();
  const availability = document.getElementById("candidateAvailability").value.trim();
  const referralName = document.getElementById("candidateReferralName").value.trim();
  const privacyAccepted = document.getElementById("privacyAccepted").checked;

  if (name.length < 2 || phone.length < 8 || roles.length === 0 || !privacyAccepted) {
    showMessage("Confira os campos obrigatórios e autorize o uso dos dados para recrutamento.", "error");
    return;
  }

  const candidate = {
    name,
    phone,
    role,
    experience,
    availability,
    referralName,
    contactDate: todayInBrazil(),
    stage: "new",
    notes: "",
    source: "public_link",
    privacyAccepted: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };
  if (email) candidate.email = email;

  button.disabled = true;
  button.textContent = "Enviando...";
  showMessage("", "");

  try {
    const candidateRef = doc(collection(db, "recruitment_candidates"));
    await setDoc(candidateRef, candidate);
    form.reset();
    showMessage("Cadastro enviado com sucesso! Obrigado pelo interesse em fazer parte da equipe do Città. Se surgir uma oportunidade compatível, entraremos em contato.", "success");
    button.textContent = "Cadastro enviado";
  } catch (error) {
    console.error("RH Città - erro ao enviar cadastro público:", error);
    showMessage("Não foi possível enviar seu cadastro agora. Verifique sua conexão e tente novamente. Se o problema continuar, entre em contato diretamente com o Città.", "error");
    button.disabled = false;
    button.textContent = "Enviar meu cadastro";
  }
});
