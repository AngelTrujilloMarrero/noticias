import { EVENTS_SECTION } from '../../src/config/sections.js';
import { fetchText } from './http.js';

/** Valida que la respuesta de la agenda sea el JSON esperado. */
export function parseEventsPayload(text) {
  let data;
  try {
    data = JSON.parse(String(text || ''));
  } catch {
    throw new Error('La respuesta de eventos no es JSON');
  }
  if (!data || !Array.isArray(data.events)) {
    throw new Error('La respuesta de eventos no contiene la agenda');
  }
  return data;
}

export function isEventsRequest(pathname) {
  return pathname === EVENTS_SECTION.endpoint;
}

/** Sirve la agenda de verbenas por la ruta same-origin `/eventos`. */
export async function proxyEvents(req, res, { download = fetchText } = {}) {
  try {
    const text = await download(EVENTS_SECTION.sourceUrl, {
      headers: { Accept: 'application/json, */*' },
    });
    const data = parseEventsPayload(text);
    res.statusCode = 200;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify(data));
  } catch (error) {
    res.statusCode = 502;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: error?.message || 'No se pudieron cargar los eventos' }));
  }
}
