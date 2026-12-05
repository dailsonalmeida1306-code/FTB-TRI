const fs=require('node:fs');
const root=process.argv[2]||'site';
function edit(file,changes){let s=fs.readFileSync(root+'/'+file,'utf8');for(const [a,b] of changes){if(!s.includes(a))throw Error('Trecho ausente: '+a);s=s.replace(a,b)}fs.writeFileSync(root+'/'+file,s)}
edit('index.html',[
['<div class="panel"><h2 id="historyTitle">Resultados publicados</h2>','<div class="panel" id="privateHistoryFTB" hidden><h2 id="historyTitle">Histórico de ganhadores</h2>'],
['<div id="prizeCards"></div>','<div id="prizeCards"></div><details class="panel" id="deletedDrawsFTB" hidden><summary>Sorteios excluídos</summary><p class="sub">Histórico reservado à organização. A exclusão retira a premiação da área do atleta, sem apagar os registros.</p><div id="deletedDrawCardsFTB"></div></details>'],
['<div class="scene"><img alt="Gorila','<div class="scene" id="raffleSceneFTB"><img alt="Gorila'],
['<div class="panel center"><div class="tag" id="status">','<div class="panel center" id="raffleLiveFTB"><div class="tag" id="status">']
]);
edit('app.js',[
["$('drawTitle').textContent=active?'SORTEIO AO VIVO':'RESULTADOS DOS SORTEIOS';","$('privateHistoryFTB').hidden=!active;$('drawTitle').textContent=active?'SORTEIO AO VIVO':'SORTEIOS E PREMIAÇÕES';$('raffleSceneFTB').hidden=!active&&!publicPrizes.length;$('raffleLiveFTB').hidden=!active&&!winners.length;"],
["!winners.some(w=>String(w.ticket)===String(p.raffle_ticket))","!winners.some(w=>!w.released_at&&String(w.ticket)===String(p.raffle_ticket))"],
["!winners.some(w=>String(w.ticket)===String(p.raffle_ticket))","!winners.some(w=>!w.released_at&&String(w.ticket)===String(p.raffle_ticket))"],
["const prizes=active?(details.prizes||[]):publicPrizes;","const allPrizes=active?(details.prizes||[]):publicPrizes;const prizes=allPrizes.filter(p=>!p.deleted_at);renderDeletedDrawsFTB(active?allPrizes.filter(p=>p.deleted_at):[]);"],
["empty.textContent=active?'Nenhum prêmio cadastrado.':'Os resultados oficiais aparecerão aqui após a publicação.'","empty.textContent=active?'Nenhum prêmio cadastrado.':'Nenhum sorteio publicado no momento. Assim que a organização divulgar uma premiação, ela aparecerá aqui.'"],
["const w=winners.find(w=>w.prize_id===p.id);","const w=winners.find(w=>w.prize_id===p.id);if(active)card.append(prizeVisibilityFTB(p));"],
["(active?'AGUARDANDO SORTEIO':'AGUARDANDO PUBLICAÇÃO')","(active?'AGUARDANDO SORTEIO':'AGUARDANDO SORTEIO')"],
["'DISPONÍVEL PARA SORTEIO':'AGUARDANDO SORTEIO'","'DISPONÍVEL PARA SORTEIO':'AGUARDANDO SORTEIO'"],
["if(active&&w.id){const publish=","if(active&&w.id){card.append(winnerReleaseFTB(w));const publish="],
["root.append(card);\n });","if(active)card.append(deletePrizeFTB(p));root.append(card);\n });"],
["winners=[w,...winners.filter(x=>String(x.ticket)!==String(w.ticket))]","winners=[w,...winners.filter(x=>x.id!==w.id)]"],
["prizes.map((p,i)=>","prizes.filter(p=>!p.deleted_at).map((p,i)=>"]
]);
fs.appendFileSync(root+'/app.js',String.raw
`
function prizeVisibilityFTB(p){
 const b=document.createElement('button');b.type='button';b.className='prize-visibility-ftb';b.setAttribute('role','switch');b.setAttribute('aria-checked',String(!!p.published_at));b.disabled=busy||spinning;
 const label=document.createElement('span');label.textContent=p.published_at?'Publicado para atletas':'Oculto dos atletas';
 const rail=document.createElement('span');rail.className='switch-rail-ftb';rail.setAttribute('aria-hidden','true');b.append(label,rail);
 b.onclick=run(async()=>{const publish=!p.published_at;if(!confirm(publish?'Divulgar esta premiação aos atletas?':'Ocultar esta premiação e seu resultado da área do atleta?'))return;await adminApi('prize_visibility',{prize:p.id,publish});await refresh();notice(publish?'Premiação publicada.':'Premiação ocultada.');});return b;
}
function winnerReleaseFTB(w){
 const b=document.createElement('button');b.type='button';b.className='wide';b.textContent=w.released_at?'✓ GANHADOR LIBERADO':'LIBERAR GANHADOR PARA OUTRO SORTEIO';b.disabled=busy||spinning||!!w.released_at;
 b.onclick=run(async()=>{if(!confirm('Permitir que '+w.winner_name+' concorra novamente? A vitória anterior será preservada.'))return;await adminApi('release_winner',{winner:w.id});await refresh();notice('Ganhador liberado para novos sorteios.');});return b;
}
function deletePrizeFTB(p){
 const b=document.createElement('button');b.type='button';b.className='wide danger-ftb';b.textContent='EXCLUIR SORTEIO';b.disabled=busy||spinning;
 b.onclick=run(async()=>{if(!confirm('Excluir '+p.title+' da programação e da área do atleta? O histórico será mantido.'))return;await adminApi('delete_prize',{prize:p.id});await refresh();notice('Sorteio excluído da programação.');});return b;
}
function renderDeletedDrawsFTB(prizes){
 const panel=$('deletedDrawsFTB'),root=$('deletedDrawCardsFTB');panel.hidden=!prizes.length;root.replaceChildren();
 prizes.forEach(p=>{const card=document.createElement('article');card.className='deleted-draw-ftb';const title=document.createElement('strong');title.textContent=p.title+' · Excluído';card.append(title);const w=(details?.winners||[]).find(w=>w.prize_id===p.id);if(w){const info=document.createElement('p');info.textContent=w.winner_name+' · '+fmt(w.ticket);card.append(info,winnerReleaseFTB(w));}root.append(card)});
}
`);
fs.appendFileSync(root+'/style.css','\n.prize-visibility-ftb{display:flex;align-items:center;justify-content:space-between;gap:12px;width:100%;min-height:48px;padding:10px 12px;margin:8px 0;background:#252527;border:1px solid #ffffff22;border-radius:11px;color:#eee;text-align:left;font-size:13px}.switch-rail-ftb{position:relative;display:block;width:44px;height:24px;border-radius:24px;background:#555;flex:none}.switch-rail-ftb:after{content:"";position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:transform .15s}.prize-visibility-ftb[aria-checked=true] .switch-rail-ftb{background:#e61d33}.prize-visibility-ftb[aria-checked=true] .switch-rail-ftb:after{transform:translateX(20px)}.danger-ftb{color:#ff6373!important;border-color:#ac3342!important}.deleted-draw-ftb{padding:12px 0;border-top:1px solid #ffffff20;margin-top:10px}body:not([data-adm=yes]) #privateHistoryFTB,body:not([data-adm=yes]) #deletedDrawsFTB{display:none!important}\n');


