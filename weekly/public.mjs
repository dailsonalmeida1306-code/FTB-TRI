import { weeklyRequest, drawAge, drawWindow, ticketExpiry } from './api.mjs';

const el = id => document.getElementById(id);
const scene = el('weeklyScene'), animation = el('weeklyAnimation'), ball = el('weeklyBall');
const form = el('weeklyRegistrationForm'), modal = el('weeklyRegistration');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const ticketKey = 'ftb-weekly-ticket-v1';
let currentDraw, currentWinner, initialized = false, timer, state, ticket;
try { ticket = JSON.parse(localStorage.getItem(ticketKey)); } catch {}

function saveTicket(number, serverTime) {
  ticket = { number, expires: ticketExpiry(serverTime) };
  try { localStorage.setItem(ticketKey, JSON.stringify(ticket)); } catch {}
  if (state) renderTicket();
}

document.addEventListener('ftb-weekly-ticket', event => {
  const {number, serverTime} = event.detail;
  if (Number.isSafeInteger(number) && number > 0) saveTicket(number, serverTime);
});

function renderTicket() {
  const expires = ticketExpiry(state.server_time);
  // Preserve tickets saved before this week's draw moved to Sunday.
  if (ticket?.expires === Date.UTC(2026, 11, 19, 3) && expires === Date.UTC(2026, 11, 21, 3)) {
    ticket.expires = expires;
    try { localStorage.setItem(ticketKey, JSON.stringify(ticket)); } catch {}
  }
  if (ticket && (!Number.isSafeInteger(ticket.number) || ticket.number < 1 ||
      !Number.isFinite(expires) || ticket.expires !== expires || Date.parse(state.server_time) >= expires)) {
    ticket = undefined;
    try { localStorage.removeItem(ticketKey); } catch {}
  }
  el('weeklyPersonalTicket').hidden = !ticket;
  el('weeklyPersonalNumber').textContent = ticket?.number ?? '';
  el('weeklyJoin').hidden = !state.registration_open || !!ticket;
}

function celebrate() {
  if (reduced.matches || document.hidden) return;
  const layer = el('weeklyConfetti');
  const pieces = Array.from({ length: 22 }, (_, i) => {
    const part = document.createElement('i');
    part.style.setProperty('--left', (i * 41 % 100) + '%');
    part.style.setProperty('--fall', (750 + i * 151 % 950) + 'ms');
    part.style.setProperty('--angle', (i * 71 % 360) + 'deg');
    part.style.setProperty('--color', ['#ff2d4a', '#fff', '#ffacb5'][i % 3]);
    return part;
  });
  layer.replaceChildren(...pieces);
  setTimeout(() => layer.replaceChildren(), 1800);
}

function render(nextState) {
  state = nextState;
  renderTicket();
  if (!state.registration_open && modal.open) modal.close();
  const age = drawAge(state);
  const playing = age < drawWindow && state.draw?.id !== state.winner?.id;
  if (playing && currentDraw !== state.draw.id) {
    currentDraw = state.draw.id;
    ball.textContent = '';
    scene.style.setProperty('--elapsed', Math.max(-1000, age) * -1 + 'ms');
    scene.classList.add('weekly-playing');
    if (!reduced.matches) {
      if (animation.complete && animation.naturalWidth) scene.classList.add('weekly-motion-ready');
      else animation.src = '/weekly/mascot-loop.webp';
    }
  }
  if (!playing) scene.classList.remove('weekly-playing', 'weekly-motion-ready');
  el('weeklyCaption').textContent = playing ? 'SORTEIO EM ANDAMENTO' : 'NÚMERO SORTEADO';
  const winner = state.winner;
  if ((winner?.id ?? null) !== currentWinner) {
    const animate = initialized && winner && winner.id === currentDraw;
    currentWinner = winner?.id ?? null;
    el('weeklyNumber').textContent = winner?.ticket ?? '—';
    el('weeklyWinner').textContent = winner?.name ?? '';
    if (animate) {
      ball.textContent = winner.ticket;
      scene.classList.add('weekly-reveal');
      setTimeout(() => scene.classList.remove('weekly-reveal'), 1300);
      celebrate();
    }
  }
  initialized = true;
}

animation.onload = () => {
  if (scene.classList.contains('weekly-playing')) scene.classList.add('weekly-motion-ready');
};
animation.onerror = () => scene.classList.remove('weekly-motion-ready');

async function sync() {
  clearTimeout(timer);
  try {
    render(await weeklyRequest('state'));
  } catch {
    el('weeklyCaption').textContent = 'RECONECTANDO AO SORTEIO';
  } finally { timer = setTimeout(sync, document.hidden ? 8000 : 1100); }
}

el('weeklyJoin').onclick = () => modal.showModal();
el('weeklyRegistrationClose').onclick = () => modal.close();
form.onsubmit = async event => {
  event.preventDefault();
  const submit = form.querySelector('[type=submit]');
  if (submit.disabled) return;
  const fields = new FormData(form), error = el('weeklyRegistrationError');
  error.textContent = '';
  submit.disabled = true;
  try {
    const number = await weeklyRequest('register', { name: fields.get('name'), email: fields.get('email'), consent: fields.has('consent') });
    saveTicket(number, state.server_time);
    form.reset();
    modal.close();
  } catch (failure) { error.textContent = failure.message; }
  finally { submit.disabled = false; }
};
sync();
