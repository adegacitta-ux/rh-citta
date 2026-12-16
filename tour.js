import { auth } from "./firebase.js";

const VERSION = "5";
const STORAGE_PREFIX = "rhCittaGuidedTour:";
let active = false, stepIndex = 0, steps = [], root = null, paintToken = 0, currentTarget = null;

function storageKey() { return STORAGE_PREFIX + (auth.currentUser?.uid || "local"); }
function completed() { try { return localStorage.getItem(storageKey()) === VERSION; } catch { return false; } }
function markCompleted() { try { localStorage.setItem(storageKey(), VERSION); } catch {} }
function hasTab(id) { return !!document.querySelector(`[data-emp-tab="${id}"]`); }

function availableSteps() {
  const items = [
    { tab:"ponto", selector:'[data-emp-tab="ponto"]', title:"1. Onde fica o Ponto", text:"A barra de navegação fica na parte de baixo da tela. O botão Ponto abre a área em que você registra os horários de entrada e saída. Quando quiser acessar essa função de verdade, toque em Ponto." },
    { tab:"ponto", selector:["#employeeClockActions .emp-clock-btn","#employeeClockActions button"], title:"2. Registrar entrada ou saída", text:"Este botão muda conforme sua situação: pode aparecer Registrar entrada ou Registrar saída. No início do turno, toque em Registrar entrada. Ao terminar o trabalho, volte aqui e toque em Registrar saída. Confira a mensagem na tela para saber se deu certo." },
    { tab:"ponto", selector:"#employeeClockStatus", title:"3. Conferir o registro do ponto", text:"Depois de marcar, confira esta área. Ela mostra sua situação atual e ajuda a perceber se a entrada ou a saída ficou registrada. Se aparecer erro de localização, confira se está no Città e se o GPS do celular está ligado. O ponto só é permitido dentro da área definida pelo Città." },
    { tab:"ponto", selector:"#employeeClockHistory", title:"4. Ver os últimos registros", text:"Aqui ficam os registros recentes de ponto. Use esta parte para conferir os horários que você marcou. Se notar um horário errado ou se esqueceu de marcar, avise o RH; não tente registrar um horário que já passou." },
    { tab:"checklist", selector:'[data-emp-tab="checklist"]', title:"5. Abrir o Checklist", text:"Toque em Checklist na barra inferior para ver as tarefas do seu turno. As tarefas podem mudar conforme sua função e o dia de trabalho." , requiresTab:"checklist"},
    { tab:"checklist", selector:["#employeeChecklist .ck-item .ck-check","#employeeChecklist .ck-group","#employeeChecklist .ck-empty"], title:"6. Marcar uma tarefa concluída", text:"Cada cartão branco é uma tarefa. Quando terminar de verdade, toque no quadradinho à esquerda daquela tarefa. Não marque antes de fazer. O sistema registra o envio para conferência do RH; o XP só é liberado depois da aprovação." , requiresTab:"checklist"},
    { tab:"checklist", selector:"#employeeChecklist button.ck-dev-link[data-go-dev]", title:"7. Acompanhar seu desenvolvimento", text:"Este botão abre Meu Desenvolvimento. Lá você acompanha sua capivara, seus níveis, conquistas e o histórico de XP. XP é reconhecimento e não substitui pagamento, diária ou taxa de serviço.", requiresTab:"checklist"},
    { tab:"ganhos", selector:'[data-emp-tab="ganhos"]', title:"8. Abrir Meus ganhos", text:"Toque em Ganhos na barra inferior para consultar os valores dos dias trabalhados e os pagamentos disponíveis para sua conta." },
    { tab:"ganhos", selector:'[data-emp-view="ganhos"] .emp-help summary', title:"9. Entender como os ganhos são calculados", text:"Se tiver dúvida sobre os valores, abra Como é calculado. Ali você encontra a explicação sobre horas trabalhadas, taxa de serviço, gorjetas, descontos e dias já pagos." },
    { tab:"agenda", selector:'[data-emp-tab="agenda"]', title:"10. Abrir a Agenda", text:"Toque em Agenda na barra inferior para consultar suas escalas e convocações. Confira essa tela com frequência para não perder pedidos de confirmação." },
    { tab:"agenda", selector:["#myShifts","#myCalendar"], title:"11. Consultar suas escalas", text:"Aqui aparecem o calendário e suas escalas. Toque em um dia ou em uma escala para conferir os detalhes. Observe se a convocação está aguardando resposta ou já foi confirmada.", },
    { tab:"agenda", selector:"#unavailableForm", title:"12. Avisar que não pode trabalhar", text:"Se não puder trabalhar em algum dia, escolha a data neste campo. Se quiser, informe o motivo e toque em Avisar. Faça isso com antecedência para o RH conseguir organizar a escala." },
    { selector:"[data-emp-more]", title:"13. Abrir o menu Mais", text:"Toque em Mais para abrir as outras funções disponíveis. Nem todas as pessoas terão exatamente as mesmas opções: a lista depende do que o RH liberou para cada função." },
    { openMore:true, selector:"#employeeMoreSheet [data-emp-tab]", title:"14. Encontrar as outras funções", text:"As opções adicionais aparecem nesta lista. Toque no nome da função que deseja abrir, por exemplo Academia Città ou Boas-vindas. Para voltar às telas principais, use os botões da barra inferior." }
  ];
  return items.filter(item => !item.requiresTab || hasTab(item.requiresTab));
}

