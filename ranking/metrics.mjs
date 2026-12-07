export function distanceMeters(value) {
  const input = String(value).trim().replace(',', '.');
  if (!/^\d{1,3}(?:\.\d{1,3})?$/.test(input)) return null;
  const meters = Math.round(Number(input) * 1000);
  return meters >= 1 && meters <= 300000 ? meters : null;
}

export function timeSeconds(value) {
  const input = String(value).trim();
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
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Sao_Paulo' }).format(today);
}

export function validDate(value, today = activityDay()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value < '2009-01-01' || value > today) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(+date) && date.toISOString().slice(0, 10) === value;
}

export function consistent(distance, duration, pace) {
  if (!(distance && duration && pace) || pace < 30 || pace > 7200) return false;
  const expected = duration * 1000 / distance;
  return Math.abs(pace - expected) <= Math.max(12, expected * 0.07);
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

export function readStrava(text) {
  const clean = text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const pacePattern = /(\d{1,3})\s*[:'’′]\s*([0-5]\d)\s*["”″]?\s*\/\s*(km|mi)\b/g;
  const paces = [...clean.matchAll(pacePattern)].map(([, min, sec, unit]) =>
    Math.round((Number(min) * 60 + Number(sec)) / (unit === 'mi' ? 1.609344 : 1)));
  const withoutPace = clean.replace(pacePattern, '');
  const distances = [...withoutPace.matchAll(/(?:^|[^\d.,/])(\d{1,3}(?:[.,]\d{1,3})?)\s*(km|mi)\b/g)]
    .map(([, value, unit]) => Math.round(Number(value.replace(',', '.')) * (unit === 'mi' ? 1609.344 : 1000)));
  const durationPattern = /\b(?:(\d{1,2})\s*h(?:r|oras?)?\s*)?(\d{1,3})\s*m(?:in(?:utos?)?)?(?:\s+(\d{1,2})\s*s(?:eg)?\b)?\b/g;
  const clockPattern = /\b\d{1,3}:[0-5]\d(?::[0-5]\d)?\b/g;
  const labeled = withoutPace.match(/(?:tempo(?: em movimento| de movimentacao| de atividade)?|moving time|activity time|duration|duracao)\s*:?\s*((?:\d[^\n]*)+)/)?.[1];
  const durationText = labeled || withoutPace.split('\n').filter(line =>
    !/(?:\bas\s+\d|\bat\s+\d|\b\d+\s*(?:am|pm)\b)/.test(line)).join('\n');
  const unitDurations = [...durationText.matchAll(durationPattern)].map(([, h, m, s]) =>
    Number(h || 0) * 3600 + Number(m) * 60 + Number(s || 0));
  const wholeHours = [...durationText.matchAll(/\b(\d{1,2})\s*h(?:r|oras?)?\b/g)]
    .map(([, h]) => Number(h) * 3600);
  const clocks = [...durationText.matchAll(clockPattern)].map(([str]) => timeSeconds(str));
  const duration = distinct(unitDurations.length ? unitDurations : wholeHours.length ? wholeHours : clocks);
  const meters = distinct(distances);
  const pace = distinct(paces);
  return {
    distance: meters >= 1 && meters <= 300000 ? String(meters / 1000).replace('.', ',') : '',
    duration: duration > 0 && duration <= 172800 ? timeLabel(duration) : '',
    pace: pace > 0 && pace <= 36000 ? timeLabel(pace) : '',
    date: readDate(clean),
  };
}
