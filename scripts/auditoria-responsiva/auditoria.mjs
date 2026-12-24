// uso: node scripts/audit.mjs <repo> <saida-dir> <papel:admin|colab|login|publico> [larguras] [shots:larguras-com-print]
import puppeteer from "puppeteer-core";
import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const [root,outDir,role,widthsArg="320,360,375,390,430,480,600,768,820,1024,1280,1440,L740x360,L915x412",shotsArg="360,390,430"]=process.argv.slice(2);
fs.mkdirSync(outDir,{recursive:true});
const FB=path.resolve("fb");const PORT=+(process.env.PORT||5055);
const types={".js":"text/javascript",".mjs":"text/javascript",".css":"text/css",".html":"text/html",".svg":"image/svg+xml",".json":"application/json",".webmanifest":"application/json",".png":"image/png"};
const server=http.createServer((req,res)=>{let p=decodeURIComponent(req.url.split("?")[0]);if(p.endsWith("/"))p+="index.html";
 let file=path.join(root,p);let body;
 try{body=fs.readFileSync(file);}catch{res.writeHead(404);return res.end();}
 if(p==="/firebase.js"){body=body.toString().replace("const APP_CHECK_ENABLED = true;","const APP_CHECK_ENABLED = false;").replace('import { getFirestore } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";','import { getFirestore, connectFirestoreEmulator } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";\nimport { connectAuthEmulator } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";')+'\nconnectAuthEmulator(auth,"http://127.0.0.1:9099",{disableWarnings:true});connectFirestoreEmulator(db,"127.0.0.1",8080);\n';}
 if(p==="/sw.js"){body="";}
 res.writeHead(200,{"Content-Type":types[path.extname(p)]||"application/octet-stream"});res.end(body);});
