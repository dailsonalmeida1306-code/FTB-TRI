import { distanceMeters, timeSeconds, timeLabel, readStrava } from './metrics.mjs';

const el = id => document.getElementById(id);
const dialog = el('rankDialog');
const adminPortal = document.body.dataset.portal === 'admin';
const selector = el('rankTraining');
const message = el('rankMessage');
const submission = el('rankSubmit');
const photo = el('rankFile');
const preview = el('rankPreview');
const filter = el('rankFilter');
const statusLabel = {pending: 'Em validação', approved: 'Aprovada', rejected: 'Recusada'};
const marker = 'ftb-ranking-email';
let trainings = [], training = null, access = '', requestedEmail = '';
let boardOffset = 0, reviewOffset = 0, sending = false, editing = null;
let evidence = '', fileVersion = 0;
let loadOCR;

async function request(action, payload = {}) {
  const adminData = adminPortal && ['save_training', 'entries', 'evidence', 'review'].includes(action)
    ? { secret: device?.secret } : {};
  const response = await fetch(new URL('ftb-ranking', API), {
    method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...payload, ...adminData }),
    signal: AbortSignal.timeout(20000),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) throw Error(result?.error || 'Ranking indisponível. Tente novamente.');
  return result;
}

function action(task) {
  return async e => {
    e?.preventDefault();
    if (sending) return;
    sending = true;
    selector.disabled = filter.disabled = true;
    message.textContent = '';
    dialog.setAttribute('aria-busy', 'true');
    try { await task(); }
    catch (error) {
      message.textContent = error.name === 'TimeoutError' ? 'Tempo de resposta excedido. Tente novamente.' : error.message;
    } finally {
      sending = false;
      selector.disabled = filter.disabled = false;
      dialog.removeAttribute('aria-busy');
    }
  };
}

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function metricLabel(row) {
  const km = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 }).format(row.distance_m / 1000);
  return km + ' km · ' + timeLabel(row.duration_s) + ' · ' + timeLabel(row.pace_s) + '/km';
}

async function showBoard() {
  const { rows, more } = await request('board', { training: training.id, offset: boardOffset });
  if (!boardOffset) {
    el('rankPodium').replaceChildren();
    el('rankRows').replaceChildren();
    if (!rows.length) el('rankRows').append(element('li', '', 'Nenhuma atividade aprovada.'));
  }
  rows.forEach((row, index) => {
    const place = boardOffset + index + 1;
    const item = element('li');
    item.append(element('span', 'rank-place', place + 'º'),
      element('span', 'rank-name', row.athlete_name), element('span', 'rank-metrics', metricLabel(row)));
    el(place <= 3 ? 'rankPodium' : 'rankRows').append(item);
  });
  boardOffset += rows.length;
  el('rankMore').hidden = !more;
}

function clearPhoto() {
  fileVersion++;
  evidence = '';
  preview.hidden = true;
  preview.removeAttribute('src');
  submission.reset();
  el('rankSend').disabled = false;
  el('rankOCR').textContent = 'Confira os valores e ajuste os campos antes de enviar.';
}

function acceptsEntries(row) {
  const now = Date.now();
  return row.is_open && Date.parse(row.opens_at) <= now && (!row.closes_at || Date.parse(row.closes_at) > now);
}

async function showAthlete() {
  const open = acceptsEntries(training);
  el('rankAthlete').hidden = false;
  el('rankEmailForm').hidden = !!access;
  el('rankCodeForm').hidden = !!access || !requestedEmail;
  submission.hidden = true;
  el('rankMine').textContent = open ? 'Confirme seu e-mail cadastrado para enviar e acompanhar sua atividade.' : 'Envios encerrados ou ainda não abertos.';
  if (!access) return;
  let row;
  try { row = await request('mine', { training: training.id, access_token: access }); }
  catch (error) {
    access = '';
    el('rankEmailForm').hidden = false;
    throw error;
  }
  el('rankMine').textContent = row
    ? statusLabel[row.status] + ' · ' + metricLabel(row) +
      (open && row.status !== 'approved' ? '. Você pode substituir o envio.' : '')
    : open ? 'Envie o print da atividade para a organização validar.' : 'Envios encerrados ou ainda não abertos.';
  submission.hidden = !open || row?.status === 'approved';
}

function localDate(value) {
  const date = new Date(value);
  const parts = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(date);
  const byName = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return byName.year + '-' + byName.month + '-' + byName.day + 'T' + byName.hour + ':' + byName.minute;
}

function editTraining(row) {
  editing = row?.id ?? null;
  el('rankTrainingName').value = row?.title ?? '';
  el('rankOpenAt').value = localDate(row?.opens_at ?? Date.now());
  el('rankCloseAt').value = row?.closes_at ? localDate(row.closes_at) : '';
  el('rankIsOpen').checked = row?.is_open ?? false;
}

