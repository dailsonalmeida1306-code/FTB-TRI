const fs=require('node:fs');
const root=process.argv[2]||'site';
function edit(file,changes){let src=fs.readFileSync(root+'/'+file,'utf8');for(const [a,b] of changes){if(!src.includes(a))throw Error('Trecho ausente '+file+': '+a);src=src.replace(a,b)}fs.writeFileSync(root+'/'+file,src)}
edit('app.js',[
["winners=[],publicPrizes=[]","winners=[],publishedWinners=[],publicPrizes=[]"],
["winners=w.winners||[];publicPrizes=w.prizes||[];","publishedWinners=w.winners||[];winners=publishedWinners;publicPrizes=w.prizes||[];"],
["const active=!!admin?.approved, p=profile","const active=!!admin?.approved, p=profile"],
["document.querySelectorAll('.event').forEach","document.body.dataset.adm=active?'yes':'no';if(!active){winners=publishedWinners;details=null;}document.querySelectorAll('[data-tab=\"admin\"],.ath-admin').forEach(el=>el.hidden=!active);$('drawTitle').textContent=active?'SORTEIO AO VIVO':'RESULTADOS DOS SORTEIOS';$('historyTitle').textContent=active?'Histórico de ganhadores':'Resultados publicados';document.querySelectorAll('.event').forEach"],
["Acompanhe o sorteio realizado pela organização.","Acompanhe os resultados oficiais publicados pela organização."],
["w?'NÚMERO SORTEADO':'AGUARDANDO SORTEIO'","w?(active&&!w.published_at?'SORTEADO · NÃO PUBLICADO':'NÚMERO SORTEADO'):(active?'AGUARDANDO SORTEIO':'AGUARDANDO PUBLICAÇÃO')"],
["w?.winner_name||'Quem será o ganhador?'","w?.winner_name||(active?'Quem será o ganhador?':'Nenhum resultado publicado ainda.')"],
["'Nenhum sorteio realizado.');","active?'Nenhum sorteio realizado.':'Nenhum resultado oficial publicado.');"],
["empty.textContent='Nenhum prêmio cadastrado.'","empty.textContent=active?'Nenhum prêmio cadastrado.':'Os resultados oficiais aparecerão aqui após a publicação.'"],
["state.textContent=w?'✓ SORTEADO':","state.textContent=w?(active&&!w.published_at?'SORTEADO · NÃO PUBLICADO':'✓ PUBLICADO'):"],
["if(active&&w.id){const archive=","if(active&&w.id){const publish=document.createElement('button');publish.className=w.published_at?'wide':'primary wide';publish.textContent=w.published_at?'RETIRAR PUBLICAÇÃO':'PUBLICAR RESULTADO PARA ATLETAS';publish.disabled=busy||spinning;publish.onclick=run(async()=>{const next=!w.published_at;if(!confirm(next?'Publicar este ganhador para todos os atletas?':'Ocultar este resultado dos atletas?'))return;await adminApi('publish_draw',{winner:w.id,publish:next});await refresh();notice(next?'Resultado publicado.':'Resultado retirado da área pública.');});card.append(publish);const archive="],
["notice('Sorteio realizado!');","notice('Sorteio realizado! Revise o ganhador e publique quando desejar.');"]
]);
edit('index.html',[
['<body data-page="athlete">','<body data-page="athlete" data-adm="no">'],
['<button data-tab="admin">ADM</button>','<button data-tab="admin" hidden>ADM</button>'],
['<div class="ath-admin">','<div class="ath-admin" hidden>'],
['<h1>SORTEIO AO VIVO</h1>','<h1 id="drawTitle">RESULTADOS DOS SORTEIOS</h1>'],
['<h2>Histórico de ganhadores</h2>','<h2 id="historyTitle">Resultados publicados</h2>']
]);
fs.appendFileSync(root+'/style.css','\nbody:not([data-adm=yes]) [data-tab=admin],body:not([data-adm=yes]) .ath-admin{display:none!important}body[data-page=draw][data-adm=no] #drawTitle{font-size:clamp(26px,7.8vw,40px)}\n');
