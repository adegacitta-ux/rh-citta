// Popula o emulador com dados fictícios de dezembro/2026.
const P="rh-citta", FS=`http://127.0.0.1:8080/v1/projects/${P}/databases/(default)/documents`;
const H={"Content-Type":"application/json",Authorization:"Bearer owner"};
function val(v){if(v===null)return{nullValue:null};if(typeof v==="boolean")return{booleanValue:v};if(typeof v==="number")return Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v};if(typeof v==="string")return{stringValue:v};if(Array.isArray(v))return{arrayValue:{values:v.map(val)}};return{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,val(x)]))}};}
async function put(path,data){const r=await fetch(`${FS}/${path}`,{method:"PATCH",headers:H,body:JSON.stringify({fields:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,val(v)]))})});if(!r.ok)throw new Error(path+" "+await r.text());}
await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${P}/databases/(default)/documents`,{method:"DELETE"});
await fetch(`http://127.0.0.1:9099/emulator/v1/projects/${P}/accounts`,{method:"DELETE"});
const su=await (await fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:"admin@teste.dev",password:"senha123",returnSecureToken:true})})).json();
await put(`admins/${su.localId}`,{active:true,email:"admin@teste.dev"});
const emps=[["e1","Ana Souza"],["e2","Bruno Lima"],["e3","Carla Dias"],["e4","Diego Rocha"],["e5","Elisa Prado"],["e6","Fábio Nunes"],["e7","Gabi Torres"]];
for(const [id,n] of emps) await put(`employees/${id}`,{fullName:n,email:id+"@teste.dev",status:"active"});
const M="2026-12";const d=n=>M+"-"+String(n).padStart(2,"0");
let rid=0;const res=(day,name,people,status="confirmed",source="site")=>put(`reservations/r${++rid}`,{date:d(day),name,people,status,source,time:"20:00"});
// reservas
const plan={4:[["Mariana",6],["Rafael",4]],5:[["Aniversário Júlia",22],["Paulo",8],["Renata",5],["Grupo Unimed",30]],11:[["Lucas",4],["Fernanda",10]],12:[["Confraria",18],["Tiago",6],["Bia",4],["Família Reis",12],["Carol",7]],17:[["Marcos",4]],18:[["Empresa XP",40],["Joana",6],["Pedro",8]],19:[["Festa fim de ano",45],["Helena",6],["Igor",4],["Lara",10]],20:[["Sofia",6],["Vitor",4],["Débora",8]],23:[["Natal amigos",16],["Clara",6]],26:[["Rita",8],["Otávio",5],["Grupo Vinho",14]],27:[["Leo",4]],30:[["Réveillon prévia",25],["Nina",6]],31:[["Ano novo",50]]};
for(const [day,list] of Object.entries(plan)) for(const [n,p] of list) await res(+day,n,p);
await res(19,"Sem número",null,"pending","rh_manual");
await res(26,"Pedido site",4,"pending","site");
await put(`reservation_day_settings/${d(19)}`,{date:d(19),walkIns:30});
await put(`reservation_day_settings/${d(20)}`,{date:d(20),walkIns:20});
// escalas
let sid=0;const sh=(day,uid,role,resp="confirmed")=>put(`shifts/s${++sid}`,{uid,date:d(day),start:"18:00",end:"00:00",role,status:"scheduled",responseStatus:resp,createdBy:su.localId});
for(const day of [4,5,11,12,18,19,20,26,27]){await sh(day,"e1","Garçom");await sh(day,"e2","Bar");}
await sh(5,"e3","Garçom");await sh(5,"e4","Cozinha","pending");
await sh(12,"e3","Garçom","declined");await sh(12,"e5","Cozinha");
await sh(19,"e3","Garçom");await sh(19,"e4","Cozinha");await sh(19,"e5","Fritadeira","pending");await sh(19,"e6","Garçom","pending");
await sh(20,"e3","Garçom");await sh(20,"e4","Cozinha");
await sh(26,"e5","Cozinha","pending");
// indisponibilidades
let aid=0;const off=(day,uid,reason)=>put(`availability/${uid}_${d(day)}`,{uid,date:d(day),reason,status:"reported"});
await off(19,"e7","Prova na faculdade");await off(26,"e3","Viagem");await off(26,"e6","");await off(31,"e1","Família");await off(23,"e2","Médico");
console.log("seed ok",su.localId);
