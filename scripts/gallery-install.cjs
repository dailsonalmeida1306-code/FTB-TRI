const fs=require('node:fs');
const root=process.argv[2]||'site';
const read=f=>fs.readFileSync(root+'/'+f,'utf8');
const write=(f,s)=>fs.writeFileSync(root+'/'+f,s);
const version=(process.env.COMMIT_REF||'local').slice(0,12);
let html=read('index.html');
const photos=[
 ['ftb-08.webp','Retrato esportivo com painel da FTB'],
 ['ftb-05.webp','Atleta caminhando em direção à equipe'],
 ['ftb-03.webp','Registro de atleta com iluminação vermelha'],
 ['ftb-07.webp','Retrato com uniforme da FTB TRI'],
 ['ftb-06.webp','Retrato de três integrantes da equipe'],
 ['ftb-01.webp','Atleta em meio à comunidade durante evento noturno'],
 ['ftb-04.webp','Comunidade reunida com bandeiras e luzes vermelhas'],
 ['ftb-02.webp','Atleta e equipe reunida em evento noturno']
];
const gallery=photos.map(([file,alt])=>{
 if(!fs.existsSync(root+'/fotos/'+file))throw Error('Foto ausente: '+file);
 return '<button type="button" class="gallery-photo" aria-label="Ampliar: '+alt+'"><img src="fotos/'+file+'?v='+version+'" alt="'+alt+'" loading="lazy" decoding="async"></button>';
}).join('');
const target=/<div id="communityGallery"[^>]*><\/div>/;
if(!target.test(html))throw Error('Galeria original não localizada');
html=html.replace(target,'<div id="communityGallery" class="community-gallery" aria-label="Oito fotos oficiais da FTB TRI">'+gallery+'</div>');
html=html.replace('Deslize para ver mais momentos.','8 fotos oficiais · Toque para ampliar.');
html=html.replace('</head>','<link rel="manifest" href="/manifest.webmanifest"><link rel="icon" type="image/png" href="/icons/ftb-192.png"><link rel="apple-touch-icon" sizes="180x180" href="/icons/ftb-180.png"><meta name="apple-mobile-web-app-title" content="FTB TRI"><meta name="apple-mobile-web-app-capable" content="yes"></head>');
html=html.replace(/(src|href)="(app\.js|community\.js|style\.css|fotos\/ftb-\d+\.webp)(?:\?v=[^"]*)?"/g,(_,attr,file)=>attr+'="'+file+'?v='+version+'"');
write('index.html',html);
let js=read('community.js');
const start=js.indexOf(' [7,5,2,6,4,0,3,1].forEach(i=>');
const end=js.indexOf(' document.getElementById("closePhoto")',start);
if(start<0||end<0)throw Error('Trecho da galeria não localizado');
js=js.slice(0,start)+' gallery.querySelectorAll(".gallery-photo").forEach(b=>{const im=b.querySelector("img");b.addEventListener("click",()=>{full.src=im.src;full.alt=im.alt;if(dialog.showModal)dialog.showModal();else window.open(im.src,"_blank","noopener")});});\n'+js.slice(end);
js=js.replace('im.src="fotos/"+file;','im.src="fotos/"+file+"?v='+version+'";');
write('community.js',js);
write('style.css',read('style.css')+'\n.community-gallery{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px;overflow:visible;scroll-snap-type:none}.gallery-photo{width:100%;min-width:0;aspect-ratio:4/5;display:block}.gallery-photo img{width:100%;height:100%;object-fit:cover}@media(min-width:720px){.community-gallery{grid-template-columns:repeat(4,minmax(0,1fr))}}\n');
write('manifest.webmanifest',JSON.stringify({id:"/",name:"FTB TRI",short_name:"FTB TRI",lang:"pt-BR",start_url:"/",scope:"/",display:"standalone",background_color:"#101011",theme_color:"#101011",icons:[{src:"/icons/ftb-192.png",sizes:"192x192",type:"image/png",purpose:"any"},{src:"/icons/ftb-512.png",sizes:"512x512",type:"image/png",purpose:"any"},{src:"/icons/ftb-512.png",sizes:"512x512",type:"image/png",purpose:"maskable"}]},null,2));
