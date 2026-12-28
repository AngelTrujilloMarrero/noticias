import { EVENTS_SECTION } from '../config/sections.js';
import { escapeHtml } from './htmlText.js';

const KIND_LABELS = {
  upcoming: 'Próximo',
  pending: 'Fecha por confirmar',
  past: 'Pasado',
};

const KIND_ORDER = {
  upcoming: 0,
  pending: 1,
  past: 2,
};

/** Resuelve una ruta relativa de la agenda y rechaza esquemas no web. */
export function resolveEventUrl(path) {
  if (!path) return '';
  try {
    const url = new URL(path, EVENTS_SECTION.baseUrl);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : '';
  } catch {
    return '';
  }
}

/** Enlace público de un evento dentro de la agenda original. */
export function eventLink(id) {
  return new URL(`?evento=${encodeURIComponent(id)}`, EVENTS_SECTION.baseUrl).href;
}

/** Fecha legible del evento, sin depender de la zona horaria del navegador. */
export function eventDateLabel(event) {
  if (!event?.date) return 'Por confirmar';
  const [year, month, day] = String(event.date).split('-');
  if (!year || !month || !day) return String(event.date);
  const date = `${day}/${month}/${year}`;
  return event.time ? `${date} · ${event.time}` : date;
}

/** Fecha ISO local que usa la tabla de noticias para ordenar y mostrar el día. */
export function eventPublished(event) {
  if (!event?.date) return '';
  const time = /^\d{2}:\d{2}$/.test(event.time || '') ? event.time : '00:00';
  const value = `${event.date}T${time}:00`;
  return Number.isNaN(new Date(value).getTime()) ? '' : value;
}

function eventTime(event) {
  const published = eventPublished(event);
  if (!published) return null;
  const time = new Date(published).getTime();
  return Number.isNaN(time) ? null : time;
}

function compareEvents(left, right, order) {
  const rankLeft = KIND_ORDER[left.kind] ?? 3;
  const rankRight = KIND_ORDER[right.kind] ?? 3;
  if (rankLeft !== rankRight) return rankLeft - rankRight;

  const leftTime = eventTime(left);
  const rightTime = eventTime(right);
  if (leftTime !== null && rightTime !== null && leftTime !== rightTime) {
    return rankLeft === KIND_ORDER.past ? rightTime - leftTime : leftTime - rightTime;
  }
  if (leftTime !== null && rightTime === null) return -1;
  if (leftTime === null && rightTime !== null) return 1;
  return (order.get(left) ?? 0) - (order.get(right) ?? 0);
}

function buildEventContent(event, poster, link) {
  const blocks = [];
  const place = [event.town, event.area, event.venue].filter(Boolean).join(' · ');

  blocks.push(`<p><strong>Fecha:</strong> ${escapeHtml(eventDateLabel(event))}</p>`);
  if (place) blocks.push(`<p><strong>Lugar:</strong> ${escapeHtml(place)}</p>`);
  if (event.artists) {
    blocks.push(`<p><strong>Actúa:</strong> ${escapeHtml(event.artists)}</p>`);
  }
  if (event.organizer) {
    blocks.push(`<p><strong>Organiza:</strong> ${escapeHtml(event.organizer)}</p>`);
  }
  if (event.details) {
    if (event.details.includes(' | ')) {
      const items = event.details
        .split(' | ')
        .map((part) => `<li>${escapeHtml(part)}</li>`)
        .join('');
      blocks.push(`<h3>Horarios</h3><ul>${items}</ul>`);
    } else {
      blocks.push(`<p>${escapeHtml(event.details).replace(/\r?\n/g, '<br>')}</p>`);
    }
  }
  if (event.kind === 'past') blocks.push('<p><em>Evento pasado.</em></p>');
  if (poster) {
    blocks.push(
      `<figure><img src="${escapeHtml(poster)}" alt="Cartel de ${escapeHtml(
        event.title,
      )}" loading="lazy" decoding="async"></figure>`,
    );
  }
  blocks.push(
    `<p><a href="${escapeHtml(link)}">Ver este evento en Verbenas Canarias</a></p>`,
  );
  return blocks.join('');
}

/** Convierte un evento de la agenda en el artículo que consumen las vistas. */
export function eventToArticle(event) {
  const id = String(event.id).trim();
  const title = String(event.title || '').trim();
  const poster = resolveEventUrl(event.poster);
  const link = eventLink(id);
  const place = [event.town, event.area, event.venue].filter(Boolean).join(' · ');
  const details = String(event.details || '').trim();
  const organizer = String(event.organizer || '').trim();
  const artists = String(event.artists || '').trim();
  const categories = [
    event.town,
    event.area,
    event.venue,
    KIND_LABELS[event.kind],
  ]
    .map((value) => String(value || '').trim())
    .filter(Boolean);
  const summary = [eventDateLabel(event), place, artists, organizer, details]
    .filter(Boolean)
    .join(' · ');

  return {
    id: `evento-${id}`,
    sectionId: EVENTS_SECTION.id,
    feedId: EVENTS_SECTION.id,
    feedName: EVENTS_SECTION.sourceName,
    feedIcon: '',
    title,
    link,
    author: artists,
    published: eventPublished(event),
    categories: [...new Set(categories)],
    summary,
    content: buildEventContent({ ...event, title }, poster, link),
    image: poster,
  };
}

/**
 * Valida la respuesta de `eventos.php`, descarta ejemplos ficticios y
 * duplicados y ordena la agenda: próximos primero, luego pendientes y pasados.
 */
export function parseEventsResponse(data) {
  if (!data || !Array.isArray(data.events)) {
    throw new Error('La respuesta de eventos no es válida');
  }

  const seen = new Set();
  const events = data.events.filter((event) => {
    if (!event || typeof event !== 'object') return false;
    if (event.kind === 'sample') return false;
    const id = String(event.id || '').trim();
    if (!id || !String(event.title || '').trim() || seen.has(id)) return false;
    seen.add(id);
    return true;
  });

  const order = new Map(events.map((event, index) => [event, index]));
  return [...events]
    .sort((left, right) => compareEvents(left, right, order))
    .map(eventToArticle);
}
