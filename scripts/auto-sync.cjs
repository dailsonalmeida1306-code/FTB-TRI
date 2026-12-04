const fs=require('node:fs');
const root=process.argv[2]||'site';
const commit=process.env.COMMIT_REF;
if(!commit||!/^[a-f0-9]{40}$/.test(commit))throw Error('Commit de publicação ausente');
const read=f=>fs.readFileSync(root+'/'+f,'utf8');
const write=(f,s)=>fs.writeFileSync(root+'/'+f,s);
let headers=read('_headers');
const csp='connect-src https://zrudhtehxdmmlnkaorsn.supabase.co';
if(!headers.includes(csp))throw Error('Política de rede não localizada');
write('_headers',headers.replace(csp,"connect-src 'self' https://zrudhtehxdmmlnkaorsn.supabase.co"));
let html=read('index.html');
html=html.replace('</head>','<meta name="ftb-build" content="'+commit+'"></head>');
html=html.replace('FTB TRI · EVENTOS &amp; SORTEIOS</footer>','FTB TRI · EVENTOS &amp; SORTEIOS <span id="ftbUpdateStatus" aria-live="polite">· Versão '+commit.slice(0,7)+'</span></footer>');
write('index.html',html);
let js=read('app.js');
const prior="setInterval(()=>{if(!busy&&!spinning&&document.visibilityState==='visible'&&page==='draw')run(refresh)()},15000);";
if(!js.includes(prior))throw Error('Atualização anterior não localizada');
js=js.replace(prior,'');
js+=String.raw`
/* Sincronização de versões e dados sem perder autorizações ou formulários. */
(()=>{
 const current=document.querySelector('meta[name="ftb-build"]')?.content;
 const status=$('ftbUpdateStatus');
 let checking=false,pendingVersion=null,lastRefresh=0;
 const editable=()=>Array.from(document.querySelectorAll('form input,form textarea,form select')).some(el=>el.getClientRects().length&&(el===document.activeElement||(el.type==='checkbox'||el.type==='radio'?el.checked!==el.defaultChecked:el.value!==(el.defaultValue??''))));
 const safe=()=>!busy&&!spinning&&!document.querySelector('dialog[open]')&&!editable()&&document.visibilityState==='visible';
 function reloadIfSafe(){
   if(!pendingVersion||!safe())return false;
   try{sessionStorage.setItem('ftb-return-page',page);sessionStorage.setItem('ftb-return-scroll',String(window.scrollY));}catch{}
   status.textContent='· Aplicando atualização…';
   location.reload();
   return true;
 }
 try{
  const previous=sessionStorage.getItem('ftb-return-page');
  const scroll=Number(sessionStorage.getItem('ftb-return-scroll')||0);
  sessionStorage.removeItem('ftb-return-page');sessionStorage.removeItem('ftb-return-scroll');
  if(!qr&&['athlete','admin','draw'].includes(previous)){show(previous);requestAnimationFrame(()=>window.scrollTo(0,scroll));}
 }catch{}
 async function checkVersion(){
  if(checking||document.hidden||!current)return;
  if(reloadIfSafe())return;
  checking=true;
  try{
   const response=await fetch('/versao.json?t='+Date.now(),{cache:'no-store',credentials:'same-origin'});
   if(!response.ok)return;
   const v=await response.json();
   if(/^[a-f0-9]{40}$/.test(v.commit||'')&&v.commit!==current){
    pendingVersion=v.commit;
    status.textContent='· Atualização disponível; será aplicada ao concluir a operação.';
    reloadIfSafe();
   }
  }catch{}finally{checking=false}
 }
 async function refreshData(){
  if(!safe()||Date.now()-lastRefresh<14000||pendingVersion)return;
  lastRefresh=Date.now();busy=true;
  try{await refresh()}catch{}finally{busy=false;render();reloadIfSafe()}
 }
 function sync(){checkVersion();refreshData()}
 window.addEventListener('focus',sync);
 window.addEventListener('online',sync);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
 window.addEventListener('pageshow',sync);
 setInterval(checkVersion,30000);
 setInterval(refreshData,15000);
 setInterval(reloadIfSafe,3000);
 setTimeout(sync,1500);
})();
`;
write('app.js',js);
