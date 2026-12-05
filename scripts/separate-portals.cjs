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
html=html.replace(/<div class="ath-admin"[^>]*>\s*<button\b[^>]*data-tab="admin"[^>]*>[\s\S]*?<\/button>\s*<\/div>/g,'');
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

// Painel FTB responsivo, usando os dados reais do evento.
{
 const read=f=>fs.readFileSync(root+'/'+f,'utf8');const write=(f,s)=>fs.writeFileSync(root+'/'+f,s);
 let js=read('app.js'),html=read('admin/index.html');
 function apply(src,edits){for(const [a,b] of edits){if(!src.includes(a))throw Error('Painel FTB: trecho ausente '+a);src=src.replace(a,b)}return src;}
 js=apply(js,[["async function api(action,args={}){","async function api(action,args={}){if(action.startsWith('admin_')&&!directAdmin)throw Error('Utilize o portal administrativo.');"]]);
 html=apply(html,[["<section hidden id=\"admin\"><div class=\"tag\">ÁREA DA ORGANIZAÇÃO</div><h1>PAINEL ADMINISTRATIVO</h1>","<section hidden id=\"admin\"><div class=\"tag\">FTB TRI · ACESSO RESTRITO</div><h1>PAINEL ADMINISTRATIVO</h1><p class=\"sub portal-intro-ftb\">Gestão de eventos, atletas e premiações.</p>"],["<div id=\"adminArea\" hidden><div class=\"panel\">","<div id=\"adminArea\" hidden><div class=\"panel admin-identity-ftb\">"],["<div class=\"stats\"><div><b id=\"registered\">","<div class=\"admin-hero-ftb\"><span>ORGANIZAÇÃO FTB TRI</span><h2>Visão geral do evento</h2><p class=\"event\"></p></div><div class=\"stats admin-stats-ftb\"><div><b id=\"registered\">"],["<small>Sorteados</small></div></div>","<small>Sorteados</small></div><div><b id=\"prizeCountFTB\">—</b><small>Premiações</small></div></div>"],["<div class=\"panel\" id=\"eventControlsFTB\"><h2>Controle do evento</h2>","<div class=\"admin-shortcuts-ftb\" aria-label=\"Gestão do evento\"><button type=\"button\" data-ftb-admin-target=\"participantsFTB\"><b>01</b><span>Participantes</span></button><button type=\"button\" data-ftb-admin-target=\"eventControlsFTB\"><b>02</b><span>Presenças e inscrições</span></button><button type=\"button\" data-ftb-admin-target=\"prizeModuleFTB\"><b>03</b><span>Premiações</span></button><button type=\"button\" data-tab=\"draw\"><b>04</b><span>Sorteios e histórico</span></button></div><div class=\"panel admin-module-ftb\" id=\"eventControlsFTB\"><h2>Controle do evento</h2>"],["<div class=\"panel\"><h2>Configurar premiações</h2>","<div class=\"panel admin-module-ftb\" id=\"prizeModuleFTB\"><h2>Configurar premiações</h2>"],["<div class=\"panel\" id=\"participantsFTB\"><h2>Participantes</h2><div id=\"people\"></div></div>","<div class=\"panel admin-module-ftb\" id=\"participantsFTB\"><h2>Participantes</h2><label>Pesquisar participante<input id=\"peopleSearchFTB\" type=\"search\" placeholder=\"Nome ou número da sorte\"></label><button type=\"button\" class=\"wide\" id=\"exportPeopleFTB\">EXPORTAR LISTA CSV</button><p class=\"sub\" id=\"peopleCountFTB\"></p><div id=\"people\"></div></div>"],["<section hidden id=\"draw\">","<section hidden id=\"draw\"><button class=\"wide admin-only-ftb\" type=\"button\" data-tab=\"admin\">← VOLTAR AO PAINEL ADM</button>"]]);
 write('admin/index.html',html);
 write('app.js',js+"\n(function adminDashboardFTB(){\n if(!directAdmin)return;\n const search=$('peopleSearchFTB'),count=$('peopleCountFTB'),exportBtn=$('exportPeopleFTB');\n const allowed=()=>!!admin?.approved&&!!details;\n function update(){\n  const ready=allowed(),people=ready?(details.people||[]):[],prizes=ready?(details.prizes||[]):[];\n  $('prizeCountFTB').textContent=ready?String(prizes.filter(p=>!p.deleted_at).length):'—';\n  const q=search.value.trim().toLocaleLowerCase('pt-BR');\n  const rows=people.filter(p=>!q||String(p.name||'').toLocaleLowerCase('pt-BR').includes(q)||fmt(p.raffle_ticket||'').includes(q));\n  count.textContent=ready?rows.length+' de '+people.length+' participantes':'Dados indisponíveis';\n  exportBtn.disabled=!ready||!people.length;\n  if(!ready){$('people').replaceChildren();return;}\n  fill($('people'),rows.map(p=>[p.name,fmt(p.raffle_ticket)+(p.ticket?' · Presente':'')]),'Nenhum participante encontrado.');\n }\n const originalRender=render;\n render=function(){originalRender();update();};\n search.addEventListener('input',update);\n document.querySelectorAll('[data-ftb-admin-target]').forEach(b=>b.onclick=()=>{if(allowed())$(b.dataset.ftbAdminTarget).scrollIntoView({behavior:'smooth',block:'start'})});\n exportBtn.onclick=()=>{\n  if(!allowed())return;\n  const cell=x=>{let s=String(x??'');if(/^[\\s]*[=+\\-@]/.test(s)||/^[\\t\\r\\n]/.test(s))s=\"'\"+s;return '\"'+s.replace(/\"/g,'\"\"')+'\"'};\n  const csv=[['Nome','Número da sorte','Presença'],...(details.people||[]).map(p=>[p.name,fmt(p.raffle_ticket),p.ticket?'Confirmada':'Não confirmada'])].map(r=>r.map(cell).join(';')).join('\\r\\n');\n  const url=URL.createObjectURL(new Blob(['\\ufeff',csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');\n  a.href=url;a.download='FTB-participantes.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);\n };\n update();\n})();\n");
 fs.appendFileSync(root+'/style.css',"\n.admin-only-ftb{display:none!important}\nbody[data-portal=admin][data-adm=yes] .admin-only-ftb{display:block!important}\nbody[data-portal=admin]{background:#09090b;color:#f5f5f5;min-height:100vh}\nbody[data-portal=admin] main{width:100%;max-width:1120px;padding:18px clamp(12px,3vw,32px) 40px;margin:auto;box-sizing:border-box}\nbody[data-portal=admin] header{border-bottom:1px solid #e51f37;background:#111113}\nbody[data-portal=admin] #admin>h1{font-size:clamp(27px,5vw,44px);letter-spacing:-.04em;margin:8px 0}\nbody[data-portal=admin] #admin .panel{background:#151517;border:1px solid #ffffff16;border-radius:14px;padding:18px}\nbody[data-portal=admin] .admin-identity-ftb{border-left:3px solid #ec2038!important}\n.admin-hero-ftb{background:linear-gradient(100deg,#3d0c15 0%,#111113c9 80%),url(\"fotos/ftb-nova-02.webp\") center 42%/cover;border:1px solid #e2223e66;border-radius:14px;padding:22px;margin:14px 0;color:white}\n.admin-hero-ftb span{color:#ff6577;font-size:11px;font-weight:900;letter-spacing:.12em}\n.admin-hero-ftb h2{margin:8px 0;font-size:clamp(22px,4vw,32px);text-transform:uppercase}\n.admin-hero-ftb p{margin:0;color:#f0c6cb}\nbody[data-portal=admin] .admin-stats-ftb{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:16px 0}\nbody[data-portal=admin] .admin-stats-ftb>div{min-width:0;background:#19191c;border:1px solid #ffffff1c;border-top:3px solid #e2223e;border-radius:12px;padding:14px;text-align:left}\n.admin-stats-ftb b{display:block;font-size:clamp(24px,5vw,36px);color:#fff}\n.admin-stats-ftb small{font-size:12px;color:#c9c9cf}\n.admin-shortcuts-ftb{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:14px 0 18px}\n.admin-shortcuts-ftb button{display:flex;align-items:center;gap:10px;justify-content:flex-start;min-height:64px;text-align:left;border:1px solid #ffffff21;background:#19191c;color:#fff;border-radius:12px;padding:12px;cursor:pointer}\n.admin-shortcuts-ftb button b{font-size:15px;color:#ff465e}\n.admin-shortcuts-ftb button span{font-size:13px;font-weight:750}\n.admin-shortcuts-ftb button:hover{border-color:#ff465e;background:#2e131a}\n.admin-module-ftb{scroll-margin-top:18px}\n#participantsFTB #people{max-height:420px;overflow:auto}\n#peopleSearchFTB{width:100%;box-sizing:border-box}\nbody[data-portal=admin] [data-tab=draw].active{background:#e2223e}\n@media(min-width:760px){body[data-portal=admin] .admin-stats-ftb, .admin-shortcuts-ftb{grid-template-columns:repeat(4,minmax(0,1fr))}body[data-portal=admin] #adminArea{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start}body[data-portal=admin] #adminArea[hidden]{display:none!important}.admin-identity-ftb,.admin-hero-ftb,.admin-stats-ftb,.admin-shortcuts-ftb,#participantsFTB, #adminArea>button{grid-column:1/-1}.admin-hero-ftb,.admin-stats-ftb,.admin-shortcuts-ftb{margin:0}}\n@media(max-width:380px){.admin-shortcuts-ftb button{padding:9px;gap:6px}.admin-shortcuts-ftb button span{font-size:12px}}\n");
}
