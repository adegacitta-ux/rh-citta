import { auth, db } from "./firebase.js";
import {
  GoogleAuthProvider, signInWithPopup, onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  collection, doc, getDoc, getDocs, setDoc, updateDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const viewNames={dashboard:"Visão geral",employees:"Funcionários",goals:"Metas coletivas",availability:"Disponibilidade",feedback:"Sugestões e reclamações",payroll:"Ponto e pagamentos"};
const shell=document.querySelector(".app-shell");
let currentAdmin=false;

function escapeHtml(value=""){
  return String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]));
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
      <button class="btn btn-dark auth-submit" type="button" id="googleBtn">Continuar com Google</button>
      <p class="auth-foot">Primeiro acesso? Faça login com sua conta Google e complete seu cadastro. A liberação depende da aprovação administrativa.</p>
    </section></main>`;
  document.getElementById("googleBtn").addEventListener("click",googleSignIn);
}
async function googleSignIn(event){
  const button=event.currentTarget;
  button.disabled=true;
  const message=document.getElementById("authMessage");
  message.textContent="Abrindo o login do Google...";
  try{await signInWithPopup(auth,new GoogleAuthProvider());}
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
function renderEmployeeHome(user,profile){
  shell.innerHTML=`
    <main class="auth-screen"><section class="auth-card">
      <div class="auth-brand"><span class="brand-mark">C</span><div><strong>CITTÀ</strong><small>GESTÃO DE PESSOAS</small></div></div>
      <div class="eyebrow">ACESSO LIBERADO</div><h1>Bem-vindo(a), ${escapeHtml(profile.fullName||user.displayName||"")}</h1>
      <p class="muted">Seu cadastro foi aprovado. Os módulos destinados à equipe serão disponibilizados neste painel conforme forem ativados.</p>
      <div class="status-panel approved"><span class="status-dot"></span><div><b>Cadastro aprovado</b><small>Você já faz parte da equipe cadastrada do Città.</small></div></div>
      <button class="btn btn-dark auth-submit" id="logoutBtn">Sair da conta</button>
    </section></main>`;
  document.getElementById("logoutBtn").addEventListener("click",()=>signOut(auth));
}
function renderError(user){
  shell.innerHTML=`<main class="auth-screen"><section class="auth-card"><div class="auth-brand"><span class="brand-mark">C</span><div><strong>CITTÀ</strong><small>GESTÃO DE PESSOAS</small></div></div><div class="eyebrow">FALHA DE CONEXÃO</div><h1>Não foi possível verificar o acesso</h1><p class="muted">Houve um problema ao consultar a autorização da sua conta. Verifique a internet e tente novamente. Isso não significa que seu acesso foi removido.</p><button class="btn btn-dark auth-submit" id="retryBtn">Tentar novamente</button><button class="text-button" id="logoutBtn">Sair</button></section></main>`;
  document.getElementById("retryBtn").addEventListener("click",()=>checkAccess(user));
  document.getElementById("logoutBtn").addEventListener("click",()=>signOut(auth));
}
async function checkAccess(user){
  try{
    const adminSnap=await getDoc(doc(db,"admins",user.uid));
    if(adminSnap.exists()&&adminSnap.data().active===true){currentAdmin=true;renderAdmin();return;}
    currentAdmin=false;
    const employeeSnap=await getDoc(doc(db,"employees",user.uid));
    if(!employeeSnap.exists()){renderRegistration(user);return;}
    const profile=employeeSnap.data();
    if(profile.status==="active"){renderEmployeeHome(user,profile);}
    else{renderPending(user,profile);}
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
        <button class="nav-item active" data-view="dashboard">◫　Visão geral</button>
        <button class="nav-item" data-view="employees">♙　Funcionários</button>
        <button class="nav-item" data-view="goals">◎　Metas coletivas</button>
        <button class="nav-item" data-view="availability">▦　Disponibilidade</button>
        <button class="nav-item" data-view="feedback">♡　Sugestões e reclamações</button>
        <button class="nav-item" data-view="payroll">▤　Ponto e pagamentos</button>
      </nav>
      <div class="sidebar-bottom"><div class="side-label">SISTEMA</div><div class="security-note"><span class="lock-dot"></span><span><b>Administrador autenticado</b><small>Acesso autorizado pelo Firebase</small></span></div><button class="text-button" id="logoutBtn">Sair da conta</button><div class="sidebar-foot">RH Città • versão inicial</div></div>
    </aside>
    <main class="main-area"><header class="topbar"><button class="menu-toggle" id="menuToggle" aria-label="Abrir menu">☰</button><div class="breadcrumb">Città <span>/</span> <b id="breadcrumbCurrent">Visão geral</b></div><div class="top-actions"><span class="today" id="todayLabel"></span><div class="avatar">RC</div></div></header><section class="content" id="appContent"></section><footer class="footer">CITTÀ BOTECO DE VINHOS • RH CITTÀ</footer></main><div class="mobile-overlay" id="mobileOverlay"></div>`;
  document.getElementById("appContent").innerHTML=dashboardTemplate();
  setToday();
  document.getElementById("logoutBtn").addEventListener("click",()=>signOut(auth));
  if(!navListenerAttached){document.addEventListener("click",handleNavigation);navListenerAttached=true;}
  document.getElementById("menuToggle").addEventListener("click",()=>{document.getElementById("sidebar").classList.add("open");document.getElementById("mobileOverlay").classList.add("show");});
  document.getElementById("mobileOverlay").addEventListener("click",closeMenu);
}
function dashboardTemplate(){return `<div class="welcome-row"><div><div class="eyebrow">PAINEL DE CONTROLE</div><h1>Visão geral</h1><p class="muted">Acompanhe as informações da equipe do Città.</p></div><span class="demo-tag">MÓDULOS EM IMPLEMENTAÇÃO</span></div><div class="notice"><span class="notice-icon">i</span><span><b>Acesso administrativo protegido.</b> O cadastro de freelancers já está preparado para receber solicitações e aprovação.</span></div><div class="stats-grid"><article class="stat-card"><div class="stat-top"><span>Freelancers ativos</span><span>♙</span></div><strong>—</strong><small>Cadastros aprovados</small></article><article class="stat-card"><div class="stat-top"><span>Aniversariantes do mês</span><span>✳</span></div><strong>—</strong><small>Lembretes de aniversário</small></article><article class="stat-card"><div class="stat-top"><span>Meta coletiva</span><span>◎</span></div><strong>—</strong><small>Progresso mensal</small></article><article class="stat-card"><div class="stat-top"><span>Indisponibilidades</span><span>▦</span></div><strong>—</strong><small>Datas informadas</small></article></div><div class="dashboard-grid"><article class="panel"><div class="eyebrow">DESEMPENHO DO MÊS</div><h2>Meta coletiva</h2><div class="empty-state"><span class="empty-symbol">↗</span><b>Módulo em preparação</b><p>As metas coletivas serão configuradas na próxima etapa.</p></div></article><article class="panel"><div class="eyebrow">DATAS IMPORTANTES</div><h2>Próximos aniversários</h2><div class="empty-state"><span class="empty-symbol">✳</span><b>Cadastros em implantação</b><p>Os aniversários aparecerão aqui após a ativação do painel de equipe.</p></div></article></div>`;}
function pageTemplate(view){
 const pages={
  goals:["ACOMPANHAMENTO COLETIVO","Metas coletivas","Painel geral para toda a equipe acompanhar o objetivo do Città.","O cadastro de metas será ativado em seguida."],
  availability:["ORGANIZAÇÃO DE ESCALAS","Disponibilidade","Dias em que os freelancers informaram que não podem trabalhar.","A sincronização com Google Agenda será implementada em uma etapa própria."],
  feedback:["ESCUTA DA EQUIPE","Sugestões e reclamações","Canal reservado para ideias, elogios, reclamações e problemas operacionais.","O formulário será conectado com regras de privacidade."],
  payroll:["FECHAMENTO MENSAL","Ponto e pagamentos","Importação XML, horas trabalhadas, remuneração e premiações.","A apuração será construída após validar um XML real do relógio."]
 };
 const p=pages[view]||pages.goals;
 return `<div class="welcome-row"><div><div class="eyebrow">${p[0]}</div><h1>${p[1]}</h1><p class="muted">${p[2]}</p></div><span class="demo-tag">EM IMPLEMENTAÇÃO</span></div><div class="panel"><div class="empty-state"><span class="empty-symbol">◇</span><b>${p[1]}: próxima entrega</b><p>${p[3]}</p></div></div>`;
}
async function employeesTemplate(){
 return `<div class="welcome-row"><div><div class="eyebrow">EQUIPE DO CITTÀ</div><h1>Funcionários</h1><p class="muted">Analise solicitações de cadastro e aprove os freelancers da equipe.</p></div><span class="demo-tag">CADASTRO E APROVAÇÃO</span></div><div class="panel"><div class="panel-heading"><div><div class="eyebrow">SOLICITAÇÕES</div><h2>Cadastros recebidos</h2></div><button class="btn btn-dark" id="reloadEmployees">Atualizar lista</button></div><div id="employeeList" class="employee-list"><p class="muted">Carregando cadastros...</p></div></div>`;
}
async function loadEmployees(){
 const target=document.getElementById("employeeList");if(!target)return;
 target.innerHTML='<p class="muted">Carregando cadastros...</p>';
 try{
  const snap=await getDocs(collection(db,"employees"));
  if(snap.empty){target.innerHTML='<div class="empty-state compact"><span class="empty-symbol">♙</span><b>Nenhum cadastro recebido</b><p>Quando um freelancer completar o autocadastro, a solicitação aparecerá aqui.</p></div>';return;}
  const rows=snap.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(a.status==="pending"?0:1)-(b.status==="pending"?0:1));
  target.innerHTML=rows.map(p=>{
   const status=p.status==="active"?"Aprovado":p.status==="rejected"?"Recusado":"Aguardando aprovação";
   const birthday=p.birthDate?new Date(p.birthDate+"T12:00:00").toLocaleDateString("pt-BR"):"—";
   return `<article class="employee-row"><div class="employee-info"><b>${escapeHtml(p.fullName||"Sem nome")}</b><small>${escapeHtml(p.email||"")} • ${escapeHtml(p.phone||"")}</small><small>Nascimento: ${escapeHtml(birthday)} ${p.pixKey?"• PIX informado":""}</small></div><div class="employee-actions"><span class="employee-status ${p.status==="active"?"is-active":p.status==="rejected"?"is-rejected":""}">${status}</span>${p.status==="pending"?`<button class="btn btn-dark approve-btn" data-uid="${escapeHtml(p.id)}">Aprovar</button>`:p.status==="active"?'<span class="approved-label">Acesso liberado</span>':""}</div></article>`;
  }).join("");
  target.querySelectorAll(".approve-btn").forEach(btn=>btn.addEventListener("click",()=>approveEmployee(btn.dataset.uid,btn)));
 }catch(error){
  console.error("RH Città - erro ao carregar funcionários:",error);
  target.innerHTML='<p class="form-error">Não foi possível carregar os cadastros. Verifique as regras do Firestore e tente novamente.</p>';
 }
}
async function approveEmployee(uid,button){
 if(!currentAdmin||!uid)return;
 button.disabled=true;button.textContent="Aprovando...";
 try{
  await updateDoc(doc(db,"employees",uid),{status:"active",approvedAt:serverTimestamp(),approvedBy:auth.currentUser.uid,updatedAt:serverTimestamp()});
  await loadEmployees();
 }catch(error){
  console.error("RH Città - erro ao aprovar cadastro:",error);
  button.disabled=false;button.textContent="Tentar novamente";
  alert("Não foi possível aprovar. Confira se as novas regras do Firestore foram publicadas.");
 }
}
function navigate(view){
 if(!viewNames[view])return;
 const content=document.getElementById("appContent");
 document.getElementById("breadcrumbCurrent").textContent=viewNames[view];
 document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
 closeMenu();window.scrollTo({top:0,behavior:"smooth"});
 if(view==="employees"){
  content.innerHTML=employeesTemplate();
  document.getElementById("reloadEmployees").addEventListener("click",loadEmployees);
  loadEmployees();
 }else{content.innerHTML=pageTemplate(view);}
}
function handleNavigation(event){const target=event.target.closest("[data-view]");if(target){event.preventDefault();navigate(target.dataset.view);}}
function closeMenu(){document.getElementById("sidebar")?.classList.remove("open");document.getElementById("mobileOverlay")?.classList.remove("show");}
onAuthStateChanged(auth,user=>{if(!user){currentAdmin=false;renderLogin();return;}checkAccess(user);});