async function showReview() {
  const { rows, more } = await request('entries', { training: training.id, status: filter.value, offset: reviewOffset });
  const list = el('rankReviewRows');
  if (!reviewOffset) {
    list.replaceChildren();
    if (!rows.length) list.append(element('p', 'rank-note', 'Nenhuma atividade nesta situação.'));
  }
  for (const row of rows) {
    const item = element('article', 'rank-review');
    item.append(element('h4', '', row.athlete_name), element('span', 'rank-metrics', metricLabel(row)));
    const data = { entry: row.id, revision: row.revision };
    const proof = element('img');
    proof.alt = 'Print do Strava enviado para validação';
    proof.hidden = true;
    const show = element('button', '', 'Ver print');
    show.onclick = action(async () => {
      const result = await request('evidence', data);
      proof.src = 'data:image/jpeg;base64,' + result.evidence;
      proof.hidden = false;
      show.hidden = true;
      for (const button of item.querySelectorAll('[data-verdict]')) button.disabled = false;
    });
    item.append(show, proof);
    if (row.status === 'pending') {
      for (const [status, title] of [['approved', 'Aprovar'], ['rejected', 'Recusar']]) {
        const button = element('button', '', title);
        button.dataset.verdict = status;
        button.disabled = true;
        button.onclick = action(async () => {
          if (!confirm(title + ' esta atividade?')) return;
          await request('review', { ...data, status });
          boardOffset = reviewOffset = 0;
          await Promise.all([showBoard(), showReview()]);
          message.textContent = 'Atividade ' + statusLabel[status].toLowerCase() + '.';
        });
        item.append(button);
      }
    }
    list.append(item);
  }
  reviewOffset += rows.length;
  el('rankReviewMore').hidden = !more;
}

async function selectTraining() {
  training = trainings.find(row => row.id === selector.value) ?? null;
  boardOffset = reviewOffset = 0;
  clearPhoto();
  el('rankBoard').hidden = !training;
  el('rankAthlete').hidden = true;
  el('rankAdmin').hidden = !adminPortal;
  el('rankReviewPanel').hidden = !training;
  el('rankPodium').replaceChildren();
  el('rankRows').replaceChildren();
  el('rankReviewRows').replaceChildren();
  el('rankMore').hidden = el('rankReviewMore').hidden = true;
  if (adminPortal) editTraining(training);
  if (!training) {
    message.textContent = 'Nenhum treino disponível para este evento.';
    return;
  }
  await Promise.all([showBoard(), adminPortal ? showReview() : showAthlete()]);
}

async function refresh(preferred) {
  if (!event?.id) throw Error('Aguarde o carregamento do evento e tente novamente.');
  trainings = await request('trainings', { event: event.id });
  selector.replaceChildren(...trainings.map(row => new Option(row.title, row.id)));
  if (!trainings.length) selector.add(new Option('Nenhum treino', ''));
  if (trainings.some(row => row.id === preferred)) selector.value = preferred;
  await selectTraining();
}

el('rankLaunch').onclick = action(async () => {
  if (adminPortal && !admin?.approved) throw Error('Acesso ADM necessário.');
  if (!dialog.open) dialog.showModal();
  if (profile?.email && !el('rankEmail').value) el('rankEmail').value = profile.email;
  await refresh(training?.id);
});
el('rankClose').onclick = () => dialog.close();
if (!adminPortal) el('switch')?.addEventListener('click', () => {
  access = requestedEmail = '';
  el('rankEmail').value = el('rankCode').value = '';
  try { sessionStorage.removeItem(marker); } catch {}
  clearPhoto();
});
selector.onchange = action(selectTraining);
el('rankMore').onclick = action(showBoard);
filter.onchange = action(async () => {
  reviewOffset = 0;
  el('rankReviewRows').replaceChildren();
  el('rankReviewMore').hidden = true;
  await showReview();
});
el('rankReviewMore').onclick = action(showReview);
el('rankNew').onclick = () => { if (!sending) { editTraining(null); el('rankTrainingName').focus(); } };
el('rankTrainingForm').onsubmit = action(async () => {
  const local = value => value ? new Date(value + ':00-03:00').toISOString() : null;
  const saved = await request('save_training', {
    training: editing, event: event.id, title: el('rankTrainingName').value,
    opens_at: local(el('rankOpenAt').value), closes_at: local(el('rankCloseAt').value),
    is_open: el('rankIsOpen').checked,
  });
  await refresh(saved.id);
  message.textContent = 'Treino salvo.';
});

