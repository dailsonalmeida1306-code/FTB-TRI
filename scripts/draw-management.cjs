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
