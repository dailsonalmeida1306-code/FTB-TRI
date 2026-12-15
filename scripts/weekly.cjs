const fs = require('node:fs');
const path = require('node:path');
const root = process.argv[2] || 'site';
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const write = (name, value) => fs.writeFileSync(path.join(root, name), value);
const patch = (source, from, to) => {
  if (!source.includes(from)) throw Error('FTB semanal: ponto de integração ausente ' + from);
  return source.replace(from, to);
};

fs.mkdirSync(path.join(root, 'weekly'), { recursive: true });
for (const file of ['weekly.css', 'public.mjs', 'admin.mjs', 'api.mjs', 'mascot.webp', 'mascot-loop.webp', 'special.css', 'special-public.mjs', 'special-admin.mjs', 'the-best-acai.jpg', 'ponto-da-coxinha.jpg', 'otica-favorita.jpg']) {
  fs.copyFileSync('weekly/' + file, path.join(root, 'weekly', file));
}
const legacy = read('app.js');
const api = legacy.match(/^const API='([^']+)'/m)?.[1];
const key = legacy.match(/^const KEY='([^']+)'/m)?.[1];
if (!api || !key) throw Error('Configuração pública do Supabase ausente');
write('weekly/config.mjs', 'export const endpoint = ' + JSON.stringify(new URL('ftb-weekly', api).href) +
  ';\nexport const publicKey = ' + JSON.stringify(key) + ';\n');

const maintenance = fs.readFileSync('weekly/special-admin.html', 'utf8') + fs.readFileSync('weekly/admin.html', 'utf8');
let admin = read('admin/index.html');
admin = patch(admin, '<body data-portal="admin"', '<body class="weekly-admin" data-portal="admin"');
admin = patch(admin, '</head>', '<link rel="stylesheet" href="/weekly/weekly.css"><script type="module" src="/weekly/admin.mjs"></script><link rel="stylesheet" href="/weekly/special.css"><script type="module" src="/weekly/special-admin.mjs"></script></head>');
admin = patch(admin, '<div id="adminArea" hidden>', '<div id="adminArea" hidden>' + maintenance);
write('admin/index.html', patch(admin, '</body>', '<div id="specialPrint"></div></body>'));

// Account, password and device authorization remain on the existing portal.
// The weekly dashboard has its own state and needs no legacy event.
const refreshed = legacy.replace(/^async function refresh\(\)\{[^\n]+\}$/m, 'async function refresh(){render()}');
if (legacy === refreshed) throw Error('Rotina de eventos do portal não localizada');
write('app.js', refreshed);
fs.copyFileSync('weekly/index.html', path.join(root, 'index.html'));
