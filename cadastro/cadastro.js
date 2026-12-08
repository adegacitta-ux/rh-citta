import { db } from "../firebase.js";
import { collection, doc, setDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const form=document.getElementById("publicCandidateForm");
const button=document.getElementById("submitPublicCandidate");
const message=document.getElementById("publicFormMessage");

form.addEventListener("submit",async event=>{
  event.preventDefault();
  if(document.getElementById("website").value.trim())return;
  const candidate={
    name:document.getElementById("candidateName").value.trim(),
    phone:document.getElementById("candidatePhone").value.trim(),
    email:document.getElementById("candidateEmail").value.trim().toLowerCase(),
    role:document.getElementById("candidateRole").value.trim(),
    experience:document.getElementById("candidateExperience").value.trim(),
    availability:document.getElementById("candidateAvailability").value.trim(),
    contactDate:(()=>{const now=new Date();return `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}-${String(now.getDate()).padStart(2,"0")}`})(),
    stage:"new",
    notes:"",
    source:"public_link",
    privacyAccepted:document.getElementById("privacyAccepted").checked
  };
  if(candidate.name.length<2||candidate.phone.length<8||!candidate.role||!candidate.privacyAccepted||(candidate.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidate.email))){
    message.className="public-message error";
    message.textContent="Confira os campos obrigatórios e autorize o uso dos dados para recrutamento.";
    return;
  }
  button.disabled=true;
  button.textContent="Enviando...";
  message.textContent="";
  try{
    const ref=doc(collection(db,"recruitment_candidates"));
    await setDoc(ref,{...candidate,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
    form.reset();
    form.hidden=true;
    message.className="public-message success";
    message.textContent="Cadastro enviado com sucesso! Obrigado pelo interesse em fazer parte da equipe Città.";
    form.parentElement.appendChild(message);
  }catch(error){
    console.error("Erro ao enviar cadastro público:",error);
    message.className="public-message error";
    message.textContent="Não foi possível enviar seu cadastro agora. Tente novamente em alguns minutos.";
    button.disabled=false;
    button.textContent="Enviar meu cadastro";
  }
});