const fs=require('fs');
const root=process.argv[2]||'site';
function edit(file,changes){const path=root+'/'+file;let src=fs.readFileSync(path,'utf8');for(const [a,b] of changes){if(!src.includes(a))throw new Error('Trecho não encontrado em '+file+': '+a);src=src.replace(a,b);}fs.writeFileSync(path,src);}
edit('app.js',[
["$('ticket').hidden=!p.ticket;$('myNum').textContent=p.ticket?fmt(p.ticket):'';$('presenceText').textContent=p.ticket?'Presença confirmada!':qr?'Confirme sua presença pelo QR Code do evento.':'Escaneie o QR Code no local do evento.';","$('ticket').hidden=!p.raffleTicket;$('myNum').textContent=p.raffleTicket?fmt(p.raffleTicket):'';$('presenceText').textContent=qr&&!p.ticket?'Você já participa do sorteio. Confirme sua presença se desejar.':p.ticket?'Presença confirmada! Você está participando do sorteio.':'Você já está participando dos sorteios!';"],
["const avail=people.filter(p=>p.ticket&&!winners.some(w=>String(w.ticket)===String(p.ticket)));","const avail=people.filter(p=>p.raffle_ticket&&!winners.some(w=>String(w.ticket)===String(p.raffle_ticket)));"],
["people.map(p=>[p.name,p.ticket?fmt(p.ticket):'Cadastrado'])","people.map(p=>[p.name,fmt(p.raffle_ticket)+(p.ticket?' · Presente':'')])"],
["const present=people.filter(p=>p.ticket).length;\n $('hint').textContent=present<2?`Aguardando ${2-present} presença(s) para liberar o sorteio.`:avail.length?`Sorteio liberado · ${avail.length} participante(s) ainda não premiado(s).`: 'Todos os participantes presentes já foram premiados.';","const registered=people.length;\n $('hint').textContent=registered<2?`Aguardando ${2-registered} cadastro(s) para liberar o sorteio.`:avail.length?`Sorteio liberado · ${avail.length} participante(s) ainda não premiado(s).`: 'Todos os participantes cadastrados já foram premiados.';"],
["async function refresh(){","async function loadTicket(){if(!profile?.token||profile.event!==event?.id||profile.raffleTicket)return;try{const t=await api('my_ticket',{event:event.id,token:profile.token});profile.raffleTicket=t.ticket;write('ftb-athlete-live-v1',profile)}catch(e){notice('Número da sorte indisponível. Atualize a página.')}}\nasync function refresh(){"],
["if(!event)throw Error('Nenhum evento disponível.');const w=await api('winners'","if(!event)throw Error('Nenhum evento disponível.');await loadTicket();const w=await api('winners'"],
["$('form').reset();notice('Cadastro confirmado!')","$('form').reset();notice('Cadastro confirmado!');await loadTicket()"],
["profile.ticket=r.ticket;write(","profile.ticket=r.ticket;profile.raffleTicket=r.ticket;write("],
["const present=people.filter(p=>p.ticket).length;\n const available=people.filter(p=>p.ticket&&!winners.some(w=>String(w.ticket)===String(p.ticket))).length;","const registered=people.length;\n const available=people.filter(p=>p.raffle_ticket&&!winners.some(w=>String(w.ticket)===String(p.raffle_ticket))).length;"],
["active&&present>=2&&available","active&&registered>=2&&available"],
["busy||spinning||present<2||!available","busy||spinning||registered<2||!available"]
]);
edit('index.html',[
['app.js?v=5','app.js?v=7'],
['<b>02</b><span>Presença</span>','<b>02</b><span>Nº da sorte</span>'],
['Preencha os dados abaixo para participar do evento.','Preencha os dados abaixo para participar do evento e dos sorteios.']
]);


edit('community.js',[
 ["photos.slice(0,5).forEach(([file,alt],i)=>{","const featured=[1,4,2,0,3];\n featured.map(i=>photos[i]).forEach(([file,alt],i)=>{"],
 ["[5,6,1,7,3,0].forEach(i=>","[7,5,2,6,4,0,3,1].forEach(i=>"]
]);
edit('index.html',[
 ['src="fotos/ftb-01.webp" alt="Registro noturno da comunidade FTB"','src="fotos/ftb-02.webp" alt="Atleta e equipe reunida em evento noturno"'],
 ['community.js?v=6','community.js?v=7']
]);


