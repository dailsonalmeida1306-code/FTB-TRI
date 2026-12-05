const fs=require('node:fs');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const root=process.argv[2]||'site';
const read=f=>fs.readFileSync(root+'/'+f,'utf8');
const write=(f,s)=>fs.writeFileSync(root+'/'+f,s);
function replace(s,a,b){if(!s.includes(a))throw Error('Trecho ausente: '+a);return s.replace(a,b)}
let js=read('app.js');
js=replace(js,"const directAdmin=location.hash==='#admin'||new URLSearchParams(location.search).get('admin')==='1';","const directAdmin=document.body.dataset.portal==='admin';\nconst legacyAdmin=!qr&&(location.hash==='#admin'||new URLSearchParams(location.search).get('admin')==='1');");
js=replace(js,"function adminApi(action,args={}){if(!device?.secret)","function adminApi(action,args={}){if(!directAdmin||!device?.secret)");
js=replace(js,"if(admin?.approved){try{details=await adminApi('data');","if(directAdmin&&admin?.approved){try{details=await adminApi('data');");
js=replace(js,"async function approval(){if(!device?.secret)","async function approval(){if(!directAdmin)return;if(!device?.secret)");
js=replace(js,"await loadTicket();const w=await api('winners'","if(!directAdmin)await loadTicket();const w=await api('winners'");
js=replace(js,"render();if(directAdmin&&!qr)show('admin');run(async()=>{await restoreDevice();if(device?.secret)await approval();await refresh()})();","if(!directAdmin){device=null;admin=null;details=null;if(legacyAdmin)location.replace('/admin/');}render();if(directAdmin)show('admin');run(async()=>{if(directAdmin){await restoreDevice();if(device?.secret)await approval();}await refresh()})();");
js=replace(js,"window.addEventListener('hashchange',()=>{if(location.hash==='#admin'&&!qr){show('admin');if(device?.secret&&!busy&&!spinning)run(approval)()}});","window.addEventListener('hashchange',()=>{if(!directAdmin&&!qr&&location.hash==='#admin')location.replace('/admin/');});");
js=replace(js,"window.addEventListener('focus',()=>{if(device?.secret&&!busy&&!spinning)run(approval)()});","window.addEventListener('focus',()=>{if(directAdmin&&device?.secret&&!busy&&!spinning)run(approval)()});");
js=replace(js,"setInterval(()=>{if(device?.secret&&!admin?.approved","setInterval(()=>{if(directAdmin&&device?.secret&&!admin?.approved");
js=replace(js,"$('adminForm').onsubmit=run(async()=>{","$('adminForm').onsubmit=run(async()=>{if(!directAdmin)return;");
js=replace(js,"$('personalLoginForm').onsubmit=run(async()=>{","$('personalLoginForm').onsubmit=run(async()=>{if(!directAdmin)return;");
js=replace(js,"function isAdminViewFTB(){return !!admin?.approved","function isAdminViewFTB(){return directAdmin&&!!admin?.approved");
const router="function show(next,...args){if(spinning)return;if(directAdmin){next=next==='draw'&&admin?.approved?'draw':'admin';adminDrawModeFTB=next==='draw';}else{next=next==='draw'?'draw':'athlete';adminDrawModeFTB=false;}return showInternalFTB(next,...args)}";
js=replace(js,"function show(next,...args){adminDrawModeFTB=false;return showInternalFTB(next,...args)}",router);
js=replace(js,"adminDrawModeFTB=true;showInternalFTB('draw');run(refresh)()","show('draw');run(refresh)()");
js=replace(js,"location.origin}\${location.pathname}?qr=","location.origin}/?qr=");
// Public refresh and QR always use the public route. Keep device authorizations on the same origin.
js+=String.raw`
$('adminBack').onclick=()=>{if(!busy&&!spinning)location.assign('/')};
if(directAdmin){
 const nav=$('adminNavFTB');
 const go=(id)=>{if(!admin?.approved||busy||spinning)return;show('admin');if(id)requestAnimationFrame(()=>$(id)?.scrollIntoView({behavior:'smooth',block:'start'}));};
 $('adminHomeNavFTB').onclick=()=>go();
 $('adminEventNavFTB').onclick=()=>go('eventControlsFTB');
 $('adminPeopleNavFTB').onclick=()=>go('participantsFTB');
 $('adminDrawNavFTB').onclick=()=>{if(admin?.approved&&!busy&&!spinning){show('draw');run(refresh)()}};
 $('adminDrawShortcutFTB').onclick=$('adminDrawNavFTB').onclick;
 function syncAdminNav(){nav.hidden=!admin?.approved;const draw=page==='draw';$('adminHomeNavFTB').classList.toggle('active',!draw);$('adminDrawNavFTB').classList.toggle('active',draw);}
 new MutationObserver(syncAdminNav).observe(document.body,{attributes:true,attributeFilter:['data-page','data-adm','data-authorized']});syncAdminNav();
}
`;
write('app.js',js);
let athlete=read('athlete2027.js');
athlete=replace(athlete,"if(action==='profile'){if(admin?.approved&&document.body.dataset.authorized==='yes'){const menu=el('profileMenu27');el('adminProfile27').hidden=false;if(!menu.open)menu.showModal();return;}openMyCard();return;}","if(action==='profile'){openMyCard();return;}");
write('athlete2027.js',athlete);
let html=read('index.html');
html=replace(html,'<head>','<head><base href="/">');
html=replace(html,'<div class="ath-admin"><button data-tab="admin" class="text-link">Acesso da organização</button></div>','');
html=replace(html,'<div class="panel"><h2>Controle do evento</h2>','<div class="panel" id="eventControlsFTB"><h2>Controle do evento</h2>');
html=replace(html,'<div class="panel"><h2>Participantes</h2>','<div class="panel" id="participantsFTB"><h2>Participantes</h2>');
html=replace(html,'<button class="primary wide" data-tab="draw">ABRIR SORTEIO</button>','<button type="button" class="primary wide" id="adminDrawShortcutFTB">GERENCIAR SORTEIOS</button>');
html=replace(html,'id="adminBack">VOLTAR AO INÍCIO','id="adminBack">ABRIR ÁREA DO ATLETA');
html=replace(html,'<h1>ADMINISTRAÇÃO</h1>','<h1>PAINEL ADMINISTRATIVO</h1>');
const oldNav=html.match(/<nav\b[^>]*>[\s\S]*?<\/nav>/)?.[0];
assert.ok(oldNav,'Navegação original ausente');
const publicNav='<nav aria-label="Navegação do atleta" class="portal-public-nav"><button type="button" data-tab="athlete">INÍCIO</button><button type="button" data-tab="draw">SORTEIOS</button></nav>';
const adminNav='<nav id="adminNavFTB" aria-label="Navegação administrativa" hidden><button type="button" id="adminHomeNavFTB">VISÃO GERAL</button><button type="button" id="adminEventNavFTB">EVENTO</button><button type="button" id="adminPeopleNavFTB">PARTICIPANTES</button><button type="button" id="adminDrawNavFTB">SORTEIOS</button></nav>';
const publicHtml=replace(replace(replace(html,'<body data-page="athlete"','<body data-portal="athlete" data-page="athlete"'),oldNav,publicNav),'<section hidden id="admin">','<section hidden inert id="admin">');
let adminHtml=replace(replace(html,'<body data-page="athlete"','<body data-portal="admin" data-page="admin"'),oldNav,adminNav);
adminHtml=replace(adminHtml,'<section id="athlete"','<section hidden inert id="athlete"');
adminHtml=replace(adminHtml,'<title>FTB TRI — Eventos e Sorteios</title>','<title>FTB TRI — Painel Administrativo</title>');
adminHtml=replace(adminHtml,'ÁREA DO ATLETA</small>','PAINEL ADMINISTRATIVO</small>');
adminHtml=replace(adminHtml,'</header>','<div class="admin-portal-brand"><span>ORGANIZAÇÃO FTB</span><a href="/">Área do atleta ↗</a></div></header>');
adminHtml=replace(adminHtml,'href="/manifest.webmanifest"','href="/admin-manifest.webmanifest"');
adminHtml=replace(adminHtml,'name="apple-mobile-web-app-title" content="FTB TRI"','name="apple-mobile-web-app-title" content="FTB ADM"');
write('index.html',publicHtml);
fs.mkdirSync(root+'/admin',{recursive:true});
write('admin/index.html',adminHtml);
const manifest=JSON.parse(read('manifest.webmanifest'));
write('admin-manifest.webmanifest',JSON.stringify({...manifest,id:'/admin/',name:'FTB TRI — Administração',short_name:'FTB ADM',start_url:'/admin/',scope:'/admin/'},null,2));
write('style.css',read('style.css')+String.raw`
/* Separate public and administrative portals. Shared origin preserves existing browser authorizations. */
body[data-portal=athlete] #admin,
body[data-portal=athlete] #adminProfile27,
body[data-portal=athlete] .ath-admin,
body[data-portal=athlete] #drawAdmin,
body[data-portal=athlete] #privateHistoryFTB,
body[data-portal=athlete] #archivedPanel,
body[data-portal=athlete] #deletedDrawsFTB,
body[data-portal=admin] #athlete,
body[data-portal=admin] .header-actions27,
body[data-portal=admin] .header-social{display:none!important}
body[data-portal=admin]{background:#101115;min-height:100vh}
body[data-portal=admin] main{max-width:1040px;margin:auto;padding:16px clamp(12px,3vw,30px) 32px}
body[data-portal=admin] header{background:#191b21;border:1px solid #393b44;border-radius:14px;padding:18px;display:flex;justify-content:space-between;gap:12px;align-items:center}
body[data-portal=admin] .brand27 .logo{font-size:clamp(30px,7vw,48px);letter-spacing:-1px}
.admin-portal-brand{text-align:right;display:flex;flex-direction:column;gap:6px}
.admin-portal-brand span{font-size:10px;letter-spacing:1px;color:#ff6476;font-weight:800}
.admin-portal-brand a{font-size:12px;color:#d7dce5;text-decoration:underline;text-underline-offset:3px}
body[data-portal=admin] #adminNavFTB{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:12px 0 20px}
body[data-portal=admin] #adminNavFTB[hidden]{display:none!important}
#adminNavFTB button{min-height:48px;padding:6px 3px;background:#23252c;border:1px solid #41434d;border-radius:9px;font-size:clamp(9px,2.6vw,13px);white-space:normal}
#adminNavFTB button.active{background:#851e30;border-color:#f25266;color:white}
body[data-portal=admin] #admin h1{font-size:clamp(26px,5vw,42px);letter-spacing:-1px}
body[data-portal=admin] .panel{background:#1a1c23;border-color:#373a44}
body[data-portal=admin] .stats{margin:18px 0}
#eventControlsFTB,#participantsFTB{scroll-margin-top:12px}
body[data-portal=athlete][data-page=draw] .portal-public-nav{display:grid;grid-template-columns:1fr 1fr}
body[data-portal=athlete][data-page=athlete] .portal-public-nav{display:none}
`);
// Validate routes with simulated state, no requests or changes to real users.
for(const [directAdmin,approved,input,want,draw] of [[false,true,'admin','athlete',false],[false,true,'draw','draw',false],[true,false,'draw','admin',false],[true,true,'athlete','admin',false],[true,true,'draw','draw',true]]){
 const ctx={directAdmin,admin:{approved},spinning:false,adminDrawModeFTB:false,showInternalFTB:x=>x};
 vm.createContext(ctx);vm.runInContext(router,ctx);assert.equal(ctx.show(input),want);assert.equal(ctx.adminDrawModeFTB,draw);
}
assert.ok(publicHtml.includes('data-portal="athlete"')&&publicHtml.includes('hidden inert id="admin"'));
assert.ok(!publicHtml.includes('data-tab="admin"'));
assert.ok(adminHtml.includes('data-portal="admin"')&&adminHtml.includes('hidden inert id="athlete"'));
assert.ok(adminHtml.includes('id="adminNavFTB"')&&adminHtml.includes('<base href="/">'));
assert.ok(js.includes("if(directAdmin&&admin?.approved){try{details=await adminApi('data');"));
assert.ok(js.includes("if(!directAdmin)return;if(!device?.secret)"));
console.log('Rotas públicas e administrativas separadas; testes de navegação aprovados.');
