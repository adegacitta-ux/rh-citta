import { auth, db, iosAppRedirectLogin } from "./firebase.js";
import { playPlim, soundOn, setSoundOn, unlockSound } from "./som.mjs?v=20261214-som1";
import { pushState, disablePush } from "./push.js?v=20261214-sair2";
import { FEEDBACK_SLOW_MS, feedbackDraftKey, cleanFeedbackDraft, feedbackSentText, feedbackErrorText } from "./feedback.mjs?v=20261213-fale1";
import { renderReservationsPage } from "./reservations.js?v=20261217-retry2";
import { buildDailyServiceShares, buildPayDays, buildGoalBonus, buildPayPeople, addDaysToDateKey, isBonusMonthClosed, closedBonusMonths, eligibleForBonusMonth, goalsEligibleDateKey, parseMoneyInput } from "./payroll.mjs?v=20261214-dinheiro1";
import { holidaysForYear, makeSpecialDayResolver, normalizeHolidaySettings, specialDayLabel } from "./holidays.mjs?v=20261211-feriado1";
import { clockExitReminderAt, validateClockExit, workDayKeyAt } from "./clock.mjs?v=20261210-noite1";
import { buildShiftWhatsAppMessage, shiftWhatsAppLink, buildDayGroupWhatsAppMessage, groupWhatsAppLink, buildMultiShiftWhatsAppMessage, buildMonthScheduleWhatsAppMessage, buildMonthGroupWhatsAppMessage, buildPaymentWhatsAppMessage } from "./whatsapp.mjs?v=20261214-voutodos1";
import { newPaymentNotices, rememberSeen, parseSeen, paymentNoticeLine, payNoticeStorageKey } from "./pay-notice.mjs?v=20261213-pago1";
import { WEEKDAY_SHORT, weekdayOf, monthOptions, monthDays, datesForWeekdays, fullWeekdays, planMonthShifts, shortDate, splitShiftsByDay, noticeMonths, monthNoticePeople, shiftResponseView, buildShiftCalendar, addMonths, pendingShiftPrompt, absenceNoticeKind, absenceNoticeView } from "./escala-mes.mjs?v=20261214-ausencia2";
import { buildDashboard } from "./dashboard.mjs?v=20261214-painelgorjeta1";
import { weatherUrl, buildForecast, readWeatherCache, writeWeatherCache, saoPauloIso, rainLabel, weatherIcon, WEATHER_CACHE_KEY } from "./weather.mjs?v=20261214-tempo1";
import { buildPayHistory, historyRange, paidAtMillis, saoPauloParts, adjustmentView } from "./pay-history.mjs?v=20261214-filtro1";
import { GAMIFICATION_ROLES, ALL_ROLES, TIP_CATEGORIES, STARTER_TIPS, roleLabel, categoryLabel, normalizeRoles, rolesFromCandidate, cleanTip, tipsForRoles, pickTip, goalMessage, bonusStage, BONUS_STEPS, previousMonthKey, celebrationKey, shouldCelebrate, counterValueAt, MILESTONES, milestoneState, newMilestones, milestonesKey, missionHeadline, coinsFor, giftScale, nextMilestoneMessage, TEAM_MESSAGE_SUGGESTIONS, cleanTeamMessage, dailyGoalContributions, buildConquestCalendar, buildAlbum, albumKey, newMedals, buildParticipation } from "./gamification.mjs?v=20261211-conq3";
import { mountEmployeeShopping, refreshEmployeeShopping, renderShoppingAdmin, countShoppingOpen } from "./compras.js?v=20261216-gestaoadd1";
import { mountEmployeeChecklist, refreshEmployeeChecklist, refreshEmployeeDevelopment, renderChecklistAdmin, awardPunctualityXp, awardWorkedHoursXp } from "./checklist.js?v=20261217-retirarxp2";
import { mountAcademy, refreshAcademy, renderAcademyPage, loadWelcomeDone, markWelcomeDone, loadWelcomeText } from "./academia.js?v=20261215-reais1";
import { WELCOME, welcomeHtml, welcomeBannerHtml, welcomeDoneHtml, showWelcomeBanner, WELCOME_DISMISS_KEY } from "./boas-vindas.mjs?v=20261214-bvedit1";
import { PRIVACY_VERSION, PRIVACY_POLICY_URL, PRIVACY_SUMMARY, COOKIE_NOTICE_KEY, consentDocId, consentCacheKey, consentsByUid, employeeConsent } from "./privacidade.mjs?v=20261213-lgpd1";
import { PAYOUT_PERCENT_OPTIONS, normalizePayoutPercent, servicePayoutAmount, serviceNightCollected, serviceNightPercent, buildRecipientChoices, buildHourlyServiceShares, serviceNightMethod, formatShareHours } from "./taxa.mjs?v=20261213-horas1";

// Google Calendar — agenda exclusiva do RH Città
const GOOGLE_CALENDAR_CLIENT_ID = "530429354017-osvrb5jbl0dv69bmvus4q6eheeodj9c9.apps.googleusercontent.com";
const GOOGLE_CALENDAR_ID = "ac50356cd90665aa4e6c514e28e22dc641a7909d268acaa10eeee732febcd7c0@group.calendar.google.com";
const GOOGLE_CALENDAR_SCOPE = "https://www.googleapis.com/auth/calendar.events";
const GOOGLE_CALENDAR_CONSENT_KEY = "rhCittaGoogleCalendarConsent";
let googleCalendarToken = null;
let googleTokenClient = null;
import {
  GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult, onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  collection, doc, getDoc, getDocs, getDocFromServer, getDocsFromServer, setDoc, updateDoc, deleteDoc, deleteField, arrayUnion, writeBatch, serverTimestamp, Timestamp, query, where, orderBy, limit, runTransaction, onSnapshot
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const viewNames={dashboard:"Hoje",painel:"Dashboard",employees:"Equipe",goals:"Metas coletivas",availability:"Escala",checklists:"Checklists",academia:"Academia",compras:"Lista de compras",reservations:"Reservas",recruitment:"Banco de talentos",feedback:"Sugestões e reclamações",timeclock:"Ponto",payments:"Pagamentos"};
const shell=document.querySelector(".app-shell");
let currentAdmin=false;
let agendaShiftUnsubscribe=null;
let calendarSyncRunning=false;
let calendarSyncQueued=false;
let timeClockAdminUnsubscribe=null;
let timeClockAdminKnownIds=null;
let timeClockAdminRows=[];
let payScreenRows=[];
let payScreenEmployees=[];
let serviceDayWorkers=[],serviceRecipients=[],serviceAddedRecipients=[],serviceDefaultPercent=null,serviceDefaultMethod="equal",serviceMethod="equal",serviceMethodTouched=false,serviceDayMinutes=new Map(),serviceNightExisting=null,serviceNightLocked=false,serviceOpenShifts=[],pendingExitFixId=null;
let employeeClockReminderTimer=null;
let employeeReservationsUnsubscribe=null;

function escapeHtml(value=""){
  return String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
}
function todayKey(){const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date());const values=Object.fromEntries(parts.map(part=>[part.type,part.value]));return values.year+"-"+values.month+"-"+values.day;}
// Leituras por período (cota grátis do Firestore): limites de um dia em São Paulo.
function saoPauloDayStart(dayKey){return new Date(dayKey+"T00:00:00-03:00");}
function addDaysKey(dayKey,days){const [y,m,d]=dayKey.split("-").map(Number);return new Date(Date.UTC(y,m-1,d+days)).toISOString().slice(0,10);}
// Marcações cuja entrada cai entre os dias "from" e "to" (inclusive).
function clockEntriesRangeQuery(fromDay,toDay){
 return query(collection(db,"time_entries"),where("entryAt",">=",Timestamp.fromDate(saoPauloDayStart(fromDay))),where("entryAt","<",Timestamp.fromDate(saoPauloDayStart(addDaysKey(toDay,1)))));
}
function setToday(){
  const el=document.getElementById("todayLabel");
  if(el)el.textContent=new Intl.DateTimeFormat("pt-BR",{weekday:"short",day:"2-digit",month:"short"}).format(new Date());
}
function renderLogin(message="Entre com sua conta Google para continuar."){
  shell.innerHTML=`
    <main class="auth-screen"><section class="auth-card">
      <div class="auth-brand"><span class="brand-mark">C</span><div><strong>CITTÀ</strong><small>GESTÃO DE PESSOAS</small></div></div>
      <div class="eyebrow">ACESSO SEGURO</div><h1>RH Città</h1>
      <p class="muted" id="authMessage">${escapeHtml(message)}</p>
      ${iosAppRedirectLogin?"":iosInstalledApp()?`<div class="auth-ios-note" id="iosLoginNote"><b>No iPhone, entre pelo Safari.</b><span>Pelo ícone da tela inicial o login do Google fica com a tela preta. Toque abaixo para abrir no Safari e entre por lá.</span><a class="btn btn-dark auth-submit" href="${escapeHtml(safariAppLink())}">Abrir no Safari</a><small>Se não abrir: abra o Safari e digite <b>${escapeHtml(location.host+location.pathname)}</b></small></div>`:""}
      ${iosAppRedirectLogin||!iosInstalledApp()?`<button class="btn btn-dark auth-submit" type="button" id="googleBtn">Continuar com Google</button>`:`<button class="text-button" type="button" id="googleBtn">Tentar entrar aqui mesmo</button>`}
      ${iosAppRedirectLogin?`<p class="auth-foot auth-ios-alt">Não deu certo? <a href="${escapeHtml(safariAppLink())}">Abrir no Safari</a></p>`:""}
      <p class="auth-foot">Primeiro acesso? Faça login com sua conta Google e complete seu cadastro. A liberação depende da aprovação administrativa.</p>
      <p class="auth-foot auth-privacy-link"><a href="${PRIVACY_POLICY_URL}" target="_blank" rel="noopener">Política de privacidade</a></p>
    </section></main>${cookieNoticeHtml()}`;
  document.getElementById("googleBtn").addEventListener("click",googleSignIn);
  bindCookieNotice();
}
// Aviso de cookies na tela de login: o app só usa armazenamento necessário (login e preferências).
function cookieNoticeSeen(){try{return localStorage.getItem(COOKIE_NOTICE_KEY)==="1";}catch(e){return false;}}
function markCookieNoticeSeen(){try{localStorage.setItem(COOKIE_NOTICE_KEY,"1");}catch(e){}}
function cookieNoticeHtml(){
  if(cookieNoticeSeen())return "";
  return `<div class="cookie-bar" id="cookieBar" role="region" aria-label="Aviso de cookies"><p>🍪 Usamos só o armazenamento necessário para o login e para lembrar suas escolhas. Nada de cookies de propaganda ou rastreamento. <a href="${PRIVACY_POLICY_URL}" target="_blank" rel="noopener">Saiba mais</a></p><button class="btn btn-dark" type="button" id="cookieOk">Entendi</button></div>`;
}
function bindCookieNotice(){
  document.getElementById("cookieOk")?.addEventListener("click",()=>{markCookieNoticeSeen();document.getElementById("cookieBar")?.remove();});
}
// Aceite da política de privacidade (LGPD): uma vez por conta e por versão do texto.
// Se as regras novas ainda não foram publicadas (permission-denied), o app segue funcionando sem pedir.
async function privacyAccepted(user){
  const cacheKey=consentCacheKey(user.uid);
  try{if(localStorage.getItem(cacheKey))return true;}catch(e){}
  try{
    const snap=await getDoc(doc(db,"privacy_consents",consentDocId(user.uid)));
    if(snap.exists()){try{localStorage.setItem(cacheKey,"1");}catch(e){}return true;}
    return false;
  }catch(error){
    if(error&&error.code==="permission-denied"){console.warn("RH Città - aceite de privacidade indisponível (publique as regras do Firestore).");return true;}
    throw error;
  }
}
function renderPrivacyConsent(user){
  shell.innerHTML=`
    <main class="auth-screen"><section class="auth-card privacy-card">
      <div class="auth-brand"><span class="brand-mark">C</span><div><strong>CITTÀ</strong><small>GESTÃO DE PESSOAS</small></div></div>
      <div class="eyebrow">PRIVACIDADE • LGPD</div><h1>Seus dados no Città</h1>
      <p class="muted">Antes de continuar, veja o que o app guarda e por quê. Só você e o RH do Città veem seus dados.</p>
      <ul class="privacy-list">${PRIVACY_SUMMARY.map(i=>`<li><span aria-hidden="true">${i.icon}</span><div><b>${escapeHtml(i.title)}</b> ${escapeHtml(i.text)}</div></li>`).join("")}</ul>
      <details class="privacy-more"><summary>ⓘ Cookies e seus direitos</summary><p>Não usamos cookies de propaganda nem de rastreamento, só o necessário para o login e para lembrar suas escolhas. Você pode pedir acesso, correção ou exclusão dos seus dados a qualquer momento.</p></details>
      <a class="privacy-policy-link" href="${PRIVACY_POLICY_URL}" target="_blank" rel="noopener">Ler a política de privacidade completa ›</a>
      <label class="privacy-check"><input type="checkbox" id="privacyCheck"><span>Li e estou de acordo com a política de privacidade.</span></label>
      <p class="form-error" id="privacyError" role="alert"></p>
      <button class="btn btn-dark auth-submit" id="privacyAccept" type="button" disabled>Aceitar e continuar</button>
      <button class="text-button" id="logoutBtn" type="button">Sair da conta</button>
    </section></main>`;
  const check=document.getElementById("privacyCheck"),button=document.getElementById("privacyAccept"),errorEl=document.getElementById("privacyError");
  check.addEventListener("change",()=>{button.disabled=!check.checked;});
  document.getElementById("logoutBtn").addEventListener("click",()=>signOut(auth));
  button.addEventListener("click",async()=>{
    if(!check.checked)return;
    button.disabled=true;button.textContent="Salvando...";errorEl.textContent="";
    try{
      await setDoc(doc(db,"privacy_consents",consentDocId(user.uid)),{uid:user.uid,email:user.email||"",version:PRIVACY_VERSION,accepted:true,acceptedAt:serverTimestamp()});
      try{localStorage.setItem(consentCacheKey(user.uid),"1");}catch(e){}
      markCookieNoticeSeen();
      await checkAccess(user);
    }catch(error){
      console.error("RH Città - erro ao salvar aceite de privacidade:",error);
      errorEl.textContent="Não foi possível salvar. Verifique a internet e tente novamente.";
      button.disabled=false;button.textContent="Aceitar e continuar";
    }
  });
}
// iPhone/iPad com o app aberto pelo ícone da tela inicial (modo "standalone"): a janela do login
// do Google (signInWithPopup) abre preta e não volta. Ali o login é feito pelo Safari.
function iosInstalledApp(){
  const ua=navigator.userAgent||"";
  const ios=/iphone|ipad|ipod/i.test(ua)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
  let standalone=window.navigator.standalone===true;
  try{standalone=standalone||window.matchMedia("(display-mode: standalone)").matches;}catch(e){}
  return ios&&standalone;
}
// x-safari-https:// abre o link no Safari (iOS 17 ou mais novo).
function safariAppLink(){return "x-safari-https://"+location.host+location.pathname;}
async function googleSignIn(event){
  const button=event.currentTarget;
  button.disabled=true;
  const message=document.getElementById("authMessage");
  message.textContent="Abrindo o login do Google...";
  try{
    // iPhone com app instalado: login na mesma tela (redirecionamento); a página volta sozinha para o app.
    if(iosAppRedirectLogin){await signInWithRedirect(auth,new GoogleAuthProvider());return;}
    await signInWithPopup(auth,new GoogleAuthProvider());
  }
  catch(error){
    console.error("RH Città - erro no login Google:",error);
    message.textContent=authError(error);
    button.disabled=false;
  }
}
function authError(error){
  const map={
    "auth/popup-closed-by-user":"A janela de login foi fechada antes de concluir. Tente novamente.",
    "auth/cancelled-popup-request":"Já existe uma janela de login aberta. Conclua ou feche e tente de novo.",
    "auth/popup-blocked":"O navegador bloqueou a janela de login. Permita pop-ups para este site e tente novamente.",
    "auth/unauthorized-domain":"Este domínio não está autorizado no Firebase Authentication. Adicione adegacitta-ux.github.io em Domínios autorizados.",
    "auth/operation-not-allowed":"O provedor Google não está ativado no Firebase Authentication.",
    "auth/network-request-failed":"Falha de rede. Verifique a conexão e tente novamente.",
    "auth/too-many-requests":"Muitas tentativas. Aguarde um pouco antes de tentar de novo."
  };
  return map[error.code]||("Falha no login: "+(error.code||"erro desconhecido")+".");
}
function renderRegistration(user){
  shell.innerHTML=`
    <main class="auth-screen"><section class="auth-card">
      <div class="auth-brand"><span class="brand-mark">C</span><div><strong>CITTÀ</strong><small>GESTÃO DE PESSOAS</small></div></div>
      <div class="eyebrow">PRIMEIRO ACESSO</div><h1>Seu cadastro</h1>
      <p class="muted">Complete seus dados para solicitar acesso à equipe do Città. Seus dados serão enviados para aprovação do responsável.</p>
      <form id="employeeForm" class="employee-form">
        <label for="fullName">Nome completo</label><input id="fullName" name="fullName" maxlength="100" required autocomplete="name" value="${escapeHtml(user.displayName||"")}">
        <label for="phone">Celular / WhatsApp</label><input id="phone" name="phone" type="tel" maxlength="20" required placeholder="(19) 99999-9999" autocomplete="tel">
        <label for="birthDate">Data de nascimento</label><input id="birthDate" name="birthDate" type="date" required>
        <label for="pixKey">Chave PIX <span class="optional-label">(opcional)</span></label><input id="pixKey" name="pixKey" maxlength="120" placeholder="CPF, celular, e-mail ou chave aleatória">
        <p class="form-error" id="formError" role="alert"></p>
        <button class="btn btn-dark auth-submit" id="submitRegistration" type="submit">Enviar cadastro para aprovação</button>
      </form>
      <p class="auth-foot">Conta Google: ${escapeHtml(user.email||"")}. Após enviar, aguarde a aprovação administrativa. Não será possível acessar os módulos antes da liberação.</p>
      <button class="text-button" id="logoutBtn">Sair da conta</button>
    </section></main>`;
  document.getElementById("logoutBtn").addEventListener("click",()=>signOut(auth));
  document.getElementById("employeeForm").addEventListener("submit",async event=>{
    event.preventDefault();
    const form=event.currentTarget,button=document.getElementById("submitRegistration"),errorEl=document.getElementById("formError");
    const fullName=form.fullName.value.trim(),phone=form.phone.value.trim(),birthDate=form.birthDate.value,pixKey=form.pixKey.value.trim();
    if(!fullName||!phone||!birthDate){errorEl.textContent="Preencha nome, celular e data de nascimento.";return;}
    if(new Date(birthDate+"T00:00:00")>new Date()){errorEl.textContent="A data de nascimento não pode ser futura.";return;}
    button.disabled=true;button.textContent="Enviando cadastro...";
    try{
      await setDoc(doc(db,"employees",user.uid),{
        uid:user.uid,fullName,phone,birthDate,pixKey,
        email:user.email||"",status:"pending",
        createdAt:serverTimestamp(),updatedAt:serverTimestamp()
      });
      await checkAccess(user);
    }catch(error){
      console.error("RH Città - erro ao enviar cadastro:",error);
      errorEl.textContent=error.code==="permission-denied"
        ?"O Firebase ainda não está aceitando cadastros. Confira se as novas regras do Firestore foram publicadas."
        :"Não foi possível enviar. Verifique a conexão e tente novamente.";
      button.disabled=false;button.textContent="Enviar cadastro para aprovação";
    }
  });
}
function renderInactiveEmployee(user,profile){
 shell.innerHTML=`
  <main class="auth-screen"><section class="auth-card">
   <div class="auth-brand"><span class="brand-mark">C</span><div><strong>CITTÀ</strong><small>GESTÃO DE PESSOAS</small></div></div>
   <div class="eyebrow">ACESSO ENCERRADO</div><h1>Cadastro inativo</h1>
   <p class="muted">O cadastro de ${escapeHtml(profile.fullName||user.displayName||"colaborador")} está inativo no RH Città. O acesso aos módulos da equipe está bloqueado.</p>
   <div class="status-panel"><span class="status-dot"></span><div><b>Cadastro inativo</b><small>Se você acredita que isso é um engano, fale com a administração do Città.</small></div></div>
   <button class="btn btn-dark auth-submit" id="logoutBtn">Sair da conta</button>
  </section></main>`;
 document.getElementById("logoutBtn").addEventListener("click",()=>signOut(auth));
}
function renderPending(user,profile){
  shell.innerHTML=`
    <main class="auth-screen"><section class="auth-card">
      <div class="auth-brand"><span class="brand-mark">C</span><div><strong>CITTÀ</strong><small>GESTÃO DE PESSOAS</small></div></div>
      <div class="eyebrow">CADASTRO EM ANÁLISE</div><h1>Obrigado, ${escapeHtml(profile.fullName||user.displayName||"")}</h1>
      <p class="muted">Seu cadastro foi recebido e está aguardando aprovação do responsável pelo RH Città. Você poderá acessar os recursos da equipe após a liberação.</p>
      <div class="status-panel"><span class="status-dot"></span><div><b>Aguardando aprovação</b><small>Não é necessário enviar o cadastro novamente.</small></div></div>
      <p class="auth-foot">Conta: ${escapeHtml(user.email||"")}</p>
      <button class="btn btn-dark auth-submit" id="refreshBtn">Verificar situação</button><button class="text-button" id="logoutBtn">Sair da conta</button>
    </section></main>`;
  document.getElementById("refreshBtn").addEventListener("click",()=>checkAccess(user));
  document.getElementById("logoutBtn").addEventListener("click",()=>signOut(auth));
}
const EMPLOYEE_TAB_KEY="rhCittaEmployeeTab";
const EMPLOYEE_TABS=[
 {id:"ponto",label:"Ponto",icon:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'},
 {id:"checklist",label:"Checklist",afterSixMonths:true,icon:'<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.5 12.2l2.4 2.4 4.6-5"/>'},
 {id:"ganhos",label:"Ganhos",icon:'<rect x="3" y="6" width="18" height="13" rx="3"/><path d="M3 10h18M16 15h2"/>'},
 {id:"agenda",label:"Agenda",icon:'<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/>'},
 {id:"boasvindas",label:"Boas-vindas",more:true,icon:'<path d="M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-5h-6v5H5a1 1 0 0 1-1-1z"/>'},
 {id:"compras",label:"Lista de compras",more:true,icon:'<path d="M3 4h2.2l2.2 11h10.4l2-8H6.3"/><circle cx="9.5" cy="19" r="1.4"/><circle cx="16.5" cy="19" r="1.4"/>'},
 {id:"desenvolvimento",label:"Meu Desenvolvimento",more:true,afterSixMonths:true,icon:'<path d="M4 19h16"/><path d="M7 15l3-4 3 2 4-6"/><path d="M15 7h2v2"/>'},
 {id:"academia",label:"Academia Città",more:true,icon:'<path d="M3 9l9-4 9 4-9 4z"/><path d="M7 11v4c0 1.5 2.5 3 5 3s5-1.5 5-3v-4"/>'},
 {id:"meta",label:"Meta",more:true,afterSixMonths:true,icon:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>'},
 {id:"mensagem",label:"Mensagem",more:true,afterSixMonths:true,icon:'<path d="M20 15a3 3 0 0 1-3 3H9l-5 3V7a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3z"/>'}
];
let employeeNowTimer=null;
// Quem ainda não tem 6 meses (nem liberação manual) vê só Ponto, Ganhos e Agenda (Ronan, 11/12).
let employeeTabsOpen=EMPLOYEE_TABS;
function employeeTabIcon(paths){return '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths+'</svg>';}
function employeeHelp(title,lines){
 return '<details class="emp-help"><summary>ⓘ '+escapeHtml(title)+'</summary>'+lines.map(l=>'<p>'+escapeHtml(l)+'</p>').join("")+'</details>';
}
const NO_WATERMARK_TABS=["academia","boasvindas"];
function showEmployeeTab(id){
 if(!employeeTabsOpen.some(t=>t.id===id))id="ponto";
 document.querySelectorAll("[data-emp-view]").forEach(v=>{v.hidden=v.dataset.empView!==id;});
 const inMore=employeeTabsOpen.find(t=>t.id===id)?.more===true;
 document.querySelectorAll("[data-emp-tab]").forEach(b=>{const on=b.dataset.empTab===id;b.classList.toggle("is-active",on);b.setAttribute("aria-selected",on?"true":"false");});
 document.querySelector("[data-emp-more]")?.classList.toggle("is-active",inMore);
 // Sem marca d'água nas telas de leitura (Academia e Boas-vindas): atrapalhava ler a aula (Ronan, 15/12).
 document.querySelector(".emp-watermark")?.toggleAttribute("hidden",NO_WATERMARK_TABS.includes(id));
 closeEmployeeMore();
 try{sessionStorage.setItem(EMPLOYEE_TAB_KEY,id);}catch(e){}
 if(id==="checklist")refreshEmployeeChecklist();
 if(id==="desenvolvimento")refreshEmployeeDevelopment();
 if(id==="compras")refreshEmployeeShopping();
 if(id==="academia")refreshAcademy();
 window.scrollTo?.(0,0);
}
// Abas principais embaixo; as demais ficam no botão "Mais" (cabe em 360 px).
function closeEmployeeMore(){const sheet=document.getElementById("employeeMoreSheet");if(sheet)sheet.hidden=true;document.querySelector("[data-emp-more]")?.setAttribute("aria-expanded","false");}
function toggleEmployeeMore(){const sheet=document.getElementById("employeeMoreSheet");if(!sheet)return;sheet.hidden=!sheet.hidden;document.querySelector("[data-emp-more]")?.setAttribute("aria-expanded",sheet.hidden?"false":"true");}
function tickEmployeeNow(){
 const el=document.getElementById("employeeNow");
 if(!el){if(employeeNowTimer){clearInterval(employeeNowTimer);employeeNowTimer=null;}return;}
 const now=new Date();
 el.querySelector("strong").textContent=new Intl.DateTimeFormat("pt-BR",{hour:"2-digit",minute:"2-digit"}).format(now);
 const label=new Intl.DateTimeFormat("pt-BR",{weekday:"long",day:"2-digit",month:"long"}).format(now);
 el.querySelector("small").textContent=label.charAt(0).toUpperCase()+label.slice(1);
}
// Fale com o RH: só diz "entregue" quando o Firestore confirma; o texto fica guardado no
// celular até lá (fechar o app ou ficar sem sinal não perde mais a mensagem).
function bindEmployeeFeedback(user){
 const form=document.getElementById("employeeFeedbackForm");if(!form)return;
 const button=form.querySelector('button[type="submit"]'),status=document.getElementById("employeeFeedbackError"),subjectEl=document.getElementById("employeeFeedbackSubject"),messageEl=document.getElementById("employeeFeedbackMessage"),key=feedbackDraftKey(user?.uid);
 const read=()=>({type:form.querySelector('input[name="employeeFeedbackType"]:checked')?.value||"suggestion",subject:subjectEl.value,message:messageEl.value});
 const show=(text,ok)=>{status.textContent=text;status.classList.toggle("is-success",!!ok);};
 const saveDraft=()=>{try{const d=cleanFeedbackDraft(read());if(d)localStorage.setItem(key,JSON.stringify(d));else localStorage.removeItem(key);}catch(e){}};
 try{const d=cleanFeedbackDraft(localStorage.getItem(key));if(d){subjectEl.value=d.subject;messageEl.value=d.message;const r=form.querySelector(`input[name="employeeFeedbackType"][value="${d.type}"]`);if(r)r.checked=true;show("Você tem uma mensagem que ainda não foi entregue ao RH. Confira e toque em Enviar.",false);}}catch(e){}
 form.addEventListener("input",()=>{saveDraft();if(status.classList.contains("is-success"))show("",false);});
 form.addEventListener("change",saveDraft);
 form.addEventListener("submit",async event=>{
  event.preventDefault();if(button.disabled)return;
  const {type,subject,message}=read();
  if(message.trim().length<5){show("Escreva uma mensagem com pelo menos 5 caracteres.",false);return;}
  saveDraft();button.disabled=true;const label=button.textContent;button.textContent="Enviando…";show("",false);
  const slow=setTimeout(()=>show("Ainda enviando… a internet está lenta. Não feche o app até aparecer ✓ entregue.",false),FEEDBACK_SLOW_MS);
  try{
   await setDoc(doc(collection(db,"employee_feedback")),{type,subject:subject.trim(),message:message.trim(),status:"open",createdAt:serverTimestamp()});
   try{localStorage.removeItem(key);}catch(e){}
   form.reset();show(feedbackSentText(),true);
  }catch(e){console.error(e);show(feedbackErrorText(e),false);}
  finally{clearTimeout(slow);button.disabled=false;button.textContent=label;}
 });
}
// Boas-vindas (PR 103): só texto; "Marcar ponto" abre a aba Ponto que já existe. Concluir as
// boas-vindas libera a Academia (Ronan, 14/12). Aviso no Ponto até concluir ou fechar no ✕.
// Nada aqui bloqueia o ponto.
function bindEmployeeWelcome(employeeId){
 const view=document.querySelector('[data-emp-view="boasvindas"]');
 const banner=document.getElementById("employeeWelcomeBanner");
 let doneState="loading";
 const paint=state=>{doneState=state;const box=document.getElementById("employeeWelcomeDone");if(box&&state!=="loading")box.innerHTML=welcomeDoneHtml(state);};
 const paintBanner=done=>{if(!banner)return;let dismissed=false;try{dismissed=!!localStorage.getItem(WELCOME_DISMISS_KEY);}catch(e){}banner.innerHTML=showWelcomeBanner({done,dismissed})?welcomeBannerHtml():"";};
 view?.addEventListener("click",async e=>{
  if(e.target.closest("[data-welcome-ponto]")){showEmployeeTab("ponto");return;}
  if(e.target.closest("[data-welcome-academia]")){showEmployeeTab("academia");return;}
  if(e.target.closest("[data-welcome-finish]")){
   paint("saving");
   try{await markWelcomeDone(employeeId);paint("done");paintBanner(true);}catch(err){console.error(err);paint("error");}
  }
 });
 banner?.addEventListener("click",e=>{
  if(e.target.closest("[data-welcome-close]")){try{localStorage.setItem(WELCOME_DISMISS_KEY,String(Date.now()));}catch(err){}banner.innerHTML="";return;}
  if(e.target.closest("[data-welcome-open]"))showEmployeeTab("boasvindas");
 });
 // Texto editado pelo RH (Academia › Boas-vindas); sem ele fica o texto padrão já na tela.
 loadWelcomeText().then(w=>{if(view&&w!==WELCOME){view.innerHTML=welcomeHtml(w);paint(doneState);}});
 loadWelcomeDone(employeeId).then(done=>{paint(done?"done":"todo");paintBanner(done);}).catch(err=>{console.warn("RH Città - boas-vindas:",err?.code||err);paint("todo");});
}
// Sair: pergunta antes (evita sair sem querer) e só encerra a sessão neste aparelho.
// Nada do histórico é apagado (ponto, ganhos, XP, Academia ficam no Firestore).
// Os avisos deste celular são desligados para não chegarem depois de sair.
async function confirmLogout(employeeId=null){
  if(!confirm("Sair da conta?\n\nSeu histórico continua salvo. Para voltar, é só entrar de novo.")) return;
  if(employeeId){try{if(pushState(employeeId)==="ligado") await disablePush(employeeId);}catch(e){console.warn("avisos",e);if(!confirm("Sem conexão: não deu para desligar os avisos deste celular, eles podem continuar chegando.\n\nSair mesmo assim?")) return;}}
  await signOut(auth);
}
function bindEmployeeDailyReservations(){
 const button=document.getElementById("employeeReservationsToggle"),content=document.getElementById("employeeReservationsContent");
 if(!button||!content)return;
 button.addEventListener("click",()=>{
  const opening=content.hidden;content.hidden=!opening;button.setAttribute("aria-expanded",opening?"true":"false");
  if(!opening){if(employeeReservationsUnsubscribe){employeeReservationsUnsubscribe();employeeReservationsUnsubscribe=null;}return;}
  if(employeeReservationsUnsubscribe){employeeReservationsUnsubscribe();employeeReservationsUnsubscribe=null;}
  content.innerHTML='<p class="muted">Carregando reservas de hoje…</p>';
  employeeReservationsUnsubscribe=onSnapshot(doc(db,"staff_reservations",todayKey()),snap=>{
   const items=snap.exists()&&Array.isArray(snap.data().items)?snap.data().items:[];
   content.innerHTML=items.length?'<div class="employee-reservations-list">'+items.map(item=>{
    const people=Number(item.people),hasPeople=Number.isFinite(people)&&people>0;
    const table=String(item.tableNumber||"").trim();
    return '<article class="employee-reservation-row"><div><b>'+escapeHtml(item.name||"Reserva")+'</b><small>'+(hasPeople?people+(people===1?" pessoa":" pessoas"):"Quantidade não informada")+'</small></div><strong>'+(table?"Mesa "+escapeHtml(table):"Mesa a definir")+'</strong></article>';
   }).join("")+'</div>':'<p class="muted employee-reservations-empty">Nenhuma reserva cadastrada para hoje.</p>';
  },error=>{console.error("RH Città — reservas da equipe:",error);content.innerHTML='<p class="form-error">Não foi possível carregar as reservas agora.</p>';});
 });
}

function renderEmployeeHome(user,profile,employeeId=user.uid){
  const goalsOpen=employeeGoalsEligible(profile);
  employeeTabsOpen=EMPLOYEE_TABS.filter(t=>goalsOpen||!t.afterSixMonths);
  const name=String(profile.fullName||user.displayName||"").trim();
  const firstName=name.split(/\s+/)[0]||"equipe";
  const initials=(name.split(/\s+/).filter(Boolean).slice(0,2).map(p=>p[0]).join("")||"C").toUpperCase();
  shell.innerHTML=`
    <main class="emp-app">
      <div class="emp-watermark" aria-hidden="true">${Array.from({length:60},()=>`<span>${escapeHtml(name||firstName)} · ${escapeHtml(clockShortDateLabel(new Date()))}</span>`).join("")}</div>
      <header class="emp-top">
        <details class="emp-account">
          <summary><span class="emp-avatar" aria-hidden="true">${escapeHtml(initials)}</span><span class="emp-hello"><small>CITTÀ</small><b>Olá, ${escapeHtml(firstName)}</b></span></summary>
          <div class="emp-account-body">
            <div class="status-panel approved"><span class="status-dot"></span><div><b>Cadastro aprovado</b><small>Você já faz parte da equipe cadastrada do Città.</small></div></div>
            <p class="muted">Bem-vindo(a), ${escapeHtml(name)}. Seu cadastro está ativo. Consulte suas escalas, registre seu ponto e acompanhe as informações liberadas pelo RH neste painel.</p>
            ${user.email?`<p class="muted">Conta: ${escapeHtml(user.email)}</p>`:""}
            <a class="emp-privacy-link" href="${PRIVACY_POLICY_URL}" target="_blank" rel="noopener">Política de privacidade</a>
          </div>
        </details>
        <button class="emp-logout" id="logoutBtn" type="button" aria-label="Sair da conta">Sair</button>
      </header>

      <section class="emp-view" data-emp-view="ponto" id="employeeClockPanel">
        <div class="shift-prompt-slot" data-shift-prompt="ponto" hidden></div>
        <div id="employeeWelcomeBanner"></div>
        <div class="emp-card employee-reservations-card"><button class="employee-reservations-toggle" id="employeeReservationsToggle" type="button" aria-expanded="false"><span>📅 Reservas do dia</span><span aria-hidden="true">⌄</span></button><div id="employeeReservationsContent" class="employee-reservations-content" hidden><p class="muted">Carregando reservas…</p></div></div>
        <div class="emp-now" id="employeeNow"><strong>--:--</strong><small></small></div>
        <div id="employeeClockStatus"><p class="muted">Consultando seu ponto…</p></div>
        <p class="clock-exit-reminder" id="employeeClockReminder" role="alert" hidden></p>
        <div class="emp-clock-actions" id="employeeClockActions"></div>
        <p class="clock-feedback" id="employeeClockError" role="alert" hidden></p>
        <p class="emp-hint">📍 Só registra no Città (até 100 m)</p>
        <div class="emp-card employee-clock-history"><h3>Últimos registros</h3><div id="employeeClockHistory"><p class="muted">Carregando…</p></div></div>
        ${employeeHelp("Como funciona o ponto",["Registre entrada e saída no Città. O horário e a localização GPS são registrados automaticamente.","A marcação só é liberada dentro de 100 m do Città, com precisão do GPS de até 50 m.","Se passar de 02h30 com a saída em aberto, aparece um aviso. Se esqueceu de marcar o horário real, avise o RH para corrigir."])}
      </section>

      <section class="emp-view" data-emp-view="checklist" hidden>
        <h2 class="emp-title">Meu Checklist</h2>
        <div id="employeeChecklist"><p class="muted">Carregando…</p></div>
      </section>

      <section class="emp-view" data-emp-view="desenvolvimento" hidden>
        <h2 class="emp-title">Meu Desenvolvimento</h2>
        <div id="employeeDevelopment"><p class="muted">Carregando…</p></div>
      </section>

      <section class="emp-view" data-emp-view="academia" hidden>
        <h2 class="emp-title">Academia Città</h2>
        <div id="employeeAcademy"><p class="muted">Carregando…</p></div>
      </section>

      <section class="emp-view" data-emp-view="ganhos" hidden>
        <h2 class="emp-title">Meus ganhos</h2>
        <div id="employeeEarnings"><p class="muted">Calculando…</p></div>
        ${employeeHelp("Como é calculado",["Valor do dia = horas do ponto × seu valor da hora + sua parte da taxa de serviço da noite (dividida igualmente entre quem trabalhou).","Gorjeta lançada pelo RH soma no dia. Desconto (mercadoria ou porção que você pegou) diminui o valor do dia.","Mostra os últimos 2 meses. Dias já pagos ficam com o valor que foi pago.","Se algum dia estiver errado (saída esquecida, horário a mais ou a menos), avise o RH."])}
      </section>

      <section class="emp-view" data-emp-view="agenda" id="employeeAgendaPanel" hidden>
        <h2 class="emp-title">Agenda</h2>
        <div class="emp-card employee-agenda-unified">
          <h3>Calendário da equipe</h3>
          <div id="myCalendar"></div>
          <div class="employee-agenda-section"><h3>Detalhes das escalas</h3><div id="myShifts"><p class="muted">Carregando…</p></div></div>
          <div class="employee-agenda-section">
            <h3>Não posso trabalhar</h3>
            <p class="muted">Toque em uma data futura no calendário acima para avisar o RH.</p>
            <form id="unavailableForm" class="emp-form" hidden>
              <input id="unavailableDate" type="hidden" required>
              <input id="unavailableReason" maxlength="120" placeholder="Motivo (opcional)" aria-label="Motivo (opcional)">
              <button class="btn btn-dark emp-btn" id="unavailableSubmit" type="submit" disabled>Selecione uma data</button>
              <p class="form-error" id="unavailableError" role="alert"></p>
            </form>
            <div id="myUnavailable"><p class="muted">Carregando…</p></div>
          </div>
        </div>
        ${employeeHelp("Como funciona a agenda",["Tudo fica em um único calendário: verde para escala confirmada, amarelo aguardando resposta, vermelho para Não vou e marcador de indisponibilidade quando você avisou que não pode trabalhar.","Toque em uma data futura para selecionar o dia e avisar o RH se não puder trabalhar. As escalas e suas respostas aparecem logo abaixo do calendário.","Quando houver dias sem resposta, aparece no topo o botão Vou em todos. Você também pode responder Vou ou Não vou nos detalhes de cada escala.","Se mudar de ideia sobre uma indisponibilidade, toque em Já posso trabalhar na lista abaixo."])}
      </section>

      <section class="emp-view" data-emp-view="meta" hidden>
        <h2 class="emp-title">Meta do mês</h2>
        <div class="emp-card gm-recado" id="employeeTeamMessage" hidden></div>
        <div class="gm-switch" role="tablist" aria-label="Tipo de meta">
          <button type="button" role="tab" data-meta-switch="coletiva">🏆 Meta coletiva</button>
          <button type="button" role="tab" data-meta-switch="individual">🙋 Meta individual</button>
        </div>
        <div class="gm-pane" data-meta-pane="coletiva">
          <div class="emp-card gm-goal gm-reward employee-goal-panel" id="employeeGoalSummary"><p class="muted">Carregando…</p></div>
          <div class="emp-card gm-calendar" id="employeeCalendar" hidden></div>
          <div class="emp-card gm-album" id="employeeAlbum" hidden></div>
        </div>
        <div class="gm-pane" data-meta-pane="individual" hidden>
          <div class="emp-card gm-mine" id="employeeParticipation" hidden></div>
          <div class="emp-card gm-bonus" id="employeeBonusCard" hidden></div>
          <div class="emp-card gm-tip" id="employeeTip" hidden></div>
        </div>
        ${employeeHelp("Como funciona a meta",["A meta coletiva do mês mostra quanto a equipe já alcançou. Cada atendimento e cada cuidado contam.","O acompanhamento fica disponível após 6 meses da sua data de admissão, ou antes, se o RH liberar.","Quando a meta é batida, quem trabalhou no mês entra no bônus: um valor fixo mais um adicional por hora trabalhada. O RH confere os cálculos no fechamento do mês antes de aprovar o pagamento.","A dica do dia muda todo dia e combina com a sua função. As dicas não mudam valores, horas nem o bônus."])}
      </section>

      <section class="emp-view" data-emp-view="boasvindas" hidden>${welcomeHtml()}</section>

      <section class="emp-view" data-emp-view="compras" hidden>
        <h2 class="emp-title">Lista de compras</h2>
        <div id="employeeShopping"><p class="muted">Carregando…</p></div>
        ${employeeHelp("Como funciona a lista",["Anote aqui o que está faltando no Città: bebida, comida, limpeza, descartável. Escreva a quantidade junto, se souber (ex.: 2 kg de limão).","Toda a equipe vê a mesma lista, então confira antes para não pedir a mesma coisa duas vezes.","O RH vê na hora e marca Comprado quando comprar. Enquanto o pedido estiver como Novo, você pode tirar o que anotou errado no ✕."])}
      </section>

      <section class="emp-view" data-emp-view="mensagem" hidden>
        <h2 class="emp-title">Fale com o RH</h2>
        <form id="employeeFeedbackForm" class="emp-card emp-form">
          <div class="emp-chips" role="radiogroup" aria-label="Tipo">
            <label><input type="radio" name="employeeFeedbackType" value="suggestion" checked><span>💡 Sugestão</span></label>
            <label><input type="radio" name="employeeFeedbackType" value="complaint"><span>⚠️ Reclamação</span></label>
            <label><input type="radio" name="employeeFeedbackType" value="praise"><span>👏 Elogio</span></label>
          </div>
          <input id="employeeFeedbackSubject" maxlength="100" required placeholder="Assunto" aria-label="Assunto">
          <textarea id="employeeFeedbackMessage" rows="5" maxlength="2000" required placeholder="Escreva aqui…" aria-label="Mensagem"></textarea>
          <p class="form-error" id="employeeFeedbackError" role="status" aria-live="polite"></p>
          <button class="btn btn-dark emp-btn" type="submit">Enviar</button>
          <small class="emp-hint">🔒 Anônimo. Seu nome não é gravado. Só a administração lê. Espere aparecer ✓ entregue antes de fechar o app.</small>
        </form>
        ${employeeHelp("Sobre o envio anônimo",["Seu nome, e-mail e identificação de colaborador não são gravados junto à mensagem.","Somente a administração do Città pode ler as manifestações."])}
      </section>

      <div class="emp-more-sheet" id="employeeMoreSheet" hidden role="menu" aria-label="Mais opções">
        ${employeeTabsOpen.filter(t=>t.more).map(t=>`<button type="button" role="menuitem" data-emp-tab="${t.id}">${employeeTabIcon(t.icon)}<span>${t.label}</span></button>`).join("")}
        <button type="button" role="menuitemcheckbox" class="emp-sound-toggle" data-sound-toggle aria-checked="${soundOn()?"true":"false"}">${employeeTabIcon('<path d="M4 9v6h4l5 4V5L8 9z"/><path class="snd-on" d="M16.5 8.5a5 5 0 0 1 0 7"/><path class="snd-off" d="M17 9l5 6M22 9l-5 6"/>')}<span>${soundOn()?"Som ligado":"Som desligado"}</span></button>
      </div>
      <nav class="emp-tabbar" role="tablist" aria-label="Menu">
        ${employeeTabsOpen.filter(t=>!t.more).map(t=>`<button type="button" role="tab" data-emp-tab="${t.id}">${employeeTabIcon(t.icon)}<span>${t.label}</span>${t.id==="agenda"?'<i class="emp-badge" id="employeeAgendaBadge" hidden></i>':t.id==="checklist"?'<i class="emp-badge" id="employeeChecklistBadge" hidden></i>':""}</button>`).join("")}
        ${employeeTabsOpen.some(t=>t.more)?`<button type="button" data-emp-more aria-haspopup="menu" aria-expanded="false" aria-controls="employeeMoreSheet">${employeeTabIcon('<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>')}<span>Mais</span></button>`:""}
      </nav>
    </main>`;
  document.getElementById("logoutBtn").addEventListener("click",()=>{if(employeeReservationsUnsubscribe){employeeReservationsUnsubscribe();employeeReservationsUnsubscribe=null;}confirmLogout(employeeId);});
  bindEmployeeDailyReservations();
  // Telas bloqueadas nem ficam na página (nada é carregado para elas).
  EMPLOYEE_TABS.filter(t=>!employeeTabsOpen.includes(t)).forEach(t=>document.querySelector(`[data-emp-view="${t.id}"]`)?.remove());
  document.querySelector(".emp-tabbar").addEventListener("click",event=>{if(event.target.closest("[data-emp-more]")){toggleEmployeeMore();return;}const b=event.target.closest("[data-emp-tab]");if(b)showEmployeeTab(b.dataset.empTab);});
  document.getElementById("employeeMoreSheet").addEventListener("click",event=>{
    const snd=event.target.closest("[data-sound-toggle]");
    if(snd){const on=!soundOn();setSoundOn(on);snd.setAttribute("aria-checked",on?"true":"false");snd.querySelector("span").textContent=on?"Som ligado":"Som desligado";if(on){unlockSound();playPlim("ponto");}return;}
    const b=event.target.closest("[data-emp-tab]");if(b)showEmployeeTab(b.dataset.empTab);});
  document.getElementById("employeeChecklist")?.addEventListener("click",event=>{if(event.target.closest("[data-go-dev]"))showEmployeeTab("desenvolvimento");});
  bindEmployeeWelcome(employeeId);
  document.querySelector(".emp-app").addEventListener("click",event=>{if(!event.target.closest("#employeeMoreSheet,[data-emp-more]"))closeEmployeeMore();});
  let savedTab="ponto";try{savedTab=sessionStorage.getItem(EMPLOYEE_TAB_KEY)||"ponto";}catch(e){}
  showEmployeeTab(savedTab);
  if(employeeNowTimer)clearInterval(employeeNowTimer);
  tickEmployeeNow();employeeNowTimer=setInterval(tickEmployeeNow,15000);
  bindEmployeeFeedback(user);
  employeeEntriesCache=null;
  loadInitialClock(employeeId);
  loadEmployeeEarnings(profile,employeeId);
  if(goalsOpen){
    loadEmployeeGoalSummary(user,profile,employeeId);
    loadEmployeeTip(profile,employeeId);
    loadEmployeeTeamMessage();
    loadEmployeeParticipation(employeeId);
    bindMetaSwitch();
  }
  loadEmployeeAgenda(user,employeeId);
  if(goalsOpen)mountEmployeeChecklist({employeeId,profile});
  mountAcademy({employeeId,openWelcome:()=>showEmployeeTab("boasvindas")});
  mountEmployeeShopping({employeeId,profile});
  document.getElementById("unavailableForm").addEventListener("submit",event=>submitUnavailable(event,user,employeeId));
  document.getElementById("myUnavailable").addEventListener("click",event=>{
    const button=event.target.closest("[data-remove-my-availability]");
    if(button)removeAvailability(button.dataset.removeMyAvailability,{...user,employeeId});
  });
  bindShiftCalendar();
  document.querySelectorAll("[data-shift-prompt]").forEach(slot=>slot.addEventListener("click",event=>{
    if(event.target.closest("[data-confirm-all-shifts]"))confirmAllShifts(user,employeeId);
    else if(event.target.closest("[data-go-agenda]")){showEmployeeTab("agenda");document.getElementById("myShifts")?.scrollIntoView({block:"start"});}
  }));
  document.getElementById("myShifts").addEventListener("click",event=>{
    const button=event.target.closest("[data-respond-shift]");
    if(button)respondToShift(button.dataset.respondShift,button.dataset.response,user,employeeId);
  });
}
// --- Colaborador: "Quanto tenho a receber" (mesmo cálculo da tela Pagar, só com os próprios dados) ---
const EMPLOYEE_EARNINGS_DAYS=62;
let employeeEntriesCache=null;
function fetchEmployeeRecentEntries(employeeId){
 if(employeeEntriesCache&&employeeEntriesCache.employeeId===employeeId)return employeeEntriesCache.promise;
 const from=addDaysKey(todayKey(),-EMPLOYEE_EARNINGS_DAYS);
 const base=collection(db,"time_entries");
 const promise=(async()=>{
  let snap;
  try{snap=await getDocs(query(base,where("employeeId","==",employeeId),where("entryAt",">=",Timestamp.fromDate(saoPauloDayStart(from)))));}
  catch(error){
   if(error?.code!=="failed-precondition")throw error;
   snap=await getDocs(query(base,where("employeeId","==",employeeId)));
  }
  return snap.docs.map(d=>d.data()).filter(e=>e.entryAt&&clockEntryDayKey(e.entryAt)>=from);
 })();
 employeeEntriesCache={employeeId,promise};
 promise.catch(()=>{if(employeeEntriesCache?.promise===promise)employeeEntriesCache=null;});
 return promise;
}
function employeeMonthMinutes(entries,month=currentMonthKey()){
 return entries.filter(e=>e.exitAt&&clockEntryDayKey(e.entryAt).startsWith(month)).reduce((sum,e)=>sum+(clockDurationMinutes(e.entryAt,e.exitAt)||0),0);
}
// Valores em R$ do colaborador ficam ocultos (R$ ••••) até ele tocar para ver,
// e voltam a se esconder sozinhos depois de 30 s. Evita print com valores à mostra.
// Feriados (lista de Limeira/SP + ajustes do RH em app_settings/holidays), lidos uma vez por sessão.
// Se a leitura falhar, vale a lista padrão (domingos e feriados fixos continuam certos).
let holidaySettingsPromise=null;
function loadHolidaySettings(force=false){
 if(force||!holidaySettingsPromise){
  const promise=getDoc(doc(db,"app_settings","holidays")).then(snap=>normalizeHolidaySettings(snap.exists()?snap.data():null)).catch(error=>{console.warn("RH Città - feriados: usando a lista padrão.",error);if(holidaySettingsPromise===promise)holidaySettingsPromise=null;return normalizeHolidaySettings(null);});
  holidaySettingsPromise=promise;
 }
 return holidaySettingsPromise;
}
async function specialDayResolver(){return makeSpecialDayResolver(await loadHolidaySettings());}
function specialRateTag(day){return day.dayType&&day.specialRate?" ("+specialDayLabel(day.dayType)+")":"";}
function empMoney(value){return `<span class="emp-money" data-emp-money>${money(value)}</span>`;}
let empMoneyTimer=null;
function setEmployeeMoneyVisible(visible){
 const wrap=document.getElementById("employeeEarnings");if(!wrap)return;
 wrap.classList.toggle("money-hidden",!visible);
 const btn=document.getElementById("toggleEmpMoney");if(btn){btn.textContent=visible?"🙈 Esconder valores":"👁 Mostrar valores";btn.setAttribute("aria-pressed",String(visible));}
 clearTimeout(empMoneyTimer);if(visible)empMoneyTimer=setTimeout(()=>setEmployeeMoneyVisible(false),30000);
}
function bindEmployeeMoneyToggle(){
 const wrap=document.getElementById("employeeEarnings");if(!wrap||wrap.dataset.moneyBound)return;wrap.dataset.moneyBound="1";
 wrap.addEventListener("click",event=>{if(event.target.closest("#toggleEmpMoney")||(event.target.closest("[data-emp-money]")&&wrap.classList.contains("money-hidden"))){event.preventDefault();setEmployeeMoneyVisible(wrap.classList.contains("money-hidden"));}});
}
function employeeEarningsDayRow(day){
 const shown=day.paid&&day.paidSnapshot?day.paidSnapshot:day;
 const parts=[];
 if(shown.minutes>0)parts.push(clockFormatMinutes(shown.minutes)+(shown.hourlyRate?" × "+empMoney(shown.hourlyRate)+specialRateTag(shown):""));
 if(shown.serviceAmount>0)parts.push("Taxa de serviço "+empMoney(shown.serviceAmount));
 (shown.adjustments||[]).forEach(a=>parts.push(a.kind==="tip"?"Gorjeta "+empMoney(a.amount):a.kind==="academy"?"🎓 Academia "+empMoney(a.amount):"Desconto"+(a.note?" ("+escapeHtml(a.note)+")":"")+" −"+empMoney(a.amount)));
 let note="";
 if(day.problems.includes("open-shift"))note="Saída em aberto";
 else if(day.problems.includes("missing-rate"))note="Valor da hora a definir";
 else if(!day.paid&&day.serviceMissing)note="Taxa de serviço ainda não lançada";
 const working=day.openShifts>0&&!shown.minutes&&!(shown.adjustments||[]).length;
 const paidMs=day.paid?paidAtMillis(day.paidSnapshot?.paidAt):null;
 const paidOn=paidMs!==null?`<small class="emp-earn-paid">✓ Pago em ${escapeHtml(dateLabel(saoPauloParts(paidMs).date).slice(0,5))}</small>`:"";
 return `<li class="emp-earn-row"><div><b>${clockShortDateLabel(new Date(day.date+"T12:00:00"))}</b>${working?"":`<small>${parts.join(" + ")||"—"}</small>`}${note?`<small class="emp-earn-note">${working?"Turno em andamento":note}</small>`:""}${paidOn}</div><strong>${working?"…":empMoney(shown.totalAmount)}</strong></li>`;
}
async function loadEmployeeEarnings(profile,employeeId){
 const target=document.getElementById("employeeEarnings");if(!target)return;
 const from=addDaysKey(todayKey(),-EMPLOYEE_EARNINGS_DAYS),month=currentMonthKey();
 try{
  const [entriesResult,paymentsResult,sharesResult,adjResult]=await Promise.allSettled([
   fetchEmployeeRecentEntries(employeeId),
   getDocs(query(collection(db,"daily_payments"),where("employeeId","==",employeeId))),
   getDocs(query(collection(db,"service_shares"),where("employeeId","==",employeeId))),
   getDocs(query(collection(db,"pay_adjustments"),where("employeeId","==",employeeId)))
  ]);
  // Gorjeta e desconto: se a regra ainda não foi publicada, os ganhos aparecem sem eles.
  if(adjResult.status!=="fulfilled")console.warn("RH Città - gorjeta/desconto do colaborador indisponíveis:",adjResult.reason);
  const adjustments=adjResult.status==="fulfilled"?adjResult.value.docs.map(d=>({id:d.id,...d.data()})).filter(a=>(a.date||"")>=from):[];
  if(entriesResult.status!=="fulfilled")throw entriesResult.reason;
  if(paymentsResult.status!=="fulfilled")console.warn("RH Città - pagamentos do colaborador indisponíveis:",paymentsResult.reason);
  if(sharesResult.status!=="fulfilled")console.warn("RH Città - taxa de serviço do colaborador indisponível:",sharesResult.reason);
  const payments=paymentsResult.status==="fulfilled"?paymentsResult.value.docs.map(d=>d.data()).filter(p=>(p.date||"")>=from):[];
  if(paymentsResult.status==="fulfilled")showPaymentNotice(employeeId,payments);
  const nightsByDate=new Map();
  if(sharesResult.status==="fulfilled")sharesResult.value.docs.map(d=>d.data()).filter(s=>(s.date||"")>=from).forEach(s=>{
   if(!nightsByDate.has(s.date))nightsByDate.set(s.date,{date:s.date,participants:[]});
   nightsByDate.get(s.date).participants.push({uid:employeeId,name:profile.fullName,amount:Number(s.amount)||0});
  });
  const shifts=entriesResult.value.map(e=>({employeeId,name:profile.fullName,day:clockEntryDayKey(e.entryAt),minutes:e.exitAt?clockDurationMinutes(e.entryAt,e.exitAt):null}));
  const person=buildPayDays({shifts,payments,adjustments,nights:[...nightsByDate.values()],employees:[{id:employeeId,...profile}],specialDay:await specialDayResolver()})[0];
  const days=person?person.days:[];
  const due=days.filter(d=>!d.paid).sort((a,b)=>b.date.localeCompare(a.date));
  const paidMonth=days.filter(d=>d.paid&&d.date.startsWith(month)).sort((a,b)=>b.date.localeCompare(a.date));
  const dueDays=due.filter(d=>d.minutes>0).length;
  const dueTotal=due.reduce((s,d)=>s+d.totalAmount,0),dueMinutes=due.reduce((s,d)=>s+d.minutes,0);
  const paidTotal=paidMonth.reduce((s,d)=>s+(d.paidSnapshot?.totalAmount??d.totalAmount),0);
  const partial=paymentsResult.status!=="fulfilled"||sharesResult.status!=="fulfilled";
  target.classList.add("money-hidden");bindEmployeeMoneyToggle();
  target.innerHTML=`
   <div class="emp-money-bar"><button class="emp-money-toggle" id="toggleEmpMoney" type="button" aria-pressed="false">👁 Mostrar valores</button></div>
   <div class="emp-earn-hero">
    <small>A receber</small>
    <strong>${empMoney(dueTotal)}</strong>
    <span>${dueDays?dueDays+(dueDays===1?" dia":" dias")+" · "+clockFormatMinutes(dueMinutes):due.length?"Turno em andamento":"Tudo pago 👍"}</span>
   </div>
   ${partial?'<p class="emp-earn-warning">Pagamentos e taxa de serviço ainda não aparecem aqui. Avise o RH.</p>':""}
   ${due.length?`<div class="emp-card"><h3>Dias em aberto</h3><ul class="emp-earn-list">${due.map(employeeEarningsDayRow).join("")}</ul></div>`:""}
   <details class="emp-card emp-collapse"><summary><span>Recebido em ${new Intl.DateTimeFormat("pt-BR",{month:"long"}).format(new Date())}</span><b>${empMoney(paidTotal)}</b></summary>
    ${paidMonth.length?`<ul class="emp-earn-list">${paidMonth.map(employeeEarningsDayRow).join("")}</ul>`:'<p class="muted">Nenhum pagamento neste mês.</p>'}
   </details>`;
 }catch(error){
  console.error("RH Città - erro ao calcular ganhos:",error);
  target.innerHTML='<p class="form-error">Não foi possível calcular agora. Tente novamente mais tarde.</p>';
 }
}
// --- Aviso "Pagamento recebido" (13/12/2026) ---
// Um aviso por "Marcar pago" (dias) e pelo bônus da meta do mês passado, lembrado neste aparelho.
// Usa os pagamentos que Ganhos já leu; o bônus é 1 leitura do próprio documento (regra já permite).
let paymentNoticeShown=false;
async function showPaymentNotice(employeeId,payments){
 if(paymentNoticeShown)return;
 const key=payNoticeStorageKey(employeeId);
 let seen=[];try{seen=parseSeen(localStorage.getItem(key));}catch(e){}
 let bonuses=[];
 try{const snap=await getDoc(doc(db,"goal_bonus_payments",previousMonthKey(currentMonthKey())+"_"+employeeId));if(snap.exists())bonuses=[{employeeId,...snap.data()}];}catch(e){}
 const items=newPaymentNotices({payments,bonuses,employeeId,seen});
 if(!items.length||paymentNoticeShown||document.getElementById("payNotice"))return;
 paymentNoticeShown=true;
 const total=items.reduce((s,it)=>s+it.amount,0);
 const box=document.createElement("div");
 box.id="payNotice";box.className="pay-notice-backdrop";
 box.innerHTML=`<section class="pay-notice" role="dialog" aria-modal="true" aria-labelledby="payNoticeTitle">
  <span class="pay-notice-icon" aria-hidden="true">💸</span>
  <h2 id="payNoticeTitle">${items.length===1&&items[0].kind==="bonus"?"Bônus recebido!":"Pagamento recebido!"}</h2>
  <strong class="pay-notice-value">${money(total)}</strong>
  <ul class="pay-notice-list">${items.map(it=>`<li>${items.length>1?`<b>${money(it.amount)}</b> `:""}${escapeHtml(paymentNoticeLine(it))}</li>`).join("")}</ul>
  <div class="pay-notice-actions"><button class="btn btn-dark" type="button" data-pay-notice="ganhos">Ver meus ganhos</button><button class="btn btn-outline" type="button" data-pay-notice="ok">OK</button></div>
 </section>`;
 const close=goGanhos=>{try{localStorage.setItem(key,JSON.stringify(rememberSeen(seen,items.map(it=>it.key))));}catch(e){}box.remove();if(goGanhos)showEmployeeTab("ganhos");};
 box.addEventListener("click",event=>{const b=event.target.closest("[data-pay-notice]");if(b)close(b.dataset.payNotice==="ganhos");else if(event.target===box)close(false);});
 (document.querySelector(".emp-app")||document.body).appendChild(box);
 box.querySelector("[data-pay-notice=ganhos]")?.focus();
}
function renderError(user){
  shell.innerHTML=`<main class="auth-screen"><section class="auth-card"><div class="auth-brand"><span class="brand-mark">C</span><div><strong>CITTÀ</strong><small>GESTÃO DE PESSOAS</small></div></div><div class="eyebrow">FALHA DE CONEXÃO</div><h1>Não foi possível verificar o acesso</h1><p class="muted">Houve um problema ao consultar a autorização da sua conta. Verifique a internet e tente novamente. Isso não significa que seu acesso foi removido.</p><button class="btn btn-dark auth-submit" id="retryBtn">Tentar novamente</button><button class="text-button" id="logoutBtn">Sair</button></section></main>`;
  document.getElementById("retryBtn").addEventListener("click",()=>checkAccess(user));
  document.getElementById("logoutBtn").addEventListener("click",()=>signOut(auth));
}
function clockDateLabel(value){
 const date=value?.toDate?value.toDate():value instanceof Date?value:null;
 return date?new Intl.DateTimeFormat("pt-BR",{day:"2-digit",month:"2-digit",year:"numeric"}).format(date):"—";
}
function clockShortDateLabel(value){
 const date=value?.toDate?value.toDate():value instanceof Date?value:null;
 if(!date)return "—";
 const week=new Intl.DateTimeFormat("pt-BR",{weekday:"short"}).format(date).replace(".","");
 return week.charAt(0).toUpperCase()+week.slice(1)+", "+new Intl.DateTimeFormat("pt-BR",{day:"2-digit",month:"2-digit"}).format(date);
}
function clockTimeLabel(value){
 const date=value?.toDate?value.toDate():value instanceof Date?value:null;
 return date?new Intl.DateTimeFormat("pt-BR",{hour:"2-digit",minute:"2-digit"}).format(date):"—";
}
// --- Ponto: confirmação mínima (PR #8) ---
// Trava em memória por aba; operação identificada pelo documento
// específico; timeout local NÃO cancela a escrita; três estados
// (confirmado / falha definitiva / ambíguo); reconciliação só pelo
// documento específico, lido do servidor; sem transação, sem coleção nova.
const CLOCK_WRITE_TIMEOUT_MS=20000;
const CLOCK_DONE_WINDOW_MS=12*60*60*1000;
const CLOCK_RELOAD_TIMEOUT_MS=10000;
const CLOCK_AMBIGUOUS_MESSAGE="Não foi possível confirmar seu registro. Ele pode ter sido gravado. Toque em Verificar registro antes de tentar novamente. Se o problema continuar, procure o responsável.";
const CLOCK_PENDING_STORAGE_KEY="rhCittaPendingClockOp";
const CLOCK_DEFINITIVE_WRITE_CODES=new Set(["permission-denied","unauthenticated","invalid-argument","failed-precondition","not-found","out-of-range","unimplemented"]);
const CLOCK_AMBIGUOUS_CODES=new Set(["deadline-exceeded","cancelled","unavailable","unknown","internal","data-loss","resource-exhausted","aborted","network-request-failed","webchannel-connection-error","local-timeout"]);
let clockActionInFlight=false;
let clockOpId=0;
let clockPendingOp=null;
let clockAmbiguousOp=null;
let clockVerifying=false;
let clockRenderGeneration=0;
function withClockTimeout(promise,ms,label){
 let timer=null;
 const timeoutPromise=new Promise((resolve,reject)=>{timer=setTimeout(()=>{const e=new Error(label||"Tempo esgotado.");e.code="local-timeout";reject(e);},ms);});
 return Promise.race([Promise.resolve(promise).finally(()=>{if(timer)clearTimeout(timer);}),timeoutPromise]);
}
function setClockButtonsDisabled(disabled,busyLabel){
 document.querySelectorAll("#employeeClockActions button").forEach(b=>{
  b.disabled=disabled;
  if(disabled&&busyLabel){if(!b.dataset.idleLabel)b.dataset.idleLabel=b.innerHTML;b.textContent=busyLabel;b.setAttribute("aria-busy","true");}
  else if(!disabled&&b.dataset.idleLabel){b.innerHTML=b.dataset.idleLabel;delete b.dataset.idleLabel;b.removeAttribute("aria-busy");}
 });
}
// kind: true/"success" (verde), "info" (andamento), "warning" (confirmar), false/"error" (vermelho).
function clockFeedback(message,kind=false){
 const box=document.getElementById("employeeClockError");
 if(!box)return;
 const type=kind===true?"success":(kind||"error");
 box.textContent=message;
 box.hidden=!message;
 box.className=message?"clock-feedback is-"+type:"clock-feedback";
 box.setAttribute("role",type==="info"?"status":"alert");
 if(message&&(type==="success"||type==="error"||type==="pontual")){
  try{if(typeof navigator!=="undefined"&&navigator.vibrate)navigator.vibrate(type==="error"?[80,60,80]:120);}catch(e){}
  try{box.scrollIntoView({block:"nearest",behavior:"smooth"});}catch(e){}
 }
}
// Entrada aberta de outro dia (ex.: turno que passou da meia-noite): mostra "de ontem" ou a data.
function clockOtherDaySuffix(value){const day=clockDateParts(value);if(!day||day===todayKey())return "";return day===addDaysKey(todayKey(),-1)?" de ontem":" de "+day.slice(8,10)+"/"+day.slice(5,7);}
const CLOCK_DUPLICATE_MESSAGE_PREFIX="Você já tem uma entrada aberta desde ";
async function explainRejectedClockEntry(employeeId){
 const result=await loadEmployeeClock(employeeId,{silent:true}).catch(()=>null);
 const open=result&&result.ok&&result.entries?result.entries.find(e=>!e.exitAt):null;
 if(open){clockFeedback(CLOCK_DUPLICATE_MESSAGE_PREFIX+clockTimeLabel(open.entryAt)+". Não foi registrada outra entrada. Quando terminar, toque em Registrar saída.");return true;}
 return false;
}
function updateEmployeeClockReminder(openEntry){
 if(employeeClockReminderTimer){clearTimeout(employeeClockReminderTimer);employeeClockReminderTimer=null;}
 const notice=document.getElementById("employeeClockReminder");if(!notice)return;
 if(!openEntry){notice.hidden=true;notice.textContent="";return;}
 const entryAt=openEntry.entryAt?.toDate?.(),deadline=clockExitReminderAt(entryAt);
 if(!deadline){notice.hidden=true;return;}
 const remaining=deadline.getTime()-Date.now();
 if(remaining<=0){
  notice.textContent="Já passou de 02h30 e sua saída ainda está em aberto. Confira seu ponto e registre a saída. Se esqueceu de marcar o horário real, avise o RH para corrigir.";
  notice.hidden=false;
  return;
 }
 notice.hidden=true;
 employeeClockReminderTimer=setTimeout(()=>updateEmployeeClockReminder(openEntry),remaining+25);
}
function clockIsServerFresh(snap){
 const m=snap&&snap.metadata;
 return !!snap&&!!m&&m.fromCache===false&&m.hasPendingWrites===false;
}
function saveClockPendingOp(op){
 try{if(typeof sessionStorage!=="undefined"&&op)sessionStorage.setItem(CLOCK_PENDING_STORAGE_KEY,JSON.stringify(op));}catch(e){}
}
function loadClockPendingOp(){
 try{
  if(typeof sessionStorage==="undefined")return null;
  const raw=sessionStorage.getItem(CLOCK_PENDING_STORAGE_KEY);
  return raw?JSON.parse(raw):null;
 }catch(e){return null;}
}
function clearClockPendingOp(op){
 try{
  if(typeof sessionStorage==="undefined")return;
  if(!op)return;
  const cur=loadClockPendingOp();
  if(!cur||cur.opId===op.opId)sessionStorage.removeItem(CLOCK_PENDING_STORAGE_KEY);
 }catch(e){}
}
function clockWriteErrorMessage(err){
 switch(err&&err.code){
  case "permission-denied":return "Sem permissão para registrar o ponto. Fale com o RH.";
  case "unauthenticated":return "Sua sessão expirou. Faça login novamente e tente registrar o ponto.";
  case "invalid-argument":return "Não foi possível registrar o ponto porque os dados estão inválidos. Fale com o RH.";
  case "failed-precondition":return "Não foi possível registrar o ponto neste momento. Atualize a tela e tente novamente.";
  case "not-found":return "Este registro não foi encontrado. Atualize a tela e tente novamente.";
  case "out-of-range":case "unimplemented":return "Não foi possível registrar o ponto. Fale com o RH.";
  default:return "Não foi possível registrar o ponto. Fale com o RH.";
 }
}
function clockKnownPortugueseMessage(err){
 const m=err&&typeof err.message==="string"?err.message:"";
 if(!m)return null;
 const known=["Este aparelho ou navegador não disponibiliza localização. Ative o GPS e tente novamente.","Não foi possível obter uma localização válida. Tente novamente.","Permita o acesso à localização nas configurações do navegador para registrar o ponto.","Não foi possível determinar sua localização. Verifique o GPS e tente novamente.","O GPS demorou para responder. Tente novamente.","Falha ao consultar o GPS. Tente novamente.","Já existe uma entrada em aberto. Atualize a tela.","Este registro já foi encerrado. Atualize a tela."];
 if(known.includes(m))return m;
 if(m.indexOf("O GPS está impreciso (±")===0)return m;
 if(m.indexOf("Marcação bloqueada: você está a aproximadamente ")===0)return m;
 return null;
}
async function reconcileClockOperation(op){
 if(!op||!op.docId)return {outcome:"inconclusive"};
 try{
  const snap=await withClockTimeout(getDocFromServer(doc(db,"time_entries",op.docId)),CLOCK_RELOAD_TIMEOUT_MS,"Tempo esgotado ao verificar seu registro.");
  if(!clockIsServerFresh(snap))return {outcome:"inconclusive"};
  if(!snap.exists())return {outcome:"not-applied",data:null};
  const data=snap.data()||{};
  if(data.employeeId&&data.employeeId!==op.employeeId)return {outcome:"inconclusive",data};
  if(op.type==="exit")return data.exitAt?{outcome:"applied",data}:{outcome:"not-applied",data};
  if(data.exitAt)return {outcome:"applied-closed",data};
  return {outcome:"applied",data};
 }catch(error){console.error("RH Città - erro ao reconciliar ponto:",error);return {outcome:"inconclusive",error};}
}
function renderClockVerifyButton(employeeId){
 const actions=document.getElementById("employeeClockActions");
 if(!actions)return;
 actions.innerHTML='<button class="btn btn-outline" id="verifyClockBtn" type="button">Verificar registro</button>';
 const btn=document.getElementById("verifyClockBtn");
 if(btn)btn.addEventListener("click",()=>verifyClockRegistration(employeeId));
}
async function verifyClockRegistration(employeeId){
 const op=clockAmbiguousOp||clockPendingOp||loadClockPendingOp();
 if(!op||clockVerifying)return;
 clockVerifying=true;
 ++clockRenderGeneration;
 try{
  clockFeedback("Verificando seu registro...","info");
  setClockButtonsDisabled(true);
  const rec=await reconcileClockOperation(op);
  if(rec.outcome==="applied-closed"){
   const whenIn=rec.data?clockTimeLabel(rec.data.entryAt):"—";
   const whenOut=rec.data?clockTimeLabel(rec.data.exitAt):"—";
   clearClockPendingOp(op);clockPendingOp=null;clockAmbiguousOp=null;clockActionInFlight=false;
   await loadEmployeeClock(employeeId,{silent:true}).catch(()=>{});
   clockFeedback("Entrada já registrada às "+whenIn+" e expediente já encerrado às "+whenOut+". A gravação foi confirmada.",true);
   setClockButtonsDisabled(false);
   return;
  }
  if(rec.outcome==="applied"){
   const when=rec.data?clockTimeLabel(op.type==="exit"?rec.data.exitAt:rec.data.entryAt):"—";
   clearClockPendingOp(op);clockPendingOp=null;clockAmbiguousOp=null;clockActionInFlight=false;
   await loadEmployeeClock(employeeId,{silent:true}).catch(()=>{});
   clockFeedback(op.type==="exit"?("Saída já registrada às "+when+". A gravação foi confirmada."):("Entrada já registrada às "+when+". A gravação foi confirmada."),true);
   setClockButtonsDisabled(false);
   return;
  }
  if(rec.outcome==="not-applied"&&op.settled&&op.settledKind==="rejected"&&op.settledCode&&CLOCK_DEFINITIVE_WRITE_CODES.has(op.settledCode)){
   clearClockPendingOp(op);clockPendingOp=null;clockAmbiguousOp=null;clockActionInFlight=false;
   await loadEmployeeClock(employeeId,{silent:true}).catch(()=>{});
   clockFeedback("Não foi registrado. Você pode tentar novamente.");
   setClockButtonsDisabled(false);
   return;
  }
  clockFeedback(CLOCK_AMBIGUOUS_MESSAGE,"warning");
  renderClockVerifyButton(employeeId);
 }finally{clockVerifying=false;}
}
// Celular do freelancer: lê só a marcação em aberto e os últimos registros,
// em vez de todo o histórico. Sem o índice composto (employeeId + entryAt),
// cai na consulta antiga para não travar o ponto.
const EMPLOYEE_CLOCK_HISTORY_LIMIT=10;
let employeeClockIndexMissing=false;
async function fetchEmployeeClockSnaps(employeeId,fromServer){
 const run=fromServer?getDocsFromServer:getDocs;
 const base=collection(db,"time_entries");
 const openQuery=query(base,where("employeeId","==",employeeId),where("exitAt","==",null));
 if(!employeeClockIndexMissing){
  try{
   return await Promise.all([run(openQuery),run(query(base,where("employeeId","==",employeeId),orderBy("entryAt","desc"),limit(EMPLOYEE_CLOCK_HISTORY_LIMIT)))]);
  }catch(error){
   if(error?.code!=="failed-precondition")throw error;
   console.warn("RH Città - índice de ponto ainda não criado; usando consulta completa.",error);
   employeeClockIndexMissing=true;
  }
 }
 return [await run(query(base,where("employeeId","==",employeeId)))];
}
// +1 XP de pontualidade (ter–sáb, entrada até 19h10). Só avisa quando esta tentativa deu o XP.
function announcePunctuality(employeeId,entry,timeLabel){
 awardPunctualityXp(employeeId,entry).then(gave=>{
  if(!gave)return;
  clockFeedback("⏰ Parabéns por ser pontual!"+(timeLabel&&timeLabel!=="—"?" Entrada às "+timeLabel+".":"")+" Você ganhou +1 XP.","pontual");
 }).catch(()=>{});
}
// +1 XP por hora completa dos pontos fechados (na saída ou depois, se o RH fechou o ponto).
let hoursXpRunning=false;
function announceWorkedHours(employeeId,entries){
 if(hoursXpRunning)return;
 hoursXpRunning=true;
 awardWorkedHoursXp(employeeId,entries).then(xp=>{
  if(!xp)return;
  // Espera a tela da saída terminar de se atualizar para o aviso não ser apagado.
  setTimeout(()=>clockFeedback("⏱️ Você ganhou +"+xp+" XP pelas horas trabalhadas. Valeu!","pontual"),clockActionInFlight?900:0);
 }).catch(()=>{}).finally(()=>{hoursXpRunning=false;});
}
async function loadEmployeeClock(employeeId,options={}){
 const source=(options&&options.source)||"default";
 const silent=!!(options&&options.silent);
 const generation=(options&&typeof options.generation==="number")?options.generation:++clockRenderGeneration;
 const status=document.getElementById("employeeClockStatus"),actions=document.getElementById("employeeClockActions"),history=document.getElementById("employeeClockHistory");
 if(!status||!actions||!history)return {ok:false};
 try{
  const snaps=await withClockTimeout(fetchEmployeeClockSnaps(employeeId,source==="server"),CLOCK_RELOAD_TIMEOUT_MS,"Tempo esgotado ao consultar seu ponto.");
  if(generation!==clockRenderGeneration)return {ok:false,stale:true};
  if(source==="server"&&!snaps.every(clockIsServerFresh))return {ok:false,inconclusive:true};
  const byId=new Map();snaps.forEach(snap=>snap.docs.forEach(d=>byId.set(d.id,{id:d.id,...d.data()})));
  const entries=[...byId.values()].sort((a,b)=>(b.entryAt?.toMillis?.()||0)-(a.entryAt?.toMillis?.()||0));
  const open=entries.find(e=>!e.exitAt);
  updateEmployeeClockReminder(open);
  // Se o XP de pontualidade não entrou na hora da entrada (sem internet etc.), tenta de novo.
  if(open&&!silent&&!clockActionInFlight)announcePunctuality(employeeId,open,clockTimeLabel(open.entryAt));
  announceWorkedHours(employeeId,entries);
  // Saída feita há pouco (até 12 h): mostra o check verde de "tudo certo" no lugar do status.
  const last=entries[0],lastExitMs=last&&last.exitAt?.toMillis?.();
  const done=!open&&!!lastExitMs&&Date.now()-lastExitMs<CLOCK_DONE_WINDOW_MS;
  status.innerHTML=done?'<div class="clock-done" id="employeeClockDone"><span class="clock-done-check" aria-hidden="true"><svg viewBox="0 0 24 24" width="44" height="44" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></span><b>Tudo certo com a marcação</b><small>Saída às '+clockTimeLabel(last.exitAt)+' · '+clockDuration(last.entryAt,last.exitAt)+'</small><p>Até amanhã! 👋</p></div>':open?'<div class="clock-status is-open"><span></span><div><b>Trabalhando</b><small>Entrada às '+clockTimeLabel(open.entryAt)+clockOtherDaySuffix(open.entryAt)+'</small></div></div>':'<div class="clock-status"><span></span><div><b>Fora do expediente</b><small>Pronto para começar</small></div></div>';
  if(clockAmbiguousOp){
   renderClockVerifyButton(employeeId);
  }else{
   actions.innerHTML=open?'<button class="btn btn-dark emp-clock-btn is-exit" id="clockExitBtn" type="button"><b>Registrar saída</b><small>Toque para marcar a saída</small></button>':done?'<button class="btn btn-outline emp-clock-btn is-again" id="clockEntryBtn" type="button"><b>Registrar nova entrada</b></button>':'<button class="btn btn-dark emp-clock-btn" id="clockEntryBtn" type="button"><b>Registrar entrada</b><small>Toque para marcar a entrada</small></button>';
   const btn=document.getElementById(open?"clockExitBtn":"clockEntryBtn");
   if(btn){btn.disabled=clockActionInFlight;btn.addEventListener("click",()=>registerClockAction(employeeId,open?.id||null));}
  }
  history.innerHTML=entries.length?entries.slice(0,10).map(e=>'<article class="clock-history-row"><div><b>'+clockShortDateLabel(e.entryAt)+'</b><small>'+clockTimeLabel(e.entryAt)+' → '+(e.exitAt?clockTimeLabel(e.exitAt):"em aberto")+'</small></div><strong'+(e.exitAt?'':' class="is-open"')+'>'+(e.exitAt?clockDuration(e.entryAt,e.exitAt):"Agora")+'</strong></article>').join(""):'<p class="muted">Nenhum registro ainda.</p>';
  return {ok:true,openEntryId:open?open.id:null,entries};
 }catch(error){
  console.error("Erro ao carregar ponto:",error);
  if(generation!==clockRenderGeneration)return {ok:false,stale:true,error};
  if(silent)return {ok:false,error};
  status.innerHTML='<p class="form-error">Não foi possível consultar seu ponto. Tente novamente.</p>';
  if(clockAmbiguousOp){renderClockVerifyButton(employeeId);}
  else{
   actions.innerHTML='<button class="btn btn-outline" id="reloadEmployeeClock" type="button">Tentar novamente</button>';
   const btn=document.getElementById("reloadEmployeeClock");
   if(btn)btn.addEventListener("click",()=>loadEmployeeClock(employeeId));
  }
  return {ok:false,error};
 }
}
async function loadInitialClock(employeeId){
 ++clockRenderGeneration;
 const status=document.getElementById("employeeClockStatus"),actions=document.getElementById("employeeClockActions");
 if(!status||!actions){await loadEmployeeClock(employeeId,{source:"server",silent:true});return {ok:false};}
 status.innerHTML='<p class="muted">Verificando seu ponto…</p>';
 actions.innerHTML="";
 const stored=loadClockPendingOp();
 if(stored&&stored.employeeId===employeeId){
  clockPendingOp=stored;clockAmbiguousOp=stored;clockActionInFlight=true;
  clockFeedback(CLOCK_AMBIGUOUS_MESSAGE,"warning");
  const rec=await reconcileClockOperation(stored);
  if(rec.outcome==="applied-closed"){
   const whenIn=rec.data?clockTimeLabel(rec.data.entryAt):"—";
   const whenOut=rec.data?clockTimeLabel(rec.data.exitAt):"—";
   clearClockPendingOp(stored);clockPendingOp=null;clockAmbiguousOp=null;clockActionInFlight=false;
   await loadEmployeeClock(employeeId,{silent:true}).catch(()=>{});
   clockFeedback("Entrada já registrada às "+whenIn+" e expediente já encerrado às "+whenOut+". A gravação foi confirmada.",true);
   setClockButtonsDisabled(false);
   return {ok:true,reconciled:true};
  }
  if(rec.outcome==="applied"){
   const when=rec.data?clockTimeLabel(stored.type==="exit"?rec.data.exitAt:rec.data.entryAt):"—";
   clearClockPendingOp(stored);clockPendingOp=null;clockAmbiguousOp=null;clockActionInFlight=false;
   await loadEmployeeClock(employeeId,{silent:true}).catch(()=>{});
   clockFeedback(stored.type==="exit"?("Saída já registrada às "+when+". A gravação foi confirmada."):("Entrada já registrada às "+when+". A gravação foi confirmada."),true);
   setClockButtonsDisabled(false);
   return {ok:true,reconciled:true};
  }
  if(rec.outcome==="not-applied"&&stored.settled&&stored.settledKind==="rejected"&&stored.settledCode&&CLOCK_DEFINITIVE_WRITE_CODES.has(stored.settledCode)){
   clearClockPendingOp(stored);clockPendingOp=null;clockAmbiguousOp=null;clockActionInFlight=false;
   await loadEmployeeClock(employeeId,{silent:true}).catch(()=>{});
   clockFeedback("Não foi registrado. Você pode tentar novamente.");
   setClockButtonsDisabled(false);
   return {ok:true,reconciled:true};
  }
  clockFeedback(CLOCK_AMBIGUOUS_MESSAGE,"warning");
  renderClockVerifyButton(employeeId);
  return {ok:false,inconclusive:true};
 }
 const result=await loadEmployeeClock(employeeId,{source:"server",silent:true}).catch(e=>({ok:false,error:e}));
 if(result&&result.ok)return {ok:true};
 status.innerHTML='<p class="form-error">Não foi possível confirmar seu ponto. Verifique a internet e toque em Verificar registro.</p>';
 actions.innerHTML='<button class="btn btn-outline" id="verifyClockBtn" type="button">Verificar registro</button>';
 const btn=document.getElementById("verifyClockBtn");
 if(btn)btn.addEventListener("click",()=>loadInitialClock(employeeId));
 return {ok:false,inconclusive:true};
}
function clockDuration(start,end){
 const mins=clockDurationMinutes(start,end);return mins===null?"—":clockFormatMinutes(mins);
}
function clockDurationMinutes(start,end){
 const a=start?.toMillis?.(),b=end?.toMillis?.();if(a===undefined||b===undefined||b<a)return null;
 return Math.floor((b-a)/60000);
}
function clockFormatMinutes(mins){
 return Math.floor(mins/60)+"h "+String(mins%60).padStart(2,"0")+"min";
}
const CITTA_GPS={latitude:-22.5521749,longitude:-47.436919,radiusMeters:100,maxAccuracyMeters:50};
function distanceBetweenMeters(lat1,lon1,lat2,lon2){
 const rad=value=>value*Math.PI/180,earthRadius=6371000;
 const dLat=rad(lat2-lat1),dLon=rad(lon2-lon1);
 const a=Math.sin(dLat/2)**2+Math.cos(rad(lat1))*Math.cos(rad(lat2))*Math.sin(dLon/2)**2;
 return 2*earthRadius*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));
}
function getClockLocation(){
 return new Promise((resolve,reject)=>{
  if(!navigator.geolocation){reject(new Error("Este aparelho ou navegador não disponibiliza localização. Ative o GPS e tente novamente."));return;}
  navigator.geolocation.getCurrentPosition(position=>{
   const {latitude,longitude,accuracy}=position.coords;
   if(!Number.isFinite(latitude)||!Number.isFinite(longitude)||!Number.isFinite(accuracy)){reject(new Error("Não foi possível obter uma localização válida. Tente novamente."));return;}
   if(accuracy>CITTA_GPS.maxAccuracyMeters){reject(new Error("O GPS está impreciso (±"+Math.round(accuracy)+" m). Ative a localização precisa, aproxime-se de uma área aberta e tente novamente."));return;}
   const distanceMeters=Math.round(distanceBetweenMeters(latitude,longitude,CITTA_GPS.latitude,CITTA_GPS.longitude));
   if(distanceMeters>CITTA_GPS.radiusMeters){reject(new Error("Marcação bloqueada: você está a aproximadamente "+distanceMeters+" m do Città. O limite é de 100 m."));return;}
   resolve({latitude,longitude,accuracyMeters:Math.round(accuracy),distanceMeters});
  },error=>{
   const messages={1:"Permita o acesso à localização nas configurações do navegador para registrar o ponto.",2:"Não foi possível determinar sua localização. Verifique o GPS e tente novamente.",3:"O GPS demorou para responder. Tente novamente."};
   reject(new Error(messages[error.code]||"Falha ao consultar o GPS. Tente novamente."));
  },{enableHighAccuracy:true,timeout:15000,maximumAge:0});
 });
}
async function registerClockAction(employeeId,openEntryId){
 if(clockActionInFlight)return;
 clockActionInFlight=true;
 const opId=++clockOpId;
 const renderGeneration=++clockRenderGeneration;
 const showFeedback=(message,success=false)=>clockFeedback(message,success);
 const release=()=>{clockActionInFlight=false;setClockButtonsDisabled(false);};
 setClockButtonsDisabled(true,openEntryId?"Registrando saída...":"Registrando entrada...");showFeedback("");
 let phase="gps";
 let pendingOp=null;
 try{
  showFeedback("Verificando sua localização...","info");
  const location=await getClockLocation();
  phase="pre-read";
  if(typeof navigator!=="undefined"&&navigator.onLine===false){
   showFeedback("Sem conexão ou falha de comunicação. Não foi possível confirmar o registro do seu ponto. Verifique a internet e tente novamente.");
   release();return;
  }
  showFeedback("Localização confirmada. Registrando horário...","info");
  let writePromise=null;
  let docRef=null;
  if(openEntryId){
   docRef=doc(db,"time_entries",openEntryId);
   const snap=await withClockTimeout(getDoc(docRef),CLOCK_WRITE_TIMEOUT_MS,"Tempo esgotado ao consultar seu registro.");
   if(!snap.exists()||snap.data().exitAt)throw new Error("Este registro já foi encerrado. Atualize a tela.");
   const lockRef=doc(db,"time_entry_locks",employeeId);
   const lockSnap=await withClockTimeout(getDoc(lockRef),CLOCK_WRITE_TIMEOUT_MS,"Tempo esgotado ao consultar seu registro.");
   pendingOp={opId,type:"exit",employeeId,docId:openEntryId,startedAt:new Date().toISOString(),settled:false,settledKind:null,settledCode:null};
   const batch=writeBatch(db);
   batch.update(docRef,{exitAt:serverTimestamp(),exitLatitude:location.latitude,exitLongitude:location.longitude,exitAccuracy:location.accuracyMeters,exitDistanceMeters:location.distanceMeters,exitLocationCapturedAt:serverTimestamp(),updatedAt:serverTimestamp()});
   // Libera a trava de duplicidade junto com a saída (só se ela aponta para esta entrada).
   if(lockSnap.exists()&&lockSnap.data().openEntryId===openEntryId)batch.delete(lockRef);
   writePromise=batch.commit();
  }else{
   const existing=await withClockTimeout(getDocs(query(collection(db,"time_entries"),where("employeeId","==",employeeId),where("exitAt","==",null))),CLOCK_WRITE_TIMEOUT_MS,"Tempo esgotado ao consultar seu ponto.");
   if(existing.docs.some(d=>!d.data().exitAt))throw new Error("Já existe uma entrada em aberto. Atualize a tela.");
   const employee=await withClockTimeout(getDoc(doc(db,"employees",employeeId)),CLOCK_WRITE_TIMEOUT_MS,"Tempo esgotado ao consultar seu cadastro.");
   docRef=doc(collection(db,"time_entries"));
   pendingOp={opId,type:"entry",employeeId,docId:docRef.id,startedAt:new Date().toISOString(),settled:false,settledKind:null,settledCode:null};
   // Trava de duplicidade: a entrada só é gravada junto com a trava do colaborador.
   // As regras recusam o lote se já existir outra entrada aberta (outra aba, outro aparelho ou nova tentativa).
   const batch=writeBatch(db);
   batch.set(docRef,{employeeId,uid:employeeId,employeeName:employee.exists()?(employee.data().fullName||""):"",entryAt:serverTimestamp(),exitAt:null,entryLatitude:location.latitude,entryLongitude:location.longitude,entryAccuracy:location.accuracyMeters,entryDistanceMeters:location.distanceMeters,entryLocationCapturedAt:serverTimestamp(),createdAt:serverTimestamp(),updatedAt:serverTimestamp(),source:"employee"});
   batch.set(doc(db,"time_entry_locks",employeeId),{employeeId,openEntryId:docRef.id,updatedAt:serverTimestamp()});
   writePromise=batch.commit();
  }
  clockPendingOp=pendingOp;
  saveClockPendingOp(pendingOp);
  writePromise.then(()=>{pendingOp.settled=true;pendingOp.settledKind="resolved";pendingOp.settledCode=null;saveClockPendingOp(pendingOp);},(err)=>{pendingOp.settled=true;pendingOp.settledKind="rejected";pendingOp.settledCode=err&&err.code||null;saveClockPendingOp(pendingOp);});
  phase="write";
  await withClockTimeout(writePromise,CLOCK_WRITE_TIMEOUT_MS,"Tempo esgotado ao registrar o ponto.");
  pendingOp.settled=true;pendingOp.settledKind="resolved";pendingOp.settledCode=null;
  phase="reload";
  let reloadResult={ok:false};
  try{reloadResult=await withClockTimeout(loadEmployeeClock(employeeId,{silent:true,generation:renderGeneration}),CLOCK_RELOAD_TIMEOUT_MS,"Tempo esgotado ao atualizar a tela.");}catch(reloadErr){reloadResult={ok:false,error:reloadErr};}
  clearClockPendingOp(pendingOp);clockPendingOp=null;clockAmbiguousOp=null;
  if(reloadResult&&reloadResult.ok){
   const saved=(reloadResult.entries||[]).find(e=>e.id===pendingOp.docId);
   const savedAt=saved?clockTimeLabel(openEntryId?saved.exitAt:saved.entryAt):"";
   if(openEntryId&&document.getElementById("employeeClockDone")){
    // O check verde já confirma a saída; só vibra para dar retorno no celular.
    showFeedback("");
    try{if(navigator.vibrate)navigator.vibrate(120);}catch(e){}
    playPlim("ponto");
    release();return;
   }
   showFeedback(openEntryId?("✓ Saída registrada"+(savedAt&&savedAt!=="—"?" às "+savedAt:"")+". Bom descanso!"):("✓ Entrada registrada"+(savedAt&&savedAt!=="—"?" às "+savedAt:"")+". Bom trabalho!"),true);
   playPlim("ponto");
   if(!openEntryId&&saved)announcePunctuality(employeeId,saved,savedAt);
   release();return;
  }
  ++clockRenderGeneration;
  showFeedback(openEntryId?"Saída registrada com sucesso, mas não consegui atualizar a tela. Atualize a página para conferir o histórico.":"Entrada registrada com sucesso, mas não consegui atualizar a tela. Atualize a página para conferir o histórico.",true);
  const actions=document.getElementById("employeeClockActions");
  if(actions){
   actions.innerHTML='<button class="btn btn-outline" id="reloadEmployeeClock" type="button">Atualizar tela</button>';
   const btn=document.getElementById("reloadEmployeeClock");
   if(btn)btn.addEventListener("click",()=>loadEmployeeClock(employeeId));
  }
  release();return;
 }catch(err){
  console.error("RH Città - erro ao registrar ponto:",err);
  if(phase==="gps"){
   showFeedback(clockKnownPortugueseMessage(err)||"Não foi possível registrar o ponto. Tente novamente.");
   release();return;
  }
  if(phase==="pre-read"){
   if(!err.code&&err.message==="Já existe uma entrada em aberto. Atualize a tela."&&await explainRejectedClockEntry(employeeId)){release();return;}
   if(!err.code){showFeedback(clockKnownPortugueseMessage(err)||"Não foi possível registrar o ponto. Tente novamente.");}
   else if(CLOCK_DEFINITIVE_WRITE_CODES.has(err.code)){showFeedback(clockWriteErrorMessage(err));}
   else{
    const isNetwork=CLOCK_AMBIGUOUS_CODES.has(err.code)||err.code==="local-timeout"||(typeof navigator!=="undefined"&&navigator.onLine===false);
    showFeedback(isNetwork?"Sem conexão ou falha de comunicação. Não foi possível confirmar o registro do seu ponto. Verifique a internet e tente novamente.":"Não foi possível registrar o ponto. Tente novamente.");
   }
   release();return;
  }
  if(phase==="write"){
   if(err&&err.code&&CLOCK_DEFINITIVE_WRITE_CODES.has(err.code)&&pendingOp){
    const rec=await reconcileClockOperation(pendingOp);
    if(rec.outcome==="applied-closed"){
     const whenIn=rec.data?clockTimeLabel(rec.data.entryAt):"—";
     const whenOut=rec.data?clockTimeLabel(rec.data.exitAt):"—";
     clearClockPendingOp(pendingOp);clockPendingOp=null;clockAmbiguousOp=null;
     await loadEmployeeClock(employeeId,{silent:true}).catch(()=>{});
     showFeedback("Entrada já registrada às "+whenIn+" e expediente já encerrado às "+whenOut+". A gravação foi confirmada.",true);
     release();return;
    }
    if(rec.outcome==="applied"){
     const when=rec.data?clockTimeLabel(pendingOp.type==="exit"?rec.data.exitAt:rec.data.entryAt):"—";
     clearClockPendingOp(pendingOp);clockPendingOp=null;clockAmbiguousOp=null;
     await loadEmployeeClock(employeeId,{silent:true}).catch(()=>{});
     showFeedback(pendingOp.type==="exit"?("Saída já registrada às "+when+". A gravação foi confirmada."):("Entrada já registrada às "+when+". A gravação foi confirmada."),true);
     release();return;
    }
    if(rec.outcome==="not-applied"){
     clearClockPendingOp(pendingOp);clockPendingOp=null;clockAmbiguousOp=null;
     if(pendingOp.type==="entry"&&err.code==="permission-denied"&&await explainRejectedClockEntry(employeeId)){release();return;}
     showFeedback(clockWriteErrorMessage(err));
     await loadEmployeeClock(employeeId,{silent:true}).catch(()=>{});
     release();return;
    }
   }
   clockAmbiguousOp=pendingOp;
   clockPendingOp=pendingOp;
   showFeedback(CLOCK_AMBIGUOUS_MESSAGE,"warning");
   renderClockVerifyButton(employeeId);
   return;
  }
  showFeedback("Não foi possível registrar o ponto. Tente novamente.");
  release();return;
 }
}
async function linkEmployeeByEmail(user){
 const email=String(user.email||"").trim().toLowerCase();
 if(!email||user.emailVerified!==true)return null;
 const matches=await getDocs(query(collection(db,"employees"),where("email","==",email)));
 const available=matches.docs.filter(d=>d.data().status==="active"&&!d.data().linkedUid);
 if(available.length!==1)return null;
 const employeeDoc=available[0],employeeId=employeeDoc.id,linkRef=doc(db,"employee_auth_links",user.uid),employeeRef=doc(db,"employees",employeeId);
 await runTransaction(db,async tx=>{
  const [linkSnap,employeeSnap]=await Promise.all([tx.get(linkRef),tx.get(employeeRef)]);
  if(linkSnap.exists())throw new Error("Esta conta Google já está vinculada a um cadastro.");
  if(!employeeSnap.exists())throw new Error("Cadastro não encontrado.");
  const data=employeeSnap.data();
  if(data.status!=="active"||data.linkedUid||String(data.email||"").trim().toLowerCase()!==email)throw new Error("O cadastro não está disponível para vinculação.");
  tx.update(employeeRef,{linkedUid:user.uid,linkedEmail:email,updatedAt:serverTimestamp()});
  tx.set(linkRef,{employeeId,linkedAt:serverTimestamp()});
 });
 const profileSnap=await getDoc(employeeRef);
 return profileSnap.exists()?{id:employeeId,profile:profileSnap.data()}:null;
}
async function resolveEmployee(user){
 const link=await getDoc(doc(db,'employee_auth_links',user.uid));
 if(link.exists()){const id=link.data().employeeId;const profile=await getDoc(doc(db,'employees',id));if(profile.exists())return {id:id,profile:profile.data()};}
 const legacy=await getDoc(doc(db,'employees',user.uid));
 return legacy.exists()?{id:user.uid,profile:legacy.data()}:null;
}
async function checkAccess(user){
  try{
    const adminSnap=await getDoc(doc(db,"admins",user.uid));
    if(adminSnap.exists()&&adminSnap.data().active===true){currentAdmin=true;renderAdmin();return;}
    currentAdmin=false;
    if(!(await privacyAccepted(user))){renderPrivacyConsent(user);return;}
    const employee=await resolveEmployee(user);
    if(employee&&employee.profile.status==='inactive'){renderInactiveEmployee(user,employee.profile);return;}
    if(employee&&employee.profile.status==='active'){
      renderEmployeeHome(user,employee.profile,employee.id);
      return;
    }
    // Um primeiro acesso pode ter criado um perfil provisório pendente pelo UID.
    // Antes de exibir a pendência, tenta vincular a conta ao cadastro ativo existente pelo e-mail verificado.
    const linked=await linkEmployeeByEmail(user);
    if(linked){renderEmployeeHome(user,linked.profile,linked.id);return;}
    if(employee){renderPending(user,employee.profile);return;}
    renderRegistration(user);
  }catch(error){
    console.error("RH Città - erro ao verificar acesso:",error);
    renderError(user);
  }
}
let navListenerAttached=false;
function renderAdmin(){
  shell.innerHTML=`
    <aside class="sidebar" id="sidebar">
      <a class="brand" href="#" data-view="dashboard"><span class="brand-mark">C</span><span><strong>CITTÀ</strong><small>GESTÃO DE PESSOAS</small></span></a>
      <div class="side-label">GESTÃO</div>
      <nav class="main-nav" aria-label="Navegação principal">
        <button class="nav-item active" data-view="dashboard">◫　Hoje</button>
        <button class="nav-item" data-view="painel">▥　Dashboard</button>
        <button class="nav-item" data-view="availability">▦　Escala</button>
        <button class="nav-item" data-view="checklists">☑　Checklists</button>
        <button class="nav-item" data-view="academia">🎓　Academia</button>
        <button class="nav-item" data-view="compras">🛒　Lista de compras</button>
        <button class="nav-item" data-view="timeclock">◷　Ponto</button>
        <button class="nav-item" data-view="payments">▤　Pagamentos</button>
        <button class="nav-item" data-view="employees">♙　Equipe</button>
        <button class="nav-item" data-view="goals">◎　Metas coletivas</button>
        <button class="nav-item" data-view="reservations">▣　Reservas</button>
      </nav>
      <div class="side-label side-label-more">MAIS</div>
      <nav class="main-nav" aria-label="Outras telas">
        <button class="nav-item" data-view="recruitment">♧　Banco de talentos</button>
        <button class="nav-item" data-view="feedback">♡　Sugestões e reclamações</button>
      </nav>
      <div class="sidebar-bottom"><div class="side-label">SISTEMA</div><div class="security-note"><span class="lock-dot"></span><span><b>Administrador autenticado</b><small>Acesso autorizado pelo Firebase</small></span></div><button class="text-button" id="logoutBtn">Sair da conta</button><div class="sidebar-foot">RH Città • gestão de pessoas</div></div>
    </aside>
    <main class="main-area"><header class="topbar"><button class="menu-toggle" id="menuToggle" aria-label="Abrir menu">☰</button><div class="breadcrumb"><a class="breadcrumb-home" href="#" data-view="dashboard" title="Voltar para Hoje">Città</a> <span>/</span> <b id="breadcrumbCurrent">Hoje</b></div><div class="top-actions"><span class="today" id="todayLabel"></span><div class="avatar">RC</div><button class="emp-logout top-logout" id="topLogoutBtn" type="button" aria-label="Sair da conta">Sair</button></div></header><section class="content" id="appContent"></section><footer class="footer">CITTÀ BOTECO DE VINHOS • RH CITTÀ</footer></main><div class="mobile-overlay" id="mobileOverlay"></div>`;
  bindDashboard();
  setToday();
  document.getElementById("logoutBtn").addEventListener("click",()=>confirmLogout());
  document.getElementById("topLogoutBtn").addEventListener("click",()=>confirmLogout());
  if(!navListenerAttached){document.addEventListener("click",handleNavigation);navListenerAttached=true;}
  document.getElementById("menuToggle").addEventListener("click",()=>{document.getElementById("sidebar").classList.add("open");document.getElementById("mobileOverlay").classList.add("show");});
  document.getElementById("mobileOverlay").addEventListener("click",closeMenu);
}
// Aniversário "DD/MM": usa o campo antigo birthday ou deriva da data de nascimento (AAAA-MM-DD).
function birthdayLabel(x){if(/^\d{2}\/\d{2}$/.test(x?.birthday||""))return x.birthday;const m=/^\d{4}-(\d{2})-(\d{2})/.exec(x?.birthDate||"");return m?m[2]+"/"+m[1]:"";}
// Backup sob demanda (só RH): baixa um .json com todas as coleções. Custa uma leitura por
// documento, então é para usar de vez em quando (ex.: uma vez por mês), não todo dia.
const BACKUP_COLLECTIONS=["absence_notices","checklist_templates","checklist_items","gamificationEvents","gamificationProfiles","gamificationLevelUps","missing_items","employees","employee_private","employee_auth_links","admins","time_entries","time_entry_locks","time_entry_deletions","daily_payments","pay_adjustments","service_nights","service_shares","goals","goal_public","goal_bonus_payments","goal_bonus_rules","shifts","availability","calendar_daily_events","employee_feedback","recruitment_candidates","privacy_consents","reservations","reservation_day_settings","reservation_public","reservation_counts","reservation_calendar_counts","payroll_entries","payroll_closures","gamificationTips","team_message"];
function backupValue(value){if(value===null||value===undefined)return value;if(typeof value.toDate==="function")return value.toDate().toISOString();if(Array.isArray(value))return value.map(backupValue);if(typeof value==="object"){const out={};Object.entries(value).forEach(([k,v])=>out[k]=backupValue(v));return out;}return value;}
async function buildBackup(){
 const data={exportedAt:new Date().toISOString(),exportedBy:auth.currentUser?.email||auth.currentUser?.uid||"",collections:{}},failed=[];let total=0;
 for(const name of BACKUP_COLLECTIONS){try{const snap=await getDocs(collection(db,name));data.collections[name]=snap.docs.map(d=>({id:d.id,...backupValue(d.data())}));total+=snap.size;}catch(error){console.warn("Backup: sem acesso a",name,error);failed.push(name);}}
 return {json:JSON.stringify(data,null,1),total,failed,fileName:`rh-citta-backup-${todayKey()}.json`};
}
async function exportBackup(){
 const button=document.getElementById("exportBackup"),message=document.getElementById("backupMessage");if(!button)return;
 button.disabled=true;button.textContent="Exportando...";if(message)message.textContent="";
 try{
  const {json,total,failed,fileName}=await buildBackup();
  const blob=new Blob([json],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=fileName;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
  if(message)message.textContent=`Backup baixado: ${total} registros.`+(failed.length?` Sem acesso a: ${failed.join(", ")}.`:" Guarde o arquivo no Drive ou no computador.");
 }catch(error){console.error(error);if(message)message.textContent="Não foi possível gerar o backup: "+(error.message||error);}
 finally{button.disabled=false;button.textContent="Exportar dados (backup)";}
}
// Backup no Google Drive: login Google só com o escopo drive.file (o app enxerga apenas
// os arquivos e a pasta que ele mesmo criou). Nada é salvo automaticamente; só ao clicar.
const GOOGLE_DRIVE_SCOPE="https://www.googleapis.com/auth/drive.file",BACKUP_DRIVE_FOLDER="RH Città - Backups";
let googleDriveTokenClient=null,googleDriveToken=null;
function requestGoogleDriveToken(){
 return new Promise((resolve,reject)=>{
  if(!window.google?.accounts?.oauth2){reject(new Error("A biblioteca de autenticação do Google não carregou. Atualize a página e tente novamente."));return;}
  if(googleDriveToken){resolve(googleDriveToken);return;}
  const handlers={resolve,reject};
  if(!googleDriveTokenClient)googleDriveTokenClient=window.google.accounts.oauth2.initTokenClient({client_id:GOOGLE_CALENDAR_CLIENT_ID,scope:GOOGLE_DRIVE_SCOPE,
   callback:response=>{if(response.error){googleDriveToken=null;googleDriveTokenClient._h.reject(new Error(response.error_description||response.error));return;}googleDriveToken=response.access_token;setTimeout(()=>{googleDriveToken=null;},(Number(response.expires_in)||3000)*1000-60000);googleDriveTokenClient._h.resolve(googleDriveToken);},
   error_callback:error=>googleDriveTokenClient._h.reject(new Error(error.message||"Não foi possível abrir a autorização do Google."))});
  googleDriveTokenClient._h=handlers;
  googleDriveTokenClient.requestAccessToken({prompt:""});
 });
}
async function googleDriveFetch(url,options={}){
 const response=await fetch(url,{...options,headers:{"Authorization":"Bearer "+googleDriveToken,...(options.headers||{})}});
 const data=await response.json().catch(()=>({}));
 if(!response.ok){if(response.status===401)googleDriveToken=null;const msg=data.error?.message||("Erro na API do Google Drive ("+response.status+").");throw new Error(/has not been used|is disabled|accessNotConfigured/i.test(msg)?"A API do Google Drive ainda não está ativada no Google Cloud (veja o passo a passo).":msg);}
 return data;
}
async function backupDriveFolderId(){
 const q=encodeURIComponent(`name='${BACKUP_DRIVE_FOLDER}' and mimeType='application/vnd.google-apps.folder' and trashed=false`);
 const found=await googleDriveFetch(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)&spaces=drive`);
 if(found.files?.length)return found.files[0].id;
 const created=await googleDriveFetch("https://www.googleapis.com/drive/v3/files?fields=id",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({name:BACKUP_DRIVE_FOLDER,mimeType:"application/vnd.google-apps.folder"})});
 return created.id;
}
async function saveBackupToDrive(){
 const button=document.getElementById("saveBackupDrive"),message=document.getElementById("backupMessage");if(!button)return;
 button.disabled=true;button.textContent="Conectando ao Google...";if(message)message.textContent="";
 try{
  await requestGoogleDriveToken();
  button.textContent="Gerando backup...";
  const {json,total,failed,fileName}=await buildBackup();
  button.textContent="Enviando ao Drive...";
  const folderId=await backupDriveFolderId(),boundary="rhcitta"+Date.now();
  const body=`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({name:fileName,parents:[folderId],mimeType:"application/json"})}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${json}\r\n--${boundary}--`;
  const file=await googleDriveFetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,webViewLink",{method:"POST",headers:{"Content-Type":`multipart/related; boundary=${boundary}`},body});
  if(message)message.innerHTML=`Backup salvo no Drive (pasta "${escapeHtml(BACKUP_DRIVE_FOLDER)}"): ${total} registros.`+(failed.length?` Sem acesso a: ${escapeHtml(failed.join(", "))}.`:"")+(file.webViewLink?` <a href="${escapeHtml(file.webViewLink)}" target="_blank" rel="noopener">Abrir no Drive</a>`:"");
 }catch(error){console.error(error);if(message)message.textContent="Não foi possível salvar no Drive: "+(error.message||error);}
 finally{button.disabled=false;button.textContent="Salvar backup no Drive";}
}
// Visão geral = rotina do dia: quem está trabalhando, escala de hoje, cadastros para aprovar,
// e o fechamento da noite (taxa + pagar) na mesma tela.
function nightLabel(day){const d=new Date(day+"T12:00:00");const w=d.toLocaleDateString("pt-BR",{weekday:"long"});return w.charAt(0).toUpperCase()+w.slice(1)+", "+d.toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"});}
function dashboardTemplate(){
 const night=workDayKeyAt();
 return `<div class="welcome-row"><div><div class="eyebrow">ROTINA DO DIA</div><h1>Hoje</h1><p class="muted">Noite de ${escapeHtml(nightLabel(night))}${night!==todayKey()?" (até as 6h vale a noite anterior)":""}.</p></div><div><button class="btn btn-outline" id="refreshDashboard" type="button">Atualizar</button></div></div>
 <div id="dashAbsences"></div>
 <div id="dashWeather"></div>
 <div class="stats-grid today-grid">
  <article class="stat-card"><div class="stat-top"><span>Trabalhando agora</span><span>◷</span></div><strong id="dashWorking">—</strong><small id="dashWorkingNames">&nbsp;</small></article>
  <article class="stat-card"><div class="stat-top"><span>Escala da noite</span><span>▦</span></div><strong id="dashShifts">—</strong><small id="dashShiftsDetail">&nbsp;</small></article>
  <article class="stat-card"><div class="stat-top"><span>Cadastros para aprovar</span><span>♙</span></div><strong id="dashPendingCount">—</strong><small>Aprove aqui embaixo</small></article>
  <article class="stat-card"><div class="stat-top"><span>Meta do mês</span><span>◎</span></div><strong id="dashGoal">—</strong><small>Percentual atingido</small></article>
 </div>
 <div id="dashApprovals"></div>
 <div id="dashChecklistReview"></div>
 <div id="dashShopping"></div>
 <div class="dash-step"><span class="dash-step-n">1</span><div><b>Lançar a taxa de serviço da noite</b><small>Confira quem trabalhou e se alguém esqueceu de marcar a saída.</small></div></div>
 <div id="dashService"></div>
 <div class="dash-step"><span class="dash-step-n">2</span><div><b>Pagar</b><small>Copie o PIX, faça a transferência no banco e marque como pago.</small></div></div>
 <div id="dashPay"></div>
 <details class="panel dash-more"><summary>Mais: aniversários, mensagens da equipe e backup</summary>
  <div class="dashboard-grid"><article><div class="eyebrow">PRÓXIMOS ANIVERSÁRIOS</div><div id="dashBirthdays"><p class="muted">Carregando...</p></div></article><article><div class="eyebrow">PENDÊNCIAS</div><div id="dashPending"><p class="muted">Carregando...</p></div></article></div>
  <div class="dash-backup"><button class="btn btn-outline" id="saveBackupDrive" type="button" title="Salva uma cópia de todos os dados numa pasta do seu Google Drive">Salvar backup no Drive</button> <button class="btn btn-outline" id="exportBackup" type="button" title="Baixa uma cópia de todos os dados em um arquivo .json">Exportar dados (backup)</button><p class="muted" id="backupMessage" role="status"></p></div>
 </details>`;
}
function bindDashboard(){
 const content=document.getElementById("appContent");
 content.innerHTML=dashboardTemplate();
 const source=document.createElement("template");source.innerHTML=legacyPayrollMarkup();
 const service=source.content.querySelector("#serviceForm")?.closest(".panel");
 if(service){service.querySelector(".eyebrow")?.remove();service.querySelector("h2")?.remove();document.getElementById("dashService").append(service);}
 document.getElementById("dashPay").append(payScreenTemplate());
 document.getElementById("refreshDashboard").addEventListener("click",()=>{loadDashboard();loadServiceTeamForDate();loadPayScreen();loadDashWeather(true);});
 document.getElementById("exportBackup").addEventListener("click",exportBackup);
 document.getElementById("saveBackupDrive").addEventListener("click",saveBackupToDrive);
 document.getElementById("dashAbsences").addEventListener("click",event=>{
  const one=event.target.closest("[data-absence-seen]");if(one){markAbsencesSeen([one.dataset.absenceSeen],one);return;}
  const all=event.target.closest("[data-absence-seen-all]");if(all)markAbsencesSeen([...document.querySelectorAll("#dashAbsences [data-absence-seen]")].map(b=>b.dataset.absenceSeen),all);
 });
 document.getElementById("dashApprovals").addEventListener("click",async event=>{const b=event.target.closest("[data-dash-approve]");if(!b)return;await approveEmployee(b.dataset.dashApprove,b);loadDashboard();});
 bindServiceForm();bindPayScreen();loadDashboard();loadDashWeather();
}
// Previsão do tempo de Limeira (Open-Meteo, grátis e sem chave). Guarda 30 min no aparelho;
// se a internet falhar, mostra a última previsão salva. Fechada por padrão: o resumo fica no título.
async function loadDashWeather(force=false){
 const box=document.getElementById("dashWeather");if(!box)return;
 const cached=readWeatherCache(localStorage.getItem(WEATHER_CACHE_KEY),Date.now());
 let data=cached?.data,at=cached?.at,stale=false;
 if(cached&&!force&&cached.fresh){renderDashWeather(box,data,at,false);return;}
 if(data)renderDashWeather(box,data,at,false);else box.innerHTML=`<div class="panel dash-weather"><p class="muted">Carregando a previsão do tempo…</p></div>`;
 try{
  const ctrl=new AbortController();const timer=setTimeout(()=>ctrl.abort(),8000);
  const res=await fetch(weatherUrl(),{signal:ctrl.signal});clearTimeout(timer);
  if(!res.ok)throw new Error("HTTP "+res.status);
  data=await res.json();at=Date.now();
  try{localStorage.setItem(WEATHER_CACHE_KEY,writeWeatherCache(data,at));}catch{}
 }catch(e){console.warn("RH Città - previsão do tempo:",e?.message||e);stale=true;}
 if(document.getElementById("dashWeather")!==box)return;
 if(data)renderDashWeather(box,data,at,stale);else box.innerHTML="";
}
function renderDashWeather(box,data,at,stale){
 const nowIso=saoPauloIso();let f=buildForecast(data,workDayKeyAt(),nowIso);
 // Depois da 1h a noite acabou: mostra o dia que começa.
 if(f?.tonightOver)f=buildForecast(data,nowIso.slice(0,10),nowIso)||f;
 if(!f){box.innerHTML="";return;}
 const t=f.today,n=f.tonight;
 const rain=(prob,mm)=>`${prob}%${mm>=0.1?" · "+String(mm).replace(".",",")+" mm":""}`;
 const head=n?`${weatherIcon(n.code,true)} <b>Hoje à noite: ${rainLabel(n.level)}</b>`:`${t.icon} <b>Hoje: ${rainLabel(t.level)}</b>`;
 const sub=n?`${rain(n.prob,n.mm)}${n.peakHour!==null&&n.prob>=30?" · mais chance às "+n.peakHour+"h":""} · ${n.tempMin===n.tempMax?n.tempMax+"°":n.tempMax+"°–"+n.tempMin+"°"}`:`${rain(t.prob,t.mm)} · ${t.tempMax}° / ${t.tempMin}°`;
 const level=n?n.level:t.level;
 const hours=f.tonightHours.map(h=>`<li class="w-${rainLevelClass(h.prob,h.mm)}"><span>${String(h.hour).padStart(2,"0")}h</span><i>${weatherIcon(h.code,true)}</i><b>${Math.round(h.temp)}°</b><small>${h.prob}%</small></li>`).join("");
 const week=f.week.map(d=>`<li class="w-${d.level}"><span class="wd">${d.weekday} <small>${d.label}</small></span><i>${d.icon}</i><span class="wt">${d.tempMax}° <small>${d.tempMin}°</small></span><span class="wr">${rain(d.prob,d.mm)}</span><span class="wn" title="Chance de chuva das 17h à 1h">${d.evening?"noite "+d.evening.prob+"%":""}</span></li>`).join("");
 const when=at?new Date(at).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit",timeZone:"America/Sao_Paulo"}):"";
 box.innerHTML=`<details class="panel dash-weather w-${level}"><summary><span class="w-head">${head}<small>${sub}</small></span><span class="w-more">Semana ›</span></summary>
  <div class="w-body">
   <p class="w-today">Hoje (dia todo): ${t.icon} ${t.tempMax}° / ${t.tempMin}° · chuva ${rain(t.prob,t.mm)}</p>
   ${hours?`<div class="eyebrow">ESTA NOITE, HORA A HORA</div><ul class="w-hours">${hours}</ul>`:""}
   <div class="eyebrow">PRÓXIMOS DIAS</div><ul class="w-week">${week}</ul>
   <p class="muted w-src">${escapeHtml(f.place)} · ${stale?"sem internet, previsão das ":"atualizada às "}${when} · dados <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>. “noite” = chance de chuva das 17h à 1h.</p>
  </div></details>`;
}
function rainLevelClass(prob,mm){return prob>=60||mm>=2?"likely":prob>=30||mm>=0.3?"maybe":"none";}
// Tarefas do checklist esperando aprovação (o XP só entra quando o RH aprova). Uma consulta só.
// Lista de compras da equipe: quantos itens esperam compra (uma consulta).
async function loadDashShopping(){
 const box=document.getElementById("dashShopping");if(!box)return;
 try{
  const n=await countShoppingOpen();
  box.innerHTML=n?`<button type="button" class="panel dash-ck-review" data-view="compras"><span>🛒</span><div><b>${n} ${n===1?"item":"itens"} na lista de compras</b><small>A equipe anotou o que está faltando</small></div><i>›</i></button>`:"";
 }catch(e){console.warn("RH Città - lista de compras:",e?.code||e);box.innerHTML="";}
}
async function loadDashChecklistReview(){
 const box=document.getElementById("dashChecklistReview");if(!box)return;
 try{
  const snap=await getDocs(query(collection(db,"checklist_items"),where("status","==","awaiting_review")));
  const people=new Set(snap.docs.map(d=>d.data().employeeId));
  box.innerHTML=snap.size?`<button type="button" class="panel dash-ck-review" data-view="checklists"><span>☑</span><div><b>${snap.size} tarefa${snap.size===1?"":"s"} do checklist para aprovar</b><small>${people.size} pessoa${people.size===1?"":"s"} · o XP só entra quando você aprova</small></div><i>›</i></button>`:"";
 }catch(e){console.warn("RH Città - checklist para aprovar:",e?.code||e);box.innerHTML="";}
}
async function loadDashboard(){
 const set=(id,value)=>{const el=document.getElementById(id);if(el)el.textContent=value;};
 const night=workDayKeyAt();
 try{
  const [employees,openEntries,shifts,goal,feedback]=await Promise.all([
   getDocs(collection(db,"employees")),
   getDocs(query(collection(db,"time_entries"),where("exitAt","==",null))),
   getDocs(query(collection(db,"shifts"),where("date","==",night))),
   getDoc(doc(db,"goal_public",currentMonthKey())),
   getDocs(query(collection(db,"employee_feedback"),where("status","==","open")))
  ]);
  const people=employees.docs.map(d=>({id:d.id,...d.data()}));
  people.forEach(p=>employeeCache.set(p.id,p));
  const names=Object.fromEntries(people.map(p=>[p.id,p.fullName||"Freelancer"]));
  const working=openEntries.docs.map(d=>d.data()).filter(e=>e.entryAt&&!e.exitAt);
  set("dashWorking",working.length);
  set("dashWorkingNames",working.length?working.map(e=>(e.employeeName||names[e.employeeId]||"Freelancer").split(/\s+/)[0]+" "+clockTimeLabel(e.entryAt)).join(" • "):"Ninguém com ponto aberto");
  const night_shifts=shifts.docs.map(d=>d.data()).filter(s=>s.status!=="cancelled");
  const confirmed=night_shifts.filter(s=>s.responseStatus==="confirmed").length,declined=night_shifts.filter(s=>s.responseStatus==="declined").length,pendingResp=night_shifts.length-confirmed-declined;
  set("dashShifts",night_shifts.length);
  set("dashShiftsDetail",night_shifts.length?[confirmed+" confirmado(s)",pendingResp?pendingResp+" sem resposta":"",declined?declined+" não vai(ão)":""].filter(Boolean).join(" • "):"Ninguém escalado");
  set("dashGoal",goal.exists()?Number(goal.data().percent||0).toLocaleString("pt-BR",{maximumFractionDigits:1})+"%":"—");
  const pending=people.filter(p=>p.status==="pending").sort((a,b)=>(a.fullName||"").localeCompare(b.fullName||"","pt-BR"));
  set("dashPendingCount",pending.length);
  loadDashChecklistReview();loadDashShopping();loadDashAbsences(names);
  const approvals=document.getElementById("dashApprovals");
  if(approvals)approvals.innerHTML=pending.length?`<div class="panel dash-approvals"><div class="eyebrow">CADASTROS PARA APROVAR</div>${pending.map(p=>`<div class="dash-approve-row"><div><b>${escapeHtml(p.fullName||"Sem nome")}</b><small>${escapeHtml([p.phone,p.email].filter(Boolean).join(" • "))}</small></div><button class="btn btn-dark btn-small" type="button" data-dash-approve="${escapeHtml(p.id)}">Aprovar</button></div>`).join("")}<small class="muted">Ao aprovar, o app pede o valor da hora. Para recusar ou editar, use Equipe.</small></div>`:"";
  const active=people.filter(x=>x.status==="active");
  const birthdays=active.map(x=>({name:x.fullName||"Freelancer",birthday:birthdayLabel(x)})).filter(x=>/^\d{2}\/\d{2}$/.test(x.birthday)).map(x=>({...x,sort:x.birthday.slice(3)+x.birthday.slice(0,2)})).sort((a,b)=>a.sort.localeCompare(b.sort));
  const today=todayKey(),todaySort=today.slice(5,7)+today.slice(8,10);
  const upcoming=[...birthdays.filter(x=>x.sort>=todaySort),...birthdays.filter(x=>x.sort<todaySort)].slice(0,5);
  const birthEl=document.getElementById("dashBirthdays");
  if(birthEl)birthEl.innerHTML=upcoming.length?upcoming.map(x=>`<article class="agenda-row"><b>${escapeHtml(x.name)}</b><small>${x.birthday}</small></article>`).join(""):'<p class="muted">Nenhum aniversário cadastrado.</p>';
  const pendingEl=document.getElementById("dashPending");
  if(pendingEl)pendingEl.innerHTML=`<p>${feedback.size} mensagem(ns) da equipe para ler.</p><button class="btn btn-outline" type="button" data-view="feedback">Abrir mensagens</button>`;
 }catch(error){
  console.error("Falha no painel:",error);
  ["dashWorking","dashShifts","dashPendingCount","dashGoal"].forEach(id=>set(id,"—"));
 }
}
// --- Dashboard: visão do período (custo da equipe, pago x em aberto, horas, faturamento e meta) ---
// Lê só o período escolhido: ponto, pagamentos do dia, taxa das noites, equipe e 1 doc da meta.
function painelTemplate(){
 return `<div class="welcome-row"><div><div class="eyebrow">VISÃO DO PERÍODO</div><h1>Dashboard</h1><p class="muted">Quanto a equipe custou, o que já foi pago e como foram as noites.</p></div></div>
 <div class="panel painel-toolbar"><div class="pay-quick" role="group" aria-label="Período"><button class="btn btn-outline" type="button" data-painel-range="week">7 dias</button><button class="btn btn-outline" type="button" data-painel-range="month">Este mês</button><button class="btn btn-outline" type="button" data-painel-range="last">Mês passado</button></div><details class="pay-more"><summary>Outro período</summary><div class="pay-period"><label>De<input id="painelFrom" type="date"></label><label>Até<input id="painelTo" type="date"></label></div></details></div>
 <div id="painelBody"><p class="muted">Carregando...</p></div>`;
}
function bindPainel(){
 document.querySelectorAll("[data-painel-range]").forEach(b=>b.addEventListener("click",()=>setPainelRange(b.dataset.painelRange)));
 ["painelFrom","painelTo"].forEach(id=>document.getElementById(id).addEventListener("change",()=>{document.querySelectorAll("[data-painel-range]").forEach(b=>b.classList.remove("is-active"));loadPainel();}));
 document.getElementById("painelBody").addEventListener("click",event=>{const bar=event.target.closest("[data-painel-night]");if(!bar)return;document.querySelectorAll(".painel-col.is-active").forEach(x=>x.classList.remove("is-active"));bar.classList.add("is-active");const detail=document.getElementById("painelNightDetail");if(detail)detail.innerHTML=painelNightDetail(painelState.nights.find(n=>n.date===bar.dataset.painelNight));});
 setPainelRange("month");
}
function setPainelRange(kind){
 const today=todayKey();let from=today.slice(0,8)+"01",to=today;
 if(kind==="week")from=addDaysKey(today,-6);
 if(kind==="last"){to=addDaysKey(today.slice(0,8)+"01",-1);from=to.slice(0,8)+"01";}
 document.getElementById("painelFrom").value=from;document.getElementById("painelTo").value=to;
 document.querySelectorAll("[data-painel-range]").forEach(b=>b.classList.toggle("is-active",b.dataset.painelRange===kind));
 loadPainel();
}
let painelState=null;
async function loadPainel(){
 const body=document.getElementById("painelBody"),from=document.getElementById("painelFrom")?.value,to=document.getElementById("painelTo")?.value;
 if(!body)return;
 if(!from||!to||from>to){body.innerHTML='<p class="form-error">Confira o período.</p>';return;}
 body.innerHTML='<p class="muted">Calculando...</p>';
 try{
  const month=to.slice(0,7);
  const [clockSnap,paySnap,nightSnap,employeeSnap,goalSnap,adjSnap]=await Promise.all([
   getDocs(clockEntriesRangeQuery(from,to)),
   getDocs(query(collection(db,"daily_payments"),where("date",">=",from),where("date","<=",to))),
   getDocs(query(collection(db,"service_nights"),where("date",">=",from),where("date","<=",to))),
   getDocs(collection(db,"employees")),
   getDoc(doc(db,"goals",month)),
   getDocs(query(collection(db,"pay_adjustments"),where("date",">=",from),where("date","<=",to)))
  ]);
  const shifts=clockSnap.docs.map(d=>d.data()).filter(e=>e.entryAt&&(e.employeeId||e.uid)).map(e=>({employeeId:e.employeeId||e.uid,name:e.employeeName,day:clockEntryDayKey(e.entryAt),minutes:e.exitAt?clockDurationMinutes(e.entryAt,e.exitAt):null})).filter(s=>s.day>=from&&s.day<=to);
  const nights=nightSnap.docs.map(d=>d.data());
  const people=buildPayDays({shifts,payments:paySnap.docs.map(d=>d.data()),nights,adjustments:adjSnap.docs.map(d=>({id:d.id,...d.data()})),employees:employeeSnap.docs.map(d=>({id:d.id,...d.data()})),specialDay:await specialDayResolver()});
  painelState={from,to,month,goal:goalSnap.exists()?goalSnap.data():null,...buildDashboard({people,nights})};
  renderPainel();
 }catch(error){console.error("Erro no dashboard:",error);body.innerHTML='<p class="form-error">Não foi possível montar o dashboard. Verifique a conexão e tente novamente.</p>';}
}
function painelHours(mins){return clockFormatMinutes(mins||0);}
function painelNightDetail(n){
 if(!n)return "";
 return `<b>${escapeHtml(nightLabel(n.date))}</b><span>${n.people} ${n.people===1?"pessoa":"pessoas"} • ${painelHours(n.minutes)} • equipe ${money(n.teamCost)}</span><span>${n.fee?"Faturamento estimado "+money(n.revenue)+" (taxa "+money(n.fee)+")":"Taxa da noite não lançada"}</span>`;
}
function painelGoalMarkup(goal,month){
 const [y,m]=month.split("-").map(Number),label=new Date(y,m-1,1).toLocaleDateString("pt-BR",{month:"long"});
 if(!goal||!(Number(goal.targetAmount)>0))return `<div class="panel painel-goal"><div class="eyebrow">META DE ${escapeHtml(label.toUpperCase())}</div><p class="muted">Nenhuma meta cadastrada para este mês. <button class="text-button" type="button" data-view="goals">Cadastrar meta</button></p></div>`;
 const g=goalMetrics(goal);
 return `<div class="panel painel-goal"><div class="eyebrow">META DE ${escapeHtml(label.toUpperCase())}</div><div class="painel-goal-row"><strong>${g.percent.toLocaleString("pt-BR",{maximumFractionDigits:1})}%</strong><span>${money(g.realized)} de ${money(g.target)}${g.remaining>0?" • faltam "+money(g.remaining):" • meta batida 🎯"}</span></div><div class="goal-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(g.bar)}"><span style="width:${g.bar}%"></span></div></div>`;
}
function renderPainel(){
 const body=document.getElementById("painelBody"),s=painelState;if(!body||!s)return;
 const t=s.totals;
 if(!s.nights.length&&!t.teamCost){body.innerHTML=painelGoalMarkup(s.goal,s.month)+'<div class="panel"><p class="pay-empty">Nenhum turno ou taxa neste período.</p></div>';return;}
 const paidPct=t.teamCost>0?Math.round((t.paid/t.teamCost)*100):0;
 const tiles=`<div class="painel-hero"><span>Custo da equipe no período</span><b>${money(t.teamCost)}</b><small>Horas ${money(t.hourAmount)} + taxa ${money(t.serviceAmount)} • sem o bônus da meta</small><div class="painel-split" aria-hidden="true"><i style="width:${paidPct}%"></i></div><div class="painel-split-legend"><span><i class="dot-paid"></i>Pago ${money(t.paid)}</span><span><i class="dot-open"></i>Em aberto ${money(t.open)}</span></div></div>
 <div class="painel-tiles">
  <article class="painel-tile"><span>Horas trabalhadas</span><b>${painelHours(t.minutes)}</b><small>${t.nightsWorked} ${t.nightsWorked===1?"noite":"noites"} • ${t.people} ${t.people===1?"pessoa":"pessoas"}</small></article>
  <article class="painel-tile"><span>Custo médio por noite</span><b>${money(t.avgCostPerNight)}</b><small>${t.avgPeoplePerNight.toLocaleString("pt-BR")} pessoas por noite</small></article>
  <article class="painel-tile"><span>Faturamento estimado</span><b>${t.fee?money(t.revenue):"—"}</b><small>${t.fee?"Taxa de 10% lançada: "+money(t.fee):"Lance a taxa das noites"}</small></article>
  <article class="painel-tile"><span>Horas sobre o faturamento</span><b>${t.hourCostPercent===null?"—":t.hourCostPercent.toLocaleString("pt-BR")+"%"}</b><small>Quanto o valor-hora pesa no caixa</small></article>
  <article class="painel-tile painel-tile-tip"><span>Gorjetas</span><b>${money(t.tipAmount)}</b><small>Total lançado no período</small></article>
  <article class="painel-tile painel-tile-deduction"><span>Descontos</span><b>${t.deductionAmount>0?"−":""}${money(t.deductionAmount)}</b><small>Total lançado no período</small></article>
 </div>
 ${t.open>0?`<p class="painel-open">${money(t.open)} ainda a pagar${t.problemDays?" • "+t.problemDays+(t.problemDays===1?" dia com pendência (saída ou valor-hora)":" dias com pendência (saída ou valor-hora)"):""}. <button class="text-button" type="button" data-view="dashboard">Pagar em Hoje</button></p>`:""}`;
 const maxNight=Math.max(...s.nights.map(n=>n.teamCost),1);
 const top=s.nights.reduce((a,n)=>n.teamCost>(a?.teamCost||0)?n:a,null);
 const cols=s.nights.map(n=>`<button type="button" class="painel-col ${n===top?"is-active":""}" data-painel-night="${escapeHtml(n.date)}" title="${escapeHtml(dateLabel(n.date))}: ${money(n.teamCost)}" aria-label="${escapeHtml(dateLabel(n.date))}: equipe ${money(n.teamCost)}"><span class="painel-col-bar" style="height:${Math.max(3,Math.round((n.teamCost/maxNight)*100))}%"></span><small>${n.date.slice(8,10)}</small></button>`).join("");
 const nightsPanel=`<div class="panel"><div class="eyebrow">POR NOITE</div><h2>Custo da equipe em cada noite</h2><p class="muted painel-hint">Toque numa barra para ver os detalhes.</p><div class="painel-cols" style="--n:${s.nights.length}"><div class="painel-cols-max">${money(maxNight)}</div>${cols}</div><div class="painel-night-detail" id="painelNightDetail">${painelNightDetail(top)}</div></div>`;
 const maxMin=Math.max(...s.people.map(p=>p.minutes),1);
 const peoplePanel=`<div class="panel"><div class="eyebrow">POR PESSOA</div><h2>Horas e valores</h2><ul class="painel-bars">${s.people.map(p=>`<li><div class="painel-bar-top"><b>${escapeHtml(p.name)}</b><span>${painelHours(p.minutes)}</span></div><div class="painel-bar-track"><i style="width:${Math.max(2,Math.round((p.minutes/maxMin)*100))}%"></i></div><small>${p.nights} ${p.nights===1?"noite":"noites"} • ${money(p.total)}${p.open>0?" • "+money(p.open)+" em aberto":" • tudo pago"}</small></li>`).join("")}</ul></div>`;
 const maxRev=Math.max(...s.weekdays.map(w=>w.avgRevenue),1);
 const weekPanel=s.weekdays.some(w=>w.avgRevenue>0)?`<div class="panel"><div class="eyebrow">POR DIA DA SEMANA</div><h2>Faturamento médio por noite</h2><p class="muted painel-hint">Ajuda a decidir quantas pessoas escalar em cada dia.</p><ul class="painel-bars">${s.weekdays.map(w=>`<li><div class="painel-bar-top"><b>${w.label}</b><span>${w.avgRevenue?money(w.avgRevenue):"—"}</span></div><div class="painel-bar-track"><i style="width:${Math.max(2,Math.round((w.avgRevenue/maxRev)*100))}%"></i></div><small>${w.nights} ${w.nights===1?"noite":"noites"} • ${w.avgPeople.toLocaleString("pt-BR")} pessoas em média • equipe ${money(w.avgTeamCost)}</small></li>`).join("")}</ul></div>`:"";
 body.innerHTML=tiles+painelGoalMarkup(s.goal,s.month)+nightsPanel+peoplePanel+weekPanel;
}
function currentMonthKey(){
  const now=new Date();
  return now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0");
}
function money(value){
  return new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(Number(value)||0);
}
function goalMetrics(goal){
  const target=Number(goal.targetAmount)||0,realized=Number(goal.realizedAmount)||0;
  const percent=target>0?(realized/target)*100:0;
  return {target,realized,percent,remaining:Math.max(0,target-realized),bar:Math.min(100,Math.max(0,percent))};
}
function goalsTemplate(){
  return `<div class="welcome-row"><div><div class="eyebrow">OBJETIVO COMPARTILHADO</div><h1>Metas coletivas</h1><p class="muted">Acompanhe o resultado mensal e o progresso de toda a equipe.</p></div><span class="demo-tag">VISÍVEL PARA A EQUIPE</span></div>
    <div class="panel goal-editor"><div class="panel-heading"><div><div class="eyebrow">ATUALIZAÇÃO ADMINISTRATIVA</div><h2>Registrar resultado do mês</h2></div></div>
      <form id="goalForm" class="goal-form">
        <div class="goal-fields"><label>Mês de referência<input id="goalMonth" type="month" required value="${currentMonthKey()}"></label><label>Meta do mês (R$)<input id="goalTarget" type="number" min="0.01" step="0.01" required placeholder="0,00"></label><label>Valor realizado (R$)<input id="goalRealized" type="number" min="0" step="0.01" required placeholder="0,00" readonly></label></div>
        <div class="goal-auto"><label><input type="checkbox" id="goalRealizedManual"> Digitar o realizado à mão</label><small class="muted" id="goalRealizedAuto">Calculado pela taxa de serviço lançada no mês (taxa × 10).</small></div>
        <div class="goal-bonus-fields"><b>Bônus se a equipe bater a meta</b> <small class="muted">(opcional)</small><div class="goal-fields"><label>Valor fixo por pessoa (R$)<input id="goalBonusFixed" type="number" min="0" step="0.01" placeholder="0,00"></label><label>Adicional por hora trabalhada (R$)<input id="goalBonusPerHour" type="number" min="0" step="0.01" placeholder="0,00"></label></div></div>
        <p class="form-error" id="goalError" role="alert"></p><button class="btn btn-dark" id="saveGoalBtn" type="submit">Salvar meta</button>
      </form>
    </div>
    <div class="panel goal-current-panel"><div class="eyebrow">RESULTADO DO MÊS SELECIONADO</div><div id="goalPreview"><p class="muted">Carregando informações...</p></div></div>
    <div class="panel goal-history-panel"><div class="eyebrow">ACOMPANHAMENTO</div><h2>Histórico mensal</h2><div id="goalHistory"><p class="muted">Carregando histórico...</p></div></div>
    ${teamMessageAdminTemplate()}
    ${tipsAdminTemplate()}`;
}
// --- Admin: dicas da equipe (gamificação fase 1). Coleção gamificationTips; só admin escreve. ---
let tipsAdminCache=[],editingTipId=null,tipsOpenGroups=new Set([ALL_ROLES]);
function tipsAdminTemplate(){
 return `<div class="panel tips-admin-panel" id="tipsAdmin"><div class="panel-heading"><div><div class="eyebrow">ENGAJAMENTO DA EQUIPE</div><h2>Dicas do dia</h2></div><button class="btn btn-dark" type="button" id="newTipBtn">+ Nova dica</button></div>
  <p class="muted">Aparecem para a equipe na aba Meta, uma por dia, conforme a função de cada pessoa (cadastre a função em Equipe › Editar). Não mudam valores nem o bônus.</p>
  <form id="tipForm" class="tip-form" hidden>
   <div class="goal-fields tip-fields"><label>Emoji<input id="tipEmoji" maxlength="8" placeholder="🍰"></label><label class="tip-title-field">Título<input id="tipTitle" maxlength="80" required placeholder="Ofereça uma sobremesa!"></label><label>Categoria<select id="tipCategory">${TIP_CATEGORIES.map(c=>`<option value="${c.id}">${escapeHtml(c.label)}</option>`).join("")}</select></label></div>
   <label class="tip-desc-label">Descrição<textarea id="tipDescription" rows="2" maxlength="280" placeholder="Uma frase curta e prática."></textarea></label>
   <fieldset class="tip-roles"><legend>Para quem</legend><label><input type="checkbox" name="tipRole" value="${ALL_ROLES}"> Todas as funções</label>${GAMIFICATION_ROLES.map(r=>`<label><input type="checkbox" name="tipRole" value="${r.id}"> ${r.emoji} ${escapeHtml(r.label)}</label>`).join("")}</fieldset>
   <label class="tip-active"><input type="checkbox" id="tipActive" checked> Ativa</label>
   <p class="form-error" id="tipError" role="alert"></p>
   <button class="btn btn-dark" type="submit" id="saveTipBtn">Salvar dica</button> <button class="btn btn-outline" type="button" id="cancelTipBtn">Cancelar</button>
  </form>
  <div id="tipsList" class="tips-list"><p class="muted">Carregando dicas...</p></div></div>`;
}
function openTipForm(tip=null){
 const form=document.getElementById("tipForm");if(!form)return;
 editingTipId=tip?.id||null;form.hidden=false;
 document.getElementById("tipEmoji").value=tip?.emoji||"";document.getElementById("tipTitle").value=tip?.title||"";document.getElementById("tipDescription").value=tip?.description||"";document.getElementById("tipCategory").value=tip?.category||"atendimento";document.getElementById("tipActive").checked=tip?tip.active===true:true;
 const roles=tip?.targetRoles||[];form.querySelectorAll('input[name="tipRole"]').forEach(i=>{i.checked=roles.includes(i.value);});
 document.getElementById("tipError").textContent="";document.getElementById("saveTipBtn").textContent=tip?"Salvar alterações":"Salvar dica";
 document.getElementById("tipTitle").focus();
}
function closeTipForm(){const form=document.getElementById("tipForm");if(form){form.hidden=true;form.reset();}editingTipId=null;}
function renderTipsAdmin(){
 const target=document.getElementById("tipsList");if(!target)return;
 if(!tipsAdminCache.length){target.innerHTML='<p class="muted">Nenhuma dica cadastrada.</p>';return;}
 const byRole=[{id:ALL_ROLES,label:"Todas as funções",emoji:"⭐"},...GAMIFICATION_ROLES].map(r=>{
  const rows=tipsAdminCache.filter(t=>(t.targetRoles||[]).includes(r.id));
  if(!rows.length)return "";
  const active=rows.filter(t=>t.active===true).length;
  return `<details class="tips-group" data-tip-group="${r.id}" ${tipsOpenGroups.has(r.id)?"open":""}><summary><b>${r.emoji} ${escapeHtml(r.label)}</b><small>${active} ativa${active===1?"":"s"} de ${rows.length}</small></summary>${rows.map(t=>`<article class="tip-row ${t.active===true?"":"is-off"}"><div><b>${t.emoji?escapeHtml(t.emoji)+" ":""}${escapeHtml(t.title||"")}</b><small>${escapeHtml(categoryLabel(t.category))}${(t.targetRoles||[]).length>1?" • "+t.targetRoles.map(roleLabel).map(escapeHtml).join(", "):""}</small>${t.description?`<p>${escapeHtml(t.description)}</p>`:""}</div><div class="tip-row-actions"><button type="button" class="tip-toggle ${t.active===true?"is-on":""}" data-tip-toggle="${escapeHtml(t.id)}" aria-pressed="${t.active===true}">${t.active===true?"Ativa":"Desativada"}</button><button type="button" class="text-button" data-tip-edit="${escapeHtml(t.id)}">Editar</button></div></article>`).join("")}</details>`;
 }).join("");
 target.innerHTML=byRole;
 target.querySelectorAll("[data-tip-group]").forEach(d=>d.addEventListener("toggle",()=>{if(d.open)tipsOpenGroups.add(d.dataset.tipGroup);else tipsOpenGroups.delete(d.dataset.tipGroup);}));
}
async function loadTipsAdmin(){
 const target=document.getElementById("tipsList");if(!target)return;
 try{
  let snap=await getDocs(collection(db,"gamificationTips"));
  if(snap.empty){
   // Primeira vez: cria as dicas iniciais (uma única vez; depois o admin só ativa, desativa ou edita).
   const batch=writeBatch(db);
   STARTER_TIPS.forEach((t,i)=>{const {tip}=cleanTip(t);batch.set(doc(db,"gamificationTips","inicial-"+String(i+1).padStart(2,"0")),{...tip,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:auth.currentUser.uid,updatedBy:auth.currentUser.uid});});
   await batch.commit();
   snap=await getDocs(collection(db,"gamificationTips"));
  }
  tipsAdminCache=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>a.id.localeCompare(b.id));
  renderTipsAdmin();
 }catch(error){console.error("RH Città - erro ao carregar dicas:",error);target.innerHTML='<p class="form-error">Não foi possível carregar as dicas. Verifique se as regras do Firestore foram publicadas.</p>';}
}
async function saveTip(event){
 event.preventDefault();
 const form=event.currentTarget,error=document.getElementById("tipError"),button=document.getElementById("saveTipBtn");
 const {tip,errors}=cleanTip({emoji:document.getElementById("tipEmoji").value,title:document.getElementById("tipTitle").value,description:document.getElementById("tipDescription").value,category:document.getElementById("tipCategory").value,targetRoles:[...form.querySelectorAll('input[name="tipRole"]:checked')].map(i=>i.value),active:document.getElementById("tipActive").checked});
 if(errors.length){error.textContent=errors.join(" ");return;}
 button.disabled=true;
 try{
  if(editingTipId)await updateDoc(doc(db,"gamificationTips",editingTipId),{...tip,updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid});
  else await setDoc(doc(collection(db,"gamificationTips")),{...tip,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:auth.currentUser.uid,updatedBy:auth.currentUser.uid});
  closeTipForm();await loadTipsAdmin();
 }catch(e){console.error(e);error.textContent="Não foi possível salvar a dica.";}finally{button.disabled=false;}
}
async function toggleTip(id,button){
 const tip=tipsAdminCache.find(t=>t.id===id);if(!tip)return;
 button.disabled=true;
 try{await updateDoc(doc(db,"gamificationTips",id),{active:tip.active!==true,updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid});tip.active=tip.active!==true;renderTipsAdmin();}
 catch(e){console.error(e);button.disabled=false;alert("Não foi possível mudar a dica.");}
}
function bindTipsAdmin(){
 document.getElementById("newTipBtn")?.addEventListener("click",()=>openTipForm());
 document.getElementById("cancelTipBtn")?.addEventListener("click",closeTipForm);
 document.getElementById("tipForm")?.addEventListener("submit",saveTip);
 document.getElementById("tipsList")?.addEventListener("click",event=>{
  const t=event.target.closest("[data-tip-toggle]");if(t){toggleTip(t.dataset.tipToggle,t);return;}
  const e=event.target.closest("[data-tip-edit]");if(e){openTipForm(tipsAdminCache.find(x=>x.id===e.dataset.tipEdit));document.getElementById("tipForm")?.scrollIntoView({behavior:"smooth",block:"center"});}
 });
 loadTipsAdmin();
}
function goalBonusText(goal){
  const fixed=Number(goal?.bonusFixed)||0,perHour=Number(goal?.bonusPerHour)||0;
  if(!fixed&&!perHour)return "";
  return "Bônus se bater a meta: "+[fixed?money(fixed)+" por pessoa":"",perHour?money(perHour)+" por hora trabalhada no mês":""].filter(Boolean).join(" + ")+".";
}
function goalProgressMarkup(goal){
  const m=goalMetrics(goal);
  const gaugeStatus=m.percent>=100?"green":m.percent>=70?"yellow":"red";
  const gaugeLabel=m.percent>=100?"Meta atingida":m.percent>=70?"Atenção: em progresso":"Abaixo do ritmo esperado";
  return `<div class="goal-numbers"><div><small>Realizado</small><strong>${money(m.realized)}</strong></div><div><small>Meta</small><strong>${money(m.target)}</strong></div><div><small>Falta</small><strong>${money(m.remaining)}</strong></div></div>
    <div class="goal-gauge-wrap">
      <div class="goal-gauge" role="meter" aria-label="Percentual da meta atingida" aria-valuenow="${Math.round(m.percent)}" aria-valuemin="0" aria-valuemax="100">
        <span class="goal-gauge-marker" style="left:${Math.min(100,Math.max(0,m.percent))}%"></span>
      </div>
      <div class="goal-gauge-scale"><span>0%</span><span>70%</span><span>100%</span></div>
    </div>
    <div class="goal-percent"><b class="goal-percent-value ${gaugeStatus}">${m.percent.toLocaleString("pt-BR",{maximumFractionDigits:1})}%</b><span>${gaugeLabel}</span></div>${goalBonusText(goal)?`<p class="muted">${goalBonusText(goal)}${m.percent>=100?" O bônus aparece na aba Pagar, em Pagamentos.":""}</p>`:""}`;
}
// Realizado da meta = faturamento = taxa de serviço (10%) × 10, somando as noites lançadas no mês.
const SERVICE_FEE_RATE=0.10;
async function serviceRevenueForMonth(month){
 const last=addDaysKey(addDaysKey(month+"-01",32).slice(0,8)+"01",-1);
 const snap=await getDocs(query(collection(db,"service_nights"),where("date",">=",month+"-01"),where("date","<=",last)));
 const fee=snap.docs.reduce((sum,d)=>sum+serviceNightCollected(d.data()),0); // taxa cheia, não só a parte paga à equipe
 const fees=snap.docs.map(d=>({date:d.data().date,fee:serviceNightCollected(d.data())}));
 return {fee:Number(fee.toFixed(2)),revenue:Number((fee/SERVICE_FEE_RATE).toFixed(2)),nights:snap.size,fees};
}
function goalPublicPayload(month,targetAmount,realizedAmount,extra={}){
 const percent=targetAmount>0?(realizedAmount/targetAmount)*100:0;
 return {month,percent:Number(percent.toFixed(1)),bar:Math.min(100,Math.max(0,percent)),...extra,updatedAt:serverTimestamp()};
}
// Depois de lançar a taxa de uma noite, atualiza sozinho o realizado da meta daquele mês (se a meta não estiver no modo manual).
async function syncGoalRealizedFromService(month){
 try{
  const snap=await getDoc(doc(db,"goals",month));if(!snap.exists())return;
  const goal=snap.data();if(goal.realizedSource!=="service")return; // metas antigas (sem origem) só passam a automáticas ao salvar a meta uma vez
  const {revenue,fees}=await serviceRevenueForMonth(month),target=Number(goal.targetAmount)||0;
  const batch=writeBatch(db);
  batch.set(doc(db,"goals",month),{realizedAmount:revenue,realizedSource:"service",updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid},{merge:true});
  batch.set(doc(db,"goal_public",month),goalPublicPayload(month,target,revenue),{merge:true});
  // Calendário da conquista: quanto cada noite somou, em % da meta (nunca em R$). update troca o mapa inteiro.
  batch.update(doc(db,"goal_public",month),{days:dailyGoalContributions(fees,target,SERVICE_FEE_RATE)});
  await batch.commit();
 }catch(error){console.warn("RH Città - não foi possível atualizar a meta pela taxa:",error);}
}
async function refreshGoalRealizedAuto(){
 const month=document.getElementById("goalMonth")?.value,manual=document.getElementById("goalRealizedManual")?.checked,input=document.getElementById("goalRealized"),info=document.getElementById("goalRealizedAuto");
 if(!month||!input)return;
 input.readOnly=!manual;
 if(manual){if(info)info.textContent="Modo manual: o valor não muda quando a taxa é lançada.";return;}
 try{const r=await serviceRevenueForMonth(month);input.value=r.revenue.toFixed(2);if(info)info.textContent=`Calculado pela taxa: ${money(r.fee)} em ${r.nights} noite(s) × 10 = ${money(r.revenue)}. Atualiza sozinho a cada fechamento da noite.`;}
 catch(error){console.error(error);if(info)info.textContent="Não foi possível somar a taxa do mês.";}
}
async function loadGoalForMonth(){
  const month=document.getElementById("goalMonth")?.value;
  const preview=document.getElementById("goalPreview");
  if(!month||!preview)return;
  preview.innerHTML='<p class="muted">Carregando resultado...</p>';
  try{
    const snap=await getDoc(doc(db,"goals",month));
    if(!snap.exists()){preview.innerHTML='<div class="empty-state compact"><b>Nenhuma meta registrada para este mês</b><p>Preencha os valores acima e salve para iniciar o acompanhamento.</p></div>';document.getElementById("goalTarget").value="";document.getElementById("goalRealized").value="";document.getElementById("goalBonusFixed").value="";document.getElementById("goalBonusPerHour").value="";document.getElementById("goalRealizedManual").checked=false;refreshGoalRealizedAuto();return;}
    const goal=snap.data();
    document.getElementById("goalTarget").value=goal.targetAmount??"";
    document.getElementById("goalRealized").value=goal.realizedAmount??"";
    document.getElementById("goalBonusFixed").value=goal.bonusFixed||"";
    document.getElementById("goalBonusPerHour").value=goal.bonusPerHour||"";
    document.getElementById("goalRealizedManual").checked=goal.realizedSource==="manual";
    refreshGoalRealizedAuto();
    preview.innerHTML=goalProgressMarkup(goal);
  }catch(error){
    console.error("RH Città - erro ao consultar meta:",error);
    preview.innerHTML='<p class="form-error">Não foi possível carregar a meta. Verifique as regras do Firestore.</p>';
  }
}
// Metas antigas guardavam fixo/por hora em goal_public (que agora toda a equipe vê).
// Ao abrir Metas, o admin move esses valores para goal_bonus_rules e apaga de goal_public.
async function migrateGoalBonusValues(goalsSnap){
 try{
  const pub=await getDocs(collection(db,"goal_public"));
  const legacy=pub.docs.filter(d=>{const x=d.data();return "bonusFixed" in x||"bonusPerHour" in x;});
  if(!legacy.length)return 0;
  const goals=new Map(goalsSnap.docs.map(d=>[d.id,d.data()]));
  const batch=writeBatch(db);
  legacy.forEach(d=>{
   const x=d.data(),g=goals.get(d.id)||{};
   const fixed=Number(g.bonusFixed??x.bonusFixed)||0,perHour=Number(g.bonusPerHour??x.bonusPerHour)||0;
   batch.set(doc(db,"goal_bonus_rules",d.id),{month:d.id,bonusFixed:fixed,bonusPerHour:perHour,updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid},{merge:true});
   batch.update(doc(db,"goal_public",d.id),{bonusFixed:deleteField(),bonusPerHour:deleteField()});
  });
  await batch.commit();
  return legacy.length;
 }catch(error){console.warn("RH Città - não foi possível mover os valores do bônus para goal_bonus_rules:",error);return 0;}
}
async function loadGoalHistory(){
  const target=document.getElementById("goalHistory");if(!target)return;
  try{
    const snap=await getDocs(collection(db,"goals"));
    if(currentAdmin)migrateGoalBonusValues(snap);
    const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>b.id.localeCompare(a.id));
    if(!rows.length){target.innerHTML='<p class="muted">O histórico aparecerá aqui após o primeiro lançamento.</p>';return;}
    target.innerHTML=rows.map(goal=>{
      const [year,month]=goal.id.split("-");
      const label=new Date(Number(year),Number(month)-1,1).toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
      const m=goalMetrics(goal);
      return `<article class="goal-history-row"><div><b>${escapeHtml(label.charAt(0).toUpperCase()+label.slice(1))}</b><small>${money(m.realized)} de ${money(m.target)}</small></div><strong>${m.percent.toLocaleString("pt-BR",{maximumFractionDigits:1})}%</strong></article>`;
    }).join("");
  }catch(error){
    console.error("RH Città - erro ao carregar histórico de metas:",error);
    target.innerHTML='<p class="form-error">Não foi possível carregar o histórico.</p>';
  }
}
async function saveGoal(event){
  event.preventDefault();
  const month=document.getElementById("goalMonth").value;
  const targetAmount=Number(document.getElementById("goalTarget").value);
  const realizedAmount=Number(document.getElementById("goalRealized").value);
  const bonusFixed=Number(document.getElementById("goalBonusFixed").value)||0,bonusPerHour=Number(document.getElementById("goalBonusPerHour").value)||0;
  if(bonusFixed<0||bonusPerHour<0){document.getElementById("goalError").textContent="Os valores do bônus não podem ser negativos.";return;}
  const errorEl=document.getElementById("goalError"),button=document.getElementById("saveGoalBtn");
  if(!/^\d{4}-\d{2}$/.test(month)||!Number.isFinite(targetAmount)||targetAmount<=0||!Number.isFinite(realizedAmount)||realizedAmount<0){errorEl.textContent="Informe o mês, uma meta maior que zero e um valor realizado igual ou maior que zero.";return;}
  if(!currentAdmin||!auth.currentUser){errorEl.textContent="Somente o administrador pode atualizar as metas.";return;}
  button.disabled=true;button.textContent="Salvando...";
  try{
    const percent=targetAmount>0?(realizedAmount/targetAmount)*100:0;
    const realizedSource=document.getElementById("goalRealizedManual")?.checked?"manual":"service";
    const batch=writeBatch(db);
    batch.set(doc(db,"goals",month),{month,targetAmount,realizedAmount,realizedSource,bonusFixed:Number(bonusFixed.toFixed(2)),bonusPerHour:Number(bonusPerHour.toFixed(2)),updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid},{merge:true});
    // goal_public é visto por toda a equipe: só percentuais. Valores do bônus ficam em goal_bonus_rules (só elegíveis).
    batch.set(doc(db,"goal_public",month),{month,percent:Number(percent.toFixed(1)),bar:Math.min(100,Math.max(0,percent)),bonusFixed:deleteField(),bonusPerHour:deleteField(),updatedAt:serverTimestamp()},{merge:true});
    batch.set(doc(db,"goal_bonus_rules",month),{month,bonusFixed:Number(bonusFixed.toFixed(2)),bonusPerHour:Number(bonusPerHour.toFixed(2)),updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid},{merge:true});
    await batch.commit();
    errorEl.textContent="";
    if(realizedSource==="service")await syncGoalRealizedFromService(month);
    await Promise.all([loadGoalForMonth(),loadGoalHistory()]);
  }catch(error){
    console.error("RH Città - erro ao salvar meta:",error);
    errorEl.textContent="Não foi possível salvar. Confira se as regras atualizadas do Firestore foram publicadas.";
  }finally{button.disabled=false;button.textContent="Salvar meta";}
}
function calculateGoalsEligibleAt(admissionDate){
 if(!admissionDate||!/^\d{4}-\d{2}-\d{2}$/.test(admissionDate))return null;
 const [year,month,day]=admissionDate.split("-").map(Number);
 const targetMonthIndex=month-1+6;
 const targetYear=year+Math.floor(targetMonthIndex/12);
 const targetMonth=targetMonthIndex%12;
 const lastDay=new Date(targetYear,targetMonth+1,0).getDate();
 return new Date(targetYear,targetMonth,Math.min(day,lastDay),0,0,0,0);
}
// --- Colaborador: gamificação fase 1 (só engajamento; não altera valores, bônus, horas nem elegibilidade) ---
function gmPercentLabel(p){return (Number(p)||0).toLocaleString("pt-BR",{maximumFractionDigits:1})+"%";}
function monthNameLabel(month){const [y,m]=month.split("-").map(Number);const l=new Intl.DateTimeFormat("pt-BR",{month:"long"}).format(new Date(y,m-1,15));return l.charAt(0).toUpperCase()+l.slice(1);}
function gmStepsMarkup(stageId){
 const order=BONUS_STEPS.map(s=>s.id),at=order.indexOf(stageId);
 return '<ol class="gm-steps">'+BONUS_STEPS.map((s,i)=>`<li class="${i<at?"is-done":i===at?"is-current":""}"><i aria-hidden="true">${i<at||(i===at&&stageId==="aprovado")?"✓":""}</i><span>${escapeHtml(s.label)}</span></li>`).join("")+'</ol>';
}
function employeeGoalsEligible(profile){
  if(profile?.goalsManualOverride===true)return true;
  const admission=profile?.admissionDate;
  if(!admission||!/^\d{4}-\d{2}-\d{2}$/.test(admission))return false;
  const eligible=calculateGoalsEligibleAt(admission);
  return !!eligible&&new Date()>=eligible;
}
function bonusStartLabel(profile){
 const key=goalsEligibleDateKey(profile?.admissionDate);if(!key)return "";
 const label=monthNameLabel(key.slice(0,7)).toLowerCase();
 return label+" de "+key.slice(0,4);
}
async function renderEmployeeBonusCard(goal,percent,employeeId,profile){
 const box=document.getElementById("employeeBonusCard");if(!box)return;
 const month=currentMonthKey(),prev=previousMonthKey(month);
 if(!eligibleForBonusMonth(profile,month)){
  // Ainda não elegível: vê a meta coletiva normalmente, mas sem valores de bônus.
  const start=bonusStartLabel(profile);
  box.hidden=false;
  box.innerHTML=`<h3 class="gm-card-title">🎁 Bônus da meta</h3><p class="gm-lead">${start?`Você participa do bônus a partir de ${escapeHtml(start)}.`:"O bônus da meta vale a partir de 6 meses de casa."}</p><p class="gm-note">Até lá, a meta coletiva também é sua: cada noite ajuda a equipe a chegar lá.</p>`;
  return;
 }
 // Valores do mês vêm de goal_bonus_rules (só elegíveis podem ler). Metas antigas: goal_public até o RH abrir Metas.
 try{const r=await getDoc(doc(db,"goal_bonus_rules",month));if(r.exists())goal={...goal,bonusFixed:r.data().bonusFixed,bonusPerHour:r.data().bonusPerHour};}
 catch(error){console.warn("RH Città - valores do bônus indisponíveis:",error);}
 let entries=[];try{entries=await fetchEmployeeRecentEntries(employeeId);}catch(error){console.warn("RH Città - horas do mês indisponíveis:",error);}
 const minutes=employeeMonthMinutes(entries,month);
 const stage=bonusStage({percent,monthClosed:false});
 const fixed=Number(goal.bonusFixed)||0,perHour=Number(goal.bonusPerHour)||0,configured=fixed>0||perHour>0;
 let estimate="";
 if(configured&&minutes>0){const hours=Number((minutes/60).toFixed(2)),amount=Math.round((fixed+perHour*hours)*100)/100;estimate=`<details class="gm-estimate"><summary>Ver minha estimativa</summary><p><b>${money(amount)}</b> se a meta for batida</p><small>${[fixed?money(fixed)+" fixo":"",perHour?money(perHour)+" × "+clockFormatMinutes(minutes):""].filter(Boolean).join(" + ")}. Valor final só depois da conferência do RH.</small></details>`;}
 const participate=minutes>0?"":'<p class="gm-note">Trabalhe neste mês para participar do bônus.</p>';
 // Mês passado: só aparece se a meta foi batida e a pessoa trabalhou nele.
 let prevLine="";
 try{
  const prevMinutes=employeeMonthMinutes(entries,prev);
  if(prevMinutes>0){
   const prevGoal=await getDoc(doc(db,"goal_public",prev));
   const prevPercent=prevGoal.exists()?Number(prevGoal.data().percent)||0:0;
   if(prevPercent>=100){
    const pay=await getDoc(doc(db,"goal_bonus_payments",prev+"_"+employeeId));
    const s=bonusStage({percent:prevPercent,monthClosed:true,paid:pay.exists()&&pay.data().status==="paid"});
    prevLine=`<p class="gm-prev"><span>${escapeHtml(monthNameLabel(prev))}</span><b class="gm-chip gm-chip-${s.id}">${s.id==="aprovado"?"✓ ":""}${escapeHtml(s.label)}</b></p>`;
   }
  }
 }catch(error){console.warn("RH Città - status do bônus do mês passado indisponível:",error);}
 if(!document.body.contains(box))return;
 if(!configured&&!prevLine){box.hidden=true;return;}
 box.hidden=false;
 box.innerHTML=`<h3 class="gm-card-title">🎁 Seu bônus está em construção</h3>${configured?`<p class="gm-lead">${escapeHtml(stage.note)}</p>${gmStepsMarkup(stage.id)}${participate}${estimate}`:""}${prevLine}`;
}
// Ilustração do presente (SVG inline, sem imagem externa). A tampa abre quando a meta chega a 100%.
const GM_GIFT_SVG=`<svg class="gm-gift-svg" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
 <defs><linearGradient id="gmBox" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8e4b43"/><stop offset="1" stop-color="#5e2f2a"/></linearGradient>
 <linearGradient id="gmLidG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a0574e"/><stop offset="1" stop-color="#713c36"/></linearGradient>
 <linearGradient id="gmGold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f7dc8f"/><stop offset=".55" stop-color="#d4a94f"/><stop offset="1" stop-color="#a87b2c"/></linearGradient></defs>
 <ellipse cx="60" cy="112" rx="34" ry="5" fill="#000" opacity=".08"/>
 <rect x="22" y="56" width="76" height="52" rx="7" fill="url(#gmBox)"/>
 <rect x="54" y="56" width="12" height="52" fill="url(#gmGold)"/>
 <rect x="22" y="56" width="76" height="7" fill="#000" opacity=".12"/>
 <g class="gm-lid"><rect x="16" y="40" width="88" height="20" rx="6" fill="url(#gmLidG)"/><rect x="54" y="40" width="12" height="20" fill="url(#gmGold)"/>
 <path d="M60 40c-6-14-26-16-24-4 1 6 14 6 24 4z" fill="url(#gmGold)"/><path d="M60 40c6-14 26-16 24-4-1 6-14 6-24 4z" fill="url(#gmGold)"/><circle cx="60" cy="39" r="4.5" fill="#f7dc8f"/>
 <rect x="20" y="43" width="80" height="3" rx="1.5" fill="#fff" opacity=".18"/></g>
</svg>`;
function gmReducedMotion(){try{return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;}catch(e){return false;}}
function gmTierClass(percent){const p=Number(percent)||0;return p>=100?"done":p>=80?"close":p>=50?"mid":"start";}
function gmAnimateCounter(el,target){
 if(!el)return;
 const final=gmPercentLabel(target);
 if(gmReducedMotion()){el.textContent=final;return;}
 const start=performance.now(),duration=1300;
 const step=now=>{if(!document.body.contains(el))return;const t=(now-start)/duration;el.textContent=gmPercentLabel(counterValueAt(target,t));if(t<1)requestAnimationFrame(step);else el.textContent=final;};
 requestAnimationFrame(step);
}
// Confete leve: ~36 peças com CSS (transform/opacity), removidas depois de 3,2 s. Não roda com "reduzir movimento".
function gmWhenMetaVisible(fn,delay=0){
 // Espera a aba Meta e o painel "Meta coletiva" estarem visíveis (a surpresa não acontece escondida).
 const tab=document.querySelector('[data-emp-view="meta"]'),pane=document.querySelector('[data-meta-pane="coletiva"]');
 const visible=()=>!(tab&&tab.hidden)&&!(pane&&pane.hidden);
 if(visible()){setTimeout(fn,delay);return;}
 const obs=new MutationObserver(()=>{if(visible()){obs.disconnect();setTimeout(fn,delay);}});
 [tab,pane].filter(Boolean).forEach(el=>obs.observe(el,{attributes:true,attributeFilter:["hidden"]}));
}
function gmConfetti(host,count=36){
 if(!host||gmReducedMotion())return;
 const layer=document.createElement("div");layer.className="gm-confetti";layer.setAttribute("aria-hidden","true");
 const colors=["#d4a94f","#f7dc8f","#713c36","#b2945c","#ffffff","#a0574e"];
 for(let i=0;i<count;i++){const c=document.createElement("i");const x=(Math.random()*2-1)*170,y=-(90+Math.random()*150),r=Math.round(Math.random()*720-360);c.style.cssText=`--x:${x.toFixed(0)}px;--y:${y.toFixed(0)}px;--r:${r}deg;--d:${(Math.random()*.35).toFixed(2)}s;background:${colors[i%colors.length]};${i%3===0?"border-radius:50%;":""}`;layer.append(c);}
 host.append(layer);setTimeout(()=>layer.remove(),3200);
}
function gmOpenGift(card,{celebrate}){
 const stage=card.querySelector(".gm-stage");if(!stage)return;
 stage.classList.add("is-open");
 if(celebrate){stage.classList.add("is-celebrating");gmConfetti(stage);setTimeout(()=>stage.classList.remove("is-celebrating"),2600);}
}
function gmParticles(){return '<span class="gm-particles" aria-hidden="true">'+["coin","spark","coin","spark","coin","spark","coin","spark"].map((k,i)=>`<i class="gm-p gm-p-${k} gm-p${i+1}">${k==="spark"?"✦":""}</i>`).join("")+'</span>';}
async function loadEmployeeGoalSummary(user,profile,employeeId=user.uid){
  const target=document.getElementById("employeeGoalSummary");if(!target)return;
  const lockedStage=(icon,title,text)=>`<div class="gm-reward-head"><span class="gm-reward-kicker">🏆 Nossa meta</span></div><div class="gm-stage gm-tier-locked"><span class="gm-halo" aria-hidden="true"></span><div class="gm-gift">${GM_GIFT_SVG}</div></div><div class="emp-empty gm-reward-empty"><span>${icon}</span><b>${title}</b><p class="muted">${text}</p></div>`;
  // Meta coletiva só depois de 6 meses de casa ou com liberação manual (as regras do Firestore também exigem).
  if(!employeeGoalsEligible(profile)){
    target.innerHTML=lockedStage("🔒","Ainda não liberada","Libera após 6 meses de casa.");
    return;
  }
  const month=currentMonthKey();
  try{
    const snap=await getDoc(doc(db,"goal_public",month));
    if(!snap.exists()){target.innerHTML=lockedStage("🎯","Em preparação","O progresso aparece aqui quando o RH cadastrar a meta do mês.");loadEmployeeAlbum(employeeId,month);return;}
    const goal=snap.data();
    const percent=Number(goal.percent)||0;
    const bar=Math.min(100,Math.max(0,Number(goal.bar)||percent));
    const msg=goalMessage(percent),tier=gmTierClass(percent),done=percent>=100;
    const key=celebrationKey(employeeId,month);
    let celebrated=false;try{celebrated=localStorage.getItem(key)==="1";}catch(e){}
    const ms=milestoneState(percent),coins=coinsFor(percent),scale=giftScale(percent);
    const msKey=milestonesKey(employeeId,month);let seen=[];try{seen=JSON.parse(localStorage.getItem(msKey)||"[]");}catch(e){}
    const fresh=newMilestones(percent,seen);
    target.innerHTML=`<div class="gm-reward-head"><span class="gm-mission-eyebrow">MISSÃO COLETIVA</span><span class="gm-chip gm-chip-${msg.tone}">${escapeHtml(msg.status)}</span></div>
      <h3 class="gm-mission-title">${escapeHtml(missionHeadline(percent))}</h3>
      <p class="gm-mission-sub">Cada atendimento, cada detalhe e cada pessoa fazem a diferença.</p>
      <${done?'button type="button"':'div role="img"'} class="gm-stage gm-tier-${tier}" id="employeeGift" aria-label="${done?"Presente aberto: meta alcançada. Toque para comemorar de novo":"Presente da meta coletiva, ainda fechado"}">
        <span class="gm-rays" aria-hidden="true"></span><span class="gm-halo" aria-hidden="true"></span>${gmParticles()}
        <span class="gm-gift" style="width:${Math.round(112*scale)}px">${GM_GIFT_SVG}</span>
        <span class="gm-coins" aria-hidden="true">${Array.from({length:coins},(_,i)=>`<i style="--i:${i}"></i>`).join("")}</span>
        <span class="gm-toast" id="employeeMilestoneToast" role="status" hidden></span>
      </${done?"button":"div"}>
      <p class="gm-percent" aria-hidden="true"><span id="employeeGoalCounter">0%</span></p>
      <p class="gm-sr">Meta coletiva em ${gmPercentLabel(percent)}</p>
      <p class="gm-journey">Jornada da equipe · <b>${ms.next?"Próximo prêmio: "+ms.next.at+"%":"Todos os marcos desbloqueados!"}</b></p>
      <div class="gm-milestones">
        <div class="gm-track gm-track-${tier}" role="progressbar" aria-label="Progresso da meta coletiva" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(bar)}"><span class="gm-fill" data-gm-bar="${bar}" style="width:0%"><i class="gm-shine" aria-hidden="true"></i></span></div>
        <ol class="gm-ms-list" aria-label="Marcos da jornada">${MILESTONES.map(m=>{const on=ms.reached.includes(m.at),nxt=ms.next?.at===m.at;return `<li class="gm-ms${on?" is-on":""}${nxt?" is-next":""}${fresh.includes(m.at)?" is-new":""}" style="--at:${m.at}" data-ms="${m.at}"><span class="gm-ms-dot" aria-hidden="true">${on?m.icon:""}</span><b>${m.at}%</b><small>${escapeHtml(m.label)}</small><span class="gm-sr">${on?"alcançado":"a alcançar"}</span></li>`;}).join("")}</ol>
      </div>
      <p class="gm-message gm-${msg.tone}">${escapeHtml(nextMilestoneMessage(percent))}</p>`;
    gmAnimateCounter(document.getElementById("employeeGoalCounter"),percent);
    requestAnimationFrame(()=>requestAnimationFrame(()=>{const fill=target.querySelector("[data-gm-bar]");if(fill)fill.style.width=fill.dataset.gmBar+"%";}));
    // Surpresa dos marcos: cada marco acende com animação uma vez por mês; depois aparece aceso sem animar.
    if(fresh.length&&!done){
      gmWhenMetaVisible(()=>{
        const top=MILESTONES.find(m=>m.at===Math.max(...fresh));
        const toast=document.getElementById("employeeMilestoneToast");
        target.querySelectorAll(".gm-ms.is-new").forEach(li=>li.classList.add("is-popping"));
        if(toast&&top){toast.textContent=`🎉 Marco de ${top.at}% desbloqueado: ${top.label}!`;toast.hidden=false;gmConfetti(target.querySelector(".gm-stage"),14);setTimeout(()=>{toast.hidden=true;},3800);}
        try{localStorage.setItem(msKey,JSON.stringify(ms.reached));}catch(e){}
      },1500);
    }else if(fresh.length){try{localStorage.setItem(msKey,JSON.stringify(ms.reached));}catch(e){}}
    if(done){
      // A comemoração (abrir o presente + confete) acontece uma vez por conquista; depois o presente já aparece aberto.
      const first=shouldCelebrate(percent,celebrated);
      const open=()=>{if(!document.body.contains(target))return;target.querySelectorAll(".gm-ms.is-new").forEach(li=>li.classList.add("is-popping"));gmOpenGift(target,{celebrate:first});if(first){try{localStorage.setItem(key,"1");}catch(e){}}};
      if(first)gmWhenMetaVisible(open,700);else open();
      document.getElementById("employeeGift")?.addEventListener("click",()=>{const st=target.querySelector(".gm-stage");if(!st)return;st.classList.remove("is-celebrating");void st.offsetWidth;st.classList.add("is-celebrating");gmConfetti(st);setTimeout(()=>st.classList.remove("is-celebrating"),2600);});
    }
    renderEmployeeBonusCard(goal,percent,employeeId,profile);
    renderEmployeeCalendar(goal,percent,month);
    loadEmployeeAlbum(employeeId,month);
  }catch(error){
    console.error("RH Città - erro ao consultar meta para equipe:",error);
    target.innerHTML='<h3 class="gm-card-title">Nossa meta</h3><p class="muted">Não foi possível carregar a meta agora.</p>';
  }
}
// --- Nossa Conquista, fase 2: Recado dos chefes, calendário da conquista e álbum ---
async function loadEmployeeTeamMessage(){
 const box=document.getElementById("employeeTeamMessage");if(!box)return;
 try{
  const snap=await getDoc(doc(db,"team_message","current"));
  const m=snap.exists()?snap.data():null;
  if(!m||!String(m.text||"").trim()){box.hidden=true;return;}
  box.hidden=false;
  box.innerHTML=`<span class="gm-recado-icon" aria-hidden="true">💬</span><div><span class="gm-recado-label">Recado dos chefes</span><p class="gm-recado-text">${escapeHtml(m.text)}</p>${m.signature?`<small class="gm-recado-sign">— ${escapeHtml(m.signature)}</small>`:""}</div>`;
 }catch(error){console.warn("RH Città - recado indisponível:",error);box.hidden=true;}
}
function renderEmployeeCalendar(goal,percent,month){
 const box=document.getElementById("employeeCalendar");if(!box)return;
 const today=workDayKeyAt(),hasDays=goal.days&&typeof goal.days==="object";
 const cal=buildConquestCalendar(month,hasDays?goal.days:{},today);
 let n=0;
 const cells=cal.weeks.map(w=>w.map(c=>{if(!c)return '<span class="gm-cal-cell is-empty"></span>';n++;const cls=["gm-cal-cell",c.open?"is-open":"",c.top?"is-top":"",c.today?"is-today":"",c.future?"is-future":""].filter(Boolean).join(" ");return `<span class="${cls}" style="--n:${n}"${c.top?' title="Uma das noites de maior evolução"':""}>${c.day}${c.top?'<i aria-hidden="true">⭐</i>':""}</span>`;}).join("")).join("");
 box.hidden=false;
 box.classList.toggle("gm-cal-done",percent>=100);
 box.innerHTML=`<div class="gm-cal-head"><h3 class="gm-card-title">📅 Calendário da conquista</h3><small>${cal.openDays?`${cal.openDays} noite${cal.openDays===1?"":"s"} somaram`:""}</small></div>
  ${cal.lastDay?'<p class="gm-cal-banner">🏁 Último dia da missão! Vamos fechar com tudo.</p>':""}
  <div class="gm-cal-grid" role="img" aria-label="Calendário do mês com ${cal.openDays} noites que somaram para a meta">${["D","S","T","Q","Q","S","S"].map(d=>`<b>${d}</b>`).join("")}${cells}</div>
  <p class="gm-cal-legend"><span><i class="gm-dot"></i> noite que somou</span><span>⭐ maiores evoluções</span></p>
  ${hasDays?"":'<p class="gm-note">As noites aparecem aqui conforme o RH lança a taxa.</p>'}`;
}
async function loadEmployeeAlbum(employeeId,month){
 const box=document.getElementById("employeeAlbum");if(!box)return;
 try{
  const snap=await getDocs(collection(db,"goal_public"));
  const album=buildAlbum(snap.docs.map(d=>({month:d.data().month||d.id,percent:d.data().percent})),{currentMonth:month});
  const key=albumKey(employeeId);let seen=[];try{seen=JSON.parse(localStorage.getItem(key)||"[]");}catch(e){}
  const fresh=new Set(newMedals(album,seen).map(k=>k.split(":")[0]));
  const shortMonth=k=>{const [y,m]=k.split("-").map(Number);return new Intl.DateTimeFormat("pt-BR",{month:"short"}).format(new Date(y,m-1,15)).replace(".","")+"/"+String(y).slice(2);};
  const count=album.filter(m=>m.unlocked).length;
  box.hidden=false;
  box.innerHTML=`<div class="gm-cal-head"><h3 class="gm-card-title">🏅 Álbum de conquistas</h3><small>${count} de ${album.length}</small></div>
   <div class="gm-medals">${album.map(m=>`<div class="gm-medal${m.unlocked?" is-on":""}${fresh.has(m.id)?" is-new":""}"><span class="gm-medal-icon" aria-hidden="true">${m.unlocked?m.icon:"🔒"}</span><b>${escapeHtml(m.label)}</b><small>${m.unlocked?escapeHtml(m.months.slice(-3).map(shortMonth).join(" · "))+(m.months.length>3?" +"+(m.months.length-3):""):escapeHtml(m.hint)}</small></div>`).join("")}</div>
   <p class="gm-note">Conquistas da equipe, guardadas mês a mês.</p>`;
  if(fresh.size)gmWhenMetaVisible(()=>{try{localStorage.setItem(key,JSON.stringify(album.flatMap(m=>m.months.map(mo=>m.id+":"+mo))));}catch(e){}},2500);
 }catch(error){console.warn("RH Città - álbum indisponível:",error);box.hidden=true;}
}
function teamMessageAdminTemplate(){
 return `<div class="panel recado-admin-panel" id="teamMessageAdmin"><div class="panel-heading"><div><div class="eyebrow">ENGAJAMENTO DA EQUIPE</div><h2>Recado dos chefes</h2></div></div>
  <p class="muted">Aparece no topo da aba Meta de toda a equipe. Troque quando quiser; não precisa publicar nada.</p>
  <form id="teamMessageForm" class="tip-form recado-form">
   <label class="tip-desc-label">Recado<textarea id="teamMessageText" rows="2" maxlength="160" placeholder="O resultado não acontece sozinho. É a soma do cuidado de cada um. Vamos juntos! ❤"></textarea></label>
   <div class="recado-suggestions">${TEAM_MESSAGE_SUGGESTIONS.map(t=>`<button type="button" class="recado-chip" data-recado="${escapeHtml(t)}">${escapeHtml(t)}</button>`).join("")}</div>
   <div class="goal-fields recado-fields"><label>Assinatura (opcional)<input id="teamMessageSignature" maxlength="40" placeholder="Ronan e equipe Città"></label></div>
   <p class="form-error" id="teamMessageError" role="alert"></p>
   <button class="btn btn-dark" type="submit" id="saveTeamMessage">Salvar recado</button> <button class="btn btn-outline" type="button" id="clearTeamMessage">Tirar recado</button>
  </form></div>`;
}
async function bindTeamMessageAdmin(){
 const form=document.getElementById("teamMessageForm");if(!form)return;
 const text=document.getElementById("teamMessageText"),sign=document.getElementById("teamMessageSignature"),error=document.getElementById("teamMessageError");
 form.querySelectorAll("[data-recado]").forEach(b=>b.addEventListener("click",()=>{text.value=b.dataset.recado;text.focus();}));
 const save=async(value)=>{const {message,errors}=cleanTeamMessage(value);if(value.text!==""&&errors.length){error.textContent=errors.join(" ");return;}error.textContent="";
  try{await setDoc(doc(db,"team_message","current"),{text:value.text===""?"":message.text,signature:message.signature,updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid});error.textContent=value.text===""?"Recado retirado.":"Recado salvo. A equipe já vê na aba Meta.";if(value.text==="")text.value="";}
  catch(e){console.error(e);error.textContent="Não foi possível salvar o recado. Verifique se as regras do Firestore foram publicadas.";}};
 form.addEventListener("submit",e=>{e.preventDefault();save({text:text.value,signature:sign.value});});
 document.getElementById("clearTeamMessage").addEventListener("click",()=>save({text:"",signature:sign.value}));
 try{const snap=await getDoc(doc(db,"team_message","current"));if(snap.exists()){text.value=snap.data().text||"";sign.value=snap.data().signature||"";}}catch(e){console.warn(e);}
}
// Aba Meta separada em "Meta coletiva" (equipe) e "Meta individual" (a própria pessoa). Lembra a escolha na sessão.
const META_PANE_KEY="rhCittaMetaPane";
function showMetaPane(id){
 if(id!=="individual")id="coletiva";
 document.querySelectorAll("[data-meta-pane]").forEach(p=>{p.hidden=p.dataset.metaPane!==id;});
 document.querySelectorAll("[data-meta-switch]").forEach(b=>{const on=b.dataset.metaSwitch===id;b.classList.toggle("is-active",on);b.setAttribute("aria-selected",on?"true":"false");});
 try{sessionStorage.setItem(META_PANE_KEY,id);}catch(e){}
}
function bindMetaSwitch(){
 document.querySelectorAll("[data-meta-switch]").forEach(b=>b.addEventListener("click",()=>showMetaPane(b.dataset.metaSwitch)));
 let saved="coletiva";try{saved=sessionStorage.getItem(META_PANE_KEY)||"coletiva";}catch(e){}
 showMetaPane(saved);
}
// --- Nossa Conquista, fase 3: Minha participação (dados da própria pessoa; sem ranking nem R$) ---
function spMinutesOfDay(date){
 const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(date);
 const v=Object.fromEntries(parts.map(p=>[p.type,p.value]));return Number(v.hour)*60+Number(v.minute);
}
async function loadEmployeeParticipation(employeeId){
 const box=document.getElementById("employeeParticipation");if(!box)return;
 try{
  const [raw,shiftSnap]=await Promise.all([fetchEmployeeRecentEntries(employeeId),getDocs(query(collection(db,"shifts"),where("uid","==",employeeId)))]);
  const entries=raw.filter(e=>e.entryAt?.toDate).map(e=>{const d=e.entryAt.toDate();return {date:workDayKeyAt(d),entryMinutes:spMinutesOfDay(d),minutes:e.exitAt?clockDurationMinutes(e.entryAt,e.exitAt):null};});
  const month=workDayKeyAt().slice(0,7),today=workDayKeyAt();
  const p=buildParticipation({entries,shifts:shiftSnap.docs.map(d=>d.data()),month,today});
  const earned=p.badges.filter(b=>b.earned).length;
  box.hidden=false;
  box.innerHTML=`<div class="gm-cal-head"><h3 class="gm-card-title">🙋 Minha participação</h3><small>${escapeHtml(monthNameLabel(month))}</small></div>
   <div class="gm-mine-stats">
    <div><b>${p.shiftsWorked}</b><small>turno${p.shiftsWorked===1?"":"s"}</small></div>
    <div><b>${Math.floor(p.minutes/60)}h${p.minutes%60?String(p.minutes%60).padStart(2,"0"):""}</b><small>no ponto</small></div>
    <div><b>${p.scheduled?p.attended+"/"+p.scheduled:"—"}</b><small>escalas cumpridas</small></div>
   </div>
   <div class="gm-badges">${p.badges.map(b=>`<div class="gm-badge${b.earned?" is-on":""}"><span aria-hidden="true">${b.earned?b.icon:"🔒"}</span><div><b>${escapeHtml(b.label)}</b><small>${b.earned?"Conquistado este mês":escapeHtml(b.hint)}</small></div></div>`).join("")}</div>
   <p class="gm-note">${earned?"Sua participação faz diferença. Obrigado! ❤":"Sua participação também importa."} Só você vê esta área.</p>`;
 }catch(error){console.warn("RH Città - participação indisponível:",error);box.hidden=true;}
}
let employeeTipState=null;
function employeeTipMarkup(tip){
 return `<div class="gm-tip-body"><span class="gm-tip-icon" aria-hidden="true">${escapeHtml(tip.emoji||"💡")}</span><div class="gm-tip-main"><div class="gm-tip-head"><span class="gm-today">✨ Dica de hoje</span>${tip.category?`<small>${escapeHtml(categoryLabel(tip.category))}</small>`:""}</div>
  <h3 class="gm-tip-title">${escapeHtml(tip.title)}</h3>
  ${tip.description?`<p class="gm-tip-text">${escapeHtml(tip.description)}</p>`:""}</div></div>`;
}
function renderEmployeeTip(animate=false){
 const box=document.getElementById("employeeTip");if(!box||!employeeTipState)return;
 const {tips,employeeId,offset}=employeeTipState;
 const tip=pickTip(tips,{dateKey:workDayKeyAt(),seed:employeeId,offset});
 if(!tip){box.hidden=true;return;}
 const swap=()=>{
  box.innerHTML=`<div class="gm-tip-slide${animate?" is-in":""}" aria-live="polite">${employeeTipMarkup(tip)}</div>${tips.length>1?'<button type="button" class="gm-next" id="employeeNextTip">Outra dica ›</button>':""}`;
  document.getElementById("employeeNextTip")?.addEventListener("click",()=>{employeeTipState.offset+=1;renderEmployeeTip(true);});
 };
 const wasHidden=box.hidden;box.hidden=false;
 if(wasHidden){box.classList.add("gm-enter");setTimeout(()=>box.classList.remove("gm-enter"),900);}
 const current=box.querySelector(".gm-tip-slide");
 if(animate&&current&&!gmReducedMotion()){current.classList.add("is-out");setTimeout(swap,220);}else swap();
}
async function loadEmployeeTip(profile,employeeId){
 const box=document.getElementById("employeeTip");if(!box)return;
 try{
  const snap=await getDocs(query(collection(db,"gamificationTips"),where("active","==",true)));
  const tips=tipsForRoles(snap.docs.map(d=>({id:d.id,...d.data()})),profile?.roles);
  employeeTipState={tips,employeeId,offset:0};
  renderEmployeeTip();
 }catch(error){console.warn("RH Città - dicas indisponíveis:",error);box.hidden=true;}
}

let selectedShiftEmployees=new Set();

let agendaShiftRows=[],agendaUnavailableRows=[],agendaEmployeesById=new Map(),editingShiftId=null;
function shiftDateUnavailable(date){return new Set(agendaUnavailableRows.filter(u=>u.date===date).map(u=>u.uid));}
function shiftDateScheduled(date){return new Set(agendaShiftRows.filter(s=>s.date===date&&s.status!=="cancelled"&&s.id!==editingShiftId).map(s=>s.uid));}
function updateShiftSelectionUI(){
 const date=document.getElementById("shiftDate")?.value||"",off=shiftDateUnavailable(date),busy=shiftDateScheduled(date);
 document.querySelectorAll("#shiftEmployeeButtons .employee-choice").forEach(button=>{
  const id=button.dataset.employeeId,tag=off.has(id)?"não pode":busy.has(id)?"já escalado":"";
  button.classList.toggle("is-unavailable",off.has(id));button.classList.toggle("is-busy",!off.has(id)&&busy.has(id));
  let small=button.querySelector("small");if(tag){if(!small){small=document.createElement("small");button.append(small);}small.textContent=" • "+tag;}else small?.remove();
 });
 const count=document.getElementById("shiftSelectionCount");
 if(count)count.textContent=selectedShiftEmployees.size
  ? selectedShiftEmployees.size+" freelancer(s) selecionado(s)"
  : "Nenhum freelancer selecionado";
 document.querySelectorAll("#shiftEmployeeButtons .employee-choice").forEach(button=>{
  const selected=selectedShiftEmployees.has(button.dataset.employeeId);
  button.classList.toggle("selected",selected);
  button.setAttribute("aria-pressed",String(selected));
 });
}

function dateLabel(value){
  if(!value)return "—";
  return new Date(value+"T12:00:00").toLocaleDateString("pt-BR");
}
function activeAgendaTemplate(){
 return `<div class="welcome-row"><div><div class="eyebrow">ESCALA DA EQUIPE</div><h1>Escala</h1><p class="muted">Monte a escala e consulte as indisponibilidades informadas pelos colaboradores.</p></div><span class="demo-tag">EQUIPE APROVADA</span></div>
 <div class="panel calendar-sync-panel"><div><div class="eyebrow">GOOGLE CALENDAR</div><h2>Sincronização da agenda</h2><p class="muted">Conecte a conta [EMAIL REMOVIDO] para sincronizar as escalas com a agenda RH Città — Freelancers.</p></div><div class="calendar-sync-actions"><button class="btn btn-dark" id="connectGoogleCalendar" type="button">Conectar Google Calendar</button><button class="btn btn-outline" id="syncGoogleCalendar" type="button">Sincronizar agora</button></div><p class="calendar-sync-status" id="calendarSyncStatus" role="status">Ainda não conectado nesta sessão.</p></div>
 <div class="panel agenda-editor"><div class="eyebrow">NOVA ESCALA</div><h2>Adicionar freelancer à agenda</h2>
 <form id="shiftForm" class="goal-form"><div class="goal-fields">
 <div class="shift-mode" role="group" aria-label="Como escalar"><button type="button" class="shift-mode-btn selected" data-shift-mode="day" aria-pressed="true">Um dia</button><button type="button" class="shift-mode-btn" data-shift-mode="month" aria-pressed="false">📅 Fixo no mês</button></div>
 <label id="shiftDateField">Data<input id="shiftDate" type="date" required><button type="button" class="text-button shift-repeat" id="repeatLastWeek">↻ Repetir a escala de 7 dias antes</button></label>
 <div id="shiftMonthField" class="shift-month-field" hidden><span class="field-label">Mês</span><div id="shiftMonthChips" class="shift-chip-row"></div><span class="field-label">Toque no dia da semana (ou nos dias do calendário)</span><div id="shiftWeekdayChips" class="shift-chip-row shift-weekdays"></div><div id="shiftMonthCalendar" class="shift-month-cal"></div><small id="shiftMonthCount" class="shift-selection-count" aria-live="polite"></small><label class="shift-fixed-check"><input type="checkbox" id="shiftMonthConfirmed" checked> <span><b>Já confirmado (freelancer fixo)</b><small class="muted">Não precisa aprovar. Se não puder vir, ele marca no app.</small></span></label></div>
 <div class="shift-employee-field"><span class="field-label">Escolha um ou mais freelancers</span><input type="hidden" id="shiftEmployee" name="shiftEmployee"><div class="shift-selection-actions"><button type="button" class="text-button" id="selectAllShiftEmployees">Selecionar todos</button><button type="button" class="text-button" id="clearShiftEmployees">Limpar seleção</button><span id="shiftSelectionCount" class="shift-selection-count" aria-live="polite">Carregando equipe...</span></div><div id="shiftEmployeeButtons" class="employee-choice-buttons"><p class="muted">Carregando equipe...</p></div></div>
 <label>Horário de início (opcional)<input id="shiftStart" type="time"></label>
 <label>Horário de término (opcional)<input id="shiftEnd" type="time"><small class="muted">Se for menor que o início, conta como dia seguinte.</small></label>
 <label>Função / observação<input id="shiftRole" maxlength="100" placeholder="Ex.: salão, cozinha, bar"></label>
 </div><p class="form-error" id="shiftError" role="alert"></p><button class="btn btn-dark" id="saveShiftBtn" type="submit">Adicionar à agenda</button> <button class="btn btn-outline" id="cancelShiftEdit" type="button" hidden>Cancelar edição</button></form><div id="shiftNotify" class="shift-notify" aria-live="polite"></div></div>
 <div class="panel"><div class="panel-heading"><div><div class="eyebrow">PROGRAMAÇÃO</div><h2>Escalas cadastradas</h2></div><button class="btn btn-dark" id="refreshAgenda">Atualizar</button></div><div id="shiftConfirmationAlerts" aria-live="polite"></div><div id="monthNotice"></div><div id="shiftList"><p class="muted">Carregando escalas...</p></div></div>
 <div class="panel"><div class="eyebrow">PLANEJAMENTO</div><h2>Indisponibilidades da equipe</h2><div id="unavailableList"><p class="muted">Carregando...</p></div></div>`;
}

// Escala que passa da meia-noite: término menor que o início significa dia seguinte.
function shiftTimeLabel(shift){
 if(!shift?.start||!shift?.end)return "Horário não definido";
 return shift.start+" às "+shift.end+(shift.end<shift.start?" (dia seguinte)":"");
}
function setCalendarSyncStatus(message,isError=false){
 const el=document.getElementById("calendarSyncStatus");
 if(el){el.textContent=message;el.classList.toggle("error",isError);}
}
function requestGoogleCalendarToken(){
 return new Promise((resolve,reject)=>{
  if(!window.google?.accounts?.oauth2){reject(new Error("A biblioteca de autenticação do Google não carregou. Atualize a página e tente novamente."));return;}
  if(!googleTokenClient){
   googleTokenClient=window.google.accounts.oauth2.initTokenClient({
    client_id:GOOGLE_CALENDAR_CLIENT_ID,
    scope:GOOGLE_CALENDAR_SCOPE,
    callback:response=>{
     if(response.error){googleCalendarToken=null;reject(new Error(response.error_description||response.error));return;}
     googleCalendarToken=response.access_token;
     try{localStorage.setItem(GOOGLE_CALENDAR_CONSENT_KEY,"granted");}catch(storageError){}
     resolve(googleCalendarToken);
    },
    error_callback:error=>reject(new Error(error.message||"Não foi possível abrir a autorização do Google."))
   });
  }
  // Após a primeira autorização, solicita um novo token sem repetir a tela de consentimento.
  // O token nunca é salvo no navegador; somente a confirmação de consentimento é lembrada.
  let previouslyAuthorized=false;
  try{previouslyAuthorized=localStorage.getItem(GOOGLE_CALENDAR_CONSENT_KEY)==="granted";}catch(storageError){}
  googleTokenClient.requestAccessToken({prompt:googleCalendarToken?"":(previouslyAuthorized?"":"consent")});
 });
}
async function googleCalendarRequest(path,options={}){
 if(!googleCalendarToken)throw new Error("Conecte sua conta Google antes de sincronizar.");
 const response=await fetch("https://www.googleapis.com/calendar/v3"+path,{
  ...options,headers:{"Authorization":"Bearer "+googleCalendarToken,"Content-Type":"application/json",...(options.headers||{})}
 });
 const data=await response.json().catch(()=>({}));
 if(!response.ok){
  if(response.status===401)googleCalendarToken=null;
  throw new Error(data.error?.message||("Erro na API do Google ("+response.status+")."));
 }
 return data;
}
function watchAgendaCalendarChanges(){
 if(agendaShiftUnsubscribe)agendaShiftUnsubscribe();
 agendaShiftUnsubscribe=onSnapshot(query(collection(db,"shifts"),where("date",">=",addDaysKey(todayKey(),-1))),()=>{
  if(!googleCalendarToken)return;
  if(calendarSyncRunning){calendarSyncQueued=true;return;}
  runGoogleCalendarSync();
 },error=>{
  console.error("RH Città — acompanhamento das escalas:",error);
  setCalendarSyncStatus("Não foi possível acompanhar as alterações das escalas em tempo real.",true);
 });
}
function calendarEventPayload(shift,employeeName){
 const description=[shift.role||"", "RH_CITTA_SHIFT_ID:"+shift.id].filter(Boolean).join("\n");
 return {
  summary:"Escala • "+employeeName,
  description,
  start:{dateTime:shift.date+"T"+shift.start+":00",timeZone:"America/Sao_Paulo"},
  end:{dateTime:shift.date+"T"+shift.end+":00",timeZone:"America/Sao_Paulo"},
  extendedProperties:{private:{rhShiftId:shift.id,rhSource:"rh-citta"}}
 };
}
async function connectGoogleCalendar(){
 const button=document.getElementById("connectGoogleCalendar");
 if(button){button.disabled=true;button.textContent="Conectando...";}
 try{
  await requestGoogleCalendarToken();
  watchAgendaCalendarChanges();
  setCalendarSyncStatus("Google conectado. As escalas e respostas serão sincronizadas automaticamente nesta sessão.");
  await runGoogleCalendarSync();
 }catch(error){
  console.error("RH Città — conexão Google Calendar:",error);
  setCalendarSyncStatus("Não foi possível conectar: "+error.message,true);
 }finally{if(button){button.disabled=false;button.textContent="Conectar Google Calendar";}}
}
async function syncGoogleCalendar(){
 if(!googleCalendarToken){
  try{await requestGoogleCalendarToken();}
  catch(error){setCalendarSyncStatus("Autorização não concluída: "+error.message,true);return;}
 }
 watchAgendaCalendarChanges();
 await runGoogleCalendarSync();
}
async function runGoogleCalendarSync(){
 if(calendarSyncRunning){calendarSyncQueued=true;return;}
 calendarSyncRunning=true;
 const syncButton=document.getElementById("syncGoogleCalendar");
 if(syncButton){syncButton.disabled=true;syncButton.textContent="Sincronizando...";}
 setCalendarSyncStatus("Consolidando a agenda diária da equipe...");
 try{
  // Sincroniza só de ontem em diante: dias passados no Google ficam como estão.
  const syncFrom=addDaysKey(todayKey(),-1);
  const [employeeSnap,shiftSnap,availabilitySnap,dailySnap]=await Promise.all([
   getDocs(collection(db,"employees")),getDocs(query(collection(db,"shifts"),where("date",">=",syncFrom))),
   getDocs(query(collection(db,"availability"),where("date",">=",syncFrom))),getDocs(query(collection(db,"calendar_daily_events"),where("date",">=",syncFrom)))
  ]);
  const employees=employeeSnap.docs.map(d=>({id:d.id,...d.data()})).filter(e=>e.status==="active");
  const normalizeCalendarName=value=>(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/\s+/g," ").trim().toLocaleLowerCase("pt-BR");
  const employeeByName=new Map(employees.map(e=>[normalizeCalendarName(e.fullName),e]));
  const employeeById=new Map(employees.map(e=>[e.id,e]));
  const shifts=shiftSnap.docs.map(d=>({id:d.id,...d.data()}));
  const availability=availabilitySnap.docs.map(d=>({id:d.id,...d.data()}));
  const dailyDocs=new Map(dailySnap.docs.map(d=>[d.id,{id:d.id,...d.data()}]));
  const eventsData=await googleCalendarRequest("/calendars/"+encodeURIComponent(GOOGLE_CALENDAR_ID)+"/events?maxResults=2500&showDeleted=true&singleEvents=true&orderBy=startTime&timeMin="+encodeURIComponent(saoPauloDayStart(syncFrom).toISOString()));
  const events=eventsData.items||[];
  let imported=0,skipped=0,createdDaily=0,updatedDaily=0,deletedLegacy=0;
  // Continua aceitando eventos individuais criados manualmente no Google e os importa uma única vez.
  for(const event of events){
   if(event.status==="cancelled"||event.extendedProperties?.private?.rhShiftId||
      event.extendedProperties?.private?.rhAvailabilityId||event.extendedProperties?.private?.rhDailyAgendaDate)continue;
   const unavailableMatch=(event.summary||"").match(/^Indisponível\s*[•-]\s*(.+)$/i);
   if(unavailableMatch&&event.start?.date){
    const employee=employeeByName.get(normalizeCalendarName(unavailableMatch[1]));
    if(employee){
     const date=event.start.date,id=employee.id+"_"+date;
     const existing=await getDoc(doc(db,"availability",id));
     if(!existing.exists()){
      const reason=(event.description||"").trim();
      await setDoc(doc(db,"availability",id),{uid:employee.id,date,reason,status:"reported",googleEventId:event.id,googleCalendarId:GOOGLE_CALENDAR_ID,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),syncSource:"google"});
      availability.push({id,uid:employee.id,date,reason,status:"reported",googleEventId:event.id,googleCalendarId:GOOGLE_CALENDAR_ID});
      imported++;
     }
    }else skipped++;
    continue;
   }
   const match=(event.summary||"").match(/^Escala\s*[•-]\s*(.+)$/i);
   if(!match||!event.start?.dateTime||!event.end?.dateTime)continue;
   const employee=employeeByName.get(normalizeCalendarName(match[1]));
   if(!employee){skipped++;continue;}
   const id="google_"+event.id;
   const existing=await getDoc(doc(db,"shifts",id));
   if(existing.exists())continue;
   const startDate=new Date(event.start.dateTime),endDate=new Date(event.end.dateTime);
   const date=startDate.toLocaleDateString("en-CA",{timeZone:"America/Sao_Paulo"});
   const start=startDate.toLocaleTimeString("en-GB",{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit"});
   const end=endDate.toLocaleTimeString("en-GB",{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit"});
   const role=(event.description||"").trim();
   await setDoc(doc(db,"shifts",id),{uid:employee.id,date,start,end,role,status:"scheduled",googleEventId:event.id,googleCalendarId:GOOGLE_CALENDAR_ID,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:auth.currentUser.uid,syncSource:"google"});
   shifts.push({id,uid:employee.id,date,start,end,role,status:"scheduled",googleEventId:event.id,googleCalendarId:GOOGLE_CALENDAR_ID,syncSource:"google"});
   imported++;
  }
  // Agrupa escalas e indisponibilidades em um único evento de dia inteiro por data.
  const grouped=new Map();
  const addLine=(date,type,line)=>{
   if(!date)return;
   if(!grouped.has(date))grouped.set(date,{shifts:[],availability:[]});
   grouped.get(date)[type].push(line);
  };
  for(const shift of shifts){
   if(shift.status==="cancelled"||!shift.date)continue;
   const employee=employeeById.get(shift.uid);
   if(!employee)continue;
   addLine(shift.date,"shifts",{name:employee.fullName||"Freelancer",start:shift.start||"",end:shift.end||"",role:shift.role||"",responseStatus:shift.responseStatus||"pending"});
  }
  for(const item of availability){
   if(item.status==="cancelled"||!item.date)continue;
   const employee=employeeById.get(item.uid);
   if(!employee){skipped++;continue;}
   addLine(item.date,"availability",{name:employee.fullName||"Freelancer",reason:item.reason||""});
  }
  const activeDates=new Set(grouped.keys());
  for(const [date,data] of grouped){
   data.shifts.sort((a,b)=>a.start.localeCompare(b.start)||a.name.localeCompare(b.name));
   data.availability.sort((a,b)=>a.name.localeCompare(b.name));
   const lines=["EQUIPE CITTA — "+date,"","ESCALAS"];
   if(data.shifts.length){
    for(const item of data.shifts){
     const responseLabel=item.responseStatus==="confirmed"?"CONFIRMADO":item.responseStatus==="declined"?"RECUSADO":"PENDENTE";
     lines.push("• "+item.name+" — "+shiftTimeLabel(item)+(item.role?" — "+item.role:"")+" — "+responseLabel);
    }
   }else lines.push("Nenhuma escala cadastrada.");
   lines.push("","INDISPONIBILIDADES");
   if(data.availability.length){
    for(const item of data.availability)lines.push("• "+item.name);
   }else lines.push("Nenhuma indisponibilidade informada.");
   lines.push("","RH_CITTA_DAILY_AGENDA:"+date);
   const summary="Equipe Città • "+data.shifts.length+" escalado(s) • "+data.availability.length+" indisponível(is)";
   const [year,month,day]=date.split("-").map(Number);
   const nextDay=new Date(Date.UTC(year,month-1,day+1)).toISOString().slice(0,10);
   const payload={summary,description:lines.join("\n"),start:{date},end:{date:nextDay},extendedProperties:{private:{rhDailyAgendaDate:date,rhSource:"rh-citta",rhType:"daily-agenda"}}};
   const saved=dailyDocs.get(date);
   const event=events.find(e=>e.extendedProperties?.private?.rhDailyAgendaDate===date)||
      (saved?.googleEventId?events.find(e=>e.id===saved.googleEventId):null);
   let result;
   if(event&&event.status!=="cancelled"){
    result=await googleCalendarRequest("/calendars/"+encodeURIComponent(GOOGLE_CALENDAR_ID)+"/events/"+encodeURIComponent(event.id),{method:"PATCH",body:JSON.stringify(payload)});
    updatedDaily++;
   }else{
    // Um ID determinístico por data torna o insert idempotente entre abas e sessões.
    const stableEventId="rhagenda"+date.replace(/-/g,"");
    payload.id=stableEventId;
    try{
     result=await googleCalendarRequest("/calendars/"+encodeURIComponent(GOOGLE_CALENDAR_ID)+"/events",{method:"POST",body:JSON.stringify(payload)});
     createdDaily++;
    }catch(insertError){
     if(!/already exists|identifier already exists|duplicate/i.test(insertError.message||""))throw insertError;
     // Outra sessão venceu a corrida do insert; atualiza o evento com a mesma chave.
     result=await googleCalendarRequest("/calendars/"+encodeURIComponent(GOOGLE_CALENDAR_ID)+"/events/"+encodeURIComponent(stableEventId),{method:"PATCH",body:JSON.stringify(payload)});
     updatedDaily++;
    }
   }
   await setDoc(doc(db,"calendar_daily_events",date),{date,googleEventId:result.id,googleCalendarId:GOOGLE_CALENDAR_ID,updatedAt:serverTimestamp(),shiftCount:data.shifts.length,availabilityCount:data.availability.length});
  }
  // Remove os antigos eventos individuais criados pelo RH para não duplicar a visão consolidada.
  for(const event of events){
   if(event.status==="cancelled"||event.extendedProperties?.private?.rhDailyAgendaDate)continue;
   const privateData=event.extendedProperties?.private||{};
   const shiftId=privateData.rhShiftId,availabilityId=privateData.rhAvailabilityId;
   if(!shiftId&&!availabilityId)continue;
   await googleCalendarRequest("/calendars/"+encodeURIComponent(GOOGLE_CALENDAR_ID)+"/events/"+encodeURIComponent(event.id),{method:"DELETE"});
   if(shiftId)await updateDoc(doc(db,"shifts",shiftId),{googleEventId:null,googleCalendarId:null});
   if(availabilityId)await updateDoc(doc(db,"availability",availabilityId),{googleEventId:null,googleCalendarId:null});
   deletedLegacy++;
  }
  // Apaga eventos diários antigos quando o último registro daquele dia foi cancelado/removido.
  for(const [date,saved] of dailyDocs){
   if(activeDates.has(date))continue;
   const event=events.find(e=>e.id===saved.googleEventId);
   if(event&&event.status!=="cancelled"){
    await googleCalendarRequest("/calendars/"+encodeURIComponent(GOOGLE_CALENDAR_ID)+"/events/"+encodeURIComponent(event.id),{method:"DELETE"});
   }
   await deleteDoc(doc(db,"calendar_daily_events",date));
  }
  await loadActiveAgenda();
  setCalendarSyncStatus("Sincronização concluída. Eventos diários: "+createdDaily+" criados e "+updatedDaily+" atualizados no Google. Importações do Google para o RH: "+imported+". Eventos individuais antigos removidos: "+deletedLegacy+". Registros sem freelancer ativo correspondente: "+skipped+".");
 }catch(error){
  console.error("RH Città — sincronização Google Calendar:",error);
  setCalendarSyncStatus("Falha na sincronização: "+error.message,true);
 }finally{
  if(syncButton){syncButton.disabled=false;syncButton.textContent="Sincronizar agora";}
  calendarSyncRunning=false;
  if(calendarSyncQueued){calendarSyncQueued=false;Promise.resolve().then(()=>runGoogleCalendarSync());}
 }
}

// Aviso de escala pelo WhatsApp (gratuito): abre a conversa com a mensagem pronta; o RH só toca em Enviar.
const WHATSAPP_NOTIFIED_KEY="rhCittaShiftWhatsAppNotified";
function whatsappNotifiedIds(){try{return new Set(JSON.parse(localStorage.getItem(WHATSAPP_NOTIFIED_KEY)||"[]"));}catch{return new Set();}}
function markWhatsappNotified(shiftId){try{const ids=[...whatsappNotifiedIds(),shiftId].slice(-300);localStorage.setItem(WHATSAPP_NOTIFIED_KEY,JSON.stringify([...new Set(ids)]));}catch{}}
function shiftWhatsAppButton(shift,employee){
 if(shift.status==="cancelled")return "";
 const link=shiftWhatsAppLink(employee?.phone,buildShiftWhatsAppMessage({name:employee?.fullName,date:shift.date,start:shift.start,end:shift.end,role:shift.role,appUrl:location.origin+location.pathname}));
 if(!link)return '<small class="whatsapp-missing">Sem celular válido no cadastro</small>';
 const sent=whatsappNotifiedIds().has(shift.id);
 return `<a class="btn btn-outline btn-small whatsapp-btn${sent?" is-sent":""}" href="${escapeHtml(link)}" target="_blank" rel="noopener" data-whatsapp-shift="${escapeHtml(shift.id)}">${sent?"✓ Avisado • reenviar":"Avisar no WhatsApp"}</a>`;
}
// "Avisar todos": cada toque abre a próxima conversa ainda não avisada (o navegador só deixa abrir uma por toque).
function whatsappQueueLabel(container){
 const all=[...container.querySelectorAll("[data-whatsapp-shift]")],pending=all.filter(a=>!a.classList.contains("is-sent"));
 if(!pending.length)return "✓ Todos avisados";
 const name=pending[0].closest("[data-whatsapp-name]")?.dataset.whatsappName||"";
 return "Avisar todos • próximo: "+name.split(" ")[0]+" ("+(all.length-pending.length+1)+" de "+all.length+")";
}
function refreshWhatsappQueues(){document.querySelectorAll("[data-whatsapp-queue]").forEach(button=>{const box=button.closest("[data-whatsapp-group]");if(box)button.textContent=whatsappQueueLabel(box);});}
function whatsappDayActions(date,dayShifts,employeesById){
 const active=dayShifts.filter(s=>s.status!=="cancelled"&&(s.responseStatus||"pending")!=="declined");
 if(!active.length||date==="sem-data"||date<todayKey())return "";
 const people=active.slice().sort((a,b)=>(a.start||"").localeCompare(b.start||"")).map(s=>({name:employeesById.get(s.uid)?.fullName||"Freelancer",start:s.start,end:s.end,role:s.role}));
 const groupLink=groupWhatsAppLink(buildDayGroupWhatsAppMessage({date,people,appUrl:location.origin+location.pathname}));
 return `<div class="whatsapp-day-actions"><button type="button" class="btn btn-small whatsapp-btn whatsapp-all" data-whatsapp-queue>Avisar todos</button><a class="btn btn-outline btn-small whatsapp-btn" href="${escapeHtml(groupLink)}" target="_blank" rel="noopener">📣 Mandar no grupo</a></div>`;
}
// Aviso do mês: uma mensagem por pessoa com todos os dias dela no mês (em vez de um aviso por dia).
let noticeMonthKey="";
function textHash(text){let h=0;for(let i=0;i<text.length;i++)h=(h*31+text.charCodeAt(i))|0;return (h>>>0).toString(36);}
function noticeMonthLabel(key){return monthOptions(key+"-01",1)[0].label;}
function renderMonthNotice(){
 const target=document.getElementById("monthNotice");if(!target)return;
 const night=workDayKeyAt(),months=noticeMonths(agendaShiftRows,night);
 if(!months.length){target.innerHTML="";return;}
 if(!months.includes(noticeMonthKey))noticeMonthKey=months[0];
 const label=noticeMonthLabel(noticeMonthKey),appUrl=location.origin+location.pathname;
 const people=monthNoticePeople(agendaShiftRows,noticeMonthKey,night).map(p=>({...p,employee:agendaEmployeesById.get(p.uid)})).sort((a,b)=>(a.employee?.fullName||"").localeCompare(b.employee?.fullName||""));
 const rows=people.map(({uid,shifts,signature,employee})=>{
  const name=employee?.fullName||"Freelancer";
  const link=shiftWhatsAppLink(employee?.phone,buildMonthScheduleWhatsAppMessage({name,monthLabel:label,shifts,appUrl}));
  const key="avisomes:"+noticeMonthKey+":"+uid+":"+textHash(signature),sent=whatsappNotifiedIds().has(key);
  const btn=link?`<a class="btn btn-outline btn-small whatsapp-btn${sent?" is-sent":""}" href="${escapeHtml(link)}" target="_blank" rel="noopener" data-whatsapp-shift="${escapeHtml(key)}">${sent?"✓ Avisado • reenviar":"Avisar no WhatsApp"}</a>`:'<small class="whatsapp-missing">Sem celular válido no cadastro</small>';
  return `<div class="shift-notify-row" data-whatsapp-name="${escapeHtml(name)}"><span>${escapeHtml(name)} <small class="muted">${shifts.length} ${shifts.length===1?"dia":"dias"}</small></span>${btn}</div>`;
 }).join("");
 const byDate=new Map();
 for(const p of people)for(const sh of p.shifts){if(!byDate.has(sh.date))byDate.set(sh.date,[]);byDate.get(sh.date).push({name:p.employee?.fullName||"Freelancer"});}
 const groupLink=groupWhatsAppLink(buildMonthGroupWhatsAppMessage({monthLabel:label,days:[...byDate].map(([date,list])=>({date,people:list})),appUrl}));
 const chips=months.length>1?`<div class="month-notice-chips">${months.map(m=>`<button type="button" class="employee-choice${m===noticeMonthKey?" selected":""}" data-notice-month="${m}" aria-pressed="${m===noticeMonthKey}">${escapeHtml(noticeMonthLabel(m))}</button>`).join("")}</div>`:"";
 target.innerHTML=`<div class="shift-notify-box month-notice" data-whatsapp-group><b>📅 Aviso do mês • ${escapeHtml(label)}</b><small class="muted">Uma mensagem por pessoa com todos os dias dela no mês. Se a escala mudar, o botão volta para "Avisar". Para avisar só um dia, use os botões de cada dia abaixo.</small>${chips}${people.length>1?'<button type="button" class="btn btn-small whatsapp-btn whatsapp-all" data-whatsapp-queue>Avisar todos</button>':""}${rows}<a class="btn btn-outline btn-small whatsapp-btn" href="${escapeHtml(groupLink)}" target="_blank" rel="noopener">📣 Mandar escala do mês no grupo</a></div>`;
 refreshWhatsappQueues();
}
function handleMonthNoticeClick(event){
 const chip=event.target.closest("[data-notice-month]");
 if(chip){noticeMonthKey=chip.dataset.noticeMonth;renderMonthNotice();return;}
 handleWhatsappClick(event);
}
function handleWhatsappClick(event){
 const queue=event.target.closest("[data-whatsapp-queue]");
 if(queue){
  const box=queue.closest("[data-whatsapp-group]");
  const next=box&&[...box.querySelectorAll("[data-whatsapp-shift]")].find(a=>!a.classList.contains("is-sent"));
  if(!next){queue.textContent="✓ Todos avisados";return;}
  window.open(next.href,"_blank","noopener");
  markWhatsappNotified(next.dataset.whatsappShift);
  document.querySelectorAll('[data-whatsapp-shift="'+CSS.escape(next.dataset.whatsappShift)+'"]').forEach(b=>{b.classList.add("is-sent");b.textContent="✓ Avisado • reenviar";});
  refreshWhatsappQueues();
  return;
 }
 const button=event.target.closest("[data-whatsapp-shift]");if(!button)return;
 markWhatsappNotified(button.dataset.whatsappShift);
 document.querySelectorAll('[data-whatsapp-shift="'+CSS.escape(button.dataset.whatsappShift)+'"]').forEach(b=>{b.classList.add("is-sent");b.textContent="✓ Avisado • reenviar";});
 refreshWhatsappQueues();
}
function renderShiftNotify(created){
 const target=document.getElementById("shiftNotify");if(!target)return;
 if(!created.length){target.innerHTML="";return;}
 target.innerHTML=`<div class="shift-notify-box" data-whatsapp-group><b>Avise quem foi escalado</b><small class="muted">Cada botão abre o WhatsApp com a mensagem pronta. É só tocar em Enviar e voltar aqui.</small>${created.length>1?'<button type="button" class="btn btn-small whatsapp-btn whatsapp-all" data-whatsapp-queue>Avisar todos</button>':""}${created.map(({shift,employee})=>`<div class="shift-notify-row" data-whatsapp-name="${escapeHtml(employee?.fullName||"")}"><span>${escapeHtml(employee?.fullName||"Freelancer")}</span>${shiftWhatsAppButton(shift,employee)}</div>`).join("")}</div>`;
 refreshWhatsappQueues();
}

async function loadActiveAgenda(){
 const select=document.getElementById("shiftEmployee");const buttons=document.getElementById("shiftEmployeeButtons");if(!select||!buttons)return;
 try{
  const [employees,shifts,unavailable]=await Promise.all([
   getDocs(collection(db,"employees")),getDocs(query(collection(db,"shifts"),where("date",">=",addDaysKey(todayKey(),-7)))),getDocs(query(collection(db,"availability"),where("date",">=",todayKey())))
  ]);
  const active=employees.docs.map(d=>({id:d.id,...d.data()})).filter(e=>e.status==="active").sort((a,b)=>(a.fullName||"").localeCompare(b.fullName||""));
  select.value="";selectedShiftEmployees.clear();buttons.innerHTML=active.length?active.map(e=>`<button type="button" class="employee-choice" data-employee-id="${escapeHtml(e.id)}" aria-pressed="false">${escapeHtml(e.fullName||e.email||e.id)}</button>`).join(""):'<p class="muted">Nenhum freelancer ativo cadastrado.</p>';updateShiftSelectionUI();
  const shiftRows=shifts.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.date||"").localeCompare(b.date||""));
  agendaShiftRows=shiftRows;agendaUnavailableRows=unavailable.docs.map(d=>({id:d.id,...d.data()})).filter(u=>u.status!=="cancelled");
  const allEmployees=employees.docs.map(d=>({id:d.id,...d.data()}));
  const names=Object.fromEntries(allEmployees.map(e=>[e.id,e.fullName||e.email||"Freelancer"]));
  const employeesById=new Map(allEmployees.map(e=>[e.id,e]));agendaEmployeesById=employeesById;
  const alerts=document.getElementById("shiftConfirmationAlerts");
  if(alerts){
   const now=Date.now(),deadlineMs=24*60*60*1000;
   const night=workDayKeyAt();
   const overdue=shiftRows.filter(s=>{
    if((s.date||"")&&s.date<night)return false;
    if(s.status==="cancelled"||(s.responseStatus||"pending")!=="pending"||!s.createdAt)return false;
    const created=s.createdAt?.toDate?s.createdAt.toDate().getTime():new Date(s.createdAt).getTime();
    return Number.isFinite(created)&&now-created>=deadlineMs;
   });
   alerts.innerHTML=overdue.length
    ? '<div class="status-panel" style="margin:12px 0;border-left:4px solid #b7791f"><span class="status-dot"></span><div><b>'+overdue.length+' convocação(ões) sem resposta há mais de 24 horas</b><small>'+overdue.map(s=>escapeHtml(names[s.uid]||"Freelancer")+" • "+dateLabel(s.date)).join("<br>")+'</small><small>A escala continua ativa. Você decide o que fazer.</small></div></div>'
    : '<p class="muted" style="margin:12px 0">Nenhuma convocação pendente há mais de 24 horas.</p>';
  }
  const list=document.getElementById("shiftList");
  const groupByDate=rows=>rows.reduce((groups,shift)=>{
   const key=shift.date||"sem-data";
   (groups[key]||(groups[key]=[])).push(shift);
   return groups;
  },{});
  const {upcoming:upcomingShifts,past:pastShifts}=splitShiftsByDay(shiftRows,workDayKeyAt());
  const renderShiftDays=rows=>Object.entries(groupByDate(rows)).map(([date,dayShifts])=>`
   <section class="shift-day-group" data-whatsapp-group>
    <div class="shift-day-heading"><b>${date==="sem-data"?"Data não definida":dateLabel(date)}</b><span>${dayShifts.length} ${dayShifts.length===1?"pessoa escalada":"pessoas escaladas"}</span>${whatsappDayActions(date,dayShifts,employeesById)}</div>
    <div class="shift-day-people">${dayShifts.map(s=>{
     const response=s.responseStatus||"pending";
     const responseLabel=response==="confirmed"?"Confirmado":response==="declined"?"Recusado":"Pendente";
     const responseClass=response==="confirmed"?"is-confirmed":response==="declined"?"is-declined":"is-pending";
     return `<article class="agenda-row" data-whatsapp-name="${escapeHtml(names[s.uid]||"")}"><div><b>${escapeHtml(names[s.uid]||"Freelancer")}</b><small>${escapeHtml(shiftTimeLabel(s))} ${s.role?"• "+escapeHtml(s.role):""}</small><span class="shift-response ${responseClass}">${responseLabel}</span>${response==="pending"||response==="confirmed"?shiftWhatsAppButton(s,employeesById.get(s.uid)):""}${s.status!=="cancelled"&&(s.date||"")>=todayKey()?`<span class="shift-row-actions"><button type="button" class="text-button" data-edit-shift="${escapeHtml(s.id)}">Editar</button><button type="button" class="text-button shift-cancel" data-cancel-shift="${escapeHtml(s.id)}">Cancelar</button></span>`:""}</div><span class="agenda-tag ${s.status==="cancelled"?"unavailable-tag":""}">${s.status==="cancelled"?"Cancelada":"Escalado"}</span></article>`;
    }).join("")}</div>
   </section>`).join("");
  const pastDays=new Set(pastShifts.map(s=>s.date)).size;
  list.innerHTML=shiftRows.length
   ? (upcomingShifts.length?renderShiftDays(upcomingShifts):'<p class="muted">Nenhuma escala de hoje em diante.</p>')
     +(pastShifts.length?`<details class="past-shift-days"><summary>Ver dias anteriores (${pastDays} ${pastDays===1?"dia":"dias"})</summary>${renderShiftDays(pastShifts)}</details>`:"")
   : '<p class="muted">Nenhuma escala cadastrada ainda.</p>';
  renderMonthNotice();
  refreshWhatsappQueues();
  const unavailableList=document.getElementById("unavailableList");
  const requests=unavailable.docs.map(d=>({id:d.id,...d.data()})).filter(u=>u.status!=="cancelled").sort((a,b)=>(a.date||"").localeCompare(b.date||""));
  unavailableList.innerHTML=requests.length?requests.map(u=>`<article class="agenda-row"><div><b>${dateLabel(u.date)} • ${escapeHtml(names[u.uid]||"Freelancer")}</b><small>${escapeHtml(u.reason||"Sem observação")}</small></div><div class="agenda-row-actions"><span class="agenda-tag unavailable-tag">Indisponível</span><button type="button" class="text-button agenda-action" data-remove-availability="${escapeHtml(u.id)}">Remover</button></div></article>`).join(""):'<p class="muted">Nenhuma indisponibilidade informada.</p>';
 }catch(error){console.error("Erro ao carregar agenda:",error);document.getElementById("shiftList").innerHTML='<p class="form-error">Não foi possível carregar a agenda. Confira as regras do Firestore.</p>';}
}
async function saveShift(event){
 event.preventDefault();const form=event.currentTarget,button=document.getElementById("saveShiftBtn"),err=document.getElementById("shiftError");
 if(shiftMode==="month"&&!editingShiftId){await saveShiftMonth(form);return;}
 const employeeIds=[...selectedShiftEmployees],date=form.shiftDate.value,start=form.shiftStart.value,end=form.shiftEnd.value,role=form.shiftRole.value.trim();
 if(!employeeIds.length||!date||((start&&!end)||(!start&&end))||(start&&end&&end===start)){err.textContent="Selecione pelo menos um freelancer e informe a data. Os dois horários são opcionais, mas, se preencher um, informe também o outro. Término igual ao início não é aceito; se o turno passa da meia-noite, informe o término do dia seguinte (ex.: 18:00 às 02:00).";return;}
 const off=shiftDateUnavailable(date),offNames=employeeIds.filter(id=>off.has(id)).map(id=>agendaEmployeesById.get(id)?.fullName||"Freelancer");
 if(offNames.length&&!confirm(offNames.join(", ")+" avisou que não pode trabalhar em "+dateLabel(date)+". Escalar mesmo assim?"))return;
 if(editingShiftId){await saveShiftEdit(employeeIds,date,start,end,role);return;}
 const busy=shiftDateScheduled(date),busyIds=employeeIds.filter(id=>busy.has(id));
 if(busyIds.length){err.textContent=busyIds.map(id=>agendaEmployeesById.get(id)?.fullName||"Freelancer").join(", ")+" já está escalado(a) em "+dateLabel(date)+". Use Editar na escala existente.";return;}
 button.disabled=true;button.textContent="Salvando...";
 try{
  const employees=await Promise.all(employeeIds.map(uid=>getDoc(doc(db,"employees",uid))));
  if(employees.some(employee=>!employee.exists()||employee.data().status!=="active"))throw new Error("Um ou mais colaboradores não estão ativos. Atualize a agenda e selecione novamente.");
  const batch=writeBatch(db),created=[];
  employeeIds.forEach((uid,index)=>{
   const ref=doc(collection(db,"shifts"));
   batch.set(ref,{uid,date,start,end,role,status:"scheduled",responseStatus:"pending",responseAt:null,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:auth.currentUser.uid});
   created.push({shift:{id:ref.id,date,start,end,role,status:"scheduled"},employee:{id:uid,...employees[index].data()}});
  });
  await batch.commit();
  renderShiftNotify(created);
  form.reset();selectedShiftEmployees.clear();err.textContent=employeeIds.length+" escala(s) publicada(s) como pendentes."+(start&&end&&end<start?" Término no dia seguinte.":"")+(googleCalendarToken?" A sincronização com o Google Agenda será atualizada agora.":" Conecte o Google Calendar para enviá-las à agenda.");
  await loadActiveAgenda();
  if(googleCalendarToken)await runGoogleCalendarSync();
 }catch(error){console.error(error);err.textContent=error.message||"Não foi possível salvar as escalas. Confira as regras do Firestore.";}
 finally{button.disabled=false;button.textContent="Adicionar à agenda";}
}
function startShiftEdit(id){
 const s=agendaShiftRows.find(x=>x.id===id);if(!s)return;
 setShiftMode("day");editingShiftId=id;
 document.getElementById("shiftDate").value=s.date||"";document.getElementById("shiftStart").value=s.start||"";document.getElementById("shiftEnd").value=s.end||"";document.getElementById("shiftRole").value=s.role||"";
 selectedShiftEmployees.clear();selectedShiftEmployees.add(s.uid);updateShiftSelectionUI();
 document.getElementById("saveShiftBtn").textContent="Salvar alteração";document.getElementById("cancelShiftEdit").hidden=false;
 document.getElementById("shiftError").textContent="Editando a escala de "+(agendaEmployeesById.get(s.uid)?.fullName||"Freelancer")+". Se mudar data ou horário, a pessoa precisa confirmar de novo.";
 document.getElementById("shiftForm").scrollIntoView({behavior:"smooth",block:"start"});
}
function stopShiftEdit(){
 editingShiftId=null;document.getElementById("shiftForm")?.reset();selectedShiftEmployees.clear();updateShiftSelectionUI();
 const b=document.getElementById("saveShiftBtn");if(b)b.textContent=shiftMode==="month"?"Agendar os dias escolhidos":"Adicionar à agenda";const c=document.getElementById("cancelShiftEdit");if(c)c.hidden=true;
}
async function saveShiftEdit(employeeIds,date,start,end,role){
 const err=document.getElementById("shiftError"),button=document.getElementById("saveShiftBtn"),s=agendaShiftRows.find(x=>x.id===editingShiftId);
 if(!s){stopShiftEdit();return;}
 if(employeeIds.length!==1){err.textContent="Na edição, deixe só uma pessoa selecionada. Para trocar a pessoa, cancele esta escala e crie outra.";return;}
 if(employeeIds[0]!==s.uid){err.textContent="Para trocar a pessoa, cancele esta escala e crie uma nova.";return;}
 const changedTime=s.date!==date||(s.start||"")!==start||(s.end||"")!==end;
 button.disabled=true;button.textContent="Salvando...";
 try{
  const patch={date,start,end,role,updatedAt:serverTimestamp()};
  if(changedTime){patch.responseStatus="pending";patch.responseAt=null;patch.autoConfirmed=false;}
  await updateDoc(doc(db,"shifts",s.id),patch);
  const employee=agendaEmployeesById.get(s.uid);
  stopShiftEdit();
  if(changedTime)renderShiftNotify([{shift:{...s,...patch,id:s.id,status:"scheduled"},employee}]);
  err.textContent="Escala alterada."+(changedTime?" Avise a pessoa pelo WhatsApp: ela precisa confirmar de novo.":"");
  await loadActiveAgenda();if(googleCalendarToken)await runGoogleCalendarSync();
 }catch(error){console.error(error);err.textContent="Não foi possível alterar a escala.";}
 finally{button.disabled=false;if(!editingShiftId)button.textContent="Adicionar à agenda";}
}
async function cancelShift(id){
 const s=agendaShiftRows.find(x=>x.id===id);if(!s)return;
 const name=agendaEmployeesById.get(s.uid)?.fullName||"Freelancer";
 if(!confirm("Cancelar a escala de "+name+" em "+dateLabel(s.date)+"?"))return;
 try{
  await updateDoc(doc(db,"shifts",id),{status:"cancelled",cancelledAt:serverTimestamp(),cancelledBy:auth.currentUser.uid,cancellationReason:"Cancelada pelo RH",updatedAt:serverTimestamp()});
  if(editingShiftId===id)stopShiftEdit();
  document.getElementById("shiftError").textContent="Escala de "+name+" cancelada. Avise a pessoa.";
  await loadActiveAgenda();if(googleCalendarToken)await runGoogleCalendarSync();
 }catch(error){console.error(error);alert("Não foi possível cancelar a escala.");}
}
// Copia a escala de 7 dias antes (mesmas pessoas, horários e função) para a data escolhida.
async function repeatLastWeekShifts(){
 const err=document.getElementById("shiftError"),date=document.getElementById("shiftDate").value;
 if(!date){err.textContent="Escolha primeiro a data que vai receber a escala.";return;}
 const from=addDaysKey(date,-7);
 try{
  const [prevSnap,targetSnap]=await Promise.all([getDocs(query(collection(db,"shifts"),where("date","==",from))),getDocs(query(collection(db,"shifts"),where("date","==",date)))]);
  const already=new Set(targetSnap.docs.map(d=>d.data()).filter(x=>x.status!=="cancelled").map(x=>x.uid));
  const off=shiftDateUnavailable(date);
  const prev=prevSnap.docs.map(d=>d.data()).filter(x=>x.status!=="cancelled");
  const copy=prev.filter(x=>!already.has(x.uid)&&agendaEmployeesById.get(x.uid)?.status==="active"&&!off.has(x.uid));
  const skipped=prev.filter(x=>!copy.includes(x)).map(x=>(agendaEmployeesById.get(x.uid)?.fullName||"Freelancer")+(off.has(x.uid)?" (não pode)":already.has(x.uid)?" (já escalado)":" (inativo)"));
  if(!copy.length){err.textContent=prev.length?"Nada para copiar de "+dateLabel(from)+": "+skipped.join(", ")+".":"Não há escala em "+dateLabel(from)+" para repetir.";return;}
  if(!confirm("Copiar a escala de "+dateLabel(from)+" para "+dateLabel(date)+"?\n\n"+copy.map(x=>"• "+(agendaEmployeesById.get(x.uid)?.fullName||"Freelancer")+(x.start&&x.end?" "+x.start+"–"+x.end:"")+(x.role?" ("+x.role+")":"")).join("\n")+(skipped.length?"\n\nFica de fora: "+skipped.join(", "):"")))return;
  const batch=writeBatch(db),created=[];
  copy.forEach(x=>{const ref=doc(collection(db,"shifts"));const data={uid:x.uid,date,start:x.start||"",end:x.end||"",role:x.role||"",status:"scheduled",responseStatus:"pending",responseAt:null,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:auth.currentUser.uid};batch.set(ref,data);created.push({shift:{id:ref.id,...data},employee:agendaEmployeesById.get(x.uid)});});
  await batch.commit();
  renderShiftNotify(created);
  err.textContent=created.length+" escala(s) copiada(s) para "+dateLabel(date)+"."+(skipped.length?" Fora: "+skipped.join(", ")+".":"");
  await loadActiveAgenda();if(googleCalendarToken)await runGoogleCalendarSync();
 }catch(error){console.error(error);err.textContent="Não foi possível repetir a escala.";}
}
// Freelancer fixo: escolher vários dias de um mês (atalho por dia da semana ou toque no calendário)
// e criar uma escala para cada dia, com os mesmos horários e função.
let shiftMode="day",shiftMonthKey="",shiftMonthDates=new Set();
function setShiftMode(mode){
 shiftMode=mode==="month"?"month":"day";
 document.querySelectorAll("[data-shift-mode]").forEach(b=>{const on=b.dataset.shiftMode===shiftMode;b.classList.toggle("selected",on);b.setAttribute("aria-pressed",String(on));});
 const dateField=document.getElementById("shiftDateField"),monthField=document.getElementById("shiftMonthField"),dateInput=document.getElementById("shiftDate");
 if(dateField)dateField.hidden=shiftMode==="month";if(monthField)monthField.hidden=shiftMode!=="month";if(dateInput)dateInput.required=shiftMode!=="month";
 if(shiftMode==="month"&&!shiftMonthKey)shiftMonthKey=todayKey().slice(0,7);
 const save=document.getElementById("saveShiftBtn");if(save&&!editingShiftId)save.textContent=shiftMode==="month"?"Agendar os dias escolhidos":"Adicionar à agenda";
 renderShiftMonthPicker();updateShiftSelectionUI();
}
function renderShiftMonthPicker(){
 const months=document.getElementById("shiftMonthChips"),weeks=document.getElementById("shiftWeekdayChips"),cal=document.getElementById("shiftMonthCalendar"),count=document.getElementById("shiftMonthCount");
 if(!months||!weeks||!cal)return;
 const today=todayKey();
 months.innerHTML=monthOptions(today,3).map(m=>`<button type="button" class="employee-choice${m.key===shiftMonthKey?" selected":""}" data-shift-month="${m.key}" aria-pressed="${m.key===shiftMonthKey}">${escapeHtml(m.label)}</button>`).join("");
 const full=new Set(fullWeekdays(shiftMonthKey,[...shiftMonthDates],today));
 weeks.innerHTML=WEEKDAY_SHORT.map((label,w)=>`<button type="button" class="employee-choice${full.has(w)?" selected":""}" data-shift-weekday="${w}" aria-pressed="${full.has(w)}">${label}</button>`).join("");
 const days=monthDays(shiftMonthKey),lead=weekdayOf(days[0]);
 cal.innerHTML=WEEKDAY_SHORT.map(l=>`<span class="cal-head">${l[0]}</span>`).join("")+"<span></span>".repeat(lead)+days.map(d=>{const past=d<today,on=shiftMonthDates.has(d);return `<button type="button" class="cal-day${on?" selected":""}" data-shift-day="${d}" ${past?"disabled":""} aria-pressed="${on}">${Number(d.slice(8))}</button>`;}).join("");
 const chosen=[...shiftMonthDates].sort();
 if(count)count.textContent=chosen.length?chosen.length+" dia(s): "+chosen.map(shortDate).join(", "):"Nenhum dia escolhido";
}
function handleShiftMonthClick(event){
 const month=event.target.closest("[data-shift-month]"),week=event.target.closest("[data-shift-weekday]"),day=event.target.closest("[data-shift-day]");
 const today=todayKey();
 if(month){if(month.dataset.shiftMonth!==shiftMonthKey){shiftMonthKey=month.dataset.shiftMonth;shiftMonthDates=new Set();}}
 else if(week){
  const w=Number(week.dataset.shiftWeekday),dates=datesForWeekdays(shiftMonthKey,[w],today);
  const allOn=dates.length&&dates.every(d=>shiftMonthDates.has(d));
  dates.forEach(d=>allOn?shiftMonthDates.delete(d):shiftMonthDates.add(d));
 }else if(day&&!day.disabled){const d=day.dataset.shiftDay;if(shiftMonthDates.has(d))shiftMonthDates.delete(d);else shiftMonthDates.add(d);}
 else return;
 document.getElementById("shiftError").textContent="";
 renderShiftMonthPicker();
}
async function saveShiftMonth(form){
 const err=document.getElementById("shiftError"),button=document.getElementById("saveShiftBtn");
 const employeeIds=[...selectedShiftEmployees],start=form.shiftStart.value,end=form.shiftEnd.value,role=form.shiftRole.value.trim();
 const fixed=document.getElementById("shiftMonthConfirmed")?.checked!==false;
 const dates=[...shiftMonthDates].filter(d=>d>=todayKey()).sort();
 if(!employeeIds.length||!dates.length){err.textContent="Escolha o freelancer e pelo menos um dia (toque no dia da semana ou nos dias do calendário).";return;}
 if((start&&!end)||(!start&&end)||(start&&end&&end===start)){err.textContent="Os dois horários são opcionais, mas, se preencher um, informe também o outro. Se o turno passa da meia-noite, informe o término do dia seguinte (ex.: 18:00 às 02:00).";return;}
 const nameOf=id=>agendaEmployeesById.get(id)?.fullName||"Freelancer";
 const plan=planMonthShifts({employeeIds,dates,busy:shiftDateScheduled,off:shiftDateUnavailable});
 const skippedText=plan.skipped.map(x=>nameOf(x.uid).split(" ")[0]+" "+shortDate(x.date)+" ("+x.reason+")").join(", ");
 if(!plan.create.length){err.textContent="Nada para agendar: "+skippedText+".";return;}
 const summary=employeeIds.map(uid=>{const ds=plan.create.filter(x=>x.uid===uid).map(x=>shortDate(x.date));return ds.length?"• "+nameOf(uid)+": "+ds.join(", "):"";}).filter(Boolean).join("\n");
 if(!confirm("Agendar "+plan.create.length+" escala(s)"+(fixed?" já confirmada(s)":"")+(start&&end?" das "+start+" às "+end:"")+"?\n\n"+summary+(skippedText?"\n\nFica de fora: "+skippedText:"")))return;
 button.disabled=true;button.textContent="Salvando...";
 try{
  const employees=await Promise.all(employeeIds.map(uid=>getDoc(doc(db,"employees",uid))));
  if(employees.some(e=>!e.exists()||e.data().status!=="active"))throw new Error("Um ou mais colaboradores não estão ativos. Atualize a agenda e selecione novamente.");
  const byId=new Map(employees.map(e=>[e.id,{id:e.id,...e.data()}])),createdByPerson=[];
  // Um lote por pessoa: cada lote fica pequeno (no máximo 31 dias) e dentro dos limites das regras.
  for(const uid of employeeIds){
   const mine=plan.create.filter(x=>x.uid===uid);if(!mine.length)continue;
   const batch=writeBatch(db),ids=[];
   mine.forEach(({date})=>{const ref=doc(collection(db,"shifts"));ids.push(ref.id);batch.set(ref,{uid,date,start,end,role,status:"scheduled",responseStatus:fixed?"confirmed":"pending",responseAt:fixed?serverTimestamp():null,...(fixed?{autoConfirmed:true}:{}),createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:auth.currentUser.uid});});
   await batch.commit();
   createdByPerson.push({employee:byId.get(uid),dates:mine.map(x=>x.date),ids});
  }
  renderShiftMonthNotify(createdByPerson,{start,end,role,confirmed:fixed});
  form.reset();selectedShiftEmployees.clear();shiftMonthDates=new Set();renderShiftMonthPicker();
  err.textContent=plan.create.length+" escala(s) agendada(s) "+(fixed?"já confirmadas.":"como pendentes.")+(skippedText?" Fora: "+skippedText+".":"")+(googleCalendarToken?" A sincronização com o Google Agenda será atualizada agora.":"");
  await loadActiveAgenda();
  if(googleCalendarToken)await runGoogleCalendarSync();
 }catch(error){console.error(error);err.textContent=error.message||"Não foi possível salvar as escalas. Confira as regras do Firestore.";}
 finally{button.disabled=false;button.textContent=shiftMode==="month"?"Agendar os dias escolhidos":"Adicionar à agenda";}
}
// Uma mensagem por pessoa com todos os dias do mês.
function renderShiftMonthNotify(people,{start,end,role,confirmed=false}){
 const target=document.getElementById("shiftNotify");if(!target)return;
 if(!people.length){target.innerHTML="";return;}
 const appUrl=location.origin+location.pathname;
 const rows=people.map(({employee,dates,ids})=>{
  const link=shiftWhatsAppLink(employee?.phone,buildMultiShiftWhatsAppMessage({name:employee?.fullName,dates,start,end,role,appUrl,confirmed}));
  const key="mes:"+ids[0],sent=whatsappNotifiedIds().has(key);
  const btn=link?`<a class="btn btn-outline btn-small whatsapp-btn${sent?" is-sent":""}" href="${escapeHtml(link)}" target="_blank" rel="noopener" data-whatsapp-shift="${escapeHtml(key)}">${sent?"✓ Avisado • reenviar":"Avisar no WhatsApp"}</a>`:'<small class="whatsapp-missing">Sem celular válido no cadastro</small>';
  return `<div class="shift-notify-row" data-whatsapp-name="${escapeHtml(employee?.fullName||"")}"><span>${escapeHtml(employee?.fullName||"Freelancer")} <small class="muted">${dates.length} dia(s)</small></span>${btn}</div>`;
 }).join("");
 target.innerHTML=`<div class="shift-notify-box" data-whatsapp-group><b>Avise quem foi escalado</b><small class="muted">Vai uma mensagem só com todos os dias. É só tocar em Enviar e voltar aqui.</small>${people.length>1?'<button type="button" class="btn btn-small whatsapp-btn whatsapp-all" data-whatsapp-queue>Avisar todos</button>':""}${rows}</div>`;
 refreshWhatsappQueues();
}
async function submitUnavailable(event,user,employeeId=user.uid){
 event.preventDefault();const form=event.currentTarget,err=document.getElementById("unavailableError"),date=form.unavailableDate.value,reason=form.unavailableReason.value.trim();
 if(!date){err.textContent="Informe a data.";return;}
 try{const id=employeeId+"_"+date;await setDoc(doc(db,"availability",id),{uid:employeeId,date,reason,status:"reported",createdAt:serverTimestamp(),updatedAt:serverTimestamp()});sendAbsenceNotice(employeeId,"off_added",date,id,reason);form.reset();availabilitySelectedDate="";err.textContent="Folga avisada ao RH.";await loadEmployeeAgenda(user,employeeId);}
 catch(error){console.error(error);err.textContent="Não foi possível registrar. Tente novamente.";}
}
async function removeAvailability(id,user=null){
 const message=user?"Confirma que você já pode trabalhar nesta data? A indisponibilidade será removida.":"Confirma remover esta indisponibilidade da agenda?";
 if(!window.confirm(message))return;
 try{
  await deleteDoc(doc(db,"availability",id));
  if(user)sendAbsenceNotice(user.employeeId||user.uid,"off_removed",String(id).slice(-10),id);
  if(user)await loadEmployeeAgenda(user,user.employeeId||user.uid);else await loadActiveAgenda();
 }catch(error){
  console.error("Erro ao remover indisponibilidade:",error);
  window.alert("Não foi possível remover. Verifique sua conexão e as permissões.");
 }
}
// --- Avisos de indisponibilidade (14/12/2026): toda mudança do colaborador aparece no topo do Hoje ---
// Gravado depois da ação principal e sem travar nada: se falhar (sem internet, regra ainda não
// publicada), a resposta/folga já foi salva do mesmo jeito.
async function sendAbsenceNotice(employeeId,kind,date,refId,reason=""){
 if(!kind||!/^\d{4}-\d{2}-\d{2}$/.test(String(date||"")))return;
 try{await setDoc(doc(collection(db,"absence_notices")),{uid:employeeId,kind,date,refId:String(refId||"").slice(0,200),reason:String(reason||"").slice(0,120),seen:false,createdAt:serverTimestamp()});}
 catch(error){console.warn("Aviso de indisponibilidade não enviado:",error?.code||error);}
}
let dashAbsenceNames={};
async function loadDashAbsences(names=dashAbsenceNames){
 dashAbsenceNames=names;
 const box=document.getElementById("dashAbsences");if(!box)return;
 let items=[];
 try{const snap=await getDocs(query(collection(db,"absence_notices"),where("seen","==",false)));items=absenceNoticeView(snap.docs.map(d=>({id:d.id,...d.data()})),names,workDayKeyAt());}
 catch(error){console.warn("Avisos de indisponibilidade:",error?.code||error);box.innerHTML="";return;}
 box.innerHTML=items.length?`<div class="panel dash-absences"><div class="dash-absences-head"><div class="eyebrow">⚠ AVISOS DA EQUIPE</div>${items.length>1?'<button type="button" class="text-button" data-absence-seen-all>Visto em todos</button>':""}</div>${items.map(a=>`<div class="dash-absence-row ${a.bad?"is-bad":"is-good"}${a.past?" is-past":""}"><div><b>${a.bad?"✖":"✓"} ${escapeHtml(a.text)}</b><small>${escapeHtml(a.how)}${a.reason?" • “"+escapeHtml(a.reason)+"”":""} • ${a.at?escapeHtml(new Intl.DateTimeFormat("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"}).format(new Date(a.at))):""}</small></div><button type="button" class="btn btn-outline btn-small" data-absence-seen="${escapeHtml(a.id)}">Visto</button></div>`).join("")}</div>`:"";
}
async function markAbsencesSeen(ids,button){
 if(button)button.disabled=true;
 try{
  for(let i=0;i<ids.length;i+=450){const batch=writeBatch(db);ids.slice(i,i+450).forEach(id=>batch.update(doc(db,"absence_notices",id),{seen:true,seenAt:serverTimestamp()}));await batch.commit();}
  await loadDashAbsences();
 }catch(error){console.error(error);if(button)button.disabled=false;alert("Não foi possível marcar como visto. Verifique a internet.");}
}
const employeeShiftStatus=new Map();
async function respondToShift(shiftId,response,user,employeeId){
 if(!["confirmed","declined"].includes(response))return;
 const buttons=[...document.querySelectorAll('[data-respond-shift="'+CSS.escape(shiftId)+'"]')];
 buttons.forEach(button=>button.disabled=true);
 try{
  const shiftRef=doc(db,"shifts",shiftId);
  // Employee rules intentionally allow only these two response fields to change.
  await updateDoc(shiftRef,{responseStatus:response,responseAt:serverTimestamp()});
  const before=employeeShiftStatus.get(shiftId);
  if(before)sendAbsenceNotice(employeeId,absenceNoticeKind(before.responseStatus||"pending",response),before.date,shiftId);
  await loadEmployeeAgenda(user,employeeId);
 }catch(error){
  console.error("Erro ao responder convocação:",error);
  window.alert(error.code==="permission-denied"
   ?"O Firestore não autorizou salvar sua resposta. Atualize a página e tente novamente; se persistir, avise o RH."
   :"Falha ao salvar resposta ("+(error.code||"sem código")+"): "+(error.message||"erro desconhecido"));
  buttons.forEach(button=>button.disabled=false);
 }
}
// "Vou em todos" (14/12/2026): freelancers tinham de achar a aba Agenda e tocar Vou dia por dia
// (ex.: 9 toques no aviso do mês). O cartão aparece no topo do Ponto e da Agenda enquanto houver
// escala sem resposta. Mesma gravação do botão Vou (responseStatus/responseAt), num lote só.
let shiftPromptState={ids:[],done:0};
function renderShiftPrompt(prompt){
 shiftPromptState.ids=prompt.ids;
 document.querySelectorAll("[data-shift-prompt]").forEach(slot=>{
  const onPonto=slot.dataset.shiftPrompt==="ponto";
  if(!prompt.count){
   if(shiftPromptState.done){slot.hidden=false;slot.innerHTML=`<div class="shift-prompt is-done" role="status">✓ Presença confirmada ${shiftPromptState.done===1?"no dia":"nos "+shiftPromptState.done+" dias"}. Obrigado!</div>`;}
   else{slot.hidden=true;slot.innerHTML="";}
   return;
  }
  const many=prompt.count>1;
  slot.hidden=false;
  slot.innerHTML=`<div class="shift-prompt"><b>${many?"Você foi escalado(a) para "+prompt.count+" dias":"Você foi escalado(a) para "+prompt.days[0]}</b>${many?`<p class="shift-prompt-days">${prompt.days.map(d=>`<span>${escapeHtml(d)}</span>`).join("")}</p>`:""}<button type="button" class="btn btn-dark shift-prompt-yes" data-confirm-all-shifts>${many?"✓ Vou em todos":"✓ Vou"}</button><p class="form-error shift-prompt-error" role="alert"></p><small class="shift-prompt-hint">${onPonto?`Não pode algum dia? <button type="button" class="text-button" data-go-agenda>Responder dia a dia</button>`:"Não pode algum dia? Toque em Não vou no dia, aqui embaixo."}</small></div>`;
 });
}
async function confirmAllShifts(user,employeeId){
 const ids=[...shiftPromptState.ids];if(!ids.length)return;
 const buttons=[...document.querySelectorAll("[data-confirm-all-shifts]")];
 buttons.forEach(b=>{b.disabled=true;b.textContent="Confirmando…";});
 try{
  // Lote do Firestore aceita até 500 gravações: divide em blocos de 450.
  for(let i=0;i<ids.length;i+=450){
   const batch=writeBatch(db);
   ids.slice(i,i+450).forEach(id=>batch.update(doc(db,"shifts",id),{responseStatus:"confirmed",responseAt:serverTimestamp()}));
   await batch.commit();
  }
  shiftPromptState.done=ids.length;
  navigator.vibrate?.(40);
  await loadEmployeeAgenda(user,employeeId);
  setTimeout(()=>{shiftPromptState.done=0;if(!shiftPromptState.ids.length)renderShiftPrompt({count:0,ids:[],days:[]});},6000);
 }catch(error){
  console.error("Erro ao confirmar escalas:",error);
  document.querySelectorAll(".shift-prompt-error").forEach(e=>e.textContent=error.code==="permission-denied"?"Não foi possível salvar. Atualize a página e tente de novo; se continuar, avise o RH.":"Sem conexão? Verifique a internet e toque de novo.");
  buttons.forEach(b=>{b.disabled=false;b.textContent=ids.length>1?"✓ Vou em todos":"✓ Vou";});
 }
}
// Calendário do mês em "Minhas escalas": dias escalados coloridos pela resposta; tocar no dia leva à escala na lista.
const shiftCalendarState={shifts:[],today:"",month:""};
function buildShiftCalendar(shifts,month,today){
 const todayMonth=(today||todayKey()).slice(0,7);
 const requested=/^\\d{4}-\\d{2}$/.test(month||"")?month:todayMonth;
 const min=todayMonth,max=addMonths(todayMonth,5);
 const monthKey=requested<min?min:requested>max?max:requested;
 return {monthKey};
}
function availabilityDateKey(year,month,day){
 return String(year).padStart(4,"0")+"-"+String(month).padStart(2,"0")+"-"+String(day).padStart(2,"0");
}
function renderShiftCalendar(){
 const target=document.getElementById("myCalendar");if(!target)return;
 const {shifts,today}=shiftCalendarState,todayMonth=today.slice(0,7);
 const cal=buildShiftCalendar(shifts,shiftCalendarState.month,today);
 const labels={pending:"aguardando resposta",confirmed:"confirmado",declined:"não vai",past:"já passou"};
 const first=cal.monthKey+"-01",parts=cal.monthKey.split("-").map(Number),offset=new Date(parts[0],parts[1]-1,1,12).getDay(),days=new Date(parts[0],parts[1],0,12).getDate();
 const shiftByDate=new Map(shifts.filter(s=>s.status!=="cancelled").map(s=>[s.date,s]));
 const cells=[];
 for(let n=0;n<offset;n++)cells.push('<span class="cal-day is-empty"></span>');
 for(let day=1;day<=days;day++){
  const date=availabilityDateKey(parts[0],parts[1],day),shift=shiftByDate.get(date),status=shift?shiftResponseView(shift.responseStatus,shift.autoConfirmed===true):null;
  const off=availabilityCalendarDates.has(date),selected=date===availabilitySelectedDate,past=date<today;
  const classes='cal-day'+(status?' has-shift is-'+(shift.responseStatus==="declined"?"declined":shift.responseStatus==="confirmed"||shift.autoConfirmed?"confirmed":"pending"):'')+(off?' is-unavailable':'')+(selected?' is-selected':'')+(date===today?' is-today':'')+(past?' is-past':'');
  cells.push('<button type="button" class="'+classes+'" data-cal-date="'+date+'" aria-pressed="'+(selected?'true':'false')+'" aria-label="'+day+(status?', escala '+(labels[shift.responseStatus]||'confirmada'):'')+(off?', indisponibilidade avisada':'')+'">'+day+(off?'<i class="cal-off-dot" aria-hidden="true"></i>':'')+'</button>');
 }
 const monthLabel=new Date(parts[0],parts[1]-1,1,12).toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
 const pending=shifts.filter(s=>s.date>=today&&s.date.startsWith(cal.monthKey)&&s.status!=="cancelled"&&(!s.responseStatus||s.responseStatus==="pending")).length;
 target.innerHTML='<div class="emp-cal"><div class="emp-cal-head"><button type="button" class="cal-nav" data-cal-move="-1" '+(cal.monthKey<=todayMonth?'disabled':'')+' aria-label="Mês anterior">‹</button><b>'+monthLabel+'</b><button type="button" class="cal-nav" data-cal-move="1" '+(cal.monthKey>=addMonths(todayMonth,5)?'disabled':'')+' aria-label="Próximo mês">›</button></div><div class="emp-cal-grid">'+WEEKDAY_SHORT.map(w=>'<span class="cal-wd">'+w.slice(0,1)+'</span>').join("")+cells.join("")+'</div><div class="emp-cal-legend"><span class="is-confirmed">Escala confirmada</span><span class="is-pending">Aguardando resposta</span><span class="is-declined">Não vou</span><span class="is-unavailable">Não posso trabalhar</span></div><p class="emp-cal-count">Toque em qualquer dia futuro para avisar indisponibilidade.'+(pending?' '+pending+' convocação(ões) aguardando resposta.':'')+'</p></div>';
 const dateInput=document.getElementById("unavailableDate"),submit=document.getElementById("unavailableSubmit"),form=document.getElementById("unavailableForm");
 if(dateInput)dateInput.value=availabilitySelectedDate;
 if(form)form.hidden=!availabilitySelectedDate;
 if(submit){submit.disabled=!availabilitySelectedDate;submit.textContent="Avisar RH";}
}
function bindShiftCalendar(){
 const target=document.getElementById("myCalendar");if(!target||target.dataset.bound)return;target.dataset.bound="1";
 target.addEventListener("click",event=>{
  const move=event.target.closest("[data-cal-move]");
  if(move){shiftCalendarState.month=addMonths(shiftCalendarState.month,Number(move.dataset.calMove));renderShiftCalendar();return;}
  const day=event.target.closest("[data-cal-date]");
  if(day){
   const date=day.dataset.calDate;
   if(date>=todayKey()){availabilitySelectedDate=date;renderShiftCalendar();const error=document.getElementById("unavailableError");if(error)error.textContent="";}
   const row=document.querySelector('#myShifts [data-shift-date="'+CSS.escape(date)+'"]');
   if(row){row.scrollIntoView({behavior:"smooth",block:"center"});row.classList.add("is-flash");setTimeout(()=>row.classList.remove("is-flash"),1200);}
  }
 });
}
let availabilitySelectedDate="";
let availabilityCalendarDates=new Set();
async function loadEmployeeAgenda(user,employeeId=user.uid){
 const shiftsTarget=document.getElementById("myShifts"),unavailableTarget=document.getElementById("myUnavailable");if(!shiftsTarget||!unavailableTarget)return;
 const today=todayKey();
 let allShifts=[],requests=[];
 let shiftsError=null,availabilityError=null;
 try{
  const shifts=await getDocs(query(collection(db,"shifts"),where("uid","==",employeeId)));
  allShifts=shifts.docs.map(d=>({id:d.id,...d.data()}));
 }catch(error){shiftsError=error;console.error("RH Città - falha ao carregar escalas:",error);}
 try{
  const unavailable=await getDocs(query(collection(db,"availability"),where("uid","==",employeeId)));
  requests=unavailable.docs.map(d=>({id:d.id,...d.data()})).filter(u=>u.status!=="cancelled").sort((a,b)=>a.date.localeCompare(b.date));
 }catch(error){availabilityError=error;console.error("RH Città - falha ao carregar indisponibilidades:",error);}
 employeeShiftStatus.clear();allShifts.forEach(s=>employeeShiftStatus.set(s.id,{date:s.date,responseStatus:s.responseStatus}));
 const future=allShifts.filter(s=>(s.date||"")>=today&&s.status!=="cancelled").sort((a,b)=>a.date.localeCompare(b.date));
 shiftCalendarState.shifts=allShifts;shiftCalendarState.today=today;
 if(!shiftCalendarState.month)shiftCalendarState.month=today.slice(0,7);
 shiftsTarget.innerHTML=shiftsError?'<p class="form-error">Não foi possível carregar as escalas. Tente atualizar a Agenda.</p>':future.length?future.map(s=>{
  const view=shiftResponseView(s.responseStatus,s.autoConfirmed===true);
  const buttons=`<div class="shift-response-actions">${view.actions.map(a=>`<button type="button" class="btn ${a.primary?"btn-dark":"btn-outline"}" data-respond-shift="${escapeHtml(s.id)}" data-response="${a.response}">${a.label}</button>`).join("")}</div>`;
  return `<article class="agenda-row employee-shift-row${view.answered?" is-answered":""}" data-shift-date="${escapeHtml(s.date)}"><div><b>${clockShortDateLabel(new Date(s.date+"T12:00:00"))}</b><small>${escapeHtml(shiftTimeLabel(s))} ${s.role?"• "+escapeHtml(s.role):""}</small><span class="shift-response ${view.cls}">${view.label}</span></div>${view.answered?`<details class="shift-change"><summary>${view.changeLabel}</summary>${buttons}</details>`:buttons}</article>`;
 }).join(""):'<p class="muted">Nenhuma escala marcada.</p>';
 const badge=document.getElementById("employeeAgendaBadge");
 if(badge){const pending=future.filter(s=>!s.responseStatus||s.responseStatus==="pending").length;badge.hidden=!!shiftsError||!pending;badge.textContent=pending?String(pending):"";}
 renderShiftPrompt(shiftsError?[]:pendingShiftPrompt(future,today));
 availabilityCalendarDates=new Set(requests.map(u=>u.date));
 renderShiftCalendar();
 unavailableTarget.innerHTML=availabilityError?'<p class="form-error">Não foi possível carregar suas indisponibilidades. As escalas continuam disponíveis.</p>':requests.length?requests.map(u=>`<article class="agenda-row"><div><b>${clockShortDateLabel(new Date(u.date+"T12:00:00"))}</b><small>${escapeHtml(u.reason||"Folga avisada")}</small></div><button type="button" class="text-button agenda-action" data-remove-my-availability="${escapeHtml(u.id)}">Já posso trabalhar</button></article>`).join(""):'<p class="muted emp-list-empty">Nenhuma folga avisada.</p>';
}


const recruitmentStages=[
 {id:"new",label:"Novo contato",color:"blue"},
 {id:"review",label:"Em avaliação",color:"amber"},
 {id:"interview",label:"Entrevista agendada",color:"purple"},
 {id:"approved",label:"Aprovado",color:"green"},
 {id:"rejected",label:"Não selecionado",color:"gray"},
 {id:"hired",label:"Contratado",color:"green"}
];
let recruitmentCache=[];
function recruitmentTemplate(){
 return `<div class="welcome-row"><div><div class="eyebrow">BANCO DE TALENTOS</div><h1>Banco de talentos</h1><p class="muted">Organize contatos, avaliações e oportunidades para futuras contratações.</p></div><span class="demo-tag">CAPTAÇÃO</span></div>
 <div class="recruitment-toolbar"><input id="candidateSearch" type="search" placeholder="Pesquisar por nome, telefone ou função..." aria-label="Pesquisar candidatos"><select id="candidateStageFilter" aria-label="Filtrar por etapa"><option value="">Todas as etapas</option>${recruitmentStages.map(s=>`<option value="${s.id}">${s.label}</option>`).join("")}</select><button class="btn btn-outline" id="copyCandidateLinkBtn" type="button">Copiar link</button><button class="btn btn-outline" id="shareCandidateLinkBtn" type="button">Enviar pelo WhatsApp</button><button class="btn btn-dark" id="newCandidateBtn" type="button">+ Novo candidato</button></div>
 <div class="recruitment-summary" id="recruitmentSummary"></div>
 <div class="panel candidate-form-panel" id="candidateFormPanel" hidden><div class="panel-heading"><div><div class="eyebrow">NOVO REGISTRO</div><h2>Cadastrar candidato</h2></div><button class="text-button" id="closeCandidateForm" type="button">Fechar</button></div>
 <form id="candidateForm" class="goal-form"><div class="goal-fields"><label>Nome completo<input id="candidateName" maxlength="100" required></label><label>Celular / WhatsApp<input id="candidatePhone" type="tel" maxlength="25" required></label><label>Função pretendida<input id="candidateRole" maxlength="80" placeholder="Ex.: salão, cozinha, bar" required></label><label>E-mail Google (para acesso futuro)<input id="candidateEmail" type="email" maxlength="120"></label><label>Experiência profissional<input id="candidateExperience" maxlength="300" placeholder="Resumo da experiência"></label><label>Data do primeiro contato<input id="candidateContactDate" type="date" required></label><label>Etapa inicial<select id="candidateStage"><option value="new">Novo contato</option><option value="review">Em avaliação</option><option value="interview">Entrevista agendada</option></select></label></div><label class="candidate-notes-label">Observações<textarea id="candidateNotes" rows="3" maxlength="1000" placeholder="Anotações e histórico do contato"></textarea></label><p class="form-error" id="candidateError" role="alert"></p><button class="btn btn-dark" id="saveCandidateBtn" type="submit">Salvar candidato</button></form></div>
 <div class="candidate-grid" id="candidateGrid"><div class="panel"><p class="muted">Carregando banco de talentos...</p></div></div>`;
}
function renderRecruitmentCards(){
 const term=(document.getElementById("candidateSearch")?.value||"").trim().toLocaleLowerCase("pt-BR");
 const stage=document.getElementById("candidateStageFilter")?.value||"";
 const filtered=recruitmentCache.filter(c=>(!stage||c.stage===stage)&&[c.name,c.phone,...(Array.isArray(c.roles)?c.roles:[c.role||""])].some(v=>(v||"").toLocaleLowerCase("pt-BR").includes(term)));
 const summary=document.getElementById("recruitmentSummary");
 if(summary)summary.innerHTML=recruitmentStages.map(s=>`<div class="recruitment-count"><strong>${recruitmentCache.filter(c=>c.stage===s.id).length}</strong><span>${s.label}</span></div>`).join("");
 const grid=document.getElementById("candidateGrid");if(!grid)return;
 grid.innerHTML=filtered.length?filtered.map(c=>{
  const s=recruitmentStages.find(x=>x.id===c.stage)||recruitmentStages[0];
  return `<article class="candidate-card"><div class="candidate-card-top"><span class="candidate-stage stage-${s.color}">${s.label}</span><small>${dateLabel(c.contactDate)}</small></div><div class="candidate-source">${c.source==="public_link"?"Cadastro pelo link público":"Cadastro interno"}</div><h2>${escapeHtml(c.name)}</h2><p class="candidate-role">${escapeHtml(Array.isArray(c.roles)&&c.roles.length?c.roles.join(" • "):c.role||"")}</p><div class="candidate-meta"><span>☎ ${escapeHtml(c.phone)}</span>${c.hasExperience?`<span>Já trabalhou em bar/restaurante: ${c.hasExperience==="sim"?"Sim":"Não"}</span>`:""}${c.ownTransport?`<span>Transporte próprio: ${c.ownTransport==="sim"?"Sim":"Não"}</span>`:""}${c.experience?`<span>Experiência: ${escapeHtml(c.experience)}</span>`:""}${c.availability?`<span>Disponibilidade: ${escapeHtml(c.availability)}</span>`:""}${c.referralName?`<span>Indicado por: ${escapeHtml(c.referralName)}</span>`:""}</div>${c.notes?`<p class="candidate-notes">${escapeHtml(c.notes)}</p>`:""}<div class="candidate-card-bottom"><label>Atualizar etapa<select class="candidate-stage-select" data-candidate-id="${escapeHtml(c.id)}">${recruitmentStages.map(x=>`<option value="${x.id}" ${x.id===c.stage?"selected":""}>${x.label}</option>`).join("")}</select></label>${c.email?`<small>${escapeHtml(c.email)}</small>`:""}${c.stage==="approved"?`<button class="btn btn-dark candidate-promote" data-candidate-id="${escapeHtml(c.id)}" type="button">Promover para equipe</button>`:""}<button class="text-button candidate-delete" data-candidate-id="${escapeHtml(c.id)}" type="button">Excluir</button></div></article>`;
 }).join(""):'<div class="panel candidate-empty"><b>Nenhum candidato encontrado</b><p class="muted">Ajuste os filtros ou cadastre um novo contato.</p></div>';
}
async function loadRecruitment(){
 const grid=document.getElementById("candidateGrid");if(!grid)return;
 grid.innerHTML='<div class="panel"><p class="muted">Carregando banco de talentos...</p></div>';
 try{
  const snap=await getDocs(collection(db,"recruitment_candidates"));
  recruitmentCache=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.contactDate||"").localeCompare(a.contactDate||""));
  renderRecruitmentCards();
 }catch(error){console.error("Erro ao carregar candidatos:",error);grid.innerHTML='<div class="panel"><p class="form-error">Não foi possível carregar os candidatos. Confira as regras do Firestore.</p></div>';}
}
async function saveCandidate(event){
 event.preventDefault();const form=event.currentTarget,button=document.getElementById("saveCandidateBtn"),error=document.getElementById("candidateError");
 const candidate={name:document.getElementById("candidateName").value.trim(),phone:document.getElementById("candidatePhone").value.trim(),email:document.getElementById("candidateEmail").value.trim().toLowerCase(),role:document.getElementById("candidateRole").value.trim(),experience:document.getElementById("candidateExperience").value.trim(),contactDate:document.getElementById("candidateContactDate").value,stage:document.getElementById("candidateStage").value,notes:document.getElementById("candidateNotes").value.trim(),source:"internal"};
 if(!candidate.name||!candidate.phone||!candidate.role||!candidate.contactDate){error.textContent="Preencha nome, telefone, função e data do contato.";return;}
 button.disabled=true;button.textContent="Salvando...";
 try{const ref=doc(collection(db,"recruitment_candidates"));await setDoc(ref,{...candidate,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:auth.currentUser.uid});form.reset();document.getElementById("candidateFormPanel").hidden=true;await loadRecruitment();}
 catch(err){console.error(err);error.textContent="Não foi possível salvar. Confira as regras do Firestore e tente novamente.";}
 finally{button.disabled=false;button.textContent="Salvar candidato";}
}
async function promoteCandidate(id,button){const candidate=recruitmentCache.find(c=>c.id===id);if(!candidate||candidate.stage!=="approved")return;let email=String(candidate.email||"").trim().toLowerCase();if(!email)email=String(prompt("Informe o e-mail Google verificado que será usado pelo freelancer para acessar o RH:")||"").trim().toLowerCase();if(!email.includes("@")||email.includes(" ")||email.lastIndexOf(".")<=email.indexOf("@")+1){alert("Informe um e-mail válido antes de promover.");return;}if(!confirm(`Criar cadastro ativo para ${candidate.name}? O candidato será mantido no histórico como contratado.`))return;button.disabled=true;try{const matches=await getDocs(query(collection(db,"employees"),where("email","==",email)));if(!matches.empty)throw new Error("Já existe um cadastro com este e-mail. Confira a equipe antes de continuar.");const ref=doc(collection(db,"employees"));const today=todayKey();await setDoc(ref,{uid:ref.id,fullName:candidate.name,phone:candidate.phone||"",email,status:"active",birthDate:"",birthday:"",admissionDate:today,goalsEligibleAt:Timestamp.fromDate(calculateGoalsEligibleAt(today)),goalsManualOverride:false,pixKey:"",roles:rolesFromCandidate(Array.isArray(candidate.roles)&&candidate.roles.length?candidate.roles:candidate.role),source:"recruitment",recruitmentCandidateId:id,linkedUid:null,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:auth.currentUser.uid});await updateDoc(doc(db,"recruitment_candidates",id),{stage:"hired",hiredEmployeeId:ref.id,hiredAt:serverTimestamp(),updatedAt:serverTimestamp()});await Promise.all([loadRecruitment()]);alert("Cadastro criado. O freelancer poderá entrar com a conta Google verificada correspondente ao e-mail informado.");}catch(error){console.error(error);alert(error.message||"Não foi possível promover o candidato.");}finally{button.disabled=false;}}
async function updateCandidateStage(id,stage){
 if(!recruitmentStages.some(s=>s.id===stage))return;
 try{await updateDoc(doc(db,"recruitment_candidates",id),{stage,updatedAt:serverTimestamp()});const item=recruitmentCache.find(c=>c.id===id);if(item)item.stage=stage;renderRecruitmentCards();}
 catch(error){console.error(error);alert("Não foi possível atualizar a etapa do candidato.");await loadRecruitment();}
}
async function deleteCandidate(id){
 const item=recruitmentCache.find(c=>c.id===id);if(!item||!confirm(`Excluir o cadastro de ${item.name}?`))return;
 try{await deleteDoc(doc(db,"recruitment_candidates",id));await loadRecruitment();}
 catch(error){console.error(error);alert("Não foi possível excluir o candidato.");}
}
function bindRecruitment(){
 document.getElementById("copyCandidateLinkBtn").addEventListener("click",async()=>{const url=new URL("cadastro/",window.location.href).href;try{await navigator.clipboard.writeText(url);const button=document.getElementById("copyCandidateLinkBtn");button.textContent="Link copiado!";setTimeout(()=>button.textContent="Copiar link público",2200);}catch(error){prompt("Copie o link de cadastro:",url);}});
 document.getElementById("shareCandidateLinkBtn").addEventListener("click",()=>{const url=new URL("cadastro/",window.location.href).href;const message=`Olá! O Città Boteco de Vinhos está recebendo cadastros para o nosso Banco de Talentos. Se tiver interesse em fazer parte da equipe, preencha seus dados neste link: ${url}`;window.open(`https://wa.me/?text=${encodeURIComponent(message)}`,"_blank","noopener");});
 document.getElementById("newCandidateBtn").addEventListener("click",()=>{document.getElementById("candidateFormPanel").hidden=false;document.getElementById("candidateName").focus();});
 document.getElementById("closeCandidateForm").addEventListener("click",()=>document.getElementById("candidateFormPanel").hidden=true);
 document.getElementById("candidateForm").addEventListener("submit",saveCandidate);
 document.getElementById("candidateSearch").addEventListener("input",renderRecruitmentCards);
 document.getElementById("candidateStageFilter").addEventListener("change",renderRecruitmentCards);
 document.getElementById("candidateGrid").addEventListener("change",event=>{if(event.target.matches(".candidate-stage-select"))updateCandidateStage(event.target.dataset.candidateId,event.target.value);});
 document.getElementById("candidateGrid").addEventListener("click",event=>{const promote=event.target.closest(".candidate-promote");if(promote)promoteCandidate(promote.dataset.candidateId,promote);const btn=event.target.closest(".candidate-delete");if(btn)deleteCandidate(btn.dataset.candidateId);});
 loadRecruitment();
}


let serviceTeam=[];
function timeClockAdminTemplate(){
 return '<div class="panel"><div class="panel-heading"><div><div class="eyebrow">PONTO DO DIA</div><h2>Ponto do dia</h2></div><button class="btn btn-outline" id="reloadTimeClock" type="button">Atualizar</button></div><label class="clock-day-filter">Dia<input id="clockDayFilter" type="date"></label><p class="muted" id="clockDayStats">Carregando marcações...</p><div id="clockAdminNotice" class="clock-admin-notice" role="status" aria-live="assertive" hidden></div><div id="timeClockAdminList"><p class="muted">Carregando marcações...</p></div></div>';
}
function clockEntryDayKey(value){
 const date=value&&typeof value.toDate==="function"?value.toDate():value instanceof Date?value:null;
 if(!date)return "";
 const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
 const values=Object.fromEntries(parts.map(part=>[part.type,part.value]));
 return values.year+"-"+values.month+"-"+values.day;
}
function clockDayPaymentId(day,employeeId){return day+"_"+employeeId;}
function renderTimeClockAdmin(){
 const target=document.getElementById("timeClockAdminList"),dateInput=document.getElementById("clockDayFilter");
 if(!target)return;
 const day=dateInput?.value||workDayKeyAt(),byEmployee=new Map();
 timeClockAdminRows.filter(entry=>clockEntryDayKey(entry.entryAt)===day).forEach(entry=>{
  const employeeId=entry.employeeId||entry.uid||entry.id;
  if(!byEmployee.has(employeeId))byEmployee.set(employeeId,{employeeId,name:entry.employeeName||"Freelancer",entries:[]});
  byEmployee.get(employeeId).entries.push(entry);
 });
 const groups=[...byEmployee.values()].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"));
 const entryCount=groups.reduce((sum,group)=>sum+group.entries.length,0),openCount=groups.reduce((sum,group)=>sum+group.entries.filter(entry=>!entry.exitAt).length,0);
 const stats=document.getElementById("clockDayStats");
 if(stats)stats.textContent=groups.length+" colaborador(es) no dia • "+entryCount+" marcação(ões) • "+openCount+" em andamento";
 target.innerHTML=groups.length?groups.map(group=>{
  group.entries.sort((a,b)=>(a.entryAt?.toMillis?.()||0)-(b.entryAt?.toMillis?.()||0));
  const completedMinutes=group.entries.reduce((sum,entry)=>sum+(entry.exitAt?clockDurationMinutes(entry.entryAt,entry.exitAt)||0:0),0),openEntries=group.entries.filter(entry=>!entry.exitAt).length;
  const totalHours='<small class="clock-day-total">Horas encerradas: '+clockFormatMinutes(completedMinutes)+(openEntries?' • '+openEntries+' registro(s) em andamento, ainda não somado(s)':'')+'</small>';
  const entryDetails=group.entries.map(entry=>{
   const note=entry.entryAdjustmentReason||entry.adjustmentReason||"";
   const label=entry.entryAdjusted?"Entrada ajustada pelo RH":entry.manuallyAdded?(entry.exitManuallyAdded?"Turno registrado pelo RH":"Entrada registrada pelo RH"):"";
   const adjust='<button class="btn btn-outline" type="button" data-adjust-clock="'+escapeHtml(entry.id)+'">Ajustar entrada</button>';
   const exitLabel=entry.exitAdjusted?"Saída ajustada pelo RH":"";
   const exitNote=entry.exitAdjustmentReason||"";
   const adjustExit='<button class="btn btn-outline" type="button" data-adjust-exit="'+escapeHtml(entry.id)+'">'+(entry.exitAt?"Corrigir saída":"Registrar saída esquecida")+'</button>';
   const removeEntry='<button class="btn btn-outline btn-danger-outline" type="button" data-delete-clock="'+escapeHtml(entry.id)+'">Excluir marcação</button>';
   const exitDisplay=entry.exitAt?(clockEntryDayKey(entry.exitAt)!==clockEntryDayKey(entry.entryAt)?clockDateLabel(entry.exitAt)+' '+clockTimeLabel(entry.exitAt):clockTimeLabel(entry.exitAt)):"em aberto";
   return '<div class="clock-entry-detail"><small>Entrada '+clockTimeLabel(entry.entryAt)+' • Saída '+exitDisplay+(label?' • '+label:'')+(exitLabel?' • '+exitLabel:'')+(note?' • Motivo: '+escapeHtml(note):'')+(exitNote?' • Motivo da saída: '+escapeHtml(exitNote):'')+'</small>'+adjust+adjustExit+removeEntry+'</div>';
  }).join("");
  return '<article class="clock-day-row"><div class="clock-day-person"><b>'+escapeHtml(group.name)+'</b>'+totalHours+entryDetails+'</div></article>';
 }).join(""):'<p class="muted">Nenhuma marcação neste dia.</p>';
 const showForgottenForm=(formId,focusId)=>{showClockForm(formId);const form=document.getElementById(formId);requestAnimationFrame(()=>{form.scrollIntoView({behavior:"smooth",block:"center"});document.getElementById(focusId).focus();});};
 target.querySelectorAll("[data-adjust-clock]").forEach(button=>button.addEventListener("click",()=>{
  const entry=timeClockAdminRows.find(item=>item.id===button.dataset.adjustClock);if(!entry)return;
  document.getElementById("adjustClockEntryId").value=entry.id;
  document.getElementById("adjustClockDate").value=clockEntryDayKey(entry.entryAt);
  document.getElementById("adjustClockTime").value=clockTimeLabel(entry.entryAt);
  document.getElementById("adjustClockReason").value="";
  showForgottenForm("adjustClockEntryForm","adjustClockTime");
 }));
 target.querySelectorAll("[data-delete-clock]").forEach(button=>button.addEventListener("click",()=>deleteClockEntry(button.dataset.deleteClock,button)));
 target.querySelectorAll("[data-adjust-exit]").forEach(button=>button.addEventListener("click",()=>{
  const entry=timeClockAdminRows.find(item=>item.id===button.dataset.adjustExit);if(!entry)return;
  document.getElementById("adjustClockExitId").value=entry.id;
  document.getElementById("adjustClockExitDate").value=entry.exitAt?clockEntryDayKey(entry.exitAt):clockEntryDayKey(entry.entryAt);
  document.getElementById("adjustClockExitTime").value=entry.exitAt?clockTimeLabel(entry.exitAt):"";
  document.getElementById("adjustClockExitReason").value=entry.exitAt?"":"Esqueceu de marcar a saída";
  document.getElementById("adjustClockExitHeading").textContent=entry.exitAt?"Corrigir saída":"Registrar saída esquecida";
  showForgottenForm("adjustClockExitForm","adjustClockExitTime");
 }));
 if(pendingExitFixId){const btn=target.querySelector('[data-adjust-exit="'+CSS.escape(pendingExitFixId)+'"]');if(btn){pendingExitFixId=null;btn.click();}}
}
// Mostra um formulário de correção por vez, logo acima da lista do dia.
function showClockForm(formId){
 ["manualClockEntryForm","adjustClockEntryForm","adjustClockExitForm"].forEach(id=>{const form=document.getElementById(id);if(form)form.hidden=id!==formId;});
}
function showForgottenShiftForm(){
 const employee=document.getElementById("forgotEntryEmployee"),date=document.getElementById("clockDayFilter")?.value||workDayKeyAt();
 document.getElementById("forgotEntryDate").value=date;syncForgotExitDate(true);
 document.getElementById("manualClockEntryError").textContent="";
 showClockForm("manualClockEntryForm");
 const form=document.getElementById("manualClockEntryForm");
 requestAnimationFrame(()=>{form.scrollIntoView({behavior:"smooth",block:"center"});employee?.focus();});
}
// Data da saída acompanha a data do turno: mesmo dia ou dia seguinte.
let forgotShiftDateSeen="";
function syncForgotExitDate(reset=false){
 const date=document.getElementById("forgotEntryDate")?.value||"",exitInput=document.getElementById("forgotExitDate");if(!exitInput)return;
 const wasNextDay=!reset&&forgotShiftDateSeen&&exitInput.value===addDaysToDateKey(forgotShiftDateSeen,1);
 exitInput.min=date;exitInput.max=date?addDaysToDateKey(date,1):"";
 exitInput.value=date?(wasNextDay?addDaysToDateKey(date,1):date):"";
 forgotShiftDateSeen=date;updateForgotExitShortcuts();
}
function setForgotExitDay(nextDay){
 const date=document.getElementById("forgotEntryDate")?.value,error=document.getElementById("manualClockEntryError");
 if(!date){error.textContent="Informe primeiro a data do turno.";return;}
 document.getElementById("forgotExitDate").value=nextDay?addDaysToDateKey(date,1):date;
 error.textContent="";updateForgotExitShortcuts();
}
function updateForgotExitShortcuts(){
 const date=document.getElementById("forgotEntryDate")?.value,end=document.getElementById("forgotExitDate")?.value;
 const same=document.getElementById("forgotExitSameDay"),next=document.getElementById("forgotExitNextDay");if(!same||!next)return;
 const isSame=!!date&&end===date,isNext=!!date&&end===addDaysToDateKey(date,1);
 same.setAttribute("aria-pressed",String(isSame));same.classList.toggle("btn-dark",isSame);same.classList.toggle("btn-outline",!isSame);
 next.setAttribute("aria-pressed",String(isNext));next.classList.toggle("btn-dark",isNext);next.classList.toggle("btn-outline",!isNext);
}
// Saída antes da entrada no mesmo dia normalmente é turno que passou da meia-noite.
function suggestForgotNextDay(){
 const date=document.getElementById("forgotEntryDate")?.value,exitDate=document.getElementById("forgotExitDate"),start=document.getElementById("forgotEntryTime")?.value,end=document.getElementById("forgotExitTime")?.value;
 if(date&&exitDate&&start&&end&&exitDate.value===date&&end<=start){exitDate.value=addDaysToDateKey(date,1);updateForgotExitShortcuts();}
}
function showNewClockEntryNotice(entry){
 if(entry.source!=="employee")return;
 const notice=document.getElementById("clockAdminNotice");if(!notice)return;
 const name=entry.employeeName||"Colaborador",time=clockTimeLabel(entry.entryAt);
 notice.innerHTML='<div><b>Nova entrada registrada</b><span>'+escapeHtml(name)+' • '+escapeHtml(time)+'</span></div><button class="text-button" type="button" data-dismiss-clock-notice>Dispensar</button>';
 notice.hidden=false;
 if(typeof Notification!=="undefined"&&Notification.permission==="granted"){
  try{const browserNotice=new Notification("Nova entrada no Ponto do dia",{body:name+" registrou entrada às "+time+"."});browserNotice.onclick=()=>window.focus();}catch(error){console.warn(error);}
 }
}
function enableClockBrowserNotifications(){
 const status=document.getElementById("clockNotificationStatus");
 if(typeof Notification==="undefined"){if(status)status.textContent="Este navegador não oferece notificações.";return;}
 if(Notification.permission==="granted"){if(status)status.textContent="Avisos do navegador ativados.";return;}
 if(Notification.permission==="denied"){if(status)status.textContent="Notificações bloqueadas nas configurações do navegador.";return;}
 Notification.requestPermission().then(permission=>{if(status)status.textContent=permission==="granted"?"Avisos do navegador ativados.":"Avisos nesta tela continuam ativos.";});
}
function saoPauloClockDate(dateValue,timeValue){
 if(!dateValue||!timeValue)return null;
 const date=new Date(dateValue+"T"+timeValue+":00-03:00");
 return Number.isNaN(date.getTime())?null:date;
}
async function loadClockEntryEmployees(){
 const select=document.getElementById("forgotEntryEmployee"),reportSelect=document.getElementById("clockReportEmployee");if(!select&&!reportSelect)return;
 try{
  const snap=await getDocs(collection(db,"employees"));
  const people=snap.docs.map(item=>({id:item.id,...item.data()})).filter(person=>person.status==="active").sort((a,b)=>(a.fullName||"").localeCompare(b.fullName||"","pt-BR"));
  const options=people.map(person=>'<option value="'+escapeHtml(person.id)+'">'+escapeHtml(person.fullName||"Colaborador")+'</option>').join("");
  if(select)select.innerHTML='<option value="">Selecione</option>'+options;
  if(reportSelect)reportSelect.innerHTML='<option value="">Todos</option>'+options;
 }catch(error){console.error(error);const message=document.getElementById("manualClockEntryError");if(message)message.textContent="Não foi possível carregar os colaboradores ativos.";}
}
async function saveForgottenClockEntry(event){
 event.preventDefault();
 const errorEl=document.getElementById("manualClockEntryError"),button=document.getElementById("saveForgottenEntry");
 const employeeId=document.getElementById("forgotEntryEmployee").value,employee=document.getElementById("forgotEntryEmployee"),date=document.getElementById("forgotEntryDate").value,time=document.getElementById("forgotEntryTime").value,reason=document.getElementById("forgotEntryReason").value.trim();
 const exitDateValue=document.getElementById("forgotExitDate").value,exitTime=document.getElementById("forgotExitTime").value;
 const entryDate=saoPauloClockDate(date,time);
 if(!employeeId||!entryDate){errorEl.textContent="Selecione o colaborador, a data e o horário da entrada.";return;}
 if(entryDate.getTime()>Date.now()){errorEl.textContent="O horário da entrada não pode estar no futuro.";return;}
 let exitDate=null;
 if(exitTime){
  if(exitDateValue!==date&&exitDateValue!==addDaysToDateKey(date,1)){errorEl.textContent="A data da saída deve ser o mesmo dia do turno ou o dia seguinte.";return;}
  exitDate=saoPauloClockDate(exitDateValue,exitTime);
  const validation=validateClockExit(entryDate,exitDate,new Date());
  if(!validation.valid){errorEl.textContent=validation.reason==="exit-before-entry"?"A saída deve ser posterior à entrada. Se o turno passou da meia-noite, marque a saída no dia seguinte.":validation.reason==="exit-in-future"?"A saída não pode estar no futuro.":validation.reason==="shift-too-long"?"O turno não pode ultrapassar 16 horas; confira a data e o horário.":"Não foi possível validar as datas do turno.";return;}
 }
 const sameDay=await getDocs(clockEntriesRangeQuery(date,date)).catch(()=>null);
 if((sameDay?sameDay.docs.map(d=>d.data()):timeClockAdminRows).some(item=>(item.employeeId||item.uid)===employeeId&&clockEntryDayKey(item.entryAt)===date)){errorEl.textContent="Já há uma marcação desta pessoa neste dia. Use “Ajustar entrada” ou “Corrigir saída” na marcação existente.";return;}
 const name=employee.selectedOptions[0]?.textContent||"Colaborador";
 button.disabled=true;
 try{
  const record={employeeId,uid:employeeId,employeeName:name,entryAt:Timestamp.fromDate(entryDate),exitAt:exitDate?Timestamp.fromDate(exitDate):null,entryLatitude:null,entryLongitude:null,entryAccuracy:null,entryDistanceMeters:null,entryLocationCapturedAt:null,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),source:"admin_manual",manuallyAdded:true,adjustmentReason:reason,createdBy:auth.currentUser.uid};
  if(exitDate)record.exitManuallyAdded=true;
  await setDoc(doc(collection(db,"time_entries")),record);
  errorEl.textContent=exitDate?"Turno registrado.":"Entrada registrada. Registre a saída quando o turno terminar.";
  document.getElementById("forgotEntryTime").value="";
  document.getElementById("forgotExitTime").value="";
  document.getElementById("forgotEntryReason").value="";
  syncForgotExitDate(true);
 }catch(error){console.error(error);errorEl.textContent="Não foi possível registrar o turno. Verifique as permissões do Firestore.";}
 finally{button.disabled=false;}
}
// Travas comuns às correções de ponto: não altera ponto importado, de competência fechada ou já pago.
async function assertClockEntryEditable(entry,workDates){
 const employeeId=entry.employeeId||entry.uid||"";
 const linkedPayroll=await getDocs(query(collection(db,"payroll_entries"),where("sourceTimeEntryId","==",entry.id)));
 if(!linkedPayroll.empty)throw new Error("Este ponto já foi importado para conferência da folha. O registro de origem foi preservado.");
 for(const workDate of [...new Set(workDates.filter(Boolean))]){
  const [closureSnap,dayPaymentSnap]=await Promise.all([
   getDoc(doc(db,"payroll_closures",workDate.slice(0,7))),
   employeeId?getDoc(doc(db,"daily_payments",clockDayPaymentId(workDate,employeeId))):Promise.resolve(null)
  ]);
  if(closureSnap.exists())throw new Error("A competência deste ponto já foi fechada. O snapshot histórico foi preservado.");
  if(dayPaymentSnap?.exists()&&dayPaymentSnap.data().status==="paid")throw new Error("A diária de "+dateLabel(workDate)+" já foi marcada como paga. Desmarque o pagamento antes de corrigir.");
 }
}
async function saveAdjustedClockEntry(event){
 event.preventDefault();
 const errorEl=document.getElementById("adjustClockEntryError"),button=document.getElementById("saveAdjustedClock");
 const entryId=document.getElementById("adjustClockEntryId").value,date=document.getElementById("adjustClockDate").value,time=document.getElementById("adjustClockTime").value,reason=document.getElementById("adjustClockReason").value.trim();
 const entryDate=saoPauloClockDate(date,time),entry=timeClockAdminRows.find(item=>item.id===entryId);
 if(!entry||!entryDate){errorEl.textContent="Informe uma data e um horário válidos.";return;}
 if(entryDate.getTime()>Date.now()){errorEl.textContent="O horário da entrada não pode estar no futuro.";return;}
 const exitDate=entry.exitAt?.toDate?.();
 if(exitDate){
  const validation=validateClockExit(entryDate,exitDate,new Date(Math.max(Date.now(),exitDate.getTime())));
  if(!validation.valid){errorEl.textContent=validation.reason==="exit-before-entry"?"A entrada precisa ser antes da saída ("+clockDateLabel(exitDate)+" "+clockTimeLabel(exitDate)+"). Se a saída está errada, corrija a saída primeiro.":validation.reason==="shift-too-long"?"Com essa entrada o turno passaria de 16 horas; confira a data e o horário.":"Não foi possível validar as datas do turno.";return;}
 }else if(Date.now()-entryDate.getTime()>16*3600000){errorEl.textContent="Com essa entrada o turno em aberto passaria de 16 horas. Confira a data ou registre a saída.";return;}
 button.disabled=true;button.textContent="Verificando...";
 try{
  await assertClockEntryEditable(entry,[clockEntryDayKey(entry.entryAt),date]);
  const history=Array.isArray(entry.entryAdjustmentHistory)?[...entry.entryAdjustmentHistory]:[];
  history.push({previousEntryAt:entry.entryAt?.toDate?.().toISOString()||null,correctedEntryAt:entryDate.toISOString(),reason,adjustedBy:auth.currentUser.uid,adjustedAt:new Date().toISOString()});
  const patch={entryAt:Timestamp.fromDate(entryDate),updatedAt:serverTimestamp(),entryAdjusted:true,entryAdjustmentReason:reason,entryAdjustedBy:auth.currentUser.uid,entryAdjustedAt:serverTimestamp(),entryAdjustmentHistory:history};
  if(!entry.originalEntryAt)patch.originalEntryAt=entry.entryAt;
  await updateDoc(doc(db,"time_entries",entryId),patch);
  errorEl.textContent="Horário corrigido. O horário anterior ficou no histórico.";
  document.getElementById("adjustClockEntryForm").hidden=true;
 }catch(error){console.error(error);errorEl.textContent=error.message||"Não foi possível corrigir o horário. Verifique as permissões do Firestore.";}
 finally{button.disabled=false;button.textContent="Salvar ajuste";}
}
async function saveAdjustedClockExit(event){
 event.preventDefault();
 const errorEl=document.getElementById("adjustClockExitError"),button=document.getElementById("saveAdjustedClockExit");
 const entryId=document.getElementById("adjustClockExitId").value,date=document.getElementById("adjustClockExitDate").value,time=document.getElementById("adjustClockExitTime").value,reason=document.getElementById("adjustClockExitReason").value.trim();
 let exitDate=saoPauloClockDate(date,time);const entry=timeClockAdminRows.find(item=>item.id===entryId);
 if(!entry||!exitDate||!reason){errorEl.textContent="Informe a data, o horário real da saída e o motivo do ajuste.";return;}
 const entryDate=entry.entryAt?.toDate?.();
 // Saída "antes" da entrada no mesmo dia é turno que passou da meia-noite: vai para o dia seguinte.
 if(entryDate&&date===clockEntryDayKey(entry.entryAt)&&exitDate<=entryDate){const next=addDaysToDateKey(date,1);exitDate=saoPauloClockDate(next,time);document.getElementById("adjustClockExitDate").value=next;}
 const validation=validateClockExit(entryDate,exitDate,new Date());
 if(!validation.valid){
  errorEl.textContent=validation.reason==="exit-before-entry"?"A saída deve ser posterior à entrada.":validation.reason==="exit-in-future"?"A saída não pode estar no futuro.":validation.reason==="shift-too-long"?"O turno não pode ultrapassar 16 horas; confira a data e o horário.":"Não foi possível validar as datas do turno.";
  return;
 }
 button.disabled=true;button.textContent="Verificando...";
 try{
  await assertClockEntryEditable(entry,[clockEntryDayKey(entry.entryAt)]);
  const history=Array.isArray(entry.exitAdjustmentHistory)?[...entry.exitAdjustmentHistory]:[];
  history.push({previousExitAt:entry.exitAt?.toDate?.().toISOString()||null,correctedExitAt:exitDate.toISOString(),reason,adjustedBy:auth.currentUser.uid});
  const patch={exitAt:Timestamp.fromDate(exitDate),updatedAt:serverTimestamp(),exitAdjusted:true,exitAdjustmentReason:reason,exitAdjustedBy:auth.currentUser.uid,exitAdjustedAt:serverTimestamp(),exitAdjustmentHistory:history};
  if(!Object.prototype.hasOwnProperty.call(entry,"originalExitAt"))patch.originalExitAt=entry.exitAt||null;
  await updateDoc(doc(db,"time_entries",entryId),patch);
  errorEl.textContent="Saída registrada/corrigida. O horário original foi preservado no histórico do ajuste.";
  document.getElementById("adjustClockExitForm").hidden=true;
 }catch(error){console.error(error);errorEl.textContent=error.message||"Não foi possível corrigir a saída. Verifique as permissões do Firestore.";}
 finally{button.disabled=false;button.textContent="Salvar saída real";}
}
async function deleteClockEntry(entryId,button){
 const entry=timeClockAdminRows.find(item=>item.id===entryId);if(!entry)return;
 const name=entry.employeeName||"Colaborador",workDate=clockEntryDayKey(entry.entryAt),employeeId=entry.employeeId||entry.uid||"";
 const exitText=entry.exitAt?clockTimeLabel(entry.exitAt):"em aberto";
 const summary=name+" • "+(workDate?workDate.split("-").reverse().join("/"):"sem data")+" • Entrada "+clockTimeLabel(entry.entryAt)+" • Saída "+exitText;
 const answer=window.prompt("Excluir marcação de ponto\n"+summary+"\n\nInforme o motivo da exclusão (ex.: marcação duplicada):");
 if(answer===null)return;
 const reason=answer.trim();
 if(!reason){alert("A exclusão foi cancelada: informe o motivo para excluir a marcação.");return;}
 const originalText=button.textContent;
 button.disabled=true;button.textContent="Verificando...";
 try{
  const linkedPayroll=await getDocs(query(collection(db,"payroll_entries"),where("sourceTimeEntryId","==",entryId)));
  if(!linkedPayroll.empty)throw new Error("Esta marcação já foi importada para a conferência da folha e não pode ser excluída. Remova primeiro o lançamento na folha, se for o caso.");
  const [closureSnap,dayPaymentSnap]=await Promise.all([
   workDate?getDoc(doc(db,"payroll_closures",workDate.slice(0,7))):Promise.resolve(null),
   workDate&&employeeId?getDoc(doc(db,"daily_payments",clockDayPaymentId(workDate,employeeId))):Promise.resolve(null)
  ]);
  if(closureSnap?.exists())throw new Error("A competência desta marcação já foi fechada. A marcação foi preservada.");
  if(dayPaymentSnap?.exists()&&dayPaymentSnap.data().status==="paid")throw new Error("A diária deste dia já foi marcada como paga. Desmarque o pagamento antes de excluir a marcação.");
  if(!window.confirm("Confirma a exclusão desta marcação?\n"+summary+"\nMotivo: "+reason+"\n\nUma cópia ficará guardada no histórico de exclusões."))return;
  const {id:_ignored,...entryData}=entry;
  const batch=writeBatch(db);
  batch.set(doc(db,"time_entry_deletions",entryId),{timeEntryId:entryId,employeeId,employeeName:name,workDate,reason,deletedBy:auth.currentUser.uid,deletedAt:serverTimestamp(),entry:entryData});
  batch.delete(doc(db,"time_entries",entryId));
  await batch.commit();
 }catch(error){console.error(error);alert(error.message||"Não foi possível excluir a marcação. Verifique as permissões do Firestore.");}
 finally{if(button.isConnected){button.disabled=false;button.textContent=originalText;}}
}
function loadTimeClockAdmin(){
 const target=document.getElementById("timeClockAdminList");if(!target)return;
 if(timeClockAdminUnsubscribe)timeClockAdminUnsubscribe();
 timeClockAdminKnownIds=null;target.innerHTML='<p class="muted">Carregando marcações...</p>';
 const day=document.getElementById("clockDayFilter")?.value||workDayKeyAt();
 timeClockAdminUnsubscribe=onSnapshot(clockEntriesRangeQuery(day,day),{includeMetadataChanges:true},snap=>{
  const serverSnapshot=!snap.metadata.fromCache;
  if(serverSnapshot&&timeClockAdminKnownIds===null)timeClockAdminKnownIds=new Set(snap.docs.map(item=>item.id));
  else if(serverSnapshot){
   snap.docChanges().forEach(change=>{if(change.type==="added"&&!timeClockAdminKnownIds.has(change.doc.id))showNewClockEntryNotice({id:change.doc.id,...change.doc.data()});});
   snap.docs.forEach(item=>timeClockAdminKnownIds.add(item.id));
  }
  timeClockAdminRows=snap.docs.map(item=>({id:item.id,...item.data()}));renderTimeClockAdmin();
 },error=>{console.error(error);const list=document.getElementById("timeClockAdminList");if(list)list.innerHTML='<p class="form-error">Não foi possível carregar os registros. Verifique as regras do Firestore.</p>';});
}
function legacyPayrollMarkup(){
 return `<div class="welcome-row"><div><div class="eyebrow">FECHAMENTO DA EQUIPE</div><h1>Ponto e pagamentos</h1><p class="muted">Registre a taxa de serviço de cada noite e faça o rateio entre quem trabalhou.</p></div><span class="demo-tag">RATEIO DA TAXA</span></div>
 <div class="panel"><div class="eyebrow">TAXA DE SERVIÇO • 10%</div><h2>Fechamento da noite</h2>
 <form id="serviceForm" class="goal-form"><div class="goal-fields service-fields">
 <label>Data da noite<input id="serviceDate" type="date" required></label>
 <label>Total captado em 10% (R$)<input id="serviceAmount" type="number" min="0.01" step="0.01" placeholder="0,00" required></label>
 <label>Quanto da taxa vai para a equipe (%)<input id="servicePercent" type="number" min="1" max="100" step="0.1" inputmode="decimal" placeholder="Ex.: 30" required></label>
 </div><div class="service-percent-chips" id="servicePercentChips" aria-label="Atalhos de percentual">${PAYOUT_PERCENT_OPTIONS.map(v=>`<button class="employee-choice" type="button" data-service-percent="${v}">${v}%</button>`).join("")}</div>
 <div class="service-method"><b>Como dividir</b><div class="service-method-chips" id="serviceMethodChips" role="group" aria-label="Como dividir a taxa"><button class="employee-choice" type="button" data-service-method="equal">Igual para todos</button><button class="employee-choice" type="button" data-service-method="hours">Por horas trabalhadas</button></div><details class="service-method-help"><summary>ⓘ Como funciona</summary><p class="muted"><b>Igual</b>: todos recebem o mesmo valor. <b>Por horas</b>: cada um recebe pela parte das horas da noite que trabalhou, pelo ponto. Ex.: taxa de R$ 300, Ana fez 8h e Bruno 4h (12h no total): Ana leva 8/12 = R$ 200 e Bruno 4/12 = R$ 100. Quem não tem horas no ponto fica fora nessa opção. A escolha fica salva na noite.</p></details></div>
 <div class="service-team-heading"><b>Quem recebe a taxa</b><span id="serviceSelectedCount">Carregando...</span></div>
 <p class="muted service-team-hint">Já vem marcado quem bateu ponto nesta data. Toque no nome para tirar ou colocar.</p>
 <div id="serviceOpenWarning" class="service-open-warning" role="alert"></div><div id="serviceTeamButtons" class="employee-choice-buttons"><p class="muted">Carregando registros de trabalho...</p></div>
 <label class="service-add-person">Adicionar quem não bateu ponto<select id="serviceAddPerson"><option value="">Escolher pessoa...</option></select></label>
 <div id="serviceCorrectionNote"></div>
 <div class="service-preview" id="servicePreview"><p class="muted">Informe o valor e confirme os registros de trabalho desta data para visualizar o rateio.</p></div>
 <p class="form-error" id="serviceError" role="alert"></p><button class="btn btn-dark" id="saveServiceBtn" type="submit" disabled>Salvar fechamento da noite</button></form></div>
 <div class="panel"><div class="panel-heading"><div><div class="eyebrow">REGISTROS ANTERIORES</div><h2>Histórico de taxa de serviço</h2></div><button class="btn btn-dark" id="reloadServiceHistory" type="button">Atualizar</button></div><div id="serviceHistory"><p class="muted">Carregando histórico...</p></div></div>
 <div class="panel"><div class="eyebrow">VALOR DA HORA</div><h2>Configurar remuneração por freelancer</h2><p class="muted">Cada valor tem uma data de início. Lançamentos novos usam a tarifa vigente no dia trabalhado; valores já lançados ou aprovados permanecem como snapshot.</p><div id="payrollRates"><p class="muted">Carregando equipe...</p></div><div class="holiday-box" id="holidayBox"><div class="eyebrow">DOMINGOS E FERIADOS</div><h3>Feriados de Limeira/SP</h3><p class="muted">Todo domingo e nestas datas vale o valor de <b>domingo/feriado</b> de cada pessoa (quem não tiver recebe o normal). O dia conta pela noite em que o turno começou. Dias já pagos não mudam.</p><div class="holiday-year"><button class="btn btn-outline" type="button" data-holiday-year="-1" aria-label="Ano anterior">‹</button><b id="holidayYear"></b><button class="btn btn-outline" type="button" data-holiday-year="1" aria-label="Próximo ano">›</button></div><ul class="holiday-list" id="holidayList"><li class="muted">Carregando...</li></ul><form class="holiday-add" id="holidayAddForm"><label>Data<input id="holidayDate" type="date" required></label><label>Nome<input id="holidayName" type="text" maxlength="60" placeholder="Ex.: Carnaval"></label><button class="btn btn-dark" type="submit">Adicionar feriado</button></form><p class="form-error" id="holidayMessage" role="status"></p></div></div>
 <div class="panel"><div class="panel-heading"><div><div class="eyebrow">PONTO DO DIA</div><h2>Ponto do dia</h2></div><div><button class="btn btn-outline" id="enableClockNotifications" type="button">Ativar aviso no navegador</button> <button class="btn btn-outline" id="reloadTimeClock" type="button">Atualizar</button> <button class="btn btn-dark" id="addForgottenShift" type="button">Adicionar turno esquecido</button></div></div><p class="muted">Confira a entrada, a saída e as horas de cada pessoa no dia. Se algo estiver errado ou faltando, corrija aqui mesmo.</p><div class="clock-day-toolbar"><label>Dia<input id="clockDayFilter" type="date"></label><span id="clockDayStats" class="clock-day-stats">Carregando marcações...</span><small id="clockNotificationStatus" class="muted">Avisos nesta tela já estão ativos.</small></div><div id="clockAdminNotice" class="clock-admin-notice" role="status" aria-live="assertive" hidden></div><form id="manualClockEntryForm" class="clock-adjust-form" hidden><div class="eyebrow">TURNO ESQUECIDO</div><h3>Adicionar turno esquecido</h3><p class="muted">Use quando a pessoa trabalhou e não marcou o ponto no celular. Deixe a saída em branco se ela ainda está trabalhando.</p><div class="clock-adjust-fields"><label>Colaborador<select id="forgotEntryEmployee" required><option value="">Carregando colaboradores...</option></select></label><label>Data do turno<input id="forgotEntryDate" type="date" required></label><label>Hora de entrada<input id="forgotEntryTime" type="time" required></label><label>Data da saída<input id="forgotExitDate" type="date"></label><label>Hora de saída<input id="forgotExitTime" type="time"></label></div><div class="hours-exit-shortcuts"><span class="muted">Saída em:</span> <button class="btn btn-outline" id="forgotExitSameDay" type="button" aria-pressed="false">Mesmo dia</button> <button class="btn btn-outline" id="forgotExitNextDay" type="button" aria-pressed="false">Dia seguinte</button></div><label>Motivo (opcional)<input id="forgotEntryReason" maxlength="300" placeholder="Ex.: esqueceu de registrar no celular"></label><p class="form-error" id="manualClockEntryError" role="status"></p><div class="clock-adjust-actions"><button class="btn btn-dark" id="saveForgottenEntry" type="submit">Salvar turno</button><button class="btn btn-outline" id="cancelForgottenEntry" type="button">Cancelar</button></div></form><form id="adjustClockEntryForm" class="clock-adjust-form" hidden><div class="eyebrow">CORRIGIR MARCAÇÃO</div><h3>Ajustar horário de entrada</h3><input id="adjustClockEntryId" type="hidden"><div class="clock-adjust-fields"><label>Data<input id="adjustClockDate" type="date" required></label><label>Hora real de entrada<input id="adjustClockTime" type="time" required></label></div><label>Motivo (opcional)<input id="adjustClockReason" maxlength="300" placeholder="Informe o motivo, se desejar"></label><p class="form-error" id="adjustClockEntryError" role="status"></p><div class="clock-adjust-actions"><button class="btn btn-dark" id="saveAdjustedClock" type="submit">Salvar ajuste</button><button class="btn btn-outline" id="cancelAdjustedClock" type="button">Cancelar</button></div></form><form id="adjustClockExitForm" class="clock-adjust-form" hidden><div class="eyebrow">REGISTRAR OU CORRIGIR SAÍDA</div><h3 id="adjustClockExitHeading">Registrar saída esquecida</h3><input id="adjustClockExitId" type="hidden"><div class="clock-adjust-fields"><label>Data da saída<input id="adjustClockExitDate" type="date" required></label><label>Horário real da saída<input id="adjustClockExitTime" type="time" required></label></div><label>Motivo do ajuste<input id="adjustClockExitReason" maxlength="300" placeholder="Ex.: esqueceu de marcar ao terminar o turno" required></label><p class="form-error" id="adjustClockExitError" role="status"></p><div class="clock-adjust-actions"><button class="btn btn-dark" id="saveAdjustedClockExit" type="submit">Salvar saída real</button><button class="btn btn-outline" id="cancelAdjustedClockExit" type="button">Cancelar</button></div></form><div id="timeClockAdminList"><p class="muted">Carregando marcações...</p></div></div>
 `;
}
// --- Pagar: tela única de pagamento, calculada direto do ponto ---
// Valor do dia = horas do ponto × valor-hora vigente + parte da taxa de serviço.
// Ao marcar como pago, o valor do dia fica gravado em daily_payments.
function payScreenTemplate(){
 const panel=document.createElement("div");panel.className="panel pay-screen";
 panel.innerHTML=`<div class="pay-toolbar"><div class="pay-quick" role="group" aria-label="Período"><button class="btn btn-outline" type="button" data-pay-range="open">Em aberto</button><button class="btn btn-outline" type="button" data-pay-range="month">Este mês</button><button class="btn btn-outline" type="button" data-pay-range="last">Mês passado</button></div><details class="pay-more"><summary>Outro período e opções</summary><div class="pay-period"><label>De<input id="payFrom" type="date"></label><label>Até<input id="payTo" type="date"></label></div><label class="pay-show-paid"><input id="payShowPaid" type="checkbox"> Mostrar dias já pagos dentro de cada pessoa</label></details></div><div id="paySummary" class="pay-summary" aria-live="polite"></div><button class="btn btn-outline pay-adj-open" type="button" data-adj-open="">＋ Gorjeta ou desconto</button><form id="payAdjForm" class="pay-adj-form" hidden><div class="pay-adj-kind" role="group" aria-label="Tipo"><button type="button" class="is-active" data-adj-kind="tip" aria-pressed="true">💰 Gorjeta</button><button type="button" data-adj-kind="deduction" aria-pressed="false">➖ Desconto</button></div><label>Quem<select id="payAdjEmployee" required></select></label><div class="pay-adj-row"><label>Valor (R$)<input id="payAdjAmount" inputmode="decimal" autocomplete="off" placeholder="0,00" required></label><label>Dia<input id="payAdjDate" type="date" required></label></div><label><span id="payAdjNoteLabel">Observação (opcional)</span><input id="payAdjNote" maxlength="80" placeholder="Ex.: mesa 12"></label><p class="form-error" id="payAdjError" role="status"></p><div class="pay-adj-actions"><button class="btn btn-dark" type="submit" id="payAdjSave">Lançar gorjeta</button><button class="btn btn-outline" type="button" id="payAdjCancel">Cancelar</button></div><details class="pay-adj-help"><summary>ⓘ Como funciona</summary><p class="muted">Gorjeta soma e desconto (mercadoria, porção) diminui o valor a pagar da pessoa naquele dia. Aparece para ela em Ganhos. Depois que o dia é pago, o lançamento fica guardado no pagamento e não pode mais ser apagado; para corrigir, desfaça o pagamento do dia.</p></details></form><section id="payBonus" class="pay-bonus-month" aria-live="polite"></section><p class="form-error" id="payMessage" role="status"></p><div id="payList" class="pay-list"><p class="muted">Carregando...</p></div>`;
 return panel;
}
function setPayRange(kind){
 const today=todayKey();let from=today.slice(0,8)+"01",to=today;
 if(kind==="week")from=addDaysKey(today,-6);
 // "Em aberto": tudo que não foi pago, incluindo sobras dos dois meses anteriores.
 if(kind==="open"){const prev=addDaysKey(today.slice(0,8)+"01",-1);from=addDaysKey(prev.slice(0,8)+"01",-1).slice(0,8)+"01";}
 if(kind==="last"){to=addDaysKey(today.slice(0,8)+"01",-1);from=to.slice(0,8)+"01";}
 document.getElementById("payFrom").value=from;document.getElementById("payTo").value=to;
 document.querySelectorAll("[data-pay-range]").forEach(b=>b.classList.toggle("is-active",b.dataset.payRange===kind));
 loadPayScreen();
}
function bindPayScreen(){
 document.querySelectorAll("[data-pay-range]").forEach(b=>b.addEventListener("click",()=>setPayRange(b.dataset.payRange)));
 ["payFrom","payTo"].forEach(id=>document.getElementById(id).addEventListener("change",()=>{document.querySelectorAll("[data-pay-range]").forEach(b=>b.classList.remove("is-active"));loadPayScreen();}));
 document.getElementById("payShowPaid").addEventListener("change",renderPayScreen);
 document.getElementById("payList").addEventListener("click",handlePayClick);
 bindPayAdjustments();
 const bonusBox=document.getElementById("payBonus");
 bonusBox.addEventListener("click",handleBonusClick);
 bonusBox.addEventListener("change",e=>{if(e.target.id==="payBonusMonth")loadMonthBonus(e.target.value);});
 setPayRange("open");
 loadMonthBonus();
}
async function loadPayScreen(){
 const list=document.getElementById("payList"),from=document.getElementById("payFrom")?.value,to=document.getElementById("payTo")?.value;
 if(!list)return;
 if(!from||!to||from>to){list.innerHTML='<p class="form-error">Confira o período.</p>';return;}
 list.innerHTML='<p class="muted">Calculando...</p>';
 try{
  const [clockSnap,paySnap,nightSnap,employeeSnap,adjSnap]=await Promise.all([
   getDocs(clockEntriesRangeQuery(from,to)),
   getDocs(query(collection(db,"daily_payments"),where("date",">=",from),where("date","<=",to))),
   getDocs(query(collection(db,"service_nights"),where("date",">=",from),where("date","<=",to))),
   getDocs(collection(db,"employees")),
   getDocs(query(collection(db,"pay_adjustments"),where("date",">=",from),where("date","<=",to)))
  ]);
  const shifts=clockSnap.docs.map(d=>d.data()).filter(e=>e.entryAt&&(e.employeeId||e.uid)).map(e=>({employeeId:e.employeeId||e.uid,name:e.employeeName,day:clockEntryDayKey(e.entryAt),minutes:e.exitAt?clockDurationMinutes(e.entryAt,e.exitAt):null}));
  payScreenEmployees=employeeSnap.docs.map(d=>({id:d.id,...d.data()}));
  payScreenRows=buildPayDays({shifts,payments:paySnap.docs.map(d=>d.data()),nights:nightSnap.docs.map(d=>d.data()),adjustments:adjSnap.docs.map(d=>({id:d.id,...d.data()})),employees:payScreenEmployees,specialDay:await specialDayResolver()});
  renderPayScreen();
 }catch(error){console.error("Erro na tela de pagamento:",error);list.innerHTML='<p class="form-error">Não foi possível calcular os pagamentos. Verifique a conexão e tente novamente.</p>';}
}
function payDayLine(day){
 const hours=day.hours.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
 const shown=day.paid&&day.paidSnapshot?day.paidSnapshot:day;
 const parts=[];
 if(shown.minutes>0)parts.push(clockFormatMinutes(shown.minutes)+(shown.hourlyRate?" × "+money(shown.hourlyRate)+"/h"+specialRateTag(shown):""));
 if(shown.serviceAmount>0)parts.push("taxa "+money(shown.serviceAmount));
 if(shown.tipAmount>0)parts.push("gorjeta "+money(shown.tipAmount));
 if(shown.deductionAmount>0)parts.push("desconto −"+money(shown.deductionAmount));
 const notes=[];
 if(day.problems.includes("open-shift"))notes.push("Turno em aberto: registre a saída no Ponto.");
 if(day.problems.includes("missing-rate"))notes.push("Sem valor-hora nesta data: cadastre em Valor da hora.");
 if(!day.paid&&day.dayType&&!day.specialRate&&day.minutes>0&&day.hourlyRate)notes.push((day.dayType==="holiday"?"Feriado":"Domingo")+": sem valor de domingo/feriado cadastrado, usou o normal.");
 if(!day.paid&&day.serviceMissing&&!day.problems.length)notes.push("Taxa deste dia ainda não lançada.");
 if(day.changedAfterPayment)notes.push("Valor atual "+money(day.totalAmount)+" mudou depois do pagamento (diferença "+money(day.totalAmount-day.paidSnapshot.totalAmount)+").");
 const action=day.paid
  ?`<span class="pay-badge">Pago</span><button class="text-button pay-undo" type="button" data-unpay="${escapeHtml(day.key)}">Desfazer</button>`
  :(day.payable&&day.totalAmount>0?`<button class="text-button" type="button" data-pay-day="${escapeHtml(day.key)}">Pagar só este</button>`:"");
 const adjs=(shown.adjustments||[]).map(a=>`<small class="pay-adj-line is-${a.kind}">${a.kind==="tip"?"💰 Gorjeta":a.kind==="academy"?"🎓 Academia":"➖ Desconto"} ${a.kind==="deduction"?"−":""}${money(a.amount)}${a.note?" · "+escapeHtml(a.note):""}${!day.paid&&a.id?` <button class="text-button pay-adj-del" type="button" data-adj-del="${escapeHtml(a.id)}" aria-label="Apagar lançamento">apagar</button>`:""}</small>`).join("");
 return `<li class="pay-day ${day.paid?"is-paid":""}"><div class="pay-day-info"><b>${dateLabel(day.date)}</b><small>${parts.join(" + ")||hours+" h"}</small>${adjs}${notes.map(n=>`<small class="pay-note">${escapeHtml(n)}</small>`).join("")}</div><div class="pay-day-action"><strong>${money(shown.totalAmount)}</strong>${action}</div></li>`;
}
function payInitials(name){return String(name||"?").trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase();}
function payCard(p,showPaid){
 const visible=p.days.filter(d=>showPaid||!d.paid);
 const parts=[];
 if(p.dueHourAmount>0)parts.push(`<span><small>Horas a pagar (${clockFormatMinutes(p.dueMinutes)})</small>${money(p.dueHourAmount)}</span>`);
 if(p.dueServiceAmount>0)parts.push(`<span><small>Taxa</small>${money(p.dueServiceAmount)}</span>`);
 if(p.dueTipAmount>0)parts.push(`<span class="pay-chip-tip"><small>Gorjeta</small>+${money(p.dueTipAmount)}</span>`);
 if(p.dueDeductionAmount>0)parts.push(`<span class="pay-chip-deduction"><small>Desconto</small>−${money(p.dueDeductionAmount)}</span>`);
 const meta=[p.dueDays?p.dueDays+(p.dueDays===1?" dia a pagar":" dias a pagar"):"",p.paidTotal?"já recebeu "+money(p.paidTotal):""].filter(Boolean).join(" • ");
 const worked=p.workedMinutes?`<p class="pay-worked"><span>Horas trabalhadas no período</span><b>${clockFormatMinutes(p.workedMinutes)}${p.workedHourAmount?" = "+money(p.workedHourAmount):""}</b></p>`:"";
 const noTax=p.days.filter(d=>d.payable&&d.serviceMissing);
 const warn=(p.problemDays?`<p class="pay-warn">⚠ ${p.problemDays===1?"1 dia com pendência fica de fora":p.problemDays+" dias com pendência ficam de fora"} (veja os dias)</p>`:"")+(noTax.length?`<p class="pay-warn">⚠ Taxa de serviço ainda não lançada: ${noTax.map(d=>escapeHtml(dateLabel(d.date).slice(0,5))).join(", ")}. Lance antes de pagar.</p>`:"");
 const pix=p.pixKey?`<button class="btn btn-outline pay-pix-btn" type="button" data-copy-pix="${escapeHtml(p.pixKey)}" title="${escapeHtml(p.pixKey)}">Copiar PIX</button>`:'<span class="pay-nopix">Sem PIX</span>';
 const pay=p.payable?`<button class="btn btn-dark pay-all" type="button" data-pay-person="${escapeHtml(p.employeeId)}">✓ Marcar pago • ${money(p.payableTotal)}</button>`:(p.dueTotal<0?`<span class="pay-owes">Desconto maior que o valor: fica para o próximo pagamento</span>`:p.dueTotal>0?"":`<span class="pay-done">✓ Pago${p.paidTotal?" • "+money(p.paidTotal):""}</span>`);
 const adjBtn=`<button class="btn btn-outline pay-adj-btn" type="button" data-adj-open="${escapeHtml(p.employeeId)}" aria-label="Gorjeta ou desconto para ${escapeHtml(p.name)}">＋ Gorjeta / desconto</button>`;
 const detailCount=visible.length;
 return `<article class="pay-card ${p.dueTotal!==0?"":"is-done"}"><header class="pay-card-head"><span class="pay-avatar" aria-hidden="true">${escapeHtml(payInitials(p.name))}</span><div class="pay-who"><b>${escapeHtml(p.name)}</b><small>${meta}</small></div><div class="pay-card-total"><strong>${money(p.dueTotal)}</strong><small>${p.dueTotal<0?"desconto":"a pagar"}</small></div></header>${worked}${parts.length?`<div class="pay-parts">${parts.join("")}</div>`:""}${warn}<div class="pay-actions">${pix}${pay}</div><div class="pay-adj-slot" data-adj-slot="${escapeHtml(p.employeeId)}">${adjBtn}</div>${detailCount?`<details class="pay-details"><summary>Ver dias (${detailCount})</summary><ul class="pay-days">${visible.map(payDayLine).join("")}</ul></details>`:""}</article>`;
}
let payPeople=[];
function renderPayScreen(){
 const list=document.getElementById("payList"),summary=document.getElementById("paySummary");if(!list)return;
 const showPaid=document.getElementById("payShowPaid")?.checked;
 payPeople=buildPayPeople(payScreenRows);
 const owing=payPeople.filter(p=>p.dueTotal!==0),due=owing.reduce((s,p)=>s+Math.max(0,p.dueTotal),0),paid=payPeople.reduce((s,p)=>s+p.paidTotal,0),workedMin=payPeople.reduce((s,p)=>s+p.workedMinutes,0),workedAmount=payPeople.reduce((s,p)=>s+p.workedHourAmount,0);
 if(summary)summary.innerHTML=`<div class="pay-summary-main"><span>Total a pagar</span><b>${money(due)}</b><small>${owing.length?owing.length+(owing.length===1?" pessoa":" pessoas"):"Ninguém para pagar"}</small></div><div class="pay-summary-paid"><span>Horas trabalhadas</span><b>${clockFormatMinutes(workedMin)}</b><small>= ${money(workedAmount)}</small></div><div class="pay-summary-paid"><span>Já pago</span><b>${money(paid)}</b></div>`;
 const settled=payPeople.filter(p=>p.dueTotal===0&&p.paidTotal>0);
 const paidSection=settled.length?`<details class="pay-paid-section"><summary>✓ Já pagos no período (${settled.length}) • ${money(settled.reduce((s,p)=>s+p.paidTotal,0))}</summary><div class="pay-list">${settled.map(p=>payCard(p,true)).join("")}</div></details>`:"";
 payAdjParkForm();
 list.innerHTML=(owing.length?owing.map(p=>payCard(p,showPaid)).join(""):'<p class="pay-empty">✓ Nada a pagar neste período.</p>')+paidSection;
}
// --- Bônus do mês (decisão D1, 11/12/2026) ---
// O bônus da meta é pago uma vez por mês, separado da diária, e só depois que o mês fecha
// (virada às 6h do dia 1º). Regra: fixo + valor por hora × horas do ponto do mês.
// Recebe quem trabalhou no mês e tem 6 meses de casa até o fim daquele mês, ou foi liberado no cadastro.
let monthBonus=null;
function bonusMonthLabel(month){const [y,m]=month.split("-").map(Number);const l=new Date(y,m-1,15).toLocaleDateString("pt-BR",{month:"long",year:"numeric"});return l.charAt(0).toUpperCase()+l.slice(1);}
// Horas do mês do bônus: o turno conta na noite em que começou (virada às 6h), como no pagamento do dia.
async function bonusMonthShifts(month){
 const next=addDaysKey(month+"-01",32).slice(0,7)+"-01";
 const snap=await getDocs(clockEntriesRangeQuery(month+"-01",next));
 return snap.docs.map(d=>d.data()).filter(e=>e.entryAt&&(e.employeeId||e.uid)&&workDayKeyAt(e.entryAt.toDate?e.entryAt.toDate():new Date(e.entryAt)).slice(0,7)===month)
  .map(e=>({employeeId:e.employeeId||e.uid,name:e.employeeName,minutes:e.exitAt?clockDurationMinutes(e.entryAt,e.exitAt):null}));
}
async function loadMonthBonus(month){
 const box=document.getElementById("payBonus");if(!box)return;
 if(!month)month=closedBonusMonths(workDayKeyAt(),1)[0];
 box.innerHTML=monthBonusShell(month,'<p class="muted">Calculando o bônus...</p>');
 try{
  const goalSnap=await getDoc(doc(db,"goals",month));
  const goal=goalSnap.exists()?goalSnap.data():null;
  const [shifts,paySnap,employeeSnap]=await Promise.all([
   goal?bonusMonthShifts(month):Promise.resolve([]),
   getDocs(query(collection(db,"goal_bonus_payments"),where("month","==",month))),
   getDocs(collection(db,"employees"))
  ]);
  const payments=paySnap.docs.map(d=>({id:d.id,...d.data()}));
  monthBonus={month,goal,payments,...buildGoalBonus({goal,shifts,employees:employeeSnap.docs.map(d=>({id:d.id,...d.data()})),payments,isEligible:person=>eligibleForBonusMonth(person,month),monthClosed:isBonusMonthClosed(month,workDayKeyAt())})};
  renderMonthBonus();
 }catch(error){console.error("Erro no bônus do mês:",error);monthBonus=null;box.innerHTML=monthBonusShell(month,'<p class="form-error">Não foi possível calcular o bônus do mês. Verifique a conexão.</p>');}
}
function monthBonusShell(month,body,open=false,summary=""){
 const options=closedBonusMonths(workDayKeyAt(),6).map(m=>`<option value="${m}" ${m===month?"selected":""}>${escapeHtml(bonusMonthLabel(m))}</option>`).join("");
 return `<details class="pay-bonus" ${open?"open":""}><summary>🎯 Bônus da meta (pago 1 vez por mês)${summary?" · "+summary:""}</summary><div class="pay-bonus-body"><label class="pay-bonus-month-pick">Mês fechado<select id="payBonusMonth">${options}</select></label>${body}</div></details>`;
}
function renderMonthBonus(){
 const box=document.getElementById("payBonus"),b=monthBonus;if(!box||!b)return;
 const label=bonusMonthLabel(b.month),percent=b.percent.toLocaleString("pt-BR",{maximumFractionDigits:1})+"%";
 const rule=[b.fixed?money(b.fixed)+" fixo":"",b.perHour?money(b.perHour)+" por hora":""].filter(Boolean).join(" + ");
 let body="",summary="",open=false;
 if(!b.goal){body=`<p class="muted">Não há meta cadastrada para ${escapeHtml(label)}.</p>`;summary="sem meta";}
 else if(!b.configured){body=`<p class="muted">A meta de ${escapeHtml(label)} não tem bônus configurado (valor fixo ou por hora).</p>`;summary="sem bônus";}
 else if(!b.reached&&!b.paidTotal){body=`<p class="muted">Meta de ${escapeHtml(label)} em ${percent}: não foi batida, não há bônus.</p>`;summary="meta não batida";}
 else{
  const due=b.rows.filter(r=>r.payable),blocked=b.rows.filter(r=>!r.eligible&&r.minutes>0).map(r=>r.name);
  summary=due.length?`${money(b.dueTotal)} a pagar`:(b.paidTotal?"✓ pago":"nada a pagar");open=due.length>0;
  const warn=(b.paidWhileNotReached?`<p class="pay-warn">⚠ Já houve pagamento, mas hoje a meta de ${escapeHtml(label)} aparece em ${percent} (abaixo de 100%). Confira se a taxa ou a meta foi corrigida depois.</p>`:"")
   +(b.rows.some(r=>r.changedAfterPayment&&r.paid)?'<p class="pay-warn">⚠ Alguém tem valor diferente do que foi pago (horas mudaram depois). Os pagamentos não foram alterados.</p>':"");
  const line=r=>{
   const calc=r.eligible?[r.fixed?money(r.fixed):"",b.perHour?money(b.perHour)+" × "+r.hours.toLocaleString("pt-BR",{maximumFractionDigits:2})+" h":""].filter(Boolean).join(" + "):"ainda sem 6 meses de casa neste mês";
   const note=r.paid&&r.changedAfterPayment?`<small class="pay-note">Hoje daria ${money(r.amount)} (diferença ${money(r.amount-r.paidAmount)}).</small>`:"";
   const action=r.paid
    ?`<span class="pay-badge">Pago</span><button class="text-button pay-undo" type="button" data-unpay-bonus="${escapeHtml(r.employeeId)}">Desfazer</button>`
    :(r.payable?`<button class="btn btn-dark" type="button" data-pay-bonus="${escapeHtml(r.employeeId)}">✓ Marcar pago</button>`:"");
   return `<li class="pay-day ${r.paid?"is-paid":""}"><div class="pay-day-info"><b>${escapeHtml(r.name)}</b><small>${escapeHtml(calc)}</small>${note}</div><div class="pay-day-action"><strong>${money(r.paid?r.paidAmount:r.amount)}</strong>${action}</div></li>`;
  };
  body=`<p class="muted">Meta de ${escapeHtml(label)} ${b.reached?"batida":"em "+percent} (${percent}). Regra: ${escapeHtml(rule)}. Recebe quem trabalhou no mês e tinha 6 meses de casa até o fim dele, ou foi liberado no cadastro.${blocked.length?" Sem bônus neste mês: "+escapeHtml(blocked.join(", "))+".":""}</p>${warn}<ul class="pay-days">${b.rows.map(line).join("")}</ul>${due.length>1?`<button class="btn btn-outline" type="button" data-pay-bonus-all="1">Marcar todos como pagos • ${money(b.dueTotal)}</button>`:""}`;
 }
 box.innerHTML=monthBonusShell(b.month,body,open,summary);
}
// Guarda o que foi usado no cálculo, para conferência futura (meta, realizado, regra, horas).
function payBonusDoc(row,b){
 return {month:b.month,employeeId:row.employeeId,employeeName:row.name,status:"paid",amount:row.amount,hours:row.hours,fixed:row.fixed,perHour:row.perHour,
  rule:"fixed_per_hour",targetAmount:b.target,realizedAmount:b.realized,percent:Number(b.percent.toFixed(1)),eligibleCount:b.eligibleCount,
  paidAt:serverTimestamp(),paidBy:auth.currentUser.uid,updatedAt:serverTimestamp()};
}
async function handleBonusClick(event){
 const pick=event.target.closest("#payBonusMonth");if(pick)return;
 const button=event.target.closest("[data-pay-bonus],[data-pay-bonus-all],[data-unpay-bonus]");if(!button||!monthBonus)return;
 const b=monthBonus,message=document.getElementById("payMessage"),label=bonusMonthLabel(b.month);
 const batch=writeBatch(db);let question="",done="";
 if(button.dataset.unpayBonus){
  const prev=b.payments.find(p=>p.employeeId===button.dataset.unpayBonus&&p.status==="paid");if(!prev)return;
  // Desfazer não apaga: o pagamento anterior vai para o histórico do documento.
  batch.set(doc(db,"goal_bonus_payments",prev.id),{status:"pending",paidAt:null,paidBy:null,undoneBy:auth.currentUser.uid,updatedAt:serverTimestamp(),
   history:arrayUnion({amount:Number(prev.amount)||0,hours:Number(prev.hours)||0,paidAt:prev.paidAt||null,paidBy:prev.paidBy||null,undoneAt:Timestamp.now(),undoneBy:auth.currentUser.uid})},{merge:true});
  question=`Desfazer o pagamento do bônus de ${label} de ${prev.employeeName||"Freelancer"} (${money(prev.amount)})?\nO registro fica guardado no histórico.`;done="Pagamento do bônus desfeito.";
 }else{
  const rows=button.dataset.payBonusAll?b.rows.filter(r=>r.payable):b.rows.filter(r=>r.payable&&r.employeeId===button.dataset.payBonus);if(!rows.length)return;
  rows.forEach(r=>batch.set(doc(db,"goal_bonus_payments",b.month+"_"+r.employeeId),payBonusDoc(r,b),{merge:true}));
  const total=rows.reduce((s,r)=>s+r.amount,0);
  question=rows.length===1?`Confirmar que você pagou o bônus de ${label} de ${rows[0].name}: ${money(total)}?${rows[0].pixKey?"\nPIX: "+rows[0].pixKey:""}`:`Confirmar que você pagou o bônus de ${label} de ${rows.length} pessoas: ${money(total)}?`;
  done=`✓ Bônus de ${label} registrado (${money(total)}).`;
 }
 if(!confirm(question))return;
 button.disabled=true;
 try{await batch.commit();await loadMonthBonus(b.month);if(message){message.textContent=done;message.className="form-error is-success";}}
 catch(error){console.error(error);if(message){message.textContent="Não foi possível salvar o bônus. Verifique a conexão.";message.className="form-error";}button.disabled=false;}
}
// Pagar antes de lançar a taxa deixa a parte da taxa de fora: se lançar depois, o dia aparece como "mudou depois do pagamento".
function payNoTaxWarning(days){
 const missing=days.filter(d=>d.serviceMissing);
 if(!missing.length)return "";
 return `⚠ ATENÇÃO: a taxa de serviço de ${missing.map(d=>dateLabel(d.date).slice(0,5)).join(", ")} ainda não foi lançada. Se pagar agora, a parte da taxa fica de fora.\nO melhor é lançar a taxa em Pagamentos > Taxa de serviço antes.\n\n`;
}
function findPayDay(key){for(const p of payScreenRows){const d=p.days.find(x=>x.key===key);if(d)return d;}return null;}
function payDayDoc(day,paid){
 return paid
  ?{date:day.date,employeeId:day.employeeId,employeeName:day.name,status:"paid",paidAt:serverTimestamp(),paidBy:auth.currentUser.uid,minutes:day.minutes,hours:day.hours,hourlyRate:day.hourlyRate,dayType:day.dayType||null,specialRate:!!day.specialRate,hourAmount:day.hourAmount,serviceAmount:day.serviceAmount,tipAmount:day.tipAmount||0,deductionAmount:day.deductionAmount||0,academyAmount:day.academyAmount||0,adjustments:(day.adjustments||[]).map(a=>({id:a.id,kind:a.kind,amount:a.amount,note:a.note||""})),totalAmount:day.totalAmount,updatedAt:serverTimestamp()}
  :{date:day.date,employeeId:day.employeeId,employeeName:day.name,status:"pending",paidAt:null,paidBy:null,undoneBy:auth.currentUser.uid,updatedAt:serverTimestamp()};
}
async function handlePayClick(event){
 const message=document.getElementById("payMessage");
 const pix=event.target.closest("[data-copy-pix]");
 if(pix){try{await navigator.clipboard.writeText(pix.dataset.copyPix);message.textContent="Chave PIX copiada: "+pix.dataset.copyPix;message.className="form-error is-success";}catch(e){message.textContent="Não foi possível copiar. PIX: "+pix.dataset.copyPix;message.className="form-error";}return;}
 if(event.target.closest("[data-adj-open],[data-adj-del]"))return; // gorjeta/desconto: bindPayAdjustments
 const button=event.target.closest("[data-pay-day],[data-unpay],[data-pay-person]");if(!button)return;
 const batch=writeBatch(db);let question="",paid=true,count=0,done="",waLink="",waName="";
 if(button.dataset.payPerson){
  const p=payPeople.find(x=>x.employeeId===button.dataset.payPerson);if(!p)return;
  const days=p.days.filter(d=>d.payable);
  days.forEach(d=>{batch.set(doc(db,"daily_payments",d.key),payDayDoc(d,true),{merge:true});count++;});
  const what=days.length+(days.length===1?" dia":" dias");
  const tips=days.reduce((s,d)=>s+(d.tipAmount||0),0),cuts=days.reduce((s,d)=>s+(d.deductionAmount||0),0);
  const extra=(tips>0?"\nInclui gorjeta "+money(tips):"")+(cuts>0?"\nJá descontado "+money(cuts):"");
  question=payNoTaxWarning(days)+`Confirmar que você pagou ${p.name}: ${money(p.payableTotal)}?\n(${what})${extra}${p.pixKey?"\nPIX: "+p.pixKey:""}\n\nO valor sai do total a pagar.`;
  done=`✓ Pagamento de ${p.name} registrado (${money(p.payableTotal)}). O valor saiu do total a pagar.`;
  const emp=payScreenEmployees.find(e=>e.id===p.employeeId);
  waLink=shiftWhatsAppLink(emp?.phone,buildPaymentWhatsAppMessage({name:p.name,amountText:money(p.payableTotal),dates:days.map(d=>d.date),appUrl:location.origin+location.pathname}));
  waName=p.name;
 }else if(button.dataset.payDay){
  const d=findPayDay(button.dataset.payDay);if(!d?.payable)return;
  batch.set(doc(db,"daily_payments",d.key),payDayDoc(d,true),{merge:true});count=1;question=payNoTaxWarning([d])+`Pagar só ${dateLabel(d.date)} de ${d.name}: ${money(d.totalAmount)}?`;
 }else if(button.dataset.unpay){
  const d=findPayDay(button.dataset.unpay);if(!d)return;paid=false;
  batch.set(doc(db,"daily_payments",d.key),payDayDoc(d,false),{merge:true});count=1;question=`Desfazer o pagamento de ${d.name} em ${dateLabel(d.date)}?`;
 }
 if(!count||!confirm(question))return;
 button.disabled=true;message.textContent="";message.className="form-error";
 try{await batch.commit();await loadPayScreen();message.textContent=done||(paid?"Pagamento registrado.":"Pagamento desfeito.");message.className="form-error is-success";
  if(waName)message.append(document.createTextNode(" O aviso aparece para a pessoa quando ela abrir o app."));
  if(waLink){const a=document.createElement("a");a.className="btn btn-outline pay-wa-btn";a.href=waLink;a.target="_blank";a.rel="noopener";a.textContent="📲 Avisar "+String(waName).trim().split(/\s+/)[0]+" no WhatsApp";message.append(document.createElement("br"),a);}}
 catch(error){console.error(error);message.textContent="Não foi possível salvar. Verifique a conexão.";button.disabled=false;}
}
// --- Gorjeta e desconto (pay_adjustments) ---
// Um formulário só: abre no topo (escolhe a pessoa) ou dentro do card da pessoa.
// Gorjeta soma e desconto diminui o valor do dia; ao pagar, fica gravado no pagamento.
let payAdjKind="tip";
function payAdjSetKind(kind){
 payAdjKind=kind==="deduction"?"deduction":"tip";
 document.querySelectorAll("[data-adj-kind]").forEach(b=>{const on=b.dataset.adjKind===payAdjKind;b.classList.toggle("is-active",on);b.setAttribute("aria-pressed",String(on));});
 const save=document.getElementById("payAdjSave"),note=document.getElementById("payAdjNote"),form=document.getElementById("payAdjForm");
 if(save)save.textContent=payAdjKind==="tip"?"Lançar gorjeta":"Lançar desconto";
 if(note)note.placeholder=payAdjKind==="tip"?"Ex.: mesa 12":"Ex.: porção de batata, 2 cervejas";
 form?.classList.toggle("is-deduction",payAdjKind==="deduction");
}
// Antes de redesenhar a lista, devolve o formulário para o topo (senão ele some junto com o card).
function payAdjParkForm(){
 const form=document.getElementById("payAdjForm"),anchor=document.querySelector(".pay-screen .pay-adj-open");
 if(form&&anchor&&form.previousElementSibling!==anchor)anchor.after(form);
}
function payAdjOpen(employeeId){
 const form=document.getElementById("payAdjForm"),select=document.getElementById("payAdjEmployee");if(!form||!select)return;
 const active=payScreenEmployees.filter(e=>e.status==="active"||e.id===employeeId).sort((a,b)=>String(a.fullName||"").localeCompare(String(b.fullName||""),"pt-BR"));
 select.innerHTML='<option value="">Escolha a pessoa</option>'+active.map(e=>`<option value="${escapeHtml(e.id)}">${escapeHtml(e.fullName||"Freelancer")}</option>`).join("");
 select.value=employeeId||"";
 select.closest("label").hidden=!!employeeId;
 document.getElementById("payAdjAmount").value="";document.getElementById("payAdjNote").value="";
 document.getElementById("payAdjDate").value=workDayKeyAt();
 document.getElementById("payAdjError").textContent="";
 payAdjSetKind("tip");
 const slot=employeeId?document.querySelector(`[data-adj-slot="${CSS.escape(employeeId)}"]`):null;
 if(slot)slot.after(form);else payAdjParkForm();
 form.hidden=false;
 try{form.scrollIntoView({block:"nearest",behavior:"smooth"});}catch(e){}
 document.getElementById("payAdjAmount").focus();
}
function payAdjClose(){const form=document.getElementById("payAdjForm");if(form){form.hidden=true;payAdjParkForm();}}
async function payAdjSave(event){
 event.preventDefault();
 const err=document.getElementById("payAdjError"),save=document.getElementById("payAdjSave");
 const employeeId=document.getElementById("payAdjEmployee").value,date=document.getElementById("payAdjDate").value;
 const amount=parseMoneyInput(document.getElementById("payAdjAmount").value),note=document.getElementById("payAdjNote").value.trim().slice(0,80);
 const person=payScreenEmployees.find(e=>e.id===employeeId);
 err.className="form-error";
 if(!person){err.textContent="Escolha a pessoa.";return;}
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){err.textContent="Escolha o dia.";return;}
 if(!(amount>0)||amount>10000){err.textContent="Digite um valor válido, por exemplo 15,50.";return;}
 if(findPayDay(date+"_"+employeeId)?.paid){err.textContent="Esse dia já foi pago para essa pessoa. Lance em outro dia (por exemplo hoje) ou desfaça o pagamento do dia.";return;}
 const data={date,employeeId,employeeName:person.fullName||"Freelancer",kind:payAdjKind,amount,createdAt:serverTimestamp(),createdBy:auth.currentUser.uid};
 if(note)data.note=note;
 save.disabled=true;
 try{
  await setDoc(doc(collection(db,"pay_adjustments")),data);
  payAdjClose();
  const message=document.getElementById("payMessage");
  const outside=date<document.getElementById("payFrom").value||date>document.getElementById("payTo").value;
  if(message){message.textContent=`✓ ${payAdjKind==="tip"?"Gorjeta":"Desconto"} de ${money(amount)} lançado para ${person.fullName||"Freelancer"} em ${dateLabel(date).slice(0,5)}.`+(outside?" Esse dia está fora do período da tela.":"");message.className="form-error is-success";}
  await loadPayScreen();
 }catch(error){
  console.error("Erro ao lançar gorjeta/desconto:",error);
  err.textContent=error?.code==="permission-denied"?"Não foi possível lançar: o dia pode já estar pago, ou a regra nova do Firestore ainda não foi publicada.":"Não foi possível salvar. Verifique a conexão.";
 }finally{save.disabled=false;}
}
async function payAdjDelete(id){
 let found=null;
 for(const p of payScreenRows)for(const d of p.days){const a=(d.adjustments||[]).find(x=>x.id===id);if(a)found={a,d};}
 if(!found||found.d.paid)return;
 const {a,d}=found,message=document.getElementById("payMessage");
 if(!confirm(`Apagar ${a.kind==="tip"?"a gorjeta":a.kind==="academy"?"o crédito da Academia":"o desconto"} de ${money(a.amount)} de ${d.name} em ${dateLabel(d.date).slice(0,5)}?`))return;
 try{await deleteDoc(doc(db,"pay_adjustments",id));await loadPayScreen();if(message){message.textContent="Lançamento apagado.";message.className="form-error is-success";}}
 catch(error){console.error(error);if(message){message.textContent="Não foi possível apagar (o dia pode já estar pago).";message.className="form-error";}}
}
function bindPayAdjustments(){
 const screen=document.querySelector(".pay-screen"),form=document.getElementById("payAdjForm");if(!screen||!form||screen.dataset.adjBound)return;screen.dataset.adjBound="1";
 screen.addEventListener("click",event=>{
  const open=event.target.closest("[data-adj-open]");if(open){event.preventDefault();payAdjOpen(open.dataset.adjOpen);return;}
  const del=event.target.closest("[data-adj-del]");if(del){event.preventDefault();payAdjDelete(del.dataset.adjDel);return;}
  const kind=event.target.closest("[data-adj-kind]");if(kind){event.preventDefault();payAdjSetKind(kind.dataset.adjKind);}
 });
 form.addEventListener("submit",payAdjSave);
 document.getElementById("payAdjCancel").addEventListener("click",payAdjClose);
}
// --- Histórico de pagamentos: quanto foi pago e quando (pela data em que marcou pago) ---
// Lê daily_payments e goal_bonus_payments pelo paidAt do período; só leituras, sem regra nova.
let payHistoryLoaded=false,payHistoryData=null,payHistKind="all";
function payHistoryTemplate(){
 const panel=document.createElement("div");panel.className="panel pay-screen pay-history";
 panel.innerHTML=`<div class="pay-toolbar"><div class="pay-quick" role="group" aria-label="Período do pagamento"><button class="btn btn-outline" type="button" data-hist-range="month">Este mês</button><button class="btn btn-outline" type="button" data-hist-range="last">Mês passado</button></div><label class="pay-hist-person">Pessoa<select id="payHistPerson"><option value="">Todos</option></select></label><div class="pay-quick pay-hist-kind" role="group" aria-label="O que mostrar"><button class="btn btn-outline is-active" type="button" data-hist-kind="all">Tudo</button><button class="btn btn-outline" type="button" data-hist-kind="tip">Só gorjetas</button><button class="btn btn-outline" type="button" data-hist-kind="deduction">Só descontos</button></div><details class="pay-more"><summary>Outro período</summary><div class="pay-period"><label>Pago de<input id="payHistFrom" type="date"></label><label>até<input id="payHistTo" type="date"></label></div></details></div><div id="payHistSummary" class="pay-summary"></div><div id="payHistList" class="pay-hist-list"><p class="muted">Abra para ver os pagamentos.</p></div><details class="pay-more pay-hist-help"><summary>ⓘ Como funciona</summary><p class="muted">Mostra o que foi marcado como pago na tela Pagar (e o bônus da meta), pela data em que você marcou. Dias pagos juntos no mesmo "Marcar pago" aparecem como um pagamento só. Se desfizer um pagamento, ele sai daqui.</p></details>`;
 return panel;
}
function setPayHistRange(kind){
 const r=historyRange(kind,todayKey());
 document.getElementById("payHistFrom").value=r.from;document.getElementById("payHistTo").value=r.to;
 document.querySelectorAll("[data-hist-range]").forEach(b=>b.classList.toggle("is-active",b.dataset.histRange===kind));
 loadPayHistory();
}
function bindPayHistory(){
 const tab=document.getElementById("payments-tab-history");if(!tab)return;
 payHistoryLoaded=false;payHistoryData=null;payHistKind="all";
 tab.addEventListener("click",()=>{if(!payHistoryLoaded){payHistoryLoaded=true;setPayHistRange("month");}});
 document.querySelectorAll("[data-hist-range]").forEach(b=>b.addEventListener("click",()=>setPayHistRange(b.dataset.histRange)));
 ["payHistFrom","payHistTo"].forEach(id=>document.getElementById(id).addEventListener("change",()=>{document.querySelectorAll("[data-hist-range]").forEach(b=>b.classList.remove("is-active"));loadPayHistory();}));
 document.getElementById("payHistPerson").addEventListener("change",renderPayHistory);
 document.querySelectorAll("[data-hist-kind]").forEach(b=>b.addEventListener("click",()=>{payHistKind=b.dataset.histKind;document.querySelectorAll("[data-hist-kind]").forEach(x=>x.classList.toggle("is-active",x===b));renderPayHistory();}));
}
async function loadPayHistory(){
 const list=document.getElementById("payHistList"),from=document.getElementById("payHistFrom")?.value,to=document.getElementById("payHistTo")?.value;
 if(!list)return;
 if(!from||!to||from>to){list.innerHTML='<p class="form-error">Confira o período.</p>';return;}
 list.innerHTML='<p class="muted">Carregando...</p>';
 try{
  const start=Timestamp.fromDate(saoPauloDayStart(from)),end=Timestamp.fromDate(saoPauloDayStart(addDaysKey(to,1)));
  const [paySnap,bonusSnap,employeeSnap]=await Promise.all([
   getDocs(query(collection(db,"daily_payments"),where("paidAt",">=",start),where("paidAt","<",end))),
   getDocs(query(collection(db,"goal_bonus_payments"),where("paidAt",">=",start),where("paidAt","<",end))),
   payScreenEmployees.length?Promise.resolve(null):getDocs(collection(db,"employees"))
  ]);
  const employees=employeeSnap?employeeSnap.docs.map(d=>({id:d.id,...d.data()})):payScreenEmployees;
  payHistoryData={payments:paySnap.docs.map(d=>d.data()),bonuses:bonusSnap.docs.map(d=>d.data()),names:Object.fromEntries(employees.filter(e=>e.fullName).map(e=>[e.id,e.fullName]))};
  renderPayHistory();
 }catch(error){console.error("Erro no histórico de pagamentos:",error);list.innerHTML='<p class="form-error">Não foi possível carregar o histórico. Verifique a conexão e tente novamente.</p>';}
}
function payHistWeekday(date){const l=new Date(date+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"long",day:"2-digit",month:"2-digit"});return l.charAt(0).toUpperCase()+l.slice(1);}
function payHistItem(it){
 const days=it.days.map(d=>d.date.slice(8,10)+"/"+d.date.slice(5,7));
 const what=it.kind==="bonus"?"🎯 Bônus da meta • "+it.months.map(m=>bonusMonthLabel(m)).join(", "):(it.days.length===1?"1 dia: ":it.days.length+" dias: ")+days.join(", ")+(it.minutes?" • "+clockFormatMinutes(it.minutes):"");
 const parts=[];
 if(it.hourAmount>0)parts.push("horas "+money(it.hourAmount));
 if(it.serviceAmount>0)parts.push("taxa "+money(it.serviceAmount));
 if(it.tipAmount>0)parts.push("gorjeta "+money(it.tipAmount));
 if(it.deductionAmount>0)parts.push("desconto −"+money(it.deductionAmount));
 const detail=it.kind==="days"&&it.days.length>1?`<details class="pay-details"><summary>Ver dias</summary><ul class="pay-days">${it.days.map(d=>`<li class="pay-day"><div class="pay-day-info"><b>${dateLabel(d.date)}</b>${d.minutes?`<small>${clockFormatMinutes(d.minutes)}</small>`:""}</div><div class="pay-day-action"><strong>${money(d.amount)}</strong></div></li>`).join("")}</ul></details>`:"";
 return `<li class="pay-hist-item"><div class="pay-hist-row"><span class="pay-avatar" aria-hidden="true">${escapeHtml(payInitials(it.name))}</span><div class="pay-who"><b>${escapeHtml(it.name)}</b><small>${escapeHtml(what)}</small>${parts.length?`<small>${parts.join(" + ")}</small>`:""}</div><div class="pay-card-total"><strong>${money(it.amount)}</strong><small>às ${escapeHtml(it.paidTime)}</small></div></div>${detail}</li>`;
}
// Extrato consolidado do período: quanto foi de horas, taxa, gorjeta, desconto e bônus.
function payHistExtrato(t){
 const rows=[["Horas",t.hourAmount,""],["Taxa de serviço",t.serviceAmount,""],["Gorjetas",t.tipAmount,"is-tip"],["Descontos",t.deductionAmount,"is-deduction"]];
 if(t.bonusAmount>0)rows.push(["Bônus da meta",t.bonusAmount,""]);
 return `<dl class="pay-hist-extrato">${rows.map(([label,value,cls])=>`<div class="${cls}"><dt>${label}</dt><dd>${cls==="is-deduction"&&value>0?"−":""}${money(value)}</dd></div>`).join("")}</dl>`;
}
function payHistParts(p){
 const parts=[];
 if(p.hourAmount>0)parts.push("horas "+money(p.hourAmount));
 if(p.serviceAmount>0)parts.push("taxa "+money(p.serviceAmount));
 parts.push(`<span class="is-tip">gorjeta ${money(p.tipAmount)}</span>`);
 parts.push(`<span class="is-deduction">desconto ${p.deductionAmount>0?"−":""}${money(p.deductionAmount)}</span>`);
 if(p.bonusAmount>0)parts.push("bônus "+money(p.bonusAmount));
 return parts.join(" • ");
}
// Filtro "Só gorjetas" / "Só descontos": total do período, quem recebeu/teve e em quais dias.
function renderPayHistKind(h,who,summary,list,select){
 const v=adjustmentView(h,payHistKind),tip=v.kind==="tip",label=tip?"gorjetas":"descontos",sign=tip?"":"−",cls=tip?"is-tip":"is-deduction";
 const fmt=a=>(a>0?sign:"")+money(a);
 summary.innerHTML=`<div class="pay-summary-main pay-hist-kind-total ${cls}"><span>Total de ${label}${who?" de "+escapeHtml(who):""}</span><b>${fmt(v.total)}</b><small>${v.days?v.days+(v.days===1?" dia":" dias")+(who?"":" • "+v.people.length+(v.people.length===1?" pessoa":" pessoas")):"Nada no período"}</small></div>`+(!who&&v.people.length?`<div class="pay-hist-people pay-hist-kind-people"><b class="pay-hist-kind-title">Por pessoa</b><ul>${v.people.map(p=>`<li><div class="pay-hist-person-row"><button class="text-button" type="button" data-hist-person="${escapeHtml(p.employeeId)}">${escapeHtml(p.name)}</button><b class="${cls}">${fmt(p.amount)}</b></div><small class="pay-hist-person-parts">${p.days+(p.days===1?" dia":" dias")}</small></li>`).join("")}</ul></div>`:"");
 summary.querySelectorAll("[data-hist-person]").forEach(b=>b.addEventListener("click",()=>{select.value=b.dataset.histPerson;renderPayHistory();}));
 list.innerHTML=v.items.length?v.byDate.map(d=>`<section class="pay-hist-day"><h3><span>Pago ${escapeHtml(payHistWeekday(d.date).toLowerCase())}</span><b class="${cls}">${fmt(d.total)}</b></h3><ul>${d.items.map(it=>`<li class="pay-hist-item"><div class="pay-hist-row"><span class="pay-avatar" aria-hidden="true">${escapeHtml(payInitials(it.name))}</span><div class="pay-who"><b>${escapeHtml(it.name)}</b><small>${it.days.map(x=>escapeHtml(x.date.slice(8,10)+"/"+x.date.slice(5,7))+(it.days.length>1?" "+fmt(x.amount):"")).join(" • ")}</small></div><div class="pay-card-total"><strong class="${cls}">${fmt(it.amount)}</strong></div></div></li>`).join("")}</ul></section>`).join(""):`<p class="pay-empty">Nenhum${tip?"a gorjeta":" desconto"} nos pagamentos deste período.</p>`;
}
function renderPayHistory(){
 const list=document.getElementById("payHistList"),summary=document.getElementById("payHistSummary"),select=document.getElementById("payHistPerson");
 if(!list||!payHistoryData)return;
 const all=buildPayHistory(payHistoryData);
 const chosen=select.value;
 const known=new Map(all.people.map(p=>[p.employeeId,p.name]));
 payScreenEmployees.forEach(e=>{if(e.fullName&&!known.has(e.id)&&e.status!=="inactive")known.set(e.id,e.fullName);});
 if(chosen&&!known.has(chosen))known.set(chosen,select.selectedOptions[0]?.textContent||"Pessoa");
 select.innerHTML=`<option value="">Todos</option>`+[...known].sort((a,b)=>a[1].localeCompare(b[1])).map(([id,name])=>`<option value="${escapeHtml(id)}" ${id===chosen?"selected":""}>${escapeHtml(name)}</option>`).join("");
 const h=chosen?buildPayHistory({...payHistoryData,employeeId:chosen}):all;
 const who=chosen?known.get(chosen):"";
 if(payHistKind!=="all"){renderPayHistKind(h,who,summary,list,select);return;}
 summary.innerHTML=`<div class="pay-summary-main"><span>Total pago${who?" a "+escapeHtml(who):""}</span><b>${money(h.total)}</b><small>${h.count?h.count+(h.count===1?" pagamento":" pagamentos"):"Nenhum pagamento"}</small></div>`+(h.count?payHistExtrato(h.totals):"")+(!chosen&&h.people.length>1?`<details class="pay-hist-people"><summary>Por pessoa (${h.people.length})</summary><ul>${h.people.map(p=>`<li><div class="pay-hist-person-row"><button class="text-button" type="button" data-hist-person="${escapeHtml(p.employeeId)}">${escapeHtml(p.name)}</button><b>${money(p.total)}</b></div><small class="pay-hist-person-parts">${payHistParts(p)}</small></li>`).join("")}</ul></details>`:"");
 summary.querySelectorAll("[data-hist-person]").forEach(b=>b.addEventListener("click",()=>{select.value=b.dataset.histPerson;renderPayHistory();}));
 list.innerHTML=h.count?h.byDate.map(d=>`<section class="pay-hist-day"><h3><span>${escapeHtml(payHistWeekday(d.date))}</span><b>${money(d.total)}</b></h3><ul>${d.items.map(payHistItem).join("")}</ul></section>`).join(""):'<p class="pay-empty">Nenhum pagamento marcado neste período.</p>';
}
function payrollTemplate(view){
 const point=view==="timeclock",title=point?"Ponto":"Pagamentos",subtitle=point?"Confira e corrija as marcações de ponto da equipe.":"Veja quanto pagar a cada pessoa e marque o que já pagou.";
 const tabs=point?[["entries","Conferir e corrigir"],["report","Relatório por período"]]:[["pay","Pagar"],["history","Histórico"],["service","Taxa de serviço"],["rates","Valor da hora"]];
 return `<div class="welcome-row"><div><div class="eyebrow">GESTÃO DA EQUIPE</div><h1>${title}</h1><p class="muted">${subtitle}</p></div></div><div class="ops-tabs-wrap"><div class="ops-tabs" role="tablist" aria-label="Seções de ${title}">${tabs.map(([key,label],index)=>`<button class="ops-tab" type="button" role="tab" id="${view}-tab-${key}" aria-controls="${view}-panel-${key}" aria-selected="${index===0}" tabindex="${index===0?0:-1}" data-ops-tab="${key}">${label}</button>`).join("")}</div><div class="ops-tab-panels" id="opsTabPanels"></div></div><template id="opsSource">${legacyPayrollMarkup()}</template>`;
}
function mountPayrollTabs(view){
 const point=view==="timeclock",source=document.getElementById("opsSource")?.content,host=document.getElementById("opsTabPanels");
 if(!source||!host)return;
 const keys=point?["entries","report"]:["pay","history","service","rates"];
 const panels=new Map(keys.map((key,index)=>{
  const panel=document.createElement("section");panel.className="ops-tab-panel";panel.id=view+"-panel-"+key;panel.setAttribute("role","tabpanel");panel.setAttribute("aria-labelledby",view+"-tab-"+key);panel.hidden=index!==0;host.append(panel);return [key,panel];
 }));
 const move=(selector,key)=>{const node=source.querySelector(selector);if(node)panels.get(key).append(node);return node;};
 if(point){
  const clockPanel=source.querySelector("#timeClockAdminList")?.closest(".panel");
  if(clockPanel)panels.get("entries").append(clockPanel);
  panels.get("report").append(clockReportTemplate());
 }else{
  panels.get("pay").append(payScreenTemplate());
  panels.get("history").append(payHistoryTemplate());
  const service=source.querySelector("#serviceForm")?.closest(".panel");if(service)panels.get("service").append(service);
  const serviceHistory=source.querySelector("#serviceHistory")?.closest(".panel");if(serviceHistory)panels.get("service").append(serviceHistory);
  const rates=source.querySelector("#payrollRates")?.closest(".panel");if(rates)panels.get("rates").append(rates);
 }
 document.querySelectorAll(".ops-tabs").forEach(tablist=>{
  const buttons=[...tablist.querySelectorAll('[role="tab"]')];
  const activate=(button,focus=false)=>{buttons.forEach(tab=>{const selected=tab===button;tab.setAttribute("aria-selected",String(selected));tab.tabIndex=selected?0:-1;const panel=document.getElementById(tab.getAttribute("aria-controls"));if(panel)panel.hidden=!selected;});if(focus)button.focus();};
  buttons.forEach((button,index)=>{
   button.addEventListener("click",()=>activate(button));
   button.addEventListener("keydown",event=>{let next=null;if(event.key==="ArrowRight")next=(index+1)%buttons.length;else if(event.key==="ArrowLeft")next=(index+buttons.length-1)%buttons.length;else if(event.key==="Home")next=0;else if(event.key==="End")next=buttons.length-1;if(next!==null){event.preventDefault();activate(buttons[next],true);}});
  });
 });
}
function clockReportTemplate(){
 const today=todayKey(),monthStart=today.slice(0,8)+"01";
 const panel=document.createElement("div");panel.className="panel";panel.innerHTML=`<div class="panel-heading"><div><div class="eyebrow">CONFERÊNCIA DE MARCAÇÕES</div><h2>Relatório de ponto</h2></div></div><div class="clock-report-fields"><label>De<input id="clockReportFrom" type="date" value="${monthStart}"></label><label>Até<input id="clockReportTo" type="date" value="${today}"></label><label>Freelancer<select id="clockReportEmployee"><option value="">Todos</option></select></label><button class="btn btn-dark" id="generateClockReport" type="button">Gerar relatório</button></div><div id="clockReportResults"><p class="muted">Escolha o período e gere o relatório.</p></div>`;
 return panel;
}
async function loadClockReport(){
 const target=document.getElementById("clockReportResults"),from=document.getElementById("clockReportFrom")?.value,to=document.getElementById("clockReportTo")?.value,employeeId=document.getElementById("clockReportEmployee")?.value||"";
 if(!target)return;
 if(!from||!to||from>to){target.innerHTML='<p class="form-error">Confira o intervalo informado.</p>';return;}
 target.innerHTML='<p class="muted">Gerando relatório...</p>';
 try{
  const snap=await getDocs(clockEntriesRangeQuery(from,to)),rows=snap.docs.map(item=>({id:item.id,...item.data()})).filter(entry=>{const day=clockEntryDayKey(entry.entryAt);return day>=from&&day<=to&&(!employeeId||(entry.employeeId||entry.uid)===employeeId);}).sort((a,b)=>(a.entryAt?.toMillis?.()||0)-(b.entryAt?.toMillis?.()||0));
  const minutes=rows.reduce((sum,entry)=>sum+(entry.exitAt?clockDurationMinutes(entry.entryAt,entry.exitAt)||0:0),0);
  const body=rows.map(entry=>{const entryDay=clockEntryDayKey(entry.entryAt),exitDay=entry.exitAt?clockEntryDayKey(entry.exitAt):"",exit=entry.exitAt?(exitDay!==entryDay?dateLabel(exitDay)+" "+clockTimeLabel(entry.exitAt):clockTimeLabel(entry.exitAt)):"Em aberto";return `<tr><td>${dateLabel(entryDay)}</td><td>${escapeHtml(entry.employeeName||"Freelancer")}</td><td>${clockTimeLabel(entry.entryAt)}</td><td>${exit}</td><td>${entry.exitAt?clockDuration(entry.entryAt,entry.exitAt):"Em andamento"}</td></tr>`;}).join("");
  target.innerHTML=rows.length?`<div class="clock-report-summary">${rows.length} marcação(ões) • ${clockFormatMinutes(minutes)} encerradas <button class="btn btn-outline" id="downloadClockReportCsv" type="button">Baixar planilha (CSV)</button></div><div class="table-scroll"><table class="clock-report-table"><thead><tr><th>Data do turno</th><th>Freelancer</th><th>Entrada</th><th>Saída</th><th>Total</th></tr></thead><tbody>${body}</tbody></table></div>`:'<p class="muted">Nenhuma marcação encontrada nesse intervalo.</p>';
  document.getElementById("downloadClockReportCsv")?.addEventListener("click",()=>downloadClockReportCsv(rows,from,to));
 }catch(error){console.error(error);target.innerHTML='<p class="form-error">Não foi possível gerar o relatório de ponto.</p>';}
}
// Planilha do relatório: ";" e BOM para abrir certo no Excel em português.
function downloadClockReportCsv(rows,from,to){
 const cell=value=>{const text=String(value??"");return /[";\n]/.test(text)?'"'+text.replace(/"/g,'""')+'"':text;};
 const lines=[["Data do turno","Freelancer","Entrada","Data da saída","Saída","Horas (decimal)","Total"]];
 rows.forEach(entry=>{const entryDay=clockEntryDayKey(entry.entryAt),exitDay=entry.exitAt?clockEntryDayKey(entry.exitAt):"",mins=entry.exitAt?clockDurationMinutes(entry.entryAt,entry.exitAt)||0:0;
  lines.push([dateLabel(entryDay),entry.employeeName||"Freelancer",clockTimeLabel(entry.entryAt),exitDay?dateLabel(exitDay):"",entry.exitAt?clockTimeLabel(entry.exitAt):"Em aberto",entry.exitAt?(mins/60).toFixed(2).replace(".",","):"",entry.exitAt?clockFormatMinutes(mins):""]);});
 const blob=new Blob(["\ufeff"+lines.map(line=>line.map(cell).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=`ponto-${from}-a-${to}.csv`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function selectedServiceWorkers(){return serviceRecipients.filter(r=>r.selected);}
function servicePercentValue(){return normalizePayoutPercent(document.getElementById("servicePercent")?.value);}
// Percentual padrão = o da última noite lançada (noites antigas = 100%). Uma leitura só.
async function loadDefaultServicePercent(){
 if(serviceDefaultPercent!==null)return serviceDefaultPercent;
 try{const snap=await getDocs(query(collection(db,"service_nights"),orderBy("date","desc"),limit(1)));serviceDefaultPercent=snap.empty?100:serviceNightPercent(snap.docs[0].data());serviceDefaultMethod=snap.empty?"equal":serviceNightMethod(snap.docs[0].data());}
 catch(error){console.warn("RH Città - percentual padrão da taxa:",error);serviceDefaultPercent=100;}
 return serviceDefaultPercent;
}
async function ensureServiceTeam(){
 if(serviceTeam.length)return serviceTeam;
 try{const snap=await getDocs(collection(db,"employees"));serviceTeam=snap.docs.map(d=>({uid:d.id,...d.data()})).filter(p=>p.status==="active").sort((a,b)=>(a.fullName||"").localeCompare(b.fullName||""));}
 catch(error){console.warn("RH Città - equipe para a taxa:",error);}
 return serviceTeam;
}
function syncServiceMethodChips(){
 document.querySelectorAll("[data-service-method]").forEach(b=>{const on=b.dataset.serviceMethod===serviceMethod;b.classList.toggle("selected",on);b.setAttribute("aria-pressed",String(on));b.disabled=serviceNightLocked;});
}
function serviceRecipientMinutes(uid){return serviceDayMinutes.get(uid)||0;}
// Parcelas da noite conforme a forma escolhida. Em "por horas", quem não tem horas fica em skipped.
function computeServiceShares(payout,workers){
 if(serviceMethod==="hours")return buildHourlyServiceShares(payout,workers.map(w=>({uid:w.uid,name:w.name,minutes:serviceRecipientMinutes(w.uid)})));
 return {shares:buildDailyServiceShares(payout,workers),skipped:[],totalMinutes:0};
}
function serviceHoursReady(workers){return serviceMethod!=="hours"||workers.some(w=>serviceRecipientMinutes(w.uid)>0);}
function syncServicePercentChips(){
 syncServiceMethodChips();
 const value=servicePercentValue();
 document.querySelectorAll("[data-service-percent]").forEach(b=>{const on=Number(b.dataset.servicePercent)===value;b.classList.toggle("selected",on);b.setAttribute("aria-pressed",String(on));b.disabled=serviceNightLocked;});
}
function renderServiceRecipients(){
 const target=document.getElementById("serviceTeamButtons");if(!target)return;
 target.innerHTML=serviceRecipients.length?serviceRecipients.map(r=>`<button type="button" class="employee-choice ${r.selected?"selected":""}" data-service-recipient="${escapeHtml(r.uid)}" aria-pressed="${r.selected}" ${serviceNightLocked?"disabled":""}>${r.selected?"✓ ":""}${escapeHtml(r.name)}${serviceMethod==="hours"&&serviceRecipientMinutes(r.uid)>0?` <small>${formatShareHours(serviceRecipientMinutes(r.uid))}</small>`:""}${r.worked?"":' <small>(sem ponto)</small>'}</button>`).join(""):'<p class="muted">Ninguém com ponto fechado nesta data. Se alguém deve receber, adicione abaixo.</p>';
 const select=document.getElementById("serviceAddPerson");
 if(select){const have=new Set(serviceRecipients.map(r=>r.uid)),options=serviceTeam.filter(p=>!have.has(p.uid));select.innerHTML='<option value="">Escolher pessoa...</option>'+options.map(p=>`<option value="${escapeHtml(p.uid)}">${escapeHtml(p.fullName||"Freelancer")}</option>`).join("");select.disabled=serviceNightLocked||!options.length;}
 const button=document.getElementById("saveServiceBtn");if(button)button.disabled=serviceNightLocked||!selectedServiceWorkers().length||!serviceHoursReady(selectedServiceWorkers());
 const percentInput=document.getElementById("servicePercent");if(percentInput)percentInput.disabled=serviceNightLocked;
 updateServicePreview();
}
function toggleServiceRecipient(uid){
 if(serviceNightLocked)return;
 const r=serviceRecipients.find(x=>x.uid===uid);if(!r)return;
 r.selected=!r.selected;renderServiceRecipients();
}
function addServiceRecipient(uid){
 if(!uid||serviceNightLocked)return;
 const person=serviceTeam.find(p=>p.uid===uid);if(!person)return;
 const existing=serviceRecipients.find(r=>r.uid===uid);
 if(existing)existing.selected=true;
 else{const added={uid,name:person.fullName||"Freelancer"};serviceAddedRecipients.push(added);serviceRecipients.push({...added,worked:false,selected:true});serviceRecipients.sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"));}
 renderServiceRecipients();
}
function renderServiceOpenWarning(date){
 const box=document.getElementById("serviceOpenWarning");if(!box)return;
 if(!serviceOpenShifts.length){box.innerHTML="";return;}
 box.innerHTML=`<div class="status-panel service-open-panel"><span class="status-dot"></span><div><b>${serviceOpenShifts.length===1?"1 pessoa está":serviceOpenShifts.length+" pessoas estão"} com a saída em aberto e fica${serviceOpenShifts.length===1?"":"m"} fora do rateio</b>${serviceOpenShifts.map(x=>`<div class="service-open-row"><span>${escapeHtml(x.name)} • entrou ${escapeHtml(x.entry)}</span><button class="btn btn-outline btn-small" type="button" data-fix-open-exit="${escapeHtml(x.id)}" data-fix-date="${escapeHtml(date)}">Registrar saída</button></div>`).join("")}</div></div>`;
}
// Leva ao Ponto do dia já com o formulário de saída aberto para aquela marcação.
function openExitFix(entryId,date){
 pendingExitFixId=entryId;navigate("timeclock");
 const filter=document.getElementById("clockDayFilter");if(filter&&date){filter.value=date;loadTimeClockAdmin();}
}
function updateServicePreview(){
 const amount=Number(document.getElementById("serviceAmount")?.value)||0,percent=servicePercentValue(),workers=selectedServiceWorkers(),preview=document.getElementById("servicePreview"),count=document.getElementById("serviceSelectedCount");
 syncServicePercentChips();
 if(!preview)return;if(count)count.textContent=workers.length+` de ${serviceRecipients.length} recebe${workers.length===1?"":"m"}`;
 const payout=servicePayoutAmount(amount,percent);
 const saveBtn=document.getElementById("saveServiceBtn");if(saveBtn&&!serviceNightLocked)saveBtn.disabled=!workers.length||!serviceHoursReady(workers);
 if(amount&&percent&&workers.length&&!serviceHoursReady(workers)){preview.innerHTML='<p class="muted">Ninguém marcado tem horas no ponto nesta data. Use "Igual para todos" ou registre o ponto antes.</p>';return;}
 if(!amount||!percent||!workers.length||payout<=0){preview.innerHTML=`<p class="muted">${!percent&&amount?"Escolha quanto da taxa vai para a equipe (1 a 100%).":!workers.length&&amount?"Marque pelo menos uma pessoa para receber.":"Informe o valor e o percentual para ver quanto cada um recebe."}</p>`;return;}
 const {shares,skipped,totalMinutes}=computeServiceShares(payout,workers),share=payout/shares.length,byHours=serviceMethod==="hours";
 const methodRow=byHours?`<div class="service-total"><span>${shares.length} ${shares.length===1?"pessoa":"pessoas"} • por horas (${formatShareHours(totalMinutes)} no total)</span><b>${money(totalMinutes?payout/(totalMinutes/60):0)}/h</b></div>`:`<div class="service-total"><span>${workers.length} ${workers.length===1?"pessoa":"pessoas"} • divisão igual</span><b>${money(share)} cada</b></div>`;
 const skippedNote=skipped.length?`<p class="muted service-skipped">Sem horas no ponto, fica${skipped.length===1?"":"m"} fora: ${escapeHtml(skipped.map(x=>x.name).join(", "))}.</p>`:"";
 preview.innerHTML=`<div class="service-total"><span>Taxa captada na noite (10%)</span><b>${money(amount)}</b></div><div class="service-total"><span>Para a equipe (${percent.toLocaleString("pt-BR")}%)</span><b>${money(payout)}</b></div>${percent<100?`<div class="service-total"><span>Fica com a casa</span><b>${money(amount-payout)}</b></div>`:""}${methodRow}<div class="service-shares">${shares.map(w=>`<div><span>${escapeHtml(w.name)}${byHours?` <small>${formatShareHours(w.minutes)}</small>`:""}</span><b>${money(w.amount)}</b></div>`).join("")}</div>${skippedNote}`;
}
async function loadServiceTeamForDate(){
 const target=document.getElementById("serviceTeamButtons"),date=document.getElementById("serviceDate")?.value;if(!target||!date)return;
 target.innerHTML='<p class="muted">Consultando registros de trabalho...</p>';serviceDayWorkers=[];serviceDayMinutes=new Map();serviceOpenShifts=[];renderServiceOpenWarning(date);
 try{
  const [clockSnap,payrollSnap,existingSnap,defaultPercent]=await Promise.all([getDocs(clockEntriesRangeQuery(date,date)),getDocs(query(collection(db,"payroll_entries"),where("date","==",date))),getDocs(query(collection(db,"service_nights"),where("date","==",date))),loadDefaultServicePercent(),ensureServiceTeam()]);
  const workers=new Map();
  const minutes=new Map();
  clockSnap.docs.forEach(d=>{const x=d.data();if(x.entryAt&&x.exitAt&&clockDateParts(x.entryAt)===date&&x.employeeId){workers.set(x.employeeId,{uid:x.employeeId,name:x.employeeName||"Freelancer"});minutes.set(x.employeeId,(minutes.get(x.employeeId)||0)+(clockDurationMinutes(x.entryAt,x.exitAt)||0));}});
  // Quem está com a saída em aberto não entra no rateio: avisa em vez de deixar a pessoa de fora calada.
  serviceOpenShifts=clockSnap.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.entryAt&&!x.exitAt&&clockDateParts(x.entryAt)===date&&x.employeeId&&!workers.has(x.employeeId)).map(x=>({id:x.id,employeeId:x.employeeId,name:x.employeeName||"Freelancer",entry:clockTimeLabel(x.entryAt)}));
  renderServiceOpenWarning(date);
  payrollSnap.docs.forEach(d=>{const x=d.data();if(x.date===date&&["approved","paid"].includes(x.status)&&x.uid){workers.set(x.uid,{uid:x.uid,name:x.employeeName||"Freelancer"});if(!minutes.has(x.uid))minutes.set(x.uid,Math.round((Number(x.hours)||0)*60));}});
  serviceDayMinutes=minutes;
  serviceDayWorkers=[...workers.values()].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"));
  serviceNightExisting=existingSnap.empty?null:{id:existingSnap.docs[0].id,...existingSnap.docs[0].data()};
  let paidNames=[];
  if(serviceNightExisting){const uids=new Set([...(serviceNightExisting.participants||[]).map(p=>p.uid),...serviceDayWorkers.map(p=>p.uid)]);const paySnap=await getDocs(query(collection(db,"daily_payments"),where("date","==",date)));paidNames=paySnap.docs.map(d=>d.data()).filter(x=>x.status==="paid"&&uids.has(x.employeeId)).map(x=>x.employeeName||"Freelancer");}
  serviceNightLocked=paidNames.length>0;
  serviceRecipients=buildRecipientChoices({workers:serviceDayWorkers,existing:serviceNightExisting,added:serviceAddedRecipients});
  const percentInput=document.getElementById("servicePercent");
  if(percentInput&&(serviceNightExisting||!percentInput.value))percentInput.value=serviceNightExisting?serviceNightPercent(serviceNightExisting):defaultPercent;
  if(serviceNightExisting)serviceMethod=serviceNightMethod(serviceNightExisting);else if(!serviceMethodTouched)serviceMethod=serviceDefaultMethod;
  const note=document.getElementById("serviceCorrectionNote");
  if(note)note.innerHTML=!serviceNightExisting?"":serviceNightLocked?`<p class="muted">Taxa desta data já salva (${money(serviceNightCollected(serviceNightExisting))}, ${serviceNightPercent(serviceNightExisting).toLocaleString("pt-BR")}% para a equipe, ${serviceNightMethod(serviceNightExisting)==="hours"?"por horas":"divisão igual"}). Não dá para corrigir porque já foi pago: ${escapeHtml(paidNames.join(", "))}. Para corrigir, desfaça o pagamento em Pagar.</p>`:`<p class="muted">Taxa desta data já salva (${money(serviceNightCollected(serviceNightExisting))}, ${serviceNightPercent(serviceNightExisting).toLocaleString("pt-BR")}% para a equipe, ${serviceNightMethod(serviceNightExisting)==="hours"?"por horas":"divisão igual"}). Ninguém recebeu ainda, então você pode corrigir o valor, o percentual, a forma de dividir e quem recebe. A versão anterior fica no histórico.</p>`;
  const amountInput=document.getElementById("serviceAmount");if(serviceNightExisting&&amountInput&&!amountInput.value)amountInput.value=Number(serviceNightCollected(serviceNightExisting)).toFixed(2);
  const button=document.getElementById("saveServiceBtn");if(button){button.textContent=!serviceNightExisting?"Salvar fechamento da noite":serviceNightLocked?"Taxa desta data já paga":"Corrigir taxa desta data";}
  renderServiceRecipients();
 }catch(error){console.error(error);target.innerHTML='<p class="form-error">Não foi possível consultar quem trabalhou nesta data.</p>';serviceDayWorkers=[];serviceRecipients=[];updateServicePreview();}
}
async function saveServiceNight(event){
 event.preventDefault();const button=document.getElementById("saveServiceBtn"),error=document.getElementById("serviceError"),date=document.getElementById("serviceDate").value,amount=Number(document.getElementById("serviceAmount").value),percent=servicePercentValue(),workers=selectedServiceWorkers();
 error.textContent="";
 if(!date||!Number.isFinite(amount)||amount<=0){error.textContent="Informe a data e o valor da taxa captada.";return;}
 if(!percent){error.textContent="Informe quanto da taxa vai para a equipe (de 1 a 100%).";return;}
 if(!workers.length){error.textContent="Marque pelo menos uma pessoa para receber a taxa.";return;}
 if(!serviceHoursReady(workers)){error.textContent="Ninguém marcado tem horas no ponto. Use \"Igual para todos\" ou registre o ponto antes.";return;}
 const payout=servicePayoutAmount(amount,percent);
 if(payout<=0){error.textContent="O valor para a equipe ficou zerado. Confira o valor e o percentual.";return;}
 const correcting=Boolean(serviceNightExisting&&serviceNightExisting.date===date);
 if(serviceOpenShifts.length&&!confirm("Atenção: "+serviceOpenShifts.map(x=>x.name).join(", ")+(serviceOpenShifts.length===1?" está":" estão")+" com a saída em aberto e vai ficar FORA do rateio.\n\nO melhor é registrar a saída antes. Salvar mesmo assim?"))return;
 if(serviceMethod==="hours"){const sk=workers.filter(w=>!(serviceRecipientMinutes(w.uid)>0));if(sk.length&&!confirm(sk.map(x=>x.name).join(", ")+(sk.length===1?" não tem":" não têm")+" horas no ponto nesta noite e fica"+(sk.length===1?"":"m")+" FORA da divisão por horas.\n\nSalvar mesmo assim?"))return;}
 if(correcting&&!confirm("Corrigir a taxa desta data? A versão anterior fica guardada no histórico."))return;
 button.disabled=true;button.textContent="Salvando...";
 try{
  if((await getDoc(doc(db,"payroll_closures",date.slice(0,7)))).exists())throw new Error("Esta competência já foi fechada. O snapshot histórico foi preservado.");
  const method=serviceMethod==="hours"?"hours":"equal",{shares,skipped}=computeServiceShares(payout,workers),ref=doc(db,"service_nights",correcting&&serviceNightExisting.id?serviceNightExisting.id:date),total=Number(shares.reduce((sum,item)=>sum+item.amount,0).toFixed(2));
  if(!correcting){
   const old=await getDocs(query(collection(db,"service_nights"),where("date","==",date)));
   if(!old.empty)throw new Error("O fechamento da taxa de serviço desta data já existe. Recarregue a data para corrigir.");
   const payload={date,totalAmount:total,collectedAmount:Number(amount.toFixed(2)),payoutPercent:percent,distributionMethod:method,participantCount:shares.length,participants:shares,createdAt:serverTimestamp(),createdBy:auth.currentUser.uid};
   await runTransaction(db,async transaction=>{const prior=await transaction.get(ref);if(prior.exists())throw new Error("O fechamento desta data já existe e foi preservado.");transaction.set(ref,payload);shares.forEach(share=>transaction.set(doc(db,"service_shares",serviceShareId(date,share.uid)),serviceSharePayload(date,share)));});
  }else{
   const paySnap=await getDocs(query(collection(db,"daily_payments"),where("date","==",date)));
   const prior=(await getDoc(ref)).data()||serviceNightExisting,uids=new Set([...(prior.participants||[]).map(p=>p.uid),...shares.map(p=>p.uid)]);
   const paid=paySnap.docs.map(d=>d.data()).filter(x=>x.status==="paid"&&uids.has(x.employeeId));
   if(paid.length)throw new Error("Já foi pago para "+paid.map(x=>x.employeeName||"Freelancer").join(", ")+". Desfaça o pagamento antes de corrigir a taxa.");
   const history=[...(Array.isArray(prior.history)?prior.history:[]),{totalAmount:Number(prior.totalAmount)||0,collectedAmount:serviceNightCollected(prior),payoutPercent:serviceNightPercent(prior),distributionMethod:serviceNightMethod(prior),participantCount:prior.participantCount||(prior.participants||[]).length,participants:prior.participants||[],changedAt:new Date().toISOString(),changedBy:auth.currentUser.uid}];
   const keep=new Set(shares.map(p=>p.uid)),batch=writeBatch(db);
   batch.set(ref,{date,totalAmount:total,collectedAmount:Number(amount.toFixed(2)),payoutPercent:percent,distributionMethod:method,participantCount:shares.length,participants:shares,history,createdAt:prior.createdAt||serverTimestamp(),createdBy:prior.createdBy||auth.currentUser.uid,updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid});
   shares.forEach(share=>batch.set(doc(db,"service_shares",serviceShareId(date,share.uid)),serviceSharePayload(date,share)));
   (prior.participants||[]).forEach(p=>{if(p?.uid&&!keep.has(p.uid))batch.delete(doc(db,"service_shares",serviceShareId(date,p.uid)));});
   await batch.commit();
  }
  document.getElementById("serviceForm").reset();document.getElementById("serviceDate").value=date;document.getElementById("serviceAmount").value="";document.getElementById("servicePercent").value=percent;serviceDefaultPercent=percent;serviceDefaultMethod=method;serviceAddedRecipients=[];updateServicePreview();await loadServiceHistory();
  await syncGoalRealizedFromService(date.slice(0,7));
  if(document.getElementById("payList"))loadPayScreen();
 }catch(err){console.error(err);error.textContent=err.message||"Não foi possível salvar. Verifique as regras do Firestore.";}
 finally{button.disabled=false;await loadServiceTeamForDate();}
}
// Parcela individual da taxa (uma por pessoa e noite): o colaborador lê só a própria
// em "Meus ganhos", sem enxergar a noite inteira (service_nights continua só do RH).
function serviceShareId(date,employeeId){return date+"_"+employeeId;}
function serviceSharePayload(date,share){return {date,employeeId:share.uid,amount:Number(share.amount)||0,createdAt:serverTimestamp()};}
// Noites salvas antes das parcelas individuais existirem: cria as que faltam.
async function backfillServiceShares(nights){
 try{
  const existing=new Set((await getDocs(collection(db,"service_shares"))).docs.map(d=>d.id));
  const missing=[];
  nights.forEach(n=>(n.participants||[]).forEach(p=>{if(n.date&&p?.uid&&!existing.has(serviceShareId(n.date,p.uid)))missing.push([n.date,p]);}));
  for(let i=0;i<missing.length;i+=400){const batch=writeBatch(db);missing.slice(i,i+400).forEach(([date,p])=>batch.set(doc(db,"service_shares",serviceShareId(date,p.uid)),serviceSharePayload(date,p)));await batch.commit();}
 }catch(error){console.warn("RH Città - não foi possível criar as parcelas individuais da taxa:",error);}
}
async function loadServiceHistory(){
 const target=document.getElementById("serviceHistory");if(!target)return;
 try{const snap=await getDocs(collection(db,"service_nights"));const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.date||"").localeCompare(a.date||""));backfillServiceShares(rows);
 target.innerHTML=rows.length?rows.map(n=>`<article class="service-history-card"><div class="service-history-top"><div><b>${dateLabel(n.date)}</b><small>Taxa ${money(serviceNightCollected(n))} • ${serviceNightPercent(n).toLocaleString("pt-BR")}% para ${n.participantCount||n.participants?.length||0} ${(n.participantCount||n.participants?.length||0)===1?"pessoa":"pessoas"} • ${serviceNightMethod(n)==="hours"?"por horas":"igual"}${n.history?.length?` • corrigida ${n.history.length}x`:""}</small></div><strong>${money(n.totalAmount)}</strong></div><div class="service-shares">${(n.participants||[]).map(p=>`<div><span>${escapeHtml(p.name)}${serviceNightMethod(n)==="hours"&&p.minutes?` <small>${formatShareHours(p.minutes)}</small>`:""}</span><b>${money(p.amount)}</b></div>`).join("")}</div>${n.history?.length?`<details class="service-history-old"><summary>Versões anteriores</summary>${n.history.slice().reverse().map(h=>`<p class="muted">Até ${escapeHtml(new Date(h.changedAt).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"}))}: taxa ${money(serviceNightCollected(h))}, ${serviceNightPercent(h).toLocaleString("pt-BR")}% ${serviceNightMethod(h)==="hours"?"por horas":"igual"} = ${money(h.totalAmount)} para ${h.participantCount||0} pessoas (${escapeHtml((h.participants||[]).map(p=>p.name).join(", "))})</p>`).join("")}</details>`:""}</article>`).join(""):'<p class="muted">Nenhum fechamento registrado ainda.</p>';
 }catch(error){console.error(error);target.innerHTML='<p class="form-error">Não foi possível carregar o histórico.</p>';}
}
let holidayYear=Number(todayKey().slice(0,4));
async function renderHolidayBox(){
 const list=document.getElementById("holidayList"),label=document.getElementById("holidayYear");if(!list)return;
 if(label)label.textContent=String(holidayYear);
 const settings=await loadHolidaySettings();
 list.innerHTML=holidaysForYear(holidayYear,settings).map(h=>`<li class="holiday-item ${h.removed?"is-removed":""}"><span><b>${dateLabel(h.date)}</b> ${escapeHtml(h.name)}${h.custom?' <small class="muted">(adicionado)</small>':""}${h.removed?' <small class="muted">(não conta)</small>':""}</span><button class="text-button" type="button" data-holiday-toggle="${escapeHtml(h.date)}">${h.removed?"Voltar a contar":"Tirar"}</button></li>`).join("")||'<li class="muted">Nenhum feriado.</li>';
}
async function saveHolidaySettings(next,message){
 const msg=document.getElementById("holidayMessage");
 try{await setDoc(doc(db,"app_settings","holidays"),{...normalizeHolidaySettings(next),updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid});await loadHolidaySettings(true);await renderHolidayBox();if(msg){msg.textContent=message;msg.className="form-error is-success";}}
 catch(error){console.error(error);if(msg){msg.textContent="Não foi possível salvar os feriados. Verifique a conexão.";msg.className="form-error";}}
}
function bindHolidayBox(){
 const box=document.getElementById("holidayBox");if(!box||box.dataset.bound)return;box.dataset.bound="1";
 box.querySelectorAll("[data-holiday-year]").forEach(b=>b.addEventListener("click",()=>{holidayYear+=Number(b.dataset.holidayYear);renderHolidayBox();}));
 document.getElementById("holidayList").addEventListener("click",async event=>{
  const btn=event.target.closest("[data-holiday-toggle]");if(!btn)return;btn.disabled=true;
  const date=btn.dataset.holidayToggle,current=await loadHolidaySettings(),custom=current.added.some(h=>h.date===date);
  const next=custom?{added:current.added.filter(h=>h.date!==date),removed:current.removed}
   :current.removed.includes(date)?{added:current.added,removed:current.removed.filter(d=>d!==date)}
   :{added:current.added,removed:current.removed.concat([date])};
  await saveHolidaySettings(next,"Feriados atualizados.");
 });
 document.getElementById("holidayAddForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const date=document.getElementById("holidayDate").value,name=document.getElementById("holidayName").value.trim()||"Feriado";
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
  const current=await loadHolidaySettings();
  await saveHolidaySettings({added:current.added.filter(h=>h.date!==date).concat([{date,name}]),removed:current.removed.filter(d=>d!==date)},"Feriado adicionado: "+dateLabel(date)+".");
  holidayYear=Number(date.slice(0,4));await renderHolidayBox();event.target.reset();
 });
 renderHolidayBox();
}
async function loadPayrollRates(){
 const target=document.getElementById("payrollRates"),select=document.getElementById("hoursWorker");if(!target&&!select)return;
 try{
  const snap=await getDocs(collection(db,"employees"));
  serviceTeam=snap.docs.map(d=>({uid:d.id,...d.data()})).filter(p=>p.status==="active").sort((a,b)=>(a.fullName||"").localeCompare(b.fullName||""));
  if(target){target.innerHTML=serviceTeam.length?serviceTeam.map(p=>{const history=Array.isArray(p.hourlyRateHistory)?p.hourlyRateHistory:[],latest=[...history].sort((a,b)=>b.effectiveFrom.localeCompare(a.effectiveFrom))[0];return `<div class="payroll-rate-row"><b>${escapeHtml(p.fullName||"Freelancer")}</b><label>Valor por hora (R$)<input class="payroll-rate-input" type="number" min="0" step="0.01" data-uid="${escapeHtml(p.uid)}" value="${Number(p.hourlyRate)||""}" placeholder="Definir valor"></label><label>Domingo/feriado (R$)<input class="payroll-special-input" type="number" min="0" step="0.01" data-uid="${escapeHtml(p.uid)}" value="${Number(latest?latest.specialRate:p.specialHourlyRate)||""}" placeholder="Igual ao normal"></label><label>Válido a partir de<input class="payroll-rate-date" type="date" data-uid="${escapeHtml(p.uid)}" value="${escapeHtml(latest?.effectiveFrom||p.hourlyRateEffectiveFrom||"")}" required></label><button class="btn btn-dark save-rate-btn" type="button" data-uid="${escapeHtml(p.uid)}">Salvar</button><small class="muted">Histórico: ${history.length?history.sort((a,b)=>a.effectiveFrom.localeCompare(b.effectiveFrom)).map(x=>`${dateLabel(x.effectiveFrom)} ${money(x.hourlyRate)}${Number(x.specialRate)>0?" (dom/fer "+money(x.specialRate)+")":""}`).join(" • "):"sem datas anteriores registradas"}</small></div>`;}).join(""):'<p class="muted">Nenhum freelancer ativo cadastrado.</p>';target.querySelectorAll(".save-rate-btn").forEach(btn=>btn.addEventListener("click",()=>saveHourlyRate(btn.dataset.uid,btn)));}
  if(select)select.innerHTML='<option value="">Selecione</option>'+serviceTeam.map(p=>`<option value="${escapeHtml(p.uid)}">${escapeHtml(p.fullName||"Freelancer")}</option>`).join("");
 }catch(error){console.error(error);if(target)target.innerHTML='<p class="form-error">Não foi possível carregar os valores por hora.</p>';}
}
async function saveHourlyRate(uid,button){
 const input=[...document.querySelectorAll(".payroll-rate-input")].find(el=>el.dataset.uid===uid),dateInput=[...document.querySelectorAll(".payroll-rate-date")].find(el=>el.dataset.uid===uid),rate=Number(input?.value),effectiveFrom=dateInput?.value,specialInput=[...document.querySelectorAll(".payroll-special-input")].find(el=>el.dataset.uid===uid),specialText=String(specialInput?.value||"").trim(),special=specialText?Number(specialText):0;
 if(!input||!Number.isFinite(rate)||rate<=0){alert("Informe um valor por hora maior que zero.");return;}
 if(!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom||"")){alert("Informe a data em que este valor-hora começa a valer.");return;}
 if(specialText&&(!Number.isFinite(special)||special<=0)){alert("O valor de domingo/feriado precisa ser maior que zero (ou deixe em branco para usar o normal).");return;}
 button.disabled=true;button.textContent="Salvando...";
 try{const person=serviceTeam.find(p=>p.uid===uid),history=Array.isArray(person?.hourlyRateHistory)?[...person.hourlyRateHistory]:[];if(person?.hourlyRateEffectiveFrom&&Number(person.hourlyRate)>0&&!history.some(item=>item.effectiveFrom===person.hourlyRateEffectiveFrom))history.push({effectiveFrom:person.hourlyRateEffectiveFrom,hourlyRate:Number(person.hourlyRate),...(Number(person.specialHourlyRate)>0?{specialRate:Number(person.specialHourlyRate)}:{})});const specialRate=special>0?Number(special.toFixed(2)):null,entry={effectiveFrom,hourlyRate:Number(rate.toFixed(2)),...(specialRate?{specialRate}:{})};const next=history.filter(item=>item.effectiveFrom!==effectiveFrom).concat([entry]).sort((a,b)=>a.effectiveFrom.localeCompare(b.effectiveFrom));await updateDoc(doc(db,"employees",uid),{hourlyRate:entry.hourlyRate,specialHourlyRate:specialRate||deleteField(),hourlyRateEffectiveFrom:effectiveFrom,hourlyRateHistory:next,updatedAt:serverTimestamp()});if(person){person.hourlyRate=entry.hourlyRate;if(specialRate)person.specialHourlyRate=specialRate;else delete person.specialHourlyRate;person.hourlyRateEffectiveFrom=effectiveFrom;person.hourlyRateHistory=next;}await loadPayrollRates();button.textContent="Salvo";}
 catch(error){console.error(error);alert("Não foi possível salvar o valor. Confira as regras do Firestore.");button.textContent="Tentar novamente";}
 finally{button.disabled=false;}
}
function clockDateParts(value){
 const date=value?.toDate?value.toDate():value instanceof Date?value:new Date(value);
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;
}
function bindTimeClockPage(){
 document.getElementById("reloadTimeClock").addEventListener("click",loadTimeClockAdmin);
 document.getElementById("clockDayFilter").value=workDayKeyAt();
 document.getElementById("clockDayFilter").addEventListener("change",loadTimeClockAdmin);
 document.getElementById("enableClockNotifications").addEventListener("click",enableClockBrowserNotifications);
 document.getElementById("clockAdminNotice").addEventListener("click",event=>{if(event.target.closest("[data-dismiss-clock-notice]"))event.currentTarget.hidden=true;});
 document.getElementById("forgotEntryDate").value=workDayKeyAt();syncForgotExitDate(true);
 document.getElementById("addForgottenShift").addEventListener("click",showForgottenShiftForm);
 document.getElementById("forgotEntryDate").addEventListener("change",()=>{syncForgotExitDate();suggestForgotNextDay();});
 document.getElementById("forgotExitDate").addEventListener("change",updateForgotExitShortcuts);
 document.getElementById("forgotEntryTime").addEventListener("change",suggestForgotNextDay);
 document.getElementById("forgotExitTime").addEventListener("change",suggestForgotNextDay);
 document.getElementById("forgotExitSameDay").addEventListener("click",()=>setForgotExitDay(false));
 document.getElementById("forgotExitNextDay").addEventListener("click",()=>setForgotExitDay(true));
 document.getElementById("manualClockEntryForm").addEventListener("submit",saveForgottenClockEntry);
 document.getElementById("cancelForgottenEntry").addEventListener("click",()=>document.getElementById("manualClockEntryForm").hidden=true);
 document.getElementById("adjustClockEntryForm").addEventListener("submit",saveAdjustedClockEntry);
 document.getElementById("cancelAdjustedClock").addEventListener("click",()=>document.getElementById("adjustClockEntryForm").hidden=true);
 document.getElementById("adjustClockExitForm").addEventListener("submit",saveAdjustedClockExit);
 document.getElementById("cancelAdjustedClockExit").addEventListener("click",()=>document.getElementById("adjustClockExitForm").hidden=true);
 document.getElementById("generateClockReport").addEventListener("click",loadClockReport);
 loadClockEntryEmployees();loadTimeClockAdmin();
}
function bindPaymentsPage(){
 bindPayScreen();bindServiceForm();bindPayHistory();
 document.getElementById("reloadServiceHistory").addEventListener("click",loadServiceHistory);
 loadServiceHistory();loadPayrollRates();bindHolidayBox();
}
function bindServiceForm(){
 document.getElementById("serviceDate").value=workDayKeyAt();
 document.getElementById("serviceDate").addEventListener("change",()=>{document.getElementById("serviceAmount").value="";document.getElementById("servicePercent").value="";serviceAddedRecipients=[];serviceMethodTouched=false;loadServiceTeamForDate();});
 document.getElementById("serviceMethodChips").addEventListener("click",event=>{const b=event.target.closest("[data-service-method]");if(!b||serviceNightLocked)return;serviceMethod=b.dataset.serviceMethod==="hours"?"hours":"equal";serviceMethodTouched=true;renderServiceRecipients();});
 document.getElementById("servicePercent").addEventListener("input",updateServicePreview);
 document.getElementById("servicePercentChips").addEventListener("click",event=>{const b=event.target.closest("[data-service-percent]");if(!b||serviceNightLocked)return;document.getElementById("servicePercent").value=b.dataset.servicePercent;updateServicePreview();});
 document.getElementById("serviceTeamButtons").addEventListener("click",event=>{const b=event.target.closest("[data-service-recipient]");if(b)toggleServiceRecipient(b.dataset.serviceRecipient);});
 document.getElementById("serviceAddPerson").addEventListener("change",event=>{addServiceRecipient(event.target.value);event.target.value="";});
 document.getElementById("serviceForm").addEventListener("submit",saveServiceNight);
 document.getElementById("serviceOpenWarning").addEventListener("click",event=>{const b=event.target.closest("[data-fix-open-exit]");if(b)openExitFix(b.dataset.fixOpenExit,b.dataset.fixDate);});
 document.getElementById("serviceAmount").addEventListener("input",updateServicePreview);
 loadServiceTeamForDate();
}

function feedbackTemplate(){return `<div class="welcome-row"><div><div class="eyebrow">ESCUTA DA EQUIPE</div><h1>Sugestões e reclamações</h1><p class="muted">Mensagens enviadas pelos colaboradores, visíveis somente à administração.</p></div><button class="btn btn-outline" id="refreshFeedback" type="button">Atualizar</button></div><div class="panel"><div id="feedbackList"><p class="muted">Carregando manifestações...</p></div></div>`;}
async function loadFeedback(){
 const target=document.getElementById("feedbackList");if(!target)return;
 try{
  const snap=await getDocs(collection(db,"employee_feedback"));
  // Remove identificadores de manifestações antigas para que o canal passe a ser anônimo também no histórico.
  // Feito em segundo plano: uma falha aqui não pode esconder a lista de mensagens.
  const legacy=snap.docs.filter(d=>["employeeId","uid","employeeName"].some(key=>Object.prototype.hasOwnProperty.call(d.data(),key)));
  legacy.forEach(d=>updateDoc(d.ref,{employeeId:deleteField(),uid:deleteField(),employeeName:deleteField()}).catch(e=>console.error(e)));
  const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0));
  target.innerHTML=rows.length?rows.map(x=>`<article class="service-history-card"><div class="service-history-top"><div><b>${escapeHtml(x.type==="complaint"?"Reclamação":x.type==="praise"?"Elogio":"Sugestão")}</b><small>${x.createdAt?.toDate?x.createdAt.toDate().toLocaleString("pt-BR"):"Data não disponível"}</small></div><span class="candidate-stage ${x.status==="resolved"?"stage-green":"stage-amber"}">${x.status==="resolved"?"Concluída":"Pendente"}</span></div><p><b>${escapeHtml(x.subject||"Sem assunto")}</b></p><p>${escapeHtml(x.message||"")}</p><div class="candidate-card-bottom"><label>Status<select data-feedback-status="${escapeHtml(x.id)}"><option value="open" ${x.status!=="resolved"?"selected":""}>Pendente</option><option value="resolved" ${x.status==="resolved"?"selected":""}>Concluída</option></select></label></div></article>`).join(""):'<p class="muted">Nenhuma manifestação recebida.</p>';
  target.querySelectorAll("[data-feedback-status]").forEach(el=>el.addEventListener("change",async()=>{try{await updateDoc(doc(db,"employee_feedback",el.dataset.feedbackStatus),{status:el.value,reviewedAt:serverTimestamp(),reviewedBy:auth.currentUser.uid});await loadFeedback();}catch(e){alert("Não foi possível atualizar o status.");console.error(e);}}));
 }catch(e){console.error(e);target.innerHTML='<p class="form-error">Não foi possível carregar as manifestações.</p>';}
}
function bindFeedback(){document.getElementById("refreshFeedback").addEventListener("click",loadFeedback);loadFeedback();}
function pageTemplate(view){
 const pages={
  goals:["ACOMPANHAMENTO COLETIVO","Metas coletivas","Painel geral para toda a equipe acompanhar o objetivo do Città.",""],
  availability:["ESCALA DA EQUIPE","Escala","Organize os turnos dos freelancers aprovados e consulte as indisponibilidades informadas pela equipe.",""],
  recruitment:["NOVOS CONTATOS","Banco de talentos","Organize pessoas em avaliação, contatos e etapas para futuras contratações.","Este banco será independente da equipe de freelancers já aprovada."],
  feedback:["ESCUTA DA EQUIPE","Sugestões e reclamações","Canal reservado para ideias, elogios, reclamações e problemas operacionais.",""],
 };
 const p=pages[view]||pages.goals;
 if(view==="availability")return activeAgendaTemplate();
 if(view==="recruitment")return recruitmentTemplate();
 if(view==="feedback")return feedbackTemplate();
 if(view==="timeclock"||view==="payments")return payrollTemplate(view);
 return `<div class="welcome-row"><div><div class="eyebrow">${p[0]}</div><h1>${p[1]}</h1><p class="muted">${p[2]}</p></div><span class="demo-tag">PRÓXIMA ETAPA</span></div><div class="panel"><div class="empty-state"><span class="empty-symbol">◇</span><b>${p[1]}</b><p>${p[3]}</p></div></div>`;
}
function employeesTemplate(){
 return "<div class='welcome-row'><div><div class='eyebrow'>EQUIPE DO CITTÀ</div><h1>Equipe</h1><p class='muted'>Cadastre freelancers ou aprove quem se cadastrou pelo app. Cadastros novos também aparecem em Hoje.</p></div><span class='demo-tag'>CADASTRO E APROVAÇÃO</span></div><div class='panel'><div class='panel-heading'><div><div class='eyebrow'>CADASTRO INTERNO</div><h2>Novo freelancer</h2></div></div><form id='manualEmployeeForm' class='goal-form'><div class='goal-fields'><label>Nome completo<input id='manualEmployeeName' maxlength='100' required></label><label>Celular / WhatsApp<input id='manualEmployeePhone' type='tel' maxlength='25' placeholder='Opcional'></label><label>E-mail Google (opcional)<input id='manualEmployeeEmail' type='email' maxlength='120'></label><label>Data de admissão<input id='manualEmployeeAdmission' type='date' required></label><label>Aniversário (DD/MM)<input id='manualEmployeeBirthday' maxlength='5' placeholder='DD/MM' pattern='^(0[1-9]|[12][0-9]|3[01])/(0[1-9]|1[0-2])
 return String(year).padStart(4,"0")+"-"+String(month).padStart(2,"0")+"-"+String(day).padStart(2,"0");
}
function renderShiftCalendar(){
 const target=document.getElementById("myCalendar");if(!target)return;
 const {shifts,today}=shiftCalendarState,todayMonth=today.slice(0,7);
 const cal=buildShiftCalendar(shifts,shiftCalendarState.month,today);
 const labels={pending:"aguardando resposta",confirmed:"confirmado",declined:"não vai",past:"já passou"};
 const first=cal.monthKey+"-01",parts=cal.monthKey.split("-").map(Number),offset=new Date(parts[0],parts[1]-1,1,12).getDay(),days=new Date(parts[0],parts[1],0,12).getDate();
 const shiftByDate=new Map(shifts.filter(s=>s.status!=="cancelled").map(s=>[s.date,s]));
 const cells=[];
 for(let n=0;n<offset;n++)cells.push('<span class="cal-day is-empty"></span>');
 for(let day=1;day<=days;day++){
  const date=availabilityDateKey(parts[0],parts[1],day),shift=shiftByDate.get(date),status=shift?shiftResponseView(shift.responseStatus,shift.autoConfirmed===true):null;
  const off=availabilityCalendarDates.has(date),selected=date===availabilitySelectedDate,past=date<today;
  const classes='cal-day'+(status?' has-shift is-'+(shift.responseStatus==="declined"?"declined":shift.responseStatus==="confirmed"||shift.autoConfirmed?"confirmed":"pending"):'')+(off?' is-unavailable':'')+(selected?' is-selected':'')+(date===today?' is-today':'')+(past?' is-past':'');
  cells.push('<button type="button" class="'+classes+'" data-cal-date="'+date+'" aria-pressed="'+(selected?'true':'false')+'" aria-label="'+day+(status?', escala '+(labels[shift.responseStatus]||'confirmada'):'')+(off?', indisponibilidade avisada':'')+'">'+day+(off?'<i class="cal-off-dot" aria-hidden="true"></i>':'')+'</button>');
 }
 const monthLabel=new Date(parts[0],parts[1]-1,1,12).toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
 const pending=shifts.filter(s=>s.date>=today&&s.date.startsWith(cal.monthKey)&&s.status!=="cancelled"&&(!s.responseStatus||s.responseStatus==="pending")).length;
 target.innerHTML='<div class="emp-cal"><div class="emp-cal-head"><button type="button" class="cal-nav" data-cal-move="-1" '+(cal.monthKey<=todayMonth?'disabled':'')+' aria-label="Mês anterior">‹</button><b>'+monthLabel+'</b><button type="button" class="cal-nav" data-cal-move="1" '+(cal.monthKey>=addMonths(todayMonth,5)?'disabled':'')+' aria-label="Próximo mês">›</button></div><div class="emp-cal-grid">'+WEEKDAY_SHORT.map(w=>'<span class="cal-wd">'+w.slice(0,1)+'</span>').join("")+cells.join("")+'</div><div class="emp-cal-legend"><span class="is-confirmed">Escala confirmada</span><span class="is-pending">Aguardando resposta</span><span class="is-declined">Não vou</span><span class="is-unavailable">Não posso trabalhar</span></div><p class="emp-cal-count">Toque em qualquer dia futuro para avisar indisponibilidade.'+(pending?' '+pending+' convocação(ões) aguardando resposta.':'')+'</p></div>';
 const dateInput=document.getElementById("unavailableDate"),submit=document.getElementById("unavailableSubmit");
 if(dateInput)dateInput.value=availabilitySelectedDate;
 if(submit){submit.disabled=!availabilitySelectedDate;submit.textContent=availabilitySelectedDate?"Avisar RH":"Selecione uma data no calendário";}
}
function bindShiftCalendar(){
 const target=document.getElementById("myCalendar");if(!target||target.dataset.bound)return;target.dataset.bound="1";
 target.addEventListener("click",event=>{
  const move=event.target.closest("[data-cal-move]");
  if(move){shiftCalendarState.month=addMonths(shiftCalendarState.month,Number(move.dataset.calMove));renderShiftCalendar();return;}
  const day=event.target.closest("[data-cal-date]");
  if(day){
   const date=day.dataset.calDate;
   if(date>=todayKey()){availabilitySelectedDate=date;renderShiftCalendar();const error=document.getElementById("unavailableError");if(error)error.textContent="";}
   const row=document.querySelector('#myShifts [data-shift-date="'+CSS.escape(date)+'"]');
   if(row){row.scrollIntoView({behavior:"smooth",block:"center"});row.classList.add("is-flash");setTimeout(()=>row.classList.remove("is-flash"),1200);}
  }
 });
}
let availabilitySelectedDate="";
let availabilityCalendarDates=new Set();
async function loadEmployeeAgenda(user,employeeId=user.uid){
 const shiftsTarget=document.getElementById("myShifts"),unavailableTarget=document.getElementById("myUnavailable");if(!shiftsTarget||!unavailableTarget)return;
 const today=todayKey();
 let allShifts=[],requests=[];
 let shiftsError=null,availabilityError=null;
 try{
  const shifts=await getDocs(query(collection(db,"shifts"),where("uid","==",employeeId)));
  allShifts=shifts.docs.map(d=>({id:d.id,...d.data()}));
 }catch(error){shiftsError=error;console.error("RH Città - falha ao carregar escalas:",error);}
 try{
  const unavailable=await getDocs(query(collection(db,"availability"),where("uid","==",employeeId)));
  requests=unavailable.docs.map(d=>({id:d.id,...d.data()})).filter(u=>u.status!=="cancelled").sort((a,b)=>a.date.localeCompare(b.date));
 }catch(error){availabilityError=error;console.error("RH Città - falha ao carregar indisponibilidades:",error);}
 employeeShiftStatus.clear();allShifts.forEach(s=>employeeShiftStatus.set(s.id,{date:s.date,responseStatus:s.responseStatus}));
 const future=allShifts.filter(s=>(s.date||"")>=today&&s.status!=="cancelled").sort((a,b)=>a.date.localeCompare(b.date));
 shiftCalendarState.shifts=allShifts;shiftCalendarState.today=today;
 if(!shiftCalendarState.month)shiftCalendarState.month=today.slice(0,7);
 shiftsTarget.innerHTML=shiftsError?'<p class="form-error">Não foi possível carregar as escalas. Tente atualizar a Agenda.</p>':future.length?future.map(s=>{
  const view=shiftResponseView(s.responseStatus,s.autoConfirmed===true);
  const buttons=`<div class="shift-response-actions">${view.actions.map(a=>`<button type="button" class="btn ${a.primary?"btn-dark":"btn-outline"}" data-respond-shift="${escapeHtml(s.id)}" data-response="${a.response}">${a.label}</button>`).join("")}</div>`;
  return `<article class="agenda-row employee-shift-row${view.answered?" is-answered":""}" data-shift-date="${escapeHtml(s.date)}"><div><b>${clockShortDateLabel(new Date(s.date+"T12:00:00"))}</b><small>${escapeHtml(shiftTimeLabel(s))} ${s.role?"• "+escapeHtml(s.role):""}</small><span class="shift-response ${view.cls}">${view.label}</span></div>${view.answered?`<details class="shift-change"><summary>${view.changeLabel}</summary>${buttons}</details>`:buttons}</article>`;
 }).join(""):'<p class="muted">Nenhuma escala marcada.</p>';
 const badge=document.getElementById("employeeAgendaBadge");
 if(badge){const pending=future.filter(s=>!s.responseStatus||s.responseStatus==="pending").length;badge.hidden=!!shiftsError||!pending;badge.textContent=pending?String(pending):"";}
 renderShiftPrompt(shiftsError?[]:pendingShiftPrompt(future,today));
 availabilityCalendarDates=new Set(requests.map(u=>u.date));
 if(!availabilityCalendarMonth)availabilityCalendarMonth=today.slice(0,7);
 renderShiftCalendar();
 unavailableTarget.innerHTML=availabilityError?'<p class="form-error">Não foi possível carregar suas indisponibilidades. As escalas continuam disponíveis.</p>':requests.length?requests.map(u=>`<article class="agenda-row"><div><b>${clockShortDateLabel(new Date(u.date+"T12:00:00"))}</b><small>${escapeHtml(u.reason||"Folga avisada")}</small></div><button type="button" class="text-button agenda-action" data-remove-my-availability="${escapeHtml(u.id)}">Já posso trabalhar</button></article>`).join(""):'<p class="muted emp-list-empty">Nenhuma folga avisada.</p>';
}


const recruitmentStages=[
 {id:"new",label:"Novo contato",color:"blue"},
 {id:"review",label:"Em avaliação",color:"amber"},
 {id:"interview",label:"Entrevista agendada",color:"purple"},
 {id:"approved",label:"Aprovado",color:"green"},
 {id:"rejected",label:"Não selecionado",color:"gray"},
 {id:"hired",label:"Contratado",color:"green"}
];
let recruitmentCache=[];
function recruitmentTemplate(){
 return `<div class="welcome-row"><div><div class="eyebrow">BANCO DE TALENTOS</div><h1>Banco de talentos</h1><p class="muted">Organize contatos, avaliações e oportunidades para futuras contratações.</p></div><span class="demo-tag">CAPTAÇÃO</span></div>
 <div class="recruitment-toolbar"><input id="candidateSearch" type="search" placeholder="Pesquisar por nome, telefone ou função..." aria-label="Pesquisar candidatos"><select id="candidateStageFilter" aria-label="Filtrar por etapa"><option value="">Todas as etapas</option>${recruitmentStages.map(s=>`<option value="${s.id}">${s.label}</option>`).join("")}</select><button class="btn btn-outline" id="copyCandidateLinkBtn" type="button">Copiar link</button><button class="btn btn-outline" id="shareCandidateLinkBtn" type="button">Enviar pelo WhatsApp</button><button class="btn btn-dark" id="newCandidateBtn" type="button">+ Novo candidato</button></div>
 <div class="recruitment-summary" id="recruitmentSummary"></div>
 <div class="panel candidate-form-panel" id="candidateFormPanel" hidden><div class="panel-heading"><div><div class="eyebrow">NOVO REGISTRO</div><h2>Cadastrar candidato</h2></div><button class="text-button" id="closeCandidateForm" type="button">Fechar</button></div>
 <form id="candidateForm" class="goal-form"><div class="goal-fields"><label>Nome completo<input id="candidateName" maxlength="100" required></label><label>Celular / WhatsApp<input id="candidatePhone" type="tel" maxlength="25" required></label><label>Função pretendida<input id="candidateRole" maxlength="80" placeholder="Ex.: salão, cozinha, bar" required></label><label>E-mail Google (para acesso futuro)<input id="candidateEmail" type="email" maxlength="120"></label><label>Experiência profissional<input id="candidateExperience" maxlength="300" placeholder="Resumo da experiência"></label><label>Data do primeiro contato<input id="candidateContactDate" type="date" required></label><label>Etapa inicial<select id="candidateStage"><option value="new">Novo contato</option><option value="review">Em avaliação</option><option value="interview">Entrevista agendada</option></select></label></div><label class="candidate-notes-label">Observações<textarea id="candidateNotes" rows="3" maxlength="1000" placeholder="Anotações e histórico do contato"></textarea></label><p class="form-error" id="candidateError" role="alert"></p><button class="btn btn-dark" id="saveCandidateBtn" type="submit">Salvar candidato</button></form></div>
 <div class="candidate-grid" id="candidateGrid"><div class="panel"><p class="muted">Carregando banco de talentos...</p></div></div>`;
}
function renderRecruitmentCards(){
 const term=(document.getElementById("candidateSearch")?.value||"").trim().toLocaleLowerCase("pt-BR");
 const stage=document.getElementById("candidateStageFilter")?.value||"";
 const filtered=recruitmentCache.filter(c=>(!stage||c.stage===stage)&&[c.name,c.phone,...(Array.isArray(c.roles)?c.roles:[c.role||""])].some(v=>(v||"").toLocaleLowerCase("pt-BR").includes(term)));
 const summary=document.getElementById("recruitmentSummary");
 if(summary)summary.innerHTML=recruitmentStages.map(s=>`<div class="recruitment-count"><strong>${recruitmentCache.filter(c=>c.stage===s.id).length}</strong><span>${s.label}</span></div>`).join("");
 const grid=document.getElementById("candidateGrid");if(!grid)return;
 grid.innerHTML=filtered.length?filtered.map(c=>{
  const s=recruitmentStages.find(x=>x.id===c.stage)||recruitmentStages[0];
  return `<article class="candidate-card"><div class="candidate-card-top"><span class="candidate-stage stage-${s.color}">${s.label}</span><small>${dateLabel(c.contactDate)}</small></div><div class="candidate-source">${c.source==="public_link"?"Cadastro pelo link público":"Cadastro interno"}</div><h2>${escapeHtml(c.name)}</h2><p class="candidate-role">${escapeHtml(Array.isArray(c.roles)&&c.roles.length?c.roles.join(" • "):c.role||"")}</p><div class="candidate-meta"><span>☎ ${escapeHtml(c.phone)}</span>${c.hasExperience?`<span>Já trabalhou em bar/restaurante: ${c.hasExperience==="sim"?"Sim":"Não"}</span>`:""}${c.ownTransport?`<span>Transporte próprio: ${c.ownTransport==="sim"?"Sim":"Não"}</span>`:""}${c.experience?`<span>Experiência: ${escapeHtml(c.experience)}</span>`:""}${c.availability?`<span>Disponibilidade: ${escapeHtml(c.availability)}</span>`:""}${c.referralName?`<span>Indicado por: ${escapeHtml(c.referralName)}</span>`:""}</div>${c.notes?`<p class="candidate-notes">${escapeHtml(c.notes)}</p>`:""}<div class="candidate-card-bottom"><label>Atualizar etapa<select class="candidate-stage-select" data-candidate-id="${escapeHtml(c.id)}">${recruitmentStages.map(x=>`<option value="${x.id}" ${x.id===c.stage?"selected":""}>${x.label}</option>`).join("")}</select></label>${c.email?`<small>${escapeHtml(c.email)}</small>`:""}${c.stage==="approved"?`<button class="btn btn-dark candidate-promote" data-candidate-id="${escapeHtml(c.id)}" type="button">Promover para equipe</button>`:""}<button class="text-button candidate-delete" data-candidate-id="${escapeHtml(c.id)}" type="button">Excluir</button></div></article>`;
 }).join(""):'<div class="panel candidate-empty"><b>Nenhum candidato encontrado</b><p class="muted">Ajuste os filtros ou cadastre um novo contato.</p></div>';
}
async function loadRecruitment(){
 const grid=document.getElementById("candidateGrid");if(!grid)return;
 grid.innerHTML='<div class="panel"><p class="muted">Carregando banco de talentos...</p></div>';
 try{
  const snap=await getDocs(collection(db,"recruitment_candidates"));
  recruitmentCache=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.contactDate||"").localeCompare(a.contactDate||""));
  renderRecruitmentCards();
 }catch(error){console.error("Erro ao carregar candidatos:",error);grid.innerHTML='<div class="panel"><p class="form-error">Não foi possível carregar os candidatos. Confira as regras do Firestore.</p></div>';}
}
async function saveCandidate(event){
 event.preventDefault();const form=event.currentTarget,button=document.getElementById("saveCandidateBtn"),error=document.getElementById("candidateError");
 const candidate={name:document.getElementById("candidateName").value.trim(),phone:document.getElementById("candidatePhone").value.trim(),email:document.getElementById("candidateEmail").value.trim().toLowerCase(),role:document.getElementById("candidateRole").value.trim(),experience:document.getElementById("candidateExperience").value.trim(),contactDate:document.getElementById("candidateContactDate").value,stage:document.getElementById("candidateStage").value,notes:document.getElementById("candidateNotes").value.trim(),source:"internal"};
 if(!candidate.name||!candidate.phone||!candidate.role||!candidate.contactDate){error.textContent="Preencha nome, telefone, função e data do contato.";return;}
 button.disabled=true;button.textContent="Salvando...";
 try{const ref=doc(collection(db,"recruitment_candidates"));await setDoc(ref,{...candidate,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:auth.currentUser.uid});form.reset();document.getElementById("candidateFormPanel").hidden=true;await loadRecruitment();}
 catch(err){console.error(err);error.textContent="Não foi possível salvar. Confira as regras do Firestore e tente novamente.";}
 finally{button.disabled=false;button.textContent="Salvar candidato";}
}
async function promoteCandidate(id,button){const candidate=recruitmentCache.find(c=>c.id===id);if(!candidate||candidate.stage!=="approved")return;let email=String(candidate.email||"").trim().toLowerCase();if(!email)email=String(prompt("Informe o e-mail Google verificado que será usado pelo freelancer para acessar o RH:")||"").trim().toLowerCase();if(!email.includes("@")||email.includes(" ")||email.lastIndexOf(".")<=email.indexOf("@")+1){alert("Informe um e-mail válido antes de promover.");return;}if(!confirm(`Criar cadastro ativo para ${candidate.name}? O candidato será mantido no histórico como contratado.`))return;button.disabled=true;try{const matches=await getDocs(query(collection(db,"employees"),where("email","==",email)));if(!matches.empty)throw new Error("Já existe um cadastro com este e-mail. Confira a equipe antes de continuar.");const ref=doc(collection(db,"employees"));const today=todayKey();await setDoc(ref,{uid:ref.id,fullName:candidate.name,phone:candidate.phone||"",email,status:"active",birthDate:"",birthday:"",admissionDate:today,goalsEligibleAt:Timestamp.fromDate(calculateGoalsEligibleAt(today)),goalsManualOverride:false,pixKey:"",roles:rolesFromCandidate(Array.isArray(candidate.roles)&&candidate.roles.length?candidate.roles:candidate.role),source:"recruitment",recruitmentCandidateId:id,linkedUid:null,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:auth.currentUser.uid});await updateDoc(doc(db,"recruitment_candidates",id),{stage:"hired",hiredEmployeeId:ref.id,hiredAt:serverTimestamp(),updatedAt:serverTimestamp()});await Promise.all([loadRecruitment()]);alert("Cadastro criado. O freelancer poderá entrar com a conta Google verificada correspondente ao e-mail informado.");}catch(error){console.error(error);alert(error.message||"Não foi possível promover o candidato.");}finally{button.disabled=false;}}
async function updateCandidateStage(id,stage){
 if(!recruitmentStages.some(s=>s.id===stage))return;
 try{await updateDoc(doc(db,"recruitment_candidates",id),{stage,updatedAt:serverTimestamp()});const item=recruitmentCache.find(c=>c.id===id);if(item)item.stage=stage;renderRecruitmentCards();}
 catch(error){console.error(error);alert("Não foi possível atualizar a etapa do candidato.");await loadRecruitment();}
}
async function deleteCandidate(id){
 const item=recruitmentCache.find(c=>c.id===id);if(!item||!confirm(`Excluir o cadastro de ${item.name}?`))return;
 try{await deleteDoc(doc(db,"recruitment_candidates",id));await loadRecruitment();}
 catch(error){console.error(error);alert("Não foi possível excluir o candidato.");}
}
function bindRecruitment(){
 document.getElementById("copyCandidateLinkBtn").addEventListener("click",async()=>{const url=new URL("cadastro/",window.location.href).href;try{await navigator.clipboard.writeText(url);const button=document.getElementById("copyCandidateLinkBtn");button.textContent="Link copiado!";setTimeout(()=>button.textContent="Copiar link público",2200);}catch(error){prompt("Copie o link de cadastro:",url);}});
 document.getElementById("shareCandidateLinkBtn").addEventListener("click",()=>{const url=new URL("cadastro/",window.location.href).href;const message=`Olá! O Città Boteco de Vinhos está recebendo cadastros para o nosso Banco de Talentos. Se tiver interesse em fazer parte da equipe, preencha seus dados neste link: ${url}`;window.open(`https://wa.me/?text=${encodeURIComponent(message)}`,"_blank","noopener");});
 document.getElementById("newCandidateBtn").addEventListener("click",()=>{document.getElementById("candidateFormPanel").hidden=false;document.getElementById("candidateName").focus();});
 document.getElementById("closeCandidateForm").addEventListener("click",()=>document.getElementById("candidateFormPanel").hidden=true);
 document.getElementById("candidateForm").addEventListener("submit",saveCandidate);
 document.getElementById("candidateSearch").addEventListener("input",renderRecruitmentCards);
 document.getElementById("candidateStageFilter").addEventListener("change",renderRecruitmentCards);
 document.getElementById("candidateGrid").addEventListener("change",event=>{if(event.target.matches(".candidate-stage-select"))updateCandidateStage(event.target.dataset.candidateId,event.target.value);});
 document.getElementById("candidateGrid").addEventListener("click",event=>{const promote=event.target.closest(".candidate-promote");if(promote)promoteCandidate(promote.dataset.candidateId,promote);const btn=event.target.closest(".candidate-delete");if(btn)deleteCandidate(btn.dataset.candidateId);});
 loadRecruitment();
}


let serviceTeam=[];
function timeClockAdminTemplate(){
 return '<div class="panel"><div class="panel-heading"><div><div class="eyebrow">PONTO DO DIA</div><h2>Ponto do dia</h2></div><button class="btn btn-outline" id="reloadTimeClock" type="button">Atualizar</button></div><label class="clock-day-filter">Dia<input id="clockDayFilter" type="date"></label><p class="muted" id="clockDayStats">Carregando marcações...</p><div id="clockAdminNotice" class="clock-admin-notice" role="status" aria-live="assertive" hidden></div><div id="timeClockAdminList"><p class="muted">Carregando marcações...</p></div></div>';
}
function clockEntryDayKey(value){
 const date=value&&typeof value.toDate==="function"?value.toDate():value instanceof Date?value:null;
 if(!date)return "";
 const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
 const values=Object.fromEntries(parts.map(part=>[part.type,part.value]));
 return values.year+"-"+values.month+"-"+values.day;
}
function clockDayPaymentId(day,employeeId){return day+"_"+employeeId;}
function renderTimeClockAdmin(){
 const target=document.getElementById("timeClockAdminList"),dateInput=document.getElementById("clockDayFilter");
 if(!target)return;
 const day=dateInput?.value||workDayKeyAt(),byEmployee=new Map();
 timeClockAdminRows.filter(entry=>clockEntryDayKey(entry.entryAt)===day).forEach(entry=>{
  const employeeId=entry.employeeId||entry.uid||entry.id;
  if(!byEmployee.has(employeeId))byEmployee.set(employeeId,{employeeId,name:entry.employeeName||"Freelancer",entries:[]});
  byEmployee.get(employeeId).entries.push(entry);
 });
 const groups=[...byEmployee.values()].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"));
 const entryCount=groups.reduce((sum,group)=>sum+group.entries.length,0),openCount=groups.reduce((sum,group)=>sum+group.entries.filter(entry=>!entry.exitAt).length,0);
 const stats=document.getElementById("clockDayStats");
 if(stats)stats.textContent=groups.length+" colaborador(es) no dia • "+entryCount+" marcação(ões) • "+openCount+" em andamento";
 target.innerHTML=groups.length?groups.map(group=>{
  group.entries.sort((a,b)=>(a.entryAt?.toMillis?.()||0)-(b.entryAt?.toMillis?.()||0));
  const completedMinutes=group.entries.reduce((sum,entry)=>sum+(entry.exitAt?clockDurationMinutes(entry.entryAt,entry.exitAt)||0:0),0),openEntries=group.entries.filter(entry=>!entry.exitAt).length;
  const totalHours='<small class="clock-day-total">Horas encerradas: '+clockFormatMinutes(completedMinutes)+(openEntries?' • '+openEntries+' registro(s) em andamento, ainda não somado(s)':'')+'</small>';
  const entryDetails=group.entries.map(entry=>{
   const note=entry.entryAdjustmentReason||entry.adjustmentReason||"";
   const label=entry.entryAdjusted?"Entrada ajustada pelo RH":entry.manuallyAdded?(entry.exitManuallyAdded?"Turno registrado pelo RH":"Entrada registrada pelo RH"):"";
   const adjust='<button class="btn btn-outline" type="button" data-adjust-clock="'+escapeHtml(entry.id)+'">Ajustar entrada</button>';
   const exitLabel=entry.exitAdjusted?"Saída ajustada pelo RH":"";
   const exitNote=entry.exitAdjustmentReason||"";
   const adjustExit='<button class="btn btn-outline" type="button" data-adjust-exit="'+escapeHtml(entry.id)+'">'+(entry.exitAt?"Corrigir saída":"Registrar saída esquecida")+'</button>';
   const removeEntry='<button class="btn btn-outline btn-danger-outline" type="button" data-delete-clock="'+escapeHtml(entry.id)+'">Excluir marcação</button>';
   const exitDisplay=entry.exitAt?(clockEntryDayKey(entry.exitAt)!==clockEntryDayKey(entry.entryAt)?clockDateLabel(entry.exitAt)+' '+clockTimeLabel(entry.exitAt):clockTimeLabel(entry.exitAt)):"em aberto";
   return '<div class="clock-entry-detail"><small>Entrada '+clockTimeLabel(entry.entryAt)+' • Saída '+exitDisplay+(label?' • '+label:'')+(exitLabel?' • '+exitLabel:'')+(note?' • Motivo: '+escapeHtml(note):'')+(exitNote?' • Motivo da saída: '+escapeHtml(exitNote):'')+'</small>'+adjust+adjustExit+removeEntry+'</div>';
  }).join("");
  return '<article class="clock-day-row"><div class="clock-day-person"><b>'+escapeHtml(group.name)+'</b>'+totalHours+entryDetails+'</div></article>';
 }).join(""):'<p class="muted">Nenhuma marcação neste dia.</p>';
 const showForgottenForm=(formId,focusId)=>{showClockForm(formId);const form=document.getElementById(formId);requestAnimationFrame(()=>{form.scrollIntoView({behavior:"smooth",block:"center"});document.getElementById(focusId).focus();});};
 target.querySelectorAll("[data-adjust-clock]").forEach(button=>button.addEventListener("click",()=>{
  const entry=timeClockAdminRows.find(item=>item.id===button.dataset.adjustClock);if(!entry)return;
  document.getElementById("adjustClockEntryId").value=entry.id;
  document.getElementById("adjustClockDate").value=clockEntryDayKey(entry.entryAt);
  document.getElementById("adjustClockTime").value=clockTimeLabel(entry.entryAt);
  document.getElementById("adjustClockReason").value="";
  showForgottenForm("adjustClockEntryForm","adjustClockTime");
 }));
 target.querySelectorAll("[data-delete-clock]").forEach(button=>button.addEventListener("click",()=>deleteClockEntry(button.dataset.deleteClock,button)));
 target.querySelectorAll("[data-adjust-exit]").forEach(button=>button.addEventListener("click",()=>{
  const entry=timeClockAdminRows.find(item=>item.id===button.dataset.adjustExit);if(!entry)return;
  document.getElementById("adjustClockExitId").value=entry.id;
  document.getElementById("adjustClockExitDate").value=entry.exitAt?clockEntryDayKey(entry.exitAt):clockEntryDayKey(entry.entryAt);
  document.getElementById("adjustClockExitTime").value=entry.exitAt?clockTimeLabel(entry.exitAt):"";
  document.getElementById("adjustClockExitReason").value=entry.exitAt?"":"Esqueceu de marcar a saída";
  document.getElementById("adjustClockExitHeading").textContent=entry.exitAt?"Corrigir saída":"Registrar saída esquecida";
  showForgottenForm("adjustClockExitForm","adjustClockExitTime");
 }));
 if(pendingExitFixId){const btn=target.querySelector('[data-adjust-exit="'+CSS.escape(pendingExitFixId)+'"]');if(btn){pendingExitFixId=null;btn.click();}}
}
// Mostra um formulário de correção por vez, logo acima da lista do dia.
function showClockForm(formId){
 ["manualClockEntryForm","adjustClockEntryForm","adjustClockExitForm"].forEach(id=>{const form=document.getElementById(id);if(form)form.hidden=id!==formId;});
}
function showForgottenShiftForm(){
 const employee=document.getElementById("forgotEntryEmployee"),date=document.getElementById("clockDayFilter")?.value||workDayKeyAt();
 document.getElementById("forgotEntryDate").value=date;syncForgotExitDate(true);
 document.getElementById("manualClockEntryError").textContent="";
 showClockForm("manualClockEntryForm");
 const form=document.getElementById("manualClockEntryForm");
 requestAnimationFrame(()=>{form.scrollIntoView({behavior:"smooth",block:"center"});employee?.focus();});
}
// Data da saída acompanha a data do turno: mesmo dia ou dia seguinte.
let forgotShiftDateSeen="";
function syncForgotExitDate(reset=false){
 const date=document.getElementById("forgotEntryDate")?.value||"",exitInput=document.getElementById("forgotExitDate");if(!exitInput)return;
 const wasNextDay=!reset&&forgotShiftDateSeen&&exitInput.value===addDaysToDateKey(forgotShiftDateSeen,1);
 exitInput.min=date;exitInput.max=date?addDaysToDateKey(date,1):"";
 exitInput.value=date?(wasNextDay?addDaysToDateKey(date,1):date):"";
 forgotShiftDateSeen=date;updateForgotExitShortcuts();
}
function setForgotExitDay(nextDay){
 const date=document.getElementById("forgotEntryDate")?.value,error=document.getElementById("manualClockEntryError");
 if(!date){error.textContent="Informe primeiro a data do turno.";return;}
 document.getElementById("forgotExitDate").value=nextDay?addDaysToDateKey(date,1):date;
 error.textContent="";updateForgotExitShortcuts();
}
function updateForgotExitShortcuts(){
 const date=document.getElementById("forgotEntryDate")?.value,end=document.getElementById("forgotExitDate")?.value;
 const same=document.getElementById("forgotExitSameDay"),next=document.getElementById("forgotExitNextDay");if(!same||!next)return;
 const isSame=!!date&&end===date,isNext=!!date&&end===addDaysToDateKey(date,1);
 same.setAttribute("aria-pressed",String(isSame));same.classList.toggle("btn-dark",isSame);same.classList.toggle("btn-outline",!isSame);
 next.setAttribute("aria-pressed",String(isNext));next.classList.toggle("btn-dark",isNext);next.classList.toggle("btn-outline",!isNext);
}
// Saída antes da entrada no mesmo dia normalmente é turno que passou da meia-noite.
function suggestForgotNextDay(){
 const date=document.getElementById("forgotEntryDate")?.value,exitDate=document.getElementById("forgotExitDate"),start=document.getElementById("forgotEntryTime")?.value,end=document.getElementById("forgotExitTime")?.value;
 if(date&&exitDate&&start&&end&&exitDate.value===date&&end<=start){exitDate.value=addDaysToDateKey(date,1);updateForgotExitShortcuts();}
}
function showNewClockEntryNotice(entry){
 if(entry.source!=="employee")return;
 const notice=document.getElementById("clockAdminNotice");if(!notice)return;
 const name=entry.employeeName||"Colaborador",time=clockTimeLabel(entry.entryAt);
 notice.innerHTML='<div><b>Nova entrada registrada</b><span>'+escapeHtml(name)+' • '+escapeHtml(time)+'</span></div><button class="text-button" type="button" data-dismiss-clock-notice>Dispensar</button>';
 notice.hidden=false;
 if(typeof Notification!=="undefined"&&Notification.permission==="granted"){
  try{const browserNotice=new Notification("Nova entrada no Ponto do dia",{body:name+" registrou entrada às "+time+"."});browserNotice.onclick=()=>window.focus();}catch(error){console.warn(error);}
 }
}
function enableClockBrowserNotifications(){
 const status=document.getElementById("clockNotificationStatus");
 if(typeof Notification==="undefined"){if(status)status.textContent="Este navegador não oferece notificações.";return;}
 if(Notification.permission==="granted"){if(status)status.textContent="Avisos do navegador ativados.";return;}
 if(Notification.permission==="denied"){if(status)status.textContent="Notificações bloqueadas nas configurações do navegador.";return;}
 Notification.requestPermission().then(permission=>{if(status)status.textContent=permission==="granted"?"Avisos do navegador ativados.":"Avisos nesta tela continuam ativos.";});
}
function saoPauloClockDate(dateValue,timeValue){
 if(!dateValue||!timeValue)return null;
 const date=new Date(dateValue+"T"+timeValue+":00-03:00");
 return Number.isNaN(date.getTime())?null:date;
}
async function loadClockEntryEmployees(){
 const select=document.getElementById("forgotEntryEmployee"),reportSelect=document.getElementById("clockReportEmployee");if(!select&&!reportSelect)return;
 try{
  const snap=await getDocs(collection(db,"employees"));
  const people=snap.docs.map(item=>({id:item.id,...item.data()})).filter(person=>person.status==="active").sort((a,b)=>(a.fullName||"").localeCompare(b.fullName||"","pt-BR"));
  const options=people.map(person=>'<option value="'+escapeHtml(person.id)+'">'+escapeHtml(person.fullName||"Colaborador")+'</option>').join("");
  if(select)select.innerHTML='<option value="">Selecione</option>'+options;
  if(reportSelect)reportSelect.innerHTML='<option value="">Todos</option>'+options;
 }catch(error){console.error(error);const message=document.getElementById("manualClockEntryError");if(message)message.textContent="Não foi possível carregar os colaboradores ativos.";}
}
async function saveForgottenClockEntry(event){
 event.preventDefault();
 const errorEl=document.getElementById("manualClockEntryError"),button=document.getElementById("saveForgottenEntry");
 const employeeId=document.getElementById("forgotEntryEmployee").value,employee=document.getElementById("forgotEntryEmployee"),date=document.getElementById("forgotEntryDate").value,time=document.getElementById("forgotEntryTime").value,reason=document.getElementById("forgotEntryReason").value.trim();
 const exitDateValue=document.getElementById("forgotExitDate").value,exitTime=document.getElementById("forgotExitTime").value;
 const entryDate=saoPauloClockDate(date,time);
 if(!employeeId||!entryDate){errorEl.textContent="Selecione o colaborador, a data e o horário da entrada.";return;}
 if(entryDate.getTime()>Date.now()){errorEl.textContent="O horário da entrada não pode estar no futuro.";return;}
 let exitDate=null;
 if(exitTime){
  if(exitDateValue!==date&&exitDateValue!==addDaysToDateKey(date,1)){errorEl.textContent="A data da saída deve ser o mesmo dia do turno ou o dia seguinte.";return;}
  exitDate=saoPauloClockDate(exitDateValue,exitTime);
  const validation=validateClockExit(entryDate,exitDate,new Date());
  if(!validation.valid){errorEl.textContent=validation.reason==="exit-before-entry"?"A saída deve ser posterior à entrada. Se o turno passou da meia-noite, marque a saída no dia seguinte.":validation.reason==="exit-in-future"?"A saída não pode estar no futuro.":validation.reason==="shift-too-long"?"O turno não pode ultrapassar 16 horas; confira a data e o horário.":"Não foi possível validar as datas do turno.";return;}
 }
 const sameDay=await getDocs(clockEntriesRangeQuery(date,date)).catch(()=>null);
 if((sameDay?sameDay.docs.map(d=>d.data()):timeClockAdminRows).some(item=>(item.employeeId||item.uid)===employeeId&&clockEntryDayKey(item.entryAt)===date)){errorEl.textContent="Já há uma marcação desta pessoa neste dia. Use “Ajustar entrada” ou “Corrigir saída” na marcação existente.";return;}
 const name=employee.selectedOptions[0]?.textContent||"Colaborador";
 button.disabled=true;
 try{
  const record={employeeId,uid:employeeId,employeeName:name,entryAt:Timestamp.fromDate(entryDate),exitAt:exitDate?Timestamp.fromDate(exitDate):null,entryLatitude:null,entryLongitude:null,entryAccuracy:null,entryDistanceMeters:null,entryLocationCapturedAt:null,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),source:"admin_manual",manuallyAdded:true,adjustmentReason:reason,createdBy:auth.currentUser.uid};
  if(exitDate)record.exitManuallyAdded=true;
  await setDoc(doc(collection(db,"time_entries")),record);
  errorEl.textContent=exitDate?"Turno registrado.":"Entrada registrada. Registre a saída quando o turno terminar.";
  document.getElementById("forgotEntryTime").value="";
  document.getElementById("forgotExitTime").value="";
  document.getElementById("forgotEntryReason").value="";
  syncForgotExitDate(true);
 }catch(error){console.error(error);errorEl.textContent="Não foi possível registrar o turno. Verifique as permissões do Firestore.";}
 finally{button.disabled=false;}
}
// Travas comuns às correções de ponto: não altera ponto importado, de competência fechada ou já pago.
async function assertClockEntryEditable(entry,workDates){
 const employeeId=entry.employeeId||entry.uid||"";
 const linkedPayroll=await getDocs(query(collection(db,"payroll_entries"),where("sourceTimeEntryId","==",entry.id)));
 if(!linkedPayroll.empty)throw new Error("Este ponto já foi importado para conferência da folha. O registro de origem foi preservado.");
 for(const workDate of [...new Set(workDates.filter(Boolean))]){
  const [closureSnap,dayPaymentSnap]=await Promise.all([
   getDoc(doc(db,"payroll_closures",workDate.slice(0,7))),
   employeeId?getDoc(doc(db,"daily_payments",clockDayPaymentId(workDate,employeeId))):Promise.resolve(null)
  ]);
  if(closureSnap.exists())throw new Error("A competência deste ponto já foi fechada. O snapshot histórico foi preservado.");
  if(dayPaymentSnap?.exists()&&dayPaymentSnap.data().status==="paid")throw new Error("A diária de "+dateLabel(workDate)+" já foi marcada como paga. Desmarque o pagamento antes de corrigir.");
 }
}
async function saveAdjustedClockEntry(event){
 event.preventDefault();
 const errorEl=document.getElementById("adjustClockEntryError"),button=document.getElementById("saveAdjustedClock");
 const entryId=document.getElementById("adjustClockEntryId").value,date=document.getElementById("adjustClockDate").value,time=document.getElementById("adjustClockTime").value,reason=document.getElementById("adjustClockReason").value.trim();
 const entryDate=saoPauloClockDate(date,time),entry=timeClockAdminRows.find(item=>item.id===entryId);
 if(!entry||!entryDate){errorEl.textContent="Informe uma data e um horário válidos.";return;}
 if(entryDate.getTime()>Date.now()){errorEl.textContent="O horário da entrada não pode estar no futuro.";return;}
 const exitDate=entry.exitAt?.toDate?.();
 if(exitDate){
  const validation=validateClockExit(entryDate,exitDate,new Date(Math.max(Date.now(),exitDate.getTime())));
  if(!validation.valid){errorEl.textContent=validation.reason==="exit-before-entry"?"A entrada precisa ser antes da saída ("+clockDateLabel(exitDate)+" "+clockTimeLabel(exitDate)+"). Se a saída está errada, corrija a saída primeiro.":validation.reason==="shift-too-long"?"Com essa entrada o turno passaria de 16 horas; confira a data e o horário.":"Não foi possível validar as datas do turno.";return;}
 }else if(Date.now()-entryDate.getTime()>16*3600000){errorEl.textContent="Com essa entrada o turno em aberto passaria de 16 horas. Confira a data ou registre a saída.";return;}
 button.disabled=true;button.textContent="Verificando...";
 try{
  await assertClockEntryEditable(entry,[clockEntryDayKey(entry.entryAt),date]);
  const history=Array.isArray(entry.entryAdjustmentHistory)?[...entry.entryAdjustmentHistory]:[];
  history.push({previousEntryAt:entry.entryAt?.toDate?.().toISOString()||null,correctedEntryAt:entryDate.toISOString(),reason,adjustedBy:auth.currentUser.uid,adjustedAt:new Date().toISOString()});
  const patch={entryAt:Timestamp.fromDate(entryDate),updatedAt:serverTimestamp(),entryAdjusted:true,entryAdjustmentReason:reason,entryAdjustedBy:auth.currentUser.uid,entryAdjustedAt:serverTimestamp(),entryAdjustmentHistory:history};
  if(!entry.originalEntryAt)patch.originalEntryAt=entry.entryAt;
  await updateDoc(doc(db,"time_entries",entryId),patch);
  errorEl.textContent="Horário corrigido. O horário anterior ficou no histórico.";
  document.getElementById("adjustClockEntryForm").hidden=true;
 }catch(error){console.error(error);errorEl.textContent=error.message||"Não foi possível corrigir o horário. Verifique as permissões do Firestore.";}
 finally{button.disabled=false;button.textContent="Salvar ajuste";}
}
async function saveAdjustedClockExit(event){
 event.preventDefault();
 const errorEl=document.getElementById("adjustClockExitError"),button=document.getElementById("saveAdjustedClockExit");
 const entryId=document.getElementById("adjustClockExitId").value,date=document.getElementById("adjustClockExitDate").value,time=document.getElementById("adjustClockExitTime").value,reason=document.getElementById("adjustClockExitReason").value.trim();
 let exitDate=saoPauloClockDate(date,time);const entry=timeClockAdminRows.find(item=>item.id===entryId);
 if(!entry||!exitDate||!reason){errorEl.textContent="Informe a data, o horário real da saída e o motivo do ajuste.";return;}
 const entryDate=entry.entryAt?.toDate?.();
 // Saída "antes" da entrada no mesmo dia é turno que passou da meia-noite: vai para o dia seguinte.
 if(entryDate&&date===clockEntryDayKey(entry.entryAt)&&exitDate<=entryDate){const next=addDaysToDateKey(date,1);exitDate=saoPauloClockDate(next,time);document.getElementById("adjustClockExitDate").value=next;}
 const validation=validateClockExit(entryDate,exitDate,new Date());
 if(!validation.valid){
  errorEl.textContent=validation.reason==="exit-before-entry"?"A saída deve ser posterior à entrada.":validation.reason==="exit-in-future"?"A saída não pode estar no futuro.":validation.reason==="shift-too-long"?"O turno não pode ultrapassar 16 horas; confira a data e o horário.":"Não foi possível validar as datas do turno.";
  return;
 }
 button.disabled=true;button.textContent="Verificando...";
 try{
  await assertClockEntryEditable(entry,[clockEntryDayKey(entry.entryAt)]);
  const history=Array.isArray(entry.exitAdjustmentHistory)?[...entry.exitAdjustmentHistory]:[];
  history.push({previousExitAt:entry.exitAt?.toDate?.().toISOString()||null,correctedExitAt:exitDate.toISOString(),reason,adjustedBy:auth.currentUser.uid});
  const patch={exitAt:Timestamp.fromDate(exitDate),updatedAt:serverTimestamp(),exitAdjusted:true,exitAdjustmentReason:reason,exitAdjustedBy:auth.currentUser.uid,exitAdjustedAt:serverTimestamp(),exitAdjustmentHistory:history};
  if(!Object.prototype.hasOwnProperty.call(entry,"originalExitAt"))patch.originalExitAt=entry.exitAt||null;
  await updateDoc(doc(db,"time_entries",entryId),patch);
  errorEl.textContent="Saída registrada/corrigida. O horário original foi preservado no histórico do ajuste.";
  document.getElementById("adjustClockExitForm").hidden=true;
 }catch(error){console.error(error);errorEl.textContent=error.message||"Não foi possível corrigir a saída. Verifique as permissões do Firestore.";}
 finally{button.disabled=false;button.textContent="Salvar saída real";}
}
async function deleteClockEntry(entryId,button){
 const entry=timeClockAdminRows.find(item=>item.id===entryId);if(!entry)return;
 const name=entry.employeeName||"Colaborador",workDate=clockEntryDayKey(entry.entryAt),employeeId=entry.employeeId||entry.uid||"";
 const exitText=entry.exitAt?clockTimeLabel(entry.exitAt):"em aberto";
 const summary=name+" • "+(workDate?workDate.split("-").reverse().join("/"):"sem data")+" • Entrada "+clockTimeLabel(entry.entryAt)+" • Saída "+exitText;
 const answer=window.prompt("Excluir marcação de ponto\n"+summary+"\n\nInforme o motivo da exclusão (ex.: marcação duplicada):");
 if(answer===null)return;
 const reason=answer.trim();
 if(!reason){alert("A exclusão foi cancelada: informe o motivo para excluir a marcação.");return;}
 const originalText=button.textContent;
 button.disabled=true;button.textContent="Verificando...";
 try{
  const linkedPayroll=await getDocs(query(collection(db,"payroll_entries"),where("sourceTimeEntryId","==",entryId)));
  if(!linkedPayroll.empty)throw new Error("Esta marcação já foi importada para a conferência da folha e não pode ser excluída. Remova primeiro o lançamento na folha, se for o caso.");
  const [closureSnap,dayPaymentSnap]=await Promise.all([
   workDate?getDoc(doc(db,"payroll_closures",workDate.slice(0,7))):Promise.resolve(null),
   workDate&&employeeId?getDoc(doc(db,"daily_payments",clockDayPaymentId(workDate,employeeId))):Promise.resolve(null)
  ]);
  if(closureSnap?.exists())throw new Error("A competência desta marcação já foi fechada. A marcação foi preservada.");
  if(dayPaymentSnap?.exists()&&dayPaymentSnap.data().status==="paid")throw new Error("A diária deste dia já foi marcada como paga. Desmarque o pagamento antes de excluir a marcação.");
  if(!window.confirm("Confirma a exclusão desta marcação?\n"+summary+"\nMotivo: "+reason+"\n\nUma cópia ficará guardada no histórico de exclusões."))return;
  const {id:_ignored,...entryData}=entry;
  const batch=writeBatch(db);
  batch.set(doc(db,"time_entry_deletions",entryId),{timeEntryId:entryId,employeeId,employeeName:name,workDate,reason,deletedBy:auth.currentUser.uid,deletedAt:serverTimestamp(),entry:entryData});
  batch.delete(doc(db,"time_entries",entryId));
  await batch.commit();
 }catch(error){console.error(error);alert(error.message||"Não foi possível excluir a marcação. Verifique as permissões do Firestore.");}
 finally{if(button.isConnected){button.disabled=false;button.textContent=originalText;}}
}
function loadTimeClockAdmin(){
 const target=document.getElementById("timeClockAdminList");if(!target)return;
 if(timeClockAdminUnsubscribe)timeClockAdminUnsubscribe();
 timeClockAdminKnownIds=null;target.innerHTML='<p class="muted">Carregando marcações...</p>';
 const day=document.getElementById("clockDayFilter")?.value||workDayKeyAt();
 timeClockAdminUnsubscribe=onSnapshot(clockEntriesRangeQuery(day,day),{includeMetadataChanges:true},snap=>{
  const serverSnapshot=!snap.metadata.fromCache;
  if(serverSnapshot&&timeClockAdminKnownIds===null)timeClockAdminKnownIds=new Set(snap.docs.map(item=>item.id));
  else if(serverSnapshot){
   snap.docChanges().forEach(change=>{if(change.type==="added"&&!timeClockAdminKnownIds.has(change.doc.id))showNewClockEntryNotice({id:change.doc.id,...change.doc.data()});});
   snap.docs.forEach(item=>timeClockAdminKnownIds.add(item.id));
  }
  timeClockAdminRows=snap.docs.map(item=>({id:item.id,...item.data()}));renderTimeClockAdmin();
 },error=>{console.error(error);const list=document.getElementById("timeClockAdminList");if(list)list.innerHTML='<p class="form-error">Não foi possível carregar os registros. Verifique as regras do Firestore.</p>';});
}
function legacyPayrollMarkup(){
 return `<div class="welcome-row"><div><div class="eyebrow">FECHAMENTO DA EQUIPE</div><h1>Ponto e pagamentos</h1><p class="muted">Registre a taxa de serviço de cada noite e faça o rateio entre quem trabalhou.</p></div><span class="demo-tag">RATEIO DA TAXA</span></div>
 <div class="panel"><div class="eyebrow">TAXA DE SERVIÇO • 10%</div><h2>Fechamento da noite</h2>
 <form id="serviceForm" class="goal-form"><div class="goal-fields service-fields">
 <label>Data da noite<input id="serviceDate" type="date" required></label>
 <label>Total captado em 10% (R$)<input id="serviceAmount" type="number" min="0.01" step="0.01" placeholder="0,00" required></label>
 <label>Quanto da taxa vai para a equipe (%)<input id="servicePercent" type="number" min="1" max="100" step="0.1" inputmode="decimal" placeholder="Ex.: 30" required></label>
 </div><div class="service-percent-chips" id="servicePercentChips" aria-label="Atalhos de percentual">${PAYOUT_PERCENT_OPTIONS.map(v=>`<button class="employee-choice" type="button" data-service-percent="${v}">${v}%</button>`).join("")}</div>
 <div class="service-method"><b>Como dividir</b><div class="service-method-chips" id="serviceMethodChips" role="group" aria-label="Como dividir a taxa"><button class="employee-choice" type="button" data-service-method="equal">Igual para todos</button><button class="employee-choice" type="button" data-service-method="hours">Por horas trabalhadas</button></div><details class="service-method-help"><summary>ⓘ Como funciona</summary><p class="muted"><b>Igual</b>: todos recebem o mesmo valor. <b>Por horas</b>: cada um recebe pela parte das horas da noite que trabalhou, pelo ponto. Ex.: taxa de R$ 300, Ana fez 8h e Bruno 4h (12h no total): Ana leva 8/12 = R$ 200 e Bruno 4/12 = R$ 100. Quem não tem horas no ponto fica fora nessa opção. A escolha fica salva na noite.</p></details></div>
 <div class="service-team-heading"><b>Quem recebe a taxa</b><span id="serviceSelectedCount">Carregando...</span></div>
 <p class="muted service-team-hint">Já vem marcado quem bateu ponto nesta data. Toque no nome para tirar ou colocar.</p>
 <div id="serviceOpenWarning" class="service-open-warning" role="alert"></div><div id="serviceTeamButtons" class="employee-choice-buttons"><p class="muted">Carregando registros de trabalho...</p></div>
 <label class="service-add-person">Adicionar quem não bateu ponto<select id="serviceAddPerson"><option value="">Escolher pessoa...</option></select></label>
 <div id="serviceCorrectionNote"></div>
 <div class="service-preview" id="servicePreview"><p class="muted">Informe o valor e confirme os registros de trabalho desta data para visualizar o rateio.</p></div>
 <p class="form-error" id="serviceError" role="alert"></p><button class="btn btn-dark" id="saveServiceBtn" type="submit" disabled>Salvar fechamento da noite</button></form></div>
 <div class="panel"><div class="panel-heading"><div><div class="eyebrow">REGISTROS ANTERIORES</div><h2>Histórico de taxa de serviço</h2></div><button class="btn btn-dark" id="reloadServiceHistory" type="button">Atualizar</button></div><div id="serviceHistory"><p class="muted">Carregando histórico...</p></div></div>
 <div class="panel"><div class="eyebrow">VALOR DA HORA</div><h2>Configurar remuneração por freelancer</h2><p class="muted">Cada valor tem uma data de início. Lançamentos novos usam a tarifa vigente no dia trabalhado; valores já lançados ou aprovados permanecem como snapshot.</p><div id="payrollRates"><p class="muted">Carregando equipe...</p></div><div class="holiday-box" id="holidayBox"><div class="eyebrow">DOMINGOS E FERIADOS</div><h3>Feriados de Limeira/SP</h3><p class="muted">Todo domingo e nestas datas vale o valor de <b>domingo/feriado</b> de cada pessoa (quem não tiver recebe o normal). O dia conta pela noite em que o turno começou. Dias já pagos não mudam.</p><div class="holiday-year"><button class="btn btn-outline" type="button" data-holiday-year="-1" aria-label="Ano anterior">‹</button><b id="holidayYear"></b><button class="btn btn-outline" type="button" data-holiday-year="1" aria-label="Próximo ano">›</button></div><ul class="holiday-list" id="holidayList"><li class="muted">Carregando...</li></ul><form class="holiday-add" id="holidayAddForm"><label>Data<input id="holidayDate" type="date" required></label><label>Nome<input id="holidayName" type="text" maxlength="60" placeholder="Ex.: Carnaval"></label><button class="btn btn-dark" type="submit">Adicionar feriado</button></form><p class="form-error" id="holidayMessage" role="status"></p></div></div>
 <div class="panel"><div class="panel-heading"><div><div class="eyebrow">PONTO DO DIA</div><h2>Ponto do dia</h2></div><div><button class="btn btn-outline" id="enableClockNotifications" type="button">Ativar aviso no navegador</button> <button class="btn btn-outline" id="reloadTimeClock" type="button">Atualizar</button> <button class="btn btn-dark" id="addForgottenShift" type="button">Adicionar turno esquecido</button></div></div><p class="muted">Confira a entrada, a saída e as horas de cada pessoa no dia. Se algo estiver errado ou faltando, corrija aqui mesmo.</p><div class="clock-day-toolbar"><label>Dia<input id="clockDayFilter" type="date"></label><span id="clockDayStats" class="clock-day-stats">Carregando marcações...</span><small id="clockNotificationStatus" class="muted">Avisos nesta tela já estão ativos.</small></div><div id="clockAdminNotice" class="clock-admin-notice" role="status" aria-live="assertive" hidden></div><form id="manualClockEntryForm" class="clock-adjust-form" hidden><div class="eyebrow">TURNO ESQUECIDO</div><h3>Adicionar turno esquecido</h3><p class="muted">Use quando a pessoa trabalhou e não marcou o ponto no celular. Deixe a saída em branco se ela ainda está trabalhando.</p><div class="clock-adjust-fields"><label>Colaborador<select id="forgotEntryEmployee" required><option value="">Carregando colaboradores...</option></select></label><label>Data do turno<input id="forgotEntryDate" type="date" required></label><label>Hora de entrada<input id="forgotEntryTime" type="time" required></label><label>Data da saída<input id="forgotExitDate" type="date"></label><label>Hora de saída<input id="forgotExitTime" type="time"></label></div><div class="hours-exit-shortcuts"><span class="muted">Saída em:</span> <button class="btn btn-outline" id="forgotExitSameDay" type="button" aria-pressed="false">Mesmo dia</button> <button class="btn btn-outline" id="forgotExitNextDay" type="button" aria-pressed="false">Dia seguinte</button></div><label>Motivo (opcional)<input id="forgotEntryReason" maxlength="300" placeholder="Ex.: esqueceu de registrar no celular"></label><p class="form-error" id="manualClockEntryError" role="status"></p><div class="clock-adjust-actions"><button class="btn btn-dark" id="saveForgottenEntry" type="submit">Salvar turno</button><button class="btn btn-outline" id="cancelForgottenEntry" type="button">Cancelar</button></div></form><form id="adjustClockEntryForm" class="clock-adjust-form" hidden><div class="eyebrow">CORRIGIR MARCAÇÃO</div><h3>Ajustar horário de entrada</h3><input id="adjustClockEntryId" type="hidden"><div class="clock-adjust-fields"><label>Data<input id="adjustClockDate" type="date" required></label><label>Hora real de entrada<input id="adjustClockTime" type="time" required></label></div><label>Motivo (opcional)<input id="adjustClockReason" maxlength="300" placeholder="Informe o motivo, se desejar"></label><p class="form-error" id="adjustClockEntryError" role="status"></p><div class="clock-adjust-actions"><button class="btn btn-dark" id="saveAdjustedClock" type="submit">Salvar ajuste</button><button class="btn btn-outline" id="cancelAdjustedClock" type="button">Cancelar</button></div></form><form id="adjustClockExitForm" class="clock-adjust-form" hidden><div class="eyebrow">REGISTRAR OU CORRIGIR SAÍDA</div><h3 id="adjustClockExitHeading">Registrar saída esquecida</h3><input id="adjustClockExitId" type="hidden"><div class="clock-adjust-fields"><label>Data da saída<input id="adjustClockExitDate" type="date" required></label><label>Horário real da saída<input id="adjustClockExitTime" type="time" required></label></div><label>Motivo do ajuste<input id="adjustClockExitReason" maxlength="300" placeholder="Ex.: esqueceu de marcar ao terminar o turno" required></label><p class="form-error" id="adjustClockExitError" role="status"></p><div class="clock-adjust-actions"><button class="btn btn-dark" id="saveAdjustedClockExit" type="submit">Salvar saída real</button><button class="btn btn-outline" id="cancelAdjustedClockExit" type="button">Cancelar</button></div></form><div id="timeClockAdminList"><p class="muted">Carregando marcações...</p></div></div>
 `;
}
// --- Pagar: tela única de pagamento, calculada direto do ponto ---
// Valor do dia = horas do ponto × valor-hora vigente + parte da taxa de serviço.
// Ao marcar como pago, o valor do dia fica gravado em daily_payments.
function payScreenTemplate(){
 const panel=document.createElement("div");panel.className="panel pay-screen";
 panel.innerHTML=`<div class="pay-toolbar"><div class="pay-quick" role="group" aria-label="Período"><button class="btn btn-outline" type="button" data-pay-range="open">Em aberto</button><button class="btn btn-outline" type="button" data-pay-range="month">Este mês</button><button class="btn btn-outline" type="button" data-pay-range="last">Mês passado</button></div><details class="pay-more"><summary>Outro período e opções</summary><div class="pay-period"><label>De<input id="payFrom" type="date"></label><label>Até<input id="payTo" type="date"></label></div><label class="pay-show-paid"><input id="payShowPaid" type="checkbox"> Mostrar dias já pagos dentro de cada pessoa</label></details></div><div id="paySummary" class="pay-summary" aria-live="polite"></div><button class="btn btn-outline pay-adj-open" type="button" data-adj-open="">＋ Gorjeta ou desconto</button><form id="payAdjForm" class="pay-adj-form" hidden><div class="pay-adj-kind" role="group" aria-label="Tipo"><button type="button" class="is-active" data-adj-kind="tip" aria-pressed="true">💰 Gorjeta</button><button type="button" data-adj-kind="deduction" aria-pressed="false">➖ Desconto</button></div><label>Quem<select id="payAdjEmployee" required></select></label><div class="pay-adj-row"><label>Valor (R$)<input id="payAdjAmount" inputmode="decimal" autocomplete="off" placeholder="0,00" required></label><label>Dia<input id="payAdjDate" type="date" required></label></div><label><span id="payAdjNoteLabel">Observação (opcional)</span><input id="payAdjNote" maxlength="80" placeholder="Ex.: mesa 12"></label><p class="form-error" id="payAdjError" role="status"></p><div class="pay-adj-actions"><button class="btn btn-dark" type="submit" id="payAdjSave">Lançar gorjeta</button><button class="btn btn-outline" type="button" id="payAdjCancel">Cancelar</button></div><details class="pay-adj-help"><summary>ⓘ Como funciona</summary><p class="muted">Gorjeta soma e desconto (mercadoria, porção) diminui o valor a pagar da pessoa naquele dia. Aparece para ela em Ganhos. Depois que o dia é pago, o lançamento fica guardado no pagamento e não pode mais ser apagado; para corrigir, desfaça o pagamento do dia.</p></details></form><section id="payBonus" class="pay-bonus-month" aria-live="polite"></section><p class="form-error" id="payMessage" role="status"></p><div id="payList" class="pay-list"><p class="muted">Carregando...</p></div>`;
 return panel;
}
function setPayRange(kind){
 const today=todayKey();let from=today.slice(0,8)+"01",to=today;
 if(kind==="week")from=addDaysKey(today,-6);
 // "Em aberto": tudo que não foi pago, incluindo sobras dos dois meses anteriores.
 if(kind==="open"){const prev=addDaysKey(today.slice(0,8)+"01",-1);from=addDaysKey(prev.slice(0,8)+"01",-1).slice(0,8)+"01";}
 if(kind==="last"){to=addDaysKey(today.slice(0,8)+"01",-1);from=to.slice(0,8)+"01";}
 document.getElementById("payFrom").value=from;document.getElementById("payTo").value=to;
 document.querySelectorAll("[data-pay-range]").forEach(b=>b.classList.toggle("is-active",b.dataset.payRange===kind));
 loadPayScreen();
}
function bindPayScreen(){
 document.querySelectorAll("[data-pay-range]").forEach(b=>b.addEventListener("click",()=>setPayRange(b.dataset.payRange)));
 ["payFrom","payTo"].forEach(id=>document.getElementById(id).addEventListener("change",()=>{document.querySelectorAll("[data-pay-range]").forEach(b=>b.classList.remove("is-active"));loadPayScreen();}));
 document.getElementById("payShowPaid").addEventListener("change",renderPayScreen);
 document.getElementById("payList").addEventListener("click",handlePayClick);
 bindPayAdjustments();
 const bonusBox=document.getElementById("payBonus");
 bonusBox.addEventListener("click",handleBonusClick);
 bonusBox.addEventListener("change",e=>{if(e.target.id==="payBonusMonth")loadMonthBonus(e.target.value);});
 setPayRange("open");
 loadMonthBonus();
}
async function loadPayScreen(){
 const list=document.getElementById("payList"),from=document.getElementById("payFrom")?.value,to=document.getElementById("payTo")?.value;
 if(!list)return;
 if(!from||!to||from>to){list.innerHTML='<p class="form-error">Confira o período.</p>';return;}
 list.innerHTML='<p class="muted">Calculando...</p>';
 try{
  const [clockSnap,paySnap,nightSnap,employeeSnap,adjSnap]=await Promise.all([
   getDocs(clockEntriesRangeQuery(from,to)),
   getDocs(query(collection(db,"daily_payments"),where("date",">=",from),where("date","<=",to))),
   getDocs(query(collection(db,"service_nights"),where("date",">=",from),where("date","<=",to))),
   getDocs(collection(db,"employees")),
   getDocs(query(collection(db,"pay_adjustments"),where("date",">=",from),where("date","<=",to)))
  ]);
  const shifts=clockSnap.docs.map(d=>d.data()).filter(e=>e.entryAt&&(e.employeeId||e.uid)).map(e=>({employeeId:e.employeeId||e.uid,name:e.employeeName,day:clockEntryDayKey(e.entryAt),minutes:e.exitAt?clockDurationMinutes(e.entryAt,e.exitAt):null}));
  payScreenEmployees=employeeSnap.docs.map(d=>({id:d.id,...d.data()}));
  payScreenRows=buildPayDays({shifts,payments:paySnap.docs.map(d=>d.data()),nights:nightSnap.docs.map(d=>d.data()),adjustments:adjSnap.docs.map(d=>({id:d.id,...d.data()})),employees:payScreenEmployees,specialDay:await specialDayResolver()});
  renderPayScreen();
 }catch(error){console.error("Erro na tela de pagamento:",error);list.innerHTML='<p class="form-error">Não foi possível calcular os pagamentos. Verifique a conexão e tente novamente.</p>';}
}
function payDayLine(day){
 const hours=day.hours.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
 const shown=day.paid&&day.paidSnapshot?day.paidSnapshot:day;
 const parts=[];
 if(shown.minutes>0)parts.push(clockFormatMinutes(shown.minutes)+(shown.hourlyRate?" × "+money(shown.hourlyRate)+"/h"+specialRateTag(shown):""));
 if(shown.serviceAmount>0)parts.push("taxa "+money(shown.serviceAmount));
 if(shown.tipAmount>0)parts.push("gorjeta "+money(shown.tipAmount));
 if(shown.deductionAmount>0)parts.push("desconto −"+money(shown.deductionAmount));
 const notes=[];
 if(day.problems.includes("open-shift"))notes.push("Turno em aberto: registre a saída no Ponto.");
 if(day.problems.includes("missing-rate"))notes.push("Sem valor-hora nesta data: cadastre em Valor da hora.");
 if(!day.paid&&day.dayType&&!day.specialRate&&day.minutes>0&&day.hourlyRate)notes.push((day.dayType==="holiday"?"Feriado":"Domingo")+": sem valor de domingo/feriado cadastrado, usou o normal.");
 if(!day.paid&&day.serviceMissing&&!day.problems.length)notes.push("Taxa deste dia ainda não lançada.");
 if(day.changedAfterPayment)notes.push("Valor atual "+money(day.totalAmount)+" mudou depois do pagamento (diferença "+money(day.totalAmount-day.paidSnapshot.totalAmount)+").");
 const action=day.paid
  ?`<span class="pay-badge">Pago</span><button class="text-button pay-undo" type="button" data-unpay="${escapeHtml(day.key)}">Desfazer</button>`
  :(day.payable&&day.totalAmount>0?`<button class="text-button" type="button" data-pay-day="${escapeHtml(day.key)}">Pagar só este</button>`:"");
 const adjs=(shown.adjustments||[]).map(a=>`<small class="pay-adj-line is-${a.kind}">${a.kind==="tip"?"💰 Gorjeta":a.kind==="academy"?"🎓 Academia":"➖ Desconto"} ${a.kind==="deduction"?"−":""}${money(a.amount)}${a.note?" · "+escapeHtml(a.note):""}${!day.paid&&a.id?` <button class="text-button pay-adj-del" type="button" data-adj-del="${escapeHtml(a.id)}" aria-label="Apagar lançamento">apagar</button>`:""}</small>`).join("");
 return `<li class="pay-day ${day.paid?"is-paid":""}"><div class="pay-day-info"><b>${dateLabel(day.date)}</b><small>${parts.join(" + ")||hours+" h"}</small>${adjs}${notes.map(n=>`<small class="pay-note">${escapeHtml(n)}</small>`).join("")}</div><div class="pay-day-action"><strong>${money(shown.totalAmount)}</strong>${action}</div></li>`;
}
function payInitials(name){return String(name||"?").trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase();}
function payCard(p,showPaid){
 const visible=p.days.filter(d=>showPaid||!d.paid);
 const parts=[];
 if(p.dueHourAmount>0)parts.push(`<span><small>Horas a pagar (${clockFormatMinutes(p.dueMinutes)})</small>${money(p.dueHourAmount)}</span>`);
 if(p.dueServiceAmount>0)parts.push(`<span><small>Taxa</small>${money(p.dueServiceAmount)}</span>`);
 if(p.dueTipAmount>0)parts.push(`<span class="pay-chip-tip"><small>Gorjeta</small>+${money(p.dueTipAmount)}</span>`);
 if(p.dueDeductionAmount>0)parts.push(`<span class="pay-chip-deduction"><small>Desconto</small>−${money(p.dueDeductionAmount)}</span>`);
 const meta=[p.dueDays?p.dueDays+(p.dueDays===1?" dia a pagar":" dias a pagar"):"",p.paidTotal?"já recebeu "+money(p.paidTotal):""].filter(Boolean).join(" • ");
 const worked=p.workedMinutes?`<p class="pay-worked"><span>Horas trabalhadas no período</span><b>${clockFormatMinutes(p.workedMinutes)}${p.workedHourAmount?" = "+money(p.workedHourAmount):""}</b></p>`:"";
 const noTax=p.days.filter(d=>d.payable&&d.serviceMissing);
 const warn=(p.problemDays?`<p class="pay-warn">⚠ ${p.problemDays===1?"1 dia com pendência fica de fora":p.problemDays+" dias com pendência ficam de fora"} (veja os dias)</p>`:"")+(noTax.length?`<p class="pay-warn">⚠ Taxa de serviço ainda não lançada: ${noTax.map(d=>escapeHtml(dateLabel(d.date).slice(0,5))).join(", ")}. Lance antes de pagar.</p>`:"");
 const pix=p.pixKey?`<button class="btn btn-outline pay-pix-btn" type="button" data-copy-pix="${escapeHtml(p.pixKey)}" title="${escapeHtml(p.pixKey)}">Copiar PIX</button>`:'<span class="pay-nopix">Sem PIX</span>';
 const pay=p.payable?`<button class="btn btn-dark pay-all" type="button" data-pay-person="${escapeHtml(p.employeeId)}">✓ Marcar pago • ${money(p.payableTotal)}</button>`:(p.dueTotal<0?`<span class="pay-owes">Desconto maior que o valor: fica para o próximo pagamento</span>`:p.dueTotal>0?"":`<span class="pay-done">✓ Pago${p.paidTotal?" • "+money(p.paidTotal):""}</span>`);
 const adjBtn=`<button class="btn btn-outline pay-adj-btn" type="button" data-adj-open="${escapeHtml(p.employeeId)}" aria-label="Gorjeta ou desconto para ${escapeHtml(p.name)}">＋ Gorjeta / desconto</button>`;
 const detailCount=visible.length;
 return `<article class="pay-card ${p.dueTotal!==0?"":"is-done"}"><header class="pay-card-head"><span class="pay-avatar" aria-hidden="true">${escapeHtml(payInitials(p.name))}</span><div class="pay-who"><b>${escapeHtml(p.name)}</b><small>${meta}</small></div><div class="pay-card-total"><strong>${money(p.dueTotal)}</strong><small>${p.dueTotal<0?"desconto":"a pagar"}</small></div></header>${worked}${parts.length?`<div class="pay-parts">${parts.join("")}</div>`:""}${warn}<div class="pay-actions">${pix}${pay}</div><div class="pay-adj-slot" data-adj-slot="${escapeHtml(p.employeeId)}">${adjBtn}</div>${detailCount?`<details class="pay-details"><summary>Ver dias (${detailCount})</summary><ul class="pay-days">${visible.map(payDayLine).join("")}</ul></details>`:""}</article>`;
}
let payPeople=[];
function renderPayScreen(){
 const list=document.getElementById("payList"),summary=document.getElementById("paySummary");if(!list)return;
 const showPaid=document.getElementById("payShowPaid")?.checked;
 payPeople=buildPayPeople(payScreenRows);
 const owing=payPeople.filter(p=>p.dueTotal!==0),due=owing.reduce((s,p)=>s+Math.max(0,p.dueTotal),0),paid=payPeople.reduce((s,p)=>s+p.paidTotal,0),workedMin=payPeople.reduce((s,p)=>s+p.workedMinutes,0),workedAmount=payPeople.reduce((s,p)=>s+p.workedHourAmount,0);
 if(summary)summary.innerHTML=`<div class="pay-summary-main"><span>Total a pagar</span><b>${money(due)}</b><small>${owing.length?owing.length+(owing.length===1?" pessoa":" pessoas"):"Ninguém para pagar"}</small></div><div class="pay-summary-paid"><span>Horas trabalhadas</span><b>${clockFormatMinutes(workedMin)}</b><small>= ${money(workedAmount)}</small></div><div class="pay-summary-paid"><span>Já pago</span><b>${money(paid)}</b></div>`;
 const settled=payPeople.filter(p=>p.dueTotal===0&&p.paidTotal>0);
 const paidSection=settled.length?`<details class="pay-paid-section"><summary>✓ Já pagos no período (${settled.length}) • ${money(settled.reduce((s,p)=>s+p.paidTotal,0))}</summary><div class="pay-list">${settled.map(p=>payCard(p,true)).join("")}</div></details>`:"";
 payAdjParkForm();
 list.innerHTML=(owing.length?owing.map(p=>payCard(p,showPaid)).join(""):'<p class="pay-empty">✓ Nada a pagar neste período.</p>')+paidSection;
}
// --- Bônus do mês (decisão D1, 11/12/2026) ---
// O bônus da meta é pago uma vez por mês, separado da diária, e só depois que o mês fecha
// (virada às 6h do dia 1º). Regra: fixo + valor por hora × horas do ponto do mês.
// Recebe quem trabalhou no mês e tem 6 meses de casa até o fim daquele mês, ou foi liberado no cadastro.
let monthBonus=null;
function bonusMonthLabel(month){const [y,m]=month.split("-").map(Number);const l=new Date(y,m-1,15).toLocaleDateString("pt-BR",{month:"long",year:"numeric"});return l.charAt(0).toUpperCase()+l.slice(1);}
// Horas do mês do bônus: o turno conta na noite em que começou (virada às 6h), como no pagamento do dia.
async function bonusMonthShifts(month){
 const next=addDaysKey(month+"-01",32).slice(0,7)+"-01";
 const snap=await getDocs(clockEntriesRangeQuery(month+"-01",next));
 return snap.docs.map(d=>d.data()).filter(e=>e.entryAt&&(e.employeeId||e.uid)&&workDayKeyAt(e.entryAt.toDate?e.entryAt.toDate():new Date(e.entryAt)).slice(0,7)===month)
  .map(e=>({employeeId:e.employeeId||e.uid,name:e.employeeName,minutes:e.exitAt?clockDurationMinutes(e.entryAt,e.exitAt):null}));
}
async function loadMonthBonus(month){
 const box=document.getElementById("payBonus");if(!box)return;
 if(!month)month=closedBonusMonths(workDayKeyAt(),1)[0];
 box.innerHTML=monthBonusShell(month,'<p class="muted">Calculando o bônus...</p>');
 try{
  const goalSnap=await getDoc(doc(db,"goals",month));
  const goal=goalSnap.exists()?goalSnap.data():null;
  const [shifts,paySnap,employeeSnap]=await Promise.all([
   goal?bonusMonthShifts(month):Promise.resolve([]),
   getDocs(query(collection(db,"goal_bonus_payments"),where("month","==",month))),
   getDocs(collection(db,"employees"))
  ]);
  const payments=paySnap.docs.map(d=>({id:d.id,...d.data()}));
  monthBonus={month,goal,payments,...buildGoalBonus({goal,shifts,employees:employeeSnap.docs.map(d=>({id:d.id,...d.data()})),payments,isEligible:person=>eligibleForBonusMonth(person,month),monthClosed:isBonusMonthClosed(month,workDayKeyAt())})};
  renderMonthBonus();
 }catch(error){console.error("Erro no bônus do mês:",error);monthBonus=null;box.innerHTML=monthBonusShell(month,'<p class="form-error">Não foi possível calcular o bônus do mês. Verifique a conexão.</p>');}
}
function monthBonusShell(month,body,open=false,summary=""){
 const options=closedBonusMonths(workDayKeyAt(),6).map(m=>`<option value="${m}" ${m===month?"selected":""}>${escapeHtml(bonusMonthLabel(m))}</option>`).join("");
 return `<details class="pay-bonus" ${open?"open":""}><summary>🎯 Bônus da meta (pago 1 vez por mês)${summary?" · "+summary:""}</summary><div class="pay-bonus-body"><label class="pay-bonus-month-pick">Mês fechado<select id="payBonusMonth">${options}</select></label>${body}</div></details>`;
}
function renderMonthBonus(){
 const box=document.getElementById("payBonus"),b=monthBonus;if(!box||!b)return;
 const label=bonusMonthLabel(b.month),percent=b.percent.toLocaleString("pt-BR",{maximumFractionDigits:1})+"%";
 const rule=[b.fixed?money(b.fixed)+" fixo":"",b.perHour?money(b.perHour)+" por hora":""].filter(Boolean).join(" + ");
 let body="",summary="",open=false;
 if(!b.goal){body=`<p class="muted">Não há meta cadastrada para ${escapeHtml(label)}.</p>`;summary="sem meta";}
 else if(!b.configured){body=`<p class="muted">A meta de ${escapeHtml(label)} não tem bônus configurado (valor fixo ou por hora).</p>`;summary="sem bônus";}
 else if(!b.reached&&!b.paidTotal){body=`<p class="muted">Meta de ${escapeHtml(label)} em ${percent}: não foi batida, não há bônus.</p>`;summary="meta não batida";}
 else{
  const due=b.rows.filter(r=>r.payable),blocked=b.rows.filter(r=>!r.eligible&&r.minutes>0).map(r=>r.name);
  summary=due.length?`${money(b.dueTotal)} a pagar`:(b.paidTotal?"✓ pago":"nada a pagar");open=due.length>0;
  const warn=(b.paidWhileNotReached?`<p class="pay-warn">⚠ Já houve pagamento, mas hoje a meta de ${escapeHtml(label)} aparece em ${percent} (abaixo de 100%). Confira se a taxa ou a meta foi corrigida depois.</p>`:"")
   +(b.rows.some(r=>r.changedAfterPayment&&r.paid)?'<p class="pay-warn">⚠ Alguém tem valor diferente do que foi pago (horas mudaram depois). Os pagamentos não foram alterados.</p>':"");
  const line=r=>{
   const calc=r.eligible?[r.fixed?money(r.fixed):"",b.perHour?money(b.perHour)+" × "+r.hours.toLocaleString("pt-BR",{maximumFractionDigits:2})+" h":""].filter(Boolean).join(" + "):"ainda sem 6 meses de casa neste mês";
   const note=r.paid&&r.changedAfterPayment?`<small class="pay-note">Hoje daria ${money(r.amount)} (diferença ${money(r.amount-r.paidAmount)}).</small>`:"";
   const action=r.paid
    ?`<span class="pay-badge">Pago</span><button class="text-button pay-undo" type="button" data-unpay-bonus="${escapeHtml(r.employeeId)}">Desfazer</button>`
    :(r.payable?`<button class="btn btn-dark" type="button" data-pay-bonus="${escapeHtml(r.employeeId)}">✓ Marcar pago</button>`:"");
   return `<li class="pay-day ${r.paid?"is-paid":""}"><div class="pay-day-info"><b>${escapeHtml(r.name)}</b><small>${escapeHtml(calc)}</small>${note}</div><div class="pay-day-action"><strong>${money(r.paid?r.paidAmount:r.amount)}</strong>${action}</div></li>`;
  };
  body=`<p class="muted">Meta de ${escapeHtml(label)} ${b.reached?"batida":"em "+percent} (${percent}). Regra: ${escapeHtml(rule)}. Recebe quem trabalhou no mês e tinha 6 meses de casa até o fim dele, ou foi liberado no cadastro.${blocked.length?" Sem bônus neste mês: "+escapeHtml(blocked.join(", "))+".":""}</p>${warn}<ul class="pay-days">${b.rows.map(line).join("")}</ul>${due.length>1?`<button class="btn btn-outline" type="button" data-pay-bonus-all="1">Marcar todos como pagos • ${money(b.dueTotal)}</button>`:""}`;
 }
 box.innerHTML=monthBonusShell(b.month,body,open,summary);
}
// Guarda o que foi usado no cálculo, para conferência futura (meta, realizado, regra, horas).
function payBonusDoc(row,b){
 return {month:b.month,employeeId:row.employeeId,employeeName:row.name,status:"paid",amount:row.amount,hours:row.hours,fixed:row.fixed,perHour:row.perHour,
  rule:"fixed_per_hour",targetAmount:b.target,realizedAmount:b.realized,percent:Number(b.percent.toFixed(1)),eligibleCount:b.eligibleCount,
  paidAt:serverTimestamp(),paidBy:auth.currentUser.uid,updatedAt:serverTimestamp()};
}
async function handleBonusClick(event){
 const pick=event.target.closest("#payBonusMonth");if(pick)return;
 const button=event.target.closest("[data-pay-bonus],[data-pay-bonus-all],[data-unpay-bonus]");if(!button||!monthBonus)return;
 const b=monthBonus,message=document.getElementById("payMessage"),label=bonusMonthLabel(b.month);
 const batch=writeBatch(db);let question="",done="";
 if(button.dataset.unpayBonus){
  const prev=b.payments.find(p=>p.employeeId===button.dataset.unpayBonus&&p.status==="paid");if(!prev)return;
  // Desfazer não apaga: o pagamento anterior vai para o histórico do documento.
  batch.set(doc(db,"goal_bonus_payments",prev.id),{status:"pending",paidAt:null,paidBy:null,undoneBy:auth.currentUser.uid,updatedAt:serverTimestamp(),
   history:arrayUnion({amount:Number(prev.amount)||0,hours:Number(prev.hours)||0,paidAt:prev.paidAt||null,paidBy:prev.paidBy||null,undoneAt:Timestamp.now(),undoneBy:auth.currentUser.uid})},{merge:true});
  question=`Desfazer o pagamento do bônus de ${label} de ${prev.employeeName||"Freelancer"} (${money(prev.amount)})?\nO registro fica guardado no histórico.`;done="Pagamento do bônus desfeito.";
 }else{
  const rows=button.dataset.payBonusAll?b.rows.filter(r=>r.payable):b.rows.filter(r=>r.payable&&r.employeeId===button.dataset.payBonus);if(!rows.length)return;
  rows.forEach(r=>batch.set(doc(db,"goal_bonus_payments",b.month+"_"+r.employeeId),payBonusDoc(r,b),{merge:true}));
  const total=rows.reduce((s,r)=>s+r.amount,0);
  question=rows.length===1?`Confirmar que você pagou o bônus de ${label} de ${rows[0].name}: ${money(total)}?${rows[0].pixKey?"\nPIX: "+rows[0].pixKey:""}`:`Confirmar que você pagou o bônus de ${label} de ${rows.length} pessoas: ${money(total)}?`;
  done=`✓ Bônus de ${label} registrado (${money(total)}).`;
 }
 if(!confirm(question))return;
 button.disabled=true;
 try{await batch.commit();await loadMonthBonus(b.month);if(message){message.textContent=done;message.className="form-error is-success";}}
 catch(error){console.error(error);if(message){message.textContent="Não foi possível salvar o bônus. Verifique a conexão.";message.className="form-error";}button.disabled=false;}
}
// Pagar antes de lançar a taxa deixa a parte da taxa de fora: se lançar depois, o dia aparece como "mudou depois do pagamento".
function payNoTaxWarning(days){
 const missing=days.filter(d=>d.serviceMissing);
 if(!missing.length)return "";
 return `⚠ ATENÇÃO: a taxa de serviço de ${missing.map(d=>dateLabel(d.date).slice(0,5)).join(", ")} ainda não foi lançada. Se pagar agora, a parte da taxa fica de fora.\nO melhor é lançar a taxa em Pagamentos > Taxa de serviço antes.\n\n`;
}
function findPayDay(key){for(const p of payScreenRows){const d=p.days.find(x=>x.key===key);if(d)return d;}return null;}
function payDayDoc(day,paid){
 return paid
  ?{date:day.date,employeeId:day.employeeId,employeeName:day.name,status:"paid",paidAt:serverTimestamp(),paidBy:auth.currentUser.uid,minutes:day.minutes,hours:day.hours,hourlyRate:day.hourlyRate,dayType:day.dayType||null,specialRate:!!day.specialRate,hourAmount:day.hourAmount,serviceAmount:day.serviceAmount,tipAmount:day.tipAmount||0,deductionAmount:day.deductionAmount||0,academyAmount:day.academyAmount||0,adjustments:(day.adjustments||[]).map(a=>({id:a.id,kind:a.kind,amount:a.amount,note:a.note||""})),totalAmount:day.totalAmount,updatedAt:serverTimestamp()}
  :{date:day.date,employeeId:day.employeeId,employeeName:day.name,status:"pending",paidAt:null,paidBy:null,undoneBy:auth.currentUser.uid,updatedAt:serverTimestamp()};
}
async function handlePayClick(event){
 const message=document.getElementById("payMessage");
 const pix=event.target.closest("[data-copy-pix]");
 if(pix){try{await navigator.clipboard.writeText(pix.dataset.copyPix);message.textContent="Chave PIX copiada: "+pix.dataset.copyPix;message.className="form-error is-success";}catch(e){message.textContent="Não foi possível copiar. PIX: "+pix.dataset.copyPix;message.className="form-error";}return;}
 if(event.target.closest("[data-adj-open],[data-adj-del]"))return; // gorjeta/desconto: bindPayAdjustments
 const button=event.target.closest("[data-pay-day],[data-unpay],[data-pay-person]");if(!button)return;
 const batch=writeBatch(db);let question="",paid=true,count=0,done="",waLink="",waName="";
 if(button.dataset.payPerson){
  const p=payPeople.find(x=>x.employeeId===button.dataset.payPerson);if(!p)return;
  const days=p.days.filter(d=>d.payable);
  days.forEach(d=>{batch.set(doc(db,"daily_payments",d.key),payDayDoc(d,true),{merge:true});count++;});
  const what=days.length+(days.length===1?" dia":" dias");
  const tips=days.reduce((s,d)=>s+(d.tipAmount||0),0),cuts=days.reduce((s,d)=>s+(d.deductionAmount||0),0);
  const extra=(tips>0?"\nInclui gorjeta "+money(tips):"")+(cuts>0?"\nJá descontado "+money(cuts):"");
  question=payNoTaxWarning(days)+`Confirmar que você pagou ${p.name}: ${money(p.payableTotal)}?\n(${what})${extra}${p.pixKey?"\nPIX: "+p.pixKey:""}\n\nO valor sai do total a pagar.`;
  done=`✓ Pagamento de ${p.name} registrado (${money(p.payableTotal)}). O valor saiu do total a pagar.`;
  const emp=payScreenEmployees.find(e=>e.id===p.employeeId);
  waLink=shiftWhatsAppLink(emp?.phone,buildPaymentWhatsAppMessage({name:p.name,amountText:money(p.payableTotal),dates:days.map(d=>d.date),appUrl:location.origin+location.pathname}));
  waName=p.name;
 }else if(button.dataset.payDay){
  const d=findPayDay(button.dataset.payDay);if(!d?.payable)return;
  batch.set(doc(db,"daily_payments",d.key),payDayDoc(d,true),{merge:true});count=1;question=payNoTaxWarning([d])+`Pagar só ${dateLabel(d.date)} de ${d.name}: ${money(d.totalAmount)}?`;
 }else if(button.dataset.unpay){
  const d=findPayDay(button.dataset.unpay);if(!d)return;paid=false;
  batch.set(doc(db,"daily_payments",d.key),payDayDoc(d,false),{merge:true});count=1;question=`Desfazer o pagamento de ${d.name} em ${dateLabel(d.date)}?`;
 }
 if(!count||!confirm(question))return;
 button.disabled=true;message.textContent="";message.className="form-error";
 try{await batch.commit();await loadPayScreen();message.textContent=done||(paid?"Pagamento registrado.":"Pagamento desfeito.");message.className="form-error is-success";
  if(waName)message.append(document.createTextNode(" O aviso aparece para a pessoa quando ela abrir o app."));
  if(waLink){const a=document.createElement("a");a.className="btn btn-outline pay-wa-btn";a.href=waLink;a.target="_blank";a.rel="noopener";a.textContent="📲 Avisar "+String(waName).trim().split(/\s+/)[0]+" no WhatsApp";message.append(document.createElement("br"),a);}}
 catch(error){console.error(error);message.textContent="Não foi possível salvar. Verifique a conexão.";button.disabled=false;}
}
// --- Gorjeta e desconto (pay_adjustments) ---
// Um formulário só: abre no topo (escolhe a pessoa) ou dentro do card da pessoa.
// Gorjeta soma e desconto diminui o valor do dia; ao pagar, fica gravado no pagamento.
let payAdjKind="tip";
function payAdjSetKind(kind){
 payAdjKind=kind==="deduction"?"deduction":"tip";
 document.querySelectorAll("[data-adj-kind]").forEach(b=>{const on=b.dataset.adjKind===payAdjKind;b.classList.toggle("is-active",on);b.setAttribute("aria-pressed",String(on));});
 const save=document.getElementById("payAdjSave"),note=document.getElementById("payAdjNote"),form=document.getElementById("payAdjForm");
 if(save)save.textContent=payAdjKind==="tip"?"Lançar gorjeta":"Lançar desconto";
 if(note)note.placeholder=payAdjKind==="tip"?"Ex.: mesa 12":"Ex.: porção de batata, 2 cervejas";
 form?.classList.toggle("is-deduction",payAdjKind==="deduction");
}
// Antes de redesenhar a lista, devolve o formulário para o topo (senão ele some junto com o card).
function payAdjParkForm(){
 const form=document.getElementById("payAdjForm"),anchor=document.querySelector(".pay-screen .pay-adj-open");
 if(form&&anchor&&form.previousElementSibling!==anchor)anchor.after(form);
}
function payAdjOpen(employeeId){
 const form=document.getElementById("payAdjForm"),select=document.getElementById("payAdjEmployee");if(!form||!select)return;
 const active=payScreenEmployees.filter(e=>e.status==="active"||e.id===employeeId).sort((a,b)=>String(a.fullName||"").localeCompare(String(b.fullName||""),"pt-BR"));
 select.innerHTML='<option value="">Escolha a pessoa</option>'+active.map(e=>`<option value="${escapeHtml(e.id)}">${escapeHtml(e.fullName||"Freelancer")}</option>`).join("");
 select.value=employeeId||"";
 select.closest("label").hidden=!!employeeId;
 document.getElementById("payAdjAmount").value="";document.getElementById("payAdjNote").value="";
 document.getElementById("payAdjDate").value=workDayKeyAt();
 document.getElementById("payAdjError").textContent="";
 payAdjSetKind("tip");
 const slot=employeeId?document.querySelector(`[data-adj-slot="${CSS.escape(employeeId)}"]`):null;
 if(slot)slot.after(form);else payAdjParkForm();
 form.hidden=false;
 try{form.scrollIntoView({block:"nearest",behavior:"smooth"});}catch(e){}
 document.getElementById("payAdjAmount").focus();
}
function payAdjClose(){const form=document.getElementById("payAdjForm");if(form){form.hidden=true;payAdjParkForm();}}
async function payAdjSave(event){
 event.preventDefault();
 const err=document.getElementById("payAdjError"),save=document.getElementById("payAdjSave");
 const employeeId=document.getElementById("payAdjEmployee").value,date=document.getElementById("payAdjDate").value;
 const amount=parseMoneyInput(document.getElementById("payAdjAmount").value),note=document.getElementById("payAdjNote").value.trim().slice(0,80);
 const person=payScreenEmployees.find(e=>e.id===employeeId);
 err.className="form-error";
 if(!person){err.textContent="Escolha a pessoa.";return;}
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){err.textContent="Escolha o dia.";return;}
 if(!(amount>0)||amount>10000){err.textContent="Digite um valor válido, por exemplo 15,50.";return;}
 if(findPayDay(date+"_"+employeeId)?.paid){err.textContent="Esse dia já foi pago para essa pessoa. Lance em outro dia (por exemplo hoje) ou desfaça o pagamento do dia.";return;}
 const data={date,employeeId,employeeName:person.fullName||"Freelancer",kind:payAdjKind,amount,createdAt:serverTimestamp(),createdBy:auth.currentUser.uid};
 if(note)data.note=note;
 save.disabled=true;
 try{
  await setDoc(doc(collection(db,"pay_adjustments")),data);
  payAdjClose();
  const message=document.getElementById("payMessage");
  const outside=date<document.getElementById("payFrom").value||date>document.getElementById("payTo").value;
  if(message){message.textContent=`✓ ${payAdjKind==="tip"?"Gorjeta":"Desconto"} de ${money(amount)} lançado para ${person.fullName||"Freelancer"} em ${dateLabel(date).slice(0,5)}.`+(outside?" Esse dia está fora do período da tela.":"");message.className="form-error is-success";}
  await loadPayScreen();
 }catch(error){
  console.error("Erro ao lançar gorjeta/desconto:",error);
  err.textContent=error?.code==="permission-denied"?"Não foi possível lançar: o dia pode já estar pago, ou a regra nova do Firestore ainda não foi publicada.":"Não foi possível salvar. Verifique a conexão.";
 }finally{save.disabled=false;}
}
async function payAdjDelete(id){
 let found=null;
 for(const p of payScreenRows)for(const d of p.days){const a=(d.adjustments||[]).find(x=>x.id===id);if(a)found={a,d};}
 if(!found||found.d.paid)return;
 const {a,d}=found,message=document.getElementById("payMessage");
 if(!confirm(`Apagar ${a.kind==="tip"?"a gorjeta":a.kind==="academy"?"o crédito da Academia":"o desconto"} de ${money(a.amount)} de ${d.name} em ${dateLabel(d.date).slice(0,5)}?`))return;
 try{await deleteDoc(doc(db,"pay_adjustments",id));await loadPayScreen();if(message){message.textContent="Lançamento apagado.";message.className="form-error is-success";}}
 catch(error){console.error(error);if(message){message.textContent="Não foi possível apagar (o dia pode já estar pago).";message.className="form-error";}}
}
function bindPayAdjustments(){
 const screen=document.querySelector(".pay-screen"),form=document.getElementById("payAdjForm");if(!screen||!form||screen.dataset.adjBound)return;screen.dataset.adjBound="1";
 screen.addEventListener("click",event=>{
  const open=event.target.closest("[data-adj-open]");if(open){event.preventDefault();payAdjOpen(open.dataset.adjOpen);return;}
  const del=event.target.closest("[data-adj-del]");if(del){event.preventDefault();payAdjDelete(del.dataset.adjDel);return;}
  const kind=event.target.closest("[data-adj-kind]");if(kind){event.preventDefault();payAdjSetKind(kind.dataset.adjKind);}
 });
 form.addEventListener("submit",payAdjSave);
 document.getElementById("payAdjCancel").addEventListener("click",payAdjClose);
}
// --- Histórico de pagamentos: quanto foi pago e quando (pela data em que marcou pago) ---
// Lê daily_payments e goal_bonus_payments pelo paidAt do período; só leituras, sem regra nova.
let payHistoryLoaded=false,payHistoryData=null,payHistKind="all";
function payHistoryTemplate(){
 const panel=document.createElement("div");panel.className="panel pay-screen pay-history";
 panel.innerHTML=`<div class="pay-toolbar"><div class="pay-quick" role="group" aria-label="Período do pagamento"><button class="btn btn-outline" type="button" data-hist-range="month">Este mês</button><button class="btn btn-outline" type="button" data-hist-range="last">Mês passado</button></div><label class="pay-hist-person">Pessoa<select id="payHistPerson"><option value="">Todos</option></select></label><div class="pay-quick pay-hist-kind" role="group" aria-label="O que mostrar"><button class="btn btn-outline is-active" type="button" data-hist-kind="all">Tudo</button><button class="btn btn-outline" type="button" data-hist-kind="tip">Só gorjetas</button><button class="btn btn-outline" type="button" data-hist-kind="deduction">Só descontos</button></div><details class="pay-more"><summary>Outro período</summary><div class="pay-period"><label>Pago de<input id="payHistFrom" type="date"></label><label>até<input id="payHistTo" type="date"></label></div></details></div><div id="payHistSummary" class="pay-summary"></div><div id="payHistList" class="pay-hist-list"><p class="muted">Abra para ver os pagamentos.</p></div><details class="pay-more pay-hist-help"><summary>ⓘ Como funciona</summary><p class="muted">Mostra o que foi marcado como pago na tela Pagar (e o bônus da meta), pela data em que você marcou. Dias pagos juntos no mesmo "Marcar pago" aparecem como um pagamento só. Se desfizer um pagamento, ele sai daqui.</p></details>`;
 return panel;
}
function setPayHistRange(kind){
 const r=historyRange(kind,todayKey());
 document.getElementById("payHistFrom").value=r.from;document.getElementById("payHistTo").value=r.to;
 document.querySelectorAll("[data-hist-range]").forEach(b=>b.classList.toggle("is-active",b.dataset.histRange===kind));
 loadPayHistory();
}
function bindPayHistory(){
 const tab=document.getElementById("payments-tab-history");if(!tab)return;
 payHistoryLoaded=false;payHistoryData=null;payHistKind="all";
 tab.addEventListener("click",()=>{if(!payHistoryLoaded){payHistoryLoaded=true;setPayHistRange("month");}});
 document.querySelectorAll("[data-hist-range]").forEach(b=>b.addEventListener("click",()=>setPayHistRange(b.dataset.histRange)));
 ["payHistFrom","payHistTo"].forEach(id=>document.getElementById(id).addEventListener("change",()=>{document.querySelectorAll("[data-hist-range]").forEach(b=>b.classList.remove("is-active"));loadPayHistory();}));
 document.getElementById("payHistPerson").addEventListener("change",renderPayHistory);
 document.querySelectorAll("[data-hist-kind]").forEach(b=>b.addEventListener("click",()=>{payHistKind=b.dataset.histKind;document.querySelectorAll("[data-hist-kind]").forEach(x=>x.classList.toggle("is-active",x===b));renderPayHistory();}));
}
async function loadPayHistory(){
 const list=document.getElementById("payHistList"),from=document.getElementById("payHistFrom")?.value,to=document.getElementById("payHistTo")?.value;
 if(!list)return;
 if(!from||!to||from>to){list.innerHTML='<p class="form-error">Confira o período.</p>';return;}
 list.innerHTML='<p class="muted">Carregando...</p>';
 try{
  const start=Timestamp.fromDate(saoPauloDayStart(from)),end=Timestamp.fromDate(saoPauloDayStart(addDaysKey(to,1)));
  const [paySnap,bonusSnap,employeeSnap]=await Promise.all([
   getDocs(query(collection(db,"daily_payments"),where("paidAt",">=",start),where("paidAt","<",end))),
   getDocs(query(collection(db,"goal_bonus_payments"),where("paidAt",">=",start),where("paidAt","<",end))),
   payScreenEmployees.length?Promise.resolve(null):getDocs(collection(db,"employees"))
  ]);
  const employees=employeeSnap?employeeSnap.docs.map(d=>({id:d.id,...d.data()})):payScreenEmployees;
  payHistoryData={payments:paySnap.docs.map(d=>d.data()),bonuses:bonusSnap.docs.map(d=>d.data()),names:Object.fromEntries(employees.filter(e=>e.fullName).map(e=>[e.id,e.fullName]))};
  renderPayHistory();
 }catch(error){console.error("Erro no histórico de pagamentos:",error);list.innerHTML='<p class="form-error">Não foi possível carregar o histórico. Verifique a conexão e tente novamente.</p>';}
}
function payHistWeekday(date){const l=new Date(date+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"long",day:"2-digit",month:"2-digit"});return l.charAt(0).toUpperCase()+l.slice(1);}
function payHistItem(it){
 const days=it.days.map(d=>d.date.slice(8,10)+"/"+d.date.slice(5,7));
 const what=it.kind==="bonus"?"🎯 Bônus da meta • "+it.months.map(m=>bonusMonthLabel(m)).join(", "):(it.days.length===1?"1 dia: ":it.days.length+" dias: ")+days.join(", ")+(it.minutes?" • "+clockFormatMinutes(it.minutes):"");
 const parts=[];
 if(it.hourAmount>0)parts.push("horas "+money(it.hourAmount));
 if(it.serviceAmount>0)parts.push("taxa "+money(it.serviceAmount));
 if(it.tipAmount>0)parts.push("gorjeta "+money(it.tipAmount));
 if(it.deductionAmount>0)parts.push("desconto −"+money(it.deductionAmount));
 const detail=it.kind==="days"&&it.days.length>1?`<details class="pay-details"><summary>Ver dias</summary><ul class="pay-days">${it.days.map(d=>`<li class="pay-day"><div class="pay-day-info"><b>${dateLabel(d.date)}</b>${d.minutes?`<small>${clockFormatMinutes(d.minutes)}</small>`:""}</div><div class="pay-day-action"><strong>${money(d.amount)}</strong></div></li>`).join("")}</ul></details>`:"";
 return `<li class="pay-hist-item"><div class="pay-hist-row"><span class="pay-avatar" aria-hidden="true">${escapeHtml(payInitials(it.name))}</span><div class="pay-who"><b>${escapeHtml(it.name)}</b><small>${escapeHtml(what)}</small>${parts.length?`<small>${parts.join(" + ")}</small>`:""}</div><div class="pay-card-total"><strong>${money(it.amount)}</strong><small>às ${escapeHtml(it.paidTime)}</small></div></div>${detail}</li>`;
}
// Extrato consolidado do período: quanto foi de horas, taxa, gorjeta, desconto e bônus.
function payHistExtrato(t){
 const rows=[["Horas",t.hourAmount,""],["Taxa de serviço",t.serviceAmount,""],["Gorjetas",t.tipAmount,"is-tip"],["Descontos",t.deductionAmount,"is-deduction"]];
 if(t.bonusAmount>0)rows.push(["Bônus da meta",t.bonusAmount,""]);
 return `<dl class="pay-hist-extrato">${rows.map(([label,value,cls])=>`<div class="${cls}"><dt>${label}</dt><dd>${cls==="is-deduction"&&value>0?"−":""}${money(value)}</dd></div>`).join("")}</dl>`;
}
function payHistParts(p){
 const parts=[];
 if(p.hourAmount>0)parts.push("horas "+money(p.hourAmount));
 if(p.serviceAmount>0)parts.push("taxa "+money(p.serviceAmount));
 parts.push(`<span class="is-tip">gorjeta ${money(p.tipAmount)}</span>`);
 parts.push(`<span class="is-deduction">desconto ${p.deductionAmount>0?"−":""}${money(p.deductionAmount)}</span>`);
 if(p.bonusAmount>0)parts.push("bônus "+money(p.bonusAmount));
 return parts.join(" • ");
}
// Filtro "Só gorjetas" / "Só descontos": total do período, quem recebeu/teve e em quais dias.
function renderPayHistKind(h,who,summary,list,select){
 const v=adjustmentView(h,payHistKind),tip=v.kind==="tip",label=tip?"gorjetas":"descontos",sign=tip?"":"−",cls=tip?"is-tip":"is-deduction";
 const fmt=a=>(a>0?sign:"")+money(a);
 summary.innerHTML=`<div class="pay-summary-main pay-hist-kind-total ${cls}"><span>Total de ${label}${who?" de "+escapeHtml(who):""}</span><b>${fmt(v.total)}</b><small>${v.days?v.days+(v.days===1?" dia":" dias")+(who?"":" • "+v.people.length+(v.people.length===1?" pessoa":" pessoas")):"Nada no período"}</small></div>`+(!who&&v.people.length?`<div class="pay-hist-people pay-hist-kind-people"><b class="pay-hist-kind-title">Por pessoa</b><ul>${v.people.map(p=>`<li><div class="pay-hist-person-row"><button class="text-button" type="button" data-hist-person="${escapeHtml(p.employeeId)}">${escapeHtml(p.name)}</button><b class="${cls}">${fmt(p.amount)}</b></div><small class="pay-hist-person-parts">${p.days+(p.days===1?" dia":" dias")}</small></li>`).join("")}</ul></div>`:"");
 summary.querySelectorAll("[data-hist-person]").forEach(b=>b.addEventListener("click",()=>{select.value=b.dataset.histPerson;renderPayHistory();}));
 list.innerHTML=v.items.length?v.byDate.map(d=>`<section class="pay-hist-day"><h3><span>Pago ${escapeHtml(payHistWeekday(d.date).toLowerCase())}</span><b class="${cls}">${fmt(d.total)}</b></h3><ul>${d.items.map(it=>`<li class="pay-hist-item"><div class="pay-hist-row"><span class="pay-avatar" aria-hidden="true">${escapeHtml(payInitials(it.name))}</span><div class="pay-who"><b>${escapeHtml(it.name)}</b><small>${it.days.map(x=>escapeHtml(x.date.slice(8,10)+"/"+x.date.slice(5,7))+(it.days.length>1?" "+fmt(x.amount):"")).join(" • ")}</small></div><div class="pay-card-total"><strong class="${cls}">${fmt(it.amount)}</strong></div></div></li>`).join("")}</ul></section>`).join(""):`<p class="pay-empty">Nenhum${tip?"a gorjeta":" desconto"} nos pagamentos deste período.</p>`;
}
function renderPayHistory(){
 const list=document.getElementById("payHistList"),summary=document.getElementById("payHistSummary"),select=document.getElementById("payHistPerson");
 if(!list||!payHistoryData)return;
 const all=buildPayHistory(payHistoryData);
 const chosen=select.value;
 const known=new Map(all.people.map(p=>[p.employeeId,p.name]));
 payScreenEmployees.forEach(e=>{if(e.fullName&&!known.has(e.id)&&e.status!=="inactive")known.set(e.id,e.fullName);});
 if(chosen&&!known.has(chosen))known.set(chosen,select.selectedOptions[0]?.textContent||"Pessoa");
 select.innerHTML=`<option value="">Todos</option>`+[...known].sort((a,b)=>a[1].localeCompare(b[1])).map(([id,name])=>`<option value="${escapeHtml(id)}" ${id===chosen?"selected":""}>${escapeHtml(name)}</option>`).join("");
 const h=chosen?buildPayHistory({...payHistoryData,employeeId:chosen}):all;
 const who=chosen?known.get(chosen):"";
 if(payHistKind!=="all"){renderPayHistKind(h,who,summary,list,select);return;}
 summary.innerHTML=`<div class="pay-summary-main"><span>Total pago${who?" a "+escapeHtml(who):""}</span><b>${money(h.total)}</b><small>${h.count?h.count+(h.count===1?" pagamento":" pagamentos"):"Nenhum pagamento"}</small></div>`+(h.count?payHistExtrato(h.totals):"")+(!chosen&&h.people.length>1?`<details class="pay-hist-people"><summary>Por pessoa (${h.people.length})</summary><ul>${h.people.map(p=>`<li><div class="pay-hist-person-row"><button class="text-button" type="button" data-hist-person="${escapeHtml(p.employeeId)}">${escapeHtml(p.name)}</button><b>${money(p.total)}</b></div><small class="pay-hist-person-parts">${payHistParts(p)}</small></li>`).join("")}</ul></details>`:"");
 summary.querySelectorAll("[data-hist-person]").forEach(b=>b.addEventListener("click",()=>{select.value=b.dataset.histPerson;renderPayHistory();}));
 list.innerHTML=h.count?h.byDate.map(d=>`<section class="pay-hist-day"><h3><span>${escapeHtml(payHistWeekday(d.date))}</span><b>${money(d.total)}</b></h3><ul>${d.items.map(payHistItem).join("")}</ul></section>`).join(""):'<p class="pay-empty">Nenhum pagamento marcado neste período.</p>';
}
function payrollTemplate(view){
 const point=view==="timeclock",title=point?"Ponto":"Pagamentos",subtitle=point?"Confira e corrija as marcações de ponto da equipe.":"Veja quanto pagar a cada pessoa e marque o que já pagou.";
 const tabs=point?[["entries","Conferir e corrigir"],["report","Relatório por período"]]:[["pay","Pagar"],["history","Histórico"],["service","Taxa de serviço"],["rates","Valor da hora"]];
 return `<div class="welcome-row"><div><div class="eyebrow">GESTÃO DA EQUIPE</div><h1>${title}</h1><p class="muted">${subtitle}</p></div></div><div class="ops-tabs-wrap"><div class="ops-tabs" role="tablist" aria-label="Seções de ${title}">${tabs.map(([key,label],index)=>`<button class="ops-tab" type="button" role="tab" id="${view}-tab-${key}" aria-controls="${view}-panel-${key}" aria-selected="${index===0}" tabindex="${index===0?0:-1}" data-ops-tab="${key}">${label}</button>`).join("")}</div><div class="ops-tab-panels" id="opsTabPanels"></div></div><template id="opsSource">${legacyPayrollMarkup()}</template>`;
}
function mountPayrollTabs(view){
 const point=view==="timeclock",source=document.getElementById("opsSource")?.content,host=document.getElementById("opsTabPanels");
 if(!source||!host)return;
 const keys=point?["entries","report"]:["pay","history","service","rates"];
 const panels=new Map(keys.map((key,index)=>{
  const panel=document.createElement("section");panel.className="ops-tab-panel";panel.id=view+"-panel-"+key;panel.setAttribute("role","tabpanel");panel.setAttribute("aria-labelledby",view+"-tab-"+key);panel.hidden=index!==0;host.append(panel);return [key,panel];
 }));
 const move=(selector,key)=>{const node=source.querySelector(selector);if(node)panels.get(key).append(node);return node;};
 if(point){
  const clockPanel=source.querySelector("#timeClockAdminList")?.closest(".panel");
  if(clockPanel)panels.get("entries").append(clockPanel);
  panels.get("report").append(clockReportTemplate());
 }else{
  panels.get("pay").append(payScreenTemplate());
  panels.get("history").append(payHistoryTemplate());
  const service=source.querySelector("#serviceForm")?.closest(".panel");if(service)panels.get("service").append(service);
  const serviceHistory=source.querySelector("#serviceHistory")?.closest(".panel");if(serviceHistory)panels.get("service").append(serviceHistory);
  const rates=source.querySelector("#payrollRates")?.closest(".panel");if(rates)panels.get("rates").append(rates);
 }
 document.querySelectorAll(".ops-tabs").forEach(tablist=>{
  const buttons=[...tablist.querySelectorAll('[role="tab"]')];
  const activate=(button,focus=false)=>{buttons.forEach(tab=>{const selected=tab===button;tab.setAttribute("aria-selected",String(selected));tab.tabIndex=selected?0:-1;const panel=document.getElementById(tab.getAttribute("aria-controls"));if(panel)panel.hidden=!selected;});if(focus)button.focus();};
  buttons.forEach((button,index)=>{
   button.addEventListener("click",()=>activate(button));
   button.addEventListener("keydown",event=>{let next=null;if(event.key==="ArrowRight")next=(index+1)%buttons.length;else if(event.key==="ArrowLeft")next=(index+buttons.length-1)%buttons.length;else if(event.key==="Home")next=0;else if(event.key==="End")next=buttons.length-1;if(next!==null){event.preventDefault();activate(buttons[next],true);}});
  });
 });
}
function clockReportTemplate(){
 const today=todayKey(),monthStart=today.slice(0,8)+"01";
 const panel=document.createElement("div");panel.className="panel";panel.innerHTML=`<div class="panel-heading"><div><div class="eyebrow">CONFERÊNCIA DE MARCAÇÕES</div><h2>Relatório de ponto</h2></div></div><div class="clock-report-fields"><label>De<input id="clockReportFrom" type="date" value="${monthStart}"></label><label>Até<input id="clockReportTo" type="date" value="${today}"></label><label>Freelancer<select id="clockReportEmployee"><option value="">Todos</option></select></label><button class="btn btn-dark" id="generateClockReport" type="button">Gerar relatório</button></div><div id="clockReportResults"><p class="muted">Escolha o período e gere o relatório.</p></div>`;
 return panel;
}
async function loadClockReport(){
 const target=document.getElementById("clockReportResults"),from=document.getElementById("clockReportFrom")?.value,to=document.getElementById("clockReportTo")?.value,employeeId=document.getElementById("clockReportEmployee")?.value||"";
 if(!target)return;
 if(!from||!to||from>to){target.innerHTML='<p class="form-error">Confira o intervalo informado.</p>';return;}
 target.innerHTML='<p class="muted">Gerando relatório...</p>';
 try{
  const snap=await getDocs(clockEntriesRangeQuery(from,to)),rows=snap.docs.map(item=>({id:item.id,...item.data()})).filter(entry=>{const day=clockEntryDayKey(entry.entryAt);return day>=from&&day<=to&&(!employeeId||(entry.employeeId||entry.uid)===employeeId);}).sort((a,b)=>(a.entryAt?.toMillis?.()||0)-(b.entryAt?.toMillis?.()||0));
  const minutes=rows.reduce((sum,entry)=>sum+(entry.exitAt?clockDurationMinutes(entry.entryAt,entry.exitAt)||0:0),0);
  const body=rows.map(entry=>{const entryDay=clockEntryDayKey(entry.entryAt),exitDay=entry.exitAt?clockEntryDayKey(entry.exitAt):"",exit=entry.exitAt?(exitDay!==entryDay?dateLabel(exitDay)+" "+clockTimeLabel(entry.exitAt):clockTimeLabel(entry.exitAt)):"Em aberto";return `<tr><td>${dateLabel(entryDay)}</td><td>${escapeHtml(entry.employeeName||"Freelancer")}</td><td>${clockTimeLabel(entry.entryAt)}</td><td>${exit}</td><td>${entry.exitAt?clockDuration(entry.entryAt,entry.exitAt):"Em andamento"}</td></tr>`;}).join("");
  target.innerHTML=rows.length?`<div class="clock-report-summary">${rows.length} marcação(ões) • ${clockFormatMinutes(minutes)} encerradas <button class="btn btn-outline" id="downloadClockReportCsv" type="button">Baixar planilha (CSV)</button></div><div class="table-scroll"><table class="clock-report-table"><thead><tr><th>Data do turno</th><th>Freelancer</th><th>Entrada</th><th>Saída</th><th>Total</th></tr></thead><tbody>${body}</tbody></table></div>`:'<p class="muted">Nenhuma marcação encontrada nesse intervalo.</p>';
  document.getElementById("downloadClockReportCsv")?.addEventListener("click",()=>downloadClockReportCsv(rows,from,to));
 }catch(error){console.error(error);target.innerHTML='<p class="form-error">Não foi possível gerar o relatório de ponto.</p>';}
}
// Planilha do relatório: ";" e BOM para abrir certo no Excel em português.
function downloadClockReportCsv(rows,from,to){
 const cell=value=>{const text=String(value??"");return /[";\n]/.test(text)?'"'+text.replace(/"/g,'""')+'"':text;};
 const lines=[["Data do turno","Freelancer","Entrada","Data da saída","Saída","Horas (decimal)","Total"]];
 rows.forEach(entry=>{const entryDay=clockEntryDayKey(entry.entryAt),exitDay=entry.exitAt?clockEntryDayKey(entry.exitAt):"",mins=entry.exitAt?clockDurationMinutes(entry.entryAt,entry.exitAt)||0:0;
  lines.push([dateLabel(entryDay),entry.employeeName||"Freelancer",clockTimeLabel(entry.entryAt),exitDay?dateLabel(exitDay):"",entry.exitAt?clockTimeLabel(entry.exitAt):"Em aberto",entry.exitAt?(mins/60).toFixed(2).replace(".",","):"",entry.exitAt?clockFormatMinutes(mins):""]);});
 const blob=new Blob(["\ufeff"+lines.map(line=>line.map(cell).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=`ponto-${from}-a-${to}.csv`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function selectedServiceWorkers(){return serviceRecipients.filter(r=>r.selected);}
function servicePercentValue(){return normalizePayoutPercent(document.getElementById("servicePercent")?.value);}
// Percentual padrão = o da última noite lançada (noites antigas = 100%). Uma leitura só.
async function loadDefaultServicePercent(){
 if(serviceDefaultPercent!==null)return serviceDefaultPercent;
 try{const snap=await getDocs(query(collection(db,"service_nights"),orderBy("date","desc"),limit(1)));serviceDefaultPercent=snap.empty?100:serviceNightPercent(snap.docs[0].data());serviceDefaultMethod=snap.empty?"equal":serviceNightMethod(snap.docs[0].data());}
 catch(error){console.warn("RH Città - percentual padrão da taxa:",error);serviceDefaultPercent=100;}
 return serviceDefaultPercent;
}
async function ensureServiceTeam(){
 if(serviceTeam.length)return serviceTeam;
 try{const snap=await getDocs(collection(db,"employees"));serviceTeam=snap.docs.map(d=>({uid:d.id,...d.data()})).filter(p=>p.status==="active").sort((a,b)=>(a.fullName||"").localeCompare(b.fullName||""));}
 catch(error){console.warn("RH Città - equipe para a taxa:",error);}
 return serviceTeam;
}
function syncServiceMethodChips(){
 document.querySelectorAll("[data-service-method]").forEach(b=>{const on=b.dataset.serviceMethod===serviceMethod;b.classList.toggle("selected",on);b.setAttribute("aria-pressed",String(on));b.disabled=serviceNightLocked;});
}
function serviceRecipientMinutes(uid){return serviceDayMinutes.get(uid)||0;}
// Parcelas da noite conforme a forma escolhida. Em "por horas", quem não tem horas fica em skipped.
function computeServiceShares(payout,workers){
 if(serviceMethod==="hours")return buildHourlyServiceShares(payout,workers.map(w=>({uid:w.uid,name:w.name,minutes:serviceRecipientMinutes(w.uid)})));
 return {shares:buildDailyServiceShares(payout,workers),skipped:[],totalMinutes:0};
}
function serviceHoursReady(workers){return serviceMethod!=="hours"||workers.some(w=>serviceRecipientMinutes(w.uid)>0);}
function syncServicePercentChips(){
 syncServiceMethodChips();
 const value=servicePercentValue();
 document.querySelectorAll("[data-service-percent]").forEach(b=>{const on=Number(b.dataset.servicePercent)===value;b.classList.toggle("selected",on);b.setAttribute("aria-pressed",String(on));b.disabled=serviceNightLocked;});
}
function renderServiceRecipients(){
 const target=document.getElementById("serviceTeamButtons");if(!target)return;
 target.innerHTML=serviceRecipients.length?serviceRecipients.map(r=>`<button type="button" class="employee-choice ${r.selected?"selected":""}" data-service-recipient="${escapeHtml(r.uid)}" aria-pressed="${r.selected}" ${serviceNightLocked?"disabled":""}>${r.selected?"✓ ":""}${escapeHtml(r.name)}${serviceMethod==="hours"&&serviceRecipientMinutes(r.uid)>0?` <small>${formatShareHours(serviceRecipientMinutes(r.uid))}</small>`:""}${r.worked?"":' <small>(sem ponto)</small>'}</button>`).join(""):'<p class="muted">Ninguém com ponto fechado nesta data. Se alguém deve receber, adicione abaixo.</p>';
 const select=document.getElementById("serviceAddPerson");
 if(select){const have=new Set(serviceRecipients.map(r=>r.uid)),options=serviceTeam.filter(p=>!have.has(p.uid));select.innerHTML='<option value="">Escolher pessoa...</option>'+options.map(p=>`<option value="${escapeHtml(p.uid)}">${escapeHtml(p.fullName||"Freelancer")}</option>`).join("");select.disabled=serviceNightLocked||!options.length;}
 const button=document.getElementById("saveServiceBtn");if(button)button.disabled=serviceNightLocked||!selectedServiceWorkers().length||!serviceHoursReady(selectedServiceWorkers());
 const percentInput=document.getElementById("servicePercent");if(percentInput)percentInput.disabled=serviceNightLocked;
 updateServicePreview();
}
function toggleServiceRecipient(uid){
 if(serviceNightLocked)return;
 const r=serviceRecipients.find(x=>x.uid===uid);if(!r)return;
 r.selected=!r.selected;renderServiceRecipients();
}
function addServiceRecipient(uid){
 if(!uid||serviceNightLocked)return;
 const person=serviceTeam.find(p=>p.uid===uid);if(!person)return;
 const existing=serviceRecipients.find(r=>r.uid===uid);
 if(existing)existing.selected=true;
 else{const added={uid,name:person.fullName||"Freelancer"};serviceAddedRecipients.push(added);serviceRecipients.push({...added,worked:false,selected:true});serviceRecipients.sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"));}
 renderServiceRecipients();
}
function renderServiceOpenWarning(date){
 const box=document.getElementById("serviceOpenWarning");if(!box)return;
 if(!serviceOpenShifts.length){box.innerHTML="";return;}
 box.innerHTML=`<div class="status-panel service-open-panel"><span class="status-dot"></span><div><b>${serviceOpenShifts.length===1?"1 pessoa está":serviceOpenShifts.length+" pessoas estão"} com a saída em aberto e fica${serviceOpenShifts.length===1?"":"m"} fora do rateio</b>${serviceOpenShifts.map(x=>`<div class="service-open-row"><span>${escapeHtml(x.name)} • entrou ${escapeHtml(x.entry)}</span><button class="btn btn-outline btn-small" type="button" data-fix-open-exit="${escapeHtml(x.id)}" data-fix-date="${escapeHtml(date)}">Registrar saída</button></div>`).join("")}</div></div>`;
}
// Leva ao Ponto do dia já com o formulário de saída aberto para aquela marcação.
function openExitFix(entryId,date){
 pendingExitFixId=entryId;navigate("timeclock");
 const filter=document.getElementById("clockDayFilter");if(filter&&date){filter.value=date;loadTimeClockAdmin();}
}
function updateServicePreview(){
 const amount=Number(document.getElementById("serviceAmount")?.value)||0,percent=servicePercentValue(),workers=selectedServiceWorkers(),preview=document.getElementById("servicePreview"),count=document.getElementById("serviceSelectedCount");
 syncServicePercentChips();
 if(!preview)return;if(count)count.textContent=workers.length+` de ${serviceRecipients.length} recebe${workers.length===1?"":"m"}`;
 const payout=servicePayoutAmount(amount,percent);
 const saveBtn=document.getElementById("saveServiceBtn");if(saveBtn&&!serviceNightLocked)saveBtn.disabled=!workers.length||!serviceHoursReady(workers);
 if(amount&&percent&&workers.length&&!serviceHoursReady(workers)){preview.innerHTML='<p class="muted">Ninguém marcado tem horas no ponto nesta data. Use "Igual para todos" ou registre o ponto antes.</p>';return;}
 if(!amount||!percent||!workers.length||payout<=0){preview.innerHTML=`<p class="muted">${!percent&&amount?"Escolha quanto da taxa vai para a equipe (1 a 100%).":!workers.length&&amount?"Marque pelo menos uma pessoa para receber.":"Informe o valor e o percentual para ver quanto cada um recebe."}</p>`;return;}
 const {shares,skipped,totalMinutes}=computeServiceShares(payout,workers),share=payout/shares.length,byHours=serviceMethod==="hours";
 const methodRow=byHours?`<div class="service-total"><span>${shares.length} ${shares.length===1?"pessoa":"pessoas"} • por horas (${formatShareHours(totalMinutes)} no total)</span><b>${money(totalMinutes?payout/(totalMinutes/60):0)}/h</b></div>`:`<div class="service-total"><span>${workers.length} ${workers.length===1?"pessoa":"pessoas"} • divisão igual</span><b>${money(share)} cada</b></div>`;
 const skippedNote=skipped.length?`<p class="muted service-skipped">Sem horas no ponto, fica${skipped.length===1?"":"m"} fora: ${escapeHtml(skipped.map(x=>x.name).join(", "))}.</p>`:"";
 preview.innerHTML=`<div class="service-total"><span>Taxa captada na noite (10%)</span><b>${money(amount)}</b></div><div class="service-total"><span>Para a equipe (${percent.toLocaleString("pt-BR")}%)</span><b>${money(payout)}</b></div>${percent<100?`<div class="service-total"><span>Fica com a casa</span><b>${money(amount-payout)}</b></div>`:""}${methodRow}<div class="service-shares">${shares.map(w=>`<div><span>${escapeHtml(w.name)}${byHours?` <small>${formatShareHours(w.minutes)}</small>`:""}</span><b>${money(w.amount)}</b></div>`).join("")}</div>${skippedNote}`;
}
async function loadServiceTeamForDate(){
 const target=document.getElementById("serviceTeamButtons"),date=document.getElementById("serviceDate")?.value;if(!target||!date)return;
 target.innerHTML='<p class="muted">Consultando registros de trabalho...</p>';serviceDayWorkers=[];serviceDayMinutes=new Map();serviceOpenShifts=[];renderServiceOpenWarning(date);
 try{
  const [clockSnap,payrollSnap,existingSnap,defaultPercent]=await Promise.all([getDocs(clockEntriesRangeQuery(date,date)),getDocs(query(collection(db,"payroll_entries"),where("date","==",date))),getDocs(query(collection(db,"service_nights"),where("date","==",date))),loadDefaultServicePercent(),ensureServiceTeam()]);
  const workers=new Map();
  const minutes=new Map();
  clockSnap.docs.forEach(d=>{const x=d.data();if(x.entryAt&&x.exitAt&&clockDateParts(x.entryAt)===date&&x.employeeId){workers.set(x.employeeId,{uid:x.employeeId,name:x.employeeName||"Freelancer"});minutes.set(x.employeeId,(minutes.get(x.employeeId)||0)+(clockDurationMinutes(x.entryAt,x.exitAt)||0));}});
  // Quem está com a saída em aberto não entra no rateio: avisa em vez de deixar a pessoa de fora calada.
  serviceOpenShifts=clockSnap.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.entryAt&&!x.exitAt&&clockDateParts(x.entryAt)===date&&x.employeeId&&!workers.has(x.employeeId)).map(x=>({id:x.id,employeeId:x.employeeId,name:x.employeeName||"Freelancer",entry:clockTimeLabel(x.entryAt)}));
  renderServiceOpenWarning(date);
  payrollSnap.docs.forEach(d=>{const x=d.data();if(x.date===date&&["approved","paid"].includes(x.status)&&x.uid){workers.set(x.uid,{uid:x.uid,name:x.employeeName||"Freelancer"});if(!minutes.has(x.uid))minutes.set(x.uid,Math.round((Number(x.hours)||0)*60));}});
  serviceDayMinutes=minutes;
  serviceDayWorkers=[...workers.values()].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"));
  serviceNightExisting=existingSnap.empty?null:{id:existingSnap.docs[0].id,...existingSnap.docs[0].data()};
  let paidNames=[];
  if(serviceNightExisting){const uids=new Set([...(serviceNightExisting.participants||[]).map(p=>p.uid),...serviceDayWorkers.map(p=>p.uid)]);const paySnap=await getDocs(query(collection(db,"daily_payments"),where("date","==",date)));paidNames=paySnap.docs.map(d=>d.data()).filter(x=>x.status==="paid"&&uids.has(x.employeeId)).map(x=>x.employeeName||"Freelancer");}
  serviceNightLocked=paidNames.length>0;
  serviceRecipients=buildRecipientChoices({workers:serviceDayWorkers,existing:serviceNightExisting,added:serviceAddedRecipients});
  const percentInput=document.getElementById("servicePercent");
  if(percentInput&&(serviceNightExisting||!percentInput.value))percentInput.value=serviceNightExisting?serviceNightPercent(serviceNightExisting):defaultPercent;
  if(serviceNightExisting)serviceMethod=serviceNightMethod(serviceNightExisting);else if(!serviceMethodTouched)serviceMethod=serviceDefaultMethod;
  const note=document.getElementById("serviceCorrectionNote");
  if(note)note.innerHTML=!serviceNightExisting?"":serviceNightLocked?`<p class="muted">Taxa desta data já salva (${money(serviceNightCollected(serviceNightExisting))}, ${serviceNightPercent(serviceNightExisting).toLocaleString("pt-BR")}% para a equipe, ${serviceNightMethod(serviceNightExisting)==="hours"?"por horas":"divisão igual"}). Não dá para corrigir porque já foi pago: ${escapeHtml(paidNames.join(", "))}. Para corrigir, desfaça o pagamento em Pagar.</p>`:`<p class="muted">Taxa desta data já salva (${money(serviceNightCollected(serviceNightExisting))}, ${serviceNightPercent(serviceNightExisting).toLocaleString("pt-BR")}% para a equipe, ${serviceNightMethod(serviceNightExisting)==="hours"?"por horas":"divisão igual"}). Ninguém recebeu ainda, então você pode corrigir o valor, o percentual, a forma de dividir e quem recebe. A versão anterior fica no histórico.</p>`;
  const amountInput=document.getElementById("serviceAmount");if(serviceNightExisting&&amountInput&&!amountInput.value)amountInput.value=Number(serviceNightCollected(serviceNightExisting)).toFixed(2);
  const button=document.getElementById("saveServiceBtn");if(button){button.textContent=!serviceNightExisting?"Salvar fechamento da noite":serviceNightLocked?"Taxa desta data já paga":"Corrigir taxa desta data";}
  renderServiceRecipients();
 }catch(error){console.error(error);target.innerHTML='<p class="form-error">Não foi possível consultar quem trabalhou nesta data.</p>';serviceDayWorkers=[];serviceRecipients=[];updateServicePreview();}
}
async function saveServiceNight(event){
 event.preventDefault();const button=document.getElementById("saveServiceBtn"),error=document.getElementById("serviceError"),date=document.getElementById("serviceDate").value,amount=Number(document.getElementById("serviceAmount").value),percent=servicePercentValue(),workers=selectedServiceWorkers();
 error.textContent="";
 if(!date||!Number.isFinite(amount)||amount<=0){error.textContent="Informe a data e o valor da taxa captada.";return;}
 if(!percent){error.textContent="Informe quanto da taxa vai para a equipe (de 1 a 100%).";return;}
 if(!workers.length){error.textContent="Marque pelo menos uma pessoa para receber a taxa.";return;}
 if(!serviceHoursReady(workers)){error.textContent="Ninguém marcado tem horas no ponto. Use \"Igual para todos\" ou registre o ponto antes.";return;}
 const payout=servicePayoutAmount(amount,percent);
 if(payout<=0){error.textContent="O valor para a equipe ficou zerado. Confira o valor e o percentual.";return;}
 const correcting=Boolean(serviceNightExisting&&serviceNightExisting.date===date);
 if(serviceOpenShifts.length&&!confirm("Atenção: "+serviceOpenShifts.map(x=>x.name).join(", ")+(serviceOpenShifts.length===1?" está":" estão")+" com a saída em aberto e vai ficar FORA do rateio.\n\nO melhor é registrar a saída antes. Salvar mesmo assim?"))return;
 if(serviceMethod==="hours"){const sk=workers.filter(w=>!(serviceRecipientMinutes(w.uid)>0));if(sk.length&&!confirm(sk.map(x=>x.name).join(", ")+(sk.length===1?" não tem":" não têm")+" horas no ponto nesta noite e fica"+(sk.length===1?"":"m")+" FORA da divisão por horas.\n\nSalvar mesmo assim?"))return;}
 if(correcting&&!confirm("Corrigir a taxa desta data? A versão anterior fica guardada no histórico."))return;
 button.disabled=true;button.textContent="Salvando...";
 try{
  if((await getDoc(doc(db,"payroll_closures",date.slice(0,7)))).exists())throw new Error("Esta competência já foi fechada. O snapshot histórico foi preservado.");
  const method=serviceMethod==="hours"?"hours":"equal",{shares,skipped}=computeServiceShares(payout,workers),ref=doc(db,"service_nights",correcting&&serviceNightExisting.id?serviceNightExisting.id:date),total=Number(shares.reduce((sum,item)=>sum+item.amount,0).toFixed(2));
  if(!correcting){
   const old=await getDocs(query(collection(db,"service_nights"),where("date","==",date)));
   if(!old.empty)throw new Error("O fechamento da taxa de serviço desta data já existe. Recarregue a data para corrigir.");
   const payload={date,totalAmount:total,collectedAmount:Number(amount.toFixed(2)),payoutPercent:percent,distributionMethod:method,participantCount:shares.length,participants:shares,createdAt:serverTimestamp(),createdBy:auth.currentUser.uid};
   await runTransaction(db,async transaction=>{const prior=await transaction.get(ref);if(prior.exists())throw new Error("O fechamento desta data já existe e foi preservado.");transaction.set(ref,payload);shares.forEach(share=>transaction.set(doc(db,"service_shares",serviceShareId(date,share.uid)),serviceSharePayload(date,share)));});
  }else{
   const paySnap=await getDocs(query(collection(db,"daily_payments"),where("date","==",date)));
   const prior=(await getDoc(ref)).data()||serviceNightExisting,uids=new Set([...(prior.participants||[]).map(p=>p.uid),...shares.map(p=>p.uid)]);
   const paid=paySnap.docs.map(d=>d.data()).filter(x=>x.status==="paid"&&uids.has(x.employeeId));
   if(paid.length)throw new Error("Já foi pago para "+paid.map(x=>x.employeeName||"Freelancer").join(", ")+". Desfaça o pagamento antes de corrigir a taxa.");
   const history=[...(Array.isArray(prior.history)?prior.history:[]),{totalAmount:Number(prior.totalAmount)||0,collectedAmount:serviceNightCollected(prior),payoutPercent:serviceNightPercent(prior),distributionMethod:serviceNightMethod(prior),participantCount:prior.participantCount||(prior.participants||[]).length,participants:prior.participants||[],changedAt:new Date().toISOString(),changedBy:auth.currentUser.uid}];
   const keep=new Set(shares.map(p=>p.uid)),batch=writeBatch(db);
   batch.set(ref,{date,totalAmount:total,collectedAmount:Number(amount.toFixed(2)),payoutPercent:percent,distributionMethod:method,participantCount:shares.length,participants:shares,history,createdAt:prior.createdAt||serverTimestamp(),createdBy:prior.createdBy||auth.currentUser.uid,updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid});
   shares.forEach(share=>batch.set(doc(db,"service_shares",serviceShareId(date,share.uid)),serviceSharePayload(date,share)));
   (prior.participants||[]).forEach(p=>{if(p?.uid&&!keep.has(p.uid))batch.delete(doc(db,"service_shares",serviceShareId(date,p.uid)));});
   await batch.commit();
  }
  document.getElementById("serviceForm").reset();document.getElementById("serviceDate").value=date;document.getElementById("serviceAmount").value="";document.getElementById("servicePercent").value=percent;serviceDefaultPercent=percent;serviceDefaultMethod=method;serviceAddedRecipients=[];updateServicePreview();await loadServiceHistory();
  await syncGoalRealizedFromService(date.slice(0,7));
  if(document.getElementById("payList"))loadPayScreen();
 }catch(err){console.error(err);error.textContent=err.message||"Não foi possível salvar. Verifique as regras do Firestore.";}
 finally{button.disabled=false;await loadServiceTeamForDate();}
}
// Parcela individual da taxa (uma por pessoa e noite): o colaborador lê só a própria
// em "Meus ganhos", sem enxergar a noite inteira (service_nights continua só do RH).
function serviceShareId(date,employeeId){return date+"_"+employeeId;}
function serviceSharePayload(date,share){return {date,employeeId:share.uid,amount:Number(share.amount)||0,createdAt:serverTimestamp()};}
// Noites salvas antes das parcelas individuais existirem: cria as que faltam.
async function backfillServiceShares(nights){
 try{
  const existing=new Set((await getDocs(collection(db,"service_shares"))).docs.map(d=>d.id));
  const missing=[];
  nights.forEach(n=>(n.participants||[]).forEach(p=>{if(n.date&&p?.uid&&!existing.has(serviceShareId(n.date,p.uid)))missing.push([n.date,p]);}));
  for(let i=0;i<missing.length;i+=400){const batch=writeBatch(db);missing.slice(i,i+400).forEach(([date,p])=>batch.set(doc(db,"service_shares",serviceShareId(date,p.uid)),serviceSharePayload(date,p)));await batch.commit();}
 }catch(error){console.warn("RH Città - não foi possível criar as parcelas individuais da taxa:",error);}
}
async function loadServiceHistory(){
 const target=document.getElementById("serviceHistory");if(!target)return;
 try{const snap=await getDocs(collection(db,"service_nights"));const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.date||"").localeCompare(a.date||""));backfillServiceShares(rows);
 target.innerHTML=rows.length?rows.map(n=>`<article class="service-history-card"><div class="service-history-top"><div><b>${dateLabel(n.date)}</b><small>Taxa ${money(serviceNightCollected(n))} • ${serviceNightPercent(n).toLocaleString("pt-BR")}% para ${n.participantCount||n.participants?.length||0} ${(n.participantCount||n.participants?.length||0)===1?"pessoa":"pessoas"} • ${serviceNightMethod(n)==="hours"?"por horas":"igual"}${n.history?.length?` • corrigida ${n.history.length}x`:""}</small></div><strong>${money(n.totalAmount)}</strong></div><div class="service-shares">${(n.participants||[]).map(p=>`<div><span>${escapeHtml(p.name)}${serviceNightMethod(n)==="hours"&&p.minutes?` <small>${formatShareHours(p.minutes)}</small>`:""}</span><b>${money(p.amount)}</b></div>`).join("")}</div>${n.history?.length?`<details class="service-history-old"><summary>Versões anteriores</summary>${n.history.slice().reverse().map(h=>`<p class="muted">Até ${escapeHtml(new Date(h.changedAt).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"}))}: taxa ${money(serviceNightCollected(h))}, ${serviceNightPercent(h).toLocaleString("pt-BR")}% ${serviceNightMethod(h)==="hours"?"por horas":"igual"} = ${money(h.totalAmount)} para ${h.participantCount||0} pessoas (${escapeHtml((h.participants||[]).map(p=>p.name).join(", "))})</p>`).join("")}</details>`:""}</article>`).join(""):'<p class="muted">Nenhum fechamento registrado ainda.</p>';
 }catch(error){console.error(error);target.innerHTML='<p class="form-error">Não foi possível carregar o histórico.</p>';}
}
let holidayYear=Number(todayKey().slice(0,4));
async function renderHolidayBox(){
 const list=document.getElementById("holidayList"),label=document.getElementById("holidayYear");if(!list)return;
 if(label)label.textContent=String(holidayYear);
 const settings=await loadHolidaySettings();
 list.innerHTML=holidaysForYear(holidayYear,settings).map(h=>`<li class="holiday-item ${h.removed?"is-removed":""}"><span><b>${dateLabel(h.date)}</b> ${escapeHtml(h.name)}${h.custom?' <small class="muted">(adicionado)</small>':""}${h.removed?' <small class="muted">(não conta)</small>':""}</span><button class="text-button" type="button" data-holiday-toggle="${escapeHtml(h.date)}">${h.removed?"Voltar a contar":"Tirar"}</button></li>`).join("")||'<li class="muted">Nenhum feriado.</li>';
}
async function saveHolidaySettings(next,message){
 const msg=document.getElementById("holidayMessage");
 try{await setDoc(doc(db,"app_settings","holidays"),{...normalizeHolidaySettings(next),updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid});await loadHolidaySettings(true);await renderHolidayBox();if(msg){msg.textContent=message;msg.className="form-error is-success";}}
 catch(error){console.error(error);if(msg){msg.textContent="Não foi possível salvar os feriados. Verifique a conexão.";msg.className="form-error";}}
}
function bindHolidayBox(){
 const box=document.getElementById("holidayBox");if(!box||box.dataset.bound)return;box.dataset.bound="1";
 box.querySelectorAll("[data-holiday-year]").forEach(b=>b.addEventListener("click",()=>{holidayYear+=Number(b.dataset.holidayYear);renderHolidayBox();}));
 document.getElementById("holidayList").addEventListener("click",async event=>{
  const btn=event.target.closest("[data-holiday-toggle]");if(!btn)return;btn.disabled=true;
  const date=btn.dataset.holidayToggle,current=await loadHolidaySettings(),custom=current.added.some(h=>h.date===date);
  const next=custom?{added:current.added.filter(h=>h.date!==date),removed:current.removed}
   :current.removed.includes(date)?{added:current.added,removed:current.removed.filter(d=>d!==date)}
   :{added:current.added,removed:current.removed.concat([date])};
  await saveHolidaySettings(next,"Feriados atualizados.");
 });
 document.getElementById("holidayAddForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const date=document.getElementById("holidayDate").value,name=document.getElementById("holidayName").value.trim()||"Feriado";
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
  const current=await loadHolidaySettings();
  await saveHolidaySettings({added:current.added.filter(h=>h.date!==date).concat([{date,name}]),removed:current.removed.filter(d=>d!==date)},"Feriado adicionado: "+dateLabel(date)+".");
  holidayYear=Number(date.slice(0,4));await renderHolidayBox();event.target.reset();
 });
 renderHolidayBox();
}
async function loadPayrollRates(){
 const target=document.getElementById("payrollRates"),select=document.getElementById("hoursWorker");if(!target&&!select)return;
 try{
  const snap=await getDocs(collection(db,"employees"));
  serviceTeam=snap.docs.map(d=>({uid:d.id,...d.data()})).filter(p=>p.status==="active").sort((a,b)=>(a.fullName||"").localeCompare(b.fullName||""));
  if(target){target.innerHTML=serviceTeam.length?serviceTeam.map(p=>{const history=Array.isArray(p.hourlyRateHistory)?p.hourlyRateHistory:[],latest=[...history].sort((a,b)=>b.effectiveFrom.localeCompare(a.effectiveFrom))[0];return `<div class="payroll-rate-row"><b>${escapeHtml(p.fullName||"Freelancer")}</b><label>Valor por hora (R$)<input class="payroll-rate-input" type="number" min="0" step="0.01" data-uid="${escapeHtml(p.uid)}" value="${Number(p.hourlyRate)||""}" placeholder="Definir valor"></label><label>Domingo/feriado (R$)<input class="payroll-special-input" type="number" min="0" step="0.01" data-uid="${escapeHtml(p.uid)}" value="${Number(latest?latest.specialRate:p.specialHourlyRate)||""}" placeholder="Igual ao normal"></label><label>Válido a partir de<input class="payroll-rate-date" type="date" data-uid="${escapeHtml(p.uid)}" value="${escapeHtml(latest?.effectiveFrom||p.hourlyRateEffectiveFrom||"")}" required></label><button class="btn btn-dark save-rate-btn" type="button" data-uid="${escapeHtml(p.uid)}">Salvar</button><small class="muted">Histórico: ${history.length?history.sort((a,b)=>a.effectiveFrom.localeCompare(b.effectiveFrom)).map(x=>`${dateLabel(x.effectiveFrom)} ${money(x.hourlyRate)}${Number(x.specialRate)>0?" (dom/fer "+money(x.specialRate)+")":""}`).join(" • "):"sem datas anteriores registradas"}</small></div>`;}).join(""):'<p class="muted">Nenhum freelancer ativo cadastrado.</p>';target.querySelectorAll(".save-rate-btn").forEach(btn=>btn.addEventListener("click",()=>saveHourlyRate(btn.dataset.uid,btn)));}
  if(select)select.innerHTML='<option value="">Selecione</option>'+serviceTeam.map(p=>`<option value="${escapeHtml(p.uid)}">${escapeHtml(p.fullName||"Freelancer")}</option>`).join("");
 }catch(error){console.error(error);if(target)target.innerHTML='<p class="form-error">Não foi possível carregar os valores por hora.</p>';}
}
async function saveHourlyRate(uid,button){
 const input=[...document.querySelectorAll(".payroll-rate-input")].find(el=>el.dataset.uid===uid),dateInput=[...document.querySelectorAll(".payroll-rate-date")].find(el=>el.dataset.uid===uid),rate=Number(input?.value),effectiveFrom=dateInput?.value,specialInput=[...document.querySelectorAll(".payroll-special-input")].find(el=>el.dataset.uid===uid),specialText=String(specialInput?.value||"").trim(),special=specialText?Number(specialText):0;
 if(!input||!Number.isFinite(rate)||rate<=0){alert("Informe um valor por hora maior que zero.");return;}
 if(!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom||"")){alert("Informe a data em que este valor-hora começa a valer.");return;}
 if(specialText&&(!Number.isFinite(special)||special<=0)){alert("O valor de domingo/feriado precisa ser maior que zero (ou deixe em branco para usar o normal).");return;}
 button.disabled=true;button.textContent="Salvando...";
 try{const person=serviceTeam.find(p=>p.uid===uid),history=Array.isArray(person?.hourlyRateHistory)?[...person.hourlyRateHistory]:[];if(person?.hourlyRateEffectiveFrom&&Number(person.hourlyRate)>0&&!history.some(item=>item.effectiveFrom===person.hourlyRateEffectiveFrom))history.push({effectiveFrom:person.hourlyRateEffectiveFrom,hourlyRate:Number(person.hourlyRate),...(Number(person.specialHourlyRate)>0?{specialRate:Number(person.specialHourlyRate)}:{})});const specialRate=special>0?Number(special.toFixed(2)):null,entry={effectiveFrom,hourlyRate:Number(rate.toFixed(2)),...(specialRate?{specialRate}:{})};const next=history.filter(item=>item.effectiveFrom!==effectiveFrom).concat([entry]).sort((a,b)=>a.effectiveFrom.localeCompare(b.effectiveFrom));await updateDoc(doc(db,"employees",uid),{hourlyRate:entry.hourlyRate,specialHourlyRate:specialRate||deleteField(),hourlyRateEffectiveFrom:effectiveFrom,hourlyRateHistory:next,updatedAt:serverTimestamp()});if(person){person.hourlyRate=entry.hourlyRate;if(specialRate)person.specialHourlyRate=specialRate;else delete person.specialHourlyRate;person.hourlyRateEffectiveFrom=effectiveFrom;person.hourlyRateHistory=next;}await loadPayrollRates();button.textContent="Salvo";}
 catch(error){console.error(error);alert("Não foi possível salvar o valor. Confira as regras do Firestore.");button.textContent="Tentar novamente";}
 finally{button.disabled=false;}
}
function clockDateParts(value){
 const date=value?.toDate?value.toDate():value instanceof Date?value:new Date(value);
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;
}
function bindTimeClockPage(){
 document.getElementById("reloadTimeClock").addEventListener("click",loadTimeClockAdmin);
 document.getElementById("clockDayFilter").value=workDayKeyAt();
 document.getElementById("clockDayFilter").addEventListener("change",loadTimeClockAdmin);
 document.getElementById("enableClockNotifications").addEventListener("click",enableClockBrowserNotifications);
 document.getElementById("clockAdminNotice").addEventListener("click",event=>{if(event.target.closest("[data-dismiss-clock-notice]"))event.currentTarget.hidden=true;});
 document.getElementById("forgotEntryDate").value=workDayKeyAt();syncForgotExitDate(true);
 document.getElementById("addForgottenShift").addEventListener("click",showForgottenShiftForm);
 document.getElementById("forgotEntryDate").addEventListener("change",()=>{syncForgotExitDate();suggestForgotNextDay();});
 document.getElementById("forgotExitDate").addEventListener("change",updateForgotExitShortcuts);
 document.getElementById("forgotEntryTime").addEventListener("change",suggestForgotNextDay);
 document.getElementById("forgotExitTime").addEventListener("change",suggestForgotNextDay);
 document.getElementById("forgotExitSameDay").addEventListener("click",()=>setForgotExitDay(false));
 document.getElementById("forgotExitNextDay").addEventListener("click",()=>setForgotExitDay(true));
 document.getElementById("manualClockEntryForm").addEventListener("submit",saveForgottenClockEntry);
 document.getElementById("cancelForgottenEntry").addEventListener("click",()=>document.getElementById("manualClockEntryForm").hidden=true);
 document.getElementById("adjustClockEntryForm").addEventListener("submit",saveAdjustedClockEntry);
 document.getElementById("cancelAdjustedClock").addEventListener("click",()=>document.getElementById("adjustClockEntryForm").hidden=true);
 document.getElementById("adjustClockExitForm").addEventListener("submit",saveAdjustedClockExit);
 document.getElementById("cancelAdjustedClockExit").addEventListener("click",()=>document.getElementById("adjustClockExitForm").hidden=true);
 document.getElementById("generateClockReport").addEventListener("click",loadClockReport);
 loadClockEntryEmployees();loadTimeClockAdmin();
}
function bindPaymentsPage(){
 bindPayScreen();bindServiceForm();bindPayHistory();
 document.getElementById("reloadServiceHistory").addEventListener("click",loadServiceHistory);
 loadServiceHistory();loadPayrollRates();bindHolidayBox();
}
function bindServiceForm(){
 document.getElementById("serviceDate").value=workDayKeyAt();
 document.getElementById("serviceDate").addEventListener("change",()=>{document.getElementById("serviceAmount").value="";document.getElementById("servicePercent").value="";serviceAddedRecipients=[];serviceMethodTouched=false;loadServiceTeamForDate();});
 document.getElementById("serviceMethodChips").addEventListener("click",event=>{const b=event.target.closest("[data-service-method]");if(!b||serviceNightLocked)return;serviceMethod=b.dataset.serviceMethod==="hours"?"hours":"equal";serviceMethodTouched=true;renderServiceRecipients();});
 document.getElementById("servicePercent").addEventListener("input",updateServicePreview);
 document.getElementById("servicePercentChips").addEventListener("click",event=>{const b=event.target.closest("[data-service-percent]");if(!b||serviceNightLocked)return;document.getElementById("servicePercent").value=b.dataset.servicePercent;updateServicePreview();});
 document.getElementById("serviceTeamButtons").addEventListener("click",event=>{const b=event.target.closest("[data-service-recipient]");if(b)toggleServiceRecipient(b.dataset.serviceRecipient);});
 document.getElementById("serviceAddPerson").addEventListener("change",event=>{addServiceRecipient(event.target.value);event.target.value="";});
 document.getElementById("serviceForm").addEventListener("submit",saveServiceNight);
 document.getElementById("serviceOpenWarning").addEventListener("click",event=>{const b=event.target.closest("[data-fix-open-exit]");if(b)openExitFix(b.dataset.fixOpenExit,b.dataset.fixDate);});
 document.getElementById("serviceAmount").addEventListener("input",updateServicePreview);
 loadServiceTeamForDate();
}

function feedbackTemplate(){return `<div class="welcome-row"><div><div class="eyebrow">ESCUTA DA EQUIPE</div><h1>Sugestões e reclamações</h1><p class="muted">Mensagens enviadas pelos colaboradores, visíveis somente à administração.</p></div><button class="btn btn-outline" id="refreshFeedback" type="button">Atualizar</button></div><div class="panel"><div id="feedbackList"><p class="muted">Carregando manifestações...</p></div></div>`;}
async function loadFeedback(){
 const target=document.getElementById("feedbackList");if(!target)return;
 try{
  const snap=await getDocs(collection(db,"employee_feedback"));
  // Remove identificadores de manifestações antigas para que o canal passe a ser anônimo também no histórico.
  // Feito em segundo plano: uma falha aqui não pode esconder a lista de mensagens.
  const legacy=snap.docs.filter(d=>["employeeId","uid","employeeName"].some(key=>Object.prototype.hasOwnProperty.call(d.data(),key)));
  legacy.forEach(d=>updateDoc(d.ref,{employeeId:deleteField(),uid:deleteField(),employeeName:deleteField()}).catch(e=>console.error(e)));
  const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0));
  target.innerHTML=rows.length?rows.map(x=>`<article class="service-history-card"><div class="service-history-top"><div><b>${escapeHtml(x.type==="complaint"?"Reclamação":x.type==="praise"?"Elogio":"Sugestão")}</b><small>${x.createdAt?.toDate?x.createdAt.toDate().toLocaleString("pt-BR"):"Data não disponível"}</small></div><span class="candidate-stage ${x.status==="resolved"?"stage-green":"stage-amber"}">${x.status==="resolved"?"Concluída":"Pendente"}</span></div><p><b>${escapeHtml(x.subject||"Sem assunto")}</b></p><p>${escapeHtml(x.message||"")}</p><div class="candidate-card-bottom"><label>Status<select data-feedback-status="${escapeHtml(x.id)}"><option value="open" ${x.status!=="resolved"?"selected":""}>Pendente</option><option value="resolved" ${x.status==="resolved"?"selected":""}>Concluída</option></select></label></div></article>`).join(""):'<p class="muted">Nenhuma manifestação recebida.</p>';
  target.querySelectorAll("[data-feedback-status]").forEach(el=>el.addEventListener("change",async()=>{try{await updateDoc(doc(db,"employee_feedback",el.dataset.feedbackStatus),{status:el.value,reviewedAt:serverTimestamp(),reviewedBy:auth.currentUser.uid});await loadFeedback();}catch(e){alert("Não foi possível atualizar o status.");console.error(e);}}));
 }catch(e){console.error(e);target.innerHTML='<p class="form-error">Não foi possível carregar as manifestações.</p>';}
}
function bindFeedback(){document.getElementById("refreshFeedback").addEventListener("click",loadFeedback);loadFeedback();}
function pageTemplate(view){
 const pages={
  goals:["ACOMPANHAMENTO COLETIVO","Metas coletivas","Painel geral para toda a equipe acompanhar o objetivo do Città.",""],
  availability:["ESCALA DA EQUIPE","Escala","Organize os turnos dos freelancers aprovados e consulte as indisponibilidades informadas pela equipe.",""],
  recruitment:["NOVOS CONTATOS","Banco de talentos","Organize pessoas em avaliação, contatos e etapas para futuras contratações.","Este banco será independente da equipe de freelancers já aprovada."],
  feedback:["ESCUTA DA EQUIPE","Sugestões e reclamações","Canal reservado para ideias, elogios, reclamações e problemas operacionais.",""],
 };
 const p=pages[view]||pages.goals;
 if(view==="availability")return activeAgendaTemplate();
 if(view==="recruitment")return recruitmentTemplate();
 if(view==="feedback")return feedbackTemplate();
 if(view==="timeclock"||view==="payments")return payrollTemplate(view);
 return `<div class="welcome-row"><div><div class="eyebrow">${p[0]}</div><h1>${p[1]}</h1><p class="muted">${p[2]}</p></div><span class="demo-tag">PRÓXIMA ETAPA</span></div><div class="panel"><div class="empty-state"><span class="empty-symbol">◇</span><b>${p[1]}</b><p>${p[3]}</p></div></div>`;
}
function employeesTemplate(){
 return "<div class='welcome-row'><div><div class='eyebrow'>EQUIPE DO CITTÀ</div><h1>Equipe</h1><p class='muted'>Cadastre freelancers ou aprove quem se cadastrou pelo app. Cadastros novos também aparecem em Hoje.</p></div><span class='demo-tag'>CADASTRO E APROVAÇÃO</span></div><div class='panel'><div class='panel-heading'><div><div class='eyebrow'>CADASTRO INTERNO</div><h2>Novo freelancer</h2></div></div><form id='manualEmployeeForm' class='goal-form'><div class='goal-fields'><label>Nome completo<input id='manualEmployeeName' maxlength='100' required></label><label>Celular / WhatsApp<input id='manualEmployeePhone' type='tel' maxlength='25' placeholder='Opcional'></label><label>E-mail Google (opcional)<input id='manualEmployeeEmail' type='email' maxlength='120'></label><label>Data de admissão<input id='manualEmployeeAdmission' type='date' required></label><label>Aniversário (DD/MM)<input id='manualEmployeeBirthday' maxlength='5' placeholder='DD/MM' pattern='^(0[1-9]|[12][0-9]|3[01])/(0[1-9]|1[0-2])$'></label><label>Chave PIX (opcional)<input id='manualEmployeePix' maxlength='120'></label><label>Valor da hora (R$)<input id='manualEmployeeRate' inputmode='decimal' maxlength='10' required placeholder='Ex.: 15,00'></label></div><p class='form-error' id='manualEmployeeError' role='alert'></p><button class='btn btn-dark' id='saveManualEmployee' type='submit'>Cadastrar freelancer ativo</button></form></div><div class='panel'><div class='panel-heading'><div><div class='eyebrow'>EQUIPE E SOLICITAÇÕES</div><h2>Equipe cadastrada</h2></div><div class='employee-list-actions'><select id='employeeStatusFilter' aria-label='Filtrar colaboradores'><option value='all'>Todos os cadastros</option><option value='active'>Ativos</option><option value='inactive'>Inativos</option><option value='pending'>Pendentes</option><option value='rejected'>Recusados</option></select><button class='btn btn-outline' id='reloadEmployees'>Atualizar lista</button></div></div><div id='employeeList' class='employee-list'><p class='muted'>Carregando cadastros...</p></div></div>";
}
async function saveManualEmployee(event){
 event.preventDefault();if(!currentAdmin)return;
 const form=event.currentTarget,button=document.getElementById("saveManualEmployee"),error=document.getElementById("manualEmployeeError");
 const fullName=document.getElementById("manualEmployeeName").value.trim(),phone=document.getElementById("manualEmployeePhone").value.trim(),email=document.getElementById("manualEmployeeEmail").value.trim().toLowerCase(),admissionDate=document.getElementById("manualEmployeeAdmission").value,birthday=document.getElementById("manualEmployeeBirthday").value.trim(),pixKey=document.getElementById("manualEmployeePix").value.trim(),rate=parseHourlyRate(document.getElementById("manualEmployeeRate").value);
 if(fullName.length<2||!admissionDate){error.textContent="Informe o nome completo e a data de admissão.";return;}
 if(!rate){error.textContent="Informe o valor da hora (maior que zero).";return;}
 if(birthday&&!/^(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[0-2])$/.test(birthday)){error.textContent="Informe o aniversário no formato DD/MM.";return;}
 button.disabled=true;button.textContent="Salvando...";
 try{const ref=doc(collection(db,"employees"));await setDoc(ref,{uid:ref.id,fullName,phone,email,status:"active",birthDate:"",birthday,admissionDate,goalsEligibleAt:Timestamp.fromDate(calculateGoalsEligibleAt(admissionDate)),goalsManualOverride:false,pixKey,...hourlyRateFields(rate,admissionDate),source:"manual",linkedUid:null,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:auth.currentUser.uid});form.reset();error.textContent="Freelancer cadastrado e ativo.";await loadEmployees();}
 catch(err){console.error(err);error.textContent="Não foi possível cadastrar. Verifique as permissões do Firestore.";}
 finally{button.disabled=false;button.textContent="Cadastrar freelancer ativo";}
}
let employeeCache=new Map();
function closeEmployeeEditor(){document.getElementById("employeeEditModal")?.remove();}
function openEmployeeEditor(employeeId){
 const p=employeeCache.get(employeeId);if(!p)return;
 if(p.status==="inactive")getDoc(doc(db,"employee_private",employeeId)).then(snap=>{const reason=snap.exists()?snap.data().deactivationReason:"";const host=document.querySelector("#employeeEditModal .employee-modal");if(reason&&host&&!host.querySelector(".employee-private-note")){const note=document.createElement("p");note.className="muted employee-private-note";note.textContent="Motivo interno do desligamento (só o RH vê): "+reason;host.insertBefore(note,host.querySelector("form"));}}).catch(()=>{});
 closeEmployeeEditor();
 const linked=!!p.linkedUid;
 const modal=document.createElement("div");
 modal.id="employeeEditModal";modal.className="employee-modal-backdrop";
 modal.innerHTML=`<section class="employee-modal" role="dialog" aria-modal="true" aria-labelledby="employeeEditTitle">
  <div class="employee-modal-heading"><div><div class="eyebrow">CADASTRO DO COLABORADOR</div><h2 id="employeeEditTitle">Editar informações</h2><p class="muted">${escapeHtml(p.fullName||"Colaborador")}</p></div><button type="button" class="employee-modal-close" aria-label="Fechar" data-close-employee-edit>×</button></div>
  <form id="employeeEditForm">
   <div class="employee-edit-fields">
    <label>Nome completo<input name="fullName" maxlength="100" required value="${escapeHtml(p.fullName||"")}"></label>
    <label>Celular / WhatsApp<input name="phone" type="tel" maxlength="25" value="${escapeHtml(p.phone||"")}"></label>
    <label>E-mail Google<input name="email" type="email" maxlength="120" ${linked?"disabled":""} value="${escapeHtml(p.email||"")}"></label>
    <label>Data de admissão<input name="admissionDate" type="date" value="${escapeHtml(p.admissionDate||"")}"></label>
    <label>Aniversário (DD/MM)<input name="birthday" maxlength="5" placeholder="DD/MM" pattern="^(0[1-9]|[12][0-9]|3[01])/(0[1-9]|1[0-2])$" value="${escapeHtml(p.birthday||(p.birthDate? p.birthDate.slice(8,10)+"/"+p.birthDate.slice(5,7):""))}"></label>
    <label>Chave PIX<input name="pixKey" maxlength="120" value="${escapeHtml(p.pixKey||"")}"></label>
   </div>
   <fieldset class="employee-roles"><legend>Funções <small>(define as dicas do dia que a pessoa vê)</small></legend>${GAMIFICATION_ROLES.map(r=>`<label><input type="checkbox" name="roles" value="${r.id}" ${normalizeRoles(p.roles).includes(r.id)?"checked":""}> ${r.emoji} ${escapeHtml(r.label)}</label>`).join("")}</fieldset>
   <div class="employee-goal-access">
    <label><input type="checkbox" name="goalsManualOverride" ${p.goalsManualOverride===true?"checked":""}> Liberar visualização das metas antes dos 6 meses</label>
    <small>Após completar 6 meses da admissão, o acesso será automático, mesmo com esta opção desligada.</small>
   </div>
   ${linked?'<p class="employee-edit-note">A conta Google deste colaborador já está vinculada. Para evitar perder o acesso, o e-mail fica bloqueado nesta edição.</p>':""}
   <p class="form-error" id="employeeEditError" role="alert"></p>
   <div class="employee-modal-actions"><button type="button" class="btn btn-outline" data-close-employee-edit>Cancelar</button><button type="submit" class="btn btn-dark" id="saveEmployeeChanges">Salvar alterações</button></div>
  </form>
 </section>`;
 document.body.appendChild(modal);
 modal.addEventListener("click",event=>{if(event.target===modal||event.target.closest("[data-close-employee-edit]"))closeEmployeeEditor();});
 modal.querySelector("#employeeEditForm").addEventListener("submit",event=>saveEmployeeChanges(event,employeeId,linked));
 modal.querySelector('input[name="fullName"]').focus();
}
async function saveEmployeeChanges(event,employeeId,emailLocked){
 event.preventDefault();if(!currentAdmin)return;
 const form=event.currentTarget,button=document.getElementById("saveEmployeeChanges"),error=document.getElementById("employeeEditError");
 const fullName=form.elements.fullName.value.trim(),phone=form.elements.phone.value.trim(),email=emailLocked?employeeCache.get(employeeId)?.email||"":form.elements.email.value.trim().toLowerCase(),admissionDate=form.elements.admissionDate.value,birthday=form.elements.birthday.value.trim(),pixKey=form.elements.pixKey.value.trim(),goalsManualOverride=form.elements.goalsManualOverride.checked;
 const roles=normalizeRoles([...form.querySelectorAll('input[name="roles"]:checked')].map(i=>i.value));
 if(fullName.length<2){error.textContent="Informe o nome completo.";return;}
 if(birthday&&!/^(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[0-2])$/.test(birthday)){error.textContent="Informe o aniversário no formato DD/MM.";return;}
 if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){error.textContent="Informe um e-mail válido.";return;}
 button.disabled=true;button.textContent="Salvando...";
 try{
  if(email&&!emailLocked){const matches=await getDocs(query(collection(db,"employees"),where("email","==",email)));if(matches.docs.some(d=>d.id!==employeeId&&d.data().status!=="pending"))throw new Error("Este e-mail já está cadastrado em outro perfil ativo.");}
  const eligibleDate=calculateGoalsEligibleAt(admissionDate);
  const goalsEligibleAt=eligibleDate?Timestamp.fromDate(eligibleDate):null;
  await updateDoc(doc(db,"employees",employeeId),{fullName,phone,email,admissionDate,birthday,pixKey,roles,goalsEligibleAt,goalsManualOverride,goalsOverrideUpdatedAt:serverTimestamp(),goalsOverrideUpdatedBy:auth.currentUser.uid,updatedAt:serverTimestamp()});
  closeEmployeeEditor();await loadEmployees();
 }catch(err){console.error("Erro ao editar colaborador:",err);error.textContent=err.message||"Não foi possível salvar. Confira as permissões do Firestore.";button.disabled=false;button.textContent="Salvar alterações";}
}
// Cadastros antigos guardavam o motivo do desligamento no próprio documento do colaborador,
// que ele consegue ler. Move esses dados para employee_private (somente RH) uma única vez.
const INTERNAL_EMPLOYEE_FIELDS=["deactivationReason"];
async function moveInternalEmployeeFields(docs){
 const legacy=docs.filter(d=>INTERNAL_EMPLOYEE_FIELDS.some(key=>Object.prototype.hasOwnProperty.call(d.data(),key)));
 for(let i=0;i<legacy.length;i+=200){
  const batch=writeBatch(db);
  legacy.slice(i,i+200).forEach(d=>{
   const data=d.data(),privateData={updatedAt:serverTimestamp()},cleanup={};
   INTERNAL_EMPLOYEE_FIELDS.forEach(key=>{if(Object.prototype.hasOwnProperty.call(data,key)){privateData[key]=data[key];cleanup[key]=deleteField();}});
   batch.set(doc(db,"employee_private",d.id),privateData,{merge:true});
   batch.update(d.ref,cleanup);
  });
  await batch.commit();
 }
}
async function loadEmployees(){
 const target=document.getElementById("employeeList");if(!target)return;target.innerHTML="<p class='muted'>Carregando cadastros...</p>";
 try{const snap=await getDocs(collection(db,"employees"));if(snap.empty){employeeCache.clear();target.innerHTML="<p class='muted'>Nenhum cadastro recebido.</p>";return;}
  const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.status==="pending"?0:1)-(b.status==="pending"?0:1)||((a.fullName||"").localeCompare(b.fullName||"","pt-BR")));
  employeeCache=new Map(rows.map(p=>[p.id,p]));
  // Aceite da política de privacidade (LGPD) da versão atual. Falha aqui não impede a lista.
  let consents=null;
  try{const cs=await getDocs(query(collection(db,"privacy_consents"),where("version","==",PRIVACY_VERSION)));consents=consentsByUid(cs.docs.map(d=>d.data()));}catch(error){console.warn("RH Città - não foi possível ler os aceites de privacidade:",error);}
  const consentLabel=p=>{if(!consents||p.status==="rejected")return "";const c=employeeConsent(p,consents);return c?" • <span class='lgpd-ok'>LGPD ✓"+(c.at?" "+escapeHtml(c.at.toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"})):"")+"</span>":(p.status==="active"?" • <span class='lgpd-pending'>LGPD pendente</span>":"");};
  const rateInput=document.getElementById("manualEmployeeRate");if(rateInput&&!rateInput.value){const sug=suggestedHourlyRate();if(sug)rateInput.value=String(sug).replace(".",",");}
  moveInternalEmployeeFields(snap.docs).catch(error=>console.warn("RH Città - não foi possível mover dados internos:",error));
  const filterValue=document.getElementById("employeeStatusFilter")?.value||"all";
  const visibleRows=filterValue==="all"?rows:rows.filter(p=>p.status===filterValue);
  if(!visibleRows.length){target.innerHTML="<p class='muted'>Nenhum cadastro nesta categoria.</p>";return;}
  target.innerHTML=visibleRows.map(p=>{const status=p.status==="active"?"Ativo":p.status==="inactive"?"Inativo":p.status==="rejected"?"Recusado":"Aguardando aprovação",birthday=p.birthday||(p.birthDate?new Date(p.birthDate+"T12:00:00").toLocaleDateString("pt-BR"):"Não informado"),admission=p.admissionDate?new Date(p.admissionDate+"T12:00:00").toLocaleDateString("pt-BR"):"Admissão não informada",source=p.source==="manual"?"Cadastro manual":p.source==="public_link"?"Link de inscrição":"Cadastro pelo aplicativo";return "<article class='employee-row'><div class='employee-info'><b>"+escapeHtml(p.fullName||"Sem nome")+"</b><small>"+escapeHtml(p.phone||"Telefone não informado")+" • "+escapeHtml(admission)+" • "+escapeHtml(birthday)+"</small><small>"+escapeHtml(p.email||"E-mail não informado")+" • "+source+(p.linkedUid?" • Conta Google vinculada":"")+consentLabel(p)+(normalizeRoles(p.roles).length?" • "+normalizeRoles(p.roles).map(roleLabel).map(escapeHtml).join(", "):"")+(p.status==="active"&&!(Number(p.hourlyRate)>0)?" • <b class='pay-warn'>Sem valor da hora</b>":"")+"</small></div><div class='employee-actions'><span class='employee-status "+(p.status==="active"?"is-active":p.status==="inactive"?"is-inactive":p.status==="rejected"?"is-rejected":"")+"'>"+status+"</span>"+(p.status==="pending"?"<button class='btn btn-dark approve-btn' data-uid='"+escapeHtml(p.id)+"'>Aprovar</button>":"")+"<button class='btn btn-outline edit-employee-btn' data-employee-id='"+escapeHtml(p.id)+"'>Editar</button>"+(p.status==="active"?"<button class='btn btn-outline deactivate-employee-btn' data-employee-id='"+escapeHtml(p.id)+"' type='button'>Inativar</button>":p.status==="inactive"?"<button class='btn btn-outline reactivate-employee-btn' data-employee-id='"+escapeHtml(p.id)+"' type='button'>Reativar</button>":"")+(p.status==="pending"&&!p.linkedUid?"<button class='text-button employee-delete-btn' data-employee-id='"+escapeHtml(p.id)+"' type='button'>Excluir cadastro</button>":"")+"</div></article>";}).join("");
  target.querySelectorAll(".edit-employee-btn").forEach(btn=>btn.addEventListener("click",()=>openEmployeeEditor(btn.dataset.employeeId)));
  target.querySelectorAll(".approve-btn").forEach(btn=>btn.addEventListener("click",()=>approveEmployee(btn.dataset.uid,btn)));
  target.querySelectorAll(".employee-delete-btn").forEach(btn=>btn.addEventListener("click",()=>deletePendingEmployee(btn.dataset.employeeId)));
  target.querySelectorAll(".deactivate-employee-btn").forEach(btn=>btn.addEventListener("click",()=>deactivateEmployee(btn.dataset.employeeId,btn)));
  target.querySelectorAll(".reactivate-employee-btn").forEach(btn=>btn.addEventListener("click",()=>reactivateEmployee(btn.dataset.employeeId,btn)));
 }catch(error){console.error(error);target.innerHTML="<p class='form-error'>Não foi possível carregar os cadastros. Verifique as regras do Firestore.</p>";}
}
async function deactivateEmployee(employeeId,button){
 if(!currentAdmin||!employeeId)return;
 const employee=employeeCache.get(employeeId);
 if(!employee||employee.status!=="active")return;
 const reason=prompt("Motivo interno do desligamento (opcional):","");if(reason===null)return;
 const label=employee.fullName||"este colaborador";
 if(!confirm("Inativar "+label+"? O acesso será bloqueado e as escalas futuras serão canceladas. O histórico será preservado."))return;
 button.disabled=true;button.textContent="Inativando...";
 try{
  const openEntries=await getDocs(query(collection(db,"time_entries"),where("employeeId","==",employeeId),where("exitAt","==",null)));
  if(openEntries.docs.some(d=>!d.data().exitAt))throw new Error("Há um registro de ponto em aberto. Encerre-o no painel Ponto pelo celular antes de inativar o colaborador.");
  const today=todayKey();
  const shifts=await getDocs(query(collection(db,"shifts"),where("uid","==",employeeId)));
  const future=shifts.docs.filter(d=>(d.data().date||"")>=today&&d.data().status!=="cancelled");
  for(let i=0;i<future.length;i+=450){
   const batch=writeBatch(db);
   future.slice(i,i+450).forEach(d=>batch.update(d.ref,{status:"cancelled",cancelledAt:serverTimestamp(),cancelledBy:auth.currentUser.uid,cancellationReason:"Desligamento do colaborador",updatedAt:serverTimestamp()}));
   await batch.commit();
  }
  // O motivo é interno: fica em employee_private (só o RH lê), não no cadastro que o freelancer consegue ler.
  const batch=writeBatch(db);
  batch.update(doc(db,"employees",employeeId),{status:"inactive",inactiveAt:serverTimestamp(),inactiveDate:today,deactivatedBy:auth.currentUser.uid,updatedAt:serverTimestamp()});
  batch.set(doc(db,"employee_private",employeeId),{deactivationReason:reason.trim().slice(0,300),deactivatedAt:serverTimestamp(),deactivatedBy:auth.currentUser.uid,updatedAt:serverTimestamp()},{merge:true});
  await batch.commit();
  await loadEmployees();
  alert("Colaborador inativado. O histórico foi mantido e "+future.length+" escala(s) futura(s) cancelada(s).\n\nAcesse a agenda e clique em \"Sincronizar agora\" para atualizar o Google Calendar.");
 }catch(error){
  console.error("Erro ao inativar colaborador:",error);
  alert(error.message||"Não foi possível concluir a inativação. Algumas escalas futuras podem já ter sido canceladas; o cadastro não será considerado inativo até a confirmação final. Atualize a lista e confira a agenda.");
  await loadEmployees();
 }
}
async function reactivateEmployee(employeeId,button){
 if(!currentAdmin||!employeeId)return;
 const employee=employeeCache.get(employeeId);
 if(!employee||employee.status!=="inactive")return;
 if(!confirm("Reativar "+(employee.fullName||"este colaborador")+"? O acesso será liberado novamente. Escalas canceladas não serão restauradas."))return;
 button.disabled=true;button.textContent="Reativando...";
 try{
  await updateDoc(doc(db,"employees",employeeId),{status:"active",reactivatedAt:serverTimestamp(),reactivatedBy:auth.currentUser.uid,updatedAt:serverTimestamp()});
  await loadEmployees();
 }catch(error){
  console.error("Erro ao reativar colaborador:",error);
  alert("Não foi possível reativar. Confira a conexão e as permissões do Firestore.");
  button.disabled=false;button.textContent="Reativar";
 }
}
async function deletePendingEmployee(employeeId){
 if(!currentAdmin||!employeeId)return;
 const cached=employeeCache.get(employeeId);
 if(!cached||cached.status!=="pending"||cached.linkedUid){
  alert("Somente cadastros pendentes e sem conta vinculada podem ser excluídos.");
  return;
 }
 const label=cached.fullName||"este cadastro";
 if(!confirm("Excluir definitivamente o cadastro pendente de "+label+" ("+(cached.email||"sem e-mail")+")? Esta ação não pode ser desfeita."))return;
 try{
  const employeeRef=doc(db,"employees",employeeId);
  const latest=await getDoc(employeeRef);
  if(!latest.exists()||latest.data().status!=="pending"||latest.data().linkedUid){
   alert("O cadastro foi alterado ou vinculado desde que a lista foi carregada. Atualize a tela e confira novamente.");
   await loadEmployees();
   return;
  }
  const links=await getDocs(query(collection(db,"employee_auth_links"),where("employeeId","==",employeeId)));
  if(!links.empty){
   alert("Este cadastro possui uma conta vinculada e não pode ser excluído por esta ação.");
   await loadEmployees();
   return;
  }
  await deleteDoc(employeeRef);
  await loadEmployees();
 }catch(error){
  console.error("Erro ao excluir cadastro pendente:",error);
  alert("Não foi possível excluir o cadastro. Confira as permissões do Firestore.");
 }
}
// Valor-hora mais comum da equipe ativa: sugestão ao aprovar ou cadastrar alguém novo.
function suggestedHourlyRate(){
 const counts=new Map();
 [...employeeCache.values()].filter(p=>p.status==="active"&&Number(p.hourlyRate)>0).forEach(p=>{const r=Number(p.hourlyRate);counts.set(r,(counts.get(r)||0)+1);});
 return [...counts.entries()].sort((a,b)=>b[1]-a[1]||b[0]-a[0])[0]?.[0]||"";
}
function parseHourlyRate(value){const n=Number(String(value??"").trim().replace(/\./g,"").replace(",","."));return Number.isFinite(n)&&n>0?Number(n.toFixed(2)):null;}
function hourlyRateFields(rate,effectiveFrom){return {hourlyRate:rate,hourlyRateEffectiveFrom:effectiveFrom,hourlyRateHistory:[{effectiveFrom,hourlyRate:rate}]};}
// Aprovar já pede o valor da hora: sem ele, os dias da pessoa ficam travados no Pagar.
async function approveEmployee(uid,button){
 if(!currentAdmin||!uid)return;
 const person=employeeCache.get(uid)||{};
 const suggestion=suggestedHourlyRate();
 const answer=prompt("Aprovar "+(person.fullName||"este cadastro")+".\n\nValor da hora (R$):",suggestion?String(suggestion).replace(".",","):"");
 if(answer===null)return;
 const rate=parseHourlyRate(answer);
 if(!rate){alert("Informe um valor da hora maior que zero (ex.: 15 ou 15,50).");return;}
 button.disabled=true;button.textContent="Aprovando...";
 try{
  const admissionDate=person.admissionDate||todayKey();
  const patch={status:"active",approvedAt:serverTimestamp(),approvedBy:auth.currentUser.uid,updatedAt:serverTimestamp(),...hourlyRateFields(rate,admissionDate)};
  if(!person.admissionDate){patch.admissionDate=admissionDate;if(!person.goalsEligibleAt)patch.goalsEligibleAt=Timestamp.fromDate(calculateGoalsEligibleAt(admissionDate));if(person.goalsManualOverride===undefined)patch.goalsManualOverride=false;}
  await updateDoc(doc(db,"employees",uid),patch);
  await loadEmployees();
 }catch(error){
  console.error("RH Città - erro ao aprovar cadastro:",error);
  button.disabled=false;button.textContent="Tentar novamente";
  alert("Não foi possível aprovar. Confira se as novas regras do Firestore foram publicadas.");
 }
}
function navigate(view){
 if(view==="payroll")view="payments";
 if(!viewNames[view])return;
 if(view!=="timeclock"){if(timeClockAdminUnsubscribe){timeClockAdminUnsubscribe();timeClockAdminUnsubscribe=null;}timeClockAdminKnownIds=null;}
 const content=document.getElementById("appContent");
 document.getElementById("breadcrumbCurrent").textContent=viewNames[view];
 document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
 closeMenu();window.scrollTo({top:0,behavior:"smooth"});
 if(view==="dashboard"){bindDashboard();
 }else if(view==="painel"){content.innerHTML=painelTemplate();bindPainel();
 }else if(view==="employees"){
  content.innerHTML=employeesTemplate();
  document.getElementById("reloadEmployees").addEventListener("click",loadEmployees);
  document.getElementById("employeeStatusFilter").addEventListener("change",loadEmployees);
  document.getElementById("manualEmployeeForm").addEventListener("submit",saveManualEmployee);
  loadEmployees();
 }else if(view==="goals"){
  content.innerHTML=goalsTemplate();
  document.getElementById("goalForm").addEventListener("submit",saveGoal);
  document.getElementById("goalMonth").addEventListener("change",loadGoalForMonth);
  document.getElementById("goalRealizedManual").addEventListener("change",refreshGoalRealizedAuto);
  loadGoalForMonth();loadGoalHistory();bindTipsAdmin();bindTeamMessageAdmin();syncGoalRealizedFromService(currentMonthKey());
 }else if(view==="availability"){content.innerHTML=pageTemplate(view);document.getElementById("shiftForm").addEventListener("submit",saveShift);document.getElementById("shiftEmployeeButtons").addEventListener("click",event=>{const choice=event.target.closest(".employee-choice");if(!choice)return;const uid=choice.dataset.employeeId;if(selectedShiftEmployees.has(uid))selectedShiftEmployees.delete(uid);else selectedShiftEmployees.add(uid);updateShiftSelectionUI();document.getElementById("shiftError").textContent="";});document.getElementById("selectAllShiftEmployees").addEventListener("click",()=>{document.querySelectorAll("#shiftEmployeeButtons .employee-choice").forEach(button=>selectedShiftEmployees.add(button.dataset.employeeId));updateShiftSelectionUI();});document.getElementById("clearShiftEmployees").addEventListener("click",()=>{selectedShiftEmployees.clear();updateShiftSelectionUI();});document.getElementById("refreshAgenda").addEventListener("click",loadActiveAgenda);document.getElementById("shiftList").addEventListener("click",event=>{handleWhatsappClick(event);const e=event.target.closest("[data-edit-shift]");if(e)startShiftEdit(e.dataset.editShift);const c=event.target.closest("[data-cancel-shift]");if(c)cancelShift(c.dataset.cancelShift);});document.getElementById("shiftDate").addEventListener("change",updateShiftSelectionUI);document.getElementById("repeatLastWeek").addEventListener("click",repeatLastWeekShifts);shiftMode="day";shiftMonthKey="";shiftMonthDates=new Set();document.querySelectorAll("[data-shift-mode]").forEach(b=>b.addEventListener("click",()=>{if(editingShiftId)stopShiftEdit();setShiftMode(b.dataset.shiftMode);}));document.getElementById("shiftMonthField").addEventListener("click",handleShiftMonthClick);document.getElementById("cancelShiftEdit").addEventListener("click",()=>{stopShiftEdit();document.getElementById("shiftError").textContent="";});document.getElementById("shiftNotify").addEventListener("click",handleWhatsappClick);document.getElementById("monthNotice").addEventListener("click",handleMonthNoticeClick);document.getElementById("unavailableList").addEventListener("click",event=>{const button=event.target.closest("[data-remove-availability]");if(button)removeAvailability(button.dataset.removeAvailability);});document.getElementById("connectGoogleCalendar").addEventListener("click",connectGoogleCalendar);document.getElementById("syncGoogleCalendar").addEventListener("click",syncGoogleCalendar);loadActiveAgenda();
 }else if(view==="checklists"){renderChecklistAdmin(content);
 }else if(view==="academia"){renderAcademyPage(content);
 }else if(view==="compras"){renderShoppingAdmin(content);
 }else if(view==="reservations"){renderReservationsPage(content);
 }else if(view==="recruitment"){content.innerHTML=pageTemplate(view);bindRecruitment();
 }else if(view==="feedback"){content.innerHTML=pageTemplate(view);bindFeedback();
 }else if(view==="timeclock"||view==="payments"){content.innerHTML=pageTemplate(view);mountPayrollTabs(view);if(view==="timeclock")bindTimeClockPage();else bindPaymentsPage();
 }else{content.innerHTML=pageTemplate(view);}
}
window.rhCittaOpenScaleForDate = function(date, role, employeeIds=[]){
 navigate("availability");
 const dateInput=document.getElementById("shiftDate");
 if(dateInput)dateInput.value=date||todayKey();
 const roleInput=document.getElementById("shiftRole");
 if(roleInput)roleInput.value=role||"";
 selectedShiftEmployees.clear();
 (employeeIds||[]).forEach(uid=>selectedShiftEmployees.add(uid));
 updateShiftSelectionUI();
 const error=document.getElementById("shiftError");
 if(error)error.textContent=employeeIds.length
  ? employeeIds.length+" freelancer(s) selecionado(s) para "+(role||"a escala")+". Confira e confirme a convocação."
  : "Data selecionada na visão de Reservas.";
};
function handleNavigation(event){const target=event.target.closest("[data-view]");if(target){event.preventDefault();navigate(target.dataset.view);}}
function closeMenu(){document.getElementById("sidebar")?.classList.remove("open");document.getElementById("mobileOverlay")?.classList.remove("show");}
// Volta do login por redirecionamento (iPhone com app instalado): mostra o erro, se houver.
if(iosAppRedirectLogin){getRedirectResult(auth).catch(error=>{console.error("RH Città - erro no login Google (redirecionamento):",error);renderLogin(authError(error));});}
onAuthStateChanged(auth,user=>{if(!user){currentAdmin=false;renderLogin();return;}checkAccess(user);});
></label><label>Chave PIX (opcional)<input id='manualEmployeePix' maxlength='120'></label><label>Valor da hora (R$)<input id='manualEmployeeRate' inputmode='decimal' maxlength='10' required placeholder='Ex.: 15,00'></label></div><p class='form-error' id='manualEmployeeError' role='alert'></p><button class='btn btn-dark' id='saveManualEmployee' type='submit'>Cadastrar freelancer ativo</button></form></div><div class='panel'><div class='panel-heading'><div><div class='eyebrow'>EQUIPE E SOLICITAÇÕES</div><h2>Equipe cadastrada</h2></div><div class='employee-list-actions'><select id='employeeStatusFilter' aria-label='Filtrar colaboradores'><option value='all'>Todos os cadastros</option><option value='active'>Ativos</option><option value='inactive'>Inativos</option><option value='pending'>Pendentes</option><option value='rejected'>Recusados</option></select><button class='btn btn-outline' id='reloadEmployees'>Atualizar lista</button></div></div><div id='employeeList' class='employee-list'><p class='muted'>Carregando cadastros...</p></div></div>";
}
async function saveManualEmployee(event){
 event.preventDefault();if(!currentAdmin)return;
 const form=event.currentTarget,button=document.getElementById("saveManualEmployee"),error=document.getElementById("manualEmployeeError");
 const fullName=document.getElementById("manualEmployeeName").value.trim(),phone=document.getElementById("manualEmployeePhone").value.trim(),email=document.getElementById("manualEmployeeEmail").value.trim().toLowerCase(),admissionDate=document.getElementById("manualEmployeeAdmission").value,birthday=document.getElementById("manualEmployeeBirthday").value.trim(),pixKey=document.getElementById("manualEmployeePix").value.trim(),rate=parseHourlyRate(document.getElementById("manualEmployeeRate").value);
 if(fullName.length<2||!admissionDate){error.textContent="Informe o nome completo e a data de admissão.";return;}
 if(!rate){error.textContent="Informe o valor da hora (maior que zero).";return;}
 if(birthday&&!/^(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[0-2])$/.test(birthday)){error.textContent="Informe o aniversário no formato DD/MM.";return;}
 button.disabled=true;button.textContent="Salvando...";
 try{const ref=doc(collection(db,"employees"));await setDoc(ref,{uid:ref.id,fullName,phone,email,status:"active",birthDate:"",birthday,admissionDate,goalsEligibleAt:Timestamp.fromDate(calculateGoalsEligibleAt(admissionDate)),goalsManualOverride:false,pixKey,...hourlyRateFields(rate,admissionDate),source:"manual",linkedUid:null,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:auth.currentUser.uid});form.reset();error.textContent="Freelancer cadastrado e ativo.";await loadEmployees();}
 catch(err){console.error(err);error.textContent="Não foi possível cadastrar. Verifique as permissões do Firestore.";}
 finally{button.disabled=false;button.textContent="Cadastrar freelancer ativo";}
}
let employeeCache=new Map();
function closeEmployeeEditor(){document.getElementById("employeeEditModal")?.remove();}
function openEmployeeEditor(employeeId){
 const p=employeeCache.get(employeeId);if(!p)return;
 if(p.status==="inactive")getDoc(doc(db,"employee_private",employeeId)).then(snap=>{const reason=snap.exists()?snap.data().deactivationReason:"";const host=document.querySelector("#employeeEditModal .employee-modal");if(reason&&host&&!host.querySelector(".employee-private-note")){const note=document.createElement("p");note.className="muted employee-private-note";note.textContent="Motivo interno do desligamento (só o RH vê): "+reason;host.insertBefore(note,host.querySelector("form"));}}).catch(()=>{});
 closeEmployeeEditor();
 const linked=!!p.linkedUid;
 const modal=document.createElement("div");
 modal.id="employeeEditModal";modal.className="employee-modal-backdrop";
 modal.innerHTML=`<section class="employee-modal" role="dialog" aria-modal="true" aria-labelledby="employeeEditTitle">
  <div class="employee-modal-heading"><div><div class="eyebrow">CADASTRO DO COLABORADOR</div><h2 id="employeeEditTitle">Editar informações</h2><p class="muted">${escapeHtml(p.fullName||"Colaborador")}</p></div><button type="button" class="employee-modal-close" aria-label="Fechar" data-close-employee-edit>×</button></div>
  <form id="employeeEditForm">
   <div class="employee-edit-fields">
    <label>Nome completo<input name="fullName" maxlength="100" required value="${escapeHtml(p.fullName||"")}"></label>
    <label>Celular / WhatsApp<input name="phone" type="tel" maxlength="25" value="${escapeHtml(p.phone||"")}"></label>
    <label>E-mail Google<input name="email" type="email" maxlength="120" ${linked?"disabled":""} value="${escapeHtml(p.email||"")}"></label>
    <label>Data de admissão<input name="admissionDate" type="date" value="${escapeHtml(p.admissionDate||"")}"></label>
    <label>Aniversário (DD/MM)<input name="birthday" maxlength="5" placeholder="DD/MM" pattern="^(0[1-9]|[12][0-9]|3[01])/(0[1-9]|1[0-2])$" value="${escapeHtml(p.birthday||(p.birthDate? p.birthDate.slice(8,10)+"/"+p.birthDate.slice(5,7):""))}"></label>
    <label>Chave PIX<input name="pixKey" maxlength="120" value="${escapeHtml(p.pixKey||"")}"></label>
   </div>
   <fieldset class="employee-roles"><legend>Funções <small>(define as dicas do dia que a pessoa vê)</small></legend>${GAMIFICATION_ROLES.map(r=>`<label><input type="checkbox" name="roles" value="${r.id}" ${normalizeRoles(p.roles).includes(r.id)?"checked":""}> ${r.emoji} ${escapeHtml(r.label)}</label>`).join("")}</fieldset>
   <div class="employee-goal-access">
    <label><input type="checkbox" name="goalsManualOverride" ${p.goalsManualOverride===true?"checked":""}> Liberar visualização das metas antes dos 6 meses</label>
    <small>Após completar 6 meses da admissão, o acesso será automático, mesmo com esta opção desligada.</small>
   </div>
   ${linked?'<p class="employee-edit-note">A conta Google deste colaborador já está vinculada. Para evitar perder o acesso, o e-mail fica bloqueado nesta edição.</p>':""}
   <p class="form-error" id="employeeEditError" role="alert"></p>
   <div class="employee-modal-actions"><button type="button" class="btn btn-outline" data-close-employee-edit>Cancelar</button><button type="submit" class="btn btn-dark" id="saveEmployeeChanges">Salvar alterações</button></div>
  </form>
 </section>`;
 document.body.appendChild(modal);
 modal.addEventListener("click",event=>{if(event.target===modal||event.target.closest("[data-close-employee-edit]"))closeEmployeeEditor();});
 modal.querySelector("#employeeEditForm").addEventListener("submit",event=>saveEmployeeChanges(event,employeeId,linked));
 modal.querySelector('input[name="fullName"]').focus();
}
async function saveEmployeeChanges(event,employeeId,emailLocked){
 event.preventDefault();if(!currentAdmin)return;
 const form=event.currentTarget,button=document.getElementById("saveEmployeeChanges"),error=document.getElementById("employeeEditError");
 const fullName=form.elements.fullName.value.trim(),phone=form.elements.phone.value.trim(),email=emailLocked?employeeCache.get(employeeId)?.email||"":form.elements.email.value.trim().toLowerCase(),admissionDate=form.elements.admissionDate.value,birthday=form.elements.birthday.value.trim(),pixKey=form.elements.pixKey.value.trim(),goalsManualOverride=form.elements.goalsManualOverride.checked;
 const roles=normalizeRoles([...form.querySelectorAll('input[name="roles"]:checked')].map(i=>i.value));
 if(fullName.length<2){error.textContent="Informe o nome completo.";return;}
 if(birthday&&!/^(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[0-2])$/.test(birthday)){error.textContent="Informe o aniversário no formato DD/MM.";return;}
 if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){error.textContent="Informe um e-mail válido.";return;}
 button.disabled=true;button.textContent="Salvando...";
 try{
  if(email&&!emailLocked){const matches=await getDocs(query(collection(db,"employees"),where("email","==",email)));if(matches.docs.some(d=>d.id!==employeeId&&d.data().status!=="pending"))throw new Error("Este e-mail já está cadastrado em outro perfil ativo.");}
  const eligibleDate=calculateGoalsEligibleAt(admissionDate);
  const goalsEligibleAt=eligibleDate?Timestamp.fromDate(eligibleDate):null;
  await updateDoc(doc(db,"employees",employeeId),{fullName,phone,email,admissionDate,birthday,pixKey,roles,goalsEligibleAt,goalsManualOverride,goalsOverrideUpdatedAt:serverTimestamp(),goalsOverrideUpdatedBy:auth.currentUser.uid,updatedAt:serverTimestamp()});
  closeEmployeeEditor();await loadEmployees();
 }catch(err){console.error("Erro ao editar colaborador:",err);error.textContent=err.message||"Não foi possível salvar. Confira as permissões do Firestore.";button.disabled=false;button.textContent="Salvar alterações";}
}
// Cadastros antigos guardavam o motivo do desligamento no próprio documento do colaborador,
// que ele consegue ler. Move esses dados para employee_private (somente RH) uma única vez.
const INTERNAL_EMPLOYEE_FIELDS=["deactivationReason"];
async function moveInternalEmployeeFields(docs){
 const legacy=docs.filter(d=>INTERNAL_EMPLOYEE_FIELDS.some(key=>Object.prototype.hasOwnProperty.call(d.data(),key)));
 for(let i=0;i<legacy.length;i+=200){
  const batch=writeBatch(db);
  legacy.slice(i,i+200).forEach(d=>{
   const data=d.data(),privateData={updatedAt:serverTimestamp()},cleanup={};
   INTERNAL_EMPLOYEE_FIELDS.forEach(key=>{if(Object.prototype.hasOwnProperty.call(data,key)){privateData[key]=data[key];cleanup[key]=deleteField();}});
   batch.set(doc(db,"employee_private",d.id),privateData,{merge:true});
   batch.update(d.ref,cleanup);
  });
  await batch.commit();
 }
}
async function loadEmployees(){
 const target=document.getElementById("employeeList");if(!target)return;target.innerHTML="<p class='muted'>Carregando cadastros...</p>";
 try{const snap=await getDocs(collection(db,"employees"));if(snap.empty){employeeCache.clear();target.innerHTML="<p class='muted'>Nenhum cadastro recebido.</p>";return;}
  const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.status==="pending"?0:1)-(b.status==="pending"?0:1)||((a.fullName||"").localeCompare(b.fullName||"","pt-BR")));
  employeeCache=new Map(rows.map(p=>[p.id,p]));
  // Aceite da política de privacidade (LGPD) da versão atual. Falha aqui não impede a lista.
  let consents=null;
  try{const cs=await getDocs(query(collection(db,"privacy_consents"),where("version","==",PRIVACY_VERSION)));consents=consentsByUid(cs.docs.map(d=>d.data()));}catch(error){console.warn("RH Città - não foi possível ler os aceites de privacidade:",error);}
  const consentLabel=p=>{if(!consents||p.status==="rejected")return "";const c=employeeConsent(p,consents);return c?" • <span class='lgpd-ok'>LGPD ✓"+(c.at?" "+escapeHtml(c.at.toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"})):"")+"</span>":(p.status==="active"?" • <span class='lgpd-pending'>LGPD pendente</span>":"");};
  const rateInput=document.getElementById("manualEmployeeRate");if(rateInput&&!rateInput.value){const sug=suggestedHourlyRate();if(sug)rateInput.value=String(sug).replace(".",",");}
  moveInternalEmployeeFields(snap.docs).catch(error=>console.warn("RH Città - não foi possível mover dados internos:",error));
  const filterValue=document.getElementById("employeeStatusFilter")?.value||"all";
  const visibleRows=filterValue==="all"?rows:rows.filter(p=>p.status===filterValue);
  if(!visibleRows.length){target.innerHTML="<p class='muted'>Nenhum cadastro nesta categoria.</p>";return;}
  target.innerHTML=visibleRows.map(p=>{const status=p.status==="active"?"Ativo":p.status==="inactive"?"Inativo":p.status==="rejected"?"Recusado":"Aguardando aprovação",birthday=p.birthday||(p.birthDate?new Date(p.birthDate+"T12:00:00").toLocaleDateString("pt-BR"):"Não informado"),admission=p.admissionDate?new Date(p.admissionDate+"T12:00:00").toLocaleDateString("pt-BR"):"Admissão não informada",source=p.source==="manual"?"Cadastro manual":p.source==="public_link"?"Link de inscrição":"Cadastro pelo aplicativo";return "<article class='employee-row'><div class='employee-info'><b>"+escapeHtml(p.fullName||"Sem nome")+"</b><small>"+escapeHtml(p.phone||"Telefone não informado")+" • "+escapeHtml(admission)+" • "+escapeHtml(birthday)+"</small><small>"+escapeHtml(p.email||"E-mail não informado")+" • "+source+(p.linkedUid?" • Conta Google vinculada":"")+consentLabel(p)+(normalizeRoles(p.roles).length?" • "+normalizeRoles(p.roles).map(roleLabel).map(escapeHtml).join(", "):"")+(p.status==="active"&&!(Number(p.hourlyRate)>0)?" • <b class='pay-warn'>Sem valor da hora</b>":"")+"</small></div><div class='employee-actions'><span class='employee-status "+(p.status==="active"?"is-active":p.status==="inactive"?"is-inactive":p.status==="rejected"?"is-rejected":"")+"'>"+status+"</span>"+(p.status==="pending"?"<button class='btn btn-dark approve-btn' data-uid='"+escapeHtml(p.id)+"'>Aprovar</button>":"")+"<button class='btn btn-outline edit-employee-btn' data-employee-id='"+escapeHtml(p.id)+"'>Editar</button>"+(p.status==="active"?"<button class='btn btn-outline deactivate-employee-btn' data-employee-id='"+escapeHtml(p.id)+"' type='button'>Inativar</button>":p.status==="inactive"?"<button class='btn btn-outline reactivate-employee-btn' data-employee-id='"+escapeHtml(p.id)+"' type='button'>Reativar</button>":"")+(p.status==="pending"&&!p.linkedUid?"<button class='text-button employee-delete-btn' data-employee-id='"+escapeHtml(p.id)+"' type='button'>Excluir cadastro</button>":"")+"</div></article>";}).join("");
  target.querySelectorAll(".edit-employee-btn").forEach(btn=>btn.addEventListener("click",()=>openEmployeeEditor(btn.dataset.employeeId)));
  target.querySelectorAll(".approve-btn").forEach(btn=>btn.addEventListener("click",()=>approveEmployee(btn.dataset.uid,btn)));
  target.querySelectorAll(".employee-delete-btn").forEach(btn=>btn.addEventListener("click",()=>deletePendingEmployee(btn.dataset.employeeId)));
  target.querySelectorAll(".deactivate-employee-btn").forEach(btn=>btn.addEventListener("click",()=>deactivateEmployee(btn.dataset.employeeId,btn)));
  target.querySelectorAll(".reactivate-employee-btn").forEach(btn=>btn.addEventListener("click",()=>reactivateEmployee(btn.dataset.employeeId,btn)));
 }catch(error){console.error(error);target.innerHTML="<p class='form-error'>Não foi possível carregar os cadastros. Verifique as regras do Firestore.</p>";}
}
async function deactivateEmployee(employeeId,button){
 if(!currentAdmin||!employeeId)return;
 const employee=employeeCache.get(employeeId);
 if(!employee||employee.status!=="active")return;
 const reason=prompt("Motivo interno do desligamento (opcional):","");if(reason===null)return;
 const label=employee.fullName||"este colaborador";
 if(!confirm("Inativar "+label+"? O acesso será bloqueado e as escalas futuras serão canceladas. O histórico será preservado."))return;
 button.disabled=true;button.textContent="Inativando...";
 try{
  const openEntries=await getDocs(query(collection(db,"time_entries"),where("employeeId","==",employeeId),where("exitAt","==",null)));
  if(openEntries.docs.some(d=>!d.data().exitAt))throw new Error("Há um registro de ponto em aberto. Encerre-o no painel Ponto pelo celular antes de inativar o colaborador.");
  const today=todayKey();
  const shifts=await getDocs(query(collection(db,"shifts"),where("uid","==",employeeId)));
  const future=shifts.docs.filter(d=>(d.data().date||"")>=today&&d.data().status!=="cancelled");
  for(let i=0;i<future.length;i+=450){
   const batch=writeBatch(db);
   future.slice(i,i+450).forEach(d=>batch.update(d.ref,{status:"cancelled",cancelledAt:serverTimestamp(),cancelledBy:auth.currentUser.uid,cancellationReason:"Desligamento do colaborador",updatedAt:serverTimestamp()}));
   await batch.commit();
  }
  // O motivo é interno: fica em employee_private (só o RH lê), não no cadastro que o freelancer consegue ler.
  const batch=writeBatch(db);
  batch.update(doc(db,"employees",employeeId),{status:"inactive",inactiveAt:serverTimestamp(),inactiveDate:today,deactivatedBy:auth.currentUser.uid,updatedAt:serverTimestamp()});
  batch.set(doc(db,"employee_private",employeeId),{deactivationReason:reason.trim().slice(0,300),deactivatedAt:serverTimestamp(),deactivatedBy:auth.currentUser.uid,updatedAt:serverTimestamp()},{merge:true});
  await batch.commit();
  await loadEmployees();
  alert("Colaborador inativado. O histórico foi mantido e "+future.length+" escala(s) futura(s) cancelada(s).\n\nAcesse a agenda e clique em \"Sincronizar agora\" para atualizar o Google Calendar.");
 }catch(error){
  console.error("Erro ao inativar colaborador:",error);
  alert(error.message||"Não foi possível concluir a inativação. Algumas escalas futuras podem já ter sido canceladas; o cadastro não será considerado inativo até a confirmação final. Atualize a lista e confira a agenda.");
  await loadEmployees();
 }
}
async function reactivateEmployee(employeeId,button){
 if(!currentAdmin||!employeeId)return;
 const employee=employeeCache.get(employeeId);
 if(!employee||employee.status!=="inactive")return;
 if(!confirm("Reativar "+(employee.fullName||"este colaborador")+"? O acesso será liberado novamente. Escalas canceladas não serão restauradas."))return;
 button.disabled=true;button.textContent="Reativando...";
 try{
  await updateDoc(doc(db,"employees",employeeId),{status:"active",reactivatedAt:serverTimestamp(),reactivatedBy:auth.currentUser.uid,updatedAt:serverTimestamp()});
  await loadEmployees();
 }catch(error){
  console.error("Erro ao reativar colaborador:",error);
  alert("Não foi possível reativar. Confira a conexão e as permissões do Firestore.");
  button.disabled=false;button.textContent="Reativar";
 }
}
async function deletePendingEmployee(employeeId){
 if(!currentAdmin||!employeeId)return;
 const cached=employeeCache.get(employeeId);
 if(!cached||cached.status!=="pending"||cached.linkedUid){
  alert("Somente cadastros pendentes e sem conta vinculada podem ser excluídos.");
  return;
 }
 const label=cached.fullName||"este cadastro";
 if(!confirm("Excluir definitivamente o cadastro pendente de "+label+" ("+(cached.email||"sem e-mail")+")? Esta ação não pode ser desfeita."))return;
 try{
  const employeeRef=doc(db,"employees",employeeId);
  const latest=await getDoc(employeeRef);
  if(!latest.exists()||latest.data().status!=="pending"||latest.data().linkedUid){
   alert("O cadastro foi alterado ou vinculado desde que a lista foi carregada. Atualize a tela e confira novamente.");
   await loadEmployees();
   return;
  }
  const links=await getDocs(query(collection(db,"employee_auth_links"),where("employeeId","==",employeeId)));
  if(!links.empty){
   alert("Este cadastro possui uma conta vinculada e não pode ser excluído por esta ação.");
   await loadEmployees();
   return;
  }
  await deleteDoc(employeeRef);
  await loadEmployees();
 }catch(error){
  console.error("Erro ao excluir cadastro pendente:",error);
  alert("Não foi possível excluir o cadastro. Confira as permissões do Firestore.");
 }
}
// Valor-hora mais comum da equipe ativa: sugestão ao aprovar ou cadastrar alguém novo.
function suggestedHourlyRate(){
 const counts=new Map();
 [...employeeCache.values()].filter(p=>p.status==="active"&&Number(p.hourlyRate)>0).forEach(p=>{const r=Number(p.hourlyRate);counts.set(r,(counts.get(r)||0)+1);});
 return [...counts.entries()].sort((a,b)=>b[1]-a[1]||b[0]-a[0])[0]?.[0]||"";
}
function parseHourlyRate(value){const n=Number(String(value??"").trim().replace(/\./g,"").replace(",","."));return Number.isFinite(n)&&n>0?Number(n.toFixed(2)):null;}
function hourlyRateFields(rate,effectiveFrom){return {hourlyRate:rate,hourlyRateEffectiveFrom:effectiveFrom,hourlyRateHistory:[{effectiveFrom,hourlyRate:rate}]};}
// Aprovar já pede o valor da hora: sem ele, os dias da pessoa ficam travados no Pagar.
async function approveEmployee(uid,button){
 if(!currentAdmin||!uid)return;
 const person=employeeCache.get(uid)||{};
 const suggestion=suggestedHourlyRate();
 const answer=prompt("Aprovar "+(person.fullName||"este cadastro")+".\n\nValor da hora (R$):",suggestion?String(suggestion).replace(".",","):"");
 if(answer===null)return;
 const rate=parseHourlyRate(answer);
 if(!rate){alert("Informe um valor da hora maior que zero (ex.: 15 ou 15,50).");return;}
 button.disabled=true;button.textContent="Aprovando...";
 try{
  const admissionDate=person.admissionDate||todayKey();
  const patch={status:"active",approvedAt:serverTimestamp(),approvedBy:auth.currentUser.uid,updatedAt:serverTimestamp(),...hourlyRateFields(rate,admissionDate)};
  if(!person.admissionDate){patch.admissionDate=admissionDate;if(!person.goalsEligibleAt)patch.goalsEligibleAt=Timestamp.fromDate(calculateGoalsEligibleAt(admissionDate));if(person.goalsManualOverride===undefined)patch.goalsManualOverride=false;}
  await updateDoc(doc(db,"employees",uid),patch);
  await loadEmployees();
 }catch(error){
  console.error("RH Città - erro ao aprovar cadastro:",error);
  button.disabled=false;button.textContent="Tentar novamente";
  alert("Não foi possível aprovar. Confira se as novas regras do Firestore foram publicadas.");
 }
}
function navigate(view){
 if(view==="payroll")view="payments";
 if(!viewNames[view])return;
 if(view!=="timeclock"){if(timeClockAdminUnsubscribe){timeClockAdminUnsubscribe();timeClockAdminUnsubscribe=null;}timeClockAdminKnownIds=null;}
 const content=document.getElementById("appContent");
 document.getElementById("breadcrumbCurrent").textContent=viewNames[view];
 document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
 closeMenu();window.scrollTo({top:0,behavior:"smooth"});
 if(view==="dashboard"){bindDashboard();
 }else if(view==="painel"){content.innerHTML=painelTemplate();bindPainel();
 }else if(view==="employees"){
  content.innerHTML=employeesTemplate();
  document.getElementById("reloadEmployees").addEventListener("click",loadEmployees);
  document.getElementById("employeeStatusFilter").addEventListener("change",loadEmployees);
  document.getElementById("manualEmployeeForm").addEventListener("submit",saveManualEmployee);
  loadEmployees();
 }else if(view==="goals"){
  content.innerHTML=goalsTemplate();
  document.getElementById("goalForm").addEventListener("submit",saveGoal);
  document.getElementById("goalMonth").addEventListener("change",loadGoalForMonth);
  document.getElementById("goalRealizedManual").addEventListener("change",refreshGoalRealizedAuto);
  loadGoalForMonth();loadGoalHistory();bindTipsAdmin();bindTeamMessageAdmin();syncGoalRealizedFromService(currentMonthKey());
 }else if(view==="availability"){content.innerHTML=pageTemplate(view);document.getElementById("shiftForm").addEventListener("submit",saveShift);document.getElementById("shiftEmployeeButtons").addEventListener("click",event=>{const choice=event.target.closest(".employee-choice");if(!choice)return;const uid=choice.dataset.employeeId;if(selectedShiftEmployees.has(uid))selectedShiftEmployees.delete(uid);else selectedShiftEmployees.add(uid);updateShiftSelectionUI();document.getElementById("shiftError").textContent="";});document.getElementById("selectAllShiftEmployees").addEventListener("click",()=>{document.querySelectorAll("#shiftEmployeeButtons .employee-choice").forEach(button=>selectedShiftEmployees.add(button.dataset.employeeId));updateShiftSelectionUI();});document.getElementById("clearShiftEmployees").addEventListener("click",()=>{selectedShiftEmployees.clear();updateShiftSelectionUI();});document.getElementById("refreshAgenda").addEventListener("click",loadActiveAgenda);document.getElementById("shiftList").addEventListener("click",event=>{handleWhatsappClick(event);const e=event.target.closest("[data-edit-shift]");if(e)startShiftEdit(e.dataset.editShift);const c=event.target.closest("[data-cancel-shift]");if(c)cancelShift(c.dataset.cancelShift);});document.getElementById("shiftDate").addEventListener("change",updateShiftSelectionUI);document.getElementById("repeatLastWeek").addEventListener("click",repeatLastWeekShifts);shiftMode="day";shiftMonthKey="";shiftMonthDates=new Set();document.querySelectorAll("[data-shift-mode]").forEach(b=>b.addEventListener("click",()=>{if(editingShiftId)stopShiftEdit();setShiftMode(b.dataset.shiftMode);}));document.getElementById("shiftMonthField").addEventListener("click",handleShiftMonthClick);document.getElementById("cancelShiftEdit").addEventListener("click",()=>{stopShiftEdit();document.getElementById("shiftError").textContent="";});document.getElementById("shiftNotify").addEventListener("click",handleWhatsappClick);document.getElementById("monthNotice").addEventListener("click",handleMonthNoticeClick);document.getElementById("unavailableList").addEventListener("click",event=>{const button=event.target.closest("[data-remove-availability]");if(button)removeAvailability(button.dataset.removeAvailability);});document.getElementById("connectGoogleCalendar").addEventListener("click",connectGoogleCalendar);document.getElementById("syncGoogleCalendar").addEventListener("click",syncGoogleCalendar);loadActiveAgenda();
 }else if(view==="checklists"){renderChecklistAdmin(content);
 }else if(view==="academia"){renderAcademyPage(content);
 }else if(view==="compras"){renderShoppingAdmin(content);
 }else if(view==="reservations"){renderReservationsPage(content);
 }else if(view==="recruitment"){content.innerHTML=pageTemplate(view);bindRecruitment();
 }else if(view==="feedback"){content.innerHTML=pageTemplate(view);bindFeedback();
 }else if(view==="timeclock"||view==="payments"){content.innerHTML=pageTemplate(view);mountPayrollTabs(view);if(view==="timeclock")bindTimeClockPage();else bindPaymentsPage();
 }else{content.innerHTML=pageTemplate(view);}
}
window.rhCittaOpenScaleForDate = function(date, role, employeeIds=[]){
 navigate("availability");
 const dateInput=document.getElementById("shiftDate");
 if(dateInput)dateInput.value=date||todayKey();
 const roleInput=document.getElementById("shiftRole");
 if(roleInput)roleInput.value=role||"";
 selectedShiftEmployees.clear();
 (employeeIds||[]).forEach(uid=>selectedShiftEmployees.add(uid));
 updateShiftSelectionUI();
 const error=document.getElementById("shiftError");
 if(error)error.textContent=employeeIds.length
  ? employeeIds.length+" freelancer(s) selecionado(s) para "+(role||"a escala")+". Confira e confirme a convocação."
  : "Data selecionada na visão de Reservas.";
};
function handleNavigation(event){const target=event.target.closest("[data-view]");if(target){event.preventDefault();navigate(target.dataset.view);}}
function closeMenu(){document.getElementById("sidebar")?.classList.remove("open");document.getElementById("mobileOverlay")?.classList.remove("show");}
// Volta do login por redirecionamento (iPhone com app instalado): mostra o erro, se houver.
if(iosAppRedirectLogin){getRedirectResult(auth).catch(error=>{console.error("RH Città - erro no login Google (redirecionamento):",error);renderLogin(authError(error));});}
onAuthStateChanged(auth,user=>{if(!user){currentAdmin=false;renderLogin();return;}checkAccess(user);});

 return String(year).padStart(4,"0")+"-"+String(month).padStart(2,"0")+"-"+String(day).padStart(2,"0");
}
function renderShiftCalendar(){
 const target=document.getElementById("myCalendar");if(!target)return;
 const {shifts,today}=shiftCalendarState,todayMonth=today.slice(0,7);
 const cal=buildShiftCalendar(shifts,shiftCalendarState.month,today);
 const labels={pending:"aguardando resposta",confirmed:"confirmado",declined:"não vai",past:"já passou"};
 const first=cal.monthKey+"-01",parts=cal.monthKey.split("-").map(Number),offset=new Date(parts[0],parts[1]-1,1,12).getDay(),days=new Date(parts[0],parts[1],0,12).getDate();
 const shiftByDate=new Map(shifts.filter(s=>s.status!=="cancelled").map(s=>[s.date,s]));
 const cells=[];
 for(let n=0;n<offset;n++)cells.push('<span class="cal-day is-empty"></span>');
 for(let day=1;day<=days;day++){
  const date=availabilityDateKey(parts[0],parts[1],day),shift=shiftByDate.get(date),status=shift?shiftResponseView(shift.responseStatus,shift.autoConfirmed===true):null;
  const off=availabilityCalendarDates.has(date),selected=date===availabilitySelectedDate,past=date<today;
  const classes='cal-day'+(status?' has-shift is-'+(shift.responseStatus==="declined"?"declined":shift.responseStatus==="confirmed"||shift.autoConfirmed?"confirmed":"pending"):'')+(off?' is-unavailable':'')+(selected?' is-selected':'')+(date===today?' is-today':'')+(past?' is-past':'');
  cells.push('<button type="button" class="'+classes+'" data-cal-date="'+date+'" aria-pressed="'+(selected?'true':'false')+'" aria-label="'+day+(status?', escala '+(labels[shift.responseStatus]||'confirmada'):'')+(off?', indisponibilidade avisada':'')+'">'+day+(off?'<i class="cal-off-dot" aria-hidden="true"></i>':'')+'</button>');
 }
 const monthLabel=new Date(parts[0],parts[1]-1,1,12).toLocaleDateString("pt-BR",{month:"long",year:"numeric"});
 const pending=shifts.filter(s=>s.date>=today&&s.date.startsWith(cal.monthKey)&&s.status!=="cancelled"&&(!s.responseStatus||s.responseStatus==="pending")).length;
 target.innerHTML='<div class="emp-cal"><div class="emp-cal-head"><button type="button" class="cal-nav" data-cal-move="-1" '+(cal.monthKey<=todayMonth?'disabled':'')+' aria-label="Mês anterior">‹</button><b>'+monthLabel+'</b><button type="button" class="cal-nav" data-cal-move="1" '+(cal.monthKey>=addMonths(todayMonth,5)?'disabled':'')+' aria-label="Próximo mês">›</button></div><div class="emp-cal-grid">'+WEEKDAY_SHORT.map(w=>'<span class="cal-wd">'+w.slice(0,1)+'</span>').join("")+cells.join("")+'</div><div class="emp-cal-legend"><span class="is-confirmed">Escala confirmada</span><span class="is-pending">Aguardando resposta</span><span class="is-declined">Não vou</span><span class="is-unavailable">Não posso trabalhar</span></div><p class="emp-cal-count">Toque em qualquer dia futuro para avisar indisponibilidade.'+(pending?' '+pending+' convocação(ões) aguardando resposta.':'')+'</p></div>';
 const dateInput=document.getElementById("unavailableDate"),submit=document.getElementById("unavailableSubmit");
 if(dateInput)dateInput.value=availabilitySelectedDate;
 if(submit){submit.disabled=!availabilitySelectedDate;submit.textContent=availabilitySelectedDate?"Avisar RH":"Selecione uma data no calendário";}
}
function bindShiftCalendar(){
 const target=document.getElementById("myCalendar");if(!target||target.dataset.bound)return;target.dataset.bound="1";
 target.addEventListener("click",event=>{
  const move=event.target.closest("[data-cal-move]");
  if(move){shiftCalendarState.month=addMonths(shiftCalendarState.month,Number(move.dataset.calMove));renderShiftCalendar();return;}
  const day=event.target.closest("[data-cal-date]");
  if(day){
   const date=day.dataset.calDate;
   if(date>=todayKey()){availabilitySelectedDate=date;renderShiftCalendar();const error=document.getElementById("unavailableError");if(error)error.textContent="";}
   const row=document.querySelector('#myShifts [data-shift-date="'+CSS.escape(date)+'"]');
   if(row){row.scrollIntoView({behavior:"smooth",block:"center"});row.classList.add("is-flash");setTimeout(()=>row.classList.remove("is-flash"),1200);}
  }
 });
}
let availabilitySelectedDate="";
let availabilityCalendarDates=new Set();
async function loadEmployeeAgenda(user,employeeId=user.uid){
 const shiftsTarget=document.getElementById("myShifts"),unavailableTarget=document.getElementById("myUnavailable");if(!shiftsTarget||!unavailableTarget)return;
 const today=todayKey();
 let allShifts=[],requests=[];
 let shiftsError=null,availabilityError=null;
 try{
  const shifts=await getDocs(query(collection(db,"shifts"),where("uid","==",employeeId)));
  allShifts=shifts.docs.map(d=>({id:d.id,...d.data()}));
 }catch(error){shiftsError=error;console.error("RH Città - falha ao carregar escalas:",error);}
 try{
  const unavailable=await getDocs(query(collection(db,"availability"),where("uid","==",employeeId)));
  requests=unavailable.docs.map(d=>({id:d.id,...d.data()})).filter(u=>u.status!=="cancelled").sort((a,b)=>a.date.localeCompare(b.date));
 }catch(error){availabilityError=error;console.error("RH Città - falha ao carregar indisponibilidades:",error);}
 employeeShiftStatus.clear();allShifts.forEach(s=>employeeShiftStatus.set(s.id,{date:s.date,responseStatus:s.responseStatus}));
 const future=allShifts.filter(s=>(s.date||"")>=today&&s.status!=="cancelled").sort((a,b)=>a.date.localeCompare(b.date));
 shiftCalendarState.shifts=allShifts;shiftCalendarState.today=today;
 if(!shiftCalendarState.month)shiftCalendarState.month=today.slice(0,7);
 shiftsTarget.innerHTML=shiftsError?'<p class="form-error">Não foi possível carregar as escalas. Tente atualizar a Agenda.</p>':future.length?future.map(s=>{
  const view=shiftResponseView(s.responseStatus,s.autoConfirmed===true);
  const buttons=`<div class="shift-response-actions">${view.actions.map(a=>`<button type="button" class="btn ${a.primary?"btn-dark":"btn-outline"}" data-respond-shift="${escapeHtml(s.id)}" data-response="${a.response}">${a.label}</button>`).join("")}</div>`;
  return `<article class="agenda-row employee-shift-row${view.answered?" is-answered":""}" data-shift-date="${escapeHtml(s.date)}"><div><b>${clockShortDateLabel(new Date(s.date+"T12:00:00"))}</b><small>${escapeHtml(shiftTimeLabel(s))} ${s.role?"• "+escapeHtml(s.role):""}</small><span class="shift-response ${view.cls}">${view.label}</span></div>${view.answered?`<details class="shift-change"><summary>${view.changeLabel}</summary>${buttons}</details>`:buttons}</article>`;
 }).join(""):'<p class="muted">Nenhuma escala marcada.</p>';
 const badge=document.getElementById("employeeAgendaBadge");
 if(badge){const pending=future.filter(s=>!s.responseStatus||s.responseStatus==="pending").length;badge.hidden=!!shiftsError||!pending;badge.textContent=pending?String(pending):"";}
 renderShiftPrompt(shiftsError?[]:pendingShiftPrompt(future,today));
 availabilityCalendarDates=new Set(requests.map(u=>u.date));
 if(!availabilityCalendarMonth)availabilityCalendarMonth=today.slice(0,7);
 renderShiftCalendar();
 unavailableTarget.innerHTML=availabilityError?'<p class="form-error">Não foi possível carregar suas indisponibilidades. As escalas continuam disponíveis.</p>':requests.length?requests.map(u=>`<article class="agenda-row"><div><b>${clockShortDateLabel(new Date(u.date+"T12:00:00"))}</b><small>${escapeHtml(u.reason||"Folga avisada")}</small></div><button type="button" class="text-button agenda-action" data-remove-my-availability="${escapeHtml(u.id)}">Já posso trabalhar</button></article>`).join(""):'<p class="muted emp-list-empty">Nenhuma folga avisada.</p>';
}


const recruitmentStages=[
 {id:"new",label:"Novo contato",color:"blue"},
 {id:"review",label:"Em avaliação",color:"amber"},
 {id:"interview",label:"Entrevista agendada",color:"purple"},
 {id:"approved",label:"Aprovado",color:"green"},
 {id:"rejected",label:"Não selecionado",color:"gray"},
 {id:"hired",label:"Contratado",color:"green"}
];
let recruitmentCache=[];
function recruitmentTemplate(){
 return `<div class="welcome-row"><div><div class="eyebrow">BANCO DE TALENTOS</div><h1>Banco de talentos</h1><p class="muted">Organize contatos, avaliações e oportunidades para futuras contratações.</p></div><span class="demo-tag">CAPTAÇÃO</span></div>
 <div class="recruitment-toolbar"><input id="candidateSearch" type="search" placeholder="Pesquisar por nome, telefone ou função..." aria-label="Pesquisar candidatos"><select id="candidateStageFilter" aria-label="Filtrar por etapa"><option value="">Todas as etapas</option>${recruitmentStages.map(s=>`<option value="${s.id}">${s.label}</option>`).join("")}</select><button class="btn btn-outline" id="copyCandidateLinkBtn" type="button">Copiar link</button><button class="btn btn-outline" id="shareCandidateLinkBtn" type="button">Enviar pelo WhatsApp</button><button class="btn btn-dark" id="newCandidateBtn" type="button">+ Novo candidato</button></div>
 <div class="recruitment-summary" id="recruitmentSummary"></div>
 <div class="panel candidate-form-panel" id="candidateFormPanel" hidden><div class="panel-heading"><div><div class="eyebrow">NOVO REGISTRO</div><h2>Cadastrar candidato</h2></div><button class="text-button" id="closeCandidateForm" type="button">Fechar</button></div>
 <form id="candidateForm" class="goal-form"><div class="goal-fields"><label>Nome completo<input id="candidateName" maxlength="100" required></label><label>Celular / WhatsApp<input id="candidatePhone" type="tel" maxlength="25" required></label><label>Função pretendida<input id="candidateRole" maxlength="80" placeholder="Ex.: salão, cozinha, bar" required></label><label>E-mail Google (para acesso futuro)<input id="candidateEmail" type="email" maxlength="120"></label><label>Experiência profissional<input id="candidateExperience" maxlength="300" placeholder="Resumo da experiência"></label><label>Data do primeiro contato<input id="candidateContactDate" type="date" required></label><label>Etapa inicial<select id="candidateStage"><option value="new">Novo contato</option><option value="review">Em avaliação</option><option value="interview">Entrevista agendada</option></select></label></div><label class="candidate-notes-label">Observações<textarea id="candidateNotes" rows="3" maxlength="1000" placeholder="Anotações e histórico do contato"></textarea></label><p class="form-error" id="candidateError" role="alert"></p><button class="btn btn-dark" id="saveCandidateBtn" type="submit">Salvar candidato</button></form></div>
 <div class="candidate-grid" id="candidateGrid"><div class="panel"><p class="muted">Carregando banco de talentos...</p></div></div>`;
}
function renderRecruitmentCards(){
 const term=(document.getElementById("candidateSearch")?.value||"").trim().toLocaleLowerCase("pt-BR");
 const stage=document.getElementById("candidateStageFilter")?.value||"";
 const filtered=recruitmentCache.filter(c=>(!stage||c.stage===stage)&&[c.name,c.phone,...(Array.isArray(c.roles)?c.roles:[c.role||""])].some(v=>(v||"").toLocaleLowerCase("pt-BR").includes(term)));
 const summary=document.getElementById("recruitmentSummary");
 if(summary)summary.innerHTML=recruitmentStages.map(s=>`<div class="recruitment-count"><strong>${recruitmentCache.filter(c=>c.stage===s.id).length}</strong><span>${s.label}</span></div>`).join("");
 const grid=document.getElementById("candidateGrid");if(!grid)return;
 grid.innerHTML=filtered.length?filtered.map(c=>{
  const s=recruitmentStages.find(x=>x.id===c.stage)||recruitmentStages[0];
  return `<article class="candidate-card"><div class="candidate-card-top"><span class="candidate-stage stage-${s.color}">${s.label}</span><small>${dateLabel(c.contactDate)}</small></div><div class="candidate-source">${c.source==="public_link"?"Cadastro pelo link público":"Cadastro interno"}</div><h2>${escapeHtml(c.name)}</h2><p class="candidate-role">${escapeHtml(Array.isArray(c.roles)&&c.roles.length?c.roles.join(" • "):c.role||"")}</p><div class="candidate-meta"><span>☎ ${escapeHtml(c.phone)}</span>${c.hasExperience?`<span>Já trabalhou em bar/restaurante: ${c.hasExperience==="sim"?"Sim":"Não"}</span>`:""}${c.ownTransport?`<span>Transporte próprio: ${c.ownTransport==="sim"?"Sim":"Não"}</span>`:""}${c.experience?`<span>Experiência: ${escapeHtml(c.experience)}</span>`:""}${c.availability?`<span>Disponibilidade: ${escapeHtml(c.availability)}</span>`:""}${c.referralName?`<span>Indicado por: ${escapeHtml(c.referralName)}</span>`:""}</div>${c.notes?`<p class="candidate-notes">${escapeHtml(c.notes)}</p>`:""}<div class="candidate-card-bottom"><label>Atualizar etapa<select class="candidate-stage-select" data-candidate-id="${escapeHtml(c.id)}">${recruitmentStages.map(x=>`<option value="${x.id}" ${x.id===c.stage?"selected":""}>${x.label}</option>`).join("")}</select></label>${c.email?`<small>${escapeHtml(c.email)}</small>`:""}${c.stage==="approved"?`<button class="btn btn-dark candidate-promote" data-candidate-id="${escapeHtml(c.id)}" type="button">Promover para equipe</button>`:""}<button class="text-button candidate-delete" data-candidate-id="${escapeHtml(c.id)}" type="button">Excluir</button></div></article>`;
 }).join(""):'<div class="panel candidate-empty"><b>Nenhum candidato encontrado</b><p class="muted">Ajuste os filtros ou cadastre um novo contato.</p></div>';
}
async function loadRecruitment(){
 const grid=document.getElementById("candidateGrid");if(!grid)return;
 grid.innerHTML='<div class="panel"><p class="muted">Carregando banco de talentos...</p></div>';
 try{
  const snap=await getDocs(collection(db,"recruitment_candidates"));
  recruitmentCache=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.contactDate||"").localeCompare(a.contactDate||""));
  renderRecruitmentCards();
 }catch(error){console.error("Erro ao carregar candidatos:",error);grid.innerHTML='<div class="panel"><p class="form-error">Não foi possível carregar os candidatos. Confira as regras do Firestore.</p></div>';}
}
async function saveCandidate(event){
 event.preventDefault();const form=event.currentTarget,button=document.getElementById("saveCandidateBtn"),error=document.getElementById("candidateError");
 const candidate={name:document.getElementById("candidateName").value.trim(),phone:document.getElementById("candidatePhone").value.trim(),email:document.getElementById("candidateEmail").value.trim().toLowerCase(),role:document.getElementById("candidateRole").value.trim(),experience:document.getElementById("candidateExperience").value.trim(),contactDate:document.getElementById("candidateContactDate").value,stage:document.getElementById("candidateStage").value,notes:document.getElementById("candidateNotes").value.trim(),source:"internal"};
 if(!candidate.name||!candidate.phone||!candidate.role||!candidate.contactDate){error.textContent="Preencha nome, telefone, função e data do contato.";return;}
 button.disabled=true;button.textContent="Salvando...";
 try{const ref=doc(collection(db,"recruitment_candidates"));await setDoc(ref,{...candidate,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:auth.currentUser.uid});form.reset();document.getElementById("candidateFormPanel").hidden=true;await loadRecruitment();}
 catch(err){console.error(err);error.textContent="Não foi possível salvar. Confira as regras do Firestore e tente novamente.";}
 finally{button.disabled=false;button.textContent="Salvar candidato";}
}
async function promoteCandidate(id,button){const candidate=recruitmentCache.find(c=>c.id===id);if(!candidate||candidate.stage!=="approved")return;let email=String(candidate.email||"").trim().toLowerCase();if(!email)email=String(prompt("Informe o e-mail Google verificado que será usado pelo freelancer para acessar o RH:")||"").trim().toLowerCase();if(!email.includes("@")||email.includes(" ")||email.lastIndexOf(".")<=email.indexOf("@")+1){alert("Informe um e-mail válido antes de promover.");return;}if(!confirm(`Criar cadastro ativo para ${candidate.name}? O candidato será mantido no histórico como contratado.`))return;button.disabled=true;try{const matches=await getDocs(query(collection(db,"employees"),where("email","==",email)));if(!matches.empty)throw new Error("Já existe um cadastro com este e-mail. Confira a equipe antes de continuar.");const ref=doc(collection(db,"employees"));const today=todayKey();await setDoc(ref,{uid:ref.id,fullName:candidate.name,phone:candidate.phone||"",email,status:"active",birthDate:"",birthday:"",admissionDate:today,goalsEligibleAt:Timestamp.fromDate(calculateGoalsEligibleAt(today)),goalsManualOverride:false,pixKey:"",roles:rolesFromCandidate(Array.isArray(candidate.roles)&&candidate.roles.length?candidate.roles:candidate.role),source:"recruitment",recruitmentCandidateId:id,linkedUid:null,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:auth.currentUser.uid});await updateDoc(doc(db,"recruitment_candidates",id),{stage:"hired",hiredEmployeeId:ref.id,hiredAt:serverTimestamp(),updatedAt:serverTimestamp()});await Promise.all([loadRecruitment()]);alert("Cadastro criado. O freelancer poderá entrar com a conta Google verificada correspondente ao e-mail informado.");}catch(error){console.error(error);alert(error.message||"Não foi possível promover o candidato.");}finally{button.disabled=false;}}
async function updateCandidateStage(id,stage){
 if(!recruitmentStages.some(s=>s.id===stage))return;
 try{await updateDoc(doc(db,"recruitment_candidates",id),{stage,updatedAt:serverTimestamp()});const item=recruitmentCache.find(c=>c.id===id);if(item)item.stage=stage;renderRecruitmentCards();}
 catch(error){console.error(error);alert("Não foi possível atualizar a etapa do candidato.");await loadRecruitment();}
}
async function deleteCandidate(id){
 const item=recruitmentCache.find(c=>c.id===id);if(!item||!confirm(`Excluir o cadastro de ${item.name}?`))return;
 try{await deleteDoc(doc(db,"recruitment_candidates",id));await loadRecruitment();}
 catch(error){console.error(error);alert("Não foi possível excluir o candidato.");}
}
function bindRecruitment(){
 document.getElementById("copyCandidateLinkBtn").addEventListener("click",async()=>{const url=new URL("cadastro/",window.location.href).href;try{await navigator.clipboard.writeText(url);const button=document.getElementById("copyCandidateLinkBtn");button.textContent="Link copiado!";setTimeout(()=>button.textContent="Copiar link público",2200);}catch(error){prompt("Copie o link de cadastro:",url);}});
 document.getElementById("shareCandidateLinkBtn").addEventListener("click",()=>{const url=new URL("cadastro/",window.location.href).href;const message=`Olá! O Città Boteco de Vinhos está recebendo cadastros para o nosso Banco de Talentos. Se tiver interesse em fazer parte da equipe, preencha seus dados neste link: ${url}`;window.open(`https://wa.me/?text=${encodeURIComponent(message)}`,"_blank","noopener");});
 document.getElementById("newCandidateBtn").addEventListener("click",()=>{document.getElementById("candidateFormPanel").hidden=false;document.getElementById("candidateName").focus();});
 document.getElementById("closeCandidateForm").addEventListener("click",()=>document.getElementById("candidateFormPanel").hidden=true);
 document.getElementById("candidateForm").addEventListener("submit",saveCandidate);
 document.getElementById("candidateSearch").addEventListener("input",renderRecruitmentCards);
 document.getElementById("candidateStageFilter").addEventListener("change",renderRecruitmentCards);
 document.getElementById("candidateGrid").addEventListener("change",event=>{if(event.target.matches(".candidate-stage-select"))updateCandidateStage(event.target.dataset.candidateId,event.target.value);});
 document.getElementById("candidateGrid").addEventListener("click",event=>{const promote=event.target.closest(".candidate-promote");if(promote)promoteCandidate(promote.dataset.candidateId,promote);const btn=event.target.closest(".candidate-delete");if(btn)deleteCandidate(btn.dataset.candidateId);});
 loadRecruitment();
}


let serviceTeam=[];
function timeClockAdminTemplate(){
 return '<div class="panel"><div class="panel-heading"><div><div class="eyebrow">PONTO DO DIA</div><h2>Ponto do dia</h2></div><button class="btn btn-outline" id="reloadTimeClock" type="button">Atualizar</button></div><label class="clock-day-filter">Dia<input id="clockDayFilter" type="date"></label><p class="muted" id="clockDayStats">Carregando marcações...</p><div id="clockAdminNotice" class="clock-admin-notice" role="status" aria-live="assertive" hidden></div><div id="timeClockAdminList"><p class="muted">Carregando marcações...</p></div></div>';
}
function clockEntryDayKey(value){
 const date=value&&typeof value.toDate==="function"?value.toDate():value instanceof Date?value:null;
 if(!date)return "";
 const parts=new Intl.DateTimeFormat("en-US",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
 const values=Object.fromEntries(parts.map(part=>[part.type,part.value]));
 return values.year+"-"+values.month+"-"+values.day;
}
function clockDayPaymentId(day,employeeId){return day+"_"+employeeId;}
function renderTimeClockAdmin(){
 const target=document.getElementById("timeClockAdminList"),dateInput=document.getElementById("clockDayFilter");
 if(!target)return;
 const day=dateInput?.value||workDayKeyAt(),byEmployee=new Map();
 timeClockAdminRows.filter(entry=>clockEntryDayKey(entry.entryAt)===day).forEach(entry=>{
  const employeeId=entry.employeeId||entry.uid||entry.id;
  if(!byEmployee.has(employeeId))byEmployee.set(employeeId,{employeeId,name:entry.employeeName||"Freelancer",entries:[]});
  byEmployee.get(employeeId).entries.push(entry);
 });
 const groups=[...byEmployee.values()].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"));
 const entryCount=groups.reduce((sum,group)=>sum+group.entries.length,0),openCount=groups.reduce((sum,group)=>sum+group.entries.filter(entry=>!entry.exitAt).length,0);
 const stats=document.getElementById("clockDayStats");
 if(stats)stats.textContent=groups.length+" colaborador(es) no dia • "+entryCount+" marcação(ões) • "+openCount+" em andamento";
 target.innerHTML=groups.length?groups.map(group=>{
  group.entries.sort((a,b)=>(a.entryAt?.toMillis?.()||0)-(b.entryAt?.toMillis?.()||0));
  const completedMinutes=group.entries.reduce((sum,entry)=>sum+(entry.exitAt?clockDurationMinutes(entry.entryAt,entry.exitAt)||0:0),0),openEntries=group.entries.filter(entry=>!entry.exitAt).length;
  const totalHours='<small class="clock-day-total">Horas encerradas: '+clockFormatMinutes(completedMinutes)+(openEntries?' • '+openEntries+' registro(s) em andamento, ainda não somado(s)':'')+'</small>';
  const entryDetails=group.entries.map(entry=>{
   const note=entry.entryAdjustmentReason||entry.adjustmentReason||"";
   const label=entry.entryAdjusted?"Entrada ajustada pelo RH":entry.manuallyAdded?(entry.exitManuallyAdded?"Turno registrado pelo RH":"Entrada registrada pelo RH"):"";
   const adjust='<button class="btn btn-outline" type="button" data-adjust-clock="'+escapeHtml(entry.id)+'">Ajustar entrada</button>';
   const exitLabel=entry.exitAdjusted?"Saída ajustada pelo RH":"";
   const exitNote=entry.exitAdjustmentReason||"";
   const adjustExit='<button class="btn btn-outline" type="button" data-adjust-exit="'+escapeHtml(entry.id)+'">'+(entry.exitAt?"Corrigir saída":"Registrar saída esquecida")+'</button>';
   const removeEntry='<button class="btn btn-outline btn-danger-outline" type="button" data-delete-clock="'+escapeHtml(entry.id)+'">Excluir marcação</button>';
   const exitDisplay=entry.exitAt?(clockEntryDayKey(entry.exitAt)!==clockEntryDayKey(entry.entryAt)?clockDateLabel(entry.exitAt)+' '+clockTimeLabel(entry.exitAt):clockTimeLabel(entry.exitAt)):"em aberto";
   return '<div class="clock-entry-detail"><small>Entrada '+clockTimeLabel(entry.entryAt)+' • Saída '+exitDisplay+(label?' • '+label:'')+(exitLabel?' • '+exitLabel:'')+(note?' • Motivo: '+escapeHtml(note):'')+(exitNote?' • Motivo da saída: '+escapeHtml(exitNote):'')+'</small>'+adjust+adjustExit+removeEntry+'</div>';
  }).join("");
  return '<article class="clock-day-row"><div class="clock-day-person"><b>'+escapeHtml(group.name)+'</b>'+totalHours+entryDetails+'</div></article>';
 }).join(""):'<p class="muted">Nenhuma marcação neste dia.</p>';
 const showForgottenForm=(formId,focusId)=>{showClockForm(formId);const form=document.getElementById(formId);requestAnimationFrame(()=>{form.scrollIntoView({behavior:"smooth",block:"center"});document.getElementById(focusId).focus();});};
 target.querySelectorAll("[data-adjust-clock]").forEach(button=>button.addEventListener("click",()=>{
  const entry=timeClockAdminRows.find(item=>item.id===button.dataset.adjustClock);if(!entry)return;
  document.getElementById("adjustClockEntryId").value=entry.id;
  document.getElementById("adjustClockDate").value=clockEntryDayKey(entry.entryAt);
  document.getElementById("adjustClockTime").value=clockTimeLabel(entry.entryAt);
  document.getElementById("adjustClockReason").value="";
  showForgottenForm("adjustClockEntryForm","adjustClockTime");
 }));
 target.querySelectorAll("[data-delete-clock]").forEach(button=>button.addEventListener("click",()=>deleteClockEntry(button.dataset.deleteClock,button)));
 target.querySelectorAll("[data-adjust-exit]").forEach(button=>button.addEventListener("click",()=>{
  const entry=timeClockAdminRows.find(item=>item.id===button.dataset.adjustExit);if(!entry)return;
  document.getElementById("adjustClockExitId").value=entry.id;
  document.getElementById("adjustClockExitDate").value=entry.exitAt?clockEntryDayKey(entry.exitAt):clockEntryDayKey(entry.entryAt);
  document.getElementById("adjustClockExitTime").value=entry.exitAt?clockTimeLabel(entry.exitAt):"";
  document.getElementById("adjustClockExitReason").value=entry.exitAt?"":"Esqueceu de marcar a saída";
  document.getElementById("adjustClockExitHeading").textContent=entry.exitAt?"Corrigir saída":"Registrar saída esquecida";
  showForgottenForm("adjustClockExitForm","adjustClockExitTime");
 }));
 if(pendingExitFixId){const btn=target.querySelector('[data-adjust-exit="'+CSS.escape(pendingExitFixId)+'"]');if(btn){pendingExitFixId=null;btn.click();}}
}
// Mostra um formulário de correção por vez, logo acima da lista do dia.
function showClockForm(formId){
 ["manualClockEntryForm","adjustClockEntryForm","adjustClockExitForm"].forEach(id=>{const form=document.getElementById(id);if(form)form.hidden=id!==formId;});
}
function showForgottenShiftForm(){
 const employee=document.getElementById("forgotEntryEmployee"),date=document.getElementById("clockDayFilter")?.value||workDayKeyAt();
 document.getElementById("forgotEntryDate").value=date;syncForgotExitDate(true);
 document.getElementById("manualClockEntryError").textContent="";
 showClockForm("manualClockEntryForm");
 const form=document.getElementById("manualClockEntryForm");
 requestAnimationFrame(()=>{form.scrollIntoView({behavior:"smooth",block:"center"});employee?.focus();});
}
// Data da saída acompanha a data do turno: mesmo dia ou dia seguinte.
let forgotShiftDateSeen="";
function syncForgotExitDate(reset=false){
 const date=document.getElementById("forgotEntryDate")?.value||"",exitInput=document.getElementById("forgotExitDate");if(!exitInput)return;
 const wasNextDay=!reset&&forgotShiftDateSeen&&exitInput.value===addDaysToDateKey(forgotShiftDateSeen,1);
 exitInput.min=date;exitInput.max=date?addDaysToDateKey(date,1):"";
 exitInput.value=date?(wasNextDay?addDaysToDateKey(date,1):date):"";
 forgotShiftDateSeen=date;updateForgotExitShortcuts();
}
function setForgotExitDay(nextDay){
 const date=document.getElementById("forgotEntryDate")?.value,error=document.getElementById("manualClockEntryError");
 if(!date){error.textContent="Informe primeiro a data do turno.";return;}
 document.getElementById("forgotExitDate").value=nextDay?addDaysToDateKey(date,1):date;
 error.textContent="";updateForgotExitShortcuts();
}
function updateForgotExitShortcuts(){
 const date=document.getElementById("forgotEntryDate")?.value,end=document.getElementById("forgotExitDate")?.value;
 const same=document.getElementById("forgotExitSameDay"),next=document.getElementById("forgotExitNextDay");if(!same||!next)return;
 const isSame=!!date&&end===date,isNext=!!date&&end===addDaysToDateKey(date,1);
 same.setAttribute("aria-pressed",String(isSame));same.classList.toggle("btn-dark",isSame);same.classList.toggle("btn-outline",!isSame);
 next.setAttribute("aria-pressed",String(isNext));next.classList.toggle("btn-dark",isNext);next.classList.toggle("btn-outline",!isNext);
}
// Saída antes da entrada no mesmo dia normalmente é turno que passou da meia-noite.
function suggestForgotNextDay(){
 const date=document.getElementById("forgotEntryDate")?.value,exitDate=document.getElementById("forgotExitDate"),start=document.getElementById("forgotEntryTime")?.value,end=document.getElementById("forgotExitTime")?.value;
 if(date&&exitDate&&start&&end&&exitDate.value===date&&end<=start){exitDate.value=addDaysToDateKey(date,1);updateForgotExitShortcuts();}
}
function showNewClockEntryNotice(entry){
 if(entry.source!=="employee")return;
 const notice=document.getElementById("clockAdminNotice");if(!notice)return;
 const name=entry.employeeName||"Colaborador",time=clockTimeLabel(entry.entryAt);
 notice.innerHTML='<div><b>Nova entrada registrada</b><span>'+escapeHtml(name)+' • '+escapeHtml(time)+'</span></div><button class="text-button" type="button" data-dismiss-clock-notice>Dispensar</button>';
 notice.hidden=false;
 if(typeof Notification!=="undefined"&&Notification.permission==="granted"){
  try{const browserNotice=new Notification("Nova entrada no Ponto do dia",{body:name+" registrou entrada às "+time+"."});browserNotice.onclick=()=>window.focus();}catch(error){console.warn(error);}
 }
}
function enableClockBrowserNotifications(){
 const status=document.getElementById("clockNotificationStatus");
 if(typeof Notification==="undefined"){if(status)status.textContent="Este navegador não oferece notificações.";return;}
 if(Notification.permission==="granted"){if(status)status.textContent="Avisos do navegador ativados.";return;}
 if(Notification.permission==="denied"){if(status)status.textContent="Notificações bloqueadas nas configurações do navegador.";return;}
 Notification.requestPermission().then(permission=>{if(status)status.textContent=permission==="granted"?"Avisos do navegador ativados.":"Avisos nesta tela continuam ativos.";});
}
function saoPauloClockDate(dateValue,timeValue){
 if(!dateValue||!timeValue)return null;
 const date=new Date(dateValue+"T"+timeValue+":00-03:00");
 return Number.isNaN(date.getTime())?null:date;
}
async function loadClockEntryEmployees(){
 const select=document.getElementById("forgotEntryEmployee"),reportSelect=document.getElementById("clockReportEmployee");if(!select&&!reportSelect)return;
 try{
  const snap=await getDocs(collection(db,"employees"));
  const people=snap.docs.map(item=>({id:item.id,...item.data()})).filter(person=>person.status==="active").sort((a,b)=>(a.fullName||"").localeCompare(b.fullName||"","pt-BR"));
  const options=people.map(person=>'<option value="'+escapeHtml(person.id)+'">'+escapeHtml(person.fullName||"Colaborador")+'</option>').join("");
  if(select)select.innerHTML='<option value="">Selecione</option>'+options;
  if(reportSelect)reportSelect.innerHTML='<option value="">Todos</option>'+options;
 }catch(error){console.error(error);const message=document.getElementById("manualClockEntryError");if(message)message.textContent="Não foi possível carregar os colaboradores ativos.";}
}
async function saveForgottenClockEntry(event){
 event.preventDefault();
 const errorEl=document.getElementById("manualClockEntryError"),button=document.getElementById("saveForgottenEntry");
 const employeeId=document.getElementById("forgotEntryEmployee").value,employee=document.getElementById("forgotEntryEmployee"),date=document.getElementById("forgotEntryDate").value,time=document.getElementById("forgotEntryTime").value,reason=document.getElementById("forgotEntryReason").value.trim();
 const exitDateValue=document.getElementById("forgotExitDate").value,exitTime=document.getElementById("forgotExitTime").value;
 const entryDate=saoPauloClockDate(date,time);
 if(!employeeId||!entryDate){errorEl.textContent="Selecione o colaborador, a data e o horário da entrada.";return;}
 if(entryDate.getTime()>Date.now()){errorEl.textContent="O horário da entrada não pode estar no futuro.";return;}
 let exitDate=null;
 if(exitTime){
  if(exitDateValue!==date&&exitDateValue!==addDaysToDateKey(date,1)){errorEl.textContent="A data da saída deve ser o mesmo dia do turno ou o dia seguinte.";return;}
  exitDate=saoPauloClockDate(exitDateValue,exitTime);
  const validation=validateClockExit(entryDate,exitDate,new Date());
  if(!validation.valid){errorEl.textContent=validation.reason==="exit-before-entry"?"A saída deve ser posterior à entrada. Se o turno passou da meia-noite, marque a saída no dia seguinte.":validation.reason==="exit-in-future"?"A saída não pode estar no futuro.":validation.reason==="shift-too-long"?"O turno não pode ultrapassar 16 horas; confira a data e o horário.":"Não foi possível validar as datas do turno.";return;}
 }
 const sameDay=await getDocs(clockEntriesRangeQuery(date,date)).catch(()=>null);
 if((sameDay?sameDay.docs.map(d=>d.data()):timeClockAdminRows).some(item=>(item.employeeId||item.uid)===employeeId&&clockEntryDayKey(item.entryAt)===date)){errorEl.textContent="Já há uma marcação desta pessoa neste dia. Use “Ajustar entrada” ou “Corrigir saída” na marcação existente.";return;}
 const name=employee.selectedOptions[0]?.textContent||"Colaborador";
 button.disabled=true;
 try{
  const record={employeeId,uid:employeeId,employeeName:name,entryAt:Timestamp.fromDate(entryDate),exitAt:exitDate?Timestamp.fromDate(exitDate):null,entryLatitude:null,entryLongitude:null,entryAccuracy:null,entryDistanceMeters:null,entryLocationCapturedAt:null,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),source:"admin_manual",manuallyAdded:true,adjustmentReason:reason,createdBy:auth.currentUser.uid};
  if(exitDate)record.exitManuallyAdded=true;
  await setDoc(doc(collection(db,"time_entries")),record);
  errorEl.textContent=exitDate?"Turno registrado.":"Entrada registrada. Registre a saída quando o turno terminar.";
  document.getElementById("forgotEntryTime").value="";
  document.getElementById("forgotExitTime").value="";
  document.getElementById("forgotEntryReason").value="";
  syncForgotExitDate(true);
 }catch(error){console.error(error);errorEl.textContent="Não foi possível registrar o turno. Verifique as permissões do Firestore.";}
 finally{button.disabled=false;}
}
// Travas comuns às correções de ponto: não altera ponto importado, de competência fechada ou já pago.
async function assertClockEntryEditable(entry,workDates){
 const employeeId=entry.employeeId||entry.uid||"";
 const linkedPayroll=await getDocs(query(collection(db,"payroll_entries"),where("sourceTimeEntryId","==",entry.id)));
 if(!linkedPayroll.empty)throw new Error("Este ponto já foi importado para conferência da folha. O registro de origem foi preservado.");
 for(const workDate of [...new Set(workDates.filter(Boolean))]){
  const [closureSnap,dayPaymentSnap]=await Promise.all([
   getDoc(doc(db,"payroll_closures",workDate.slice(0,7))),
   employeeId?getDoc(doc(db,"daily_payments",clockDayPaymentId(workDate,employeeId))):Promise.resolve(null)
  ]);
  if(closureSnap.exists())throw new Error("A competência deste ponto já foi fechada. O snapshot histórico foi preservado.");
  if(dayPaymentSnap?.exists()&&dayPaymentSnap.data().status==="paid")throw new Error("A diária de "+dateLabel(workDate)+" já foi marcada como paga. Desmarque o pagamento antes de corrigir.");
 }
}
async function saveAdjustedClockEntry(event){
 event.preventDefault();
 const errorEl=document.getElementById("adjustClockEntryError"),button=document.getElementById("saveAdjustedClock");
 const entryId=document.getElementById("adjustClockEntryId").value,date=document.getElementById("adjustClockDate").value,time=document.getElementById("adjustClockTime").value,reason=document.getElementById("adjustClockReason").value.trim();
 const entryDate=saoPauloClockDate(date,time),entry=timeClockAdminRows.find(item=>item.id===entryId);
 if(!entry||!entryDate){errorEl.textContent="Informe uma data e um horário válidos.";return;}
 if(entryDate.getTime()>Date.now()){errorEl.textContent="O horário da entrada não pode estar no futuro.";return;}
 const exitDate=entry.exitAt?.toDate?.();
 if(exitDate){
  const validation=validateClockExit(entryDate,exitDate,new Date(Math.max(Date.now(),exitDate.getTime())));
  if(!validation.valid){errorEl.textContent=validation.reason==="exit-before-entry"?"A entrada precisa ser antes da saída ("+clockDateLabel(exitDate)+" "+clockTimeLabel(exitDate)+"). Se a saída está errada, corrija a saída primeiro.":validation.reason==="shift-too-long"?"Com essa entrada o turno passaria de 16 horas; confira a data e o horário.":"Não foi possível validar as datas do turno.";return;}
 }else if(Date.now()-entryDate.getTime()>16*3600000){errorEl.textContent="Com essa entrada o turno em aberto passaria de 16 horas. Confira a data ou registre a saída.";return;}
 button.disabled=true;button.textContent="Verificando...";
 try{
  await assertClockEntryEditable(entry,[clockEntryDayKey(entry.entryAt),date]);
  const history=Array.isArray(entry.entryAdjustmentHistory)?[...entry.entryAdjustmentHistory]:[];
  history.push({previousEntryAt:entry.entryAt?.toDate?.().toISOString()||null,correctedEntryAt:entryDate.toISOString(),reason,adjustedBy:auth.currentUser.uid,adjustedAt:new Date().toISOString()});
  const patch={entryAt:Timestamp.fromDate(entryDate),updatedAt:serverTimestamp(),entryAdjusted:true,entryAdjustmentReason:reason,entryAdjustedBy:auth.currentUser.uid,entryAdjustedAt:serverTimestamp(),entryAdjustmentHistory:history};
  if(!entry.originalEntryAt)patch.originalEntryAt=entry.entryAt;
  await updateDoc(doc(db,"time_entries",entryId),patch);
  errorEl.textContent="Horário corrigido. O horário anterior ficou no histórico.";
  document.getElementById("adjustClockEntryForm").hidden=true;
 }catch(error){console.error(error);errorEl.textContent=error.message||"Não foi possível corrigir o horário. Verifique as permissões do Firestore.";}
 finally{button.disabled=false;button.textContent="Salvar ajuste";}
}
async function saveAdjustedClockExit(event){
 event.preventDefault();
 const errorEl=document.getElementById("adjustClockExitError"),button=document.getElementById("saveAdjustedClockExit");
 const entryId=document.getElementById("adjustClockExitId").value,date=document.getElementById("adjustClockExitDate").value,time=document.getElementById("adjustClockExitTime").value,reason=document.getElementById("adjustClockExitReason").value.trim();
 let exitDate=saoPauloClockDate(date,time);const entry=timeClockAdminRows.find(item=>item.id===entryId);
 if(!entry||!exitDate||!reason){errorEl.textContent="Informe a data, o horário real da saída e o motivo do ajuste.";return;}
 const entryDate=entry.entryAt?.toDate?.();
 // Saída "antes" da entrada no mesmo dia é turno que passou da meia-noite: vai para o dia seguinte.
 if(entryDate&&date===clockEntryDayKey(entry.entryAt)&&exitDate<=entryDate){const next=addDaysToDateKey(date,1);exitDate=saoPauloClockDate(next,time);document.getElementById("adjustClockExitDate").value=next;}
 const validation=validateClockExit(entryDate,exitDate,new Date());
 if(!validation.valid){
  errorEl.textContent=validation.reason==="exit-before-entry"?"A saída deve ser posterior à entrada.":validation.reason==="exit-in-future"?"A saída não pode estar no futuro.":validation.reason==="shift-too-long"?"O turno não pode ultrapassar 16 horas; confira a data e o horário.":"Não foi possível validar as datas do turno.";
  return;
 }
 button.disabled=true;button.textContent="Verificando...";
 try{
  await assertClockEntryEditable(entry,[clockEntryDayKey(entry.entryAt)]);
  const history=Array.isArray(entry.exitAdjustmentHistory)?[...entry.exitAdjustmentHistory]:[];
  history.push({previousExitAt:entry.exitAt?.toDate?.().toISOString()||null,correctedExitAt:exitDate.toISOString(),reason,adjustedBy:auth.currentUser.uid});
  const patch={exitAt:Timestamp.fromDate(exitDate),updatedAt:serverTimestamp(),exitAdjusted:true,exitAdjustmentReason:reason,exitAdjustedBy:auth.currentUser.uid,exitAdjustedAt:serverTimestamp(),exitAdjustmentHistory:history};
  if(!Object.prototype.hasOwnProperty.call(entry,"originalExitAt"))patch.originalExitAt=entry.exitAt||null;
  await updateDoc(doc(db,"time_entries",entryId),patch);
  errorEl.textContent="Saída registrada/corrigida. O horário original foi preservado no histórico do ajuste.";
  document.getElementById("adjustClockExitForm").hidden=true;
 }catch(error){console.error(error);errorEl.textContent=error.message||"Não foi possível corrigir a saída. Verifique as permissões do Firestore.";}
 finally{button.disabled=false;button.textContent="Salvar saída real";}
}
async function deleteClockEntry(entryId,button){
 const entry=timeClockAdminRows.find(item=>item.id===entryId);if(!entry)return;
 const name=entry.employeeName||"Colaborador",workDate=clockEntryDayKey(entry.entryAt),employeeId=entry.employeeId||entry.uid||"";
 const exitText=entry.exitAt?clockTimeLabel(entry.exitAt):"em aberto";
 const summary=name+" • "+(workDate?workDate.split("-").reverse().join("/"):"sem data")+" • Entrada "+clockTimeLabel(entry.entryAt)+" • Saída "+exitText;
 const answer=window.prompt("Excluir marcação de ponto\n"+summary+"\n\nInforme o motivo da exclusão (ex.: marcação duplicada):");
 if(answer===null)return;
 const reason=answer.trim();
 if(!reason){alert("A exclusão foi cancelada: informe o motivo para excluir a marcação.");return;}
 const originalText=button.textContent;
 button.disabled=true;button.textContent="Verificando...";
 try{
  const linkedPayroll=await getDocs(query(collection(db,"payroll_entries"),where("sourceTimeEntryId","==",entryId)));
  if(!linkedPayroll.empty)throw new Error("Esta marcação já foi importada para a conferência da folha e não pode ser excluída. Remova primeiro o lançamento na folha, se for o caso.");
  const [closureSnap,dayPaymentSnap]=await Promise.all([
   workDate?getDoc(doc(db,"payroll_closures",workDate.slice(0,7))):Promise.resolve(null),
   workDate&&employeeId?getDoc(doc(db,"daily_payments",clockDayPaymentId(workDate,employeeId))):Promise.resolve(null)
  ]);
  if(closureSnap?.exists())throw new Error("A competência desta marcação já foi fechada. A marcação foi preservada.");
  if(dayPaymentSnap?.exists()&&dayPaymentSnap.data().status==="paid")throw new Error("A diária deste dia já foi marcada como paga. Desmarque o pagamento antes de excluir a marcação.");
  if(!window.confirm("Confirma a exclusão desta marcação?\n"+summary+"\nMotivo: "+reason+"\n\nUma cópia ficará guardada no histórico de exclusões."))return;
  const {id:_ignored,...entryData}=entry;
  const batch=writeBatch(db);
  batch.set(doc(db,"time_entry_deletions",entryId),{timeEntryId:entryId,employeeId,employeeName:name,workDate,reason,deletedBy:auth.currentUser.uid,deletedAt:serverTimestamp(),entry:entryData});
  batch.delete(doc(db,"time_entries",entryId));
  await batch.commit();
 }catch(error){console.error(error);alert(error.message||"Não foi possível excluir a marcação. Verifique as permissões do Firestore.");}
 finally{if(button.isConnected){button.disabled=false;button.textContent=originalText;}}
}
function loadTimeClockAdmin(){
 const target=document.getElementById("timeClockAdminList");if(!target)return;
 if(timeClockAdminUnsubscribe)timeClockAdminUnsubscribe();
 timeClockAdminKnownIds=null;target.innerHTML='<p class="muted">Carregando marcações...</p>';
 const day=document.getElementById("clockDayFilter")?.value||workDayKeyAt();
 timeClockAdminUnsubscribe=onSnapshot(clockEntriesRangeQuery(day,day),{includeMetadataChanges:true},snap=>{
  const serverSnapshot=!snap.metadata.fromCache;
  if(serverSnapshot&&timeClockAdminKnownIds===null)timeClockAdminKnownIds=new Set(snap.docs.map(item=>item.id));
  else if(serverSnapshot){
   snap.docChanges().forEach(change=>{if(change.type==="added"&&!timeClockAdminKnownIds.has(change.doc.id))showNewClockEntryNotice({id:change.doc.id,...change.doc.data()});});
   snap.docs.forEach(item=>timeClockAdminKnownIds.add(item.id));
  }
  timeClockAdminRows=snap.docs.map(item=>({id:item.id,...item.data()}));renderTimeClockAdmin();
 },error=>{console.error(error);const list=document.getElementById("timeClockAdminList");if(list)list.innerHTML='<p class="form-error">Não foi possível carregar os registros. Verifique as regras do Firestore.</p>';});
}
function legacyPayrollMarkup(){
 return `<div class="welcome-row"><div><div class="eyebrow">FECHAMENTO DA EQUIPE</div><h1>Ponto e pagamentos</h1><p class="muted">Registre a taxa de serviço de cada noite e faça o rateio entre quem trabalhou.</p></div><span class="demo-tag">RATEIO DA TAXA</span></div>
 <div class="panel"><div class="eyebrow">TAXA DE SERVIÇO • 10%</div><h2>Fechamento da noite</h2>
 <form id="serviceForm" class="goal-form"><div class="goal-fields service-fields">
 <label>Data da noite<input id="serviceDate" type="date" required></label>
 <label>Total captado em 10% (R$)<input id="serviceAmount" type="number" min="0.01" step="0.01" placeholder="0,00" required></label>
 <label>Quanto da taxa vai para a equipe (%)<input id="servicePercent" type="number" min="1" max="100" step="0.1" inputmode="decimal" placeholder="Ex.: 30" required></label>
 </div><div class="service-percent-chips" id="servicePercentChips" aria-label="Atalhos de percentual">${PAYOUT_PERCENT_OPTIONS.map(v=>`<button class="employee-choice" type="button" data-service-percent="${v}">${v}%</button>`).join("")}</div>
 <div class="service-method"><b>Como dividir</b><div class="service-method-chips" id="serviceMethodChips" role="group" aria-label="Como dividir a taxa"><button class="employee-choice" type="button" data-service-method="equal">Igual para todos</button><button class="employee-choice" type="button" data-service-method="hours">Por horas trabalhadas</button></div><details class="service-method-help"><summary>ⓘ Como funciona</summary><p class="muted"><b>Igual</b>: todos recebem o mesmo valor. <b>Por horas</b>: cada um recebe pela parte das horas da noite que trabalhou, pelo ponto. Ex.: taxa de R$ 300, Ana fez 8h e Bruno 4h (12h no total): Ana leva 8/12 = R$ 200 e Bruno 4/12 = R$ 100. Quem não tem horas no ponto fica fora nessa opção. A escolha fica salva na noite.</p></details></div>
 <div class="service-team-heading"><b>Quem recebe a taxa</b><span id="serviceSelectedCount">Carregando...</span></div>
 <p class="muted service-team-hint">Já vem marcado quem bateu ponto nesta data. Toque no nome para tirar ou colocar.</p>
 <div id="serviceOpenWarning" class="service-open-warning" role="alert"></div><div id="serviceTeamButtons" class="employee-choice-buttons"><p class="muted">Carregando registros de trabalho...</p></div>
 <label class="service-add-person">Adicionar quem não bateu ponto<select id="serviceAddPerson"><option value="">Escolher pessoa...</option></select></label>
 <div id="serviceCorrectionNote"></div>
 <div class="service-preview" id="servicePreview"><p class="muted">Informe o valor e confirme os registros de trabalho desta data para visualizar o rateio.</p></div>
 <p class="form-error" id="serviceError" role="alert"></p><button class="btn btn-dark" id="saveServiceBtn" type="submit" disabled>Salvar fechamento da noite</button></form></div>
 <div class="panel"><div class="panel-heading"><div><div class="eyebrow">REGISTROS ANTERIORES</div><h2>Histórico de taxa de serviço</h2></div><button class="btn btn-dark" id="reloadServiceHistory" type="button">Atualizar</button></div><div id="serviceHistory"><p class="muted">Carregando histórico...</p></div></div>
 <div class="panel"><div class="eyebrow">VALOR DA HORA</div><h2>Configurar remuneração por freelancer</h2><p class="muted">Cada valor tem uma data de início. Lançamentos novos usam a tarifa vigente no dia trabalhado; valores já lançados ou aprovados permanecem como snapshot.</p><div id="payrollRates"><p class="muted">Carregando equipe...</p></div><div class="holiday-box" id="holidayBox"><div class="eyebrow">DOMINGOS E FERIADOS</div><h3>Feriados de Limeira/SP</h3><p class="muted">Todo domingo e nestas datas vale o valor de <b>domingo/feriado</b> de cada pessoa (quem não tiver recebe o normal). O dia conta pela noite em que o turno começou. Dias já pagos não mudam.</p><div class="holiday-year"><button class="btn btn-outline" type="button" data-holiday-year="-1" aria-label="Ano anterior">‹</button><b id="holidayYear"></b><button class="btn btn-outline" type="button" data-holiday-year="1" aria-label="Próximo ano">›</button></div><ul class="holiday-list" id="holidayList"><li class="muted">Carregando...</li></ul><form class="holiday-add" id="holidayAddForm"><label>Data<input id="holidayDate" type="date" required></label><label>Nome<input id="holidayName" type="text" maxlength="60" placeholder="Ex.: Carnaval"></label><button class="btn btn-dark" type="submit">Adicionar feriado</button></form><p class="form-error" id="holidayMessage" role="status"></p></div></div>
 <div class="panel"><div class="panel-heading"><div><div class="eyebrow">PONTO DO DIA</div><h2>Ponto do dia</h2></div><div><button class="btn btn-outline" id="enableClockNotifications" type="button">Ativar aviso no navegador</button> <button class="btn btn-outline" id="reloadTimeClock" type="button">Atualizar</button> <button class="btn btn-dark" id="addForgottenShift" type="button">Adicionar turno esquecido</button></div></div><p class="muted">Confira a entrada, a saída e as horas de cada pessoa no dia. Se algo estiver errado ou faltando, corrija aqui mesmo.</p><div class="clock-day-toolbar"><label>Dia<input id="clockDayFilter" type="date"></label><span id="clockDayStats" class="clock-day-stats">Carregando marcações...</span><small id="clockNotificationStatus" class="muted">Avisos nesta tela já estão ativos.</small></div><div id="clockAdminNotice" class="clock-admin-notice" role="status" aria-live="assertive" hidden></div><form id="manualClockEntryForm" class="clock-adjust-form" hidden><div class="eyebrow">TURNO ESQUECIDO</div><h3>Adicionar turno esquecido</h3><p class="muted">Use quando a pessoa trabalhou e não marcou o ponto no celular. Deixe a saída em branco se ela ainda está trabalhando.</p><div class="clock-adjust-fields"><label>Colaborador<select id="forgotEntryEmployee" required><option value="">Carregando colaboradores...</option></select></label><label>Data do turno<input id="forgotEntryDate" type="date" required></label><label>Hora de entrada<input id="forgotEntryTime" type="time" required></label><label>Data da saída<input id="forgotExitDate" type="date"></label><label>Hora de saída<input id="forgotExitTime" type="time"></label></div><div class="hours-exit-shortcuts"><span class="muted">Saída em:</span> <button class="btn btn-outline" id="forgotExitSameDay" type="button" aria-pressed="false">Mesmo dia</button> <button class="btn btn-outline" id="forgotExitNextDay" type="button" aria-pressed="false">Dia seguinte</button></div><label>Motivo (opcional)<input id="forgotEntryReason" maxlength="300" placeholder="Ex.: esqueceu de registrar no celular"></label><p class="form-error" id="manualClockEntryError" role="status"></p><div class="clock-adjust-actions"><button class="btn btn-dark" id="saveForgottenEntry" type="submit">Salvar turno</button><button class="btn btn-outline" id="cancelForgottenEntry" type="button">Cancelar</button></div></form><form id="adjustClockEntryForm" class="clock-adjust-form" hidden><div class="eyebrow">CORRIGIR MARCAÇÃO</div><h3>Ajustar horário de entrada</h3><input id="adjustClockEntryId" type="hidden"><div class="clock-adjust-fields"><label>Data<input id="adjustClockDate" type="date" required></label><label>Hora real de entrada<input id="adjustClockTime" type="time" required></label></div><label>Motivo (opcional)<input id="adjustClockReason" maxlength="300" placeholder="Informe o motivo, se desejar"></label><p class="form-error" id="adjustClockEntryError" role="status"></p><div class="clock-adjust-actions"><button class="btn btn-dark" id="saveAdjustedClock" type="submit">Salvar ajuste</button><button class="btn btn-outline" id="cancelAdjustedClock" type="button">Cancelar</button></div></form><form id="adjustClockExitForm" class="clock-adjust-form" hidden><div class="eyebrow">REGISTRAR OU CORRIGIR SAÍDA</div><h3 id="adjustClockExitHeading">Registrar saída esquecida</h3><input id="adjustClockExitId" type="hidden"><div class="clock-adjust-fields"><label>Data da saída<input id="adjustClockExitDate" type="date" required></label><label>Horário real da saída<input id="adjustClockExitTime" type="time" required></label></div><label>Motivo do ajuste<input id="adjustClockExitReason" maxlength="300" placeholder="Ex.: esqueceu de marcar ao terminar o turno" required></label><p class="form-error" id="adjustClockExitError" role="status"></p><div class="clock-adjust-actions"><button class="btn btn-dark" id="saveAdjustedClockExit" type="submit">Salvar saída real</button><button class="btn btn-outline" id="cancelAdjustedClockExit" type="button">Cancelar</button></div></form><div id="timeClockAdminList"><p class="muted">Carregando marcações...</p></div></div>
 `;
}
// --- Pagar: tela única de pagamento, calculada direto do ponto ---
// Valor do dia = horas do ponto × valor-hora vigente + parte da taxa de serviço.
// Ao marcar como pago, o valor do dia fica gravado em daily_payments.
function payScreenTemplate(){
 const panel=document.createElement("div");panel.className="panel pay-screen";
 panel.innerHTML=`<div class="pay-toolbar"><div class="pay-quick" role="group" aria-label="Período"><button class="btn btn-outline" type="button" data-pay-range="open">Em aberto</button><button class="btn btn-outline" type="button" data-pay-range="month">Este mês</button><button class="btn btn-outline" type="button" data-pay-range="last">Mês passado</button></div><details class="pay-more"><summary>Outro período e opções</summary><div class="pay-period"><label>De<input id="payFrom" type="date"></label><label>Até<input id="payTo" type="date"></label></div><label class="pay-show-paid"><input id="payShowPaid" type="checkbox"> Mostrar dias já pagos dentro de cada pessoa</label></details></div><div id="paySummary" class="pay-summary" aria-live="polite"></div><button class="btn btn-outline pay-adj-open" type="button" data-adj-open="">＋ Gorjeta ou desconto</button><form id="payAdjForm" class="pay-adj-form" hidden><div class="pay-adj-kind" role="group" aria-label="Tipo"><button type="button" class="is-active" data-adj-kind="tip" aria-pressed="true">💰 Gorjeta</button><button type="button" data-adj-kind="deduction" aria-pressed="false">➖ Desconto</button></div><label>Quem<select id="payAdjEmployee" required></select></label><div class="pay-adj-row"><label>Valor (R$)<input id="payAdjAmount" inputmode="decimal" autocomplete="off" placeholder="0,00" required></label><label>Dia<input id="payAdjDate" type="date" required></label></div><label><span id="payAdjNoteLabel">Observação (opcional)</span><input id="payAdjNote" maxlength="80" placeholder="Ex.: mesa 12"></label><p class="form-error" id="payAdjError" role="status"></p><div class="pay-adj-actions"><button class="btn btn-dark" type="submit" id="payAdjSave">Lançar gorjeta</button><button class="btn btn-outline" type="button" id="payAdjCancel">Cancelar</button></div><details class="pay-adj-help"><summary>ⓘ Como funciona</summary><p class="muted">Gorjeta soma e desconto (mercadoria, porção) diminui o valor a pagar da pessoa naquele dia. Aparece para ela em Ganhos. Depois que o dia é pago, o lançamento fica guardado no pagamento e não pode mais ser apagado; para corrigir, desfaça o pagamento do dia.</p></details></form><section id="payBonus" class="pay-bonus-month" aria-live="polite"></section><p class="form-error" id="payMessage" role="status"></p><div id="payList" class="pay-list"><p class="muted">Carregando...</p></div>`;
 return panel;
}
function setPayRange(kind){
 const today=todayKey();let from=today.slice(0,8)+"01",to=today;
 if(kind==="week")from=addDaysKey(today,-6);
 // "Em aberto": tudo que não foi pago, incluindo sobras dos dois meses anteriores.
 if(kind==="open"){const prev=addDaysKey(today.slice(0,8)+"01",-1);from=addDaysKey(prev.slice(0,8)+"01",-1).slice(0,8)+"01";}
 if(kind==="last"){to=addDaysKey(today.slice(0,8)+"01",-1);from=to.slice(0,8)+"01";}
 document.getElementById("payFrom").value=from;document.getElementById("payTo").value=to;
 document.querySelectorAll("[data-pay-range]").forEach(b=>b.classList.toggle("is-active",b.dataset.payRange===kind));
 loadPayScreen();
}
function bindPayScreen(){
 document.querySelectorAll("[data-pay-range]").forEach(b=>b.addEventListener("click",()=>setPayRange(b.dataset.payRange)));
 ["payFrom","payTo"].forEach(id=>document.getElementById(id).addEventListener("change",()=>{document.querySelectorAll("[data-pay-range]").forEach(b=>b.classList.remove("is-active"));loadPayScreen();}));
 document.getElementById("payShowPaid").addEventListener("change",renderPayScreen);
 document.getElementById("payList").addEventListener("click",handlePayClick);
 bindPayAdjustments();
 const bonusBox=document.getElementById("payBonus");
 bonusBox.addEventListener("click",handleBonusClick);
 bonusBox.addEventListener("change",e=>{if(e.target.id==="payBonusMonth")loadMonthBonus(e.target.value);});
 setPayRange("open");
 loadMonthBonus();
}
async function loadPayScreen(){
 const list=document.getElementById("payList"),from=document.getElementById("payFrom")?.value,to=document.getElementById("payTo")?.value;
 if(!list)return;
 if(!from||!to||from>to){list.innerHTML='<p class="form-error">Confira o período.</p>';return;}
 list.innerHTML='<p class="muted">Calculando...</p>';
 try{
  const [clockSnap,paySnap,nightSnap,employeeSnap,adjSnap]=await Promise.all([
   getDocs(clockEntriesRangeQuery(from,to)),
   getDocs(query(collection(db,"daily_payments"),where("date",">=",from),where("date","<=",to))),
   getDocs(query(collection(db,"service_nights"),where("date",">=",from),where("date","<=",to))),
   getDocs(collection(db,"employees")),
   getDocs(query(collection(db,"pay_adjustments"),where("date",">=",from),where("date","<=",to)))
  ]);
  const shifts=clockSnap.docs.map(d=>d.data()).filter(e=>e.entryAt&&(e.employeeId||e.uid)).map(e=>({employeeId:e.employeeId||e.uid,name:e.employeeName,day:clockEntryDayKey(e.entryAt),minutes:e.exitAt?clockDurationMinutes(e.entryAt,e.exitAt):null}));
  payScreenEmployees=employeeSnap.docs.map(d=>({id:d.id,...d.data()}));
  payScreenRows=buildPayDays({shifts,payments:paySnap.docs.map(d=>d.data()),nights:nightSnap.docs.map(d=>d.data()),adjustments:adjSnap.docs.map(d=>({id:d.id,...d.data()})),employees:payScreenEmployees,specialDay:await specialDayResolver()});
  renderPayScreen();
 }catch(error){console.error("Erro na tela de pagamento:",error);list.innerHTML='<p class="form-error">Não foi possível calcular os pagamentos. Verifique a conexão e tente novamente.</p>';}
}
function payDayLine(day){
 const hours=day.hours.toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
 const shown=day.paid&&day.paidSnapshot?day.paidSnapshot:day;
 const parts=[];
 if(shown.minutes>0)parts.push(clockFormatMinutes(shown.minutes)+(shown.hourlyRate?" × "+money(shown.hourlyRate)+"/h"+specialRateTag(shown):""));
 if(shown.serviceAmount>0)parts.push("taxa "+money(shown.serviceAmount));
 if(shown.tipAmount>0)parts.push("gorjeta "+money(shown.tipAmount));
 if(shown.deductionAmount>0)parts.push("desconto −"+money(shown.deductionAmount));
 const notes=[];
 if(day.problems.includes("open-shift"))notes.push("Turno em aberto: registre a saída no Ponto.");
 if(day.problems.includes("missing-rate"))notes.push("Sem valor-hora nesta data: cadastre em Valor da hora.");
 if(!day.paid&&day.dayType&&!day.specialRate&&day.minutes>0&&day.hourlyRate)notes.push((day.dayType==="holiday"?"Feriado":"Domingo")+": sem valor de domingo/feriado cadastrado, usou o normal.");
 if(!day.paid&&day.serviceMissing&&!day.problems.length)notes.push("Taxa deste dia ainda não lançada.");
 if(day.changedAfterPayment)notes.push("Valor atual "+money(day.totalAmount)+" mudou depois do pagamento (diferença "+money(day.totalAmount-day.paidSnapshot.totalAmount)+").");
 const action=day.paid
  ?`<span class="pay-badge">Pago</span><button class="text-button pay-undo" type="button" data-unpay="${escapeHtml(day.key)}">Desfazer</button>`
  :(day.payable&&day.totalAmount>0?`<button class="text-button" type="button" data-pay-day="${escapeHtml(day.key)}">Pagar só este</button>`:"");
 const adjs=(shown.adjustments||[]).map(a=>`<small class="pay-adj-line is-${a.kind}">${a.kind==="tip"?"💰 Gorjeta":a.kind==="academy"?"🎓 Academia":"➖ Desconto"} ${a.kind==="deduction"?"−":""}${money(a.amount)}${a.note?" · "+escapeHtml(a.note):""}${!day.paid&&a.id?` <button class="text-button pay-adj-del" type="button" data-adj-del="${escapeHtml(a.id)}" aria-label="Apagar lançamento">apagar</button>`:""}</small>`).join("");
 return `<li class="pay-day ${day.paid?"is-paid":""}"><div class="pay-day-info"><b>${dateLabel(day.date)}</b><small>${parts.join(" + ")||hours+" h"}</small>${adjs}${notes.map(n=>`<small class="pay-note">${escapeHtml(n)}</small>`).join("")}</div><div class="pay-day-action"><strong>${money(shown.totalAmount)}</strong>${action}</div></li>`;
}
function payInitials(name){return String(name||"?").trim().split(/\s+/).slice(0,2).map(w=>w[0]).join("").toUpperCase();}
function payCard(p,showPaid){
 const visible=p.days.filter(d=>showPaid||!d.paid);
 const parts=[];
 if(p.dueHourAmount>0)parts.push(`<span><small>Horas a pagar (${clockFormatMinutes(p.dueMinutes)})</small>${money(p.dueHourAmount)}</span>`);
 if(p.dueServiceAmount>0)parts.push(`<span><small>Taxa</small>${money(p.dueServiceAmount)}</span>`);
 if(p.dueTipAmount>0)parts.push(`<span class="pay-chip-tip"><small>Gorjeta</small>+${money(p.dueTipAmount)}</span>`);
 if(p.dueDeductionAmount>0)parts.push(`<span class="pay-chip-deduction"><small>Desconto</small>−${money(p.dueDeductionAmount)}</span>`);
 const meta=[p.dueDays?p.dueDays+(p.dueDays===1?" dia a pagar":" dias a pagar"):"",p.paidTotal?"já recebeu "+money(p.paidTotal):""].filter(Boolean).join(" • ");
 const worked=p.workedMinutes?`<p class="pay-worked"><span>Horas trabalhadas no período</span><b>${clockFormatMinutes(p.workedMinutes)}${p.workedHourAmount?" = "+money(p.workedHourAmount):""}</b></p>`:"";
 const noTax=p.days.filter(d=>d.payable&&d.serviceMissing);
 const warn=(p.problemDays?`<p class="pay-warn">⚠ ${p.problemDays===1?"1 dia com pendência fica de fora":p.problemDays+" dias com pendência ficam de fora"} (veja os dias)</p>`:"")+(noTax.length?`<p class="pay-warn">⚠ Taxa de serviço ainda não lançada: ${noTax.map(d=>escapeHtml(dateLabel(d.date).slice(0,5))).join(", ")}. Lance antes de pagar.</p>`:"");
 const pix=p.pixKey?`<button class="btn btn-outline pay-pix-btn" type="button" data-copy-pix="${escapeHtml(p.pixKey)}" title="${escapeHtml(p.pixKey)}">Copiar PIX</button>`:'<span class="pay-nopix">Sem PIX</span>';
 const pay=p.payable?`<button class="btn btn-dark pay-all" type="button" data-pay-person="${escapeHtml(p.employeeId)}">✓ Marcar pago • ${money(p.payableTotal)}</button>`:(p.dueTotal<0?`<span class="pay-owes">Desconto maior que o valor: fica para o próximo pagamento</span>`:p.dueTotal>0?"":`<span class="pay-done">✓ Pago${p.paidTotal?" • "+money(p.paidTotal):""}</span>`);
 const adjBtn=`<button class="btn btn-outline pay-adj-btn" type="button" data-adj-open="${escapeHtml(p.employeeId)}" aria-label="Gorjeta ou desconto para ${escapeHtml(p.name)}">＋ Gorjeta / desconto</button>`;
 const detailCount=visible.length;
 return `<article class="pay-card ${p.dueTotal!==0?"":"is-done"}"><header class="pay-card-head"><span class="pay-avatar" aria-hidden="true">${escapeHtml(payInitials(p.name))}</span><div class="pay-who"><b>${escapeHtml(p.name)}</b><small>${meta}</small></div><div class="pay-card-total"><strong>${money(p.dueTotal)}</strong><small>${p.dueTotal<0?"desconto":"a pagar"}</small></div></header>${worked}${parts.length?`<div class="pay-parts">${parts.join("")}</div>`:""}${warn}<div class="pay-actions">${pix}${pay}</div><div class="pay-adj-slot" data-adj-slot="${escapeHtml(p.employeeId)}">${adjBtn}</div>${detailCount?`<details class="pay-details"><summary>Ver dias (${detailCount})</summary><ul class="pay-days">${visible.map(payDayLine).join("")}</ul></details>`:""}</article>`;
}
let payPeople=[];
function renderPayScreen(){
 const list=document.getElementById("payList"),summary=document.getElementById("paySummary");if(!list)return;
 const showPaid=document.getElementById("payShowPaid")?.checked;
 payPeople=buildPayPeople(payScreenRows);
 const owing=payPeople.filter(p=>p.dueTotal!==0),due=owing.reduce((s,p)=>s+Math.max(0,p.dueTotal),0),paid=payPeople.reduce((s,p)=>s+p.paidTotal,0),workedMin=payPeople.reduce((s,p)=>s+p.workedMinutes,0),workedAmount=payPeople.reduce((s,p)=>s+p.workedHourAmount,0);
 if(summary)summary.innerHTML=`<div class="pay-summary-main"><span>Total a pagar</span><b>${money(due)}</b><small>${owing.length?owing.length+(owing.length===1?" pessoa":" pessoas"):"Ninguém para pagar"}</small></div><div class="pay-summary-paid"><span>Horas trabalhadas</span><b>${clockFormatMinutes(workedMin)}</b><small>= ${money(workedAmount)}</small></div><div class="pay-summary-paid"><span>Já pago</span><b>${money(paid)}</b></div>`;
 const settled=payPeople.filter(p=>p.dueTotal===0&&p.paidTotal>0);
 const paidSection=settled.length?`<details class="pay-paid-section"><summary>✓ Já pagos no período (${settled.length}) • ${money(settled.reduce((s,p)=>s+p.paidTotal,0))}</summary><div class="pay-list">${settled.map(p=>payCard(p,true)).join("")}</div></details>`:"";
 payAdjParkForm();
 list.innerHTML=(owing.length?owing.map(p=>payCard(p,showPaid)).join(""):'<p class="pay-empty">✓ Nada a pagar neste período.</p>')+paidSection;
}
// --- Bônus do mês (decisão D1, 11/12/2026) ---
// O bônus da meta é pago uma vez por mês, separado da diária, e só depois que o mês fecha
// (virada às 6h do dia 1º). Regra: fixo + valor por hora × horas do ponto do mês.
// Recebe quem trabalhou no mês e tem 6 meses de casa até o fim daquele mês, ou foi liberado no cadastro.
let monthBonus=null;
function bonusMonthLabel(month){const [y,m]=month.split("-").map(Number);const l=new Date(y,m-1,15).toLocaleDateString("pt-BR",{month:"long",year:"numeric"});return l.charAt(0).toUpperCase()+l.slice(1);}
// Horas do mês do bônus: o turno conta na noite em que começou (virada às 6h), como no pagamento do dia.
async function bonusMonthShifts(month){
 const next=addDaysKey(month+"-01",32).slice(0,7)+"-01";
 const snap=await getDocs(clockEntriesRangeQuery(month+"-01",next));
 return snap.docs.map(d=>d.data()).filter(e=>e.entryAt&&(e.employeeId||e.uid)&&workDayKeyAt(e.entryAt.toDate?e.entryAt.toDate():new Date(e.entryAt)).slice(0,7)===month)
  .map(e=>({employeeId:e.employeeId||e.uid,name:e.employeeName,minutes:e.exitAt?clockDurationMinutes(e.entryAt,e.exitAt):null}));
}
async function loadMonthBonus(month){
 const box=document.getElementById("payBonus");if(!box)return;
 if(!month)month=closedBonusMonths(workDayKeyAt(),1)[0];
 box.innerHTML=monthBonusShell(month,'<p class="muted">Calculando o bônus...</p>');
 try{
  const goalSnap=await getDoc(doc(db,"goals",month));
  const goal=goalSnap.exists()?goalSnap.data():null;
  const [shifts,paySnap,employeeSnap]=await Promise.all([
   goal?bonusMonthShifts(month):Promise.resolve([]),
   getDocs(query(collection(db,"goal_bonus_payments"),where("month","==",month))),
   getDocs(collection(db,"employees"))
  ]);
  const payments=paySnap.docs.map(d=>({id:d.id,...d.data()}));
  monthBonus={month,goal,payments,...buildGoalBonus({goal,shifts,employees:employeeSnap.docs.map(d=>({id:d.id,...d.data()})),payments,isEligible:person=>eligibleForBonusMonth(person,month),monthClosed:isBonusMonthClosed(month,workDayKeyAt())})};
  renderMonthBonus();
 }catch(error){console.error("Erro no bônus do mês:",error);monthBonus=null;box.innerHTML=monthBonusShell(month,'<p class="form-error">Não foi possível calcular o bônus do mês. Verifique a conexão.</p>');}
}
function monthBonusShell(month,body,open=false,summary=""){
 const options=closedBonusMonths(workDayKeyAt(),6).map(m=>`<option value="${m}" ${m===month?"selected":""}>${escapeHtml(bonusMonthLabel(m))}</option>`).join("");
 return `<details class="pay-bonus" ${open?"open":""}><summary>🎯 Bônus da meta (pago 1 vez por mês)${summary?" · "+summary:""}</summary><div class="pay-bonus-body"><label class="pay-bonus-month-pick">Mês fechado<select id="payBonusMonth">${options}</select></label>${body}</div></details>`;
}
function renderMonthBonus(){
 const box=document.getElementById("payBonus"),b=monthBonus;if(!box||!b)return;
 const label=bonusMonthLabel(b.month),percent=b.percent.toLocaleString("pt-BR",{maximumFractionDigits:1})+"%";
 const rule=[b.fixed?money(b.fixed)+" fixo":"",b.perHour?money(b.perHour)+" por hora":""].filter(Boolean).join(" + ");
 let body="",summary="",open=false;
 if(!b.goal){body=`<p class="muted">Não há meta cadastrada para ${escapeHtml(label)}.</p>`;summary="sem meta";}
 else if(!b.configured){body=`<p class="muted">A meta de ${escapeHtml(label)} não tem bônus configurado (valor fixo ou por hora).</p>`;summary="sem bônus";}
 else if(!b.reached&&!b.paidTotal){body=`<p class="muted">Meta de ${escapeHtml(label)} em ${percent}: não foi batida, não há bônus.</p>`;summary="meta não batida";}
 else{
  const due=b.rows.filter(r=>r.payable),blocked=b.rows.filter(r=>!r.eligible&&r.minutes>0).map(r=>r.name);
  summary=due.length?`${money(b.dueTotal)} a pagar`:(b.paidTotal?"✓ pago":"nada a pagar");open=due.length>0;
  const warn=(b.paidWhileNotReached?`<p class="pay-warn">⚠ Já houve pagamento, mas hoje a meta de ${escapeHtml(label)} aparece em ${percent} (abaixo de 100%). Confira se a taxa ou a meta foi corrigida depois.</p>`:"")
   +(b.rows.some(r=>r.changedAfterPayment&&r.paid)?'<p class="pay-warn">⚠ Alguém tem valor diferente do que foi pago (horas mudaram depois). Os pagamentos não foram alterados.</p>':"");
  const line=r=>{
   const calc=r.eligible?[r.fixed?money(r.fixed):"",b.perHour?money(b.perHour)+" × "+r.hours.toLocaleString("pt-BR",{maximumFractionDigits:2})+" h":""].filter(Boolean).join(" + "):"ainda sem 6 meses de casa neste mês";
   const note=r.paid&&r.changedAfterPayment?`<small class="pay-note">Hoje daria ${money(r.amount)} (diferença ${money(r.amount-r.paidAmount)}).</small>`:"";
   const action=r.paid
    ?`<span class="pay-badge">Pago</span><button class="text-button pay-undo" type="button" data-unpay-bonus="${escapeHtml(r.employeeId)}">Desfazer</button>`
    :(r.payable?`<button class="btn btn-dark" type="button" data-pay-bonus="${escapeHtml(r.employeeId)}">✓ Marcar pago</button>`:"");
   return `<li class="pay-day ${r.paid?"is-paid":""}"><div class="pay-day-info"><b>${escapeHtml(r.name)}</b><small>${escapeHtml(calc)}</small>${note}</div><div class="pay-day-action"><strong>${money(r.paid?r.paidAmount:r.amount)}</strong>${action}</div></li>`;
  };
  body=`<p class="muted">Meta de ${escapeHtml(label)} ${b.reached?"batida":"em "+percent} (${percent}). Regra: ${escapeHtml(rule)}. Recebe quem trabalhou no mês e tinha 6 meses de casa até o fim dele, ou foi liberado no cadastro.${blocked.length?" Sem bônus neste mês: "+escapeHtml(blocked.join(", "))+".":""}</p>${warn}<ul class="pay-days">${b.rows.map(line).join("")}</ul>${due.length>1?`<button class="btn btn-outline" type="button" data-pay-bonus-all="1">Marcar todos como pagos • ${money(b.dueTotal)}</button>`:""}`;
 }
 box.innerHTML=monthBonusShell(b.month,body,open,summary);
}
// Guarda o que foi usado no cálculo, para conferência futura (meta, realizado, regra, horas).
function payBonusDoc(row,b){
 return {month:b.month,employeeId:row.employeeId,employeeName:row.name,status:"paid",amount:row.amount,hours:row.hours,fixed:row.fixed,perHour:row.perHour,
  rule:"fixed_per_hour",targetAmount:b.target,realizedAmount:b.realized,percent:Number(b.percent.toFixed(1)),eligibleCount:b.eligibleCount,
  paidAt:serverTimestamp(),paidBy:auth.currentUser.uid,updatedAt:serverTimestamp()};
}
async function handleBonusClick(event){
 const pick=event.target.closest("#payBonusMonth");if(pick)return;
 const button=event.target.closest("[data-pay-bonus],[data-pay-bonus-all],[data-unpay-bonus]");if(!button||!monthBonus)return;
 const b=monthBonus,message=document.getElementById("payMessage"),label=bonusMonthLabel(b.month);
 const batch=writeBatch(db);let question="",done="";
 if(button.dataset.unpayBonus){
  const prev=b.payments.find(p=>p.employeeId===button.dataset.unpayBonus&&p.status==="paid");if(!prev)return;
  // Desfazer não apaga: o pagamento anterior vai para o histórico do documento.
  batch.set(doc(db,"goal_bonus_payments",prev.id),{status:"pending",paidAt:null,paidBy:null,undoneBy:auth.currentUser.uid,updatedAt:serverTimestamp(),
   history:arrayUnion({amount:Number(prev.amount)||0,hours:Number(prev.hours)||0,paidAt:prev.paidAt||null,paidBy:prev.paidBy||null,undoneAt:Timestamp.now(),undoneBy:auth.currentUser.uid})},{merge:true});
  question=`Desfazer o pagamento do bônus de ${label} de ${prev.employeeName||"Freelancer"} (${money(prev.amount)})?\nO registro fica guardado no histórico.`;done="Pagamento do bônus desfeito.";
 }else{
  const rows=button.dataset.payBonusAll?b.rows.filter(r=>r.payable):b.rows.filter(r=>r.payable&&r.employeeId===button.dataset.payBonus);if(!rows.length)return;
  rows.forEach(r=>batch.set(doc(db,"goal_bonus_payments",b.month+"_"+r.employeeId),payBonusDoc(r,b),{merge:true}));
  const total=rows.reduce((s,r)=>s+r.amount,0);
  question=rows.length===1?`Confirmar que você pagou o bônus de ${label} de ${rows[0].name}: ${money(total)}?${rows[0].pixKey?"\nPIX: "+rows[0].pixKey:""}`:`Confirmar que você pagou o bônus de ${label} de ${rows.length} pessoas: ${money(total)}?`;
  done=`✓ Bônus de ${label} registrado (${money(total)}).`;
 }
 if(!confirm(question))return;
 button.disabled=true;
 try{await batch.commit();await loadMonthBonus(b.month);if(message){message.textContent=done;message.className="form-error is-success";}}
 catch(error){console.error(error);if(message){message.textContent="Não foi possível salvar o bônus. Verifique a conexão.";message.className="form-error";}button.disabled=false;}
}
// Pagar antes de lançar a taxa deixa a parte da taxa de fora: se lançar depois, o dia aparece como "mudou depois do pagamento".
function payNoTaxWarning(days){
 const missing=days.filter(d=>d.serviceMissing);
 if(!missing.length)return "";
 return `⚠ ATENÇÃO: a taxa de serviço de ${missing.map(d=>dateLabel(d.date).slice(0,5)).join(", ")} ainda não foi lançada. Se pagar agora, a parte da taxa fica de fora.\nO melhor é lançar a taxa em Pagamentos > Taxa de serviço antes.\n\n`;
}
function findPayDay(key){for(const p of payScreenRows){const d=p.days.find(x=>x.key===key);if(d)return d;}return null;}
function payDayDoc(day,paid){
 return paid
  ?{date:day.date,employeeId:day.employeeId,employeeName:day.name,status:"paid",paidAt:serverTimestamp(),paidBy:auth.currentUser.uid,minutes:day.minutes,hours:day.hours,hourlyRate:day.hourlyRate,dayType:day.dayType||null,specialRate:!!day.specialRate,hourAmount:day.hourAmount,serviceAmount:day.serviceAmount,tipAmount:day.tipAmount||0,deductionAmount:day.deductionAmount||0,academyAmount:day.academyAmount||0,adjustments:(day.adjustments||[]).map(a=>({id:a.id,kind:a.kind,amount:a.amount,note:a.note||""})),totalAmount:day.totalAmount,updatedAt:serverTimestamp()}
  :{date:day.date,employeeId:day.employeeId,employeeName:day.name,status:"pending",paidAt:null,paidBy:null,undoneBy:auth.currentUser.uid,updatedAt:serverTimestamp()};
}
async function handlePayClick(event){
 const message=document.getElementById("payMessage");
 const pix=event.target.closest("[data-copy-pix]");
 if(pix){try{await navigator.clipboard.writeText(pix.dataset.copyPix);message.textContent="Chave PIX copiada: "+pix.dataset.copyPix;message.className="form-error is-success";}catch(e){message.textContent="Não foi possível copiar. PIX: "+pix.dataset.copyPix;message.className="form-error";}return;}
 if(event.target.closest("[data-adj-open],[data-adj-del]"))return; // gorjeta/desconto: bindPayAdjustments
 const button=event.target.closest("[data-pay-day],[data-unpay],[data-pay-person]");if(!button)return;
 const batch=writeBatch(db);let question="",paid=true,count=0,done="",waLink="",waName="";
 if(button.dataset.payPerson){
  const p=payPeople.find(x=>x.employeeId===button.dataset.payPerson);if(!p)return;
  const days=p.days.filter(d=>d.payable);
  days.forEach(d=>{batch.set(doc(db,"daily_payments",d.key),payDayDoc(d,true),{merge:true});count++;});
  const what=days.length+(days.length===1?" dia":" dias");
  const tips=days.reduce((s,d)=>s+(d.tipAmount||0),0),cuts=days.reduce((s,d)=>s+(d.deductionAmount||0),0);
  const extra=(tips>0?"\nInclui gorjeta "+money(tips):"")+(cuts>0?"\nJá descontado "+money(cuts):"");
  question=payNoTaxWarning(days)+`Confirmar que você pagou ${p.name}: ${money(p.payableTotal)}?\n(${what})${extra}${p.pixKey?"\nPIX: "+p.pixKey:""}\n\nO valor sai do total a pagar.`;
  done=`✓ Pagamento de ${p.name} registrado (${money(p.payableTotal)}). O valor saiu do total a pagar.`;
  const emp=payScreenEmployees.find(e=>e.id===p.employeeId);
  waLink=shiftWhatsAppLink(emp?.phone,buildPaymentWhatsAppMessage({name:p.name,amountText:money(p.payableTotal),dates:days.map(d=>d.date),appUrl:location.origin+location.pathname}));
  waName=p.name;
 }else if(button.dataset.payDay){
  const d=findPayDay(button.dataset.payDay);if(!d?.payable)return;
  batch.set(doc(db,"daily_payments",d.key),payDayDoc(d,true),{merge:true});count=1;question=payNoTaxWarning([d])+`Pagar só ${dateLabel(d.date)} de ${d.name}: ${money(d.totalAmount)}?`;
 }else if(button.dataset.unpay){
  const d=findPayDay(button.dataset.unpay);if(!d)return;paid=false;
  batch.set(doc(db,"daily_payments",d.key),payDayDoc(d,false),{merge:true});count=1;question=`Desfazer o pagamento de ${d.name} em ${dateLabel(d.date)}?`;
 }
 if(!count||!confirm(question))return;
 button.disabled=true;message.textContent="";message.className="form-error";
 try{await batch.commit();await loadPayScreen();message.textContent=done||(paid?"Pagamento registrado.":"Pagamento desfeito.");message.className="form-error is-success";
  if(waName)message.append(document.createTextNode(" O aviso aparece para a pessoa quando ela abrir o app."));
  if(waLink){const a=document.createElement("a");a.className="btn btn-outline pay-wa-btn";a.href=waLink;a.target="_blank";a.rel="noopener";a.textContent="📲 Avisar "+String(waName).trim().split(/\s+/)[0]+" no WhatsApp";message.append(document.createElement("br"),a);}}
 catch(error){console.error(error);message.textContent="Não foi possível salvar. Verifique a conexão.";button.disabled=false;}
}
// --- Gorjeta e desconto (pay_adjustments) ---
// Um formulário só: abre no topo (escolhe a pessoa) ou dentro do card da pessoa.
// Gorjeta soma e desconto diminui o valor do dia; ao pagar, fica gravado no pagamento.
let payAdjKind="tip";
function payAdjSetKind(kind){
 payAdjKind=kind==="deduction"?"deduction":"tip";
 document.querySelectorAll("[data-adj-kind]").forEach(b=>{const on=b.dataset.adjKind===payAdjKind;b.classList.toggle("is-active",on);b.setAttribute("aria-pressed",String(on));});
 const save=document.getElementById("payAdjSave"),note=document.getElementById("payAdjNote"),form=document.getElementById("payAdjForm");
 if(save)save.textContent=payAdjKind==="tip"?"Lançar gorjeta":"Lançar desconto";
 if(note)note.placeholder=payAdjKind==="tip"?"Ex.: mesa 12":"Ex.: porção de batata, 2 cervejas";
 form?.classList.toggle("is-deduction",payAdjKind==="deduction");
}
// Antes de redesenhar a lista, devolve o formulário para o topo (senão ele some junto com o card).
function payAdjParkForm(){
 const form=document.getElementById("payAdjForm"),anchor=document.querySelector(".pay-screen .pay-adj-open");
 if(form&&anchor&&form.previousElementSibling!==anchor)anchor.after(form);
}
function payAdjOpen(employeeId){
 const form=document.getElementById("payAdjForm"),select=document.getElementById("payAdjEmployee");if(!form||!select)return;
 const active=payScreenEmployees.filter(e=>e.status==="active"||e.id===employeeId).sort((a,b)=>String(a.fullName||"").localeCompare(String(b.fullName||""),"pt-BR"));
 select.innerHTML='<option value="">Escolha a pessoa</option>'+active.map(e=>`<option value="${escapeHtml(e.id)}">${escapeHtml(e.fullName||"Freelancer")}</option>`).join("");
 select.value=employeeId||"";
 select.closest("label").hidden=!!employeeId;
 document.getElementById("payAdjAmount").value="";document.getElementById("payAdjNote").value="";
 document.getElementById("payAdjDate").value=workDayKeyAt();
 document.getElementById("payAdjError").textContent="";
 payAdjSetKind("tip");
 const slot=employeeId?document.querySelector(`[data-adj-slot="${CSS.escape(employeeId)}"]`):null;
 if(slot)slot.after(form);else payAdjParkForm();
 form.hidden=false;
 try{form.scrollIntoView({block:"nearest",behavior:"smooth"});}catch(e){}
 document.getElementById("payAdjAmount").focus();
}
function payAdjClose(){const form=document.getElementById("payAdjForm");if(form){form.hidden=true;payAdjParkForm();}}
async function payAdjSave(event){
 event.preventDefault();
 const err=document.getElementById("payAdjError"),save=document.getElementById("payAdjSave");
 const employeeId=document.getElementById("payAdjEmployee").value,date=document.getElementById("payAdjDate").value;
 const amount=parseMoneyInput(document.getElementById("payAdjAmount").value),note=document.getElementById("payAdjNote").value.trim().slice(0,80);
 const person=payScreenEmployees.find(e=>e.id===employeeId);
 err.className="form-error";
 if(!person){err.textContent="Escolha a pessoa.";return;}
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)){err.textContent="Escolha o dia.";return;}
 if(!(amount>0)||amount>10000){err.textContent="Digite um valor válido, por exemplo 15,50.";return;}
 if(findPayDay(date+"_"+employeeId)?.paid){err.textContent="Esse dia já foi pago para essa pessoa. Lance em outro dia (por exemplo hoje) ou desfaça o pagamento do dia.";return;}
 const data={date,employeeId,employeeName:person.fullName||"Freelancer",kind:payAdjKind,amount,createdAt:serverTimestamp(),createdBy:auth.currentUser.uid};
 if(note)data.note=note;
 save.disabled=true;
 try{
  await setDoc(doc(collection(db,"pay_adjustments")),data);
  payAdjClose();
  const message=document.getElementById("payMessage");
  const outside=date<document.getElementById("payFrom").value||date>document.getElementById("payTo").value;
  if(message){message.textContent=`✓ ${payAdjKind==="tip"?"Gorjeta":"Desconto"} de ${money(amount)} lançado para ${person.fullName||"Freelancer"} em ${dateLabel(date).slice(0,5)}.`+(outside?" Esse dia está fora do período da tela.":"");message.className="form-error is-success";}
  await loadPayScreen();
 }catch(error){
  console.error("Erro ao lançar gorjeta/desconto:",error);
  err.textContent=error?.code==="permission-denied"?"Não foi possível lançar: o dia pode já estar pago, ou a regra nova do Firestore ainda não foi publicada.":"Não foi possível salvar. Verifique a conexão.";
 }finally{save.disabled=false;}
}
async function payAdjDelete(id){
 let found=null;
 for(const p of payScreenRows)for(const d of p.days){const a=(d.adjustments||[]).find(x=>x.id===id);if(a)found={a,d};}
 if(!found||found.d.paid)return;
 const {a,d}=found,message=document.getElementById("payMessage");
 if(!confirm(`Apagar ${a.kind==="tip"?"a gorjeta":a.kind==="academy"?"o crédito da Academia":"o desconto"} de ${money(a.amount)} de ${d.name} em ${dateLabel(d.date).slice(0,5)}?`))return;
 try{await deleteDoc(doc(db,"pay_adjustments",id));await loadPayScreen();if(message){message.textContent="Lançamento apagado.";message.className="form-error is-success";}}
 catch(error){console.error(error);if(message){message.textContent="Não foi possível apagar (o dia pode já estar pago).";message.className="form-error";}}
}
function bindPayAdjustments(){
 const screen=document.querySelector(".pay-screen"),form=document.getElementById("payAdjForm");if(!screen||!form||screen.dataset.adjBound)return;screen.dataset.adjBound="1";
 screen.addEventListener("click",event=>{
  const open=event.target.closest("[data-adj-open]");if(open){event.preventDefault();payAdjOpen(open.dataset.adjOpen);return;}
  const del=event.target.closest("[data-adj-del]");if(del){event.preventDefault();payAdjDelete(del.dataset.adjDel);return;}
  const kind=event.target.closest("[data-adj-kind]");if(kind){event.preventDefault();payAdjSetKind(kind.dataset.adjKind);}
 });
 form.addEventListener("submit",payAdjSave);
 document.getElementById("payAdjCancel").addEventListener("click",payAdjClose);
}
// --- Histórico de pagamentos: quanto foi pago e quando (pela data em que marcou pago) ---
// Lê daily_payments e goal_bonus_payments pelo paidAt do período; só leituras, sem regra nova.
let payHistoryLoaded=false,payHistoryData=null,payHistKind="all";
function payHistoryTemplate(){
 const panel=document.createElement("div");panel.className="panel pay-screen pay-history";
 panel.innerHTML=`<div class="pay-toolbar"><div class="pay-quick" role="group" aria-label="Período do pagamento"><button class="btn btn-outline" type="button" data-hist-range="month">Este mês</button><button class="btn btn-outline" type="button" data-hist-range="last">Mês passado</button></div><label class="pay-hist-person">Pessoa<select id="payHistPerson"><option value="">Todos</option></select></label><div class="pay-quick pay-hist-kind" role="group" aria-label="O que mostrar"><button class="btn btn-outline is-active" type="button" data-hist-kind="all">Tudo</button><button class="btn btn-outline" type="button" data-hist-kind="tip">Só gorjetas</button><button class="btn btn-outline" type="button" data-hist-kind="deduction">Só descontos</button></div><details class="pay-more"><summary>Outro período</summary><div class="pay-period"><label>Pago de<input id="payHistFrom" type="date"></label><label>até<input id="payHistTo" type="date"></label></div></details></div><div id="payHistSummary" class="pay-summary"></div><div id="payHistList" class="pay-hist-list"><p class="muted">Abra para ver os pagamentos.</p></div><details class="pay-more pay-hist-help"><summary>ⓘ Como funciona</summary><p class="muted">Mostra o que foi marcado como pago na tela Pagar (e o bônus da meta), pela data em que você marcou. Dias pagos juntos no mesmo "Marcar pago" aparecem como um pagamento só. Se desfizer um pagamento, ele sai daqui.</p></details>`;
 return panel;
}
function setPayHistRange(kind){
 const r=historyRange(kind,todayKey());
 document.getElementById("payHistFrom").value=r.from;document.getElementById("payHistTo").value=r.to;
 document.querySelectorAll("[data-hist-range]").forEach(b=>b.classList.toggle("is-active",b.dataset.histRange===kind));
 loadPayHistory();
}
function bindPayHistory(){
 const tab=document.getElementById("payments-tab-history");if(!tab)return;
 payHistoryLoaded=false;payHistoryData=null;payHistKind="all";
 tab.addEventListener("click",()=>{if(!payHistoryLoaded){payHistoryLoaded=true;setPayHistRange("month");}});
 document.querySelectorAll("[data-hist-range]").forEach(b=>b.addEventListener("click",()=>setPayHistRange(b.dataset.histRange)));
 ["payHistFrom","payHistTo"].forEach(id=>document.getElementById(id).addEventListener("change",()=>{document.querySelectorAll("[data-hist-range]").forEach(b=>b.classList.remove("is-active"));loadPayHistory();}));
 document.getElementById("payHistPerson").addEventListener("change",renderPayHistory);
 document.querySelectorAll("[data-hist-kind]").forEach(b=>b.addEventListener("click",()=>{payHistKind=b.dataset.histKind;document.querySelectorAll("[data-hist-kind]").forEach(x=>x.classList.toggle("is-active",x===b));renderPayHistory();}));
}
async function loadPayHistory(){
 const list=document.getElementById("payHistList"),from=document.getElementById("payHistFrom")?.value,to=document.getElementById("payHistTo")?.value;
 if(!list)return;
 if(!from||!to||from>to){list.innerHTML='<p class="form-error">Confira o período.</p>';return;}
 list.innerHTML='<p class="muted">Carregando...</p>';
 try{
  const start=Timestamp.fromDate(saoPauloDayStart(from)),end=Timestamp.fromDate(saoPauloDayStart(addDaysKey(to,1)));
  const [paySnap,bonusSnap,employeeSnap]=await Promise.all([
   getDocs(query(collection(db,"daily_payments"),where("paidAt",">=",start),where("paidAt","<",end))),
   getDocs(query(collection(db,"goal_bonus_payments"),where("paidAt",">=",start),where("paidAt","<",end))),
   payScreenEmployees.length?Promise.resolve(null):getDocs(collection(db,"employees"))
  ]);
  const employees=employeeSnap?employeeSnap.docs.map(d=>({id:d.id,...d.data()})):payScreenEmployees;
  payHistoryData={payments:paySnap.docs.map(d=>d.data()),bonuses:bonusSnap.docs.map(d=>d.data()),names:Object.fromEntries(employees.filter(e=>e.fullName).map(e=>[e.id,e.fullName]))};
  renderPayHistory();
 }catch(error){console.error("Erro no histórico de pagamentos:",error);list.innerHTML='<p class="form-error">Não foi possível carregar o histórico. Verifique a conexão e tente novamente.</p>';}
}
function payHistWeekday(date){const l=new Date(date+"T12:00:00").toLocaleDateString("pt-BR",{weekday:"long",day:"2-digit",month:"2-digit"});return l.charAt(0).toUpperCase()+l.slice(1);}
function payHistItem(it){
 const days=it.days.map(d=>d.date.slice(8,10)+"/"+d.date.slice(5,7));
 const what=it.kind==="bonus"?"🎯 Bônus da meta • "+it.months.map(m=>bonusMonthLabel(m)).join(", "):(it.days.length===1?"1 dia: ":it.days.length+" dias: ")+days.join(", ")+(it.minutes?" • "+clockFormatMinutes(it.minutes):"");
 const parts=[];
 if(it.hourAmount>0)parts.push("horas "+money(it.hourAmount));
 if(it.serviceAmount>0)parts.push("taxa "+money(it.serviceAmount));
 if(it.tipAmount>0)parts.push("gorjeta "+money(it.tipAmount));
 if(it.deductionAmount>0)parts.push("desconto −"+money(it.deductionAmount));
 const detail=it.kind==="days"&&it.days.length>1?`<details class="pay-details"><summary>Ver dias</summary><ul class="pay-days">${it.days.map(d=>`<li class="pay-day"><div class="pay-day-info"><b>${dateLabel(d.date)}</b>${d.minutes?`<small>${clockFormatMinutes(d.minutes)}</small>`:""}</div><div class="pay-day-action"><strong>${money(d.amount)}</strong></div></li>`).join("")}</ul></details>`:"";
 return `<li class="pay-hist-item"><div class="pay-hist-row"><span class="pay-avatar" aria-hidden="true">${escapeHtml(payInitials(it.name))}</span><div class="pay-who"><b>${escapeHtml(it.name)}</b><small>${escapeHtml(what)}</small>${parts.length?`<small>${parts.join(" + ")}</small>`:""}</div><div class="pay-card-total"><strong>${money(it.amount)}</strong><small>às ${escapeHtml(it.paidTime)}</small></div></div>${detail}</li>`;
}
// Extrato consolidado do período: quanto foi de horas, taxa, gorjeta, desconto e bônus.
function payHistExtrato(t){
 const rows=[["Horas",t.hourAmount,""],["Taxa de serviço",t.serviceAmount,""],["Gorjetas",t.tipAmount,"is-tip"],["Descontos",t.deductionAmount,"is-deduction"]];
 if(t.bonusAmount>0)rows.push(["Bônus da meta",t.bonusAmount,""]);
 return `<dl class="pay-hist-extrato">${rows.map(([label,value,cls])=>`<div class="${cls}"><dt>${label}</dt><dd>${cls==="is-deduction"&&value>0?"−":""}${money(value)}</dd></div>`).join("")}</dl>`;
}
function payHistParts(p){
 const parts=[];
 if(p.hourAmount>0)parts.push("horas "+money(p.hourAmount));
 if(p.serviceAmount>0)parts.push("taxa "+money(p.serviceAmount));
 parts.push(`<span class="is-tip">gorjeta ${money(p.tipAmount)}</span>`);
 parts.push(`<span class="is-deduction">desconto ${p.deductionAmount>0?"−":""}${money(p.deductionAmount)}</span>`);
 if(p.bonusAmount>0)parts.push("bônus "+money(p.bonusAmount));
 return parts.join(" • ");
}
// Filtro "Só gorjetas" / "Só descontos": total do período, quem recebeu/teve e em quais dias.
function renderPayHistKind(h,who,summary,list,select){
 const v=adjustmentView(h,payHistKind),tip=v.kind==="tip",label=tip?"gorjetas":"descontos",sign=tip?"":"−",cls=tip?"is-tip":"is-deduction";
 const fmt=a=>(a>0?sign:"")+money(a);
 summary.innerHTML=`<div class="pay-summary-main pay-hist-kind-total ${cls}"><span>Total de ${label}${who?" de "+escapeHtml(who):""}</span><b>${fmt(v.total)}</b><small>${v.days?v.days+(v.days===1?" dia":" dias")+(who?"":" • "+v.people.length+(v.people.length===1?" pessoa":" pessoas")):"Nada no período"}</small></div>`+(!who&&v.people.length?`<div class="pay-hist-people pay-hist-kind-people"><b class="pay-hist-kind-title">Por pessoa</b><ul>${v.people.map(p=>`<li><div class="pay-hist-person-row"><button class="text-button" type="button" data-hist-person="${escapeHtml(p.employeeId)}">${escapeHtml(p.name)}</button><b class="${cls}">${fmt(p.amount)}</b></div><small class="pay-hist-person-parts">${p.days+(p.days===1?" dia":" dias")}</small></li>`).join("")}</ul></div>`:"");
 summary.querySelectorAll("[data-hist-person]").forEach(b=>b.addEventListener("click",()=>{select.value=b.dataset.histPerson;renderPayHistory();}));
 list.innerHTML=v.items.length?v.byDate.map(d=>`<section class="pay-hist-day"><h3><span>Pago ${escapeHtml(payHistWeekday(d.date).toLowerCase())}</span><b class="${cls}">${fmt(d.total)}</b></h3><ul>${d.items.map(it=>`<li class="pay-hist-item"><div class="pay-hist-row"><span class="pay-avatar" aria-hidden="true">${escapeHtml(payInitials(it.name))}</span><div class="pay-who"><b>${escapeHtml(it.name)}</b><small>${it.days.map(x=>escapeHtml(x.date.slice(8,10)+"/"+x.date.slice(5,7))+(it.days.length>1?" "+fmt(x.amount):"")).join(" • ")}</small></div><div class="pay-card-total"><strong class="${cls}">${fmt(it.amount)}</strong></div></div></li>`).join("")}</ul></section>`).join(""):`<p class="pay-empty">Nenhum${tip?"a gorjeta":" desconto"} nos pagamentos deste período.</p>`;
}
function renderPayHistory(){
 const list=document.getElementById("payHistList"),summary=document.getElementById("payHistSummary"),select=document.getElementById("payHistPerson");
 if(!list||!payHistoryData)return;
 const all=buildPayHistory(payHistoryData);
 const chosen=select.value;
 const known=new Map(all.people.map(p=>[p.employeeId,p.name]));
 payScreenEmployees.forEach(e=>{if(e.fullName&&!known.has(e.id)&&e.status!=="inactive")known.set(e.id,e.fullName);});
 if(chosen&&!known.has(chosen))known.set(chosen,select.selectedOptions[0]?.textContent||"Pessoa");
 select.innerHTML=`<option value="">Todos</option>`+[...known].sort((a,b)=>a[1].localeCompare(b[1])).map(([id,name])=>`<option value="${escapeHtml(id)}" ${id===chosen?"selected":""}>${escapeHtml(name)}</option>`).join("");
 const h=chosen?buildPayHistory({...payHistoryData,employeeId:chosen}):all;
 const who=chosen?known.get(chosen):"";
 if(payHistKind!=="all"){renderPayHistKind(h,who,summary,list,select);return;}
 summary.innerHTML=`<div class="pay-summary-main"><span>Total pago${who?" a "+escapeHtml(who):""}</span><b>${money(h.total)}</b><small>${h.count?h.count+(h.count===1?" pagamento":" pagamentos"):"Nenhum pagamento"}</small></div>`+(h.count?payHistExtrato(h.totals):"")+(!chosen&&h.people.length>1?`<details class="pay-hist-people"><summary>Por pessoa (${h.people.length})</summary><ul>${h.people.map(p=>`<li><div class="pay-hist-person-row"><button class="text-button" type="button" data-hist-person="${escapeHtml(p.employeeId)}">${escapeHtml(p.name)}</button><b>${money(p.total)}</b></div><small class="pay-hist-person-parts">${payHistParts(p)}</small></li>`).join("")}</ul></details>`:"");
 summary.querySelectorAll("[data-hist-person]").forEach(b=>b.addEventListener("click",()=>{select.value=b.dataset.histPerson;renderPayHistory();}));
 list.innerHTML=h.count?h.byDate.map(d=>`<section class="pay-hist-day"><h3><span>${escapeHtml(payHistWeekday(d.date))}</span><b>${money(d.total)}</b></h3><ul>${d.items.map(payHistItem).join("")}</ul></section>`).join(""):'<p class="pay-empty">Nenhum pagamento marcado neste período.</p>';
}
function payrollTemplate(view){
 const point=view==="timeclock",title=point?"Ponto":"Pagamentos",subtitle=point?"Confira e corrija as marcações de ponto da equipe.":"Veja quanto pagar a cada pessoa e marque o que já pagou.";
 const tabs=point?[["entries","Conferir e corrigir"],["report","Relatório por período"]]:[["pay","Pagar"],["history","Histórico"],["service","Taxa de serviço"],["rates","Valor da hora"]];
 return `<div class="welcome-row"><div><div class="eyebrow">GESTÃO DA EQUIPE</div><h1>${title}</h1><p class="muted">${subtitle}</p></div></div><div class="ops-tabs-wrap"><div class="ops-tabs" role="tablist" aria-label="Seções de ${title}">${tabs.map(([key,label],index)=>`<button class="ops-tab" type="button" role="tab" id="${view}-tab-${key}" aria-controls="${view}-panel-${key}" aria-selected="${index===0}" tabindex="${index===0?0:-1}" data-ops-tab="${key}">${label}</button>`).join("")}</div><div class="ops-tab-panels" id="opsTabPanels"></div></div><template id="opsSource">${legacyPayrollMarkup()}</template>`;
}
function mountPayrollTabs(view){
 const point=view==="timeclock",source=document.getElementById("opsSource")?.content,host=document.getElementById("opsTabPanels");
 if(!source||!host)return;
 const keys=point?["entries","report"]:["pay","history","service","rates"];
 const panels=new Map(keys.map((key,index)=>{
  const panel=document.createElement("section");panel.className="ops-tab-panel";panel.id=view+"-panel-"+key;panel.setAttribute("role","tabpanel");panel.setAttribute("aria-labelledby",view+"-tab-"+key);panel.hidden=index!==0;host.append(panel);return [key,panel];
 }));
 const move=(selector,key)=>{const node=source.querySelector(selector);if(node)panels.get(key).append(node);return node;};
 if(point){
  const clockPanel=source.querySelector("#timeClockAdminList")?.closest(".panel");
  if(clockPanel)panels.get("entries").append(clockPanel);
  panels.get("report").append(clockReportTemplate());
 }else{
  panels.get("pay").append(payScreenTemplate());
  panels.get("history").append(payHistoryTemplate());
  const service=source.querySelector("#serviceForm")?.closest(".panel");if(service)panels.get("service").append(service);
  const serviceHistory=source.querySelector("#serviceHistory")?.closest(".panel");if(serviceHistory)panels.get("service").append(serviceHistory);
  const rates=source.querySelector("#payrollRates")?.closest(".panel");if(rates)panels.get("rates").append(rates);
 }
 document.querySelectorAll(".ops-tabs").forEach(tablist=>{
  const buttons=[...tablist.querySelectorAll('[role="tab"]')];
  const activate=(button,focus=false)=>{buttons.forEach(tab=>{const selected=tab===button;tab.setAttribute("aria-selected",String(selected));tab.tabIndex=selected?0:-1;const panel=document.getElementById(tab.getAttribute("aria-controls"));if(panel)panel.hidden=!selected;});if(focus)button.focus();};
  buttons.forEach((button,index)=>{
   button.addEventListener("click",()=>activate(button));
   button.addEventListener("keydown",event=>{let next=null;if(event.key==="ArrowRight")next=(index+1)%buttons.length;else if(event.key==="ArrowLeft")next=(index+buttons.length-1)%buttons.length;else if(event.key==="Home")next=0;else if(event.key==="End")next=buttons.length-1;if(next!==null){event.preventDefault();activate(buttons[next],true);}});
  });
 });
}
function clockReportTemplate(){
 const today=todayKey(),monthStart=today.slice(0,8)+"01";
 const panel=document.createElement("div");panel.className="panel";panel.innerHTML=`<div class="panel-heading"><div><div class="eyebrow">CONFERÊNCIA DE MARCAÇÕES</div><h2>Relatório de ponto</h2></div></div><div class="clock-report-fields"><label>De<input id="clockReportFrom" type="date" value="${monthStart}"></label><label>Até<input id="clockReportTo" type="date" value="${today}"></label><label>Freelancer<select id="clockReportEmployee"><option value="">Todos</option></select></label><button class="btn btn-dark" id="generateClockReport" type="button">Gerar relatório</button></div><div id="clockReportResults"><p class="muted">Escolha o período e gere o relatório.</p></div>`;
 return panel;
}
async function loadClockReport(){
 const target=document.getElementById("clockReportResults"),from=document.getElementById("clockReportFrom")?.value,to=document.getElementById("clockReportTo")?.value,employeeId=document.getElementById("clockReportEmployee")?.value||"";
 if(!target)return;
 if(!from||!to||from>to){target.innerHTML='<p class="form-error">Confira o intervalo informado.</p>';return;}
 target.innerHTML='<p class="muted">Gerando relatório...</p>';
 try{
  const snap=await getDocs(clockEntriesRangeQuery(from,to)),rows=snap.docs.map(item=>({id:item.id,...item.data()})).filter(entry=>{const day=clockEntryDayKey(entry.entryAt);return day>=from&&day<=to&&(!employeeId||(entry.employeeId||entry.uid)===employeeId);}).sort((a,b)=>(a.entryAt?.toMillis?.()||0)-(b.entryAt?.toMillis?.()||0));
  const minutes=rows.reduce((sum,entry)=>sum+(entry.exitAt?clockDurationMinutes(entry.entryAt,entry.exitAt)||0:0),0);
  const body=rows.map(entry=>{const entryDay=clockEntryDayKey(entry.entryAt),exitDay=entry.exitAt?clockEntryDayKey(entry.exitAt):"",exit=entry.exitAt?(exitDay!==entryDay?dateLabel(exitDay)+" "+clockTimeLabel(entry.exitAt):clockTimeLabel(entry.exitAt)):"Em aberto";return `<tr><td>${dateLabel(entryDay)}</td><td>${escapeHtml(entry.employeeName||"Freelancer")}</td><td>${clockTimeLabel(entry.entryAt)}</td><td>${exit}</td><td>${entry.exitAt?clockDuration(entry.entryAt,entry.exitAt):"Em andamento"}</td></tr>`;}).join("");
  target.innerHTML=rows.length?`<div class="clock-report-summary">${rows.length} marcação(ões) • ${clockFormatMinutes(minutes)} encerradas <button class="btn btn-outline" id="downloadClockReportCsv" type="button">Baixar planilha (CSV)</button></div><div class="table-scroll"><table class="clock-report-table"><thead><tr><th>Data do turno</th><th>Freelancer</th><th>Entrada</th><th>Saída</th><th>Total</th></tr></thead><tbody>${body}</tbody></table></div>`:'<p class="muted">Nenhuma marcação encontrada nesse intervalo.</p>';
  document.getElementById("downloadClockReportCsv")?.addEventListener("click",()=>downloadClockReportCsv(rows,from,to));
 }catch(error){console.error(error);target.innerHTML='<p class="form-error">Não foi possível gerar o relatório de ponto.</p>';}
}
// Planilha do relatório: ";" e BOM para abrir certo no Excel em português.
function downloadClockReportCsv(rows,from,to){
 const cell=value=>{const text=String(value??"");return /[";\n]/.test(text)?'"'+text.replace(/"/g,'""')+'"':text;};
 const lines=[["Data do turno","Freelancer","Entrada","Data da saída","Saída","Horas (decimal)","Total"]];
 rows.forEach(entry=>{const entryDay=clockEntryDayKey(entry.entryAt),exitDay=entry.exitAt?clockEntryDayKey(entry.exitAt):"",mins=entry.exitAt?clockDurationMinutes(entry.entryAt,entry.exitAt)||0:0;
  lines.push([dateLabel(entryDay),entry.employeeName||"Freelancer",clockTimeLabel(entry.entryAt),exitDay?dateLabel(exitDay):"",entry.exitAt?clockTimeLabel(entry.exitAt):"Em aberto",entry.exitAt?(mins/60).toFixed(2).replace(".",","):"",entry.exitAt?clockFormatMinutes(mins):""]);});
 const blob=new Blob(["\ufeff"+lines.map(line=>line.map(cell).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download=`ponto-${from}-a-${to}.csv`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function selectedServiceWorkers(){return serviceRecipients.filter(r=>r.selected);}
function servicePercentValue(){return normalizePayoutPercent(document.getElementById("servicePercent")?.value);}
// Percentual padrão = o da última noite lançada (noites antigas = 100%). Uma leitura só.
async function loadDefaultServicePercent(){
 if(serviceDefaultPercent!==null)return serviceDefaultPercent;
 try{const snap=await getDocs(query(collection(db,"service_nights"),orderBy("date","desc"),limit(1)));serviceDefaultPercent=snap.empty?100:serviceNightPercent(snap.docs[0].data());serviceDefaultMethod=snap.empty?"equal":serviceNightMethod(snap.docs[0].data());}
 catch(error){console.warn("RH Città - percentual padrão da taxa:",error);serviceDefaultPercent=100;}
 return serviceDefaultPercent;
}
async function ensureServiceTeam(){
 if(serviceTeam.length)return serviceTeam;
 try{const snap=await getDocs(collection(db,"employees"));serviceTeam=snap.docs.map(d=>({uid:d.id,...d.data()})).filter(p=>p.status==="active").sort((a,b)=>(a.fullName||"").localeCompare(b.fullName||""));}
 catch(error){console.warn("RH Città - equipe para a taxa:",error);}
 return serviceTeam;
}
function syncServiceMethodChips(){
 document.querySelectorAll("[data-service-method]").forEach(b=>{const on=b.dataset.serviceMethod===serviceMethod;b.classList.toggle("selected",on);b.setAttribute("aria-pressed",String(on));b.disabled=serviceNightLocked;});
}
function serviceRecipientMinutes(uid){return serviceDayMinutes.get(uid)||0;}
// Parcelas da noite conforme a forma escolhida. Em "por horas", quem não tem horas fica em skipped.
function computeServiceShares(payout,workers){
 if(serviceMethod==="hours")return buildHourlyServiceShares(payout,workers.map(w=>({uid:w.uid,name:w.name,minutes:serviceRecipientMinutes(w.uid)})));
 return {shares:buildDailyServiceShares(payout,workers),skipped:[],totalMinutes:0};
}
function serviceHoursReady(workers){return serviceMethod!=="hours"||workers.some(w=>serviceRecipientMinutes(w.uid)>0);}
function syncServicePercentChips(){
 syncServiceMethodChips();
 const value=servicePercentValue();
 document.querySelectorAll("[data-service-percent]").forEach(b=>{const on=Number(b.dataset.servicePercent)===value;b.classList.toggle("selected",on);b.setAttribute("aria-pressed",String(on));b.disabled=serviceNightLocked;});
}
function renderServiceRecipients(){
 const target=document.getElementById("serviceTeamButtons");if(!target)return;
 target.innerHTML=serviceRecipients.length?serviceRecipients.map(r=>`<button type="button" class="employee-choice ${r.selected?"selected":""}" data-service-recipient="${escapeHtml(r.uid)}" aria-pressed="${r.selected}" ${serviceNightLocked?"disabled":""}>${r.selected?"✓ ":""}${escapeHtml(r.name)}${serviceMethod==="hours"&&serviceRecipientMinutes(r.uid)>0?` <small>${formatShareHours(serviceRecipientMinutes(r.uid))}</small>`:""}${r.worked?"":' <small>(sem ponto)</small>'}</button>`).join(""):'<p class="muted">Ninguém com ponto fechado nesta data. Se alguém deve receber, adicione abaixo.</p>';
 const select=document.getElementById("serviceAddPerson");
 if(select){const have=new Set(serviceRecipients.map(r=>r.uid)),options=serviceTeam.filter(p=>!have.has(p.uid));select.innerHTML='<option value="">Escolher pessoa...</option>'+options.map(p=>`<option value="${escapeHtml(p.uid)}">${escapeHtml(p.fullName||"Freelancer")}</option>`).join("");select.disabled=serviceNightLocked||!options.length;}
 const button=document.getElementById("saveServiceBtn");if(button)button.disabled=serviceNightLocked||!selectedServiceWorkers().length||!serviceHoursReady(selectedServiceWorkers());
 const percentInput=document.getElementById("servicePercent");if(percentInput)percentInput.disabled=serviceNightLocked;
 updateServicePreview();
}
function toggleServiceRecipient(uid){
 if(serviceNightLocked)return;
 const r=serviceRecipients.find(x=>x.uid===uid);if(!r)return;
 r.selected=!r.selected;renderServiceRecipients();
}
function addServiceRecipient(uid){
 if(!uid||serviceNightLocked)return;
 const person=serviceTeam.find(p=>p.uid===uid);if(!person)return;
 const existing=serviceRecipients.find(r=>r.uid===uid);
 if(existing)existing.selected=true;
 else{const added={uid,name:person.fullName||"Freelancer"};serviceAddedRecipients.push(added);serviceRecipients.push({...added,worked:false,selected:true});serviceRecipients.sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"));}
 renderServiceRecipients();
}
function renderServiceOpenWarning(date){
 const box=document.getElementById("serviceOpenWarning");if(!box)return;
 if(!serviceOpenShifts.length){box.innerHTML="";return;}
 box.innerHTML=`<div class="status-panel service-open-panel"><span class="status-dot"></span><div><b>${serviceOpenShifts.length===1?"1 pessoa está":serviceOpenShifts.length+" pessoas estão"} com a saída em aberto e fica${serviceOpenShifts.length===1?"":"m"} fora do rateio</b>${serviceOpenShifts.map(x=>`<div class="service-open-row"><span>${escapeHtml(x.name)} • entrou ${escapeHtml(x.entry)}</span><button class="btn btn-outline btn-small" type="button" data-fix-open-exit="${escapeHtml(x.id)}" data-fix-date="${escapeHtml(date)}">Registrar saída</button></div>`).join("")}</div></div>`;
}
// Leva ao Ponto do dia já com o formulário de saída aberto para aquela marcação.
function openExitFix(entryId,date){
 pendingExitFixId=entryId;navigate("timeclock");
 const filter=document.getElementById("clockDayFilter");if(filter&&date){filter.value=date;loadTimeClockAdmin();}
}
function updateServicePreview(){
 const amount=Number(document.getElementById("serviceAmount")?.value)||0,percent=servicePercentValue(),workers=selectedServiceWorkers(),preview=document.getElementById("servicePreview"),count=document.getElementById("serviceSelectedCount");
 syncServicePercentChips();
 if(!preview)return;if(count)count.textContent=workers.length+` de ${serviceRecipients.length} recebe${workers.length===1?"":"m"}`;
 const payout=servicePayoutAmount(amount,percent);
 const saveBtn=document.getElementById("saveServiceBtn");if(saveBtn&&!serviceNightLocked)saveBtn.disabled=!workers.length||!serviceHoursReady(workers);
 if(amount&&percent&&workers.length&&!serviceHoursReady(workers)){preview.innerHTML='<p class="muted">Ninguém marcado tem horas no ponto nesta data. Use "Igual para todos" ou registre o ponto antes.</p>';return;}
 if(!amount||!percent||!workers.length||payout<=0){preview.innerHTML=`<p class="muted">${!percent&&amount?"Escolha quanto da taxa vai para a equipe (1 a 100%).":!workers.length&&amount?"Marque pelo menos uma pessoa para receber.":"Informe o valor e o percentual para ver quanto cada um recebe."}</p>`;return;}
 const {shares,skipped,totalMinutes}=computeServiceShares(payout,workers),share=payout/shares.length,byHours=serviceMethod==="hours";
 const methodRow=byHours?`<div class="service-total"><span>${shares.length} ${shares.length===1?"pessoa":"pessoas"} • por horas (${formatShareHours(totalMinutes)} no total)</span><b>${money(totalMinutes?payout/(totalMinutes/60):0)}/h</b></div>`:`<div class="service-total"><span>${workers.length} ${workers.length===1?"pessoa":"pessoas"} • divisão igual</span><b>${money(share)} cada</b></div>`;
 const skippedNote=skipped.length?`<p class="muted service-skipped">Sem horas no ponto, fica${skipped.length===1?"":"m"} fora: ${escapeHtml(skipped.map(x=>x.name).join(", "))}.</p>`:"";
 preview.innerHTML=`<div class="service-total"><span>Taxa captada na noite (10%)</span><b>${money(amount)}</b></div><div class="service-total"><span>Para a equipe (${percent.toLocaleString("pt-BR")}%)</span><b>${money(payout)}</b></div>${percent<100?`<div class="service-total"><span>Fica com a casa</span><b>${money(amount-payout)}</b></div>`:""}${methodRow}<div class="service-shares">${shares.map(w=>`<div><span>${escapeHtml(w.name)}${byHours?` <small>${formatShareHours(w.minutes)}</small>`:""}</span><b>${money(w.amount)}</b></div>`).join("")}</div>${skippedNote}`;
}
async function loadServiceTeamForDate(){
 const target=document.getElementById("serviceTeamButtons"),date=document.getElementById("serviceDate")?.value;if(!target||!date)return;
 target.innerHTML='<p class="muted">Consultando registros de trabalho...</p>';serviceDayWorkers=[];serviceDayMinutes=new Map();serviceOpenShifts=[];renderServiceOpenWarning(date);
 try{
  const [clockSnap,payrollSnap,existingSnap,defaultPercent]=await Promise.all([getDocs(clockEntriesRangeQuery(date,date)),getDocs(query(collection(db,"payroll_entries"),where("date","==",date))),getDocs(query(collection(db,"service_nights"),where("date","==",date))),loadDefaultServicePercent(),ensureServiceTeam()]);
  const workers=new Map();
  const minutes=new Map();
  clockSnap.docs.forEach(d=>{const x=d.data();if(x.entryAt&&x.exitAt&&clockDateParts(x.entryAt)===date&&x.employeeId){workers.set(x.employeeId,{uid:x.employeeId,name:x.employeeName||"Freelancer"});minutes.set(x.employeeId,(minutes.get(x.employeeId)||0)+(clockDurationMinutes(x.entryAt,x.exitAt)||0));}});
  // Quem está com a saída em aberto não entra no rateio: avisa em vez de deixar a pessoa de fora calada.
  serviceOpenShifts=clockSnap.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.entryAt&&!x.exitAt&&clockDateParts(x.entryAt)===date&&x.employeeId&&!workers.has(x.employeeId)).map(x=>({id:x.id,employeeId:x.employeeId,name:x.employeeName||"Freelancer",entry:clockTimeLabel(x.entryAt)}));
  renderServiceOpenWarning(date);
  payrollSnap.docs.forEach(d=>{const x=d.data();if(x.date===date&&["approved","paid"].includes(x.status)&&x.uid){workers.set(x.uid,{uid:x.uid,name:x.employeeName||"Freelancer"});if(!minutes.has(x.uid))minutes.set(x.uid,Math.round((Number(x.hours)||0)*60));}});
  serviceDayMinutes=minutes;
  serviceDayWorkers=[...workers.values()].sort((a,b)=>a.name.localeCompare(b.name,"pt-BR"));
  serviceNightExisting=existingSnap.empty?null:{id:existingSnap.docs[0].id,...existingSnap.docs[0].data()};
  let paidNames=[];
  if(serviceNightExisting){const uids=new Set([...(serviceNightExisting.participants||[]).map(p=>p.uid),...serviceDayWorkers.map(p=>p.uid)]);const paySnap=await getDocs(query(collection(db,"daily_payments"),where("date","==",date)));paidNames=paySnap.docs.map(d=>d.data()).filter(x=>x.status==="paid"&&uids.has(x.employeeId)).map(x=>x.employeeName||"Freelancer");}
  serviceNightLocked=paidNames.length>0;
  serviceRecipients=buildRecipientChoices({workers:serviceDayWorkers,existing:serviceNightExisting,added:serviceAddedRecipients});
  const percentInput=document.getElementById("servicePercent");
  if(percentInput&&(serviceNightExisting||!percentInput.value))percentInput.value=serviceNightExisting?serviceNightPercent(serviceNightExisting):defaultPercent;
  if(serviceNightExisting)serviceMethod=serviceNightMethod(serviceNightExisting);else if(!serviceMethodTouched)serviceMethod=serviceDefaultMethod;
  const note=document.getElementById("serviceCorrectionNote");
  if(note)note.innerHTML=!serviceNightExisting?"":serviceNightLocked?`<p class="muted">Taxa desta data já salva (${money(serviceNightCollected(serviceNightExisting))}, ${serviceNightPercent(serviceNightExisting).toLocaleString("pt-BR")}% para a equipe, ${serviceNightMethod(serviceNightExisting)==="hours"?"por horas":"divisão igual"}). Não dá para corrigir porque já foi pago: ${escapeHtml(paidNames.join(", "))}. Para corrigir, desfaça o pagamento em Pagar.</p>`:`<p class="muted">Taxa desta data já salva (${money(serviceNightCollected(serviceNightExisting))}, ${serviceNightPercent(serviceNightExisting).toLocaleString("pt-BR")}% para a equipe, ${serviceNightMethod(serviceNightExisting)==="hours"?"por horas":"divisão igual"}). Ninguém recebeu ainda, então você pode corrigir o valor, o percentual, a forma de dividir e quem recebe. A versão anterior fica no histórico.</p>`;
  const amountInput=document.getElementById("serviceAmount");if(serviceNightExisting&&amountInput&&!amountInput.value)amountInput.value=Number(serviceNightCollected(serviceNightExisting)).toFixed(2);
  const button=document.getElementById("saveServiceBtn");if(button){button.textContent=!serviceNightExisting?"Salvar fechamento da noite":serviceNightLocked?"Taxa desta data já paga":"Corrigir taxa desta data";}
  renderServiceRecipients();
 }catch(error){console.error(error);target.innerHTML='<p class="form-error">Não foi possível consultar quem trabalhou nesta data.</p>';serviceDayWorkers=[];serviceRecipients=[];updateServicePreview();}
}
async function saveServiceNight(event){
 event.preventDefault();const button=document.getElementById("saveServiceBtn"),error=document.getElementById("serviceError"),date=document.getElementById("serviceDate").value,amount=Number(document.getElementById("serviceAmount").value),percent=servicePercentValue(),workers=selectedServiceWorkers();
 error.textContent="";
 if(!date||!Number.isFinite(amount)||amount<=0){error.textContent="Informe a data e o valor da taxa captada.";return;}
 if(!percent){error.textContent="Informe quanto da taxa vai para a equipe (de 1 a 100%).";return;}
 if(!workers.length){error.textContent="Marque pelo menos uma pessoa para receber a taxa.";return;}
 if(!serviceHoursReady(workers)){error.textContent="Ninguém marcado tem horas no ponto. Use \"Igual para todos\" ou registre o ponto antes.";return;}
 const payout=servicePayoutAmount(amount,percent);
 if(payout<=0){error.textContent="O valor para a equipe ficou zerado. Confira o valor e o percentual.";return;}
 const correcting=Boolean(serviceNightExisting&&serviceNightExisting.date===date);
 if(serviceOpenShifts.length&&!confirm("Atenção: "+serviceOpenShifts.map(x=>x.name).join(", ")+(serviceOpenShifts.length===1?" está":" estão")+" com a saída em aberto e vai ficar FORA do rateio.\n\nO melhor é registrar a saída antes. Salvar mesmo assim?"))return;
 if(serviceMethod==="hours"){const sk=workers.filter(w=>!(serviceRecipientMinutes(w.uid)>0));if(sk.length&&!confirm(sk.map(x=>x.name).join(", ")+(sk.length===1?" não tem":" não têm")+" horas no ponto nesta noite e fica"+(sk.length===1?"":"m")+" FORA da divisão por horas.\n\nSalvar mesmo assim?"))return;}
 if(correcting&&!confirm("Corrigir a taxa desta data? A versão anterior fica guardada no histórico."))return;
 button.disabled=true;button.textContent="Salvando...";
 try{
  if((await getDoc(doc(db,"payroll_closures",date.slice(0,7)))).exists())throw new Error("Esta competência já foi fechada. O snapshot histórico foi preservado.");
  const method=serviceMethod==="hours"?"hours":"equal",{shares,skipped}=computeServiceShares(payout,workers),ref=doc(db,"service_nights",correcting&&serviceNightExisting.id?serviceNightExisting.id:date),total=Number(shares.reduce((sum,item)=>sum+item.amount,0).toFixed(2));
  if(!correcting){
   const old=await getDocs(query(collection(db,"service_nights"),where("date","==",date)));
   if(!old.empty)throw new Error("O fechamento da taxa de serviço desta data já existe. Recarregue a data para corrigir.");
   const payload={date,totalAmount:total,collectedAmount:Number(amount.toFixed(2)),payoutPercent:percent,distributionMethod:method,participantCount:shares.length,participants:shares,createdAt:serverTimestamp(),createdBy:auth.currentUser.uid};
   await runTransaction(db,async transaction=>{const prior=await transaction.get(ref);if(prior.exists())throw new Error("O fechamento desta data já existe e foi preservado.");transaction.set(ref,payload);shares.forEach(share=>transaction.set(doc(db,"service_shares",serviceShareId(date,share.uid)),serviceSharePayload(date,share)));});
  }else{
   const paySnap=await getDocs(query(collection(db,"daily_payments"),where("date","==",date)));
   const prior=(await getDoc(ref)).data()||serviceNightExisting,uids=new Set([...(prior.participants||[]).map(p=>p.uid),...shares.map(p=>p.uid)]);
   const paid=paySnap.docs.map(d=>d.data()).filter(x=>x.status==="paid"&&uids.has(x.employeeId));
   if(paid.length)throw new Error("Já foi pago para "+paid.map(x=>x.employeeName||"Freelancer").join(", ")+". Desfaça o pagamento antes de corrigir a taxa.");
   const history=[...(Array.isArray(prior.history)?prior.history:[]),{totalAmount:Number(prior.totalAmount)||0,collectedAmount:serviceNightCollected(prior),payoutPercent:serviceNightPercent(prior),distributionMethod:serviceNightMethod(prior),participantCount:prior.participantCount||(prior.participants||[]).length,participants:prior.participants||[],changedAt:new Date().toISOString(),changedBy:auth.currentUser.uid}];
   const keep=new Set(shares.map(p=>p.uid)),batch=writeBatch(db);
   batch.set(ref,{date,totalAmount:total,collectedAmount:Number(amount.toFixed(2)),payoutPercent:percent,distributionMethod:method,participantCount:shares.length,participants:shares,history,createdAt:prior.createdAt||serverTimestamp(),createdBy:prior.createdBy||auth.currentUser.uid,updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid});
   shares.forEach(share=>batch.set(doc(db,"service_shares",serviceShareId(date,share.uid)),serviceSharePayload(date,share)));
   (prior.participants||[]).forEach(p=>{if(p?.uid&&!keep.has(p.uid))batch.delete(doc(db,"service_shares",serviceShareId(date,p.uid)));});
   await batch.commit();
  }
  document.getElementById("serviceForm").reset();document.getElementById("serviceDate").value=date;document.getElementById("serviceAmount").value="";document.getElementById("servicePercent").value=percent;serviceDefaultPercent=percent;serviceDefaultMethod=method;serviceAddedRecipients=[];updateServicePreview();await loadServiceHistory();
  await syncGoalRealizedFromService(date.slice(0,7));
  if(document.getElementById("payList"))loadPayScreen();
 }catch(err){console.error(err);error.textContent=err.message||"Não foi possível salvar. Verifique as regras do Firestore.";}
 finally{button.disabled=false;await loadServiceTeamForDate();}
}
// Parcela individual da taxa (uma por pessoa e noite): o colaborador lê só a própria
// em "Meus ganhos", sem enxergar a noite inteira (service_nights continua só do RH).
function serviceShareId(date,employeeId){return date+"_"+employeeId;}
function serviceSharePayload(date,share){return {date,employeeId:share.uid,amount:Number(share.amount)||0,createdAt:serverTimestamp()};}
// Noites salvas antes das parcelas individuais existirem: cria as que faltam.
async function backfillServiceShares(nights){
 try{
  const existing=new Set((await getDocs(collection(db,"service_shares"))).docs.map(d=>d.id));
  const missing=[];
  nights.forEach(n=>(n.participants||[]).forEach(p=>{if(n.date&&p?.uid&&!existing.has(serviceShareId(n.date,p.uid)))missing.push([n.date,p]);}));
  for(let i=0;i<missing.length;i+=400){const batch=writeBatch(db);missing.slice(i,i+400).forEach(([date,p])=>batch.set(doc(db,"service_shares",serviceShareId(date,p.uid)),serviceSharePayload(date,p)));await batch.commit();}
 }catch(error){console.warn("RH Città - não foi possível criar as parcelas individuais da taxa:",error);}
}
async function loadServiceHistory(){
 const target=document.getElementById("serviceHistory");if(!target)return;
 try{const snap=await getDocs(collection(db,"service_nights"));const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.date||"").localeCompare(a.date||""));backfillServiceShares(rows);
 target.innerHTML=rows.length?rows.map(n=>`<article class="service-history-card"><div class="service-history-top"><div><b>${dateLabel(n.date)}</b><small>Taxa ${money(serviceNightCollected(n))} • ${serviceNightPercent(n).toLocaleString("pt-BR")}% para ${n.participantCount||n.participants?.length||0} ${(n.participantCount||n.participants?.length||0)===1?"pessoa":"pessoas"} • ${serviceNightMethod(n)==="hours"?"por horas":"igual"}${n.history?.length?` • corrigida ${n.history.length}x`:""}</small></div><strong>${money(n.totalAmount)}</strong></div><div class="service-shares">${(n.participants||[]).map(p=>`<div><span>${escapeHtml(p.name)}${serviceNightMethod(n)==="hours"&&p.minutes?` <small>${formatShareHours(p.minutes)}</small>`:""}</span><b>${money(p.amount)}</b></div>`).join("")}</div>${n.history?.length?`<details class="service-history-old"><summary>Versões anteriores</summary>${n.history.slice().reverse().map(h=>`<p class="muted">Até ${escapeHtml(new Date(h.changedAt).toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"}))}: taxa ${money(serviceNightCollected(h))}, ${serviceNightPercent(h).toLocaleString("pt-BR")}% ${serviceNightMethod(h)==="hours"?"por horas":"igual"} = ${money(h.totalAmount)} para ${h.participantCount||0} pessoas (${escapeHtml((h.participants||[]).map(p=>p.name).join(", "))})</p>`).join("")}</details>`:""}</article>`).join(""):'<p class="muted">Nenhum fechamento registrado ainda.</p>';
 }catch(error){console.error(error);target.innerHTML='<p class="form-error">Não foi possível carregar o histórico.</p>';}
}
let holidayYear=Number(todayKey().slice(0,4));
async function renderHolidayBox(){
 const list=document.getElementById("holidayList"),label=document.getElementById("holidayYear");if(!list)return;
 if(label)label.textContent=String(holidayYear);
 const settings=await loadHolidaySettings();
 list.innerHTML=holidaysForYear(holidayYear,settings).map(h=>`<li class="holiday-item ${h.removed?"is-removed":""}"><span><b>${dateLabel(h.date)}</b> ${escapeHtml(h.name)}${h.custom?' <small class="muted">(adicionado)</small>':""}${h.removed?' <small class="muted">(não conta)</small>':""}</span><button class="text-button" type="button" data-holiday-toggle="${escapeHtml(h.date)}">${h.removed?"Voltar a contar":"Tirar"}</button></li>`).join("")||'<li class="muted">Nenhum feriado.</li>';
}
async function saveHolidaySettings(next,message){
 const msg=document.getElementById("holidayMessage");
 try{await setDoc(doc(db,"app_settings","holidays"),{...normalizeHolidaySettings(next),updatedAt:serverTimestamp(),updatedBy:auth.currentUser.uid});await loadHolidaySettings(true);await renderHolidayBox();if(msg){msg.textContent=message;msg.className="form-error is-success";}}
 catch(error){console.error(error);if(msg){msg.textContent="Não foi possível salvar os feriados. Verifique a conexão.";msg.className="form-error";}}
}
function bindHolidayBox(){
 const box=document.getElementById("holidayBox");if(!box||box.dataset.bound)return;box.dataset.bound="1";
 box.querySelectorAll("[data-holiday-year]").forEach(b=>b.addEventListener("click",()=>{holidayYear+=Number(b.dataset.holidayYear);renderHolidayBox();}));
 document.getElementById("holidayList").addEventListener("click",async event=>{
  const btn=event.target.closest("[data-holiday-toggle]");if(!btn)return;btn.disabled=true;
  const date=btn.dataset.holidayToggle,current=await loadHolidaySettings(),custom=current.added.some(h=>h.date===date);
  const next=custom?{added:current.added.filter(h=>h.date!==date),removed:current.removed}
   :current.removed.includes(date)?{added:current.added,removed:current.removed.filter(d=>d!==date)}
   :{added:current.added,removed:current.removed.concat([date])};
  await saveHolidaySettings(next,"Feriados atualizados.");
 });
 document.getElementById("holidayAddForm").addEventListener("submit",async event=>{
  event.preventDefault();
  const date=document.getElementById("holidayDate").value,name=document.getElementById("holidayName").value.trim()||"Feriado";
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date))return;
  const current=await loadHolidaySettings();
  await saveHolidaySettings({added:current.added.filter(h=>h.date!==date).concat([{date,name}]),removed:current.removed.filter(d=>d!==date)},"Feriado adicionado: "+dateLabel(date)+".");
  holidayYear=Number(date.slice(0,4));await renderHolidayBox();event.target.reset();
 });
 renderHolidayBox();
}
async function loadPayrollRates(){
 const target=document.getElementById("payrollRates"),select=document.getElementById("hoursWorker");if(!target&&!select)return;
 try{
  const snap=await getDocs(collection(db,"employees"));
  serviceTeam=snap.docs.map(d=>({uid:d.id,...d.data()})).filter(p=>p.status==="active").sort((a,b)=>(a.fullName||"").localeCompare(b.fullName||""));
  if(target){target.innerHTML=serviceTeam.length?serviceTeam.map(p=>{const history=Array.isArray(p.hourlyRateHistory)?p.hourlyRateHistory:[],latest=[...history].sort((a,b)=>b.effectiveFrom.localeCompare(a.effectiveFrom))[0];return `<div class="payroll-rate-row"><b>${escapeHtml(p.fullName||"Freelancer")}</b><label>Valor por hora (R$)<input class="payroll-rate-input" type="number" min="0" step="0.01" data-uid="${escapeHtml(p.uid)}" value="${Number(p.hourlyRate)||""}" placeholder="Definir valor"></label><label>Domingo/feriado (R$)<input class="payroll-special-input" type="number" min="0" step="0.01" data-uid="${escapeHtml(p.uid)}" value="${Number(latest?latest.specialRate:p.specialHourlyRate)||""}" placeholder="Igual ao normal"></label><label>Válido a partir de<input class="payroll-rate-date" type="date" data-uid="${escapeHtml(p.uid)}" value="${escapeHtml(latest?.effectiveFrom||p.hourlyRateEffectiveFrom||"")}" required></label><button class="btn btn-dark save-rate-btn" type="button" data-uid="${escapeHtml(p.uid)}">Salvar</button><small class="muted">Histórico: ${history.length?history.sort((a,b)=>a.effectiveFrom.localeCompare(b.effectiveFrom)).map(x=>`${dateLabel(x.effectiveFrom)} ${money(x.hourlyRate)}${Number(x.specialRate)>0?" (dom/fer "+money(x.specialRate)+")":""}`).join(" • "):"sem datas anteriores registradas"}</small></div>`;}).join(""):'<p class="muted">Nenhum freelancer ativo cadastrado.</p>';target.querySelectorAll(".save-rate-btn").forEach(btn=>btn.addEventListener("click",()=>saveHourlyRate(btn.dataset.uid,btn)));}
  if(select)select.innerHTML='<option value="">Selecione</option>'+serviceTeam.map(p=>`<option value="${escapeHtml(p.uid)}">${escapeHtml(p.fullName||"Freelancer")}</option>`).join("");
 }catch(error){console.error(error);if(target)target.innerHTML='<p class="form-error">Não foi possível carregar os valores por hora.</p>';}
}
async function saveHourlyRate(uid,button){
 const input=[...document.querySelectorAll(".payroll-rate-input")].find(el=>el.dataset.uid===uid),dateInput=[...document.querySelectorAll(".payroll-rate-date")].find(el=>el.dataset.uid===uid),rate=Number(input?.value),effectiveFrom=dateInput?.value,specialInput=[...document.querySelectorAll(".payroll-special-input")].find(el=>el.dataset.uid===uid),specialText=String(specialInput?.value||"").trim(),special=specialText?Number(specialText):0;
 if(!input||!Number.isFinite(rate)||rate<=0){alert("Informe um valor por hora maior que zero.");return;}
 if(!/^\d{4}-\d{2}-\d{2}$/.test(effectiveFrom||"")){alert("Informe a data em que este valor-hora começa a valer.");return;}
 if(specialText&&(!Number.isFinite(special)||special<=0)){alert("O valor de domingo/feriado precisa ser maior que zero (ou deixe em branco para usar o normal).");return;}
 button.disabled=true;button.textContent="Salvando...";
 try{const person=serviceTeam.find(p=>p.uid===uid),history=Array.isArray(person?.hourlyRateHistory)?[...person.hourlyRateHistory]:[];if(person?.hourlyRateEffectiveFrom&&Number(person.hourlyRate)>0&&!history.some(item=>item.effectiveFrom===person.hourlyRateEffectiveFrom))history.push({effectiveFrom:person.hourlyRateEffectiveFrom,hourlyRate:Number(person.hourlyRate),...(Number(person.specialHourlyRate)>0?{specialRate:Number(person.specialHourlyRate)}:{})});const specialRate=special>0?Number(special.toFixed(2)):null,entry={effectiveFrom,hourlyRate:Number(rate.toFixed(2)),...(specialRate?{specialRate}:{})};const next=history.filter(item=>item.effectiveFrom!==effectiveFrom).concat([entry]).sort((a,b)=>a.effectiveFrom.localeCompare(b.effectiveFrom));await updateDoc(doc(db,"employees",uid),{hourlyRate:entry.hourlyRate,specialHourlyRate:specialRate||deleteField(),hourlyRateEffectiveFrom:effectiveFrom,hourlyRateHistory:next,updatedAt:serverTimestamp()});if(person){person.hourlyRate=entry.hourlyRate;if(specialRate)person.specialHourlyRate=specialRate;else delete person.specialHourlyRate;person.hourlyRateEffectiveFrom=effectiveFrom;person.hourlyRateHistory=next;}await loadPayrollRates();button.textContent="Salvo";}
 catch(error){console.error(error);alert("Não foi possível salvar o valor. Confira as regras do Firestore.");button.textContent="Tentar novamente";}
 finally{button.disabled=false;}
}
function clockDateParts(value){
 const date=value?.toDate?value.toDate():value instanceof Date?value:new Date(value);
 const parts=new Intl.DateTimeFormat("en-CA",{timeZone:"America/Sao_Paulo",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(date);
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+"-"+p.month+"-"+p.day;
}
function bindTimeClockPage(){
 document.getElementById("reloadTimeClock").addEventListener("click",loadTimeClockAdmin);
 document.getElementById("clockDayFilter").value=workDayKeyAt();
 document.getElementById("clockDayFilter").addEventListener("change",loadTimeClockAdmin);
 document.getElementById("enableClockNotifications").addEventListener("click",enableClockBrowserNotifications);
 document.getElementById("clockAdminNotice").addEventListener("click",event=>{if(event.target.closest("[data-dismiss-clock-notice]"))event.currentTarget.hidden=true;});
 document.getElementById("forgotEntryDate").value=workDayKeyAt();syncForgotExitDate(true);
 document.getElementById("addForgottenShift").addEventListener("click",showForgottenShiftForm);
 document.getElementById("forgotEntryDate").addEventListener("change",()=>{syncForgotExitDate();suggestForgotNextDay();});
 document.getElementById("forgotExitDate").addEventListener("change",updateForgotExitShortcuts);
 document.getElementById("forgotEntryTime").addEventListener("change",suggestForgotNextDay);
 document.getElementById("forgotExitTime").addEventListener("change",suggestForgotNextDay);
 document.getElementById("forgotExitSameDay").addEventListener("click",()=>setForgotExitDay(false));
 document.getElementById("forgotExitNextDay").addEventListener("click",()=>setForgotExitDay(true));
 document.getElementById("manualClockEntryForm").addEventListener("submit",saveForgottenClockEntry);
 document.getElementById("cancelForgottenEntry").addEventListener("click",()=>document.getElementById("manualClockEntryForm").hidden=true);
 document.getElementById("adjustClockEntryForm").addEventListener("submit",saveAdjustedClockEntry);
 document.getElementById("cancelAdjustedClock").addEventListener("click",()=>document.getElementById("adjustClockEntryForm").hidden=true);
 document.getElementById("adjustClockExitForm").addEventListener("submit",saveAdjustedClockExit);
 document.getElementById("cancelAdjustedClockExit").addEventListener("click",()=>document.getElementById("adjustClockExitForm").hidden=true);
 document.getElementById("generateClockReport").addEventListener("click",loadClockReport);
 loadClockEntryEmployees();loadTimeClockAdmin();
}
function bindPaymentsPage(){
 bindPayScreen();bindServiceForm();bindPayHistory();
 document.getElementById("reloadServiceHistory").addEventListener("click",loadServiceHistory);
 loadServiceHistory();loadPayrollRates();bindHolidayBox();
}
function bindServiceForm(){
 document.getElementById("serviceDate").value=workDayKeyAt();
 document.getElementById("serviceDate").addEventListener("change",()=>{document.getElementById("serviceAmount").value="";document.getElementById("servicePercent").value="";serviceAddedRecipients=[];serviceMethodTouched=false;loadServiceTeamForDate();});
 document.getElementById("serviceMethodChips").addEventListener("click",event=>{const b=event.target.closest("[data-service-method]");if(!b||serviceNightLocked)return;serviceMethod=b.dataset.serviceMethod==="hours"?"hours":"equal";serviceMethodTouched=true;renderServiceRecipients();});
 document.getElementById("servicePercent").addEventListener("input",updateServicePreview);
 document.getElementById("servicePercentChips").addEventListener("click",event=>{const b=event.target.closest("[data-service-percent]");if(!b||serviceNightLocked)return;document.getElementById("servicePercent").value=b.dataset.servicePercent;updateServicePreview();});
 document.getElementById("serviceTeamButtons").addEventListener("click",event=>{const b=event.target.closest("[data-service-recipient]");if(b)toggleServiceRecipient(b.dataset.serviceRecipient);});
 document.getElementById("serviceAddPerson").addEventListener("change",event=>{addServiceRecipient(event.target.value);event.target.value="";});
 document.getElementById("serviceForm").addEventListener("submit",saveServiceNight);
 document.getElementById("serviceOpenWarning").addEventListener("click",event=>{const b=event.target.closest("[data-fix-open-exit]");if(b)openExitFix(b.dataset.fixOpenExit,b.dataset.fixDate);});
 document.getElementById("serviceAmount").addEventListener("input",updateServicePreview);
 loadServiceTeamForDate();
}

function feedbackTemplate(){return `<div class="welcome-row"><div><div class="eyebrow">ESCUTA DA EQUIPE</div><h1>Sugestões e reclamações</h1><p class="muted">Mensagens enviadas pelos colaboradores, visíveis somente à administração.</p></div><button class="btn btn-outline" id="refreshFeedback" type="button">Atualizar</button></div><div class="panel"><div id="feedbackList"><p class="muted">Carregando manifestações...</p></div></div>`;}
async function loadFeedback(){
 const target=document.getElementById("feedbackList");if(!target)return;
 try{
  const snap=await getDocs(collection(db,"employee_feedback"));
  // Remove identificadores de manifestações antigas para que o canal passe a ser anônimo também no histórico.
  // Feito em segundo plano: uma falha aqui não pode esconder a lista de mensagens.
  const legacy=snap.docs.filter(d=>["employeeId","uid","employeeName"].some(key=>Object.prototype.hasOwnProperty.call(d.data(),key)));
  legacy.forEach(d=>updateDoc(d.ref,{employeeId:deleteField(),uid:deleteField(),employeeName:deleteField()}).catch(e=>console.error(e)));
  const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0));
  target.innerHTML=rows.length?rows.map(x=>`<article class="service-history-card"><div class="service-history-top"><div><b>${escapeHtml(x.type==="complaint"?"Reclamação":x.type==="praise"?"Elogio":"Sugestão")}</b><small>${x.createdAt?.toDate?x.createdAt.toDate().toLocaleString("pt-BR"):"Data não disponível"}</small></div><span class="candidate-stage ${x.status==="resolved"?"stage-green":"stage-amber"}">${x.status==="resolved"?"Concluída":"Pendente"}</span></div><p><b>${escapeHtml(x.subject||"Sem assunto")}</b></p><p>${escapeHtml(x.message||"")}</p><div class="candidate-card-bottom"><label>Status<select data-feedback-status="${escapeHtml(x.id)}"><option value="open" ${x.status!=="resolved"?"selected":""}>Pendente</option><option value="resolved" ${x.status==="resolved"?"selected":""}>Concluída</option></select></label></div></article>`).join(""):'<p class="muted">Nenhuma manifestação recebida.</p>';
  target.querySelectorAll("[data-feedback-status]").forEach(el=>el.addEventListener("change",async()=>{try{await updateDoc(doc(db,"employee_feedback",el.dataset.feedbackStatus),{status:el.value,reviewedAt:serverTimestamp(),reviewedBy:auth.currentUser.uid});await loadFeedback();}catch(e){alert("Não foi possível atualizar o status.");console.error(e);}}));
 }catch(e){console.error(e);target.innerHTML='<p class="form-error">Não foi possível carregar as manifestações.</p>';}
}
function bindFeedback(){document.getElementById("refreshFeedback").addEventListener("click",loadFeedback);loadFeedback();}
function pageTemplate(view){
 const pages={
  goals:["ACOMPANHAMENTO COLETIVO","Metas coletivas","Painel geral para toda a equipe acompanhar o objetivo do Città.",""],
  availability:["ESCALA DA EQUIPE","Escala","Organize os turnos dos freelancers aprovados e consulte as indisponibilidades informadas pela equipe.",""],
  recruitment:["NOVOS CONTATOS","Banco de talentos","Organize pessoas em avaliação, contatos e etapas para futuras contratações.","Este banco será independente da equipe de freelancers já aprovada."],
  feedback:["ESCUTA DA EQUIPE","Sugestões e reclamações","Canal reservado para ideias, elogios, reclamações e problemas operacionais.",""],
 };
 const p=pages[view]||pages.goals;
 if(view==="availability")return activeAgendaTemplate();
 if(view==="recruitment")return recruitmentTemplate();
 if(view==="feedback")return feedbackTemplate();
 if(view==="timeclock"||view==="payments")return payrollTemplate(view);
 return `<div class="welcome-row"><div><div class="eyebrow">${p[0]}</div><h1>${p[1]}</h1><p class="muted">${p[2]}</p></div><span class="demo-tag">PRÓXIMA ETAPA</span></div><div class="panel"><div class="empty-state"><span class="empty-symbol">◇</span><b>${p[1]}</b><p>${p[3]}</p></div></div>`;
}
function employeesTemplate(){
 return "<div class='welcome-row'><div><div class='eyebrow'>EQUIPE DO CITTÀ</div><h1>Equipe</h1><p class='muted'>Cadastre freelancers ou aprove quem se cadastrou pelo app. Cadastros novos também aparecem em Hoje.</p></div><span class='demo-tag'>CADASTRO E APROVAÇÃO</span></div><div class='panel'><div class='panel-heading'><div><div class='eyebrow'>CADASTRO INTERNO</div><h2>Novo freelancer</h2></div></div><form id='manualEmployeeForm' class='goal-form'><div class='goal-fields'><label>Nome completo<input id='manualEmployeeName' maxlength='100' required></label><label>Celular / WhatsApp<input id='manualEmployeePhone' type='tel' maxlength='25' placeholder='Opcional'></label><label>E-mail Google (opcional)<input id='manualEmployeeEmail' type='email' maxlength='120'></label><label>Data de admissão<input id='manualEmployeeAdmission' type='date' required></label><label>Aniversário (DD/MM)<input id='manualEmployeeBirthday' maxlength='5' placeholder='DD/MM' pattern='^(0[1-9]|[12][0-9]|3[01])/(0[1-9]|1[0-2])$'></label><label>Chave PIX (opcional)<input id='manualEmployeePix' maxlength='120'></label><label>Valor da hora (R$)<input id='manualEmployeeRate' inputmode='decimal' maxlength='10' required placeholder='Ex.: 15,00'></label></div><p class='form-error' id='manualEmployeeError' role='alert'></p><button class='btn btn-dark' id='saveManualEmployee' type='submit'>Cadastrar freelancer ativo</button></form></div><div class='panel'><div class='panel-heading'><div><div class='eyebrow'>EQUIPE E SOLICITAÇÕES</div><h2>Equipe cadastrada</h2></div><div class='employee-list-actions'><select id='employeeStatusFilter' aria-label='Filtrar colaboradores'><option value='all'>Todos os cadastros</option><option value='active'>Ativos</option><option value='inactive'>Inativos</option><option value='pending'>Pendentes</option><option value='rejected'>Recusados</option></select><button class='btn btn-outline' id='reloadEmployees'>Atualizar lista</button></div></div><div id='employeeList' class='employee-list'><p class='muted'>Carregando cadastros...</p></div></div>";
}
async function saveManualEmployee(event){
 event.preventDefault();if(!currentAdmin)return;
 const form=event.currentTarget,button=document.getElementById("saveManualEmployee"),error=document.getElementById("manualEmployeeError");
 const fullName=document.getElementById("manualEmployeeName").value.trim(),phone=document.getElementById("manualEmployeePhone").value.trim(),email=document.getElementById("manualEmployeeEmail").value.trim().toLowerCase(),admissionDate=document.getElementById("manualEmployeeAdmission").value,birthday=document.getElementById("manualEmployeeBirthday").value.trim(),pixKey=document.getElementById("manualEmployeePix").value.trim(),rate=parseHourlyRate(document.getElementById("manualEmployeeRate").value);
 if(fullName.length<2||!admissionDate){error.textContent="Informe o nome completo e a data de admissão.";return;}
 if(!rate){error.textContent="Informe o valor da hora (maior que zero).";return;}
 if(birthday&&!/^(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[0-2])$/.test(birthday)){error.textContent="Informe o aniversário no formato DD/MM.";return;}
 button.disabled=true;button.textContent="Salvando...";
 try{const ref=doc(collection(db,"employees"));await setDoc(ref,{uid:ref.id,fullName,phone,email,status:"active",birthDate:"",birthday,admissionDate,goalsEligibleAt:Timestamp.fromDate(calculateGoalsEligibleAt(admissionDate)),goalsManualOverride:false,pixKey,...hourlyRateFields(rate,admissionDate),source:"manual",linkedUid:null,createdAt:serverTimestamp(),updatedAt:serverTimestamp(),createdBy:auth.currentUser.uid});form.reset();error.textContent="Freelancer cadastrado e ativo.";await loadEmployees();}
 catch(err){console.error(err);error.textContent="Não foi possível cadastrar. Verifique as permissões do Firestore.";}
 finally{button.disabled=false;button.textContent="Cadastrar freelancer ativo";}
}
let employeeCache=new Map();
function closeEmployeeEditor(){document.getElementById("employeeEditModal")?.remove();}
function openEmployeeEditor(employeeId){
 const p=employeeCache.get(employeeId);if(!p)return;
 if(p.status==="inactive")getDoc(doc(db,"employee_private",employeeId)).then(snap=>{const reason=snap.exists()?snap.data().deactivationReason:"";const host=document.querySelector("#employeeEditModal .employee-modal");if(reason&&host&&!host.querySelector(".employee-private-note")){const note=document.createElement("p");note.className="muted employee-private-note";note.textContent="Motivo interno do desligamento (só o RH vê): "+reason;host.insertBefore(note,host.querySelector("form"));}}).catch(()=>{});
 closeEmployeeEditor();
 const linked=!!p.linkedUid;
 const modal=document.createElement("div");
 modal.id="employeeEditModal";modal.className="employee-modal-backdrop";
 modal.innerHTML=`<section class="employee-modal" role="dialog" aria-modal="true" aria-labelledby="employeeEditTitle">
  <div class="employee-modal-heading"><div><div class="eyebrow">CADASTRO DO COLABORADOR</div><h2 id="employeeEditTitle">Editar informações</h2><p class="muted">${escapeHtml(p.fullName||"Colaborador")}</p></div><button type="button" class="employee-modal-close" aria-label="Fechar" data-close-employee-edit>×</button></div>
  <form id="employeeEditForm">
   <div class="employee-edit-fields">
    <label>Nome completo<input name="fullName" maxlength="100" required value="${escapeHtml(p.fullName||"")}"></label>
    <label>Celular / WhatsApp<input name="phone" type="tel" maxlength="25" value="${escapeHtml(p.phone||"")}"></label>
    <label>E-mail Google<input name="email" type="email" maxlength="120" ${linked?"disabled":""} value="${escapeHtml(p.email||"")}"></label>
    <label>Data de admissão<input name="admissionDate" type="date" value="${escapeHtml(p.admissionDate||"")}"></label>
    <label>Aniversário (DD/MM)<input name="birthday" maxlength="5" placeholder="DD/MM" pattern="^(0[1-9]|[12][0-9]|3[01])/(0[1-9]|1[0-2])$" value="${escapeHtml(p.birthday||(p.birthDate? p.birthDate.slice(8,10)+"/"+p.birthDate.slice(5,7):""))}"></label>
    <label>Chave PIX<input name="pixKey" maxlength="120" value="${escapeHtml(p.pixKey||"")}"></label>
   </div>
   <fieldset class="employee-roles"><legend>Funções <small>(define as dicas do dia que a pessoa vê)</small></legend>${GAMIFICATION_ROLES.map(r=>`<label><input type="checkbox" name="roles" value="${r.id}" ${normalizeRoles(p.roles).includes(r.id)?"checked":""}> ${r.emoji} ${escapeHtml(r.label)}</label>`).join("")}</fieldset>
   <div class="employee-goal-access">
    <label><input type="checkbox" name="goalsManualOverride" ${p.goalsManualOverride===true?"checked":""}> Liberar visualização das metas antes dos 6 meses</label>
    <small>Após completar 6 meses da admissão, o acesso será automático, mesmo com esta opção desligada.</small>
   </div>
   ${linked?'<p class="employee-edit-note">A conta Google deste colaborador já está vinculada. Para evitar perder o acesso, o e-mail fica bloqueado nesta edição.</p>':""}
   <p class="form-error" id="employeeEditError" role="alert"></p>
   <div class="employee-modal-actions"><button type="button" class="btn btn-outline" data-close-employee-edit>Cancelar</button><button type="submit" class="btn btn-dark" id="saveEmployeeChanges">Salvar alterações</button></div>
  </form>
 </section>`;
 document.body.appendChild(modal);
 modal.addEventListener("click",event=>{if(event.target===modal||event.target.closest("[data-close-employee-edit]"))closeEmployeeEditor();});
 modal.querySelector("#employeeEditForm").addEventListener("submit",event=>saveEmployeeChanges(event,employeeId,linked));
 modal.querySelector('input[name="fullName"]').focus();
}
async function saveEmployeeChanges(event,employeeId,emailLocked){
 event.preventDefault();if(!currentAdmin)return;
 const form=event.currentTarget,button=document.getElementById("saveEmployeeChanges"),error=document.getElementById("employeeEditError");
 const fullName=form.elements.fullName.value.trim(),phone=form.elements.phone.value.trim(),email=emailLocked?employeeCache.get(employeeId)?.email||"":form.elements.email.value.trim().toLowerCase(),admissionDate=form.elements.admissionDate.value,birthday=form.elements.birthday.value.trim(),pixKey=form.elements.pixKey.value.trim(),goalsManualOverride=form.elements.goalsManualOverride.checked;
 const roles=normalizeRoles([...form.querySelectorAll('input[name="roles"]:checked')].map(i=>i.value));
 if(fullName.length<2){error.textContent="Informe o nome completo.";return;}
 if(birthday&&!/^(0[1-9]|[12][0-9]|3[01])\/(0[1-9]|1[0-2])$/.test(birthday)){error.textContent="Informe o aniversário no formato DD/MM.";return;}
 if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)){error.textContent="Informe um e-mail válido.";return;}
 button.disabled=true;button.textContent="Salvando...";
 try{
  if(email&&!emailLocked){const matches=await getDocs(query(collection(db,"employees"),where("email","==",email)));if(matches.docs.some(d=>d.id!==employeeId&&d.data().status!=="pending"))throw new Error("Este e-mail já está cadastrado em outro perfil ativo.");}
  const eligibleDate=calculateGoalsEligibleAt(admissionDate);
  const goalsEligibleAt=eligibleDate?Timestamp.fromDate(eligibleDate):null;
  await updateDoc(doc(db,"employees",employeeId),{fullName,phone,email,admissionDate,birthday,pixKey,roles,goalsEligibleAt,goalsManualOverride,goalsOverrideUpdatedAt:serverTimestamp(),goalsOverrideUpdatedBy:auth.currentUser.uid,updatedAt:serverTimestamp()});
  closeEmployeeEditor();await loadEmployees();
 }catch(err){console.error("Erro ao editar colaborador:",err);error.textContent=err.message||"Não foi possível salvar. Confira as permissões do Firestore.";button.disabled=false;button.textContent="Salvar alterações";}
}
// Cadastros antigos guardavam o motivo do desligamento no próprio documento do colaborador,
// que ele consegue ler. Move esses dados para employee_private (somente RH) uma única vez.
const INTERNAL_EMPLOYEE_FIELDS=["deactivationReason"];
async function moveInternalEmployeeFields(docs){
 const legacy=docs.filter(d=>INTERNAL_EMPLOYEE_FIELDS.some(key=>Object.prototype.hasOwnProperty.call(d.data(),key)));
 for(let i=0;i<legacy.length;i+=200){
  const batch=writeBatch(db);
  legacy.slice(i,i+200).forEach(d=>{
   const data=d.data(),privateData={updatedAt:serverTimestamp()},cleanup={};
   INTERNAL_EMPLOYEE_FIELDS.forEach(key=>{if(Object.prototype.hasOwnProperty.call(data,key)){privateData[key]=data[key];cleanup[key]=deleteField();}});
   batch.set(doc(db,"employee_private",d.id),privateData,{merge:true});
   batch.update(d.ref,cleanup);
  });
  await batch.commit();
 }
}
async function loadEmployees(){
 const target=document.getElementById("employeeList");if(!target)return;target.innerHTML="<p class='muted'>Carregando cadastros...</p>";
 try{const snap=await getDocs(collection(db,"employees"));if(snap.empty){employeeCache.clear();target.innerHTML="<p class='muted'>Nenhum cadastro recebido.</p>";return;}
  const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.status==="pending"?0:1)-(b.status==="pending"?0:1)||((a.fullName||"").localeCompare(b.fullName||"","pt-BR")));
  employeeCache=new Map(rows.map(p=>[p.id,p]));
  // Aceite da política de privacidade (LGPD) da versão atual. Falha aqui não impede a lista.
  let consents=null;
  try{const cs=await getDocs(query(collection(db,"privacy_consents"),where("version","==",PRIVACY_VERSION)));consents=consentsByUid(cs.docs.map(d=>d.data()));}catch(error){console.warn("RH Città - não foi possível ler os aceites de privacidade:",error);}
  const consentLabel=p=>{if(!consents||p.status==="rejected")return "";const c=employeeConsent(p,consents);return c?" • <span class='lgpd-ok'>LGPD ✓"+(c.at?" "+escapeHtml(c.at.toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"})):"")+"</span>":(p.status==="active"?" • <span class='lgpd-pending'>LGPD pendente</span>":"");};
  const rateInput=document.getElementById("manualEmployeeRate");if(rateInput&&!rateInput.value){const sug=suggestedHourlyRate();if(sug)rateInput.value=String(sug).replace(".",",");}
  moveInternalEmployeeFields(snap.docs).catch(error=>console.warn("RH Città - não foi possível mover dados internos:",error));
  const filterValue=document.getElementById("employeeStatusFilter")?.value||"all";
  const visibleRows=filterValue==="all"?rows:rows.filter(p=>p.status===filterValue);
  if(!visibleRows.length){target.innerHTML="<p class='muted'>Nenhum cadastro nesta categoria.</p>";return;}
  target.innerHTML=visibleRows.map(p=>{const status=p.status==="active"?"Ativo":p.status==="inactive"?"Inativo":p.status==="rejected"?"Recusado":"Aguardando aprovação",birthday=p.birthday||(p.birthDate?new Date(p.birthDate+"T12:00:00").toLocaleDateString("pt-BR"):"Não informado"),admission=p.admissionDate?new Date(p.admissionDate+"T12:00:00").toLocaleDateString("pt-BR"):"Admissão não informada",source=p.source==="manual"?"Cadastro manual":p.source==="public_link"?"Link de inscrição":"Cadastro pelo aplicativo";return "<article class='employee-row'><div class='employee-info'><b>"+escapeHtml(p.fullName||"Sem nome")+"</b><small>"+escapeHtml(p.phone||"Telefone não informado")+" • "+escapeHtml(admission)+" • "+escapeHtml(birthday)+"</small><small>"+escapeHtml(p.email||"E-mail não informado")+" • "+source+(p.linkedUid?" • Conta Google vinculada":"")+consentLabel(p)+(normalizeRoles(p.roles).length?" • "+normalizeRoles(p.roles).map(roleLabel).map(escapeHtml).join(", "):"")+(p.status==="active"&&!(Number(p.hourlyRate)>0)?" • <b class='pay-warn'>Sem valor da hora</b>":"")+"</small></div><div class='employee-actions'><span class='employee-status "+(p.status==="active"?"is-active":p.status==="inactive"?"is-inactive":p.status==="rejected"?"is-rejected":"")+"'>"+status+"</span>"+(p.status==="pending"?"<button class='btn btn-dark approve-btn' data-uid='"+escapeHtml(p.id)+"'>Aprovar</button>":"")+"<button class='btn btn-outline edit-employee-btn' data-employee-id='"+escapeHtml(p.id)+"'>Editar</button>"+(p.status==="active"?"<button class='btn btn-outline deactivate-employee-btn' data-employee-id='"+escapeHtml(p.id)+"' type='button'>Inativar</button>":p.status==="inactive"?"<button class='btn btn-outline reactivate-employee-btn' data-employee-id='"+escapeHtml(p.id)+"' type='button'>Reativar</button>":"")+(p.status==="pending"&&!p.linkedUid?"<button class='text-button employee-delete-btn' data-employee-id='"+escapeHtml(p.id)+"' type='button'>Excluir cadastro</button>":"")+"</div></article>";}).join("");
  target.querySelectorAll(".edit-employee-btn").forEach(btn=>btn.addEventListener("click",()=>openEmployeeEditor(btn.dataset.employeeId)));
  target.querySelectorAll(".approve-btn").forEach(btn=>btn.addEventListener("click",()=>approveEmployee(btn.dataset.uid,btn)));
  target.querySelectorAll(".employee-delete-btn").forEach(btn=>btn.addEventListener("click",()=>deletePendingEmployee(btn.dataset.employeeId)));
  target.querySelectorAll(".deactivate-employee-btn").forEach(btn=>btn.addEventListener("click",()=>deactivateEmployee(btn.dataset.employeeId,btn)));
  target.querySelectorAll(".reactivate-employee-btn").forEach(btn=>btn.addEventListener("click",()=>reactivateEmployee(btn.dataset.employeeId,btn)));
 }catch(error){console.error(error);target.innerHTML="<p class='form-error'>Não foi possível carregar os cadastros. Verifique as regras do Firestore.</p>";}
}
async function deactivateEmployee(employeeId,button){
 if(!currentAdmin||!employeeId)return;
 const employee=employeeCache.get(employeeId);
 if(!employee||employee.status!=="active")return;
 const reason=prompt("Motivo interno do desligamento (opcional):","");if(reason===null)return;
 const label=employee.fullName||"este colaborador";
 if(!confirm("Inativar "+label+"? O acesso será bloqueado e as escalas futuras serão canceladas. O histórico será preservado."))return;
 button.disabled=true;button.textContent="Inativando...";
 try{
  const openEntries=await getDocs(query(collection(db,"time_entries"),where("employeeId","==",employeeId),where("exitAt","==",null)));
  if(openEntries.docs.some(d=>!d.data().exitAt))throw new Error("Há um registro de ponto em aberto. Encerre-o no painel Ponto pelo celular antes de inativar o colaborador.");
  const today=todayKey();
  const shifts=await getDocs(query(collection(db,"shifts"),where("uid","==",employeeId)));
  const future=shifts.docs.filter(d=>(d.data().date||"")>=today&&d.data().status!=="cancelled");
  for(let i=0;i<future.length;i+=450){
   const batch=writeBatch(db);
   future.slice(i,i+450).forEach(d=>batch.update(d.ref,{status:"cancelled",cancelledAt:serverTimestamp(),cancelledBy:auth.currentUser.uid,cancellationReason:"Desligamento do colaborador",updatedAt:serverTimestamp()}));
   await batch.commit();
  }
  // O motivo é interno: fica em employee_private (só o RH lê), não no cadastro que o freelancer consegue ler.
  const batch=writeBatch(db);
  batch.update(doc(db,"employees",employeeId),{status:"inactive",inactiveAt:serverTimestamp(),inactiveDate:today,deactivatedBy:auth.currentUser.uid,updatedAt:serverTimestamp()});
  batch.set(doc(db,"employee_private",employeeId),{deactivationReason:reason.trim().slice(0,300),deactivatedAt:serverTimestamp(),deactivatedBy:auth.currentUser.uid,updatedAt:serverTimestamp()},{merge:true});
  await batch.commit();
  await loadEmployees();
  alert("Colaborador inativado. O histórico foi mantido e "+future.length+" escala(s) futura(s) cancelada(s).\n\nAcesse a agenda e clique em \"Sincronizar agora\" para atualizar o Google Calendar.");
 }catch(error){
  console.error("Erro ao inativar colaborador:",error);
  alert(error.message||"Não foi possível concluir a inativação. Algumas escalas futuras podem já ter sido canceladas; o cadastro não será considerado inativo até a confirmação final. Atualize a lista e confira a agenda.");
  await loadEmployees();
 }
}
async function reactivateEmployee(employeeId,button){
 if(!currentAdmin||!employeeId)return;
 const employee=employeeCache.get(employeeId);
 if(!employee||employee.status!=="inactive")return;
 if(!confirm("Reativar "+(employee.fullName||"este colaborador")+"? O acesso será liberado novamente. Escalas canceladas não serão restauradas."))return;
 button.disabled=true;button.textContent="Reativando...";
 try{
  await updateDoc(doc(db,"employees",employeeId),{status:"active",reactivatedAt:serverTimestamp(),reactivatedBy:auth.currentUser.uid,updatedAt:serverTimestamp()});
  await loadEmployees();
 }catch(error){
  console.error("Erro ao reativar colaborador:",error);
  alert("Não foi possível reativar. Confira a conexão e as permissões do Firestore.");
  button.disabled=false;button.textContent="Reativar";
 }
}
async function deletePendingEmployee(employeeId){
 if(!currentAdmin||!employeeId)return;
 const cached=employeeCache.get(employeeId);
 if(!cached||cached.status!=="pending"||cached.linkedUid){
  alert("Somente cadastros pendentes e sem conta vinculada podem ser excluídos.");
  return;
 }
 const label=cached.fullName||"este cadastro";
 if(!confirm("Excluir definitivamente o cadastro pendente de "+label+" ("+(cached.email||"sem e-mail")+")? Esta ação não pode ser desfeita."))return;
 try{
  const employeeRef=doc(db,"employees",employeeId);
  const latest=await getDoc(employeeRef);
  if(!latest.exists()||latest.data().status!=="pending"||latest.data().linkedUid){
   alert("O cadastro foi alterado ou vinculado desde que a lista foi carregada. Atualize a tela e confira novamente.");
   await loadEmployees();
   return;
  }
  const links=await getDocs(query(collection(db,"employee_auth_links"),where("employeeId","==",employeeId)));
  if(!links.empty){
   alert("Este cadastro possui uma conta vinculada e não pode ser excluído por esta ação.");
   await loadEmployees();
   return;
  }
  await deleteDoc(employeeRef);
  await loadEmployees();
 }catch(error){
  console.error("Erro ao excluir cadastro pendente:",error);
  alert("Não foi possível excluir o cadastro. Confira as permissões do Firestore.");
 }
}
// Valor-hora mais comum da equipe ativa: sugestão ao aprovar ou cadastrar alguém novo.
function suggestedHourlyRate(){
 const counts=new Map();
 [...employeeCache.values()].filter(p=>p.status==="active"&&Number(p.hourlyRate)>0).forEach(p=>{const r=Number(p.hourlyRate);counts.set(r,(counts.get(r)||0)+1);});
 return [...counts.entries()].sort((a,b)=>b[1]-a[1]||b[0]-a[0])[0]?.[0]||"";
}
function parseHourlyRate(value){const n=Number(String(value??"").trim().replace(/\./g,"").replace(",","."));return Number.isFinite(n)&&n>0?Number(n.toFixed(2)):null;}
function hourlyRateFields(rate,effectiveFrom){return {hourlyRate:rate,hourlyRateEffectiveFrom:effectiveFrom,hourlyRateHistory:[{effectiveFrom,hourlyRate:rate}]};}
// Aprovar já pede o valor da hora: sem ele, os dias da pessoa ficam travados no Pagar.
async function approveEmployee(uid,button){
 if(!currentAdmin||!uid)return;
 const person=employeeCache.get(uid)||{};
 const suggestion=suggestedHourlyRate();
 const answer=prompt("Aprovar "+(person.fullName||"este cadastro")+".\n\nValor da hora (R$):",suggestion?String(suggestion).replace(".",","):"");
 if(answer===null)return;
 const rate=parseHourlyRate(answer);
 if(!rate){alert("Informe um valor da hora maior que zero (ex.: 15 ou 15,50).");return;}
 button.disabled=true;button.textContent="Aprovando...";
 try{
  const admissionDate=person.admissionDate||todayKey();
  const patch={status:"active",approvedAt:serverTimestamp(),approvedBy:auth.currentUser.uid,updatedAt:serverTimestamp(),...hourlyRateFields(rate,admissionDate)};
  if(!person.admissionDate){patch.admissionDate=admissionDate;if(!person.goalsEligibleAt)patch.goalsEligibleAt=Timestamp.fromDate(calculateGoalsEligibleAt(admissionDate));if(person.goalsManualOverride===undefined)patch.goalsManualOverride=false;}
  await updateDoc(doc(db,"employees",uid),patch);
  await loadEmployees();
 }catch(error){
  console.error("RH Città - erro ao aprovar cadastro:",error);
  button.disabled=false;button.textContent="Tentar novamente";
  alert("Não foi possível aprovar. Confira se as novas regras do Firestore foram publicadas.");
 }
}
function navigate(view){
 if(view==="payroll")view="payments";
 if(!viewNames[view])return;
 if(view!=="timeclock"){if(timeClockAdminUnsubscribe){timeClockAdminUnsubscribe();timeClockAdminUnsubscribe=null;}timeClockAdminKnownIds=null;}
 const content=document.getElementById("appContent");
 document.getElementById("breadcrumbCurrent").textContent=viewNames[view];
 document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
 closeMenu();window.scrollTo({top:0,behavior:"smooth"});
 if(view==="dashboard"){bindDashboard();
 }else if(view==="painel"){content.innerHTML=painelTemplate();bindPainel();
 }else if(view==="employees"){
  content.innerHTML=employeesTemplate();
  document.getElementById("reloadEmployees").addEventListener("click",loadEmployees);
  document.getElementById("employeeStatusFilter").addEventListener("change",loadEmployees);
  document.getElementById("manualEmployeeForm").addEventListener("submit",saveManualEmployee);
  loadEmployees();
 }else if(view==="goals"){
  content.innerHTML=goalsTemplate();
  document.getElementById("goalForm").addEventListener("submit",saveGoal);
  document.getElementById("goalMonth").addEventListener("change",loadGoalForMonth);
  document.getElementById("goalRealizedManual").addEventListener("change",refreshGoalRealizedAuto);
  loadGoalForMonth();loadGoalHistory();bindTipsAdmin();bindTeamMessageAdmin();syncGoalRealizedFromService(currentMonthKey());
 }else if(view==="availability"){content.innerHTML=pageTemplate(view);document.getElementById("shiftForm").addEventListener("submit",saveShift);document.getElementById("shiftEmployeeButtons").addEventListener("click",event=>{const choice=event.target.closest(".employee-choice");if(!choice)return;const uid=choice.dataset.employeeId;if(selectedShiftEmployees.has(uid))selectedShiftEmployees.delete(uid);else selectedShiftEmployees.add(uid);updateShiftSelectionUI();document.getElementById("shiftError").textContent="";});document.getElementById("selectAllShiftEmployees").addEventListener("click",()=>{document.querySelectorAll("#shiftEmployeeButtons .employee-choice").forEach(button=>selectedShiftEmployees.add(button.dataset.employeeId));updateShiftSelectionUI();});document.getElementById("clearShiftEmployees").addEventListener("click",()=>{selectedShiftEmployees.clear();updateShiftSelectionUI();});document.getElementById("refreshAgenda").addEventListener("click",loadActiveAgenda);document.getElementById("shiftList").addEventListener("click",event=>{handleWhatsappClick(event);const e=event.target.closest("[data-edit-shift]");if(e)startShiftEdit(e.dataset.editShift);const c=event.target.closest("[data-cancel-shift]");if(c)cancelShift(c.dataset.cancelShift);});document.getElementById("shiftDate").addEventListener("change",updateShiftSelectionUI);document.getElementById("repeatLastWeek").addEventListener("click",repeatLastWeekShifts);shiftMode="day";shiftMonthKey="";shiftMonthDates=new Set();document.querySelectorAll("[data-shift-mode]").forEach(b=>b.addEventListener("click",()=>{if(editingShiftId)stopShiftEdit();setShiftMode(b.dataset.shiftMode);}));document.getElementById("shiftMonthField").addEventListener("click",handleShiftMonthClick);document.getElementById("cancelShiftEdit").addEventListener("click",()=>{stopShiftEdit();document.getElementById("shiftError").textContent="";});document.getElementById("shiftNotify").addEventListener("click",handleWhatsappClick);document.getElementById("monthNotice").addEventListener("click",handleMonthNoticeClick);document.getElementById("unavailableList").addEventListener("click",event=>{const button=event.target.closest("[data-remove-availability]");if(button)removeAvailability(button.dataset.removeAvailability);});document.getElementById("connectGoogleCalendar").addEventListener("click",connectGoogleCalendar);document.getElementById("syncGoogleCalendar").addEventListener("click",syncGoogleCalendar);loadActiveAgenda();
 }else if(view==="checklists"){renderChecklistAdmin(content);
 }else if(view==="academia"){renderAcademyPage(content);
 }else if(view==="compras"){renderShoppingAdmin(content);
 }else if(view==="reservations"){renderReservationsPage(content);
 }else if(view==="recruitment"){content.innerHTML=pageTemplate(view);bindRecruitment();
 }else if(view==="feedback"){content.innerHTML=pageTemplate(view);bindFeedback();
 }else if(view==="timeclock"||view==="payments"){content.innerHTML=pageTemplate(view);mountPayrollTabs(view);if(view==="timeclock")bindTimeClockPage();else bindPaymentsPage();
 }else{content.innerHTML=pageTemplate(view);}
}
window.rhCittaOpenScaleForDate = function(date, role, employeeIds=[]){
 navigate("availability");
 const dateInput=document.getElementById("shiftDate");
 if(dateInput)dateInput.value=date||todayKey();
 const roleInput=document.getElementById("shiftRole");
 if(roleInput)roleInput.value=role||"";
 selectedShiftEmployees.clear();
 (employeeIds||[]).forEach(uid=>selectedShiftEmployees.add(uid));
 updateShiftSelectionUI();
 const error=document.getElementById("shiftError");
 if(error)error.textContent=employeeIds.length
  ? employeeIds.length+" freelancer(s) selecionado(s) para "+(role||"a escala")+". Confira e confirme a convocação."
  : "Data selecionada na visão de Reservas.";
};
function handleNavigation(event){const target=event.target.closest("[data-view]");if(target){event.preventDefault();navigate(target.dataset.view);}}
function closeMenu(){document.getElementById("sidebar")?.classList.remove("open");document.getElementById("mobileOverlay")?.classList.remove("show");}
// Volta do login por redirecionamento (iPhone com app instalado): mostra o erro, se houver.
if(iosAppRedirectLogin){getRedirectResult(auth).catch(error=>{console.error("RH Città - erro no login Google (redirecionamento):",error);renderLogin(authError(error));});}
onAuthStateChanged(auth,user=>{if(!user){currentAdmin=false;renderLogin();return;}checkAccess(user);});