function ensureRoot() {
  if (root) return root;
  root = document.createElement("div");
  root.id = "rh-guided-tour";
  root.className = "rh-tour";
  root.innerHTML = `
    <svg class="rh-tour-svg" aria-hidden="true" preserveAspectRatio="none">
      <path class="rh-tour-dim"></path><rect class="rh-tour-ring" rx="13"></rect>
      <path class="rh-tour-arrow"></path><path class="rh-tour-arrowhead"></path>
    </svg>
    <section class="rh-tour-dialog" role="dialog" aria-modal="true" aria-labelledby="rhTourTitle">
      <div class="rh-tour-header"><span class="rh-tour-kicker">PASSO A PASSO • RH CITTÀ</span><button type="button" class="rh-tour-close" data-tour-close aria-label="Fechar tutorial">×</button></div>
      <div class="rh-tour-progress" aria-hidden="true"><span></span></div>
      <p class="rh-tour-count"></p><h2 id="rhTourTitle"></h2><p class="rh-tour-copy"></p>
      <p class="rh-tour-how"><b>Como continuar:</b> leia a explicação e toque em <b>Próximo</b>. O botão destacado é apenas uma demonstração: o tutorial não registra ponto, não marca tarefas e não envia avisos.</p>
      <div class="rh-tour-actions"><button type="button" class="rh-tour-skip" data-tour-skip>Pular tutorial</button><div><button type="button" class="rh-tour-prev" data-tour-prev>Voltar</button><button type="button" class="rh-tour-next" data-tour-next>Próximo</button></div></div>
    </section>`;
  document.body.appendChild(root);
  root.addEventListener("click", event => {
    if (event.target.closest("[data-tour-close],[data-tour-skip]")) finish();
    if (event.target.closest("[data-tour-prev]")) move(-1);
    if (event.target.closest("[data-tour-next]")) move(1);
  });
  document.addEventListener("keydown", onKeydown);
  window.addEventListener("resize", onResize, { passive:true });
  window.addEventListener("scroll", onResize, { passive:true, capture:true });
  return root;
}
function onKeydown(event) {
  if (!active) return;
  if (event.key === "Escape") finish();
  if (event.key === "ArrowRight") move(1);
  if (event.key === "ArrowLeft") move(-1);
}
function onResize() { if (active && currentTarget) positionSpotlight(currentTarget); }
function delay(ms) { return new Promise(resolve => window.setTimeout(resolve, ms)); }