await new Promise(r=>server.listen(PORT,r));
const browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||"/usr/bin/google-chrome",headless:"new",args:["--no-sandbox","--disable-gpu","--font-render-hinting=none"]});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function vp(w){if(w.startsWith("L")){const [a,b]=w.slice(1).split("x").map(Number);return{width:a,height:b,label:`paisagem-${a}x${b}`};}const n=+w;return{width:n,height:n>=1024?800:n>=600?1024:Math.round(n*2.1),label:String(n)};}
const shots=new Set(shotsArg.split(","));
// verificação dentro da página
function check(){
 const W=innerWidth,H=innerHeight,doc=document.documentElement;
 const vis=e=>{if(e.closest("details:not([open])")&&!e.closest("summary"))return false;const s=getComputedStyle(e);if(s.display==="none"||s.visibility==="hidden"||+s.opacity===0)return false;const r=e.getBoundingClientRect();return r.width>0&&r.height>0;};
 const clippedByAncestor=e=>{for(let p=e.parentElement;p&&p!==document.body;p=p.parentElement){const s=getComputedStyle(p);if(/(auto|scroll|hidden|clip)/.test(s.overflowX))return true;}return false;};
 const name=e=>{let s=e.tagName.toLowerCase();if(e.id)s+="#"+e.id;else if(e.classList.length)s+="."+[...e.classList].slice(0,2).join(".");const t=(e.innerText||e.value||e.getAttribute("aria-label")||"").trim().replace(/\s+/g," ").slice(0,30);return t?`${s} "${t}"`:s;};
 const out={overflowX:Math.max(0,doc.scrollWidth-W),offscreen:[],clipped:[],smallTargets:[],navOverlap:null};
 const all=[...document.body.querySelectorAll("*")];
 for(const e of all){if(!vis(e))continue;const r=e.getBoundingClientRect();
  if((r.right>W+1||r.left<-1)&&r.right>-500&&!clippedByAncestor(e)&&getComputedStyle(e).position!=="fixed")out.offscreen.push(`${name(e)} [${Math.round(r.left)}..${Math.round(r.right)}]`);
  const s=getComputedStyle(e);
  if(e.children.length===0&&(e.innerText||"").trim()&&s.overflowX!=="visible"&&e.scrollWidth>e.clientWidth+2&&s.textOverflow!=="ellipsis")out.clipped.push(name(e));
  if(e.matches("button,a[href],input:not([type=hidden]),select,textarea,[role=button],summary")&&!e.closest("p,li>span")){if(r.height<32||r.width<32){const inline=s.display==="inline";if(!inline)out.smallTargets.push(`${name(e)} ${Math.round(r.width)}x${Math.round(r.height)}`);}}
 }
 // menu inferior fixo cobrindo conteúdo no fim da página
 const nav=[...document.querySelectorAll("nav,.emp-bottom-nav,.bottom-nav,.emp-nav")].find(n=>vis(n)&&getComputedStyle(n).position==="fixed"&&n.getBoundingClientRect().bottom>=H-2&&n.getBoundingClientRect().top>H/2);
 if(nav){scrollTo(0,doc.scrollHeight);const nt=nav.getBoundingClientRect().top;const cover=[...document.querySelectorAll("main button,main a[href],main input,main select,main textarea,.emp-view button,.emp-view input")].filter(e=>vis(e)&&!nav.contains(e)&&getComputedStyle(e).position!=="fixed").map(e=>[e,e.getBoundingClientRect()]).filter(([e,r])=>r.bottom>nt+1&&r.top<H).map(([e])=>name(e));out.navOverlap=cover;scrollTo(0,0);}
 // modais abertos
 out.modals=[...document.querySelectorAll("dialog[open],.modal,.modal-backdrop,[role=dialog]")].filter(vis).map(m=>{const r=m.getBoundingClientRect();return {m:name(m),fits:r.top>=-1&&r.bottom<=H+1&&r.left>=-1&&r.right<=W+1,h:Math.round(r.height),scroll:m.scrollHeight>m.clientHeight};});
 out.offscreen=[...new Set(out.offscreen)].slice(0,12);out.clipped=[...new Set(out.clipped)].slice(0,12);out.smallTargets=[...new Set(out.smallTargets)];
 return out;
}
async function login(page,email){
 await page.evaluate(async(email)=>{const {auth}=await import("/firebase.js");const {signInWithEmailAndPassword}=await import("https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js");await signInWithEmailAndPassword(auth,email,"senha123");},email);
}
async function newPage(v,url="/"){
 const page=await browser.newPage();
 await page.setViewport({width:v.width,height:v.height,deviceScaleFactor:v.width>=1024?1:2,isMobile:v.width<1024,hasTouch:v.width<1024});
 await page.setRequestInterception(true);
 page.on("request",r=>{const u=r.url();const m=u.match(/gstatic\.com\/firebasejs\/[\d.]+\/(.+\.js)$/);
  if(m){return r.respond({status:200,contentType:"text/javascript",headers:{"Access-Control-Allow-Origin":"*"},body:fs.readFileSync(path.join(FB,m[1]))});}
  if(u.startsWith(`http://localhost:${PORT}`)||u.startsWith("http://127.0.0.1")||u.startsWith("data:")||/^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u))return r.continue();
  return r.abort();});
 page.on("pageerror",e=>errors.push(e.message.slice(0,160)));
 await page.evaluateOnNewDocument(()=>{try{const g=Storage.prototype.getItem;Storage.prototype.getItem=function(k){if(String(k).startsWith("rhCittaGuidedTour:"))return "6";return g.call(this,k);};localStorage.setItem("rhCittaCookieNoticeOk","1");}catch(e){}});
 await page.goto(`http://localhost:${PORT}`+url,{waitUntil:"domcontentloaded"});
 return page;
}
const errors=[];const report=[];
async function snap(page,label,screen,v){
 await page.evaluate(()=>document.querySelectorAll(".tour-overlay,.tour-backdrop,.tour-pop,.tour-root").forEach(e=>e.remove()));
 await sleep(400);
 const r=await page.evaluate(check);report.push({tela:screen,vp:v.label,...r});
 if(shots.has(v.label)||shots.has("all")){await page.evaluate(()=>scrollTo(0,0));const hasTab=await page.evaluate(()=>!!document.querySelector(".emp-tabbar"));await page.screenshot({path:`${outDir}/${screen}-${v.label}.png`,fullPage:!hasTab});}
}
for(const w of widthsArg.split(",")){
 const v=vp(w);
 if(role==="login"){const p=await newPage(v);await sleep(2500);await snap(p,"login","login",v);await p.close();continue;}
 if(role==="cadastro"){const p=await newPage(v,"/cadastro/");await sleep(2500);await snap(p,"cadastro","cadastro",v);await p.close();continue;}
 if(role==="publico"){const p=await newPage(v,"/reservar.html");await sleep(2500);await snap(p,"reservar","reservar",v);await p.close();continue;}
 const page=await newPage(v);await sleep(800);
 if(role==="admin"){
  await login(page,"admin@teste.dev");
  await page.waitForSelector('.nav-item[data-view="dashboard"]',{timeout:20000});await sleep(2000);
  const views=await page.$$eval(".nav-item[data-view]",ns=>[...new Set(ns.map(n=>n.dataset.view))]);
  for(const view of views){
   await page.evaluate(vw=>{document.querySelectorAll(".tour-overlay,.tour-backdrop").forEach(e=>e.remove());document.querySelector(`.nav-item[data-view="${vw}"]`).click();},view);
   await sleep(2200);
   // fecha o menu lateral se ficou aberto no celular
   await page.evaluate(()=>{document.getElementById("sidebar")?.classList.remove("open");document.getElementById("mobileOverlay")?.classList.remove("show");});
   await snap(page,view,"admin-"+view,v);
  }
  // modal de edição de colaborador
  await page.evaluate(()=>document.querySelector('.nav-item[data-view="employees"]').click());await sleep(2200);
  if(await page.evaluate(()=>{const b=document.querySelector(".edit-employee-btn");if(b){b.click();return true;}return false;})){await sleep(1500);await snap(page,"modal","admin-modal-editar",v);
   // teclado: foca o último campo e confere se o botão Salvar fica alcançável dentro do modal
   const k=await page.evaluate(()=>{const m=document.querySelector(".employee-modal");const f=[...m.querySelectorAll("input,select,textarea")].pop();f?.focus();f?.scrollIntoView({block:"nearest"});const s=document.getElementById("saveEmployeeChanges");s.scrollIntoView({block:"nearest"});const r=s.getBoundingClientRect();return r.bottom<=innerHeight&&r.top>=0;});
   report.push({tela:"admin-modal-salvar-visivel",vp:v.label,overflowX:0,offscreen:k?[]:["botão Salvar fora da tela"],clipped:[],smallTargets:[],navOverlap:null,modals:[]});
   await page.evaluate(()=>document.querySelector("[data-close-employee-edit]")?.click());await sleep(500);}
  // menu lateral aberto
  const tog=await page.$(".menu-toggle,#menuToggle,[data-menu-toggle],.mobile-menu-btn");
  if(tog&&await tog.isVisible()){await tog.click();await sleep(600);await snap(page,"menu","admin-menu",v);}
 }else{
  await login(page,"colab@teste.dev");
  await page.waitForSelector("[data-emp-view]",{timeout:20000});await sleep(2000);
  await snap(page,"inicio","colab-inicio",v);
  const views=await page.$$eval("[data-emp-tab]",ns=>[...new Set(ns.map(n=>n.dataset.empTab))]);
  for(const view of views){
   const ok=await page.evaluate(async vw=>{const b=document.querySelector(`[data-emp-tab="${vw}"]`);if(!b)return false;if(b.closest(".emp-more-sheet")){document.querySelector("[data-emp-more]").click();await new Promise(r=>setTimeout(r,300));}b.click();return true;},view);
   if(!ok)continue;await sleep(1800);await page.evaluate(()=>scrollTo(0,0));
   await snap(page,view,"colab-"+view,v);
   // tela inteira rolada até o fim: o menu não pode cobrir o último botão
   if(shots.has(v.label)){const hasTab=await page.evaluate(()=>{scrollTo(0,document.documentElement.scrollHeight);return !!document.querySelector(".emp-tabbar");});await sleep(300);if(hasTab)await page.screenshot({path:`${outDir}/colab-${view}-fim-${v.label}.png`});await page.evaluate(()=>scrollTo(0,0));}
  }
  // folha "Mais"
  if(await page.evaluate(()=>{const b=document.querySelector("[data-emp-more]");if(b&&b.offsetParent!==null){b.click();return true;}return false;})){await sleep(800);await snap(page,"mais","colab-mais",v);
   const r=await page.evaluate(()=>{const s=document.querySelector(".emp-more-sheet");const r=s.getBoundingClientRect();const t=document.querySelector(".emp-tabbar").getBoundingClientRect();return {fits:r.top>=0&&r.bottom<=t.top+1,top:Math.round(r.top),bottom:Math.round(r.bottom),tab:Math.round(t.top)};});
   report.push({tela:"colab-mais-cabe",vp:v.label,overflowX:0,offscreen:r.fits?[]:["folha Mais passa da tela: "+JSON.stringify(r)],clipped:[],smallTargets:[],navOverlap:null,modals:[]});
   await page.evaluate(()=>document.querySelector("[data-emp-more]").click());await sleep(400);}
 }
 await page.close();
}
fs.writeFileSync(`${outDir}/relatorio-${role}.json`,JSON.stringify({report,errors:[...new Set(errors)]},null,1));
// resumo
const bad=report.filter(r=>r.overflowX>0||r.offscreen.length||(r.navOverlap&&r.navOverlap.length)||r.modals?.some(m=>!m.fits));
console.log(`${role}: ${report.length} verificações, ${bad.length} com problema`);
for(const r of bad)console.log(` ${r.tela} @${r.vp}: overflowX=${r.overflowX} fora=${r.offscreen.slice(0,3).join(" | ")} nav=${(r.navOverlap||[]).slice(0,3).join(",")} modal=${JSON.stringify(r.modals?.filter(m=>!m.fits))}`);
const st={};for(const r of report)for(const s of r.smallTargets){const k=r.tela+": "+s.replace(/ \d+x\d+$/,"");st[k]=(st[k]||0)+1;}
console.log("alvos <32px (tela: elemento → nº de larguras):");for(const [k,n] of Object.entries(st).slice(0,60))console.log("  ",k,"→",n);
if(errors.length)console.log("erros JS:",[...new Set(errors)].slice(0,5));
await browser.close();server.close();
