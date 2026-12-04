const fs=require('node:fs');
const root=process.argv[2]||'site';
function edit(file,changes){let s=fs.readFileSync(root+'/'+file,'utf8');for(const [a,b] of changes){if(!s.includes(a))throw Error('Trecho ausente: '+a);s=s.replace(a,b)}fs.writeFileSync(root+'/'+file,s)}
edit('app.js',[
["const directAdmin=location.hash==='#admin';","const directAdmin=location.hash==='#admin'||new URLSearchParams(location.search).get('admin')==='1';"],
["if(!r.ok)throw Error(d.error||'Não foi possível concluir.');","if(!r.ok){const err=Error(d.error||'Não foi possível concluir.');err.status=r.status;throw err;}"],
["catch(e){admin=null;details=null;throw e}}render()}","catch(e){details=null;if(e.status===401||e.status===403)admin=null;throw e}}render()}"],
["async function approval(){if(!device?.secret)return;try{admin=await adminApi('status');if(admin.request){device.request=admin.request;write('ftb-admin-device-v1',device)}if(admin.approved){await refresh();notice('Aparelho autorizado.');}else{details=null;notice('Aguardando liberação pela organização.')}}catch(e){admin=null;details=null;notice(e.message)}}","async function approval(){if(!device?.secret){if(page==='admin')notice('Este navegador ainda não tem uma autorização salva.');return;}try{const checked=await adminApi('status');admin=checked;if(admin.request){device.request=admin.request;try{write('ftb-admin-device-v1',device)}catch{notice('A autorização foi reconhecida, mas este navegador não permite salvá-la.');}}if(!admin.approved){details=null;notice('Aguardando liberação pela organização.');return;}render();try{await refresh();notice('Aparelho autorizado.');}catch(e){details=null;notice(admin?.approved?'Acesso reconhecido. Não foi possível carregar os dados do evento: '+e.message:e.message);}}catch(e){if(e.status===401||e.status===403){admin=null;details=null;}notice('Verificação do aparelho: '+e.message);}finally{render()}}"],
["if(!qr&&['athlete','admin','draw'].includes(previous))","if(!directAdmin&&!qr&&['athlete','admin','draw'].includes(previous))"],
["$('adminBack').onclick=()=>show('athlete');","$('adminBack').onclick=()=>{const url=new URL(location.href);url.searchParams.delete('admin');if(url.hash==='#admin')url.hash='';history.replaceState(null,'',url.pathname+url.search+url.hash);show('athlete')};"]
]);
edit('index.html',[
['<h1>ADMINISTRAÇÃO</h1>','<h1>ADMINISTRAÇÃO</h1><p class="sub" id="deviceStatusFTB" aria-live="polite"></p><button type="button" class="wide" id="retryAccessFTB">VERIFICAR MEU ACESSO</button>']
]);
fs.appendFileSync(root+'/app.js',String.raw
`
(()=>{
 const state=$('deviceStatusFTB'),retry=$('retryAccessFTB');
 function status(){state.textContent=admin?.approved?'Aparelho reconhecido · acesso autorizado':device?.request?'Referência deste navegador: '+device.request:'Não há autorização salva neste navegador.';retry.disabled=busy||spinning;retry.hidden=!!admin?.approved&&!!details}
 retry.onclick=run(async()=>{if(!device?.secret){notice('Informe seu nome e e-mail para solicitar acesso neste navegador.');$('adminName').focus();return;}await approval()});
 new MutationObserver(status).observe($('adminArea'),{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(status).observe($('pending'),{attributes:true,attributeFilter:['hidden']});
 status();
})();
`);