async function navigateToStep(item) {
  if (item.tab) {
    const visible = document.querySelector(`[data-emp-view="${item.tab}"]:not([hidden])`);
    if (!visible) {
      let button = [...document.querySelectorAll(`[data-emp-tab="${item.tab}"]`)].find(el => !el.closest("#employeeMoreSheet"));
      if (!button) {
        const more = document.querySelector("[data-emp-more]");
        if (more && document.getElementById("employeeMoreSheet")?.hidden) { more.click(); await delay(160); }
        button = document.querySelector(`#employeeMoreSheet [data-emp-tab="${item.tab}"]`);
      }
      button?.click();
      await delay(420);
    }
  }
  if (item.openMore && document.getElementById("employeeMoreSheet")?.hidden) {
    document.querySelector("[data-emp-more]")?.click();
    await delay(200);
  }
}
async function findVisibleTarget(selectors) {
  const list = Array.isArray(selectors) ? selectors : [selectors];
  for (let attempt=0; attempt<22; attempt++) {
    for (const selector of list) {
      const target = [...document.querySelectorAll(selector)].find(el => {
        const style = getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        return el.getClientRects().length && rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
      });
      if (target) return target;
    }
    await delay(120);
  }
  return null;
}
function roundedRectPath(x,y,w,h,r) {
  return `M ${x+r} ${y} H ${x+w-r} Q ${x+w} ${y} ${x+w} ${y+r} V ${y+h-r} Q ${x+w} ${y+h} ${x+w-r} ${y+h} H ${x+r} Q ${x} ${y+h} ${x} ${y+h-r} V ${y+r} Q ${x} ${y} ${x+r} ${y} Z`;
}
function positionSpotlight(target) {
  if (!active || !target || !root) return;
  const rect = target.getBoundingClientRect(), pad=7;
  const x=Math.max(4,rect.left-pad), y=Math.max(4,rect.top-pad);
  const w=Math.min(window.innerWidth-x-4,rect.width+pad*2), h=Math.min(window.innerHeight-y-4,rect.height+pad*2);
  const vw=window.innerWidth,vh=window.innerHeight,svg=root.querySelector(".rh-tour-svg");
  svg.setAttribute("viewBox",`0 0 ${vw} ${vh}`);
  svg.style.width = `${vw}px`;
  svg.style.height = `${vh}px`;
  root.querySelector(".rh-tour-dim").setAttribute("d",`M0 0H${vw}V${vh}H0Z ${roundedRectPath(x,y,w,h,13)}`);
  const ring=root.querySelector(".rh-tour-ring");
  ring.setAttribute("x",x);ring.setAttribute("y",y);ring.setAttribute("width",w);ring.setAttribute("height",h);
  const dialog=root.querySelector(".rh-tour-dialog"), dialogHeight=Math.min(dialog.offsetHeight||300,vh-28);
  const targetIsLow=rect.top>vh*.52;
  if(targetIsLow){const top=Math.max(12,Math.min(vh-dialogHeight-20,vh*.05));dialog.style.top=`calc(env(safe-area-inset-top,0px) + ${top}px)`;dialog.style.bottom="auto";}
  else{dialog.style.top="auto";dialog.style.bottom="calc(env(safe-area-inset-bottom,0px) + 18px)";}
  const dr=dialog.getBoundingClientRect(),startX=Math.max(dr.left+34,Math.min(dr.right-34,x+w/2));
  let endY,path;
  if(targetIsLow){const sy=dr.bottom+5;endY=y-7;path=`M ${startX} ${sy} C ${startX} ${sy+65}, ${x+w/2} ${endY-85}, ${x+w/2} ${endY}`;}
  else{const sy=dr.top-5;endY=y+h+7;path=`M ${startX} ${sy} C ${startX} ${sy-65}, ${x+w/2} ${endY+85}, ${x+w/2} ${endY}`;}
  const endX=x+w/2;
  root.querySelector(".rh-tour-arrow").setAttribute("d",path);
  const angle=targetIsLow?Math.PI/2:-Math.PI/2,len=13,spread=.65;
  const ax=endX-len*Math.cos(angle-spread),ay=endY-len*Math.sin(angle-spread);
  const bx=endX-len*Math.cos(angle+spread),by=endY-len*Math.sin(angle+spread);
  root.querySelector(".rh-tour-arrowhead").setAttribute("d",`M ${ax} ${ay} L ${endX} ${endY} L ${bx} ${by}`);
}
async function paint() {
  if(!active||!steps.length)return;
  const token=++paintToken,item=steps[stepIndex];
  await navigateToStep(item);
  if(!active||token!==paintToken)return;
  const target=await findVisibleTarget(item.selector);
  if(!active||token!==paintToken)return;
  currentTarget=target;
  if(target&&!String(item.selector).includes("data-emp-tab")&&!String(item.selector).includes("data-emp-more"))target.scrollIntoView?.({block:"center",inline:"nearest",behavior:"auto"});
  const card=root.querySelector(".rh-tour-dialog");
  card.querySelector(".rh-tour-count").textContent=`ETAPA ${stepIndex+1} DE ${steps.length}`;
  card.querySelector("h2").textContent=item.title;
  card.querySelector(".rh-tour-copy").textContent=item.text;
  card.querySelector(".rh-tour-progress span").style.width=`${((stepIndex+1)/steps.length)*100}%`;
  card.querySelector("[data-tour-prev]").disabled=stepIndex===0;
  card.querySelector("[data-tour-next]").textContent=stepIndex===steps.length-1?"Concluir tutorial":"Próximo";
  requestAnimationFrame(()=>positionSpotlight(target));
}
function start() {
  if(active)return;
  steps=availableSteps();if(!steps.length)return;
  active=true;stepIndex=0;ensureRoot().hidden=false;document.body.classList.add("rh-tour-open");paint();
}
function move(direction) {
  if(!active)return;
  const next=stepIndex+direction;if(next<0)return;
  if(next>=steps.length){finish();return;}
  stepIndex=next;paint();
}
function finish() {
  if(!active)return;
  active=false;paintToken++;currentTarget=null;
  if(root)root.hidden=true;
  document.body.classList.remove("rh-tour-open");markCompleted();
}
function install(app) {
  if(app.dataset.guidedTourInstalled==="5")return;
  app.dataset.guidedTourInstalled="5";
  const sheet=app.querySelector("#employeeMoreSheet");
  if(sheet&&!sheet.querySelector("[data-guided-tour-start]")){
    const button=document.createElement("button");button.type="button";button.className="rh-tour-restart";
    button.dataset.guidedTourStart="";button.textContent="ⓘ Rever tutorial passo a passo";sheet.appendChild(button);
  }
  app.addEventListener("click",event=>{
    if(event.target.closest("[data-guided-tour-start]")){
      event.preventDefault();event.stopPropagation();
      app.querySelector("#employeeMoreSheet")?.setAttribute("hidden","");
      app.querySelector("[data-emp-more]")?.setAttribute("aria-expanded","false");start();
    }
  });
  if(!completed())window.setTimeout(()=>{if(document.querySelector(".emp-app")===app)start();},700);
}
const observer=new MutationObserver(()=>{const app=document.querySelector(".emp-app");if(app)install(app);});
observer.observe(document.body,{childList:true,subtree:true});
if(document.querySelector(".emp-app"))install(document.querySelector(".emp-app"));
