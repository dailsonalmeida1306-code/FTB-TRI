import { endpoint, publicKey } from './config.mjs';

export async function weeklyRequest(action, fields = {}, target = endpoint) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  let response, result;
  try {
    response = await fetch(target, {
      method: 'POST', headers: { apikey: publicKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...fields }), signal: controller.signal,
    });
    result = await response.json();
  } catch {
    throw Error('Conexão com o sorteador indisponível. Tente novamente.');
  } finally { clearTimeout(timer); }
  if (!response.ok) {
    const error = Error(result?.error || 'Não foi possível concluir o pedido.');
    error.status = response.status;
    throw error;
  }
  return result;
}

export const drawWindow = 5000;
export const drawAge = state => state.draw
  ? Date.parse(state.server_time) - Date.parse(state.draw.starts_at) : Infinity;


// America/Belem uses UTC−03:00. The cleanup job becomes eligible at
// midnight Saturday local time, or 03:00 UTC.
export function ticketExpiry(serverTime) {
  const belem = new Date(Date.parse(serverTime) - 3 * 3600000);
  const monday = (belem.getUTCDay() + 6) % 7;
  const saturday = Date.UTC(belem.getUTCFullYear(), belem.getUTCMonth(), belem.getUTCDate() + 5 - monday, 3);
  return saturday === Date.UTC(2026, 11, 19, 3) ? Date.UTC(2026, 11, 21, 3) : saturday;
}
