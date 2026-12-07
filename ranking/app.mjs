import { distanceMeters, timeSeconds, timeLabel, readStrava, activityDay, validDate, consistent } from './metrics.mjs';
import { renderEvolution } from './evolution.mjs';

const el = id => document.getElementById(id);
const dialog = el('rankDialog');
const adminPortal = document.body.dataset.portal === 'admin';
const message = el('rankMessage');
const photo = el('rankFile');
const preview = el('rankPreview');
const correction = el('rankSubmit');
const ocrStatus = el('rankOCR');
const progress = el('rankProgress');
const submitError = el('rankSubmitError');
const inputs = { distance: el('rankDistance'), duration: el('rankDuration'),
  pace: el('rankPace'), date: el('rankDate') };
let session = null, evidence = '', loadOCR;
let busyRank = false, boardOffset = 0, ownOffset = 0, totalsOffset = 0, historyOffset = 0;
let connected = false, currentView = 'rankBoard', historyReady = false;
let personalVersion = 0, ownLoading = null, evolutionLoading = null, evolutionRows = null;
const navigation = el('rankNav');
const options = [...navigation.querySelectorAll('[data-rank-view]')];

function sessionIsCurrent(candidate) {
  return session === candidate && (!candidate ||
    (profile?.token === candidate.athlete_token && profile?.event === candidate.athlete_event));
}
function deadline(milliseconds) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('Timeout', 'TimeoutError')), milliseconds);
  return { signal: controller.signal, cancel: () => clearTimeout(timer) };
}

async function request(action, payload = {}) {
  const adminData = adminPortal ? { secret: device?.secret } : {};
  const timeout = deadline(20000);
  let response, result;
  try {
    response = await fetch(new URL('ftb-ranking', API), {
      method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...payload, ...adminData }),
      signal: timeout.signal,
    });
    result = await response.json().catch(error => {
      if (timeout.signal.aborted) throw error;
      return null;
    });
  } catch (error) {
    if (timeout.signal.aborted) throw timeout.signal.reason || error;
    throw Error('Sem conexão com o ranking. Confira a internet e tente novamente.');
  } finally { timeout.cancel(); }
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
  submitError.textContent = '';
  progress.hidden = true;
}

function renderView() {
  for (const button of options) {
    const view = button.dataset.rankView;
    const active = view === currentView;
    if (active) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
    el(view).hidden = !active || (!connected && view !== 'rankBoard');
  }
  el('rankGuest').hidden = connected || currentView === 'rankBoard';
}

function showView(view) {
  if (currentView !== view) el('rankScroll').scrollTop = 0;
  currentView = view;
  renderView();
}

function syncAthlete(confirmed) {
  connected = confirmed;
  renderView();
}

function invalidatePersonalViews() {
  personalVersion++;
  historyReady = false;
  ownLoading = evolutionLoading = evolutionRows = null;
  el('rankOwnRows').replaceChildren();
  el('rankOwnStatus').textContent = '';
  el('rankOwnMore').hidden = true;
  el('rankEvolutionStatus').textContent = '';
  el('rankEvolution').querySelectorAll('[data-evolution-charts],[data-evolution-empty],[data-evolution-undated]')
    .forEach(node => { node.hidden = true; });
}
function clearAthleteView() {
  el('rankMine').textContent = '';
  el('rankMine').hidden = true;
  invalidatePersonalViews();
  el('rankPodium').replaceChildren();
  el('rankRows').replaceChildren();
  el('rankMore').hidden = true;
  resetFile();
  syncAthlete(false);
}

async function showBoard(reset = false) {
  const candidate = session;
  const offset = reset ? 0 : boardOffset;
  let result;
  try {
    result = await request('board', { offset, ...candidate });
  } catch (error) {
    if (!candidate || error.status !== 401 || !sessionIsCurrent(candidate)) throw error;
    session = null;
    clearAthleteView();
    await showBoard(true);
    return;
  }
  if (!sessionIsCurrent(candidate)) return;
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
  syncAthlete(!!name);
  mine.hidden = !name;
  mine.textContent = name ? self ? 'Você · ' + name + ' · ' + self.position + 'º lugar · ' + km(self.distance_m)
    : 'Você · ' + name + ' · Nenhuma atividade registrada' : '';
  boardOffset = offset + rows.length;
  el('rankMore').hidden = !more;
}

