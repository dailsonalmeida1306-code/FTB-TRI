const fs=require('node:fs');
const root=process.argv[2]||'site';
let js=fs.readFileSync(root+'/app.js','utf8');
const key="ftb-admin-device-v1";
const helper=String.raw`
const deviceStorageKey='ftb-admin-device-v1';
let storageReady=false, storageWarning=false, storageQueue=Promise.resolve();
function deviceDatabase(){
 return new Promise((resolve,reject)=>{
  if(!window.indexedDB){reject(Error('Armazenamento indisponível'));return;}
  const req=indexedDB.open('ftb-local-session',1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('session'))req.result.createObjectStore('session')};
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  req.onblocked=()=>reject(Error('Armazenamento ocupado'));
 });
}
function validSavedDevice(v){return !!v&&typeof v==='object'&&/^[a-f0-9]{64}$/.test(v.secret||'')&&typeof v.request==='string'}
async function backupDevice(v){
 let db=await deviceDatabase();
 try{await new Promise((resolve,reject)=>{
  const tx=db.transaction('session','readwrite');
  if(v===null)tx.objectStore('session').delete(deviceStorageKey);else tx.objectStore('session').put(v,deviceStorageKey);
  tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
 })}finally{db.close()}
}
async function loadBackup(){
 const db=await deviceDatabase();
 try{return await new Promise((resolve,reject)=>{
  const req=db.transaction('session','readonly').objectStore('session').get(deviceStorageKey);
  req.onsuccess=()=>resolve(req.result||null);req.onerror=()=>reject(req.error);
 })}finally{db.close()}
}
function saveDevice(value){
 let primary=false;try{if(value===null)localStorage.removeItem(deviceStorageKey);else localStorage.setItem(deviceStorageKey,JSON.stringify(value));primary=true}catch{}
 const copy=value===null?null:{...value};
 storageQueue=storageQueue.catch(()=>{}).then(()=>backupDevice(copy)).then(()=>{storageWarning=false},()=>{storageWarning=!primary});
 return storageQueue;
}
async function restoreDevice(){
 try{
  if(!validSavedDevice(device)){const saved=await loadBackup();if(validSavedDevice(saved)){device=saved;try{localStorage.setItem(deviceStorageKey,JSON.stringify(saved))}catch{}}}
  if(validSavedDevice(device))await saveDevice(device);
 }catch{}finally{storageReady=true}
}
`;
const marker="const qr=new URLSearchParams(location.search).get('qr');";
if(!js.includes(marker))throw Error('Inicialização não localizada');
js=js.replace(marker,helper+'\n'+marker);
const old="run(async()=>{if(device?.secret)await approval();await refresh()})();";
const init="run(async()=>{await restoreDevice();if(device?.secret)await approval();await refresh()})();";
if(!js.includes(old))throw Error('Rotina inicial não localizada');
js=js.replace(old,init);
const before="write('ftb-admin-device-v1',device)";
if(!js.includes(before))throw Error('Persistência original não localizada');
js=js.replaceAll(before,'await saveDevice(device)').replaceAll("write('ftb-admin-device-v1',null)",'await saveDevice(null)');
const submit="if(device?.secret){await approval();return;}";
if(!js.includes(submit))throw Error('Formulário não localizado');
js=js.replace(submit,"if(!storageReady){notice('Aguarde a recuperação do acesso salvo.');return;}if(device?.secret){await approval();return;}");
js=js.replace("notice('Solicitação removida deste navegador.')","notice('Solicitação removida deste navegador.')");
js=js.replace("notice('Aparelho autorizado.');","notice(storageWarning?'Aparelho autorizado, mas o navegador não consegue manter a sessão.':'Aparelho autorizado.');");
fs.writeFileSync(root+'/app.js',js);
let html=fs.readFileSync(root+'/index.html','utf8');
const note='Seu acesso fica salvo neste navegador. Não é necessário sair da conta.';
if(!html.includes(note))throw Error('Nota não localizada');
html=html.replace(note,'Seu acesso fica salvo neste navegador. Use VOLTAR AO INÍCIO para sair do painel, sem revogar a autorização. No iPhone, abra sempre pelo mesmo navegador ou pelo mesmo aplicativo instalado.');
fs.writeFileSync(root+'/index.html',html);