// Portais independentes: a sessão administrativa é recuperada exclusivamente na entrada ADM.
{
 const read=f=>fs.readFileSync(root+'/'+f,'utf8');
 const write=(f,s)=>fs.writeFileSync(root+'/'+f,s);
 let js=read('app.js');
 function change(a,b){if(!js.includes(a))throw Error('Separação de portais: trecho ausente '+a);js=js.replace(a,b);}
 change("const directAdmin=location.hash==='#admin'||new URLSearchParams(location.search).get('admin')==='1';",
 "const directAdmin=!qr&&(['/admin','/admin/','/admin.html'].includes(location.pathname)||location.hash==='#admin'||new URLSearchParams(location.search).get('admin')==='1');\n document.body.dataset.portal=directAdmin?'admin':'athlete';\n if(!directAdmin)device=null;");
 change("async function restoreDevice(){","async function restoreDevice(){\n if(!directAdmin){storageReady=true;return;}");
 change("async function approval(){","async function approval(){if(!directAdmin)return;");
 const showPattern=/\bfunction show\s*\(/;
 if(!showPattern.test(js))throw Error('Separação de portais: função show ausente');
 js=js.replace(showPattern,'function showOriginalFTB(');
 js+="\nfunction show(next,...args){if(directAdmin){if(next==='athlete'||(next==='draw'&&!admin?.approved))next='admin';}else if(next==='admin'){next='athlete';}return showOriginalFTB(next,...args);}\n";
 const apiPattern=/(?:\b(?:async\s+)?function\s+adminApi\s*\([^)]*\)|\b(?:const|let)\s+adminApi\s*=\s*(?:async\s*)?\([^)]*\)\s*=>)\s*\{/;
 if(!apiPattern.test(js))throw Error('Separação de portais: função adminApi ausente');
 js=js.replace(apiPattern,m=>m+"if(!directAdmin)throw Error('Utilize o portal administrativo.');");
 change("$('adminBack').onclick=()=>{const url=new URL(location.href);url.searchParams.delete('admin');if(url.hash==='#admin')url.hash='';history.replaceState(null,'',url.pathname+url.search+url.hash);show('athlete')};",
 "$('adminBack').onclick=()=>location.assign('/');");
 write('app.js',js);
 let html=read('index.html');
 const body='<body data-page="athlete" data-adm="no">';
 if(!html.includes(body))throw Error('Separação de portais: body ausente');
 const publicHtml=html.replace(body,'<body data-page="athlete" data-adm="no" data-portal="athlete">');
 write('index.html',publicHtml);
 write('admin.html',publicHtml.replace('data-portal="athlete"','data-portal="admin"').replace(/<title>[^<]*<\/title>/i,'<title>FTB TRI | Painel administrativo</title>'));
 fs.appendFileSync(root+'/style.css',"\n/* Portais FTB: o atleta nunca navega no painel e o ADM não navega na área do atleta. */\nbody[data-portal=athlete] #admin,body[data-portal=athlete] [data-tab=admin],body[data-portal=athlete] .ath-admin,body[data-portal=athlete] #adminProfile27,body[data-portal=admin] #athlete,body[data-portal=admin] [data-tab=athlete],body[data-portal=admin] [data-ftb-nav]{display:none!important}\n\n");
}

