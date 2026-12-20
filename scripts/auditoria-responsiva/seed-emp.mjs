// Colaborador de teste + dados extras (metas, compras, checklist, feedback)
const P="rh-citta", FS=`http://127.0.0.1:8080/v1/projects/${P}/databases/(default)/documents`;
const H={"Content-Type":"application/json",Authorization:"Bearer owner"};
function val(v){if(v===null)return{nullValue:null};if(typeof v==="boolean")return{booleanValue:v};if(typeof v==="number")return Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v};if(typeof v==="string")return{stringValue:v};if(Array.isArray(v))return{arrayValue:{values:v.map(val)}};return{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,val(x)]))}};}
async function put(path,data){const r=await fetch(`${FS}/${path}`,{method:"PATCH",headers:H,body:JSON.stringify({fields:Object.fromEntries(Object.entries(data).map(([k,v])=>[k,val(v)]))})});if(!r.ok)throw new Error(path+" "+await r.text());}
const su=await (await fetch(`http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=fake`,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({email:"colab@teste.dev",password:"senha123",returnSecureToken:true})})).json();
const uid=su.localId;
await put(`employees/${uid}`,{fullName:"Maria Aparecida dos Santos Albuquerque Cavalcanti",name:"Maria Aparecida",email:"colab@teste.dev",status:"active",role:"Garçonete",type:"freelancer",dailyRate:150});
await put(`privacy_consents/${uid}_2026-12-13`,{uid,version:"2026-12-13"});
const d=n=>"2026-12-"+String(n).padStart(2,"0");
for(const day of [19,20,21,26,27]) await put(`shifts/se${day}`,{uid,date:d(day),start:"18:00",end:"00:00",role:"Garçonete com nome de função bem comprido",status:"scheduled",responseStatus:day===26?"pending":"confirmed"});
console.log("emp ok",uid);