el('rankEmailForm').onsubmit = action(async () => {
  const email = el('rankEmail').value.trim().toLowerCase();
  await api('athlete_otp', { event: training.event_id, email });
  requestedEmail = email;
  try { sessionStorage.setItem(marker, String(Date.now())); } catch {}
  el('rankCodeForm').hidden = false;
  message.textContent = 'Se o cadastro estiver ativo, você receberá o acesso por e-mail.';
  el('rankCode').focus();
});
el('rankCodeForm').onsubmit = action(async () => {
  const code = el('rankCode');
  try {
    const response = await fetch(new URL('/auth/v1/verify', API), {
      method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: requestedEmail, token: code.value.trim(), type: 'email' }),
    });
    const result = await response.json();
    if (!response.ok || !result.access_token) throw Error('Código inválido ou expirado. Solicite outro acesso.');
    access = result.access_token;
    requestedEmail = '';
    try { sessionStorage.removeItem(marker); } catch {}
    await showAthlete();
  } finally { code.value = ''; }
});
window.addEventListener('ftb-ranking-auth', ({ detail }) => {
  if (adminPortal) return;
  try {
    const started = Number(sessionStorage.getItem(marker));
    if (!started || Date.now() - started > 3600000) return;
    sessionStorage.removeItem(marker);
  } catch { return; }
  access = detail;
  requestedEmail = '';
  el('rankLaunch').click();
});

async function compress(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 15 * 1024 * 1024) {
    throw Error('Escolha um print PNG, JPEG ou WebP de até 15 MB.');
  }
  const image = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  try {
    const ctx = canvas.getContext('2d', { alpha: false });
    for (const max of [1800, 1400, 1000, 750]) {
      const scale = Math.min(1, max / Math.max(image.width, image.height));
      canvas.width = Math.max(1, Math.round(image.width * scale));
      canvas.height = Math.max(1, Math.round(image.height * scale));
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL('image/jpeg', 0.86);
      if (url.startsWith('data:image/jpeg;base64,') && url.length <= 1398127) return { url, canvas };
    }
    throw Error('Não foi possível reduzir o tamanho do print.');
  } finally { image.close(); }
}

function ocrLibrary() {
  loadOCR ??= new Promise((resolve, reject) => {
    const script = element('script');
    script.src = '/ranking/ocr/tesseract.min.js';
    script.onload = () => resolve(window.Tesseract);
    script.onerror = () => { loadOCR = undefined; script.remove(); reject(Error('OCR indisponível.')); };
    document.head.append(script);
  });
  return loadOCR;
}

photo.onchange = async () => {
  const version = ++fileVersion;
  const file = photo.files[0];
  const info = el('rankOCR');
  const button = el('rankSend');
  evidence = '';
  preview.hidden = true;
  preview.removeAttribute('src');
  if (!file) {
    button.disabled = false;
    info.textContent = 'Selecione um print para continuar.';
    return;
  }
  button.disabled = true;
  info.textContent = 'Preparando o print…';
  const fields = { distance: el('rankDistance'), duration: el('rankDuration'), pace: el('rankPace') };
  for (const field of Object.values(fields)) field.value = '';
  let worker;
  try {
    const { url, canvas } = await compress(file);
    if (version !== fileVersion) return;
    evidence = url.split(',')[1];
    preview.src = url;
    preview.hidden = false;
    button.disabled = false;
    info.textContent = 'Lendo o print… Você já pode preencher os campos.';
    const ocr = await ocrLibrary();
    if (version !== fileVersion) return;
    worker = await ocr.createWorker(['por', 'eng'], 1, {
      workerPath: '/ranking/ocr/worker.min.js', corePath: '/ranking/ocr', langPath: '/ranking/ocr',
      workerBlobURL: false,
    });
    if (version !== fileVersion) return;
    const result = await worker.recognize(canvas);
    if (version !== fileVersion) return;
    const read = readStrava(result.data.text);
    for (const [key, field] of Object.entries(fields)) if (!field.value) field.value = read[key];
    if (!fields.pace.value) {
      const distance = distanceMeters(fields.distance.value);
      const duration = timeSeconds(fields.duration.value);
      if (distance && duration) {
        const estimate = Math.round(duration / (distance / 1000));
        if (estimate >= 1 && estimate <= 36000) {
          fields.pace.value = timeLabel(estimate);
          info.textContent = 'Pace calculado pela distância e pelo tempo. Confira os valores antes de enviar.';
          return;
        }
      }
    }
    info.textContent = 'Confira os valores lidos e preencha os campos em branco.';
  } catch (error) {
    if (version !== fileVersion) return;
    info.textContent = evidence ? 'OCR indisponível. Preencha os campos manualmente.' : error.message;
    button.disabled = false;
  } finally { if (worker) await worker.terminate(); }
};

submission.onsubmit = action(async () => {
  const distance = distanceMeters(el('rankDistance').value);
  const duration = timeSeconds(el('rankDuration').value);
  const pace = timeSeconds(el('rankPace').value);
  if (!evidence || !distance || !duration || !pace || pace > 36000) {
    throw Error('Confira o print, a distância, o tempo e o pace.');
  }
  await request('submit', { training: training.id, access_token: access, distance, duration, pace, evidence });
  clearPhoto();
  await showAthlete();
  message.textContent = 'Atividade enviada para validação.';
});
