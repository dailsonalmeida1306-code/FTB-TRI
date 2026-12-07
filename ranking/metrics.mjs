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

export function readStrava(text) {
  const clean = text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  const distance = clean.match(/(?:^|[^\d.,])(\d{1,3}(?:[.,]\d{1,3})?)\s*(km|mi)\b/);
  const pace = clean.match(/(\d{1,3})\s*[:'’′]\s*([0-5]\d)\s*["”″]?\s*\/\s*(km|mi)\b/);
  const hours = clean.match(/(?:(\d{1,2})\s*h(?:r|oras?)?\s*)?(\d{1,3})\s*m(?:in(?:utos?)?)?(?:\s+(\d{1,2})\s*s(?:eg)?\b)?\b/);
  const hourOnly = clean.match(/\b(\d{1,2})\s*h(?:r|oras?)?\b/);
  const clocks = [...clean.replace(/(\d{1,3})\s*[:'’′]\s*([0-5]\d)\s*["”″]?\s*\/\s*(km|mi)\b/g, '').matchAll(/\b\d{1,3}:[0-5]\d(?::[0-5]\d)?\b/g)];
  const meters = distance && Math.round(Number(distance[1].replace(',', '.')) * (distance[2] === 'mi' ? 1609.344 : 1000));
  const paceSeconds = pace && Math.round((Number(pace[1]) * 60 + Number(pace[2])) / (pace[3] === 'mi' ? 1.609344 : 1));
  const duration = hours ? Number(hours[1] || 0) * 3600 + Number(hours[2]) * 60 + Number(hours[3] || 0)
    : hourOnly ? Number(hourOnly[1]) * 3600 : clocks.length === 1 ? timeSeconds(clocks[0][0]) : null;
  return {
    distance: meters >= 1 && meters <= 300000 ? String(meters / 1000).replace('.', ',') : '',
    duration: duration > 0 && duration <= 172800 ? timeLabel(duration) : '',
    pace: paceSeconds > 0 && paceSeconds <= 36000 ? timeLabel(paceSeconds) : '',
  };
}
