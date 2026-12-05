const fs=require('node:fs');
const root=process.argv[2]||'site';
function edit(file,a,b){let s=fs.readFileSync(root+'/'+file,'utf8');if(!s.includes(a))throw Error('Trecho ausente: '+a);fs.writeFileSync(root+'/'+file,s.replace(a,b))}
edit('index.html','<div class="panel" id="adminLogin">',"<div class=\"panel\" id=\"personalLoginPanel\" hidden><h2>Entrar com minha senha</h2><p class=\"sub\">Use seu e-mail e senha para acessar pelo celular, tablet ou computador. Se ainda não criou uma senha, configure-a em um aparelho já autorizado.</p><form id=\"personalLoginForm\"><label>E-mail<input id=\"personalEmail\" type=\"email\" autocomplete=\"username\" required maxlength=\"254\"></label><label>Senha<input id=\"personalPassword\" type=\"password\" autocomplete=\"current-password\" required></label><button class=\"primary wide\" id=\"personalLoginButton\">ENTRAR</button></form></div><div class=\"panel\" id=\"adminLogin\">");
edit('index.html','<p id="adminIdentity"></p>',"<p id=\"adminIdentity\"></p><details id=\"personalSetupPanel\" hidden><summary>CONFIGURAR MINHA SENHA</summary><p class=\"sub\">Escolha uma senha exclusiva com pelo menos 12 caracteres. Configure uma vez e use-a para entrar em outro aparelho ou navegador.</p><form id=\"personalSetupForm\"><label>E-mail<input id=\"personalSetupEmail\" type=\"email\" autocomplete=\"username\" readonly></label><label>Nova senha<input id=\"personalNew\" type=\"password\" autocomplete=\"new-password\" minlength=\"12\" required></label><label>Repita a senha<input id=\"personalConfirm\" type=\"password\" autocomplete=\"new-password\" minlength=\"12\" required></label><button class=\"primary wide\" id=\"personalSetupButton\">CADASTRAR MINHA SENHA</button></form></details>");
edit('app.js',"$('adminLogin').hidden=active||!!device?.request;","$('personalLoginPanel').hidden=active;$('personalSetupPanel').hidden=!active;$('personalLoginButton').disabled=busy;$('personalSetupButton').disabled=busy;if(active)$('personalSetupEmail').value=admin.email;$('adminLogin').hidden=active||!!device?.request;");
fs.appendFileSync(root+'/app.js',"\n$('personalSetupForm').onsubmit=run(async()=>{\n const chosen=$('personalNew').value;\n try{\n if(chosen!==$('personalConfirm').value)throw Error('As senhas não coincidem.');\n if(chosen.length<12||new TextEncoder().encode(chosen).length>72)throw Error('Escolha uma senha entre 12 caracteres e 72 bytes.');\n await adminApi('password_setup',{password:chosen});\n $('personalSetupPanel').open=false;\n notice('Senha cadastrada. Você pode entrar em outro navegador com seu e-mail e senha.');\n }finally{$('personalNew').value='';$('personalConfirm').value='';}\n});\n$('personalLoginForm').onsubmit=run(async()=>{\n const email=$('personalEmail').value.trim().toLowerCase();\n try{\n const authEndpoint=new URL('/auth/v1/token?grant_type=password',API);\n const response=await fetch(authEndpoint,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify({email,password:$('personalPassword').value})});\n const result=await response.json();\n if(!response.ok||!result.access_token)throw Error(response.status===429?'Muitas tentativas. Tente mais tarde.':'Confira o e-mail e a senha.');\n const secret=Array.from(crypto.getRandomValues(new Uint8Array(32)),v=>v.toString(16).padStart(2,'0')).join('');\n const authorization=await api('admin_password_login',{access_token:result.access_token,secret});\n device={secret,request:authorization.request};\n await saveDevice(device);\n await approval();\n }finally{$('personalPassword').value='';}\n});\n");


edit('index.html','id="personalSetupButton">CADASTRAR MINHA SENHA</button></form></details>','id="personalSetupButton">CADASTRAR MINHA SENHA</button></form></details><details id="devicesPanelFTB"><summary>MEUS DISPOSITIVOS</summary><p class="sub">Consulte suas autorizações e encerre o acesso de outros aparelhos.</p><button type="button" class="wide" id="loadDevicesFTB">ATUALIZAR LISTA</button><div id="deviceListFTB" aria-live="polite"></div></details>');
fs.appendFileSync(root+'/app.js',String.raw`
(function manageDevicesFTB(){
 const panel=$('devicesPanelFTB'),list=$('deviceListFTB'),load=$('loadDevicesFTB');
 if(!panel||!list||!load)return;
 async function loadDevices(){
  if(!directAdmin||!admin?.approved)return;
  const data=await adminApi('devices');list.replaceChildren();
  for(const d of (data.devices||[])){
   const row=document.createElement('div');row.className='device-row-ftb';
   const info=document.createElement('div'),name=document.createElement('b'),status=document.createElement('small');
   const current=d.id===data.current,valid=!d.revoked_at&&Date.parse(d.expires_at)>Date.now();
   name.textContent=(current?'Este aparelho':d.name||'Outro aparelho');
   status.textContent=(d.revoked_at?'Revogado':!valid?'Expirado':d.approved_at?'Autorizado':'Pendente')+' · '+new Date(d.created_at).toLocaleDateString('pt-BR');
   info.append(name,status);row.append(info);
   if(!current&&valid){
    const b=document.createElement('button');b.type='button';b.textContent='Revogar';
    b.onclick=run(async()=>{if(!confirm('Encerrar o acesso deste aparelho?'))return;await adminApi('revoke_device',{device_id:d.id});await loadDevices();});row.append(b);
   }
   list.append(row);
  }
 }
 load.onclick=run(loadDevices);
 panel.addEventListener('toggle',()=>{if(panel.open&&directAdmin&&admin?.approved&&!busy)run(loadDevices)();});
})();
`);
fs.appendFileSync(root+'/style.css',String.raw`
#devicesPanelFTB{margin-top:16px}
#devicesPanelFTB summary,#personalSetupPanel summary{cursor:pointer;padding:12px 0;min-height:44px;box-sizing:border-box}
.device-row-ftb{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-bottom:1px solid #ffffff25}
.device-row-ftb div{min-width:0;overflow-wrap:anywhere}
.device-row-ftb small{display:block;opacity:.8;margin-top:4px}
.device-row-ftb button{min-height:44px;flex-shrink:0}
#personalLoginForm input,#personalSetupForm input{font-size:16px;min-height:46px;box-sizing:border-box}
`);