edit('app.js',[
["function renderPrizeCards(){","function renderArchived(){const panel=$('archivedPanel');const active=!!admin?.approved&&!!details;panel.hidden=!active;if(!active){$('archivedList').replaceChildren();return;}fill($('archivedList'),(details.archived||[]).map(w=>[w.winner_name+' · '+w.prize_title,fmt(w.ticket)+' · Arquivado em '+new Date(w.archived_at).toLocaleString('pt-BR')]),'Nenhum sorteio arquivado.')}\nfunction renderPrizeCards(){\n renderArchived();"],
["result.append(num,name);card.append(result);}","result.append(num,name);card.append(result);if(active&&w.id){const archive=document.createElement('button');archive.className='wide';archive.textContent='EXCLUIR DO SORTEIO / ARQUIVAR';archive.disabled=busy||spinning;archive.onclick=run(async()=>{if(!confirm('Arquivar o resultado de '+p.title+'? O histórico será mantido e o prêmio e o atleta voltarão a ficar disponíveis.'))return;await adminApi('archive_draw',{winner:w.id});await refresh();notice('Resultado arquivado no histórico.');});card.append(archive);}}"]
]);
edit('index.html',[
['app.js?v=7','app.js?v=8'],
['<div id="history"></div></div></section>','<div id="history"></div></div><div class="panel" id="archivedPanel" hidden><h2>Histórico de sorteios arquivados</h2><p class="sub">Visível apenas para a organização. Estes resultados não contam como premiação ativa.</p><div id="archivedList"></div></div></section>']
]);


edit('app.js',[
["const qr=new URLSearchParams(location.search).get('qr');","const qr=new URLSearchParams(location.search).get('qr');\nconst directAdmin=location.hash==='#admin';"],
["$('adminLogout').onclick=run(async()=>{await adminApi('revoke');","$('adminBack').onclick=()=>show('athlete');\n$('adminLogout').onclick=run(async()=>{if(!confirm('Revogar este aparelho? Você precisará de uma nova autorização para entrar. Para manter o acesso, escolha Voltar ao início.'))return;await adminApi('revoke');"],
["document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{show(b.dataset.tab);if(!busy&&!spinning&&page!=='athlete')run(refresh)()});","document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{show(b.dataset.tab);if(!busy&&!spinning&&page!=='athlete')run(async()=>{await refresh();if(page==='admin'&&device?.secret&&!admin?.approved)await approval()})()});"],
["$('adminForm').onsubmit=run(async()=>{const secret=","$('adminForm').onsubmit=run(async()=>{if(device?.secret){await approval();return;}const secret="],
["render();run(async()=>{await refresh();if(device?.secret)await approval()})();","render();if(directAdmin&&!qr)show('admin');run(async()=>{if(device?.secret)await approval();await refresh()})();\nwindow.addEventListener('hashchange',()=>{if(location.hash==='#admin'&&!qr){show('admin');if(device?.secret&&!busy&&!spinning)run(approval)()}});\nwindow.addEventListener('focus',()=>{if(device?.secret&&!busy&&!spinning)run(approval)()});\nsetInterval(()=>{if(device?.secret&&!admin?.approved&&!busy&&!spinning&&document.visibilityState==='visible')run(approval)()},12000);"]
]);
edit('index.html',[
["<button class=\"wide\" id=\"adminLogout\">SAIR E REVOGAR ESTE ACESSO</button>","<button class=\"primary wide\" id=\"adminBack\">VOLTAR AO INÍCIO</button><p class=\"sub\">Seu acesso fica salvo neste navegador. Não é necessário sair da conta.</p><details><summary>Segurança do aparelho</summary><button class=\"wide\" id=\"adminLogout\">REVOGAR ACESSO DESTE APARELHO</button></details>"]
]);
