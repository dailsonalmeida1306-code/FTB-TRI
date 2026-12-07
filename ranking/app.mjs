import { distanceMeters, timeSeconds, timeLabel, readStrava, activityDay, validDate, consistent } from './metrics.mjs';

const el = id => document.getElementById(id);
const dialog = el('rankDialog');
const adminPortal = document.body.dataset.portal === 'admin';
const message = el('rankMessage');
const photo = el('rankFile');
const preview = el('rankPreview');
const correction = el('rankSubmit');
const ocrStatus = el('rankOCR');
const marker = 'ftb-ranking-email';
const sessionKey = 'ftb-ranking-session';
const inputs = { distance: el('rankDistance'), duration: el('rankDuration'),
  pace: el('rankPace'), date: el('rankDate') };
let access = '', requestedEmail = '', evidence = '', loadOCR;
let busyRank = false, authVersion = 0, boardOffset = 0, ownOffset = 0, totalsOffset = 0, historyOffset = 0;

if (!adminPortal) {
  try { access = sessionStorage.getItem(sessionKey) || ''; } catch {}
}

function setAccess(token) {
  access = token;
  authVersion++;
  try {
    if (token) sessionStorage.setItem(sessionKey, token);
    else sessionStorage.removeItem(sessionKey);
  } catch {}
}

async function request(action, payload = {}) {
  const adminData = adminPortal ? { secret: device?.secret } : {};
  const response = await fetch(new URL('ftb-ranking', API), {
    method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ action, ...payload, ...adminData }),
    signal: AbortSignal.timeout(20000),
  });
  const result = await response.json().catch(() => null);
  if (!response.ok) {
    const error = Error(result?.error || 'Ranking indisponível. Tente novamente.');
    error.status = response.status;
    throw error;
  }
  return result;
}

function describe(error) {
  return error.name === 'TimeoutError' ? 'Tempo de resposta excedido. Tente novamente.' : error.message;
}

function action(task) {
  return async e => {
    e?.preventDefault();
    if (busyRank) return;
    busyRank = true;
    message.textContent = '';
    dialog.setAttribute('aria-busy', 'true');
    photo.disabled = true;
    try { await task(); }
    catch (error) { message.textContent = describe(error); }
    finally {
      busyRank = false;
      photo.disabled = false;
      dialog.removeAttribute('aria-busy');
    }
  };
}

function element(tag, className, value) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (value !== undefined) node.textContent = value;
  return node;
}

const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 3 });
const km = meters => decimal.format(meters / 1000) + ' km';

function label(row) {
  return km(row.distance_m) + ' · ' + timeLabel(row.duration_s) + ' · ' + timeLabel(row.pace_s) + '/km';
}

function dateLabel(date) {
  return date?.split('-').reverse().join('/') || 'Data da atividade indisponível';
}

function resetFile() {
  evidence = '';
  preview.hidden = true;
  preview.removeAttribute('src');
  photo.value = '';
  correction.reset();
  correction.hidden = true;
  ocrStatus.textContent = '';
}

function syncAthlete() {
  el('rankUpload').hidden = !access;
  el('rankEmailForm').hidden = !!access;
  el('rankCodeForm').hidden = !!access || !requestedEmail;
  el('rankHistory').hidden = !access;
}

function clearAccess() {
  setAccess('');
  requestedEmail = '';
  el('rankEmail').value = el('rankCode').value = '';
  el('rankMine').textContent = '';
  el('rankMine').hidden = true;
  el('rankOwnRows').replaceChildren();
  el('rankPodium').replaceChildren();
  el('rankRows').replaceChildren();
  try { sessionStorage.removeItem(marker); } catch {}
  resetFile();
  syncAthlete();
}