async function showOwn(reset = false) {
  const candidate = session, offset = reset ? 0 : ownOffset, version = personalVersion;
  if (!candidate || !sessionIsCurrent(candidate) || ownLoading === version) return;
  ownLoading = version;
  const status = el('rankOwnStatus');
  status.textContent = 'Carregando atividades…';
  try {
    const { rows, more } = await request('mine', { ...candidate, offset });
    if (!sessionIsCurrent(candidate) || version !== personalVersion) return;
    const list = el('rankOwnRows');
    if (reset) list.replaceChildren();
    for (const row of rows) {
      const item = element('li', 'rank-card');
      item.append(element('strong', '', dateLabel(row.activity_date)), element('span', 'rank-metrics', label(row)));
      list.append(item);
    }
    status.textContent = !offset && !rows.length ? 'Nenhuma atividade registrada.' : '';
    ownOffset = offset + rows.length;
    historyReady = true;
    el('rankOwnMore').hidden = !more;
  } catch (error) {
    if (version === personalVersion && sessionIsCurrent(candidate)) status.textContent = describe(error);
  } finally {
    if (ownLoading === version) ownLoading = null;
  }
}

function drawEvolution() {
  if (evolutionRows) {
    renderEvolution(el('rankEvolution'), evolutionRows, Number(el('rankPeriod').value), activityDay());
  }
}

async function showEvolution() {
  if (evolutionRows) {
    drawEvolution();
    return;
  }
  const candidate = session, version = personalVersion;
  if (!candidate || !sessionIsCurrent(candidate) || evolutionLoading === version) return;
  evolutionLoading = version;
  const status = el('rankEvolutionStatus');
  status.textContent = 'Carregando evolução…';
  const activities = [];
  try {
    for (let offset = 0; ;) {
      const { rows, more } = await request('mine', { ...candidate, offset });
      if (version !== personalVersion || !sessionIsCurrent(candidate)) return;
      activities.push(...rows);
      if (!more || !rows.length) break;
      offset += rows.length;
    }
    evolutionRows = activities;
    status.textContent = '';
    drawEvolution();
  } catch (error) {
    if (version === personalVersion && sessionIsCurrent(candidate)) status.textContent = describe(error);
  } finally {
    if (evolutionLoading === version) evolutionLoading = null;
  }
}

