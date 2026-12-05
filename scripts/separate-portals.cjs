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


// Mobile-first: indicadores em primeiro lugar; conta e segurança no fim.
{
 let html=read('admin/index.html');
 html=replace(html,'<div class="panel admin-identity-ftb">','<div class="panel admin-identity-ftb" id="adminAccountFTB">');
 html=replace(html,'<span>ORGANIZAÇÃO FTB TRI</span><h2>Visão geral do evento</h2>','<div class="overview-top-ftb"><span>ORGANIZAÇÃO FTB TRI</span><button type="button" id="adminAccountShortcutFTB" aria-label="Ir para minha conta">Minha conta</button></div><h2>Visão geral do evento</h2>');
 const icons={
  adminHomeNavFTB:['VISÃO GERAL','Início','<path d="M3 10 12 3l9 7v10h-6v-7H9v7H3z"/>'],
  adminEventNavFTB:['EVENTO','Evento','<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>'],
  adminPeopleNavFTB:['PARTICIPANTES','Atletas','<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4"/><circle cx="9" cy="7" r="4"/><path d="M16 3a4 4 0 0 1 0 8"/>'],
  adminDrawNavFTB:['SORTEIOS','Sorteios','<path d="M8 21h8m-4-4v4M7 4h10v5a5 5 0 0 1-10 0zm0 1H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4"/>']
 };
 for(const [id,[old,label,icon]] of Object.entries(icons)){
  html=replace(html,'id="'+id+'">'+old+'</button>','id="'+id+'"><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icon+'</svg><span>'+label+'</span></button>');
 }
 write('admin/index.html',html);
 fs.appendFileSync(root+'/app.js',String.raw`
(function mobileAdminOverviewFTB(){
 if(!directAdmin)return;
 const area=$('adminArea'),account=$('adminAccountFTB');
 const hero=area.querySelector('.admin-hero-ftb'),stats=area.querySelector('.admin-stats-ftb'),shortcuts=area.querySelector('.admin-shortcuts-ftb');
 // Move existing nodes, preserving all handlers and authorization state.
 area.prepend(hero,stats,shortcuts);
 area.append(account);
 $('adminAccountShortcutFTB').onclick=()=>account.scrollIntoView({behavior:'smooth',block:'start'});
 const nav=$('adminNavFTB');
 const ids=['adminHomeNavFTB','adminEventNavFTB','adminPeopleNavFTB','adminDrawNavFTB'];
 function selected(id){
  for(const key of ids){const button=$(key);button.classList.toggle('active',key===id);if(key===id)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');}
 }
 ids.forEach(id=>$(id).addEventListener('click',()=>{
  if(!admin?.approved||spinning)return;
  requestAnimationFrame(()=>{selected(id);if(id==='adminHomeNavFTB')window.scrollTo({top:0,behavior:'smooth'});});
 }));
 new MutationObserver(()=>{if(page==='draw')selected('adminDrawNavFTB');else if(page==='admin')selected('adminHomeNavFTB');}).observe(document.body,{attributes:true,attributeFilter:['data-page']});
 selected('adminHomeNavFTB');
})();
`);
 fs.appendFileSync(root+'/style.css',String.raw`
/* FTB ADM — visão geral e navegação mobile */
body[data-portal=admin][data-authorized=yes] #admin>.tag,
body[data-portal=admin][data-authorized=yes] #admin>h1,
body[data-portal=admin][data-authorized=yes] #admin>.portal-intro-ftb,
body[data-portal=admin][data-authorized=yes] #deviceStatusFTB{display:none!important}
body[data-portal=admin] .overview-top-ftb{display:flex;justify-content:space-between;align-items:center;gap:10px}
body[data-portal=admin] #adminAccountShortcutFTB{border:1px solid #ffffff40;background:#171116bb;color:#fff;border-radius:9px;min-height:40px;padding:8px 10px;font-size:11px;font-weight:650;white-space:nowrap}
body[data-portal=admin] #adminAccountFTB{scroll-margin-top:16px}
body[data-portal=admin] #adminNavFTB button{display:flex;align-items:center;justify-content:center;gap:7px}
body[data-portal=admin] #adminNavFTB svg{flex:none}
body[data-portal=admin] .admin-hero-ftb h2{letter-spacing:-.035em;line-height:1.12}
body[data-portal=admin] .admin-hero-ftb p{font-size:14px}
@media(max-width:759px){
 body[data-portal=admin] main{padding:10px 12px calc(94px + env(safe-area-inset-bottom,0px))}
 body[data-portal=admin] header{padding:10px 12px;min-height:54px;margin-bottom:10px;border-radius:11px}
 body[data-portal=admin] .brand27 .logo{font-size:clamp(24px,6vw,32px)}
 body[data-portal=admin] .admin-portal-brand span{font-size:9px}
 body[data-portal=admin] .admin-portal-brand a{font-size:11px}
 body[data-portal=admin] .admin-hero-ftb{margin:0 0 10px;padding:13px 14px;min-height:0;border-radius:12px}
 body[data-portal=admin] .admin-hero-ftb h2{font-size:clamp(19px,5.3vw,25px);margin:7px 0 5px}
 body[data-portal=admin] .admin-hero-ftb span{font-size:9px;letter-spacing:.09em}
 body[data-portal=admin] .admin-stats-ftb{gap:8px;margin:10px 0 12px}
 body[data-portal=admin] .admin-stats-ftb>div{padding:10px 12px;border-radius:10px;border-top-width:2px}
 body[data-portal=admin] .admin-stats-ftb b{font-size:28px;line-height:1.1;margin-bottom:4px}
 body[data-portal=admin] .admin-stats-ftb small{font-size:12px}
 body[data-portal=admin] .admin-shortcuts-ftb{gap:8px;margin:10px 0 16px}
 body[data-portal=admin] .admin-shortcuts-ftb button{min-height:54px;padding:9px 10px;gap:8px;border-radius:10px}
 body[data-portal=admin] .admin-shortcuts-ftb button span{font-size:12px}
 body[data-portal=admin] #admin .panel{padding:14px}
 body[data-portal=admin] #adminNavFTB{position:fixed;inset:auto 0 0;z-index:100;width:100%;max-width:none;box-sizing:border-box;margin:0;padding:7px 8px calc(7px + env(safe-area-inset-bottom,0px));gap:4px;background:#111114;border:0;border-top:1px solid #ffffff25;border-radius:0;box-shadow:0 -6px 24px #0008}
 body[data-portal=admin] #adminNavFTB button{min-height:49px;flex-direction:column;gap:4px;border:1px solid transparent;background:transparent;color:#b9b9c1;border-radius:9px;padding:4px 2px;font-size:10px;line-height:1.15}
 body[data-portal=admin] #adminNavFTB button.active{color:#ff5a70;border-color:#e2223e55;background:#32151d}
 body[data-portal=admin] #adminNavFTB button:focus-visible,body[data-portal=admin] #adminAccountShortcutFTB:focus-visible{outline:2px solid #ff6476;outline-offset:2px}
 body[data-portal=admin] #adminNavFTB[hidden]{display:none!important}
}
`);
 assert.ok(html.includes('id="adminAccountFTB"')&&html.includes('id="adminAccountShortcutFTB"'));
 assert.ok(!read('index.html').includes('id="adminAccountShortcutFTB"'));
}


// Athlete recovery: ownership verified by Supabase Auth before retrieving the original registration.
{
 fs.appendFileSync(root+'/app.js',String.raw`
(function athleteAccessFTB(){
 if(directAdmin)return;
 const form=$('form'),panel=$('registerPanel');
 if(!form||!panel)return;
 const access=document.createElement('div');access.className='ath-access-ftb';
 access.innerHTML='<div class="ath-access-tabs-ftb"><button type="button" id="athNewFTB" aria-pressed="true">Primeiro cadastro</button><button type="button" id="athExistingFTB" aria-pressed="false">Já tenho cadastro</button></div><div id="athRecoveryFTB" hidden><h2>Bem-vindo de volta!</h2><p class="sub">Recupere seu cadastro e número da sorte com seu e-mail. Não é necessário se cadastrar novamente.</p><form id="athEmailFTB"><label>E-mail cadastrado<input id="athRecoveryEmailFTB" type="email" autocomplete="email" required maxlength="254"></label><button class="primary wide" type="submit">ENVIAR ACESSO POR E-MAIL</button></form><form id="athCodeFTB" hidden><label>Código recebido<input id="athRecoveryCodeFTB" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" maxlength="10" required></label><button class="primary wide" type="submit">ENTRAR NA ÁREA DO ATLETA</button><p class="sub">Se recebeu um link, abra-o no mesmo navegador. Confira também o spam.</p></form><details id="athPasswordDetailsFTB"><summary>Já tenho uma senha pessoal</summary><form id="athPasswordFTB"><label>Senha<input id="athRecoveryPasswordFTB" type="password" autocomplete="current-password" required></label><button class="wide" type="submit">ENTRAR COM SENHA</button></form></details></div>';
 form.before(access);
 const email=$('athRecoveryEmailFTB'),recovery=$('athRecoveryFTB'),codeForm=$('athCodeFTB');
 const emailValue=()=>email.value.trim().toLowerCase();
 function choose(existing){
  recovery.hidden=!existing;form.hidden=existing;
  $('athNewFTB').setAttribute('aria-pressed',String(!existing));$('athExistingFTB').setAttribute('aria-pressed',String(existing));
  if(existing&&!email.value)email.value=form.querySelector('input[type=email]')?.value||'';
 }
 $('athNewFTB').onclick=()=>choose(false);$('athExistingFTB').onclick=()=>choose(true);
 function getEvent(){if(!event?.id)throw Error('Aguarde o carregamento do evento.');return event.id}
 async function recover(accessToken){
  const data=await api('athlete_access',{event:getEvent(),access_token:accessToken});
  if(!data.token||!data.name)throw Error('Não foi possível recuperar seu cadastro.');
  profile={token:data.token,name:data.name,email:data.email,event:data.event,raffleTicket:data.raffleTicket,ticket:data.ticket};
  write('ftb-athlete-live-v1',profile);
  form.reset();email.value='';$('athRecoveryCodeFTB').value='';codeForm.hidden=true;choose(false);render();
  notice('Bem-vindo de volta! Seu cadastro original foi recuperado.');
  requestAnimationFrame(()=>$('profile').scrollIntoView({behavior:'smooth',block:'start'}));
 }
 async function authenticate(path,body){
  const r=await fetch(new URL(path,API),{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json'},body:JSON.stringify(body)});
  const data=await r.json();
  if(!r.ok||!data.access_token)throw Error(r.status===429?'Muitas tentativas. Aguarde um momento.':'Não foi possível validar o acesso. Confira seus dados.');
  await recover(data.access_token);
 }
 $('athEmailFTB').onsubmit=run(async()=>{
  await api('athlete_otp',{event:getEvent(),email:emailValue()});
  codeForm.hidden=false;notice('Se seu cadastro estiver ativo, você receberá um e-mail de acesso.');$('athRecoveryCodeFTB').focus();
 });
 $('athCodeFTB').onsubmit=run(async()=>{try{await authenticate('/auth/v1/verify',{email:emailValue(),token:$('athRecoveryCodeFTB').value.trim(),type:'email'});}finally{$('athRecoveryCodeFTB').value='';}});
 $('athPasswordFTB').onsubmit=run(async()=>{
  if(!email.reportValidity())return;
  try{await authenticate('/auth/v1/token?grant_type=password',{email:emailValue(),password:$('athRecoveryPasswordFTB').value});}finally{$('athRecoveryPasswordFTB').value='';}
 });
 const noticeEl=$('notice');
 if(noticeEl)new MutationObserver(()=>{if(/cadastro já existente/i.test(noticeEl.textContent||''))choose(true);}).observe(noticeEl,{childList:true,characterData:true,subtree:true});
 const hash=new URLSearchParams(location.hash.slice(1)),token=hash.get('access_token');
 if(token){
  history.replaceState(null,'',location.pathname+location.search);choose(true);
  let tries=0;
  const finish=()=>{if(event?.id&&!busy){run(async()=>recover(token))();return;}if(++tries<50)setTimeout(finish,200);else notice('Não foi possível recuperar o acesso. Solicite um novo código.');};
  finish();
 }
})();
`);
 fs.appendFileSync(root+'/style.css',String.raw`
body[data-portal=athlete] .ath-access-ftb{margin:12px 0}
body[data-portal=athlete] .ath-access-tabs-ftb{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:10px 0 16px}
body[data-portal=athlete] .ath-access-tabs-ftb button{min-height:46px;font-size:12px;padding:8px;border-radius:10px;border:1px solid #ffffff35;background:#222126;color:#eee;font-weight:750}
body[data-portal=athlete] .ath-access-tabs-ftb button[aria-pressed=true]{background:#711628;border-color:#ef4057;color:white}
body[data-portal=athlete] #athRecoveryFTB h2{font-size:21px;margin:8px 0}
body[data-portal=athlete] #athRecoveryFTB input{font-size:16px;min-height:46px}
body[data-portal=athlete] #athPasswordDetailsFTB summary{padding:12px 0;cursor:pointer;color:#f2d6db;font-size:13px}
body[data-portal=athlete] #athRecoveryFTB[hidden],body[data-portal=athlete] #athCodeFTB[hidden],body[data-portal=athlete] #registerPanel #form[hidden]{display:none!important}
`);
}