// Painel FTB responsivo, usando os dados reais do evento.
{
 const read=f=>fs.readFileSync(root+'/'+f,'utf8');const write=(f,s)=>fs.writeFileSync(root+'/'+f,s);
 let js=read('app.js'),html=read('index.html');
 function apply(src,edits){for(const [a,b] of edits){if(!src.includes(a))throw Error('Painel FTB: trecho ausente '+a);src=src.replace(a,b)}return src;}
 js=apply(js,[["async function api(action,args={}){","async function api(action,args={}){if(action.startsWith('admin_')&&!directAdmin)throw Error('Utilize o portal administrativo.');"],["${location.origin}${location.pathname}?qr=","${location.origin}/?qr="],["if(!profile?.token||profile.event!==event?.id||profile.raffleTicket)return;","if(directAdmin||!profile?.token||profile.event!==event?.id||profile.raffleTicket)return;"]]);
 html=apply(html,[["<section hidden id=\"admin\"><div class=\"tag\">ÁREA DA ORGANIZAÇÃO</div><h1>ADMINISTRAÇÃO</h1>","<section hidden id=\"admin\"><div class=\"tag\">FTB TRI · ACESSO RESTRITO</div><h1>PAINEL ADMINISTRATIVO</h1><p class=\"sub portal-intro-ftb\">Gestão de eventos, atletas e premiações.</p>"],["<div id=\"adminArea\" hidden><div class=\"panel\">","<div id=\"adminArea\" hidden><div class=\"panel admin-identity-ftb\">"],["<div class=\"stats\"><div><b id=\"registered\">","<div class=\"admin-hero-ftb\"><span>ORGANIZAÇÃO FTB TRI</span><h2>Visão geral do evento</h2><p class=\"event\"></p></div><div class=\"stats admin-stats-ftb\"><div><b id=\"registered\">"],["<small>Sorteados</small></div></div>","<small>Sorteados</small></div><div><b id=\"prizeCountFTB\">—</b><small>Premiações</small></div></div>"],["<div class=\"panel\"><h2>Controle do evento</h2>","<div class=\"admin-shortcuts-ftb\" aria-label=\"Gestão do evento\"><button type=\"button\" data-ftb-admin-target=\"peopleModuleFTB\"><b>01</b><span>Participantes</span></button><button type=\"button\" data-ftb-admin-target=\"eventModuleFTB\"><b>02</b><span>Presenças e inscrições</span></button><button type=\"button\" data-ftb-admin-target=\"prizeModuleFTB\"><b>03</b><span>Premiações</span></button><button type=\"button\" data-tab=\"draw\"><b>04</b><span>Sorteios e histórico</span></button></div><div class=\"panel admin-module-ftb\" id=\"eventModuleFTB\"><h2>Controle do evento</h2>"],["<div class=\"panel\"><h2>Configurar premiações</h2>","<div class=\"panel admin-module-ftb\" id=\"prizeModuleFTB\"><h2>Configurar premiações</h2>"],["<div class=\"panel\"><h2>Participantes</h2><div id=\"people\"></div></div>","<div class=\"panel admin-module-ftb\" id=\"peopleModuleFTB\"><h2>Participantes</h2><label>Pesquisar participante<input id=\"peopleSearchFTB\" type=\"search\" placeholder=\"Nome ou número da sorte\"></label><button type=\"button\" class=\"wide\" id=\"exportPeopleFTB\">EXPORTAR LISTA CSV</button><p class=\"sub\" id=\"peopleCountFTB\"></p><div id=\"people\"></div></div>"],["<section hidden id=\"draw\">","<section hidden id=\"draw\"><button class=\"wide admin-only-ftb\" type=\"button\" data-tab=\"admin\">← VOLTAR AO PAINEL ADM</button>"]]);
 write('index.html',html);write('admin.html',html.replace('data-portal="athlete"','data-portal="admin"').replace(/<title>[^<]*<\/title>/i,'<title>FTB TRI | Painel administrativo</title>'));
 write('app.js',js+"\n(function adminDashboardFTB(){\n if(!directAdmin)return;\n const search=$('peopleSearchFTB'),count=$('peopleCountFTB'),exportBtn=$('exportPeopleFTB');\n const allowed=()=>!!admin?.approved&&!!details;\n function update(){\n  const ready=allowed(),people=ready?(details.people||[]):[],prizes=ready?(details.prizes||[]):[];\n  $('prizeCountFTB').textContent=ready?String(prizes.filter(p=>!p.deleted_at).length):'—';\n  const q=search.value.trim().toLocaleLowerCase('pt-BR');\n  const rows=people.filter(p=>!q||String(p.name||'').toLocaleLowerCase('pt-BR').includes(q)||fmt(p.raffle_ticket||'').includes(q));\n  count.textContent=ready?rows.length+' de '+people.length+' participantes':'Dados indisponíveis';\n  exportBtn.disabled=!ready||!people.length;\n  if(!ready){$('people').replaceChildren();return;}\n  fill($('people'),rows.map(p=>[p.name,fmt(p.raffle_ticket)+(p.ticket?' · Presente':'')]),'Nenhum participante encontrado.');\n }\n const originalRender=render;\n render=function(){originalRender();update();};\n search.addEventListener('input',update);\n document.querySelectorAll('[data-ftb-admin-target]').forEach(b=>b.onclick=()=>{if(allowed())$(b.dataset.ftbAdminTarget).scrollIntoView({behavior:'smooth',block:'start'})});\n exportBtn.onclick=()=>{\n  if(!allowed())return;\n  const cell=x=>{let s=String(x??'');if(/^[\\s]*[=+\\-@]/.test(s)||/^[\\t\\r\\n]/.test(s))s=\"'\"+s;return '\"'+s.replace(/\"/g,'\"\"')+'\"'};\n  const csv=[['Nome','Número da sorte','Presença'],...(details.people||[]).map(p=>[p.name,fmt(p.raffle_ticket),p.ticket?'Confirmada':'Não confirmada'])].map(r=>r.map(cell).join(';')).join('\\r\\n');\n  const url=URL.createObjectURL(new Blob(['\\ufeff',csv],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');\n  a.href=url;a.download='FTB-participantes.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);\n };\n update();\n})();\n");
 fs.appendFileSync(root+'/style.css',"\n.admin-only-ftb{display:none!important}\nbody[data-portal=admin][data-adm=yes] .admin-only-ftb{display:block!important}\nbody[data-portal=admin]{background:#09090b;color:#f5f5f5;min-height:100vh}\nbody[data-portal=admin] main{width:100%;max-width:1120px;padding:18px clamp(12px,3vw,32px) 40px;margin:auto;box-sizing:border-box}\nbody[data-portal=admin] header{border-bottom:1px solid #e51f37;background:#111113}\nbody[data-portal=admin] #admin>h1{font-size:clamp(27px,5vw,44px);letter-spacing:-.04em;margin:8px 0}\nbody[data-portal=admin] #admin .panel{background:#151517;border:1px solid #ffffff16;border-radius:14px;padding:18px}\nbody[data-portal=admin] .admin-identity-ftb{border-left:3px solid #ec2038!important}\n.admin-hero-ftb{background:linear-gradient(100deg,#3d0c15 0%,#111113c9 80%),url(\"fotos/ftb-nova-02.webp\") center 42%/cover;border:1px solid #e2223e66;border-radius:14px;padding:22px;margin:14px 0;color:white}\n.admin-hero-ftb span{color:#ff6577;font-size:11px;font-weight:900;letter-spacing:.12em}\n.admin-hero-ftb h2{margin:8px 0;font-size:clamp(22px,4vw,32px);text-transform:uppercase}\n.admin-hero-ftb p{margin:0;color:#f0c6cb}\nbody[data-portal=admin] .admin-stats-ftb{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:16px 0}\nbody[data-portal=admin] .admin-stats-ftb>div{min-width:0;background:#19191c;border:1px solid #ffffff1c;border-top:3px solid #e2223e;border-radius:12px;padding:14px;text-align:left}\n.admin-stats-ftb b{display:block;font-size:clamp(24px,5vw,36px);color:#fff}\n.admin-stats-ftb small{font-size:12px;color:#c9c9cf}\n.admin-shortcuts-ftb{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:14px 0 18px}\n.admin-shortcuts-ftb button{display:flex;align-items:center;gap:10px;justify-content:flex-start;min-height:64px;text-align:left;border:1px solid #ffffff21;background:#19191c;color:#fff;border-radius:12px;padding:12px;cursor:pointer}\n.admin-shortcuts-ftb button b{font-size:15px;color:#ff465e}\n.admin-shortcuts-ftb button span{font-size:13px;font-weight:750}\n.admin-shortcuts-ftb button:hover{border-color:#ff465e;background:#2e131a}\n.admin-module-ftb{scroll-margin-top:18px}\n#peopleModuleFTB #people{max-height:420px;overflow:auto}\n#peopleSearchFTB{width:100%;box-sizing:border-box}\nbody[data-portal=admin] [data-tab=draw].active{background:#e2223e}\n@media(min-width:760px){body[data-portal=admin] .admin-stats-ftb, .admin-shortcuts-ftb{grid-template-columns:repeat(4,minmax(0,1fr))}body[data-portal=admin] #adminArea{display:grid;grid-template-columns:1fr 1fr;gap:12px;align-items:start}body[data-portal=admin] #adminArea[hidden]{display:none!important}.admin-identity-ftb,.admin-hero-ftb,.admin-stats-ftb,.admin-shortcuts-ftb,#peopleModuleFTB, #adminArea>button{grid-column:1/-1}.admin-hero-ftb,.admin-stats-ftb,.admin-shortcuts-ftb{margin:0}}\n@media(max-width:380px){.admin-shortcuts-ftb button{padding:9px;gap:6px}.admin-shortcuts-ftb button span{font-size:12px}}\n");
}