async function loadPersonalView() {
  if (!connected) return;
  if (currentView === 'rankEvolution') await showEvolution();
  if (currentView === 'rankHistory' && !historyReady) await showOwn(true);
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

function validated(distanceField, durationField, paceField, dateField, allowCalculation = false) {
  let distance = distanceMeters(distanceField);
  let duration = timeSeconds(durationField);
  let pace = timeSeconds(paceField);
  if (!validDate(dateField)) {
    throw Error(dateField ? 'Informe uma data válida, até o dia de hoje.' : 'Informe a data da atividade.');
  }
  if (allowCalculation) {
    if (!distanceField.trim() && duration && pace) distance = Math.round(duration * 1000 / pace);
    if (!durationField.trim() && distance && pace) duration = Math.round(distance * pace / 1000);
    if (!paceField.trim() && distance && duration) pace = Math.round(duration * 1000 / distance);
  }
  if (!distance || distance < 1 || distance > 300000) throw Error('Informe a distância em km, como 2,09.');
  if (!duration || duration < 1 || duration > 172800) throw Error('Informe o tempo em mm:ss ou h:mm:ss, como 13:34.');
  if (!pace || pace < 30 || pace > 7200) throw Error('Informe o pace por km, como 6:29.');
  if (!consistent(distance, duration, pace)) {
    throw Error('Distância, tempo e pace não correspondem. Confira os valores ou deixe um campo em branco para calcular.');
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
  navigation.hidden = false;
  showView('rankBoard');
  el('rankScroll').scrollTop = 0;
  session = profile?.token && profile?.event
    ? { athlete_token: profile.token, athlete_event: profile.event } : null;
  clearAthleteView();
  await showBoard(true);
  await loadPersonalView();
});

if (adminPortal) el('rankLaunch').onclick = openRanking;
else document.addEventListener('ftb-ranking-open', openRanking);
el('rankClose').onclick = () => dialog.close();
el('rankGoAthlete').onclick = () => {
  dialog.close();
  show('athlete');
  requestAnimationFrame(() => {
    const panel = el('registerPanel');
    if (!panel.hidden) {
      panel.scrollIntoView({ block: 'start' });
      el('athExistingFTB')?.focus({ preventScroll: true });
    } else {
      el('profile').scrollIntoView({ block: 'start' });
    }
  });
};
el('rankMore').onclick = action(() => showBoard());
el('rankOwnMore').onclick = () => showOwn();
el('rankPeriod').onchange = drawEvolution;
for (const button of options) {
  button.onclick = () => {
    const view = button.dataset.rankView;
    showView(view);
    if (view === 'rankAthlete') {
      if (connected && sessionIsCurrent(session) && !busyRank && !photo.disabled) photo.click();
      return;
    }
    void loadPersonalView();
  };
}
el('rankTotalsMore').onclick = action(() => showTotals());
el('rankReviewMore').onclick = action(() => showHistory());
setInterval(() => {
  if (adminPortal || !dialog.open || document.hidden || busyRank || currentView !== 'rankBoard' || boardOffset > 50 || !sessionIsCurrent(session)) return;
  busyRank = true;
  showBoard(true).catch(() => {}).finally(() => { busyRank = false; });
}, 30000);

async function compress(file) {
  const supported = ['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || (!file.type && /\.(png|jpe?g|webp)$/i.test(file.name));
  if (!supported || file.size > 15 * 1024 * 1024) {
    throw Error('Escolha um print PNG, JPEG ou WebP de até 15 MB.');
  }
  let image;
  try {
    image = await createImageBitmap(file);
  } catch {
    const dataURL = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(file);
    });
    image = new Image();
    image.src = dataURL;
    await image.decode();
  }
  const width = image.naturalWidth || image.width;
  const height = image.naturalHeight || image.height;
  const canvas = document.createElement('canvas');
  try {
    const ctx = canvas.getContext('2d', { alpha: false });
    for (const max of [1800, 1400, 1000, 750]) {
      const scale = Math.min(1, max / Math.max(width, height));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL('image/jpeg', 0.86);
      if (url.startsWith('data:image/jpeg;base64,') && url.length <= 1398127) return { url, canvas };
    }
    throw Error('Não foi possível reduzir o tamanho do print.');
  } finally { image.close?.(); }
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
  const candidate = session;
  if (!candidate || !sessionIsCurrent(candidate)) throw Error('Acesse seu cadastro FTB TRI para registrar a atividade.');
  if (!evidence) throw Error('Selecione o print da atividade.');
  const data = validated(fields.distance, fields.duration, fields.pace, fields.date, source === 'manual');
  try {
    const saved = await request('submit', { ...data, evidence, ...candidate, source, confidence });
    if (saved?.registered !== true) throw Error('O servidor não confirmou o registro. Atualize o ranking antes de reenviar.');
  }
  catch (error) {
    if (error.status === 401 && sessionIsCurrent(candidate)) {
      session = null;
      clearAthleteView();
      await showBoard(true);
    }
    throw error;
  }
  if (!sessionIsCurrent(candidate)) return;
  resetFile();
  invalidatePersonalViews();
  if (currentView === 'rankAthlete') showView('rankBoard');
  message.textContent = 'Atividade registrada com sucesso!';
  try {
    await showBoard(true);
    await loadPersonalView();
  } catch {
    message.textContent += ' Reabra o ranking para atualizar a lista.';
  }
}

