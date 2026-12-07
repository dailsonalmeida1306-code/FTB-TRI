import { timeLabel } from './metrics.mjs';

export function summarizeActivities(rows, period, today) {
  const [year, month] = today.split('-').map(Number);
  const monthKey = date => date.toISOString().slice(0, 7);
  const buckets = new Map();
  for (let offset = 1 - period; offset <= 0; offset++) {
    const date = new Date(Date.UTC(year, month - 1 + offset, 1));
    const key = monthKey(date);
    buckets.set(key, { key, distance: 0, duration: 0 });
  }
  const [first] = buckets.keys();
  let accumulated = 0, undated = 0, dated = 0;
  for (const row of rows) {
    if (!row.activity_date) {
      undated++;
      continue;
    }
    if (row.activity_date > today) continue;
    dated++;
    const key = row.activity_date.slice(0, 7);
    if (key < first) {
      accumulated += row.distance_m;
      continue;
    }
    const bucket = buckets.get(key);
    if (!bucket) continue;
    bucket.distance += row.distance_m;
    bucket.duration += row.duration_s;
  }
  const months = [...buckets.values()].map(({ key, distance, duration }) => {
    accumulated += distance;
    return { key, distance, accumulated, pace: distance ? Math.round(duration * 1000 / distance) : null };
  });
  return { months, undated, dated };
}

const dateFormat = new Intl.DateTimeFormat('pt-BR', { month: 'short', timeZone: 'UTC' });
const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });
const shortMonth = key => dateFormat.format(new Date(key + '-01T00:00:00Z')).replace('.', '');
const km = value => decimal.format(value / 1000) + ' km';
const pace = value => timeLabel(Math.round(value)) + '/km';

function draw(canvas, months, metric, format, bars) {
  const context = canvas.getContext('2d');
  if (!context) return;
  const { width, height } = canvas;
  const left = 106, top = 22, right = width - 18, bottom = height - 43;
  const values = months.map(month => month[metric]);
  const observed = values.filter(value => value !== null);
  const min = metric === 'pace' && observed.length ? Math.max(0, Math.min(...observed) - 15) : 0;
  const max = Math.max(min + (metric === 'pace' ? 30 : 1000), ...observed);
  const step = (right - left) / months.length;
  const x = i => left + (i + 0.5) * step;
  const y = value => bottom - (value - min) / (max - min) * (bottom - top);
  context.clearRect(0, 0, width, height);
  context.font = '22px system-ui';
  context.textBaseline = 'middle';
  for (let i = 0; i <= 3; i++) {
    const value = min + (max - min) * i / 3;
    const at = y(value);
    context.strokeStyle = '#39363a';
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(left, at);
    context.lineTo(right, at);
    context.stroke();
    context.textAlign = 'right';
    context.fillStyle = '#dfdadd';
    context.fillText(format(value), left - 10, at, left - 16);
  }
  context.textAlign = 'center';
  context.fillStyle = '#dfdadd';
  months.forEach((month, index) => {
    if (months.length <= 6 || index % 2 === 0 || index === months.length - 1) {
      context.fillText(shortMonth(month.key), x(index), height - 14, step * 1.45);
    }
  });
  context.fillStyle = context.strokeStyle = '#ff4b61';
  if (bars) {
    values.forEach((value, index) => context.fillRect(x(index) - step * 0.28, y(value), step * 0.56, bottom - y(value)));
    return;
  }
  context.lineWidth = 4;
  context.beginPath();
  let previous = false;
  values.forEach((value, index) => {
    if (value === null) {
      previous = false;
      return;
    }
    if (previous) context.lineTo(x(index), y(value));
    else context.moveTo(x(index), y(value));
    previous = true;
  });
  context.stroke();
  values.forEach((value, index) => {
    if (value === null) return;
    context.beginPath();
    context.arc(x(index), y(value), 5, 0, Math.PI * 2);
    context.fill();
  });
}

export function renderEvolution(container, rows, period, today) {
  const { months, undated, dated } = summarizeActivities(rows, period, today);
  container.querySelector('[data-evolution-empty]').hidden = dated > 0;
  const charts = container.querySelector('[data-evolution-charts]');
  charts.hidden = !dated;
  const note = container.querySelector('[data-evolution-undated]');
  note.hidden = !undated;
  note.textContent = undated === 1 ? '1 atividade sem data consta no Histórico e no Ranking.'
    : undated + ' atividades sem data constam no Histórico e no Ranking.';
  if (!dated) return;
  const table = charts.querySelector('tbody');
  table.replaceChildren(...months.map(month => {
    const row = document.createElement('tr');
    // The first column is the period and identifies the entire row.
    [month.key.split('-').reverse().join('/'), km(month.distance), km(month.accumulated),
      month.pace === null ? '—' : pace(month.pace)].forEach((value, index) => {
      const cell = document.createElement(index ? 'td' : 'th');
      if (!index) cell.scope = 'row';
      cell.textContent = value;
      row.append(cell);
    });
    return row;
  }));
  draw(charts.querySelector('[data-chart="accumulated"]'), months, 'accumulated', km, false);
  draw(charts.querySelector('[data-chart="distance"]'), months, 'distance', km, true);
  const paceChart = charts.querySelector('[data-chart="pace"]');
  const hasPace = months.some(month => month.pace !== null);
  charts.querySelector('[data-evolution-no-pace]').hidden = hasPace;
  paceChart.hidden = !hasPace;
  if (hasPace) draw(paceChart, months, 'pace', pace, false);
}
