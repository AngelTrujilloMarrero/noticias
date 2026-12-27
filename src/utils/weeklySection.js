import { SECTION_BY_ID, WEEKLY_SECTION } from '../config/sections.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** ¿El artículo está dentro de la ventana de los últimos `days` días? */
export function isWithinDays(published, days = WEEKLY_SECTION.days, now = new Date()) {
  const timestamp = new Date(published).getTime();
  if (!Number.isFinite(timestamp)) return false;
  const current = now instanceof Date ? now.getTime() : new Date(now).getTime();
  const cutoff = current - days * DAY_MS;
  // Se tolera un desfase de un día por zonas horarias de los feeds.
  return timestamp >= cutoff && timestamp <= current + DAY_MS;
}

/** Rango de fechas legible de la ventana semanal. */
export function formatDaysRange(days = WEEKLY_SECTION.days, now = new Date()) {
  const current = now instanceof Date ? now : new Date(now);
  const start = new Date(current.getTime() - days * DAY_MS);
  const format = new Intl.DateTimeFormat('es-ES', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  return `${format.format(start)} – ${format.format(current)}`;
}

export function getSection(view) {
  return view?.type === 'section' ? SECTION_BY_ID.get(view.id) || null : null;
}

/** Artículos de una sección, sin tener en cuenta lectura ni búsqueda del usuario. */
export function selectSectionArticles(articles, section, now = new Date()) {
  if (!section) return [];
  const feedIds = new Set(section.feedIds);
  return articles.filter(
    (article) => feedIds.has(article.feedId) && isWithinDays(article.published, section.days, now),
  );
}

/**
 * Combina los artículos locales del feed con la lista completa de la semana.
 * Los locales tienen prioridad porque conservan el contenido ya descargado.
 */
export function mergeSectionArticles(localArticles, remoteArticles) {
  const seenIds = new Set();
  const seenLinks = new Set();
  const merged = [];

  for (const article of [...(localArticles || []), ...(remoteArticles || [])]) {
    const key = article.id || article.link;
    if (!key || seenIds.has(key) || seenLinks.has(article.link)) continue;
    seenIds.add(key);
    if (article.link) seenLinks.add(article.link);
    merged.push(article);
  }

  return merged.sort(
    (a, b) => new Date(b.published).getTime() - new Date(a.published).getTime(),
  );
}
