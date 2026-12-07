const fs = require('node:fs');
const path = require('node:path');
const root = process.argv[2] || 'site';
const vendor = path.join(root, 'ranking', 'ocr');
fs.mkdirSync(vendor, { recursive: true });
for (const file of ['app.mjs', 'metrics.mjs', 'evolution.mjs', 'ranking.css']) {
  fs.copyFileSync('ranking/' + file, path.join(root, 'ranking', file));
}
for (const file of ['tesseract.min.js', 'worker.min.js', 'tesseract.min.js.LICENSE.txt', 'worker.min.js.LICENSE.txt']) {
  fs.copyFileSync('node_modules/tesseract.js/dist/' + file, path.join(vendor, file));
}
for (const file of fs.readdirSync('node_modules/tesseract.js-core').filter(file => /-lstm\.wasm(?:\.js)?$/.test(file) || file === 'LICENSE')) {
  fs.copyFileSync('node_modules/tesseract.js-core/' + file, path.join(vendor, file));
}
for (const language of ['eng', 'por']) {
  const file = language + '.traineddata.gz';
  fs.copyFileSync('node_modules/@tesseract.js-data/' + language + '/4.0.0_best_int/' + file, path.join(vendor, file));
}
function edit(file, original, updated) {
  const full = path.join(root, file);
  const content = fs.readFileSync(full, 'utf8');
  if (!content.includes(original)) throw Error('Ranking: ponto de integração ausente em ' + file);
  fs.writeFileSync(full, content.replace(original, updated));
}
const dialog = fs.readFileSync('ranking/dialog.html', 'utf8');
for (const file of ['index.html', 'admin/index.html']) {
  edit(file, '</head>', '<link rel="stylesheet" href="/ranking/ranking.css"><script type="module" src="/ranking/app.mjs"></script></head>');
  edit(file, '</body>', dialog + '</body>');
}
const button = '<button type="button" class="rank-launch" id="rankLaunch">Fiscalizar ranking</button>';
edit('admin/index.html', '<div class="panel admin-module-ftb" id="eventControlsFTB">', button + '<div class="panel admin-module-ftb" id="eventControlsFTB">');
edit('_headers', "script-src 'self';", "script-src 'self' 'wasm-unsafe-eval'; worker-src 'self';");