photo.onchange = action(async () => {
  const file = photo.files[0];
  const candidate = session;
  resetFile();
  if (!file || !candidate || !sessionIsCurrent(candidate)) return;
  showView('rankAthlete');
  progress.hidden = false;
  message.textContent = 'Processando o print…';
  ocrStatus.textContent = 'Preparando o print…';
  let image;
  try { image = await compress(file); }
  catch { message.textContent = 'Não foi possível abrir o print. Escolha outra imagem PNG, JPEG ou WebP.'; progress.hidden = true; return; }
  if (!sessionIsCurrent(candidate)) return;
  evidence = image.url.split(',')[1];
  preview.src = image.url;
  preview.hidden = false;
  ocrStatus.textContent = 'Lendo a atividade…';
  let worker, read, confidence;
  const { signal: timeout, cancel } = deadline(45000);
  const expired = new Promise((_, reject) =>
    timeout.addEventListener('abort', () => reject(timeout.reason), { once: true }));
  try {
    const ocr = await Promise.race([ocrLibrary(), expired]);
    const workerReady = ocr.createWorker(['por', 'eng'], 1, {
      workerPath: '/ranking/ocr/worker.min.js', corePath: '/ranking/ocr', langPath: '/ranking/ocr',
      workerBlobURL: false,
      logger: status => {
        if (status.status === 'recognizing text') ocrStatus.textContent = 'Lendo o print… ' + Math.round(status.progress * 100) + '%';
      },
    });
    workerReady.then(late => { if (timeout.aborted) return late.terminate(); }).catch(() => {});
    worker = await Promise.race([workerReady, expired]);
    const result = await Promise.race([worker.recognize(image.canvas, {}, { text: true, blocks: true }), expired]);
    read = readStrava(result.data.text, result.data.blocks);
    confidence = Math.floor(result.data.confidence);
  } catch {
    if (!sessionIsCurrent(candidate)) return;
    message.textContent = 'Não foi possível ler o print.';
    ocrStatus.textContent = 'Escolha outro print ou informe os dados.';
    correction.hidden = false;
    return;
  } finally { cancel(); progress.hidden = true; if (worker) await worker.terminate().catch(() => {}); }
  if (!sessionIsCurrent(candidate)) return;
  for (const [key, field] of Object.entries(inputs)) field.value = read[key];
  inputs.date.max = activityDay();
  if (confidence >= 80 && validDate(read.date) &&
      consistent(distanceMeters(read.distance), timeSeconds(read.duration), timeSeconds(read.pace))) {
    progress.hidden = false;
    ocrStatus.textContent = 'Registrando a atividade…';
    try { await register(read, 'ocr', confidence); }
    catch (error) {
      if (error.status === 409) resetFile();
      else if (evidence) correction.hidden = false;
      message.textContent = describe(error);
    } finally { progress.hidden = true; }
    return;
  }
  message.textContent = 'Confira o print na opção Enviar print.';
  ocrStatus.textContent = !read.date ? 'A data não pôde ser confirmada. Informe a data da atividade.'
    : 'Confira os dados que não puderam ser validados ou escolha outro print.';
  correction.hidden = false;
});
correction.onsubmit = action(async () => {
  const fields = Object.fromEntries(Object.entries(inputs).map(([name, input]) => [name, input.value]));
  const button = el('rankSubmitButton');
  submitError.textContent = '';
  button.disabled = true;
  button.textContent = 'Registrando…';
  try { await register(fields, 'manual'); }
  catch (error) {
    if (error.status === 409) {
      resetFile();
      message.textContent = describe(error);
      await showBoard(true);
      await loadPersonalView();
    } else if (correction.hidden) {
      message.textContent = describe(error);
    } else {
      submitError.textContent = describe(error);
      submitError.scrollIntoView({ block: 'nearest' });
    }
  } finally {
    button.disabled = false;
    button.textContent = 'Registrar atividade corrigida';
  }
});