async function showBoard(reset = false) {
  const version = authVersion;
  const offset = reset ? 0 : boardOffset;
  let result;
  try {
    result = await request('board', { offset, access_token: access || undefined });
  } catch (error) {
    if (!access || ![401, 403].includes(error.status)) throw error;
    clearAccess();
    await showBoard(true);
    message.textContent = describe(error);
    return;
  }
  if (version !== authVersion) return;
  const { rows, more, self, name } = result;
  const podium = el('rankPodium'), list = el('rankRows'), mine = el('rankMine');
  if (!offset) {
    podium.replaceChildren();
    list.replaceChildren();
    if (!rows.length) list.append(element('li', '', 'Nenhuma atividade registrada.'));
  }
  for (const row of rows) {
    const item = element('li', row.self ? 'rank-self' : '');
    item.append(element('span', 'rank-place', row.position + 'º'),
      element('span', 'rank-name', row.label), element('span', 'rank-metrics', km(row.distance_m)));
    (row.position <= 3 ? podium : list).append(item);
  }
  mine.hidden = !name;
  mine.textContent = name ? self ? 'Você · ' + name + ' · ' + self.position + 'º lugar · ' + km(self.distance_m)
    : 'Você · ' + name + ' · Nenhuma atividade registrada' : '';
  boardOffset = offset + rows.length;
  el('rankMore').hidden = !more;
}

async function showOwn(reset = false) {
  if (!access) return;
  const version = authVersion, offset = reset ? 0 : ownOffset;
  const { rows, more } = await request('mine', { access_token: access, offset });
  if (version !== authVersion) return;
  const list = el('rankOwnRows');
  if (!offset) {
    list.replaceChildren();
    if (!rows.length) list.append(element('li', '', 'Nenhuma atividade registrada.'));
  }
  for (const row of rows) {
    const item = element('li');
    item.append(element('strong', '', dateLabel(row.activity_date)), element('span', 'rank-metrics', label(row)));
    list.append(item);
  }
  ownOffset = offset + rows.length;
  el('rankOwnMore').hidden = !more;
}

async function showTotals(reset = false) {
  const offset = reset ? 0 : totalsOffset;
  const result = await request('admin_totals', { offset });
  const list = el('rankTotals');
  if (!offset) list.replaceChildren();
  el('rankTotal').textContent = km(result.distance_m) + ' no total · ' + result.activities + ' atividades';
  for (const row of result.rows) {
    const item = element('li');
    item.append(element('strong', '', row.athlete_name),
      element('span', 'rank-metrics', km(row.distance_m) + ' · ' + row.activities + ' atividades'));
    list.append(item);
  }
  totalsOffset = offset + result.rows.length;
  el('rankTotalsMore').hidden = !result.more;
}

function validated(distanceField, durationField, paceField, dateField) {
  const distance = distanceMeters(distanceField);
  const duration = timeSeconds(durationField);
  const pace = timeSeconds(paceField);
  if (!validDate(dateField) || !consistent(distance, duration, pace)) {
    throw Error('Confira a data e se a distância, o tempo e o pace são compatíveis.');
  }
  return { distance, duration, pace, date: dateField };
}

function editForm(row, identifying) {
  const form = element('form', 'rank-fields rank-edit');
  for (const [title, name, type, value] of [
    ['Distância (km)', 'distance', 'text', String(row.distance_m / 1000).replace('.', ',')],
    ['Tempo', 'duration', 'text', timeLabel(row.duration_s)], ['Pace (/km)', 'pace', 'text', timeLabel(row.pace_s)],
    ['Data', 'date', 'date', row.activity_date || ''],
  ]) {
    const label = element('label', '', title);
    const input = element('input');
    input.name = name;
    input.type = type;
    input.required = true;
    input.value = value;
    if (type === 'date') input.max = activityDay();
    if (name === 'distance') input.inputMode = 'decimal';
    label.append(input);
    form.append(label);
  }
  form.append(element('button', 'primary', 'Salvar correção'));
  form.onsubmit = action(async () => {
    const formData = new FormData(form);
    const payload = validated(formData.get('distance'), formData.get('duration'), formData.get('pace'), formData.get('date'));
    await request('edit', { ...identifying, ...payload });
    await Promise.all([showTotals(true), showHistory(true)]);
    message.textContent = 'Atividade corrigida. Classificação atualizada.';
  });
  return form;
}

