const fs = require('node:fs');
const path = require('node:path');
const root = process.argv[2] || 'site';
const file = path.join(root, 'versao.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const commit = process.env.COMMIT_REF;
if (!commit || !/^[a-f0-9]{40}$/.test(commit)) throw Error('COMMIT_REF inválido');
fs.writeFileSync(file, JSON.stringify({...data, commit}) + '\n');
