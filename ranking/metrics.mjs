export function distanceMeters(value) {
  const input = String(value).trim().replace(/\s*([.,])\s*/g, '$1').replace(',', '.');
  if (!/^\d{1,3}(?:\.\d{1,3})?$/.test(input)) return null;
  const meters = Math.round(Number(input) * 1000);
  return meters >= 1 && meters <= 300000 ? meters : null;
}

export function timeSeconds(value) {
  const input = String(value).trim().replace(/[’′']/g, ':').replace(/[”″"]$/, '').replace(/\s*:\s*/g, ':');
  if (!/^\d{1,3}:[0-5]\d(?::[0-5]\d)?$/.test(input)) return null;
  const total = input.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
  return total >= 1 && total <= 172800 ? total : null;
}

export function timeLabel(total) {
  const s = String(total % 60).padStart(2, '0');
  const minutes = Math.floor(total / 60);
  if (minutes < 60) return minutes + ':' + s;
  return Math.floor(minutes / 60) + ':' + String(minutes % 60).padStart(2, '0') + ':' + s;
}

const months = [
  ['janeiro', 'january', 'jan'], ['fevereiro', 'february', 'fev', 'feb'],
  ['marco', 'march', 'mar'], ['abril', 'april', 'abr', 'apr'], ['maio', 'may', 'mai'],
  ['junho', 'june', 'jun'], ['julho', 'july', 'jul'], ['agosto', 'august', 'ago', 'aug'],
  ['setembro', 'september', 'set', 'sep', 'sept'], ['outubro', 'october', 'out', 'oct'],
  ['novembro', 'november', 'nov'], ['dezembro', 'december', 'dez', 'dec'],
];
const monthPattern = months.flat().join('|');

export function activityDay(today = new Date()) {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(today);
  const date = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return [date.year, date.month, date.day].join('-');
}

export function validDate(value, today = activityDay()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '2009-01-01' || value > today) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(+date) && date.toISOString().slice(0, 10) === value;
}

export function consistent(distance, duration, pace) {
  if (!(distance && duration && pace) || pace < 30 || pace > 7200) return false;
  const expected = duration * 1000 / distance;
  return Math.abs(pace - expected) <= Math.max(4, expected * 0.02, (expected * 5 + 1000) / distance);
}

function dayFrom(year, month, day) {
  const date = [year, String(month).padStart(2, '0'), day.padStart(2, '0')].join('-');
  return validDate(date) ? date : '';
}

function distinct(values) {
  const unique = [...new Set(values.filter(Boolean))];
  return unique.length === 1 ? unique[0] : '';
}

function readDate(text) {
  const dates = [];
  const monthNumber = key => months.findIndex(group => group.includes(key)) + 1;
  for (const result of text.matchAll(new RegExp('\\b(\\d{1,2})\\s+(?:de\\s+)?(' + monthPattern + ')\\.?\\s+(?:de\\s+)?(20\\d{2})\\b', 'g'))) {
    dates.push(dayFrom(result[3], monthNumber(result[2]), result[1]));
  }
  for (const result of text.matchAll(new RegExp('\\b(' + monthPattern + ')\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,\\s*|\\s+)(20\\d{2})\\b', 'g'))) {
    dates.push(dayFrom(result[3], monthNumber(result[1]), result[2]));
  }
  for (const [, year, month, day] of text.matchAll(/\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/g)) dates.push(dayFrom(year, month, day));
  for (const [, first, second, year] of text.matchAll(/\b(\d{1,2})[/.](\d{1,2})[/.](20\d{2})\b/g)) {
    if (Number(second) > 12 || (Number(first) <= 12 && /\b(?:distance|moving time|elapsed time)\b/.test(text))) {
      dates.push(dayFrom(year, first, second));
    } else if (Number(first) > 12 || /\b(?:distancia|ritmo|tempo)\b/.test(text) || first === second) {
      dates.push(dayFrom(year, second, first));
    }
  }
  return distinct(dates);
}

const labels = /\b(tempo\s+(?:decorrido|total|transcorrido)|elapsed\s+time|total\s+time|ganho\s+de\s+elevacao|elevacao|altimetria|elevation(?:\s+gain)?|altitude|calorias|calories|frequencia\s+cardiaca|heart\s+rate|cadencia|cadence|velocidade|speed|tempo\s+(?:em\s+movimento|de\s+movimentacao|de\s+atividade|de\s+movimento)|moving\s+time|activity\s+time|tempo|duracao|duration|(?:ritmo|pace)(?:\s+(?:medio|average))?|average\s+pace|distancia|distance)\b/g;
const pacePattern = /\b(\d{1,3}\s*[:'’′]\s*[0-5]\d)\s*["”″]?\s*(?:\/\s*|por\s*|per\s*)(km|mi)\b/g;
const distancePattern = /(?<![\d.,/])(\d{1,3}(?:\s*[.,]\s*\d{1,3})?)\s*(km|mi)\b/g;
const durationPattern = /\b(?:(\d{1,2})\s*h(?:r|oras?)?(?:\s*(\d{1,3})\s*(?:min(?:utos?)?|m)(?![a-z]))?|(\d{1,3})\s*min(?:utos?)?)(?:\s*(\d{1,2})\s*s(?:eg(?:undos?)?)?)?\b/g;
const clockPattern = /\b\d{1,3}\s*:\s*[0-5]\d(?:\s*:\s*[0-5]\d)?\b/g;
const cleanText = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

function labelKind(value) {
  if (/^(distancia|distance)$/.test(value)) return 'distance';
  if (/\britmo\b|\bpace\b/.test(value)) return 'pace';
  if (/decorrido|total|transcorrido|elapsed/.test(value)) return 'ignore';
  if (/^(tempo|duracao|duration|moving|activity)/.test(value)) return 'duration';
  return 'ignore';
}

function metricValues(value, kind, labeled = false) {
  if (kind === 'ignore') return [];
  if (kind === 'pace') {
    const results = [...value.matchAll(pacePattern)].map(([, pace, unit]) =>
      Math.round(timeSeconds(pace) / (unit === 'mi' ? 1.609344 : 1)));
    if (!results.length && labeled && /^\s*\d{1,3}\s*[:'’′]\s*[0-5]\d\s*["”″]?\s*$/.test(value)) {
      results.push(timeSeconds(value));
    }
    return results.filter(pace => pace >= 30 && pace <= 7200);
  }
  if (kind === 'distance') {
    const unambiguous = value.replace(pacePattern, '');
    return [...unambiguous.matchAll(distancePattern)].map(([, number, unit]) =>
      Math.round(Number(number.replace(/\s/g, '').replace(',', '.')) * (unit === 'mi' ? 1609.344 : 1000)))
      .filter(distance => distance >= 1 && distance <= 300000);
  }
  const withoutPace = value.replace(pacePattern, '');
  const durations = [...withoutPace.matchAll(durationPattern)].map(([, h, mh, m, s]) =>
    Number(h || 0) * 3600 + Number(mh || m || 0) * 60 + Number(s || 0));
  // A bare “45 m” is an elevation, even if OCR loses its label. Only
  // accept m as minutes when accompanied by hours or seconds.
  const minutesAndSeconds = [...withoutPace.matchAll(/\b(\d{1,3})\s*m\s*(\d{1,2})\s*s\b/g)]
    .map(([, m, s]) => Number(m) * 60 + Number(s));
  const clocks = [...withoutPace.replace(durationPattern, '').matchAll(clockPattern)].map(([clock]) => timeSeconds(clock));
  return [...durations, ...minutesAndSeconds, ...clocks].filter(time => time >= 1 && time <= 172800);
}

function readLabeled(lines) {
  const found = { distance: [], duration: [], pace: [] };
  const other = [];
  let pending = '';
  for (const line of lines) {
    const matches = [...line.matchAll(labels)];
    if (matches.length) {
      pending = '';
      matches.forEach((match, index) => {
        const kind = labelKind(match[1]);
        const value = line.slice(match.index + match[0].length, matches[index + 1]?.index);
        const results = metricValues(value, kind, true);
        if (kind !== 'ignore') found[kind].push(...results);
        if (matches.length === 1 && !results.length && !/[\d]/.test(value)) pending = kind;
      });
      continue;
    }
    if (pending) {
      if (pending !== 'ignore') found[pending].push(...metricValues(line, pending, true));
      pending = '';
    } else {
      other.push(line);
    }
  }
  return { found, other };
}

function layoutValues(blocks) {
  const cells = [];
  for (const block of blocks ?? []) {
    for (const paragraph of block.paragraphs) {
      for (const line of paragraph.lines) {
        let words = [];
        const addCell = () => {
          if (!words.length) return;
          cells.push({ text: cleanText(words.map(word => word.text).join(' ')),
            x: words[0].bbox.x0, right: words.at(-1).bbox.x1, y: line.bbox.y0,
            height: line.bbox.y1 - line.bbox.y0 });
          words = [];
        };
        for (const word of line.words) {
          if (words.length && word.bbox.x0 - words.at(-1).bbox.x1 > Math.max(12, (line.bbox.y1 - line.bbox.y0) * 0.85)) addCell();
          words.push(word);
        }
        addCell();
      }
    }
  }
  const found = { distance: [], duration: [], pace: [] };
  const titles = cells.flatMap(cell => [...cell.text.matchAll(labels)].map(match => ({ cell, kind: labelKind(match[1]) })));
  for (const { cell, kind } of titles) {
    if (kind === 'ignore' || /\d/.test(cell.text)) continue;
    const nearby = cells.flatMap(value => {
      if (value === cell || [...value.text.matchAll(labels)].length) return [];
      const y = Math.abs(value.y - cell.y);
      const x = Math.min(Math.abs(value.x - cell.x), Math.abs((value.x + value.right - cell.x - cell.right) / 2));
      if (y < cell.height * 0.55 || y > Math.max(cell.height, value.height) * 3 || x > cell.height * 1.3) return [];
      const results = metricValues(value.text, kind, true);
      return results.length ? [{ results, score: y + x * 2 }] : [];
    }).sort((a, b) => a.score - b.score);
    if (nearby.length && (nearby.length === 1 || nearby[1].score - nearby[0].score > cell.height * 0.25)) {
      found[kind].push(...nearby[0].results);
    }
  }
  return found;
}

export function readStrava(text, blocks) {
  const clean = cleanText(text).replace(/[：]/g, ':');
  const lines = clean.split('\n').map(line => line.trim()).filter(Boolean);
  const { found, other } = readLabeled(lines);
  const layout = layoutValues(blocks);
  const labeled = kind => distinct(found[kind].length ? found[kind] : layout[kind]);
  const loose = other.filter(line => !/\b(?:as|at)\s+\d|\b\d+\s*(?:am|pm)\b/.test(line));
  let distance = labeled('distance') || distinct(loose.flatMap(line => metricValues(line, 'distance')));
  let pace = labeled('pace') || distinct(loose.flatMap(line => metricValues(line, 'pace')));
  const times = [...new Set(loose.flatMap(line => metricValues(line, 'duration')))];
  let duration = labeled('duration');
  const labeledTime = !!(layout.duration.length || found.duration.length);
  if (!duration && distance && pace) {
    const checked = distinct(times.filter(time => consistent(distance, time, pace)));
    if (!labeledTime) duration = checked || Math.round(distance * pace / 1000);
  }
  if (!duration && !labeledTime && times.length === 1 && /(?:\d\s*(?:h|min)|\d\s*m\s*\d+\s*s)\b/.test(loose.join(' '))) {
    duration = times[0];
  }
  // Derive a missing metric from the other two; keep conflicting readings
  // from explicitly labeled fields visible for correction.
  if (duration && !distance && pace && !found.distance.length && !layout.distance.length) distance = Math.round(duration * 1000 / pace);
  if (duration && distance && !pace && !found.pace.length && !layout.pace.length) pace = Math.round(duration * 1000 / distance);
  return {
    distance: distance >= 1 && distance <= 300000 ? String(distance / 1000).replace('.', ',') : '',
    duration: duration > 0 && duration <= 172800 ? timeLabel(duration) : '',
    pace: pace >= 30 && pace <= 7200 ? timeLabel(pace) : '',
    date: readDate(clean),
  };
}