async function showHistory(reset = false) {
  const offset = reset ? 0 : historyOffset;
  const { rows, more } = await request('admin_history', { offset });
  const list = el('rankReviewRows');
  if (!offset) {
    list.replaceChildren();
    if (!rows.length) list.append(element('p', 'rank-note', 'Nenhuma atividade registrada.'));
  }
  for (const row of rows) {
    const item = element('article', 'rank-review');
    const state = row.deleted_at ? 'Excluída' : row.legacy_status && row.legacy_status !== 'approved'
      ? 'Histórico do ranking anterior · Fora da classificação' : 'Contabilizada';
    item.append(element('h4', '', row.athlete_name), element('span', 'rank-metrics', label(row)),
      element('p', 'rank-note', dateLabel(row.activity_date) + ' · ' + state));
    const keys = { entry: row.id, revision: row.revision };
    const proof = element('img');
    proof.alt = 'Print do Strava enviado pelo atleta';
    proof.hidden = true;
    const show = element('button', '', 'Ver print');
    show.onclick = action(async () => {
      const result = await request('evidence', keys);
      proof.src = 'data:image/jpeg;base64,' + result.evidence;
      proof.hidden = false;
      show.hidden = true;
    });
    item.append(show, proof);
    if (!row.deleted_at) {
      const edit = element('button', '', 'Corrigir atividade');
      const remove = element('button', '', 'Excluir atividade');
      edit.onclick = () => {
        if (busyRank || item.querySelector('form')) return;
        item.append(editForm(row, keys));
        item.querySelector('input').focus();
      };
      remove.onclick = action(async () => {
        if (!confirm('Excluir esta atividade da classificação?')) return;
        await request('delete', keys);
        await Promise.all([showTotals(true), showHistory(true)]);
        message.textContent = 'Atividade excluída. Classificação atualizada.';
      });
      item.append(edit, remove);
    }
    list.append(item);
  }
  historyOffset = offset + rows.length;
  el('rankReviewMore').hidden = !more;
}

const openRanking = action(async () => {
  if (adminPortal && !admin?.approved) return;
  if (!dialog.open) dialog.showModal();
  if (adminPortal) {
    el('rankAdmin').hidden = false;
    await Promise.all([showTotals(true), showHistory(true)]);
    return;
  }
  el('rankAthlete').hidden = el('rankBoard').hidden = false;
  if (profile?.email && !el('rankEmail').value) el('rankEmail').value = profile.email;
  syncAthlete();
  await showBoard(true);
  await showOwn(true);
});

if (adminPortal) el('rankLaunch').onclick = openRanking;
else document.addEventListener('ftb-ranking-open', openRanking);
el('rankClose').onclick = () => dialog.close();
if (!adminPortal) el('switch')?.addEventListener('click', clearAccess);
el('rankMore').onclick = action(() => showBoard());
el('rankOwnMore').onclick = action(() => showOwn());
el('rankTotalsMore').onclick = action(() => showTotals());
el('rankReviewMore').onclick = action(() => showHistory());
setInterval(() => {
  if (adminPortal || !dialog.open || document.hidden || busyRank || boardOffset > 50) return;
  busyRank = true;
  showBoard(true).catch(() => {}).finally(() => { busyRank = false; });
}, 30000);

