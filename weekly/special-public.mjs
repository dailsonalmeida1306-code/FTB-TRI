import { weeklyRequest } from './api.mjs';
import { endpoint } from './config.mjs';

const dialog = document.querySelector('#specialDialog');
const form = document.querySelector('#specialForm');
const feedback = document.querySelector('#specialFeedback');
const join = document.querySelector('#specialJoin');
const status = document.querySelector('#specialStatus');
const send = form.querySelector('[type=submit]');
const request = (action, data) => weeklyRequest(action, data, new URL('ftb-special', endpoint));

async function refresh() {
  try {
    const {open} = await request('state');
    join.disabled = !open;
    status.textContent = open ? '' : 'Inscrições encerradas.';
  } catch { status.textContent = 'Inscrições temporariamente indisponíveis.'; }
}
join.onclick = () => {
  form.hidden = false;
  feedback.replaceChildren();
  dialog.showModal();
};
document.querySelector('#specialClose').onclick = () => dialog.close();
form.onsubmit = async event => {
  event.preventDefault();
  if (send.disabled) return;
  send.disabled = true;
  feedback.replaceChildren();
  try {
    const data = await request('register', Object.fromEntries(new FormData(form)));
    const title = document.createElement('strong');
    title.textContent = data.duplicate ? 'Sua inscrição já está confirmada!' : 'Inscrição confirmada!';
    feedback.append(title);
    if (!data.duplicate) {
      const note = document.createElement('p');
      note.textContent = 'Você está dentro do nosso Treinão de Natal. Esperamos por você no domingo, às 6h da manhã!';
      feedback.append(note);
    }
    if (Number.isSafeInteger(data.ticket) && data.ticket > 0) {
      const ticket = document.createElement('p');
      ticket.className = 'weekly-ticket';
      const number = document.createElement('strong');
      number.textContent = String(data.ticket);
      ticket.append('Seu número do sorteio', number);
      feedback.append(ticket);
      document.dispatchEvent(new CustomEvent('ftb-weekly-ticket', {
        detail: {number:data.ticket, serverTime:data.server_time},
      }));
    }
    form.reset();
    form.hidden = true;
  } catch (error) { feedback.textContent = error.message; }
  finally { send.disabled = false; }
};
setInterval(refresh,10000);
refresh();
