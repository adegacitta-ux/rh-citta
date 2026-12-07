import { auth, db } from "./firebase.js";
import {
  GoogleAuthProvider,
  signInWithPopup,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import {
  doc, getDoc
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

const viewNames={dashboard:"Visão geral",employees:"Funcionários",goals:"Metas coletivas",availability:"Disponibilidade",feedback:"Sugestões e reclamações",payroll:"Ponto e pagamentos"};
const shell=document.querySelector(".app-shell");
function setToday(){
  const el=document.getElementById("todayLabel");
  if(el)el.textContent=new Intl.DateTimeFormat("pt-BR",{weekday:"short",day:"2-digit",month:"short"}).format(new Date());
}

function renderLogin(message="Entre com sua conta Google para continuar.") {
  shell.innerHTML = `
    <main class="auth-screen">
      <section class="auth-card">
        <div class="auth-brand"><span class="brand-mark">C</span><div><strong>CITTÀ</strong><small>GESTÃO DE PESSOAS</small></div></div>
        <div class="eyebrow">ACESSO SEGURO</div>
        <h1>RH Città</h1>
        <p class="muted" id="authMessage">${message}</p>
        <button class="btn btn-dark auth-submit" type="button" id="googleBtn">Entrar com Google</button>
        <p class="auth-foot">Acesso exclusivo à equipe do Città. Novos usuários precisam de aprovação administrativa.</p>
      </section>
    </main>`;
  document.getElementById("googleBtn").addEventListener("click",googleSignIn);
}
async function googleSignIn(event){
  const button=event.currentTarget;
  const message=document.getElementById("authMessage");
  button.disabled=true;
  message.textContent="Abrindo o login do Google...";
  try{
    await signInWithPopup(auth,new GoogleAuthProvider());
  }catch(error){
    console.error("RH Città - erro no login Google:",error);
    message.textContent=authError(error);
  }finally{button.disabled=false;}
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
function renderPending(uid){
  shell.innerHTML=`<main class="auth-screen"><section class="auth-card"><div class="auth-brand"><span class="brand-mark">C</span><div><strong>CITTÀ</strong><small>GESTÃO DE PESSOAS</small></div></div><div class="eyebrow">CADASTRO EM VERIFICAÇÃO</div><h1>Acesso ainda não liberado</h1><p class="muted">Seu telefone foi autenticado, mas esta conta ainda não recebeu autorização administrativa. Peça ao responsável pelo RH Città para aprovar seu acesso.</p><p class="uid-label">Identificador da conta (UID)</p><code class="uid-value">${uid}</code><button class="btn btn-dark auth-submit" id="logoutBtn">Sair</button></section></main>`;
  document.getElementById("logoutBtn").addEventListener("click",()=>signOut(auth));
}
let navListenerAttached=false;
function renderError(user){
  shell.innerHTML=`<main class="auth-screen"><section class="auth-card"><div class="auth-brand"><span class="brand-mark">C</span><div><strong>CITTÀ</strong><small>GESTÃO DE PESSOAS</small></div></div><div class="eyebrow">FALHA DE CONEXÃO</div><h1>Não foi possível verificar o acesso</h1><p class="muted">Houve um problema ao consultar a autorização da sua conta. Verifique a internet e tente novamente. Isso não significa que seu acesso foi removido.</p><button class="btn btn-dark auth-submit" id="retryBtn">Tentar novamente</button><button class="text-button" id="logoutBtn">Sair</button></section></main>`;
  document.getElementById("retryBtn").addEventListener("click",()=>checkAccess(user));
  document.getElementById("logoutBtn").addEventListener("click",()=>signOut(auth));
}
async function checkAccess(user){
  try{
    const adminSnap=await getDoc(doc(db,"admins",user.uid));
    if(adminSnap.exists()&&adminSnap.data().active===true){renderAdmin();}
    else{renderPending(user.uid);}
  }catch(error){
    console.error("RH Città - erro ao verificar acesso:",error);
    if(error.code==="permission-denied"){renderPending(user.uid);}
    else{renderError(user);}
  }
}
function renderAdmin(){
  shell.innerHTML=`<aside class="sidebar" id="sidebar"><a class="brand" href="#" data-view="dashboard"><span class="brand-mark">C</span><span><strong>CITTÀ</strong><small>GESTÃO DE PESSOAS</small></span></a><div class="side-label">GESTÃO</div><nav class="main-nav" aria-label="Navegação principal"><button class="nav-item active" data-view="dashboard">◫　Visão geral</button><button class="nav-item" data-view="employees">♙　Funcionários</button><button class="nav-item" data-view="goals">◎　Metas coletivas</button><button class="nav-item" data-view="availability">▦　Disponibilidade</button><button class="nav-item" data-view="feedback">♡　Sugestões e reclamações</button><button class="nav-item" data-view="payroll">▤　Ponto e pagamentos</button></nav><div class="sidebar-bottom"><div class="side-label">SISTEMA</div><div class="security-note"><span class="lock-dot"></span><span><b>Administrador autenticado</b><small>Acesso autorizado pelo Firebase</small></span></div><button class="text-button" id="logoutBtn">Sair da conta</button><div class="sidebar-foot">RH Città • versão inicial</div></div></aside><main class="main-area"><header class="topbar"><button class="menu-toggle" id="menuToggle" aria-label="Abrir menu">☰</button><div class="breadcrumb">Città <span>/</span> <b id="breadcrumbCurrent">Visão geral</b></div><div class="top-actions"><span class="today" id="todayLabel"></span><div class="avatar">RC</div></div></header><section class="content" id="appContent"></section><footer class="footer">CITTÀ BOTECO DE VINHOS • RH CITTÀ</footer></main><div class="mobile-overlay" id="mobileOverlay"></div>`;
  const c=document.getElementById("appContent");
  c.innerHTML=dashboardTemplate();
  setToday();
  document.getElementById("logoutBtn").addEventListener("click",()=>signOut(auth));
  if(!navListenerAttached){document.addEventListener("click",handleNavigation);navListenerAttached=true;}
  document.getElementById("menuToggle").addEventListener("click",()=>{document.getElementById("sidebar").classList.add("open");document.getElementById("mobileOverlay").classList.add("show")});
  document.getElementById("mobileOverlay").addEventListener("click",closeMenu);
}
function dashboardTemplate(){return `<div class="welcome-row"><div><div class="eyebrow">PAINEL DE CONTROLE</div><h1>Visão geral</h1><p class="muted">Acompanhe as informações da equipe do Città.</p></div><span class="demo-tag">MÓDULOS EM IMPLEMENTAÇÃO</span></div><div class="notice"><span class="notice-icon">i</span><span><b>Acesso administrativo protegido.</b> A estrutura está conectada ao Firebase. Os módulos serão ativados por etapas.</span></div><div class="stats-grid"><article class="stat-card"><div class="stat-top"><span>Freelancers ativos</span><span>♙</span></div><strong>—</strong><small>Cadastros aprovados</small></article><article class="stat-card"><div class="stat-top"><span>Aniversariantes do mês</span><span>✳</span></div><strong>—</strong><small>Lembretes de aniversário</small></article><article class="stat-card"><div class="stat-top"><span>Meta coletiva</span><span>◎</span></div><strong>—</strong><small>Progresso mensal</small></article><article class="stat-card"><div class="stat-top"><span>Indisponibilidades</span><span>▦</span></div><strong>—</strong><small>Datas informadas</small></article></div><div class="dashboard-grid"><article class="panel"><div class="eyebrow">DESEMPENHO DO MÊS</div><h2>Meta coletiva</h2><div class="empty-state"><span class="empty-symbol">↗</span><b>Módulo em preparação</b><p>As metas coletivas serão configuradas na próxima etapa.</p></div></article><article class="panel"><div class="eyebrow">DATAS IMPORTANTES</div><h2>Próximos aniversários</h2><div class="empty-state"><span class="empty-symbol">✳</span><b>Cadastros ainda não conectados</b><p>Os aniversários aparecerão aqui após a ativação do cadastro.</p></div></article></div>`;}
function pageTemplate(view){
 const pages={
 employees:["EQUIPE DO CITTÀ","Funcionários","Cadastros, funções, aniversários e situação dos freelancers.","O auto cadastro e a aprovação serão implementados nesta etapa."],
 goals:["ACOMPANHAMENTO COLETIVO","Metas coletivas","Painel geral para toda a equipe acompanhar o objetivo do Città.","O cadastro de metas será ativado em seguida."],
 availability:["ORGANIZAÇÃO DE ESCALAS","Disponibilidade","Dias em que os freelancers informaram que não podem trabalhar.","A sincronização com Google Agenda exige autorização adicional e será implementada em uma etapa própria."],
 feedback:["ESCUTA DA EQUIPE","Sugestões e reclamações","Canal reservado para ideias, elogios, reclamações e problemas operacionais.","O formulário identificado ou anônimo será conectado com regras de privacidade."],
 payroll:["FECHAMENTO MENSAL","Ponto e pagamentos","Importação XML, horas trabalhadas, remuneração e premiações.","A apuração será construída após validar um XML real do relógio."]
 };
 const p=pages[view]||pages.employees;
 return `<div class="welcome-row"><div><div class="eyebrow">${p[0]}</div><h1>${p[1]}</h1><p class="muted">${p[2]}</p></div><span class="demo-tag">EM IMPLEMENTAÇÃO</span></div><div class="panel"><div class="empty-state"><span class="empty-symbol">◇</span><b>${p[1]}: próxima entrega</b><p>${p[3]}</p></div></div>`;
}
function navigate(view){if(!viewNames[view])return;document.getElementById("appContent").innerHTML=pageTemplate(view);document.getElementById("breadcrumbCurrent").textContent=viewNames[view];document.querySelectorAll(".nav-item").forEach(b=>b.classList.toggle("active",b.dataset.view===view));closeMenu();window.scrollTo({top:0,behavior:"smooth"});}
function handleNavigation(e){const t=e.target.closest("[data-view]");if(t){e.preventDefault();navigate(t.dataset.view);}}
function closeMenu(){document.getElementById("sidebar")?.classList.remove("open");document.getElementById("mobileOverlay")?.classList.remove("show");}
onAuthStateChanged(auth,user=>{
 if(!user){renderLogin();return;}
 checkAccess(user);
});