el('rankEmailForm').onsubmit = action(async () => {
  const email = el('rankEmail').value.trim().toLowerCase();
  try { sessionStorage.setItem(marker, String(Date.now())); } catch {}
  await request('rank_otp', { email });
  requestedEmail = email;
  syncAthlete();
  message.textContent = 'Se há um cadastro com este e-mail, você receberá o acesso.';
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
    try { sessionStorage.removeItem(marker); } catch {}
    setAccess(result.access_token);
    requestedEmail = '';
    await showBoard(true);
    syncAthlete();
    await showOwn(true);
  } finally { code.value = ''; }
});
if (!adminPortal) {
  window.addEventListener('ftb-ranking-auth', ({ detail }) => setAccess(detail));
  if (window.ftbRankLink) {
    setAccess(window.ftbRankLink);
    delete window.ftbRankLink;
    openRanking();
  }
}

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

async function register(fields, source, confidence) {
  if (!evidence) throw Error('Selecione o print da atividade.');
  const data = validated(fields.distance, fields.duration, fields.pace, fields.date);
  try { await request('submit', { ...data, evidence, access_token: access, source, confidence }); }
  catch (error) {
    if (error.status === 401 || error.status === 403) clearAccess();
    throw error;
  }
  resetFile();
  message.textContent = 'Atividade registrada com sucesso!';
  try {
    await showBoard(true);
    await showOwn(true);
  } catch {
    message.textContent += ' Reabra o ranking para atualizar a lista.';
  }
}

photo.onchange = action(async () => {
  const file = photo.files[0];
  const version = authVersion;
  resetFile();
  if (!file || !access) return;
  ocrStatus.textContent = 'Preparando o print…';
  let image;
  try { image = await compress(file); }
  catch { ocrStatus.textContent = 'Não foi possível abrir o print. Escolha outra imagem PNG, JPEG ou WebP.'; return; }
  if (version !== authVersion) return;
  evidence = image.url.split(',')[1];
  preview.src = image.url;
  preview.hidden = false;
  ocrStatus.textContent = 'Lendo a atividade…';
  let worker, read, confidence;
  const timeout = AbortSignal.timeout(45000);
  const expired = new Promise((_, reject) =>
    timeout.addEventListener('abort', () => reject(timeout.reason), { once: true }));
  try {
    const ocr = await Promise.race([ocrLibrary(), expired]);
    const workerReady = ocr.createWorker(['por', 'eng'], 1, {
      workerPath: '/ranking/ocr/worker.min.js', corePath: '/ranking/ocr', langPath: '/ranking/ocr',
      workerBlobURL: false,
    });
    workerReady.then(late => { if (timeout.aborted) return late.terminate(); }).catch(() => {});
    worker = await Promise.race([workerReady, expired]);
    const result = await Promise.race([worker.recognize(image.canvas), expired]);
    read = readStrava(result.data.text);
    confidence = Math.floor(result.data.confidence);
  } catch {
    if (version !== authVersion) return;
    ocrStatus.textContent = 'Não foi possível ler o print. Escolha outro ou informe os dados.';
    correction.hidden = false;
    return;
  } finally { if (worker) await worker.terminate().catch(() => {}); }
  if (version !== authVersion) return;
  for (const [key, field] of Object.entries(inputs)) field.value = read[key];
  inputs.date.max = activityDay();
  if (confidence >= 80 && validDate(read.date) &&
      consistent(distanceMeters(read.distance), timeSeconds(read.duration), timeSeconds(read.pace))) {
    ocrStatus.textContent = 'Registrando a atividade…';
    try { await register(read, 'ocr', confidence); }
    catch (error) {
      if (error.status === 409) resetFile();
      else if (evidence) correction.hidden = false;
      ocrStatus.textContent = describe(error);
    }
    return;
  }
  ocrStatus.textContent = 'Confira os dados que não puderam ser validados ou escolha outro print.';
  correction.hidden = false;
});
correction.onsubmit = action(async () => {
  const fields = Object.fromEntries(Object.entries(inputs).map(([name, input]) => [name, input.value]));
  try { await register(fields, 'manual'); }
  catch (error) { if (error.status === 409) resetFile(); throw error; }
});
