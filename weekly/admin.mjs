import { weeklyRequest, drawAge, drawWindow, ticketExpiry } from './api.mjs';

const el = id => document.getElementById(id);
const button = el('weeklyDraw'), panel = el('weeklyAdmin'), status = el('weeklyAdminStatus');
const security = el('weeklySecurity'), account = el('adminAccountFTB');
let state, pending = false, requestId, syncRequest = false;
let snapshotAt = 0;
function display(result) {
  state = result;
  snapshotAt = performance.now();
  el('weeklyRegistered').textContent = result.registered;
  el('weeklyAvailable').textContent = result.available;
  el('weeklyLast').textContent = result.winner?.ticket ?? '—';
  update();
}
function update() {
  const running = state?.draw && drawAge(state) + performance.now() - snapshotAt < drawWindow;
  button.disabled = pending || running || !state?.draw_open || !state?.available;
  if (running) status.textContent = 'Sorteio em andamento…';
  else if (!state?.draw_open) status.textContent = ticketExpiry(state?.server_time) === Date.UTC(2026, 11, 21, 3)
    ? 'Nesta semana, o sorteio será no domingo, 20/12, no horário de Belém.'
    : 'Os sorteios ocorrem na sexta-feira, no horário de Belém.';
  else status.textContent = state.available ? '' : 'Nenhum participante disponível.';
}
async function sync() {
  if (!admin?.approved || !device?.secret || syncRequest || pending) return;
  syncRequest = true;
  try { display(await weeklyRequest('admin_state', { secret: device.secret })); }
  catch (error) { button.disabled = true; status.textContent = error.message; }
  finally { syncRequest = false; }
}
button.onclick = async () => {
  if (pending || button.disabled || !admin?.approved || !device?.secret) return;
  pending = true;
  button.disabled = true;
  status.textContent = 'Confirmando sorteio…';
  requestId ??= crypto.randomUUID();
  try {
    display(await weeklyRequest('draw', { secret: device.secret, id: requestId }));
    requestId = undefined;
  } catch (error) {
    if (error.status) requestId = undefined;
    status.textContent = error.message;
  } finally { pending = false; }
};
security.onclick = () => {
  const open = security.getAttribute('aria-expanded') !== 'true';
  security.setAttribute('aria-expanded', String(open));
  account.classList.toggle('weekly-security-open', open);
  if (open) account.scrollIntoView({ block: 'start' });
};
new MutationObserver(sync).observe(document.body, { attributes: true, attributeFilter: ['data-authorized'] });
setInterval(sync, 1200);
sync();
