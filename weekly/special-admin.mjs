import { weeklyRequest } from './api.mjs';
import { endpoint } from './config.mjs';

const el = id => document.getElementById(id);
const panel = el('specialAdmin'), list = el('specialPeople'), status = el('specialAdminStatus');
const search = el('specialSearch'), toggle = el('specialToggle'), pdf = el('specialPdf');
const date = new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'});
let rows = [], opened, busy = false;
const authorized = () => admin?.approved && !!device?.secret;
const request = (action, data) => weeklyRequest(action,{...data,secret:device.secret},new URL('ftb-special',endpoint));

function cell(tag,text) {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
function render() {
  const query = search.value.trim().toLocaleLowerCase('pt-BR');
  const shown = rows.filter(row => [row.name,row.email].some(value => value.toLocaleLowerCase('pt-BR').includes(query)));
  list.replaceChildren(...shown.map(row => {
    const li = document.createElement('li');
    const info = document.createElement('div');
    info.append(cell('strong',row.name),cell('span',row.email),cell('small',date.format(new Date(row.registered_at))));
    const mark = cell('button',row.attended_at ? 'Presente ✓' : 'Marcar presença');
    mark.type = 'button';
    mark.setAttribute('aria-pressed',String(!!row.attended_at));
    mark.onclick = () => run(() => request('attendance',{id:row.id,present:!row.attended_at}));
    li.append(info,mark);
    return li;
  }));
  if (!shown.length) list.append(cell('li',query ? 'Nenhum resultado encontrado.' : 'Nenhuma inscrição ainda.'));
}
async function refresh() {
  const secret = device.secret;
  const collected = [];
  let result;
  do {
    result = await request('list',{offset:collected.length});
    if (!authorized() || secret !== device.secret) {
      rows = [];
      render();
      return;
    }
    collected.push(...result.rows);
  } while (result.rows.length && collected.length < result.total);
  rows = collected;
  opened = result.open;
  el('specialCount').textContent = result.total;
  toggle.textContent = opened ? 'Encerrar inscrições' : 'Abrir inscrições';
  el('specialState').textContent = opened ? 'Inscrições abertas' : 'Inscrições encerradas';
  render();
}
async function run(task) {
  if (busy || panel.hidden || !authorized()) return;
  busy = true;
  toggle.disabled = pdf.disabled = true;
  try {
    if (task) await task();
    await refresh();
    status.textContent = '';
  } catch (error) {
    if (error.status === 403) { rows = []; render(); }
    status.textContent = error.message;
  } finally { busy = false; toggle.disabled = pdf.disabled = false; }
}
const tabs = el('specialTabs');
for (const button of tabs.querySelectorAll('button')) {
  button.onclick = () => {
    const special = button.id === 'specialTab';
    panel.hidden = !special;
    el('weeklyAdmin').hidden = special;
    for (const tab of tabs.querySelectorAll('button')) tab.setAttribute('aria-pressed',String(tab === button));
    if (special) run();
  };
}
search.oninput = render;
toggle.onclick = () => run(() => request('open',{open:!opened}));
pdf.onclick = () => {
  if (!authorized()) return;
  const report = el('specialPrint');
  const table = document.createElement('table');
  const head = table.createTHead().insertRow();
  for (const heading of ['Nome completo','E-mail','Inscrição','Presença']) head.append(cell('th',heading));
  const tbody = table.createTBody();
  for (const row of rows) {
    const tr = tbody.insertRow();
    for (const value of [row.name,row.email,date.format(new Date(row.registered_at)),row.attended_at ? 'Presente' : '—']) tr.append(cell('td',value));
  }
  report.replaceChildren(cell('h1','Treinão de Natal FTB TRI'),cell('p',rows.length+' inscrições'),table);
  window.print();
};
window.addEventListener('afterprint',() => el('specialPrint').replaceChildren());
setInterval(() => { if (!document.hidden) run(); },5000);
